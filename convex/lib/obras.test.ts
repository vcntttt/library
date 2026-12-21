import { describe, expect, it } from "vitest";
import {
	assertCreateObraInput,
	assertUpdateObraPatch,
	completeProgressForStatus,
	datesForStatusChange,
	effectiveString,
	effectiveYear,
	isSameObra,
	normalizeCustomString,
	normalizeTags,
	resolveWatchedAt,
	sanitizeMetadata,
	sanitizeProgress,
	sameProgress,
	sameProgressSeasons,
	sanitizeProgressSeasons,
	shouldReopenFinishedProgress,
	syncMangaProgressTotal,
	syncProgressTotal,
} from "./obras";

describe("isSameObra", () => {
	const dune = {
		title: "Dune",
		year: 2021,
		external: { source: "tmdb" as const, id: "438631" },
	};

	it("reconoce la obra por el id de su proveedor aunque cambie el título", () => {
		expect(isSameObra(dune, { ...dune, title: "Duna", year: 2020 })).toBe(true);
	});

	it("distingue dos obras del mismo proveedor con igual título y año", () => {
		const other = { ...dune, external: { source: "tmdb" as const, id: "1" } };
		expect(isSameObra(dune, other)).toBe(false);
	});

	it("sin proveedor en común compara título y año", () => {
		expect(
			isSameObra({ title: "Cómo", year: 2021 }, { title: " COMO ", year: 2021 }),
		).toBe(true);
		expect(isSameObra(dune, { title: "Dune", year: 1984 })).toBe(false);
		expect(isSameObra({ title: "Dune" }, { title: "Dune" })).toBe(false);
	});
});

describe("fechas de seguimiento", () => {
	const now = 1_800_000_000_000;

	it("completa las fechas al terminar una obra que no las tenía", () => {
		expect(
			datesForStatusChange({
				existing: { status: "backlog" },
				nextStatus: "finished",
				patch: {},
				now,
			}),
		).toEqual({ startedAt: now, finishedAt: now });
	});

	it("deja vacía una fecha que no se recuerda al editar otro campo", () => {
		expect(
			datesForStatusChange({
				existing: { status: "finished", finishedAt: now },
				nextStatus: "finished",
				patch: {},
				now,
			}),
		).toEqual({});
	});

	it("permite quitar la fecha de una película y la conserva en otros cambios", () => {
		const existing = { startedAt: now, finishedAt: now };
		expect(
			resolveWatchedAt({
				existing,
				nextPatch: {},
				patch: { startedAt: null, finishedAt: null },
			}),
		).toBeUndefined();
		expect(resolveWatchedAt({ existing, nextPatch: {}, patch: {} })).toBe(now);
	});
});

