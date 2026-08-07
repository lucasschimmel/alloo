import { getAuthUserId } from "@convex-dev/auth/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import {
	AUDIT_RETENTION_MS,
	hasPermission,
	type PlatformPermission,
	type PlatformRole,
	permissionsForRoles,
} from "./platformPolicy";

type DatabaseCtx = QueryCtx | MutationCtx;

function assignmentIsActive(
	assignment: Doc<"platformRoleAssignments">,
	now = Date.now(),
): boolean {
	return (
		assignment.revokedAt === undefined &&
		(assignment.expiresAt === undefined || assignment.expiresAt > now)
	);
}

export async function getActiveRoleAssignments(
	ctx: DatabaseCtx,
	userId: Id<"users">,
): Promise<Doc<"platformRoleAssignments">[]> {
	const assignments = await ctx.db
		.query("platformRoleAssignments")
		.withIndex("by_user", (q) => q.eq("userId", userId))
		.collect();
	return assignments.filter((assignment) => assignmentIsActive(assignment));
}

export async function getPlatformAccess(ctx: DatabaseCtx, userId: Id<"users">) {
	const assignments = await getActiveRoleAssignments(ctx, userId);
	const roles = [
		...new Set(assignments.map((assignment) => assignment.role)),
	] as PlatformRole[];
	return { roles, permissions: permissionsForRoles(roles) };
}

export async function requirePermission(
	ctx: DatabaseCtx,
	permission: PlatformPermission,
) {
	const userId = await getAuthUserId(ctx);
	if (!userId) throw new Error("Not authenticated");
	const access = await getPlatformAccess(ctx, userId);
	if (!hasPermission(access.roles, permission)) {
		throw new Error(`Missing platform permission: ${permission}`);
	}
	return { userId, ...access };
}

export async function writeAuditEvent(
	ctx: MutationCtx,
	args: {
		actorId?: Id<"users">;
		action: string;
		targetType: string;
		targetId: string;
		reasonCode: string;
		metadata?: {
			role?: PlatformRole;
			previousStatus?: string;
			nextStatus?: string;
			expiresAt?: number;
		};
	},
) {
	if (!/^[a-z0-9_.-]{3,100}$/.test(args.reasonCode)) {
		throw new Error("Audit reason codes must be content-free identifiers");
	}
	const now = Date.now();
	return await ctx.db.insert("platformAuditEvents", {
		...args,
		createdAt: now,
		expiresAt: now + AUDIT_RETENTION_MS,
	});
}

export async function writeSystemAuditEvent(
	ctx: MutationCtx,
	args: Omit<Parameters<typeof writeAuditEvent>[1], "actorId">,
) {
	return await writeAuditEvent(ctx, { ...args, actorId: undefined });
}

export type RestrictedCapability =
	| "send_messages"
	| "create_conversations"
	| "join_conversations"
	| "start_calls";

/** Enforces capability-scoped restrictions while preserving access to recourse. */
export async function requireCapability(
	ctx: DatabaseCtx,
	userId: Id<"users">,
	capability: RestrictedCapability,
): Promise<void> {
	const enforcements = await ctx.db
		.query("accountEnforcements")
		.withIndex("by_user_status", (q) =>
			q.eq("userId", userId).eq("status", "active"),
		)
		.collect();
	const now = Date.now();
	const blocking = enforcements.find(
		(enforcement) =>
			(enforcement.expiresAt === undefined || enforcement.expiresAt > now) &&
			enforcement.restrictedCapabilities.includes(capability),
	);
	if (blocking) {
		throw new Error(`Account restricted: ${blocking.userVisibleReason}`);
	}
}
