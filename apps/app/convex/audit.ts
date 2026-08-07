import { paginationOptsValidator } from "convex/server";
import { internal } from "./_generated/api";
import { internalMutation, mutation } from "./_generated/server";
import {
	requirePermission,
	writeAuditEvent,
	writeSystemAuditEvent,
} from "./platformAuth";
import {
	OPERATIONAL_RECORD_RETENTION_MS,
	ROLE_RECORD_RETENTION_MS,
} from "./platformPolicy";

const PURGE_BATCH_SIZE = 200;

export const list = mutation({
	args: { paginationOpts: paginationOptsValidator },
	handler: async (ctx, args) => {
		const actor = await requirePermission(ctx, "audit.read");
		await writeAuditEvent(ctx, {
			actorId: actor.userId,
			action: "audit.listed",
			targetType: "platformAuditEvent",
			targetId: "bounded_page",
			reasonCode: "audit.accountability_review",
		});
		const result = await ctx.db
			.query("platformAuditEvents")
			.withIndex("by_created_at")
			.order("desc")
			.paginate(args.paginationOpts);
		return {
			...result,
			page: await Promise.all(
				result.page.map(async (event) => {
					const actor = event.actorId ? await ctx.db.get(event.actorId) : null;
					return {
						...event,
						actor: actor
							? {
									_id: actor._id,
									username: actor.username,
									displayName: actor.displayName,
									image: actor.image,
								}
							: null,
					};
				}),
			),
		};
	},
});

