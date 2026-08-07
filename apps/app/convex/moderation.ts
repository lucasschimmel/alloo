import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { requireMembership } from "./helpers";
import { requirePermission, writeAuditEvent } from "./platformAuth";
import {
	OPERATIONAL_RECORD_RETENTION_MS,
	REPORT_CONTENT_RETENTION_MS,
	REPORT_RECORD_RETENTION_MS,
} from "./platformPolicy";
import { enforceRateLimit } from "./rateLimiter";

const reportCategory = v.union(
	v.literal("harassment"),
	v.literal("spam"),
	v.literal("hate"),
	v.literal("violence"),
	v.literal("sexual_content"),
	v.literal("self_harm"),
	v.literal("other"),
);

const restrictedCapability = v.union(
	v.literal("send_messages"),
	v.literal("create_conversations"),
	v.literal("join_conversations"),
	v.literal("start_calls"),
);

function textBetween(value: string, min: number, max: number, field: string) {
	const normalized = value.trim();
	if (normalized.length < min || normalized.length > max) {
		throw new Error(
			`${field} must contain between ${min} and ${max} characters`,
		);
	}
	return normalized;
}

function optionalDetails(value?: string) {
	if (value === undefined || value.trim() === "") return undefined;
	return textBetween(value, 1, 1000, "Details");
}

function safePerson(user: Doc<"users"> | null) {
	return user
		? {
				_id: user._id,
				username: user.username,
				displayName: user.displayName,
				image: user.image,
			}
		: null;
}

export const createReport = mutation({
	args: {
		messageId: v.id("messages"),
		category: reportCategory,
		details: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const reporterId = await getAuthUserId(ctx);
		if (!reporterId) throw new Error("Not authenticated");
		await enforceRateLimit(ctx, "createReport", reporterId);
		const message = await ctx.db.get(args.messageId);
		if (!message) throw new Error("Message not found");
		await requireMembership(ctx, message.conversationId, reporterId);
		if (message.senderId === reporterId)
			throw new Error("You cannot report your own message");
		const existing = await ctx.db
			.query("moderationReports")
			.withIndex("by_reporter_message", (q) =>
				q.eq("reporterId", reporterId).eq("messageId", args.messageId),
			)
			.collect();
		if (
			existing.some(
				(report) =>
					report.status === "pending" || report.status === "reviewing",
			)
		) {
			throw new Error("This message is already under review from your report");
		}
		const now = Date.now();
		return await ctx.db.insert("moderationReports", {
			reporterId,
			targetUserId: message.senderId,
			conversationId: message.conversationId,
			messageId: args.messageId,
			category: args.category,
			details: optionalDetails(args.details),
			status: "pending",
			priority:
				args.category === "violence" || args.category === "self_harm"
					? "high"
					: "normal",
			createdAt: now,
			updatedAt: now,
		});
	},
});

export const myReports = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		const reports = await ctx.db
			.query("moderationReports")
			.withIndex("by_reporter", (q) => q.eq("reporterId", userId))
			.order("desc")
			.take(50);
		return reports.map((report) => ({
			_id: report._id,
			_creationTime: report._creationTime,
			category: report.category,
			status: report.status,
			priority: report.priority,
			details: report.details,
			createdAt: report.createdAt,
			updatedAt: report.updatedAt,
			resolution: report.resolution,
			resolvedAt: report.resolvedAt,
		}));
	},
});

export const listReports = mutation({
	args: {
		status: v.union(
			v.literal("pending"),
			v.literal("reviewing"),
			v.literal("resolved"),
			v.literal("dismissed"),
		),
	},
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "reports.read");
		const reports = await ctx.db
			.query("moderationReports")
			.withIndex("by_status", (q) => q.eq("status", args.status))
			.order("desc")
			.take(50);
		const canOperate = actor.permissions.includes("reports.manage");
		const result = await Promise.all(
			reports.map(async (report) => ({
				_id: report._id,
				category: report.category,
				status: report.status,
				priority: report.priority,
				_creationTime: report._creationTime,
				reporter: canOperate
					? safePerson(await ctx.db.get(report.reporterId))
					: null,
				target: canOperate
					? safePerson(await ctx.db.get(report.targetUserId))
					: null,
			})),
		);
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "reports.listed",
			targetType: "moderationReport",
			targetId: args.status,
			reasonCode: "reports.status_queue",
			metadata: { nextStatus: args.status },
		});
		return result;
	},
});

