import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { requirePermission, writeAuditEvent } from "./platformAuth";
import { OPERATIONAL_RECORD_RETENTION_MS } from "./platformPolicy";
import { enforceRateLimit } from "./rateLimiter";

const requestType = v.union(
	v.literal("access"),
	v.literal("export"),
	v.literal("rectification"),
	v.literal("deletion"),
	v.literal("objection"),
	v.literal("restriction"),
);

const requestStatus = v.union(
	v.literal("submitted"),
	v.literal("in_progress"),
	v.literal("completed"),
	v.literal("rejected"),
);

const OPERATIONAL_TARGET_MS = 30 * 24 * 60 * 60 * 1000;

function normalizeDetails(value?: string) {
	if (value === undefined || value.trim() === "") return undefined;
	const normalized = value.trim();
	if (normalized.length > 2000)
		throw new Error("Details cannot exceed 2000 characters");
	return normalized;
}

function safeRequester(user: Doc<"users"> | null) {
	return user
		? {
				id: user._id,
				username: user.username,
				displayName: user.displayName,
				image: user.image,
			}
		: null;
}

export const createRequest = mutation({
	args: { type: requestType, details: v.optional(v.string()) },
	handler: async (ctx, args) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		await enforceRateLimit(ctx, "createPrivacyRequest", userId);
		const requests = await ctx.db
			.query("privacyRequests")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.collect();
		if (
			requests.some(
				(request) =>
					request.type === args.type &&
					(request.status === "submitted" || request.status === "in_progress"),
			)
		) {
			throw new Error("A request of this type is already being processed");
		}
		const now = Date.now();
		return await ctx.db.insert("privacyRequests", {
			userId,
			type: args.type,
			details: normalizeDetails(args.details),
			status: "submitted",
			createdAt: now,
			updatedAt: now,
			dueAt: now + OPERATIONAL_TARGET_MS,
		});
	},
});

export const myRequests = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		const requests = await ctx.db
			.query("privacyRequests")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.order("desc")
			.take(50);
		return requests.map((request) => ({
			_id: request._id,
			_creationTime: request._creationTime,
			type: request.type,
			status: request.status,
			details: request.details,
			createdAt: request.createdAt,
			updatedAt: request.updatedAt,
			dueAt: request.dueAt,
			resolution: request.resolution,
		}));
	},
});

export const listRequests = mutation({
	args: { status: requestStatus },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "privacy_requests.read");
		const requests = await ctx.db
			.query("privacyRequests")
			.withIndex("by_status", (q) => q.eq("status", args.status))
			.order("desc")
			.take(50);
		const canManage = actor.permissions.includes("privacy_requests.manage");
		const result = await Promise.all(
			requests.map(async (request) => ({
				_id: request._id,
				type: request.type,
				status: request.status,
				createdAt: request.createdAt,
				updatedAt: request.updatedAt,
				dueAt: request.dueAt,
				details: canManage ? request.details : undefined,
				resolution: canManage ? request.resolution : undefined,
				requester: canManage
					? safeRequester(await ctx.db.get(request.userId))
					: null,
			})),
		);
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "privacy_requests.listed",
			targetType: "privacyRequest",
			targetId: args.status,
			reasonCode: "privacy.status_queue",
		});
		return result;
	},
});

export const assignRequest = mutation({
	args: { requestId: v.id("privacyRequests") },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "privacy_requests.manage");
		const request = await ctx.db.get(args.requestId);
		if (!request) throw new Error("Privacy request not found");
		if (request.status === "completed" || request.status === "rejected") {
			throw new Error("A closed privacy request cannot be assigned");
		}
		await ctx.db.patch(args.requestId, {
			assignedTo: actor.userId,
			status: request.status === "submitted" ? "in_progress" : request.status,
			updatedAt: Date.now(),
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "privacy_request.assigned",
			targetType: "privacyRequest",
			targetId: request._id,
			reasonCode: "privacy.request_assignment",
			metadata: {
				previousStatus: request.status,
				nextStatus:
					request.status === "submitted" ? "in_progress" : request.status,
			},
		});
	},
});

export const resolveRequest = mutation({
	args: {
		requestId: v.id("privacyRequests"),
		status: v.union(v.literal("completed"), v.literal("rejected")),
		resolution: v.string(),
	},
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "privacy_requests.manage");
		const request = await ctx.db.get(args.requestId);
		if (!request) throw new Error("Privacy request not found");
		if (request.status === "completed" || request.status === "rejected") {
			throw new Error("Privacy request is already closed");
		}
		const resolution = args.resolution.trim();
		if (resolution.length < 10 || resolution.length > 2000) {
			throw new Error("Resolution must contain between 10 and 2000 characters");
		}
		const now = Date.now();
		await ctx.db.patch(args.requestId, {
			status: args.status,
			resolution,
			assignedTo: actor.userId,
			updatedAt: now,
			closedAt: now,
			recordExpiresAt: now + OPERATIONAL_RECORD_RETENTION_MS,
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "privacy_request.resolved",
			targetType: "privacyRequest",
			targetId: request._id,
			reasonCode: "privacy.request_resolution",
			metadata: { previousStatus: request.status, nextStatus: args.status },
		});
	},
});
