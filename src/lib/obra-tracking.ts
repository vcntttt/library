import { getProgressUnitLabel, isPositiveCount } from "@/lib/progress";
import type { Obra, ObraStatus } from "@/lib/types";

export const allStatuses: ObraStatus[] = [
	"backlog",
	"in-progress",
	"paused",
	"hiatus",
	"finished",
	"dropped",
];

// Avanzar progreso con capítulos o episodios vistos pasa a "en progreso" salvo que la obra ya lo esté.
export function startedStatusPatch(status: ObraStatus, current: number) {
	return status !== "in-progress" && current > 0
		? { status: "in-progress" as const }
		: {};
}

// La reseña se ofrece al terminar una obra salvo que ya tenga una o el usuario la haya omitido.
export function shouldOfferReview(obra: Obra) {
	return !obra.review && obra.reviewStatus !== "skipped";
}

// Qué controles de progreso se ofrecen: las obras con lectura vinculada lo reciben del sync.
export function getTrackingControls(obra: Obra) {
	const progressTotal = obra.progress?.total ?? 0;
	const releasedCount =
		obra.type === "manga" || obra.type === "manhwa"
			? obra.metadata?.latestChapter
			: obra.metadata?.episodesAired;
	return {
		progressTotal,
		progressCurrent: obra.progress?.current ?? 0,
		showProgress:
			obra.type !== "movie" &&
			!obra.readingDocumentId &&
			obra.status !== "backlog" &&
			obra.status !== "finished" &&
			progressTotal > 0,
		releasedCount,
		canMarkUpToDate: isPositiveCount(releasedCount),
	};
}

// El parche que deja la obra en lo último publicado, o `null` si no se conoce.
export function getUpToDatePatch(obra: Obra) {
	const { releasedCount, progressTotal } = getTrackingControls(obra);
	if (!releasedCount || releasedCount <= 0) return null;
	return {
		progress: {
			current: releasedCount,
			total: Math.max(progressTotal, releasedCount),
		},
		status: "in-progress" as const,
	};
}

// El siguiente capítulo o episodio, o `null` si la obra no avanza de a uno (libros) o ya está completa.
export function getNextUnit(obra: Obra) {
	const { showProgress, progressCurrent, progressTotal, releasedCount } =
		getTrackingControls(obra);
	// En series y anime no se ofrece un episodio sin estrenar; los capítulos conocidos de un
	// manga suelen ir atrasados, así que ahí manda el total.
	const limit =
		(obra.type === "series" || obra.type === "anime") && releasedCount
			? Math.min(releasedCount, progressTotal)
			: progressTotal;
	if (!showProgress || obra.type === "book" || progressCurrent >= limit)
		return null;
	const current = progressCurrent + 1;
	return {
		// Las unidades en plural terminan en «s»: «episodios», «capítulos».
		label: `Marcar ${getProgressUnitLabel(obra).slice(0, -1)} ${current}`,
		patch: {
			progress: { current, total: progressTotal },
			...startedStatusPatch(obra.status, current),
		},
	};
}

// Devuelve estado, fechas y progreso a como estaban en `obra`. El progreso de una lectura vinculada lo repone el sync.
export function restoreTrackingPatch(obra: Obra) {
	return {
		status: obra.status,
		startedAt: obra.startedAt ?? null,
		finishedAt: obra.finishedAt ?? null,
		...(obra.readingDocumentId ? {} : { progress: obra.progress ?? null }),
	};
}
