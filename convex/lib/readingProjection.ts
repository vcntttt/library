import { toEpochSeconds } from "../../src/lib/reading/reconciliation";
import type { Doc, Id } from "../_generated/dataModel";

export interface ProjectionInput {
	obra: Pick<
		Doc<"obras">,
		| "status"
		| "reviewStatus"
		| "review"
		| "readingCurrentPercent"
		| "readingRereadSuggestedAt"
	>;
	documentId: Id<"readingDocuments">;
	currentPercent?: number;
	maxPercent?: number;
	completionStatus?: "complete" | "in-progress";
	sourceTimestamp?: number;
	revision?: number;
	now: number;
}

// Devuelve el patch a aplicar sobre la obra (sin incluir campos de identidad).
export function decideObraProgressPatch(
	input: ProjectionInput,
): Partial<Doc<"obras">> {
	const { obra } = input;
	const previousCurrent = obra.readingCurrentPercent ?? 0;
	const fellAfterFinish =
		obra.status === "finished" &&
		input.currentPercent !== undefined &&
		input.currentPercent + 0.2 < previousCurrent;
	const patch: Partial<Doc<"obras">> = {
		readingDocumentId: input.documentId,
		readingProgressPercent: input.maxPercent,
		readingCurrentPercent: input.currentPercent,
		readingProgressUpdatedAt: input.now,
		readingProgressSourceTimestamp: input.sourceTimestamp,
		readingProgressRevision: input.revision,
		readingProgressStatus: input.completionStatus,
		updatedAt: input.now,
	};

	if (
		input.currentPercent !== undefined &&
		input.currentPercent > 0 &&
		obra.status === "backlog"
	) {
		patch.status = "in-progress";
		patch.startedAt ??= input.now;
	}
	if (input.completionStatus === "complete" && obra.status !== "finished") {
		patch.status = "finished";
		// KOReader puede informar segundos o milisegundos; la obra guarda milisegundos.
		patch.finishedAt =
			input.sourceTimestamp !== undefined
				? toEpochSeconds(input.sourceTimestamp) * 1000
				: input.now;
		if (!obra.reviewStatus && !obra.review) {
			patch.reviewStatus = "pending";
			patch.reviewRequestedAt = input.now;
		}
	}
	if (fellAfterFinish && !obra.readingRereadSuggestedAt) {
		patch.readingRereadSuggestedAt = input.now;
	}
	return patch;
}
