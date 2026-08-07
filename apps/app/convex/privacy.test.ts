import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { asUser, seedUser, setupTest } from "./test.setup";

async function bootstrapOwner(
	t: ReturnType<typeof setupTest>,
	userId: Id<"users">,
) {
	await t.mutation(internal.staff.bootstrapOwner, {
		userId,
		reason: "Initial platform owner",
	});
}

describe("privacy requests", () => {
	it("T-AC12 lets every authenticated user submit and follow a request", async () => {
		const t = setupTest();
		const userId = await seedUser(t, "requester");
		const requestId = await asUser(t, userId).mutation(
			api.privacy.createRequest,
			{
				type: "access",
				details: "I want to understand the data attached to my account.",
			},
		);
		const [request] = await asUser(t, userId).query(api.privacy.myRequests, {});
		expect(request).toMatchObject({ _id: requestId, status: "submitted" });
		expect(request.dueAt).toBeGreaterThan(request.createdAt);
	});

	it("T-AC12a rejects duplicate active requests and oversized details", async () => {
		const t = setupTest();
		const userId = await seedUser(t, "requester");
		await asUser(t, userId).mutation(api.privacy.createRequest, {
			type: "export",
		});
		await expect(
			asUser(t, userId).mutation(api.privacy.createRequest, { type: "export" }),
		).rejects.toThrow(/already being processed/);
		await expect(
			asUser(t, userId).mutation(api.privacy.createRequest, {
				type: "access",
				details: "x".repeat(2001),
			}),
		).rejects.toThrow(/2000/);
	});

	it("T-AC13 separates privacy operations from support and moderation", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const support = await seedUser(t, "support");
		const privacyOfficer = await seedUser(t, "privacy");
		const requester = await seedUser(t, "requester");
		await bootstrapOwner(t, owner);
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: support,
			role: "support",
			reason: "Customer assistance",
		});
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: privacyOfficer,
			role: "privacy_officer",
			reason: "Privacy request operations",
		});
		await asUser(t, requester).mutation(api.privacy.createRequest, {
			type: "deletion",
		});
		await expect(
			asUser(t, support).mutation(api.privacy.listRequests, {
				status: "submitted",
			}),
		).rejects.toThrow(/privacy_requests.read/);
		expect(
			await asUser(t, privacyOfficer).mutation(api.privacy.listRequests, {
				status: "submitted",
			}),
		).toHaveLength(1);
	});

	it("T-AC13a gives auditors metadata only and audits every queue read", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const auditor = await seedUser(t, "auditor");
		const requester = await seedUser(t, "requester");
		await bootstrapOwner(t, owner);
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: auditor,
			role: "auditor",
			reason: "Independent accountability review",
		});
		await asUser(t, requester).mutation(api.privacy.createRequest, {
			type: "deletion",
			details:
				"A private narrative that operational privacy staff must assess.",
		});
		const [metadata] = await asUser(t, auditor).mutation(
			api.privacy.listRequests,
			{ status: "submitted" },
		);
		expect(metadata.details).toBeUndefined();
		expect(metadata.resolution).toBeUndefined();
		expect(metadata.requester).toBeNull();
		const [operational] = await asUser(t, owner).mutation(
			api.privacy.listRequests,
			{ status: "submitted" },
		);
		expect(operational.details).toContain("private narrative");
		expect(operational.requester?.id).toBe(requester);
		const events = await t.run(async (ctx) =>
			ctx.db
				.query("platformAuditEvents")
				.withIndex("by_actor_created_at", (q) => q.eq("actorId", auditor))
				.collect(),
		);
		expect(
			events.some((event) => event.action === "privacy_requests.listed"),
		).toBe(true);
		expect(JSON.stringify(events)).not.toContain("private narrative");
	});

	it("T-AC14 audits assignment and resolution without deleting history", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const officer = await seedUser(t, "privacy");
		const requester = await seedUser(t, "requester");
		await bootstrapOwner(t, owner);
		await asUser(t, owner).mutation(api.staff.assignRole, {
			userId: officer,
			role: "privacy_officer",
			reason: "Privacy request operations",
		});
		const requestId = await asUser(t, requester).mutation(
			api.privacy.createRequest,
			{ type: "rectification", details: "My profile needs correction." },
		);
		await asUser(t, officer).mutation(api.privacy.assignRequest, { requestId });
		await asUser(t, officer).mutation(api.privacy.resolveRequest, {
			requestId,
			status: "completed",
			resolution: "The requested account correction has been completed.",
		});
		const [request] = await asUser(t, requester).query(
			api.privacy.myRequests,
			{},
		);
		expect(request.status).toBe("completed");
		expect(request).not.toHaveProperty("assignedTo");
		expect(request).not.toHaveProperty("closedAt");
		expect(request).not.toHaveProperty("recordExpiresAt");
		const actions = await t.run(async (ctx) =>
			(await ctx.db.query("platformAuditEvents").collect()).map(
				(event) => event.action,
			),
		);
		expect(actions).toContain("privacy_request.assigned");
		expect(actions).toContain("privacy_request.resolved");
	});

	it("T-AC14a filters queues and refuses to resolve a closed request twice", async () => {
		const t = setupTest();
		const owner = await seedUser(t, "owner");
		const requester = await seedUser(t, "requester");
		await bootstrapOwner(t, owner);
		const requestId = await asUser(t, requester).mutation(
			api.privacy.createRequest,
			{ type: "objection" },
		);
		await asUser(t, owner).mutation(api.privacy.resolveRequest, {
			requestId,
			status: "rejected",
			resolution: "The stated processing is required for this service.",
		});
		expect(
			await asUser(t, owner).mutation(api.privacy.listRequests, {
				status: "rejected",
			}),
		).toHaveLength(1);
		await expect(
			asUser(t, owner).mutation(api.privacy.resolveRequest, {
				requestId,
				status: "completed",
				resolution: "Attempting to close the request again.",
			}),
		).rejects.toThrow(/already closed/);
	});
});

describe("audit retention", () => {
	it("T-AC15 deletes only expired audit events and expires elapsed sanctions", async () => {
		const t = setupTest();
		const userId = await seedUser(t, "user");
		const moderator = await seedUser(t, "moderator");
		const now = Date.now();
		const { expiredEvent, currentEvent, enforcementId } = await t.run(
			async (ctx) => ({
				expiredEvent: await ctx.db.insert("platformAuditEvents", {
					actorId: moderator,
					action: "expired",
					targetType: "test",
					targetId: "expired",
					reasonCode: "retention.test",
					createdAt: now - 100,
					expiresAt: now - 1,
				}),
				currentEvent: await ctx.db.insert("platformAuditEvents", {
					actorId: moderator,
					action: "current",
					targetType: "test",
					targetId: "current",
					reasonCode: "retention.test",
					createdAt: now,
					expiresAt: now + 100_000,
				}),
				enforcementId: await ctx.db.insert("accountEnforcements", {
					userId,
					kind: "restriction",
					restrictedCapabilities: ["send_messages"],
					status: "active",
					reasonCode: "test",
					userVisibleReason: "A temporary test restriction.",
					createdBy: moderator,
					createdAt: now - 100,
					expiresAt: now - 1,
				}),
			}),
		);
		await t.mutation(internal.audit.expireAndPurge, {});
		await t.run(async (ctx) => {
			expect(await ctx.db.get(expiredEvent)).toBeNull();
			expect(await ctx.db.get(currentEvent)).not.toBeNull();
			expect((await ctx.db.get(enforcementId))?.status).toBe("expired");
		});
	});
});
