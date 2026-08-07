import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { asUser, seedDm, seedUser, setupTest } from "./test.setup";

async function bootstrapOwner(
	t: ReturnType<typeof setupTest>,
	userId: Id<"users">,
) {
	await t.mutation(internal.staff.bootstrapOwner, {
		userId,
		reason: "Initial platform owner",
	});
}

async function assignRole(
	t: ReturnType<typeof setupTest>,
	owner: Id<"users">,
	userId: Id<"users">,
	role: "moderator" | "support",
) {
	await asUser(t, owner).mutation(api.staff.assignRole, {
		userId,
		role,
		reason: "Operational responsibility",
	});
}

async function claimReport(
	t: ReturnType<typeof setupTest>,
	moderator: Id<"users">,
	reportId: Id<"moderationReports">,
) {
	await asUser(t, moderator).mutation(api.moderation.updateReport, {
		reportId,
		status: "reviewing",
	});
}

async function reportedMessageFixture() {
	const t = setupTest();
	const owner = await seedUser(t, "owner");
	const reporter = await seedUser(t, "reporter");
	const target = await seedUser(t, "target");
	const moderator = await seedUser(t, "moderator");
	const reviewer = await seedUser(t, "reviewer");
	await bootstrapOwner(t, owner);
	await assignRole(t, owner, moderator, "moderator");
	await assignRole(t, owner, reviewer, "moderator");
	const conversationId = await seedDm(t, reporter, target);
	await asUser(t, target).mutation(api.messages.send, {
		conversationId,
		content: "A reported message",
	});
	const message = await t.run(async (ctx) =>
		ctx.db
			.query("messages")
			.withIndex("by_conversation", (q) =>
				q.eq("conversationId", conversationId),
			)
			.first(),
	);
	if (!message) throw new Error("Message fixture missing");
	const reportId = await asUser(t, reporter).mutation(
		api.moderation.createReport,
		{
			messageId: message._id,
			category: "harassment",
			details: "Repeated unwanted contact",
		},
	);
	return { t, owner, reporter, target, moderator, reviewer, reportId, message };
}