/** Daily bounded retention pass; the cron repeats until the expired tail is gone. */
export const expireAndPurge = internalMutation({
	args: {},
	handler: async (ctx) => {
		const expiredAudit = await ctx.db
			.query("platformAuditEvents")
			.withIndex("by_expiry", (q) => q.lt("expiresAt", Date.now()))
			.take(PURGE_BATCH_SIZE);
		for (const event of expiredAudit) await ctx.db.delete(event._id);

		const elapsedEnforcements = await ctx.db
			.query("accountEnforcements")
			.withIndex("by_status_expiry", (q) =>
				q.eq("status", "active").gt("expiresAt", 0).lt("expiresAt", Date.now()),
			)
			.take(PURGE_BATCH_SIZE);
		for (const enforcement of elapsedEnforcements) {
			await ctx.db.patch(enforcement._id, {
				status: "expired",
				recordExpiresAt: Date.now() + OPERATIONAL_RECORD_RETENTION_MS,
			});
		}

		const expiredAssignments = await ctx.db
			.query("platformRoleAssignments")
			.withIndex("by_expiry", (q) =>
				q.gt("expiresAt", 0).lt("expiresAt", Date.now()),
			)
			.filter((q) =>
				q.and(
					q.eq(q.field("expiredAt"), undefined),
					q.eq(q.field("revokedAt"), undefined),
				),
			)
			.take(PURGE_BATCH_SIZE);
		for (const assignment of expiredAssignments) {
			const expiredAt = Date.now();
			const reviews = await ctx.db
				.query("platformRoleReviews")
				.withIndex("by_assignment", (q) => q.eq("assignmentId", assignment._id))
				.collect();
			for (const review of reviews) {
				await ctx.db.patch(review._id, {
					recordExpiresAt: expiredAt + ROLE_RECORD_RETENTION_MS,
				});
			}
			await ctx.db.patch(assignment._id, {
				expiredAt,
				recordExpiresAt: expiredAt + ROLE_RECORD_RETENTION_MS,
			});
			await writeSystemAuditEvent(ctx, {
				action: "role.expired",
				targetType: "platformRoleAssignment",
				targetId: assignment._id,
				reasonCode: "role.scheduled_expiry",
				metadata: { role: assignment.role, expiresAt: assignment.expiresAt },
			});
		}

		const contentExpiredReports = await ctx.db
			.query("moderationReports")
			.withIndex("by_content_expiry", (q) =>
				q.gt("contentExpiresAt", 0).lt("contentExpiresAt", Date.now()),
			)
			.filter((q) => q.eq(q.field("contentPurgedAt"), undefined))
			.take(PURGE_BATCH_SIZE);
		for (const report of contentExpiredReports) {
			await ctx.db.patch(report._id, {
				conversationId: undefined,
				messageId: undefined,
				details: undefined,
				resolution: undefined,
				contentPurgedAt: Date.now(),
			});
		}

		const recordExpiredReports = await ctx.db
			.query("moderationReports")
			.withIndex("by_record_expiry", (q) =>
				q.gt("recordExpiresAt", 0).lt("recordExpiresAt", Date.now()),
			)
			.take(PURGE_BATCH_SIZE);
		for (const report of recordExpiredReports) await ctx.db.delete(report._id);

		const recordExpiredAppeals = await ctx.db
			.query("moderationAppeals")
			.withIndex("by_record_expiry", (q) =>
				q.gt("recordExpiresAt", 0).lt("recordExpiresAt", Date.now()),
			)
			.take(PURGE_BATCH_SIZE);
		for (const appeal of recordExpiredAppeals) await ctx.db.delete(appeal._id);

		const recordExpiredEnforcements = await ctx.db
			.query("accountEnforcements")
			.withIndex("by_record_expiry", (q) =>
				q.gt("recordExpiresAt", 0).lt("recordExpiresAt", Date.now()),
			)
			.take(PURGE_BATCH_SIZE);
		let deletedEnforcements = 0;
		for (const enforcement of recordExpiredEnforcements) {
			const appeals = await ctx.db
				.query("moderationAppeals")
				.withIndex("by_enforcement", (q) =>
					q.eq("enforcementId", enforcement._id),
				)
				.collect();
			if (appeals.some((appeal) => appeal.status === "pending")) {
				await ctx.db.patch(enforcement._id, { recordExpiresAt: undefined });
				continue;
			}
			await ctx.db.delete(enforcement._id);
			deletedEnforcements += 1;
		}

		const recordExpiredPrivacyRequests = await ctx.db
			.query("privacyRequests")
			.withIndex("by_record_expiry", (q) =>
				q.gt("recordExpiresAt", 0).lt("recordExpiresAt", Date.now()),
			)
			.take(PURGE_BATCH_SIZE);
		for (const request of recordExpiredPrivacyRequests) {
			await ctx.db.delete(request._id);
		}

		const recordExpiredAssignments = await ctx.db
			.query("platformRoleAssignments")
			.withIndex("by_record_expiry", (q) =>
				q.gt("recordExpiresAt", 0).lt("recordExpiresAt", Date.now()),
			)
			.take(PURGE_BATCH_SIZE);
		for (const assignment of recordExpiredAssignments) {
			await ctx.db.delete(assignment._id);
		}

		const recordExpiredRoleReviews = await ctx.db
			.query("platformRoleReviews")
			.withIndex("by_record_expiry", (q) =>
				q.gt("recordExpiresAt", 0).lt("recordExpiresAt", Date.now()),
			)
			.take(PURGE_BATCH_SIZE);
		for (const review of recordExpiredRoleReviews)
			await ctx.db.delete(review._id);
		if (
			expiredAudit.length === PURGE_BATCH_SIZE ||
			elapsedEnforcements.length === PURGE_BATCH_SIZE ||
			expiredAssignments.length === PURGE_BATCH_SIZE ||
			contentExpiredReports.length === PURGE_BATCH_SIZE ||
			recordExpiredReports.length === PURGE_BATCH_SIZE ||
			recordExpiredAppeals.length === PURGE_BATCH_SIZE ||
			recordExpiredEnforcements.length === PURGE_BATCH_SIZE ||
			recordExpiredPrivacyRequests.length === PURGE_BATCH_SIZE ||
			recordExpiredAssignments.length === PURGE_BATCH_SIZE ||
			recordExpiredRoleReviews.length === PURGE_BATCH_SIZE
		) {
			await ctx.scheduler.runAfter(0, internal.audit.expireAndPurge, {});
		}
		return {
			deletedAuditEvents: expiredAudit.length,
			expiredEnforcements: elapsedEnforcements.length,
			expiredAssignments: expiredAssignments.length,
			redactedReports: contentExpiredReports.length,
			deletedReports: recordExpiredReports.length,
			deletedAppeals: recordExpiredAppeals.length,
			deletedEnforcements,
			deletedPrivacyRequests: recordExpiredPrivacyRequests.length,
			deletedAssignments: recordExpiredAssignments.length,
			deletedRoleReviews: recordExpiredRoleReviews.length,
		};
	},
});
