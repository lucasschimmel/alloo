import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import {
	getActiveRoleAssignments,
	getPlatformAccess,
	requirePermission,
	writeAuditEvent,
} from "./platformAuth";
import {
	type PlatformRole,
	ROLE_LABELS,
	ROLE_RECORD_RETENTION_MS,
} from "./platformPolicy";

const platformRoleValidator = v.union(
	v.literal("owner"),
	v.literal("administrator"),
	v.literal("moderator"),
	v.literal("support"),
	v.literal("privacy_officer"),
	v.literal("auditor"),
);

function validateReason(reason: string): string {
	const normalized = reason.trim();
	if (normalized.length < 3 || normalized.length > 500) {
		throw new Error("A reason between 3 and 500 characters is required");
	}
	return normalized;
}

function safeUser(user: Doc<"users">) {
	return {
		_id: user._id,
		_creationTime: user._creationTime,
		username: user.username,
		displayName: user.displayName,
		image: user.image,
		isOnline: user.isOnline === true,
		lastSeenAt: user.lastSeenAt,
	};
}

async function activeOwners(
	ctx: Parameters<typeof getActiveRoleAssignments>[0],
) {
	const assignments = await ctx.db
		.query("platformRoleAssignments")
		.withIndex("by_role", (q) => q.eq("role", "owner"))
		.collect();
	const now = Date.now();
	return assignments.filter(
		(a) =>
			a.revokedAt === undefined &&
			(a.expiresAt === undefined || a.expiresAt > now),
	);
}

/** One-time deployment bootstrap. Invoke only from the trusted Convex control plane. */
export const bootstrapOwner = internalMutation({
	args: { userId: v.id("users"), reason: v.string() },
	handler: async (ctx, args) => {
		if (!(await ctx.db.get(args.userId))) throw new Error("User not found");
		if ((await activeOwners(ctx)).length > 0) {
			throw new Error("An active owner already exists");
		}
		const reason = validateReason(args.reason);
		const now = Date.now();
		const assignmentId = await ctx.db.insert("platformRoleAssignments", {
			userId: args.userId,
			role: "owner",
			assignedBy: args.userId,
			reason,
			assignedAt: now,
		});
		await writeAuditEvent(ctx, {
			actorId: args.userId,
			action: "role.bootstrap_owner",
			targetType: "platformRoleAssignment",
			targetId: assignmentId,
			reasonCode: "role.bootstrap",
			metadata: { role: "owner" },
		});
		return assignmentId;
	},
});

export const current = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return null;
		const access = await getPlatformAccess(ctx, userId);
		if (access.roles.length === 0) return null;
		return {
			...access,
			roleLabels: access.roles.map((role) => ROLE_LABELS[role]),
		};
	},
});

export const searchUsers = mutation({
	args: { search: v.string() },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "users.read");
		const search = args.search.trim();
		if (search.length < 2 || search.length > 50) {
			throw new Error("Search must contain between 2 and 50 characters");
		}
		const users = await ctx.db
			.query("users")
			.withSearchIndex("search_username", (q) => q.search("username", search))
			.take(20);
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "directory.searched",
			targetType: "userDirectory",
			targetId: "username_index",
			reasonCode: "directory.operational_lookup",
		});
		return users.map(safeUser);
	},
});

export const listAssignments = mutation({
	args: {},
	handler: async (ctx) => {
		const actor = await requirePermission(ctx, "roles.read");
		const assignments = await ctx.db.query("platformRoleAssignments").take(200);
		const canManage = actor.permissions.includes("roles.manage");
		const result = await Promise.all(
			assignments.map(async (assignment) => {
				const [user, latestReview] = await Promise.all([
					ctx.db.get(assignment.userId),
					ctx.db
						.query("platformRoleReviews")
						.withIndex("by_assignment", (q) =>
							q.eq("assignmentId", assignment._id),
						)
						.order("desc")
						.first(),
				]);
				return {
					...assignment,
					reason: canManage ? assignment.reason : undefined,
					revokeReason: canManage ? assignment.revokeReason : undefined,
					lastReviewReason: canManage ? latestReview?.reason : undefined,
					user: user ? safeUser(user) : null,
				};
			}),
		);
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "roles.listed",
			targetType: "platformRoleAssignment",
			targetId: "bounded_page",
			reasonCode: "roles.governance_review",
		});
		return result;
	},
});

export const assignRole = mutation({
	args: {
		userId: v.id("users"),
		role: platformRoleValidator,
		reason: v.string(),
		expiresAt: v.optional(v.float64()),
	},
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "roles.manage");
		if (actor.userId === args.userId)
			throw new Error("Self-promotion is not allowed");
		if (!(await ctx.db.get(args.userId))) throw new Error("User not found");
		if (
			!actor.roles.includes("owner") &&
			(args.role === "owner" || args.role === "administrator")
		) {
			throw new Error("Only an owner can assign governance roles");
		}
		if (args.expiresAt !== undefined && args.expiresAt <= Date.now()) {
			throw new Error("Expiry must be in the future");
		}
		const duplicate = (await getActiveRoleAssignments(ctx, args.userId)).some(
			(assignment) => assignment.role === args.role,
		);
		if (duplicate) throw new Error("This active role is already assigned");
		const reason = validateReason(args.reason);
		const assignmentId = await ctx.db.insert("platformRoleAssignments", {
			userId: args.userId,
			role: args.role,
			assignedBy: actor.userId,
			reason,
			assignedAt: Date.now(),
			expiresAt: args.expiresAt,
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "role.assigned",
			targetType: "platformRoleAssignment",
			targetId: assignmentId,
			reasonCode: "role.operational_assignment",
			metadata: {
				role: args.role as PlatformRole,
				expiresAt: args.expiresAt,
			},
		});
		return assignmentId;
	},
});

