import { describe, expect, it } from "vitest";
import type { Id } from "../_generated/dataModel";
import { decideObraProgressPatch, type ProjectionInput } from "./readingProjection";

const NOW = 1_000_000_000;
const DOCUMENT_ID = "doc-1" as Id<"readingDocuments">;

interface InputOverrides {
	obra?: Partial<ProjectionInput["obra"]>;
	currentPercent?: number;
	maxPercent?: number;
	completionStatus?: "complete" | "in-progress";
	sourceTimestamp?: number;
	revision?: number;
	now?: number;
}

function buildInput(overrides: InputOverrides = {}): ProjectionInput {
	const { obra, ...rest } = overrides;
	return {
		obra: { status: "backlog", ...obra },
		documentId: DOCUMENT_ID,
		now: NOW,
		...rest,
	};
}

describe("decideObraProgressPatch", () => {
	it("pasa backlog a in-progress con startedAt=now ante progreso positivo", () => {
		const patch = decideObraProgressPatch(buildInput({ currentPercent: 0.05 }));
		expect(patch.status).toBe("in-progress");
		expect(patch.startedAt).toBe(NOW);
	});

	it("no cambia el status cuando el progreso actual es 0 en backlog", () => {
		const patch = decideObraProgressPatch(
			buildInput({ currentPercent: 0, maxPercent: 0 }),
		);
		expect(patch.status).toBeUndefined();
	});

	it("termina la obra al recibir completionStatus complete con finishedAt del source y reseña pendiente", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "in-progress" },
				completionStatus: "complete",
				sourceTimestamp: 1_700_000_000,
			}),
		);
		expect(patch.status).toBe("finished");
		expect(patch.finishedAt).toBe(1_700_000_000_000);
		expect(patch.reviewStatus).toBe("pending");
		expect(patch.reviewRequestedAt).toBe(NOW);
	});

	it("usa now como finishedAt cuando complete llega sin sourceTimestamp", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "in-progress" },
				completionStatus: "complete",
			}),
		);
		expect(patch.finishedAt).toBe(NOW);
	});

	it("no termina la obra al llegar al 100% sin completionStatus complete", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "in-progress" },
				currentPercent: 1,
				maxPercent: 1,
				completionStatus: "in-progress",
			}),
		);
		expect(patch.status).toBeUndefined();
		expect(patch.finishedAt).toBeUndefined();
	});

	it("no reabre una obra ya finished: ni status ni finishedAt aparecen en el patch", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "finished" },
				completionStatus: "complete",
				sourceTimestamp: 222,
			}),
		);
		expect(patch.status).toBeUndefined();
		expect(patch.finishedAt).toBeUndefined();
		expect(patch.reviewStatus).toBeUndefined();
		expect(patch.reviewRequestedAt).toBeUndefined();
	});

	it("no marca reseña pendiente cuando la obra ya tiene una review escrita", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "in-progress", review: "Un clásico." },
				completionStatus: "complete",
			}),
		);
		expect(patch.status).toBe("finished");
		expect(patch.reviewStatus).toBeUndefined();
		expect(patch.reviewRequestedAt).toBeUndefined();
	});

	it("sugiere relectura cuando finished cae más de 20% bajo el máximo previo", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "finished", readingCurrentPercent: 1 },
				currentPercent: 0.79,
			}),
		);
		expect(patch.readingRereadSuggestedAt).toBe(NOW);
	});

	it("no sugiere relectura cuando la caída es de exactamente 20% o menor", () => {
		const boundary = decideObraProgressPatch(
			buildInput({
				obra: { status: "finished", readingCurrentPercent: 1 },
				currentPercent: 0.8,
			}),
		);
		const minor = decideObraProgressPatch(
			buildInput({
				obra: { status: "finished", readingCurrentPercent: 1 },
				currentPercent: 0.9,
			}),
		);
		expect(boundary.readingRereadSuggestedAt).toBeUndefined();
		expect(minor.readingRereadSuggestedAt).toBeUndefined();
	});

	it("sin ningún dato de selección devuelve un patch sin transiciones de status", () => {
		const patch = decideObraProgressPatch(buildInput());
		expect(patch.status).toBeUndefined();
		expect(patch.startedAt).toBeUndefined();
		expect(patch.finishedAt).toBeUndefined();
		expect(patch.reviewStatus).toBeUndefined();
		expect(patch.readingRereadSuggestedAt).toBeUndefined();
	});

	it("documenta que el patch siempre escribe telemetría de lectura aunque no haya transición", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "in-progress" },
				currentPercent: 0.42,
				maxPercent: 0.5,
				revision: 7,
				sourceTimestamp: 333,
			}),
		);
		expect(patch).toEqual({
			readingDocumentId: DOCUMENT_ID,
			readingProgressPercent: 0.5,
			readingCurrentPercent: 0.42,
			readingProgressUpdatedAt: NOW,
			readingProgressSourceTimestamp: 333,
			readingProgressRevision: 7,
			readingProgressStatus: undefined,
			updatedAt: NOW,
		});
	});

	it("sobrescribe startedAt con now aunque la transición a finished ocurra en la misma sync", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				currentPercent: 0.5,
				completionStatus: "complete",
				sourceTimestamp: 1_700_000_444_000,
			}),
		);
		expect(patch.status).toBe("finished");
		expect(patch.finishedAt).toBe(1_700_000_444_000);
		expect(patch.startedAt).toBe(NOW);
	});

	it("no repite la sugerencia de relectura si la obra ya tiene la marca", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: {
					status: "finished",
					readingCurrentPercent: 1,
					readingRereadSuggestedAt: 999,
				},
				currentPercent: 0.5,
			}),
		);
		expect(patch.readingRereadSuggestedAt).toBeUndefined();
	});

	it("no toca la reseña cuando reviewStatus ya tiene un valor aunque llegue complete", () => {
		const patch = decideObraProgressPatch(
			buildInput({
				obra: { status: "in-progress", reviewStatus: "completed" },
				completionStatus: "complete",
			}),
		);
		expect(patch.status).toBe("finished");
		expect(patch.reviewStatus).toBeUndefined();
		expect(patch.reviewRequestedAt).toBeUndefined();
	});
});

describe("decideObraProgressPatch con fechas de KOReader", () => {
	const dates = { startedAt: 100, finishedAt: 200 };
	const base = {
		documentId: DOCUMENT_ID,
		completionStatus: "complete" as const,
		dates,
		now: NOW,
	};

	it("fecha una obra terminada sin fechas solo al enlazarla", () => {
		const obra = { status: "finished" as const };
		expect(
			decideObraProgressPatch({ ...base, obra, linking: true }),
		).toMatchObject(dates);
		expect(decideObraProgressPatch({ ...base, obra })).not.toHaveProperty(
			"finishedAt",
		);
	});

	it("no pisa las fechas que la persona ya puso", () => {
		const patch = decideObraProgressPatch({
			...base,
			obra: { status: "finished", startedAt: 1, finishedAt: 2 },
			linking: true,
		});
		expect(patch).toMatchObject({ startedAt: 1, finishedAt: 2 });
	});
});
