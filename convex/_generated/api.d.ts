/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as crons from "../crons.js";
import type * as http from "../http.js";
import type * as jellyfin from "../jellyfin.js";
import type * as lib_integrationOwner from "../lib/integrationOwner.js";
import type * as lib_jellyfin from "../lib/jellyfin.js";
import type * as lib_notifications from "../lib/notifications.js";
import type * as lib_obras from "../lib/obras.js";
import type * as lib_readingProjection from "../lib/readingProjection.js";
import type * as lib_stremio from "../lib/stremio.js";
import type * as lib_stremioProgress from "../lib/stremioProgress.js";
import type * as lib_validators from "../lib/validators.js";
import type * as lib_video from "../lib/video.js";
import type * as notifications from "../notifications.js";
import type * as obras from "../obras.js";
import type * as platforms from "../platforms.js";
import type * as reading from "../reading.js";
import type * as stremio from "../stremio.js";
import type * as users from "../users.js";
import type * as videos from "../videos.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  crons: typeof crons;
  http: typeof http;
  jellyfin: typeof jellyfin;
  "lib/integrationOwner": typeof lib_integrationOwner;
  "lib/jellyfin": typeof lib_jellyfin;
  "lib/notifications": typeof lib_notifications;
  "lib/obras": typeof lib_obras;
  "lib/readingProjection": typeof lib_readingProjection;
  "lib/stremio": typeof lib_stremio;
  "lib/stremioProgress": typeof lib_stremioProgress;
  "lib/validators": typeof lib_validators;
  "lib/video": typeof lib_video;
  notifications: typeof notifications;
  obras: typeof obras;
  platforms: typeof platforms;
  reading: typeof reading;
  stremio: typeof stremio;
  users: typeof users;
  videos: typeof videos;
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
