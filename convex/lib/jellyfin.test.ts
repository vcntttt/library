import { describe, expect, it } from "vitest";
import type { Doc } from "../_generated/dataModel";
import { toJellyfinItems } from "./jellyfin";
import { findObraForVideo, getVideoPatch } from "./video";

const episode = (season: number, played: boolean) => ({
	Id: `e${season}${played}`,
	Type: "Episode",
	Name: "Episodio",
	SeriesId: "s",
	ParentIndexNumber: season,
	UserData: { Played: played },
});

const [bakuman] = toJellyfinItems(
	[
		{
			Id: "s",
			Type: "Series",
			Name: "Bakuman",
			Path: "/media/anime/bakuman",
			Status: "Ended",
			ProviderIds: { Tmdb: "36041" },
		},
	],
	[episode(0, true), episode(1, true), episode(1, false)],
);

const obra = (fields: Partial<Doc<"obras">>) =>
	({
		_id: "o",
		type: "anime",
		title: "Bakuman",
		status: "backlog",
		...fields,
	}) as Doc<"obras">;

describe("Jellyfin", () => {
	it("cuenta lo visto sin los especiales", () => {
		expect(bakuman).toMatchObject({
			isAnime: true,
			started: true,
			episodesTotal: 2,
			episodesWatched: 1,
		});
	});

	it("enlaza por título y no confunde un id de TMDB de película con el de una serie", () => {
		expect(findObraForVideo(bakuman, [obra({})])?._id).toBe("o");
		expect(
			findObraForVideo(bakuman, [
				obra({
					type: "movie",
					title: "Otra",
					externalSource: "tmdb",
					externalId: "36041",
				}),
			]),
		).toBeUndefined();
	});

	it("avanza sin retroceder y respeta una obra pausada", () => {
		expect(getVideoPatch(obra({}), bakuman, 1)).toMatchObject({
			status: "in-progress",
			progressCurrent: 1,
			progressTotal: 2,
		});
		expect(
			getVideoPatch(
				obra({ status: "paused", progressCurrent: 2, progressTotal: 2 }),
				bakuman,
				1,
			),
		).toBeNull();
	});

	it("descarta unas temporadas que no suman el total", () => {
		const patch = getVideoPatch(
			obra({ progressSeasons: [{ seasonNumber: 1, episodeCount: 25 }] }),
			bakuman,
			1,
		);
		expect(patch && "progressSeasons" in patch).toBe(true);
		expect(patch?.progressSeasons).toBeUndefined();
	});

	it("fecha con el día en Chile en que se vio, no con el de la sincronización", () => {
		const movie = {
			...bakuman,
			kind: "movie" as const,
			played: true,
			// 22 dic a las 00:32 UTC: en Chile todavía era 21.
			watchedAt: Date.parse("2026-12-22T00:32:00Z"),
		};
		const day = Date.parse("2026-12-21T12:00:00Z");
		expect(
			getVideoPatch(obra({ type: "movie" }), movie, Date.now()),
		).toMatchObject({ status: "finished", startedAt: day, finishedAt: day });
	});

	it("no da por terminada una serie sin lista de episodios", () => {
		const unknown = { ...bakuman, episodesTotal: 0, episodesWatched: 0 };
		expect(getVideoPatch(obra({}), unknown, 1)).toMatchObject({
			status: "in-progress",
		});
	});
});