/** Content access is deliberately a mutation so every view is auditable. */
export const openReport = mutation({
	args: { reportId: v.id("moderationReports"), reason: v.string() },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "reported_content.read");
		const report = await ctx.db.get(args.reportId);
		if (!report) throw new Error("Report not found");
		if (report.reporterId === actor.userId) {
			throw new Error("Moderators cannot review their own reports");
		}
		if (report.status === "resolved" || report.status === "dismissed") {
			throw new Error("Closed reports no longer expose message content");
		}
		if (report.status !== "reviewing") {
			throw new Error("Claim the report before opening its content");
		}
		if (report.assignedTo !== actor.userId) {
			throw new Error("Reported content is available only to its assignee");
		}
		if (!report.messageId || report.contentPurgedAt !== undefined) {
			throw new Error("Reported content is no longer retained");
		}
		const message = await ctx.db.get(report.messageId);
		if (!message) throw new Error("Reported message no longer exists");
		textBetween(args.reason, 3, 500, "Access reason");
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "report.content_opened",
			targetType: "moderationReport",
			targetId: report._id,
			reasonCode: "report.assigned_content_review",
		});
		return {
			report: {
				_id: report._id,
				_creationTime: report._creationTime,
				category: report.category,
				status: report.status,
				priority: report.priority,
				reporter: safePerson(await ctx.db.get(report.reporterId)),
				target: safePerson(await ctx.db.get(report.targetUserId)),
			},
			message: {
				_id: message._id,
				content: message.content,
				_creationTime: message._creationTime,
				sender: safePerson(await ctx.db.get(message.senderId)),
			},
		};
	},
});

export const updateReport = mutation({
	args: {
		reportId: v.id("moderationReports"),
		status: v.union(
			v.literal("reviewing"),
			v.literal("resolved"),
			v.literal("dismissed"),
		),
		resolution: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "reports.manage");
		const report = await ctx.db.get(args.reportId);
		if (!report) throw new Error("Report not found");
		if (report.reporterId === actor.userId) {
			throw new Error("Moderators cannot handle their own reports");
		}
		if (report.status === "resolved" || report.status === "dismissed") {
			throw new Error("A closed report cannot be changed");
		}
		if (report.status === "pending" && args.status !== "reviewing") {
			throw new Error("Claim the report before making a terminal decision");
		}
		if (report.status === "reviewing") {
			if (report.assignedTo !== actor.userId) {
				throw new Error("Only the assigned moderator can update this report");
			}
			if (args.status === "reviewing") {
				throw new Error("This report is already claimed");
			}
		}
		const terminal = args.status === "resolved" || args.status === "dismissed";
		const now = Date.now();
		const resolution = terminal
			? textBetween(args.resolution ?? "", 3, 1000, "Resolution")
			: undefined;
		await ctx.db.patch(args.reportId, {
			status: args.status,
			assignedTo: actor.userId,
			resolution,
			updatedAt: now,
			resolvedAt: terminal ? now : undefined,
			contentExpiresAt: terminal
				? now + REPORT_CONTENT_RETENTION_MS
				: undefined,
			recordExpiresAt: terminal ? now + REPORT_RECORD_RETENTION_MS : undefined,
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "report.status_changed",
			targetType: "moderationReport",
			targetId: report._id,
			reasonCode: terminal
				? "report.operational_resolution"
				: "report.claimed_for_review",
			metadata: { previousStatus: report.status, nextStatus: args.status },
		});
	},
});

