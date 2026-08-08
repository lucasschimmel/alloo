/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as audit from "../audit.js";
import type * as auth from "../auth.js";
import type * as calls from "../calls.js";
import type * as conversations from "../conversations.js";
import type * as crons from "../crons.js";
import type * as helpers from "../helpers.js";
import type * as http from "../http.js";
import type * as messages from "../messages.js";
import type * as moderation from "../moderation.js";
import type * as platformAuth from "../platformAuth.js";
import type * as platformPolicy from "../platformPolicy.js";
import type * as privacy from "../privacy.js";
import type * as rateLimiter from "../rateLimiter.js";
import type * as staff from "../staff.js";
import type * as turn from "../turn.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  audit: typeof audit;
  auth: typeof auth;
  calls: typeof calls;
  conversations: typeof conversations;
  crons: typeof crons;
  helpers: typeof helpers;
  http: typeof http;
  messages: typeof messages;
  moderation: typeof moderation;
  platformAuth: typeof platformAuth;
  platformPolicy: typeof platformPolicy;
  privacy: typeof privacy;
  rateLimiter: typeof rateLimiter;
  staff: typeof staff;
  turn: typeof turn;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
