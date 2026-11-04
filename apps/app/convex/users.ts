import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";

const PRESENCE_LEASE_MS = 60_000;
const MAX_SESSION_ID_LENGTH = 100;

export const generateUploadUrl = mutation({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		return await ctx.storage.generateUploadUrl();
	},
});

export const updateAvatar = mutation({
	args: { storageId: v.id("_storage") },
	handler: async (ctx, args) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		const url = await ctx.storage.getUrl(args.storageId);
		if (!url) throw new Error("File not found");
		await ctx.db.patch(userId, { image: url });
		return url;
	},
});

export const currentUser = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return null;
		return await ctx.db.get(userId);
	},
});

export const updateProfile = mutation({
	args: {
		username: v.string(),
		displayName: v.optional(v.string()),
		bio: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");

		if (args.username.length < 3 || args.username.length > 20) {
			throw new Error("Username must be 3-20 characters");
		}
		if (!/^[a-zA-Z0-9_]+$/.test(args.username)) {
			throw new Error(
				"Username can only contain letters, numbers, and underscores",
			);
		}
		if (args.bio && args.bio.length > 160) {
			throw new Error("Bio must be 160 characters or less");
		}
		if (args.displayName && args.displayName.length > 50) {
			throw new Error("Display name must be 50 characters or less");
		}

		const existing = await ctx.db
			.query("users")
			.withIndex("by_username", (q) => q.eq("username", args.username))
			.first();

		if (existing && existing._id !== userId) {
			throw new Error("Username already taken");
		}

		await ctx.db.patch(userId, {
			username: args.username,
			displayName: args.displayName,
			bio: args.bio,
		});
	},
});

export const completeOnboarding = mutation({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) throw new Error("Not authenticated");
		await ctx.db.patch(userId, { onboardingCompleted: true });
	},
});

export const setOnlineStatus = mutation({
	args: { isOnline: v.boolean(), sessionId: v.string() },
	handler: async (ctx, args) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return;
		if (!args.sessionId || args.sessionId.length > MAX_SESSION_ID_LENGTH) {
			throw new Error("Invalid presence session");
		}
		const now = Date.now();
		const existing = await ctx.db
			.query("presenceSessions")
			.withIndex("by_user_session", (q) =>
				q.eq("userId", userId).eq("sessionId", args.sessionId),
			)
			.unique();
		if (args.isOnline) {
			if (existing) {
				await ctx.db.patch(existing._id, {
					expiresAt: now + PRESENCE_LEASE_MS,
				});
			} else {
				const presenceId = await ctx.db.insert("presenceSessions", {
					userId,
					sessionId: args.sessionId,
					expiresAt: now + PRESENCE_LEASE_MS,
				});
				await ctx.scheduler.runAfter(
					PRESENCE_LEASE_MS,
					internal.users.expirePresenceSession,
					{ presenceId },
				);
			}
		} else if (existing) {
			await ctx.db.delete(existing._id);
		}
		const sessions = await ctx.db
			.query("presenceSessions")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.collect();
		await ctx.db.patch(userId, {
			isOnline: sessions.some((session) => session.expiresAt > now),
			lastSeenAt: now,
		});
	},
});

/** Expire an abandoned tab even if its close event never reached the server. */
export const expirePresenceSession = internalMutation({
	args: { presenceId: v.id("presenceSessions") },
	handler: async (ctx, args) => {
		const session = await ctx.db.get(args.presenceId);
		if (!session) return;
		const remaining = session.expiresAt - Date.now();
		if (remaining > 0) {
			await ctx.scheduler.runAfter(
				remaining,
				internal.users.expirePresenceSession,
				args,
			);
			return;
		}
		await ctx.db.delete(session._id);
		const otherSessions = await ctx.db
			.query("presenceSessions")
			.withIndex("by_user", (q) => q.eq("userId", session.userId))
			.collect();
		if (!otherSessions.some((other) => other.expiresAt > Date.now())) {
			const user = await ctx.db.get(session.userId);
			if (user) {
				await ctx.db.patch(user._id, {
					isOnline: false,
					lastSeenAt: Date.now(),
				});
			}
		}
	},
});

const MIN_SEARCH_LENGTH = 2;
const MAX_SEARCH_RESULTS = 10;

export const searchUsers = query({
	args: { query: v.string() },
	handler: async (ctx, args) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return [];

		const term = args.query.trim();
		if (term.length < MIN_SEARCH_LENGTH) return [];

		// Full-text search index: reads only matching documents. This previously
		// collected the entire users table and filtered it in memory.
		const matches = await ctx.db
			.query("users")
			.withSearchIndex("search_username", (q) => q.search("username", term))
			// One extra so excluding self never shortens the result set.
			.take(MAX_SEARCH_RESULTS + 1);

		return matches
			.filter((u) => u._id !== userId && u.username)
			.slice(0, MAX_SEARCH_RESULTS)
			.map((u) => ({
				_id: u._id,
				username: u.username,
				displayName: u.displayName,
				name: u.name,
				image: u.image,
				isOnline: u.isOnline ?? false,
			}));
	},
});
