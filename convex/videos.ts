import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, type QueryCtx, query } from "./_generated/server";
import { pendingBooks, unverifiedStremioImports } from "./lib/inbox";
import { isIntegrationOwner } from "./lib/integrationOwner";
import { applyVideoProgress, videoLink } from "./lib/video";

// El menú sale al primer resultado. Solo los enlaces anteriores a la verificación
// necesitan comprobar la obra hasta que su plataforma vuelva a sincronizarse.
async function* pendingVideos(ctx: QueryCtx, userId: Id<"users">) {
	if (await isIntegrationOwner(ctx)) {
		const jellyfin = ctx.db
			.query("jellyfinItems")
			.withIndex("by_user_verified_item", (q) =>
				q.eq("userId", userId).eq("linkVerified", undefined),
			);
		for await (const item of jellyfin) {
			if (!item.obraId || !(await ctx.db.get(item.obraId))) yield item;
		}
	}
	for await (const { type, ...item } of unverifiedStremioImports(ctx, userId)) {
		if (!item.obraId || !(await ctx.db.get(item.obraId)))
			yield { ...item, kind: type };
	}
}

// Lo visto en Jellyfin y Stremio que aún no es una obra, de lo más reciente a lo más antiguo.
export const listSuggestions = query({
	args: {},
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return [];
		const items = [];
		for await (const item of pendingVideos(ctx, userId)) items.push(item);
		return items.sort((a, b) => (b.watchedAt ?? 0) - (a.watchedAt ?? 0));
	},
});

// Si la Bandeja tiene algo por agregar, libros incluidos: sin nada, no se ofrece en el menú.
export const hasPending = query({
	args: {},
	returns: v.boolean(),
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (!userId) return false;
		const book = await pendingBooks(ctx, userId).first();
		if (book) return true;
		for await (const item of pendingVideos(ctx, userId)) {
			if (item) return true;
		}
		return false;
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
		await ctx.db.patch(id, videoLink(obraId));
		await applyVideoProgress(
			ctx,
			obra,
			"type" in item ? { ...item, kind: item.type } : item,
		);
	},
});
