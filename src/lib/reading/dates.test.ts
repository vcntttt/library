import { describe, expect, it } from "vitest";
import { readingDates } from "./dates";

const day = (month: number, date: number) =>
	Date.UTC(2024, month - 1, date, 12);
const highlightedAt = [
	"2024-12-29 23:50:00",
	"Kindle import",
	"2024-12-15 08:00:00",
];

describe("readingDates", () => {
	it("toma el primer y el último subrayado de un libro terminado", () => {
		expect(readingDates({ highlightedAt, completed: true })).toEqual({
			startedAt: day(12, 15),
			finishedAt: day(12, 29),
		});
	});

	it("prefiere el día en que se marcó terminado y no inventa un final", () => {
		expect(
			readingDates({
				highlightedAt,
				completed: true,
				completedOn: "2024-12-31",
			}).finishedAt,
		).toBe(day(12, 31));
		expect(
			readingDates({ highlightedAt, completed: false }).finishedAt,
		).toBeUndefined();
	});
});
