import { describe, expect, it } from "vitest";
import { getNextUnit } from "@/lib/obra-tracking";
import type { Obra } from "@/lib/types";

const series = (progressCurrent: number) =>
	({
		type: "series",
		status: "in-progress",
		progress: { current: progressCurrent, total: 20 },
		metadata: { episodes: 20, episodesAired: 10 },
	}) as unknown as Obra;

describe("getNextUnit", () => {
	it("no ofrece marcar un episodio sin estrenar", () => {
		expect(getNextUnit(series(9))?.patch.progress.current).toBe(10);
		expect(getNextUnit(series(10))).toBeNull();
	});
});
