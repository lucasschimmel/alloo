import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** Structured payload for system messages, rendered client-side (see src/lib/system-message.ts). */
const systemData = v.object({
	kind: v.union(
		v.literal("group_created"),
		v.literal("group_renamed"),
		v.literal("members_added"),
		v.literal("member_removed"),
		v.literal("member_joined"),
		v.literal("member_left"),
		v.literal("role_granted"),
		v.literal("role_revoked"),
		v.literal("admin_promoted"),
	),
	actorId: v.id("users"),
	targetIds: v.optional(v.array(v.id("users"))),
	groupName: v.optional(v.string()),
});

const platformRole = v.union(
	v.literal("owner"),
	v.literal("administrator"),
	v.literal("moderator"),
	v.literal("support"),
	v.literal("privacy_officer"),
	v.literal("auditor"),
);

const moderationCategory = v.union(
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

export default defineSchema({
	...authTables,

	users: defineTable({
		name: v.optional(v.string()),
		email: v.optional(v.string()),
		username: v.optional(v.string()),
		displayName: v.optional(v.string()),
		bio: v.optional(v.string()),
		image: v.optional(v.string()),
		emailVerificationTime: v.optional(v.float64()),
		isOnline: v.optional(v.boolean()),
		lastSeenAt: v.optional(v.float64()),
		onboardingCompleted: v.optional(v.boolean()),
	})
		.index("by_username", ["username"])
		.index("by_email", ["email"])
		// Full-text index so user search never scans the table.
		.searchIndex("search_username", {
			searchField: "username",
		}),

	/** One renewable lease per browser tab; the user is online while any lease lives. */
	presenceSessions: defineTable({
		userId: v.id("users"),
		sessionId: v.string(),
		expiresAt: v.float64(),
	})
		.index("by_user", ["userId"])
		.index("by_user_session", ["userId", "sessionId"]),

	/** Global staff authority. Rows are retained after revocation for accountability. */
	platformRoleAssignments: defineTable({
		userId: v.id("users"),
		role: platformRole,
		assignedBy: v.id("users"),
		reason: v.string(),
		assignedAt: v.float64(),
		expiresAt: v.optional(v.float64()),
		expiredAt: v.optional(v.float64()),
		recordExpiresAt: v.optional(v.float64()),
		lastReviewedAt: v.optional(v.float64()),
		reviewedBy: v.optional(v.id("users")),
		revokedAt: v.optional(v.float64()),
		revokedBy: v.optional(v.id("users")),
		revokeReason: v.optional(v.string()),
	})
		.index("by_user", ["userId"])
		.index("by_user_role", ["userId", "role"])
		.index("by_role", ["role"])
		.index("by_expiry", ["expiresAt"])
		.index("by_record_expiry", ["recordExpiresAt"]),

	/** Append-only rationale history for periodic entitlement reviews. */
	platformRoleReviews: defineTable({
		assignmentId: v.id("platformRoleAssignments"),
		reviewerId: v.id("users"),
		reason: v.string(),
		reviewedAt: v.float64(),
		recordExpiresAt: v.optional(v.float64()),
	})
		.index("by_assignment", ["assignmentId", "reviewedAt"])
		.index("by_record_expiry", ["recordExpiresAt"]),

	/** Append-only, content-free record of every privileged action. */
	platformAuditEvents: defineTable({
		actorId: v.optional(v.id("users")),
		action: v.string(),
		targetType: v.string(),
		targetId: v.string(),
		reasonCode: v.string(),
		createdAt: v.float64(),
		expiresAt: v.float64(),
		metadata: v.optional(
			v.object({
				role: v.optional(platformRole),
				previousStatus: v.optional(v.string()),
				nextStatus: v.optional(v.string()),
				expiresAt: v.optional(v.float64()),
			}),
		),
	})
		.index("by_created_at", ["createdAt"])
		.index("by_expiry", ["expiresAt"])
		.index("by_actor_created_at", ["actorId", "createdAt"])
		.index("by_target", ["targetType", "targetId"]),

	moderationReports: defineTable({
		reporterId: v.id("users"),
		targetUserId: v.id("users"),
		conversationId: v.optional(v.id("conversations")),
		messageId: v.optional(v.id("messages")),
		category: moderationCategory,
		details: v.optional(v.string()),
		status: v.union(
			v.literal("pending"),
			v.literal("reviewing"),
			v.literal("resolved"),
			v.literal("dismissed"),
		),
		priority: v.union(
			v.literal("normal"),
			v.literal("high"),
			v.literal("urgent"),
		),
		assignedTo: v.optional(v.id("users")),
		resolution: v.optional(v.string()),
		createdAt: v.float64(),
		updatedAt: v.float64(),
		resolvedAt: v.optional(v.float64()),
		contentExpiresAt: v.optional(v.float64()),
		contentPurgedAt: v.optional(v.float64()),
		recordExpiresAt: v.optional(v.float64()),
	})
		.index("by_status", ["status", "createdAt"])
		.index("by_reporter", ["reporterId", "createdAt"])
		.index("by_target", ["targetUserId", "createdAt"])
		.index("by_assignee_status", ["assignedTo", "status"])
		.index("by_reporter_message", ["reporterId", "messageId"])
		.index("by_content_expiry", ["contentExpiresAt"])
		.index("by_record_expiry", ["recordExpiresAt"]),

	accountEnforcements: defineTable({
		userId: v.id("users"),
		reportId: v.optional(v.id("moderationReports")),
		kind: v.union(
			v.literal("warning"),
			v.literal("restriction"),
			v.literal("suspension"),
		),
		restrictedCapabilities: v.array(restrictedCapability),
		status: v.union(
			v.literal("active"),
			v.literal("revoked"),
			v.literal("expired"),
		),
		reasonCode: v.string(),
		userVisibleReason: v.string(),
		internalNote: v.optional(v.string()),
		createdBy: v.id("users"),
		createdAt: v.float64(),
		expiresAt: v.optional(v.float64()),
		revokedAt: v.optional(v.float64()),
		revokedBy: v.optional(v.id("users")),
		revokeReason: v.optional(v.string()),
		recordExpiresAt: v.optional(v.float64()),
	})
		.index("by_user_status", ["userId", "status"])
		.index("by_status", ["status", "createdAt"])
		.index("by_status_expiry", ["status", "expiresAt"])
		.index("by_report", ["reportId"])
		.index("by_record_expiry", ["recordExpiresAt"]),

	moderationAppeals: defineTable({
		enforcementId: v.id("accountEnforcements"),
		userId: v.id("users"),
		reason: v.string(),
		status: v.union(
			v.literal("pending"),
			v.literal("upheld"),
			v.literal("overturned"),
		),
		createdAt: v.float64(),
		reviewedAt: v.optional(v.float64()),
		reviewedBy: v.optional(v.id("users")),
		decisionReason: v.optional(v.string()),
		recordExpiresAt: v.optional(v.float64()),
	})
		.index("by_user", ["userId", "createdAt"])
		.index("by_status", ["status", "createdAt"])
		.index("by_enforcement", ["enforcementId"])
		.index("by_record_expiry", ["recordExpiresAt"]),

	privacyRequests: defineTable({
		userId: v.id("users"),
		type: v.union(
			v.literal("access"),
			v.literal("export"),
			v.literal("rectification"),
			v.literal("deletion"),
			v.literal("objection"),
			v.literal("restriction"),
		),
		details: v.optional(v.string()),
		status: v.union(
			v.literal("submitted"),
			v.literal("in_progress"),
			v.literal("completed"),
			v.literal("rejected"),
		),
		assignedTo: v.optional(v.id("users")),
		createdAt: v.float64(),
		updatedAt: v.float64(),
		dueAt: v.float64(),
		resolution: v.optional(v.string()),
		closedAt: v.optional(v.float64()),
		recordExpiresAt: v.optional(v.float64()),
	})
		.index("by_user", ["userId", "createdAt"])
		.index("by_status", ["status", "createdAt"])
		.index("by_assignee_status", ["assignedTo", "status"])
		.index("by_record_expiry", ["recordExpiresAt"]),

	conversations: defineTable({
		type: v.union(v.literal("dm"), v.literal("group")),
		name: v.optional(v.string()),
		createdBy: v.id("users"),
		lastMessageAt: v.optional(v.float64()),
		inviteCode: v.optional(v.string()),
		/** Absolute expiry of `inviteCode`. Undefined means the code never expires. */
		inviteCodeExpiresAt: v.optional(v.float64()),
	})
		.index("by_lastMessageAt", ["lastMessageAt"])
		.index("by_inviteCode", ["inviteCode"]),

	conversationMembers: defineTable({
		conversationId: v.id("conversations"),
		userId: v.id("users"),
		role: v.union(v.literal("admin"), v.literal("member")),
		joinedAt: v.float64(),
		lastReadAt: v.optional(v.float64()),
	})
		.index("by_conversation", ["conversationId"])
		.index("by_user", ["userId"])
		.index("by_conversation_user", ["conversationId", "userId"]),

	messages: defineTable({
		conversationId: v.id("conversations"),
		senderId: v.id("users"),
		content: v.string(),
		replyToId: v.optional(v.id("messages")),
		pinnedAt: v.optional(v.float64()),
		pinnedBy: v.optional(v.id("users")),
		/**
		 * @deprecated Superseded by the `messageDeletions` join table, which does not
		 * grow the message document with one id per group member. Kept so documents
		 * written before the migration still validate; never read, never written.
		 */
		deletedFor: v.optional(v.array(v.id("users"))),
		type: v.optional(
			v.union(v.literal("text"), v.literal("call"), v.literal("system")),
		),
		systemData: v.optional(systemData),
		callData: v.optional(
			v.object({
				callId: v.id("calls"),
				callType: v.union(v.literal("audio"), v.literal("video")),
				status: v.union(
					v.literal("ended"),
					v.literal("missed"),
					v.literal("declined"),
				),
				duration: v.optional(v.float64()),
			}),
		),
	})
		.index("by_conversation", ["conversationId"])
		// Lets `listPinned` read only pinned messages instead of the whole history.
		.index("by_conversation_pinned", ["conversationId", "pinnedAt"]),

	/** One row per (message, user) hidden via "delete for me". */
	messageDeletions: defineTable({
		messageId: v.id("messages"),
		userId: v.id("users"),
		conversationId: v.id("conversations"),
	})
		.index("by_message", ["messageId"])
		.index("by_message_user", ["messageId", "userId"])
		.index("by_conversation_user", ["conversationId", "userId"]),

	messageReactions: defineTable({
		messageId: v.id("messages"),
		userId: v.id("users"),
		emoji: v.string(),
	})
		.index("by_message", ["messageId"])
		.index("by_message_user_emoji", ["messageId", "userId", "emoji"]),

	typingIndicators: defineTable({
		conversationId: v.id("conversations"),
		userId: v.id("users"),
		expiresAt: v.float64(),
	})
		.index("by_conversation", ["conversationId"])
		.index("by_conversation_user", ["conversationId", "userId"]),

	/** Token buckets backing the per-user rate limits (see convex/rateLimiter.ts). */
	rateLimits: defineTable({
		key: v.string(),
		tokens: v.float64(),
		updatedAt: v.float64(),
	}).index("by_key", ["key"]),

	calls: defineTable({
		conversationId: v.id("conversations"),
		initiatorId: v.id("users"),
		type: v.union(v.literal("audio"), v.literal("video")),
		status: v.union(
			v.literal("ringing"),
			v.literal("active"),
			v.literal("ended"),
			v.literal("missed"),
			v.literal("declined"),
		),
		startedAt: v.optional(v.float64()),
		endedAt: v.optional(v.float64()),
		duration: v.optional(v.float64()),
	})
		.index("by_conversation", ["conversationId"])
		.index("by_conversation_status", ["conversationId", "status"])
		.index("by_status", ["status"]),

	callParticipants: defineTable({
		callId: v.id("calls"),
		userId: v.id("users"),
		status: v.union(
			v.literal("ringing"),
			v.literal("joined"),
			v.literal("left"),
			v.literal("declined"),
			v.literal("missed"),
		),
		joinedAt: v.optional(v.float64()),
		lastHeartbeatAt: v.optional(v.float64()),
		leftAt: v.optional(v.float64()),
		isMuted: v.boolean(),
		isCameraOff: v.boolean(),
		isScreenSharing: v.boolean(),
	})
		.index("by_call", ["callId"])
		.index("by_user", ["userId"])
		.index("by_call_user", ["callId", "userId"]),

	callSignaling: defineTable({
		callId: v.id("calls"),
		fromUserId: v.id("users"),
		toUserId: v.id("users"),
		type: v.union(
			v.literal("offer"),
			v.literal("answer"),
			v.literal("ice-candidate"),
		),
		payload: v.string(),
		consumed: v.boolean(),
	}).index("by_call_to", ["callId", "toUserId", "consumed"]),
});
