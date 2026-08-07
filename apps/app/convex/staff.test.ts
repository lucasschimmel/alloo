import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
	PLATFORM_PERMISSIONS,
	type PlatformPermission,
	type PlatformRole,
	ROLE_PERMISSIONS,
} from "./platformPolicy";
import { asUser, seedUser, setupTest } from "./test.setup";

async function bootstrapOwner(
	t: ReturnType<typeof setupTest>,
	userId: Awaited<ReturnType<typeof seedUser>>,
) {
	return await t.mutation(internal.staff.bootstrapOwner, {
		userId,
		reason: "Initial platform owner",
	});
}

function permissionProbe(
	t: ReturnType<typeof setupTest>,
	userId: Id<"users">,
	permission: PlatformPermission,
	ids: {
		reportId: Id<"moderationReports">;
		enforcementId: Id<"accountEnforcements">;
		appealId: Id<"moderationAppeals">;
		privacyRequestId: Id<"privacyRequests">;
	},
) {
	const user = asUser(t, userId);
	switch (permission) {
		case "dashboard.access":
			return user.mutation(api.staff.overview, {});
		case "users.read":
			return user.mutation(api.staff.searchUsers, { search: "probe" });
		case "roles.read":
			return user.mutation(api.staff.listAssignments, {});
		case "roles.manage":
			return user.mutation(api.staff.assignRole, {
				userId,
				role: "support",
				reason: "Permission probe",
			});
		case "reports.read":
			return user.mutation(api.moderation.listReports, { status: "pending" });
		case "reports.manage":
			return user.mutation(api.moderation.updateReport, {
				reportId: ids.reportId,
				status: "reviewing",
			});
		case "reported_content.read":
			return user.mutation(api.moderation.openReport, {
				reportId: ids.reportId,
				reason: "Permission probe",
			});
		case "enforcements.manage":
			return user.mutation(api.moderation.revokeEnforcement, {
				enforcementId: ids.enforcementId,
				reason: "Permission probe",
			});
		case "appeals.read":
			return user.mutation(api.moderation.listAppeals, { status: "pending" });
		case "appeals.manage":
			return user.mutation(api.moderation.decideAppeal, {
				appealId: ids.appealId,
				decision: "upheld",
				reason: "Permission probe decision",
			});
		case "privacy_requests.read":
			return user.mutation(api.privacy.listRequests, { status: "submitted" });
		case "privacy_requests.manage":
			return user.mutation(api.privacy.assignRequest, {
				requestId: ids.privacyRequestId,
			});
		case "audit.read":
			return user.mutation(api.audit.list, {
				paginationOpts: { cursor: null, numItems: 1 },
			});
	}
}

