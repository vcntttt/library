import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, type QueryCtx, query } from "./_generated/server";
import { isIntegrationOwner } from "./lib/integrationOwner";
import { applyVideoProgress } from "./lib/video";

async function pendingVideos(ctx: QueryCtx, userId: Id<"users">) {
	const [jellyfin, stremio] = await Promise.all([
		// El servidor de Jellyfin es de una sola persona.
		(await isIntegrationOwner(ctx))
			? ctx.db
					.query("jellyfinItems")
					.withIndex("by_user_item", (q) => q.eq("userId", userId))
					.collect()
			: [],
		ctx.db
			.query("stremioImports")
			.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
			.collect(),
	]);
	const items = [
		...jellyfin,
		...stremio.map(({ type, ...row }) => ({ ...row, kind: type })),
	];
	// Si la obra enlazada se borró, el título vuelve a sugerirse.
	const linked = await Promise.all(
		items.map((item) => item.obraId && ctx.db.get(item.obraId)),
	);
	return items.filter((_, index) => !linked[index]);
}

// Lo visto en Jellyfin y Stremio que aún no es una obra, de lo más reciente a lo más antiguo.
export const listSuggestions = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return [];
		const items = await pendingVideos(ctx, userId);
		return items.sort((a, b) => (b.watchedAt ?? 0) - (a.watchedAt ?? 0));
	},
});

// Si la Bandeja tiene algo por agregar, libros incluidos: sin nada, no se ofrece en el menú.
export const hasPending = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return false;
		const book = await ctx.db
			.query("readingDocuments")
			.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
			.filter((q) => q.eq(q.field("obraId"), undefined))
			.first();
		return Boolean(book) || (await pendingVideos(ctx, userId)).length > 0;
	},
});

export const link = mutation({
	args: {
		id: v.union(v.id("jellyfinItems"), v.id("stremioImports")),
		obraId: v.id("obras"),
	},
	handler: async (ctx, { id, obraId }) => {
		const userId = await getAuthUserId(ctx);
		const [item, obra] = await Promise.all([
			ctx.db.get(id),
			ctx.db.get(obraId),
		]);
		if (!userId || item?.userId !== userId || obra?.userId !== userId) {
			throw new Error("No autorizado.");
		}
		await ctx.db.patch(id, { obraId });
		await applyVideoProgress(
			ctx,
			obra,
			"type" in item ? { ...item, kind: item.type } : item,
		);
	},
});
