import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
	internalAction,
	internalMutation,
	type MutationCtx,
	mutation,
	query,
} from "./_generated/server";
import {
	isIntegrationOwner,
	requireIntegrationOwner,
} from "./lib/integrationOwner";
import {
	findObraForJellyfin,
	getJellyfinPatch,
	type RawJellyfinItem,
	toJellyfinItems,
} from "./lib/jellyfin";

const itemValidator = v.object({
	itemId: v.string(),
	kind: v.union(v.literal("series"), v.literal("movie")),
	title: v.string(),
	originalTitle: v.optional(v.string()),
	year: v.optional(v.number()),
	tmdbId: v.optional(v.string()),
	isAnime: v.boolean(),
	ended: v.boolean(),
	started: v.boolean(),
	played: v.boolean(),
	episodesTotal: v.number(),
	episodesWatched: v.number(),
});

// Lo que está en Jellyfin y aún no es una obra, para sugerirlo.
export const listSuggestions = query({
	args: {},
	handler: async (ctx) => {
		if (!(await isIntegrationOwner(ctx))) return [];
		const userId = await requireIntegrationOwner(ctx);
		const items = await ctx.db
			.query("jellyfinItems")
			.withIndex("by_user_item", (q) => q.eq("userId", userId))
			.collect();
		return items.filter((item) => !item.obraId);
	},
});

export const link = mutation({
	args: { id: v.id("jellyfinItems"), obraId: v.id("obras") },
	handler: async (ctx, { id, obraId }) => {
		const userId = await requireIntegrationOwner(ctx);
		const [item, obra] = await Promise.all([
			ctx.db.get(id),
			ctx.db.get(obraId),
		]);
		if (item?.userId !== userId || obra?.userId !== userId) {
			throw new Error("No autorizado.");
		}
		await ctx.db.patch(id, { obraId });
		await applyProgress(ctx, obra, item);
	},
});

export const sync = internalAction({
	args: {},
	returns: v.null(),
	handler: async (ctx) => {
		const {
			JELLYFIN_URL: url,
			JELLYFIN_API_KEY: key,
			JELLYFIN_USER_ID: user,
		} = process.env;
		if (!url || !key || !user) return null;
		const get = async <T>(path: string): Promise<T> => {
			const response = await fetch(`${url}${path}`, {
				headers: { Authorization: `MediaBrowser Token="${key}"` },
				signal: AbortSignal.timeout(20_000),
			});
			if (!response.ok) {
				throw new Error(`Jellyfin respondió ${response.status}.`);
			}
			return (await response.json()) as T;
		};
		const list = `/Items?userId=${user}&Recursive=true&EnableUserData=true`;
		const [server, items, episodes] = await Promise.all([
			get<{ Id: string }>("/System/Info/Public"),
			get<{ Items: RawJellyfinItem[] }>(
				`${list}&IncludeItemTypes=Series,Movie&Fields=ProviderIds,Genres,Path,OriginalTitle`,
			),
			get<{ Items: RawJellyfinItem[] }>(
				`${list}&IncludeItemTypes=Episode&ExcludeLocationTypes=Virtual`,
			),
		]);
		await ctx.runMutation(internal.jellyfin.apply, {
			serverId: server.Id,
			items: toJellyfinItems(items.Items, episodes.Items),
		});
		return null;
	},
});

// Guarda lo que hay en Jellyfin, enlaza lo evidente y pone al día las obras enlazadas.
export const apply = internalMutation({
	args: { serverId: v.string(), items: v.array(itemValidator) },
	returns: v.null(),
	handler: async (ctx, { serverId, items }) => {
		const userId = ctx.db.normalizeId(
			"users",
			process.env.READING_INTEGRATION_OWNER_ID?.trim() ?? "",
		);
		if (!userId) return null;
		const [rows, obras] = await Promise.all([
			ctx.db
				.query("jellyfinItems")
				.withIndex("by_user_item", (q) => q.eq("userId", userId))
				.collect(),
			ctx.db
				.query("obras")
				.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
				.collect(),
		]);
		const rowByItem = new Map(rows.map((row) => [row.itemId, row]));
		const obraById = new Map(obras.map((obra) => [obra._id, obra]));
		const taken = new Set(rows.map((row) => row.obraId));
		// El emparejamiento ocurre antes del primer `await`, así `taken` no admite duplicados.
		const writes = items.map(async (item) => {
			const row = rowByItem.get(item.itemId);
			rowByItem.delete(item.itemId);
			// Si la obra se borró, el título vuelve a sugerirse.
			let obra = row?.obraId ? obraById.get(row.obraId) : undefined;
			if (!obra) {
				const match = findObraForJellyfin(item, obras);
				if (match && !taken.has(match._id)) obra = match;
			}
			if (obra) taken.add(obra._id);
			const values = {
				...item,
				serverId,
				userId,
				obraId: obra?._id,
				updatedAt: Date.now(),
			};
			if (row) await ctx.db.replace(row._id, values);
			else await ctx.db.insert("jellyfinItems", values);
			if (obra) await applyProgress(ctx, obra, item);
		});
		// `map` ya recorrió todos los ítems: lo que queda dejó de estar en Jellyfin.
		await Promise.all([
			...writes,
			...Array.from(rowByItem.values(), (gone) => ctx.db.delete(gone._id)),
		]);
		return null;
	},
});

async function applyProgress(
	ctx: MutationCtx,
	obra: Doc<"obras">,
	item: Parameters<typeof getJellyfinPatch>[1],
) {
	const patch = getJellyfinPatch(obra, item, Date.now());
	if (patch) await ctx.db.patch(obra._id, patch);
}