describe("staff authority", () => {
	it("T-AC1a refuses to bootstrap a missing user", async () => {
		const t = setupTest();
		const removed = await seedUser(t, "removed");
		await t.run(async (ctx) => ctx.db.delete(removed));
		await expect(bootstrapOwner(t, removed)).rejects.toThrow(/User not found/);
	});

	it("T-AC1 gives an ordinary authenticated user no staff access", async () => {
		const t = setupTest();
		const userId = await seedUser(t, "ordinary");
		expect(await asUser(t, userId).query(api.staff.current, {})).toBeNull();
		await expect(
			asUser(t, userId).mutation(api.staff.searchUsers, { search: "or" }),
		).rejects.toThrow(/Missing platform permission/);
	});

	it("T-AC2 bootstraps exactly one owner and audits it", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		await bootstrapOwner(t, owner);
		expect(
			(await asUser(t, owner).query(api.staff.current, {}))?.roles,
		).toEqual(["owner"]);
		await expect(bootstrapOwner(t, await seedUser(t, "other"))).rejects.toThrow(
			/already exists/,
		);
		const audit = await t.run(async (ctx) =>
			ctx.db.query("platformAuditEvents").collect(),
		);
		expect(audit).toHaveLength(1);
		expect(audit[0]).toMatchObject({
			action: "role.bootstrap_owner",
			actorId: owner,
		});
		const auditPage = await asUser(t, owner).mutation(api.audit.list, {
			paginationOpts: { cursor: null, numItems: 10 },
		});
		expect(
			auditPage.page.find((event) => event.action === "role.bootstrap_owner")
				?.actor,
		).toMatchObject({ _id: owner, username: "owner" });
	});

	it("T-AC3 lets owners assign roles but forbids self-promotion", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const moderator = await seedUser(t, "moderator");
		await bootstrapOwner(t, owner);
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: moderator,
			role: "moderator",
			reason: "Trusted moderation operator",
		});
		expect(
			(await asUser(t, moderator).query(api.staff.current, {}))?.permissions,
		).toContain("enforcements.manage");
		await expect(
			asUser(t, owner).mutation(api.staff.assignRole, {
				userId: owner,
				role: "moderator",
				reason: "Self assignment",
			}),
		).rejects.toThrow(/Self-promotion/);
	});

	it("T-AC4 prevents administrators from assigning owner or administrator", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const admin = await seedUser(t, "admin");
		const target = await seedUser(t, "target");
		await bootstrapOwner(t, owner);
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: admin,
			role: "administrator",
			reason: "Platform operations",
		});
		for (const role of ["owner", "administrator"] as const) {
			await expect(
				asUser(t, admin).mutation(api.staff.assignRole, {
					userId: target,
					role,
					reason: "Escalate governance",
				}),
			).rejects.toThrow(/Only an owner/);
		}
	});

	it("T-AC5 ignores expired and revoked assignments", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const target = await seedUser(t, "target");
		await bootstrapOwner(t, owner);
		const expired = await t.run(async (ctx) =>
			ctx.db.insert("platformRoleAssignments", {
				userId: target,
				role: "support",
				assignedBy: owner,
				reason: "Temporary",
				assignedAt: Date.now() - 20,
				expiresAt: Date.now() - 10,
			}),
		);
		expect(expired).toBeDefined();
		expect(await asUser(t, target).query(api.staff.current, {})).toBeNull();
		const assignmentId = await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: target,
			role: "support",
			reason: "Customer support",
		});
		await asUser(t, owner).mutation(api.staff.revokeRole, {
			assignmentId,
			reason: "Rotation completed",
		});
		expect(await asUser(t, target).query(api.staff.current, {})).toBeNull();
	});

	it("T-AC6 returns only the safe directory projection", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const target = await t.run(async (ctx) =>
			ctx.db.insert("users", {
				username: "camille",
				displayName: "Camille",
				email: "private@example.test",
				bio: "private",
			}),
		);
		await bootstrapOwner(t, owner);
		const [result] = await asUser(t, owner).mutation(api.staff.searchUsers, {
			search: "cam",
		});
		expect(result?._id).toBe(target);
		expect(result).not.toHaveProperty("email");
		expect(result).not.toHaveProperty("bio");
	});

	it("T-AC7 validates searches and assignment boundaries", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const target = await seedUser(t, "target");
		await bootstrapOwner(t, owner);
		for (const search of ["x", "x".repeat(51)]) {
			await expect(
				asUser(t, owner).mutation(api.staff.searchUsers, { search }),
			).rejects.toThrow(/between 2 and 50/);
		}
		await expect(
			asUser(t, owner).mutation(api.staff.assignRole, {
				userId: target,
				role: "support",
				reason: "Temporary",
				expiresAt: Date.now() - 1,
			}),
		).rejects.toThrow(/future/);
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: target,
			role: "support",
			reason: "Customer support",
		});
		await expect(
			asUser(t, owner).mutation(api.staff.assignRole, {
				userId: target,
				role: "support",
				reason: "Duplicate support",
			}),
		).rejects.toThrow(/already assigned/);
	});

	it("T-AC8 preserves an active owner and supports access reviews", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const secondOwner = await seedUser(t, "second_owner");
		const target = await seedUser(t, "target");
		const firstOwnerAssignment = await bootstrapOwner(t, owner);
		await expect(
			asUser(t, owner).mutation(api.staff.revokeRole, {
				assignmentId: firstOwnerAssignment,
				reason: "Try self removal",
			}),
		).rejects.toThrow(/Self-revocation/);
		const secondOwnerAssignment = await asUser(t, owner).mutation(
			api.staff.assignRole,
			{ userId: secondOwner, role: "owner", reason: "Governance continuity" },
		);
		const supportAssignment = await asUser(t, owner).mutation(
			api.staff.assignRole,
			{ userId: target, role: "support", reason: "Customer support" },
		);
		await asUser(t, owner).mutation(api.staff.reviewAssignment, {
			assignmentId: supportAssignment,
			reason: "Quarterly access review",
		});
		await asUser(t, owner).mutation(api.staff.revokeRole, {
			assignmentId: secondOwnerAssignment,
			reason: "Governance rotation",
		});
		const assignments = await asUser(t, owner).mutation(
			api.staff.listAssignments,
			{},
		);
		expect(
			assignments.find((a) => a._id === supportAssignment)?.lastReviewedAt,
		).toBeTypeOf("number");
		expect(
			assignments.find((a) => a._id === supportAssignment)?.lastReviewReason,
		).toBe("Quarterly access review");
		const reviews = await t.run(async (ctx) =>
			ctx.db
				.query("platformRoleReviews")
				.withIndex("by_assignment", (q) =>
					q.eq("assignmentId", supportAssignment),
				)
				.collect(),
		);
		expect(reviews).toHaveLength(1);
		expect(reviews[0]).toMatchObject({
			reviewerId: owner,
			reason: "Quarterly access review",
		});
		expect(
			(await asUser(t, owner).mutation(api.staff.overview, {})).activeStaff,
		).toBe(2);
	});

	it("T-AC-01 behaviorally enforces every role-permission boundary", async () => {
		for (const role of [
			"owner",
			"administrator",
			"moderator",
			"support",
			"privacy_officer",
			"auditor",
		] satisfies PlatformRole[]) {
			const t = setupTest();
			const owner = await seedUser(t, `owner_${role}`);
			const actor =
				role === "owner" ? owner : await seedUser(t, `actor_${role}`);
			await bootstrapOwner(t, owner);
			if (role !== "owner") {
				await asUser(t, owner).mutation(api.staff.assignRole, {
					userId: actor,
					role,
					reason: "Behavioral authorization test",
				});
			}
			const ids = await t.run(async (ctx) => {
				const now = Date.now();
				const reportId = await ctx.db.insert("moderationReports", {
					reporterId: owner,
					targetUserId: actor,
					category: "spam",
					status: "pending",
					priority: "normal",
					createdAt: now,
					updatedAt: now,
				});
				const enforcementId = await ctx.db.insert("accountEnforcements", {
					userId: actor,
					kind: "warning",
					restrictedCapabilities: [],
					status: "active",
					reasonCode: "permission_probe",
					userVisibleReason: "A test-only permission probe enforcement.",
					createdBy: owner,
					createdAt: now,
				});
				const appealId = await ctx.db.insert("moderationAppeals", {
					enforcementId,
					userId: actor,
					reason: "A test-only permission probe appeal.",
					status: "pending",
					createdAt: now,
				});
				const privacyRequestId = await ctx.db.insert("privacyRequests", {
					userId: actor,
					type: "access",
					status: "submitted",
					createdAt: now,
					updatedAt: now,
					dueAt: now + 1_000,
				});
				return { reportId, enforcementId, appealId, privacyRequestId };
			});
			for (const permission of PLATFORM_PERMISSIONS) {
				try {
					await permissionProbe(t, actor, permission, ids);
					if (!ROLE_PERMISSIONS[role].includes(permission)) {
						throw new Error(`Expected ${role} to be denied ${permission}`);
					}
				} catch (cause) {
					const message =
						cause instanceof Error ? cause.message : String(cause);
					if (ROLE_PERMISSIONS[role].includes(permission)) {
						expect(message).not.toContain("Missing platform permission");
					} else {
						expect(message).toContain(
							`Missing platform permission: ${permission}`,
						);
					}
				}
			}
		}
	});

	it("T-AC-05 gives support no cross-team dashboard counters", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const support = await seedUser(t, "support");
		await bootstrapOwner(t, owner);
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: support,
			role: "support",
			reason: "Customer assistance",
		});
		expect(
			await asUser(t, support).mutation(api.staff.overview, {}),
		).toMatchObject({
			activeStaff: null,
			pendingReports: null,
			pendingAppeals: null,
			openPrivacyRequests: null,
		});
	});

	it("T-AC-04 emits an immutable system event when a role expires", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const target = await seedUser(t, "temporary");
		await bootstrapOwner(t, owner);
		const assignmentId = await t.run(async (ctx) =>
			ctx.db.insert("platformRoleAssignments", {
				userId: target,
				role: "support",
				assignedBy: owner,
				reason: "Temporary coverage",
				assignedAt: Date.now() - 100,
				expiresAt: Date.now() - 1,
			}),
		);
		await t.mutation(internal.audit.expireAndPurge, {});
		await t.run(async (ctx) => {
			expect((await ctx.db.get(assignmentId))?.expiredAt).toBeTypeOf("number");
			const event = await ctx.db
				.query("platformAuditEvents")
				.withIndex("by_target", (q) =>
					q
						.eq("targetType", "platformRoleAssignment")
						.eq("targetId", assignmentId),
				)
				.filter((q) => q.eq(q.field("action"), "role.expired"))
				.unique();
			expect(event).toMatchObject({
				action: "role.expired",
				reasonCode: "role.scheduled_expiry",
			});
			expect(event?.actorId).toBeUndefined();
		});
	});
});