export const createEnforcement = mutation({
	args: {
		userId: v.id("users"),
		reportId: v.id("moderationReports"),
		kind: v.union(
			v.literal("warning"),
			v.literal("restriction"),
			v.literal("suspension"),
		),
		restrictedCapabilities: v.array(restrictedCapability),
		reasonCode: v.string(),
		userVisibleReason: v.string(),
		internalNote: v.optional(v.string()),
		expiresAt: v.optional(v.float64()),
	},
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "enforcements.manage");
		if (actor.userId === args.userId)
			throw new Error("Moderators cannot enforce against themselves");
		if (!(await ctx.db.get(args.userId))) throw new Error("User not found");
		const report = await ctx.db.get(args.reportId);
		if (!report) throw new Error("Report not found");
		if (report.targetUserId !== args.userId) {
			throw new Error("The enforcement target must match the report");
		}
		if (report.reporterId === actor.userId) {
			throw new Error("Moderators cannot enforce their own reports");
		}
		const allCapabilities = [
			"send_messages",
			"create_conversations",
			"join_conversations",
			"start_calls",
		] as const;
		const capabilities =
			args.kind === "warning"
				? []
				: args.kind === "suspension"
					? [...allCapabilities]
					: [...new Set(args.restrictedCapabilities)];
		if (args.kind === "restriction" && capabilities.length === 0)
			throw new Error("A restriction needs at least one capability");
		const visibleReason = textBetween(
			args.userVisibleReason,
			10,
			500,
			"User-visible reason",
		);
		const reasonCode = textBetween(args.reasonCode, 3, 100, "Reason code");
		const internalNote = optionalDetails(args.internalNote);
		const existing = await ctx.db
			.query("accountEnforcements")
			.withIndex("by_report", (q) => q.eq("reportId", report._id))
			.first();
		if (existing) {
			if (
				existing.createdBy === actor.userId &&
				report.assignedTo === actor.userId &&
				existing.userId === args.userId &&
				existing.kind === args.kind &&
				existing.reasonCode === reasonCode &&
				existing.userVisibleReason === visibleReason &&
				existing.internalNote === internalNote &&
				existing.expiresAt === args.expiresAt &&
				existing.restrictedCapabilities.length === capabilities.length &&
				existing.restrictedCapabilities.every((capability) =>
					capabilities.includes(capability),
				)
			) {
				await writeAuditEvent(ctx, {
					actorId: actor.userId,
					action: "enforcement.idempotent_replay",
					targetType: "accountEnforcement",
					targetId: existing._id,
					reasonCode: "enforcement.retry_confirmation",
				});
				return existing._id;
			}
			throw new Error("This report already has an enforcement decision");
		}
		if (report.status === "resolved" || report.status === "dismissed") {
			throw new Error("A closed report cannot create an enforcement");
		}
		if (report.status !== "reviewing" || report.assignedTo !== actor.userId) {
			throw new Error(
				"Only the assigned moderator can decide a claimed report",
			);
		}
		if (args.expiresAt !== undefined && args.expiresAt <= Date.now())
			throw new Error("Expiry must be in the future");
		const enforcementId = await ctx.db.insert("accountEnforcements", {
			userId: args.userId,
			reportId: report._id,
			kind: args.kind,
			restrictedCapabilities: capabilities,
			status: "active",
			reasonCode,
			userVisibleReason: visibleReason,
			internalNote,
			createdBy: actor.userId,
			createdAt: Date.now(),
			expiresAt: args.expiresAt,
		});
		const now = Date.now();
		await ctx.db.patch(report._id, {
			status: "resolved",
			assignedTo: actor.userId,
			resolution: `Enforcement applied: ${reasonCode}`,
			updatedAt: now,
			resolvedAt: now,
			contentExpiresAt: now + REPORT_CONTENT_RETENTION_MS,
			recordExpiresAt: now + REPORT_RECORD_RETENTION_MS,
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "enforcement.created",
			targetType: "accountEnforcement",
			targetId: enforcementId,
			reasonCode: "enforcement.proportionate_decision",
			metadata: { previousStatus: report.status, nextStatus: "resolved" },
		});
		return enforcementId;
	},
});

export const revokeEnforcement = mutation({
	args: { enforcementId: v.id("accountEnforcements"), reason: v.string() },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "enforcements.manage");
		const enforcement = await ctx.db.get(args.enforcementId);
		if (enforcement?.status !== "active")
			throw new Error("Active enforcement not found");
		const reason = textBetween(args.reason, 3, 500, "Revocation reason");
		const now = Date.now();
		await ctx.db.patch(args.enforcementId, {
			status: "revoked",
			revokedAt: now,
			revokedBy: actor.userId,
			revokeReason: reason,
			recordExpiresAt: now + OPERATIONAL_RECORD_RETENTION_MS,
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "enforcement.revoked",
			targetType: "accountEnforcement",
			targetId: enforcement._id,
			reasonCode: "enforcement.operational_revocation",
			metadata: { previousStatus: "active", nextStatus: "revoked" },
		});
	},
});

export const myEnforcements = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		const enforcements = await ctx.db
			.query("accountEnforcements")
			.withIndex("by_user_status", (q) => q.eq("userId", userId))
			.collect();
		return enforcements.map((enforcement) => ({
			_id: enforcement._id,
			_creationTime: enforcement._creationTime,
			kind: enforcement.kind,
			restrictedCapabilities: enforcement.restrictedCapabilities,
			status:
				enforcement.status === "active" &&
				enforcement.expiresAt !== undefined &&
				enforcement.expiresAt <= Date.now()
					? ("expired" as const)
					: enforcement.status,
			reasonCode: enforcement.reasonCode,
			userVisibleReason: enforcement.userVisibleReason,
			createdAt: enforcement.createdAt,
			expiresAt: enforcement.expiresAt,
			revokedAt: enforcement.revokedAt,
			revokeReason: enforcement.revokeReason,
		}));
	},
});