describe("moderation reports", () => {
	it("T-AC7 accepts only reports for a message the reporter can see", async () => {
		const fixture = await reportedMessageFixture();
		const stranger = await seedUser(fixture.t, "stranger");
		await expect(
			asUser(fixture.t, stranger).mutation(api.moderation.createReport, {
				messageId: fixture.message._id,
				category: "spam",
			}),
		).rejects.toThrow(/Not a member/);
		await expect(
			asUser(fixture.t, fixture.reporter).mutation(
				api.moderation.createReport,
				{ messageId: fixture.message._id, category: "spam" },
			),
		).rejects.toThrow(/already under review/);
	});

	it("T-AC8 keeps report queues content-free and opens exactly one message", async () => {
		const { t, reporter, moderator, reportId, message } =
			await reportedMessageFixture();
		const [publicReport] = await asUser(t, reporter).query(
			api.moderation.myReports,
			{},
		);
		expect(publicReport).not.toHaveProperty("messageId");
		expect(publicReport).not.toHaveProperty("conversationId");
		expect(publicReport).not.toHaveProperty("assignedTo");
		expect(publicReport).not.toHaveProperty("recordExpiresAt");
		const [queueItem] = await asUser(t, moderator).mutation(
			api.moderation.listReports,
			{ status: "pending" },
		);
		expect(queueItem).not.toHaveProperty("content");
		expect(queueItem).not.toHaveProperty("conversationId");
		await asUser(t, moderator).mutation(api.moderation.updateReport, {
			reportId,
			status: "reviewing",
		});
		const opened = await asUser(t, moderator).mutation(
			api.moderation.openReport,
			{ reportId, reason: "A reported message" },
		);
		expect(opened.message).toMatchObject({
			_id: message._id,
			_creationTime: message._creationTime,
			content: "A reported message",
		});
		expect(opened).not.toHaveProperty("conversation");
		expect(opened.report).toMatchObject({ _id: reportId, status: "reviewing" });
		const events = await t.run(async (ctx) =>
			ctx.db.query("platformAuditEvents").collect(),
		);
		expect(
			events.some((event) => event.action === "report.content_opened"),
		).toBe(true);
		expect(JSON.stringify(events)).not.toContain("A reported message");
		expect(events.some((event) => event.action === "reports.listed")).toBe(
			true,
		);
	});

	it("T-AC9 denies reported content to an owner without a moderator role", async () => {
		const { t, owner, reportId } = await reportedMessageFixture();
		await expect(
			asUser(t, owner).mutation(api.moderation.openReport, {
				reportId,
				reason: "Governance curiosity",
			}),
		).rejects.toThrow(/reported_content.read/);
	});

	it("T-AC9a rejects self-reports and prioritizes safety reports without exposing content", async () => {
		const { t, reporter, target, message } = await reportedMessageFixture();
		await expect(
			asUser(t, target).mutation(api.moderation.createReport, {
				messageId: message._id,
				category: "spam",
			}),
		).rejects.toThrow(/own message/);
		await t.run(async (ctx) => {
			const existing = await ctx.db
				.query("moderationReports")
				.withIndex("by_reporter_message", (q) =>
					q.eq("reporterId", reporter).eq("messageId", message._id),
				)
				.unique();
			if (existing) await ctx.db.patch(existing._id, { status: "dismissed" });
		});
		const urgentId = await asUser(t, reporter).mutation(
			api.moderation.createReport,
			{ messageId: message._id, category: "violence" },
		);
		const urgent = await t.run(async (ctx) => ctx.db.get(urgentId));
		expect(urgent?.priority).toBe("high");
		expect(urgent).not.toHaveProperty("details");
	});

	it("T-AC9b supports claimed and terminal report states with required resolutions", async () => {
		const { t, moderator, reportId } = await reportedMessageFixture();
		await asUser(t, moderator).mutation(api.moderation.updateReport, {
			reportId,
			status: "reviewing",
		});
		expect(
			await asUser(t, moderator).mutation(api.moderation.listReports, {
				status: "reviewing",
			}),
		).toHaveLength(1);
		await expect(
			asUser(t, moderator).mutation(api.moderation.updateReport, {
				reportId,
				status: "dismissed",
			}),
		).rejects.toThrow(/Resolution/);
		await asUser(t, moderator).mutation(api.moderation.updateReport, {
			reportId,
			status: "dismissed",
			resolution: "The reported content does not violate the policy.",
		});
		await expect(
			asUser(t, moderator).mutation(api.moderation.openReport, {
				reportId,
				reason: "Attempt to reopen closed content",
			}),
		).rejects.toThrow(/Closed reports/);
		expect(
			(
				await asUser(t, moderator).mutation(api.moderation.listReports, {
					status: "dismissed",
				})
			)[0].status,
		).toBe("dismissed");
	});

	it("T-AC9c prevents moderators from reviewing or deciding their own reports", async () => {
		const { t, moderator, target } = await reportedMessageFixture();
		const conversationId = await seedDm(t, moderator, target);
		await asUser(t, target).mutation(api.messages.send, {
			conversationId,
			content: "Message reported by a moderator",
		});
		const message = await t.run(async (ctx) =>
			ctx.db
				.query("messages")
				.withIndex("by_conversation", (q) =>
					q.eq("conversationId", conversationId),
				)
				.first(),
		);
		if (!message) throw new Error("Message fixture missing");
		const ownReportId = await asUser(t, moderator).mutation(
			api.moderation.createReport,
			{ messageId: message._id, category: "harassment" },
		);
		await expect(
			asUser(t, moderator).mutation(api.moderation.openReport, {
				reportId: ownReportId,
				reason: "Review my own report",
			}),
		).rejects.toThrow(/own reports/);
		await expect(
			asUser(t, moderator).mutation(api.moderation.updateReport, {
				reportId: ownReportId,
				status: "reviewing",
			}),
		).rejects.toThrow(/own reports/);
		await expect(
			asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: target,
				reportId: ownReportId,
				kind: "warning",
				restrictedCapabilities: [],
				reasonCode: "own_report",
				userVisibleReason: "A warning from the reporter would be conflicted.",
			}),
		).rejects.toThrow(/own reports/);
	});

	it("T-AC9d prevents a second moderator from stealing a claimed report", async () => {
		const { t, moderator, reviewer, reportId } = await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		await expect(
			asUser(t, reviewer).mutation(api.moderation.updateReport, {
				reportId,
				status: "reviewing",
			}),
		).rejects.toThrow(/assigned moderator|already claimed/);
		await expect(
			asUser(t, reviewer).mutation(api.moderation.openReport, {
				reportId,
				reason: "Attempt to read another moderator's assignment",
			}),
		).rejects.toThrow(/assignee/);
		expect(
			await t.run(async (ctx) => (await ctx.db.get(reportId))?.assignedTo),
		).toBe(moderator);
	});
});

