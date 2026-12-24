import {
	formatDurationMinutes,
	getBookFormatLabel,
	isAudiobook,
} from "@/lib/progress";
import type { Obra } from "@/lib/types";
import { formatDateShort } from "@/lib/utils";

const statusLabels: Record<string, string> = {
	"Returning Series": "En emisión",
	Ended: "Finalizada",
	Canceled: "Cancelada",
	"In Production": "En producción",
	Planned: "Planeada",
	Pilot: "Piloto",
	Released: "Estrenada",
	"Post Production": "Postproducción",
	Rumored: "Rumoreada",
	FINISHED: "Finalizada",
	RELEASING: "En emisión",
	HIATUS: "En pausa",
	NOT_YET_RELEASED: "No estrenada",
	CANCELLED: "Cancelada",
};

const ongoingStatuses = new Set(["Returning Series", "RELEASING"]);
const finishedStatuses = new Set([
	"Ended",
	"Canceled",
	"FINISHED",
	"CANCELLED",
]);

export const formatMetadataStatus = (status?: string) => {
	if (!status) return undefined;
	return statusLabels[status] ?? status;
};

// Los estrenos vienen como un día sin hora (medianoche UTC): en hora de Chile saldría el anterior.
const airDate = new Intl.DateTimeFormat("es-CL", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});

export const formatAirDate = (timestamp: number) => airDate.format(timestamp);

export const getObraMetaLine = (obra: Obra) => {
	const metadata = obra.metadata;
	const parts: string[] = [];

	// Con un estreno por delante, el total de la ficha cuenta episodios que aún no existen.
	if (
		(obra.type === "series" || obra.type === "anime") &&
		metadata?.episodesAired &&
		metadata.nextEpisodeDate &&
		metadata.nextEpisodeDate > Date.now()
	) {
		return `${metadata.episodesAired} episodios • Nuevo el ${formatAirDate(metadata.nextEpisodeDate)}`;
	}

	if (obra.type === "book") {
		if (isAudiobook(obra)) {
			parts.push(getBookFormatLabel(obra.format));
			if (obra.progress?.total)
				parts.push(formatDurationMinutes(obra.progress.total));
		} else if (metadata?.pages) {
			parts.push(`${metadata.pages.toLocaleString()} páginas`);
		}
		if (!parts.length && obra.year) parts.push(`Año ${obra.year}`);
	}

	if (obra.type === "movie") {
		if (metadata?.runtime) parts.push(`${metadata.runtime} min`);
		if (obra.year) parts.push(String(obra.year));
		const status = formatMetadataStatus(metadata?.status);
		if (status) parts.push(status);
	}

	if (obra.type === "series") {
		if (metadata?.seasons) parts.push(`${metadata.seasons} temporadas`);
		if (metadata?.episodes) parts.push(`${metadata.episodes} episodios`);
		const status = formatMetadataStatus(metadata?.status);
		if (status) parts.push(status);
	}

	if (obra.type === "anime") {
		if (metadata?.episodes) parts.push(`${metadata.episodes} episodios`);
		const status = formatMetadataStatus(metadata?.status);
		if (status) parts.push(status);
		if (!parts.length && obra.year) parts.push(`Año ${obra.year}`);
	}

	if (obra.type === "manga" || obra.type === "manhwa") {
		const chapterCount = metadata?.latestChapter;
		if (chapterCount) parts.push(`${chapterCount} capítulos`);
		if (!parts.length && metadata?.volumes)
			parts.push(`${metadata.volumes} volúmenes`);
		const status = formatMetadataStatus(metadata?.status);
		if (status) parts.push(status);
		if (!parts.length && obra.year) parts.push(`Año ${obra.year}`);
	}

	const compact = parts.filter(Boolean).slice(0, 2).join(" • ");
	return compact || undefined;
};

export const isMetadataOngoing = (status?: string) => {
	if (!status) return false;
	return ongoingStatuses.has(status);
};

export const isMetadataFinished = (status?: string) => {
	if (!status) return false;
	return finishedStatuses.has(status);
};

export const isObraUpToDate = (obra: Obra) => {
	if (
		obra.type !== "series" &&
		obra.type !== "anime" &&
		obra.type !== "manga" &&
		obra.type !== "manhwa"
	)
		return false;
	const status = obra.metadata?.status;
	if (!isMetadataOngoing(status)) return false;
	const releasedCount =
		obra.type === "manga" || obra.type === "manhwa"
			? obra.metadata?.latestChapter
			: obra.metadata?.episodesAired;
	if (!releasedCount || releasedCount <= 0) return false;
	const progressCurrent = obra.progress?.current ?? 0;
	return progressCurrent >= releasedCount;
};

export const getMangaProgressUnitLabel = () => "capítulos";

export const getMangaReleaseSummary = (obra: Obra) => {
	if (obra.type !== "manga" && obra.type !== "manhwa") return undefined;

	const metadata = obra.metadata;
	const parts: string[] = [];
	const latestChapter = metadata?.latestChapter;

	if (latestChapter) {
		parts.push(`${latestChapter} capítulos`);
	}
	if (metadata?.volumes) {
		parts.push(`${metadata.volumes} volúmenes`);
	}
	const status = formatMetadataStatus(metadata?.status);
	if (status) {
		parts.push(status);
	}
	if (metadata?.latestChapterCheckedAt) {
		parts.push(
			`Última verificación ${formatDateShort(metadata.latestChapterCheckedAt)}`,
		);
	}

	return parts.length ? parts.slice(0, 3).join(" • ") : undefined;
};