export const createAppeal = mutation({
	args: { enforcementId: v.id("accountEnforcements"), reason: v.string() },
	handler: async (ctx, args) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		await enforceRateLimit(ctx, "createAppeal", userId);
		const enforcement = await ctx.db.get(args.enforcementId);
		if (!enforcement || enforcement.userId !== userId)
			throw new Error("Enforcement not found");
		if (
			enforcement.status !== "active" ||
			(enforcement.expiresAt !== undefined &&
				enforcement.expiresAt <= Date.now())
		) {
			throw new Error("This enforcement is no longer open to appeal");
		}
		const existing = await ctx.db
			.query("moderationAppeals")
			.withIndex("by_enforcement", (q) =>
				q.eq("enforcementId", args.enforcementId),
			)
			.collect();
		if (existing.some((appeal) => appeal.status === "pending"))
			throw new Error("An appeal is already pending");
		const appealId = await ctx.db.insert("moderationAppeals", {
			enforcementId: args.enforcementId,
			userId,
			reason: textBetween(args.reason, 10, 1000, "Appeal reason"),
			status: "pending",
			createdAt: Date.now(),
		});
		if (enforcement.recordExpiresAt !== undefined) {
			await ctx.db.patch(enforcement._id, { recordExpiresAt: undefined });
		}
		return appealId;
	},
});

export const myAppeals = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		const appeals = await ctx.db
			.query("moderationAppeals")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.order("desc")
			.take(50);
		return appeals.map((appeal) => ({
			_id: appeal._id,
			_creationTime: appeal._creationTime,
			enforcementId: appeal.enforcementId,
			status: appeal.status,
			createdAt: appeal.createdAt,
			reviewedAt: appeal.reviewedAt,
			decisionReason: appeal.decisionReason,
		}));
	},
});

export const listAppeals = mutation({
	args: {
		status: v.union(
			v.literal("pending"),
			v.literal("upheld"),
			v.literal("overturned"),
		),
	},
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "appeals.read");
		const appeals = await ctx.db
			.query("moderationAppeals")
			.withIndex("by_status", (q) => q.eq("status", args.status))
			.order("desc")
			.take(50);
		const canManage = actor.permissions.includes("appeals.manage");
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "appeals.listed",
			targetType: "moderationAppeal",
			targetId: args.status,
			reasonCode: "appeals.status_queue",
		});
		return await Promise.all(
			appeals.map(async (appeal) => {
				const enforcement = await ctx.db.get(appeal.enforcementId);
				return {
					_id: appeal._id,
					status: appeal.status,
					createdAt: appeal.createdAt,
					reviewedAt: appeal.reviewedAt,
					reason: canManage ? appeal.reason : undefined,
					decisionReason: canManage ? appeal.decisionReason : undefined,
					enforcement: enforcement
						? {
								_id: enforcement._id,
								kind: enforcement.kind,
								status: enforcement.status,
								createdAt: enforcement.createdAt,
								restrictedCapabilities: canManage
									? enforcement.restrictedCapabilities
									: undefined,
								reasonCode: canManage ? enforcement.reasonCode : undefined,
								userVisibleReason: canManage
									? enforcement.userVisibleReason
									: undefined,
								expiresAt: canManage ? enforcement.expiresAt : undefined,
								createdBy: canManage
									? safePerson(await ctx.db.get(enforcement.createdBy))
									: undefined,
							}
						: null,
					canDecide: canManage && enforcement?.createdBy !== actor.userId,
				};
			}),
		);
	},
});

export const decideAppeal = mutation({
	args: {
		appealId: v.id("moderationAppeals"),
		decision: v.union(v.literal("upheld"), v.literal("overturned")),
		reason: v.string(),
	},
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "appeals.manage");
		const appeal = await ctx.db.get(args.appealId);
		if (appeal?.status !== "pending")
			throw new Error("Pending appeal not found");
		const enforcement = await ctx.db.get(appeal.enforcementId);
		if (!enforcement) throw new Error("Enforcement not found");
		if (enforcement.createdBy === actor.userId)
			throw new Error("Appeals require an independent reviewer");
		const reason = textBetween(args.reason, 10, 1000, "Decision reason");
		const now = Date.now();
		await ctx.db.patch(args.appealId, {
			status: args.decision,
			reviewedAt: now,
			reviewedBy: actor.userId,
			decisionReason: reason,
			recordExpiresAt: now + OPERATIONAL_RECORD_RETENTION_MS,
		});
		if (args.decision === "overturned" && enforcement.status === "active") {
			await ctx.db.patch(enforcement._id, {
				status: "revoked",
				revokedAt: now,
				revokedBy: actor.userId,
				revokeReason: `Appeal overturned: ${reason}`,
				recordExpiresAt: now + OPERATIONAL_RECORD_RETENTION_MS,
			});
		}
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "appeal.decided",
			targetType: "moderationAppeal",
			targetId: appeal._id,
			reasonCode: "appeal.independent_decision",
			metadata: { previousStatus: "pending", nextStatus: args.decision },
		});
	},
});