export const revokeRole = mutation({
	args: { assignmentId: v.id("platformRoleAssignments"), reason: v.string() },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "roles.manage");
		const assignment = await ctx.db.get(args.assignmentId);
		if (!assignment || assignment.revokedAt !== undefined) {
			throw new Error("Active assignment not found");
		}
		if (actor.userId === assignment.userId)
			throw new Error("Self-revocation is not allowed");
		if (
			!actor.roles.includes("owner") &&
			(assignment.role === "owner" || assignment.role === "administrator")
		) {
			throw new Error("Only an owner can revoke governance roles");
		}
		if (assignment.role === "owner" && (await activeOwners(ctx)).length <= 1) {
			throw new Error("The platform must keep at least one active owner");
		}
		const reason = validateReason(args.reason);
		const now = Date.now();
		const reviews = await ctx.db
			.query("platformRoleReviews")
			.withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
			.collect();
		for (const review of reviews) {
			await ctx.db.patch(review._id, {
				recordExpiresAt: now + ROLE_RECORD_RETENTION_MS,
			});
		}
		await ctx.db.patch(args.assignmentId, {
			revokedAt: now,
			revokedBy: actor.userId,
			revokeReason: reason,
			recordExpiresAt: now + ROLE_RECORD_RETENTION_MS,
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "role.revoked",
			targetType: "platformRoleAssignment",
			targetId: args.assignmentId,
			reasonCode: "role.operational_revocation",
			metadata: { role: assignment.role as PlatformRole },
		});
	},
});

export const reviewAssignment = mutation({
	args: { assignmentId: v.id("platformRoleAssignments"), reason: v.string() },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "roles.manage");
		const assignment = await ctx.db.get(args.assignmentId);
		if (!assignment) throw new Error("Assignment not found");
		if (
			assignment.revokedAt !== undefined ||
			(assignment.expiresAt !== undefined && assignment.expiresAt <= Date.now())
		) {
			throw new Error("Only an active assignment can be reviewed");
		}
		const reason = validateReason(args.reason);
		const reviewedAt = Date.now();
		await ctx.db.insert("platformRoleReviews", {
			assignmentId: assignment._id,
			reviewerId: actor.userId,
			reason,
			reviewedAt,
		});
		await ctx.db.patch(args.assignmentId, {
			lastReviewedAt: reviewedAt,
			reviewedBy: actor.userId,
		});
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "role.reviewed",
			targetType: "platformRoleAssignment",
			targetId: args.assignmentId,
			reasonCode: "role.periodic_review",
			metadata: { role: assignment.role as PlatformRole },
		});
	},
});

export const overview = mutation({
	args: {},
	handler: async (ctx) => {
		const actor = await requirePermission(ctx, "dashboard.access");
		const canReadRoles = actor.permissions.includes("roles.read");
		const canReadReports = actor.permissions.includes("reports.read");
		const canReadAppeals = actor.permissions.includes("appeals.read");
		const canReadPrivacy = actor.permissions.includes("privacy_requests.read");
		const [assignments, pendingReports, pendingAppeals, privacyRequests] =
			await Promise.all([
				canReadRoles
					? ctx.db.query("platformRoleAssignments").take(201)
					: Promise.resolve([]),
				canReadReports
					? ctx.db
							.query("moderationReports")
							.withIndex("by_status", (q) => q.eq("status", "pending"))
							.take(101)
					: Promise.resolve([]),
				canReadAppeals
					? ctx.db
							.query("moderationAppeals")
							.withIndex("by_status", (q) => q.eq("status", "pending"))
							.take(101)
					: Promise.resolve([]),
				canReadPrivacy
					? ctx.db
							.query("privacyRequests")
							.withIndex("by_status", (q) => q.eq("status", "submitted"))
							.take(101)
					: Promise.resolve([]),
			]);
		const now = Date.now();
		const result = {
			activeStaff: canReadRoles
				? assignments.filter(
						(a) =>
							a.revokedAt === undefined &&
							(a.expiresAt === undefined || a.expiresAt > now),
					).length
				: null,
			pendingReports: canReadReports ? pendingReports.length : null,
			pendingAppeals: canReadAppeals ? pendingAppeals.length : null,
			openPrivacyRequests: canReadPrivacy ? privacyRequests.length : null,
			countsAreCapped:
				assignments.length > 200 ||
				pendingReports.length > 100 ||
				pendingAppeals.length > 100 ||
				privacyRequests.length > 100,
		};
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "dashboard.opened",
			targetType: "dashboard",
			targetId: "overview",
			reasonCode: "dashboard.role_scoped_summary",
		});
		return result;
	},
});
