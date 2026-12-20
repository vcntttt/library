import { describe, expect, it } from "vitest";
import { pickDebouncedFields } from "./obra-edit-patches";

const personalPatch = {
	readingUrl: "https://example.com",
	sourceUrl: null,
	recommendedBy: "Ana",
	startedAt: 1,
	finishedAt: 2,
	review: "Buena",
};

describe("pickDebouncedFields", () => {
	it("envía solo el campo editado para no pisar a sus hermanos con un snapshot viejo", () => {
		expect(pickDebouncedFields(personalPatch, "review")).toEqual({
			review: "Buena",
		});
	});

	it("la fecha de una película guarda inicio y término juntos", () => {
		expect(pickDebouncedFields(personalPatch, "movieDate")).toEqual({
			startedAt: 1,
			finishedAt: 2,
		});
	});

	it("conserva el parche entero cuando la clave agrupa campos, como el progreso", () => {
		const progressPatch = {
			progress: { current: 3, total: 10 },
			status: "in-progress",
		};
		expect(pickDebouncedFields(progressPatch, "progress")).toBe(progressPatch);
	});
});
