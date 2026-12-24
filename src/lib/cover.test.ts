import { describe, expect, it } from "vitest";
import { coverSrc } from "./cover";

describe("coverSrc", () => {
	it("achica solo los originales de TMDB", () => {
		expect(coverSrc("https://image.tmdb.org/t/p/original/a.jpg")).toBe(
			"https://image.tmdb.org/t/p/w500/a.jpg",
		);
		expect(coverSrc("https://example.com/a.jpg")).toBe(
			"https://example.com/a.jpg",
		);
	});
});