describe("obra domain helpers", () => {
	it("rejects empty titles", () => {
		expect(() =>
			assertCreateObraInput({
				title: " ",
				type: "book",
				status: "backlog",
			}),
		).toThrow("titulo");
	});

	it("normalizes tags by trimming, removing empties, and deduping", () => {
		expect(normalizeTags([" manga ", "", "manga", "anime "])).toEqual([
			"manga",
			"anime",
		]);
	});

	it("sanitizes progress without exceeding total", () => {
		expect(sanitizeProgress({ current: 12, total: 10 })).toEqual({
			current: 10,
			total: 10,
		});
	});

	it("rejects non-finite progress values", () => {
		expect(() =>
			assertCreateObraInput({
				title: "Obra",
				type: "book",
				status: "in-progress",
				progress: { current: Number.NaN, total: 10 },
			}),
		).toThrow("Progreso invalido");
		expect(() =>
			assertUpdateObraPatch({
				progress: { current: 1, total: Number.POSITIVE_INFINITY },
			}),
		).toThrow("Progreso invalido");
	});

	it("sanitizes progress seasons by ordering and removing invalid entries", () => {
		expect(
			sanitizeProgressSeasons([
				{ seasonNumber: 2, episodeCount: 10 },
				{ seasonNumber: 1, episodeCount: 5 },
				{ seasonNumber: 0, episodeCount: 10 },
				{ seasonNumber: -1, episodeCount: 10 },
				{ seasonNumber: 1, episodeCount: -5 },
			]),
		).toEqual([
			{ seasonNumber: 1, episodeCount: 5 },
			{ seasonNumber: 2, episodeCount: 10 },
		]);
	});

	it("deduplicates progress seasons keeping the largest episode count", () => {
		expect(
			sanitizeProgressSeasons([
				{ seasonNumber: 1, episodeCount: 5 },
				{ seasonNumber: 1, episodeCount: 8 },
			]),
		).toEqual([{ seasonNumber: 1, episodeCount: 8 }]);
	});

	it("strips manga-only metadata from non-manga obras", () => {
		expect(
			sanitizeMetadata(
				{
					latestChapter: 120,
					latestChapterSource: "anilist",
					pages: 300,
				},
				"book",
			),
		).toEqual({ pages: 300 });
	});

	it("keeps manga progress totals moving upward", () => {
		expect(syncMangaProgressTotal(872, { latestChapter: 873 }, "manga")).toBe(
			873,
		);
	});

	it("completes progress when an obra is marked as finished", () => {
		expect(
			completeProgressForStatus(
				"finished",
				"manga",
				{ current: 43, total: 45 },
				45,
			),
		).toEqual({ current: 45, total: 45 });
	});

	it("derives a finished progress total from metadata", () => {
		const total = syncProgressTotal(undefined, { episodes: 45 }, "series");
		expect(
			completeProgressForStatus("finished", "series", undefined, total),
		).toEqual({ current: 45, total: 45 });
	});

	it("keeps an in-progress obra incomplete at the known total", () => {
		expect(
			completeProgressForStatus(
				"in-progress",
				"anime",
				{ current: 11, total: 12 },
				12,
			),
		).toEqual({ current: 11, total: 12 });
	});

	it("reopens a finished obra when tracking discovers unconsumed content", () => {
		expect(
			shouldReopenFinishedProgress({
				status: "finished",
				explicitlyFinishing: false,
				trackingChanged: true,
				progress: { current: 12, total: 13 },
			}),
		).toBe(true);
		expect(
			shouldReopenFinishedProgress({
				status: "finished",
				explicitlyFinishing: true,
				trackingChanged: true,
				progress: { current: 12, total: 13 },
			}),
		).toBe(false);
	});

	it("treats progress as unchanged only when the values match", () => {
		expect(sameProgress(undefined, undefined)).toBe(true);
		expect(sameProgress({ current: 3, total: 10 }, { current: 3, total: 10 })).toBe(true);
		expect(sameProgress({ current: 3, total: 10 }, undefined)).toBe(false);
		expect(sameProgress({ current: 3, total: 10 }, { current: 4, total: 10 })).toBe(false);
	});

	it("compares progress seasons regardless of absence versus empty", () => {
		expect(sameProgressSeasons(undefined, undefined)).toBe(true);
		expect(
			sameProgressSeasons(
				[{ seasonNumber: 1, episodeCount: 5 }],
				[{ seasonNumber: 1, episodeCount: 5 }],
			),
		).toBe(true);
		expect(
			sameProgressSeasons([{ seasonNumber: 1, episodeCount: 5 }], undefined),
		).toBe(false);
		expect(
			sameProgressSeasons(
				[{ seasonNumber: 1, episodeCount: 5 }],
				[{ seasonNumber: 1, episodeCount: 6 }],
			),
		).toBe(false);
	});

	it("accepts valid quote patches and rejects empty quote content", () => {
		expect(() =>
			assertUpdateObraPatch({
				quotes: [{ content: "  Es mejor que la primera.  " }],
			}),
		).not.toThrow();

		expect(() =>
			assertUpdateObraPatch({ quotes: [{ content: "   " }] }),
		).toThrow("cita");
	});
});

describe("overrides personalizados", () => {
	it("normaliza el override conservando el blanco explícito", () => {
		expect(normalizeCustomString(null)).toBeUndefined();
		expect(normalizeCustomString(undefined)).toBeUndefined();
		expect(normalizeCustomString("  ")).toBe("");
		expect(normalizeCustomString(" x ")).toBe("x");
	});

	it("usa el valor original cuando no hay override", () => {
		expect(effectiveString(undefined, "Original")).toBe("Original");
		expect(effectiveYear(undefined, 1990)).toBe(1990);
	});

	it("un override en blanco oculta el valor original", () => {
		expect(effectiveString("", "Original")).toBeUndefined();
		expect(effectiveYear(0, 1990)).toBeUndefined();
	});

	it("un valor real del override gana al original", () => {
		expect(effectiveString("Nuevo", "Original")).toBe("Nuevo");
		expect(effectiveYear(2001, 1990)).toBe(2001);
	});
});
