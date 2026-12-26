import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

export function pendingBooks(ctx: QueryCtx, userId: Id<"users">) {
	return ctx.db
		.query("readingDocuments")
		.withIndex("by_user_obra_updatedAt", (q) =>
			q.eq("userId", userId).eq("obraId", undefined),
		)
		.order("desc");
}

export function unverifiedStremioImports(ctx: QueryCtx, userId: Id<"users">) {
	return ctx.db
		.query("stremioImports")
		.withIndex("by_user_verified_updatedAt", (q) =>
			q.eq("userId", userId).eq("linkVerified", undefined),
		);
}