describe("enforcement and appeal", () => {
	it("T-AC10 blocks only selected capabilities and preserves recourse", async () => {
		const { t, moderator, reviewer, target, reportId, message } =
			await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		const enforcementId = await asUser(t, moderator).mutation(
			api.moderation.createEnforcement,
			{
				userId: target,
				reportId,
				kind: "restriction",
				restrictedCapabilities: ["send_messages"],
				reasonCode: "harassment",
				userVisibleReason:
					"Messaging is temporarily restricted after a reviewed report.",
			},
		);
		expect(
			await asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: target,
				reportId,
				kind: "restriction",
				restrictedCapabilities: ["send_messages"],
				reasonCode: "harassment",
				userVisibleReason:
					"Messaging is temporarily restricted after a reviewed report.",
			}),
		).toBe(enforcementId);
		await expect(
			asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: target,
				reportId,
				kind: "restriction",
				restrictedCapabilities: ["start_calls"],
				reasonCode: "harassment",
				userVisibleReason:
					"Messaging is temporarily restricted after a reviewed report.",
			}),
		).rejects.toThrow(/already has an enforcement/);
		await expect(
			asUser(t, reviewer).mutation(api.moderation.createEnforcement, {
				userId: target,
				reportId,
				kind: "restriction",
				restrictedCapabilities: ["send_messages"],
				reasonCode: "harassment",
				userVisibleReason:
					"Messaging is temporarily restricted after a reviewed report.",
			}),
		).rejects.toThrow(/already has an enforcement/);
		await t.run(async (ctx) => {
			expect((await ctx.db.get(reportId))?.status).toBe("resolved");
			expect(
				await ctx.db
					.query("accountEnforcements")
					.withIndex("by_report", (q) => q.eq("reportId", reportId))
					.collect(),
			).toHaveLength(1);
			expect((await ctx.db.get(enforcementId))?.restrictedCapabilities).toEqual(
				["send_messages"],
			);
			expect(
				(await ctx.db.query("platformAuditEvents").collect()).some(
					(event) => event.action === "enforcement.idempotent_replay",
				),
			).toBe(true);
		});
		await expect(
			asUser(t, target).mutation(api.messages.send, {
				conversationId: message.conversationId,
				content: "blocked",
			}),
		).rejects.toThrow(/Account restricted/);
		await expect(
			asUser(t, target).mutation(api.conversations.createGroup, {
				name: "Still allowed",
			}),
		).resolves.toBeDefined();
		await expect(
			asUser(t, target).mutation(api.moderation.createAppeal, {
				enforcementId,
				reason: "This decision overlooks important context.",
			}),
		).resolves.toBeDefined();
		const [publicAppeal] = await asUser(t, target).query(
			api.moderation.myAppeals,
			{},
		);
		expect(publicAppeal).not.toHaveProperty("userId");
		expect(publicAppeal).not.toHaveProperty("reviewedBy");
		expect(publicAppeal).not.toHaveProperty("recordExpiresAt");
	});

	it("T-AC-13 minimizes read-only appeal and report projections", async () => {
		const { t, owner, moderator, reviewer, target, reportId } =
			await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		const enforcementId = await asUser(t, moderator).mutation(
			api.moderation.createEnforcement,
			{
				userId: target,
				reportId,
				kind: "warning",
				restrictedCapabilities: [],
				reasonCode: "formal_warning",
				userVisibleReason: "This is a formal warning after a reviewed report.",
			},
		);
		await asUser(t, target).mutation(api.moderation.createAppeal, {
			enforcementId,
			reason: "This private appeal narrative is for a moderator only.",
		});
		const [appeal] = await asUser(t, owner).mutation(
			api.moderation.listAppeals,
			{ status: "pending" },
		);
		expect(appeal.reason).toBeUndefined();
		expect(appeal).not.toHaveProperty("userId");
		const moderatorAppeals = await asUser(t, moderator).mutation(
			api.moderation.listAppeals,
			{ status: "pending" },
		);
		expect(moderatorAppeals[0].reason).toContain("private appeal narrative");
		expect(moderatorAppeals[0].enforcement).toMatchObject({
			kind: "warning",
			userVisibleReason: "This is a formal warning after a reviewed report.",
		});
		expect(moderatorAppeals[0].canDecide).toBe(false);
		expect(
			(
				await asUser(t, reviewer).mutation(api.moderation.listAppeals, {
					status: "pending",
				})
			)[0].canDecide,
		).toBe(true);
		const ownerReports = await asUser(t, owner).mutation(
			api.moderation.listReports,
			{ status: "resolved" },
		);
		expect(ownerReports[0].reporter).toBeNull();
		expect(ownerReports[0].target).toBeNull();
	});

	it("T-AC-13 redacts report content pointers before deleting retained metadata", async () => {
		const { t, moderator, reportId } = await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		await asUser(t, moderator).mutation(api.moderation.updateReport, {
			reportId,
			status: "dismissed",
			resolution: "No policy violation was established after review.",
		});
		await t.run(async (ctx) =>
			ctx.db.patch(reportId, { contentExpiresAt: Date.now() - 1 }),
		);
		await t.mutation(internal.audit.expireAndPurge, {});
		await t.run(async (ctx) => {
			const report = await ctx.db.get(reportId);
			expect(report?.messageId).toBeUndefined();
			expect(report?.conversationId).toBeUndefined();
			expect(report?.details).toBeUndefined();
			expect(report?.contentPurgedAt).toBeTypeOf("number");
			if (report) {
				await ctx.db.patch(report._id, { recordExpiresAt: Date.now() - 1 });
			}
		});
		await t.mutation(internal.audit.expireAndPurge, {});
		expect(await t.run(async (ctx) => ctx.db.get(reportId))).toBeNull();
	});

	it("T-AC-10 retains an enforcement while its appeal is pending", async () => {
		const { t, moderator, target, reportId } = await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		const enforcementId = await asUser(t, moderator).mutation(
			api.moderation.createEnforcement,
			{
				userId: target,
				reportId,
				kind: "warning",
				restrictedCapabilities: [],
				reasonCode: "appealable_warning",
				userVisibleReason: "This warning remains reviewable during its appeal.",
			},
		);
		await asUser(t, target).mutation(api.moderation.createAppeal, {
			enforcementId,
			reason: "Please independently review this warning and its context.",
		});
		await t.run(async (ctx) =>
			ctx.db.patch(enforcementId, { recordExpiresAt: Date.now() - 1 }),
		);
		await t.mutation(internal.audit.expireAndPurge, {});
		const enforcement = await t.run(async (ctx) => ctx.db.get(enforcementId));
		expect(enforcement).not.toBeNull();
		expect(enforcement?.recordExpiresAt).toBeUndefined();
		const expiredId = await t.run(async (ctx) =>
			ctx.db.insert("accountEnforcements", {
				userId: target,
				kind: "restriction",
				restrictedCapabilities: ["send_messages"],
				status: "active",
				reasonCode: "expired_decision",
				userVisibleReason: "This old restriction has already expired.",
				createdBy: moderator,
				createdAt: Date.now() - 2_000,
				expiresAt: Date.now() - 1_000,
			}),
		);
		await expect(
			asUser(t, target).mutation(api.moderation.createAppeal, {
				enforcementId: expiredId,
				reason: "This enforcement is no longer within the appeal window.",
			}),
		).rejects.toThrow(/no longer open to appeal/);
	});

	it("T-AC11 requires an independent appeal reviewer and reverses enforcement", async () => {
		const { t, moderator, reviewer, target, reportId } =
			await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		const enforcementId = await asUser(t, moderator).mutation(
			api.moderation.createEnforcement,
			{
				userId: target,
				reportId,
				kind: "restriction",
				restrictedCapabilities: ["send_messages"],
				reasonCode: "harassment",
				userVisibleReason:
					"Messaging is temporarily restricted after a reviewed report.",
			},
		);
		const appealId = await asUser(t, target).mutation(
			api.moderation.createAppeal,
			{
				enforcementId,
				reason: "This decision overlooks important context.",
			},
		);
		await expect(
			asUser(t, moderator).mutation(api.moderation.decideAppeal, {
				appealId,
				decision: "upheld",
				reason: "I confirm my original decision after review.",
			}),
		).rejects.toThrow(/independent reviewer/);
		await asUser(t, reviewer).mutation(api.moderation.decideAppeal, {
			appealId,
			decision: "overturned",
			reason: "The available context does not support the restriction.",
		});
		const [enforcement] = await asUser(t, target).query(
			api.moderation.myEnforcements,
			{},
		);
		expect(enforcement.status).toBe("revoked");
		expect(enforcement).not.toHaveProperty("internalNote");
		expect(enforcement).not.toHaveProperty("createdBy");
	});

	it("T-AC11a validates proportional enforcement inputs and supports explicit revocation", async () => {
		const { t, moderator, target, reportId } = await reportedMessageFixture();
		const unrelated = await seedUser(t, "unrelated");
		await claimReport(t, moderator, reportId);
		await expect(
			asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: moderator,
				reportId,
				kind: "warning",
				restrictedCapabilities: [],
				reasonCode: "warning",
				userVisibleReason: "A clear warning reason.",
			}),
		).rejects.toThrow(/themselves/);
		await expect(
			asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: target,
				reportId,
				kind: "restriction",
				restrictedCapabilities: [],
				reasonCode: "test",
				userVisibleReason: "A clear restriction reason.",
			}),
		).rejects.toThrow(/at least one capability/);
		await expect(
			asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: unrelated,
				reportId,
				kind: "warning",
				restrictedCapabilities: [],
				reasonCode: "wrong_target",
				userVisibleReason: "This report belongs to another target account.",
			}),
		).rejects.toThrow(/target must match/);
		await expect(
			asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: target,
				reportId,
				kind: "warning",
				restrictedCapabilities: [],
				reasonCode: "test",
				userVisibleReason: "too short",
			}),
		).rejects.toThrow(/User-visible reason/);
		const enforcementId = await asUser(t, moderator).mutation(
			api.moderation.createEnforcement,
			{
				userId: target,
				reportId,
				kind: "warning",
				restrictedCapabilities: ["send_messages"],
				reasonCode: "formal_warning",
				userVisibleReason: "This is a formal account warning.",
				internalNote: "Internal evidence reference only.",
			},
		);
		const [visible] = await asUser(t, target).query(
			api.moderation.myEnforcements,
			{},
		);
		expect(visible.restrictedCapabilities).toEqual([]);
		expect(visible).not.toHaveProperty("internalNote");
		await asUser(t, moderator).mutation(api.moderation.revokeEnforcement, {
			enforcementId,
			reason: "Warning issued in error",
		});
		expect(
			(await asUser(t, target).query(api.moderation.myEnforcements, {}))[0]
				.status,
		).toBe("revoked");
	});

	it("T-AC11b expands suspensions, deduplicates restrictions and presents elapsed sanctions as expired", async () => {
		const { t, moderator, target, reportId } = await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		await expect(
			asUser(t, moderator).mutation(api.moderation.createEnforcement, {
				userId: target,
				reportId,
				kind: "warning",
				restrictedCapabilities: [],
				reasonCode: "warning",
				userVisibleReason: "This is a clear warning reason.",
				expiresAt: Date.now() - 1,
			}),
		).rejects.toThrow(/future/);
		const suspensionId = await asUser(t, moderator).mutation(
			api.moderation.createEnforcement,
			{
				userId: target,
				reportId,
				kind: "suspension",
				restrictedCapabilities: [],
				reasonCode: "severe_violation",
				userVisibleReason: "The account is temporarily suspended after review.",
			},
		);
		const suspension = await t.run(async (ctx) => ctx.db.get(suspensionId));
		expect(suspension?.restrictedCapabilities).toEqual([
			"send_messages",
			"create_conversations",
			"join_conversations",
			"start_calls",
		]);
		await t.run(async (ctx) =>
			ctx.db.insert("accountEnforcements", {
				userId: target,
				kind: "restriction",
				restrictedCapabilities: ["send_messages"],
				status: "active",
				reasonCode: "elapsed",
				userVisibleReason: "This temporary restriction has already elapsed.",
				createdBy: moderator,
				createdAt: Date.now() - 10,
				expiresAt: Date.now() - 1,
			}),
		);
		expect(
			(await asUser(t, target).query(api.moderation.myEnforcements, {})).some(
				(enforcement) => enforcement.status === "expired",
			),
		).toBe(true);
	});

	it("T-AC11c keeps an upheld appeal active and rejects a second decision", async () => {
		const { t, moderator, reviewer, target, reportId } =
			await reportedMessageFixture();
		await claimReport(t, moderator, reportId);
		const enforcementId = await asUser(t, moderator).mutation(
			api.moderation.createEnforcement,
			{
				userId: target,
				reportId,
				kind: "restriction",
				restrictedCapabilities: ["send_messages", "send_messages"],
				reasonCode: "reviewed_violation",
				userVisibleReason:
					"Messaging is restricted after a reviewed violation.",
			},
		);
		const appealId = await asUser(t, target).mutation(
			api.moderation.createAppeal,
			{
				enforcementId,
				reason: "Please review the context and proportionality again.",
			},
		);
		await asUser(t, reviewer).mutation(api.moderation.decideAppeal, {
			appealId,
			decision: "upheld",
			reason:
				"The documented violation supports this proportionate restriction.",
		});
		expect(
			(await asUser(t, target).query(api.moderation.myEnforcements, {}))[0]
				.status,
		).toBe("active");
		await expect(
			asUser(t, reviewer).mutation(api.moderation.decideAppeal, {
				appealId,
				decision: "overturned",
				reason: "Attempting a second decision should be rejected.",
			}),
		).rejects.toThrow(/Pending appeal/);
	});
});
