import type { ObraType } from "@/lib/types";
import type { MetadataDetails, MetadataSearchResult } from "../types";
import { fetchJson, metadataDetailsToSearchResult } from "./shared";

const MANHWA_WEB_API_URL = "https://api.manhwaweb.com";

const MANHWA_WEB_IMAGE_HOSTS = new Set(["img1mw.xyz", "img2mw.xyz"]);

const MANHWA_WEB_IMAGE_PROXY_PATH = "/api/metadata/image";

export async function searchManhwaWeb(query: string, obraType?: ObraType) {
	const directId = extractManhwaWebId(query);
	if (directId) {
		try {
			const details = await getManhwaWebDetails(directId, obraType);
			return [metadataDetailsToSearchResult(details)];
		} catch (error) {
			void error;
		}
	}

	const url = new URL(`${MANHWA_WEB_API_URL}/manhwa/library`);
	url.searchParams.set("buscar", query);
	const response = await fetchJson<ManhwaWebSearchResponse>(url.toString());
	const results = (response.data ?? [])
		.filter((item) => isManhwaWebTypeMatch(item._tipo, obraType))
		.slice(0, 6)
		.map((item) => manhwaWebItemToSearchResult(item));

	return results;
}

export async function getManhwaWebDetails(
	id: string,
	obraType?: ObraType,
): Promise<MetadataDetails> {
	const normalizedId = extractManhwaWebId(id) ?? id.trim();
	if (!normalizedId) {
		throw new Error("ID de ManhwaWeb inválido.");
	}

	const data = await fetchJson<ManhwaWebDetails>(
		`${MANHWA_WEB_API_URL}/manhwa/see/${encodeURIComponent(normalizedId)}`,
	);
	if (!isManhwaWebTypeMatch(data._tipo, obraType)) {
		throw new Error("La obra encontrada no coincide con el tipo seleccionado.");
	}

	const latestChapter =
		nullableChapter(data.numero_cap_esp) ??
		nullableChapter(data._numero_cap) ??
		getLatestManhwaWebChapter(data.chapters);
	const canonicalUrl = `https://www.manhwaweb.com/manhwa/${data.real_id ?? data._id}`;

	return {
		source: "manhwaweb",
		id: data.real_id ?? data._id,
		title: data.the_real_name ?? data.name_esp ?? data._name,
		creator: data._extras?.autores?.filter(Boolean).join(", ") || undefined,
		coverUrl: proxyManhwaWebImageUrl(data._imagen),
		description: data._sinopsis?.trim() || undefined,
		canonicalUrl,
		status: mapManhwaWebStatus(data._status),
		latestChapter,
		latestChapterSource: "scraping",
		latestChapterCheckedAt: Date.now(),
	};
}

export function extractManhwaWebId(value: string) {
	const trimmed = value.trim();
	if (!trimmed) return undefined;

	try {
		const url = new URL(trimmed);
		const hostname = url.hostname.replace(/^www\./, "");
		if (hostname !== "manhwaweb.com" && !hostname.endsWith(".manhwaweb.com")) {
			return undefined;
		}
		const segments = url.pathname.split("/").filter(Boolean);
		const manhwaIndex = segments.findIndex(
			(segment) => segment === "manhwa" || segment === "manga",
		);
		const id = manhwaIndex >= 0 ? segments[manhwaIndex + 1] : undefined;
		return id ? decodeURIComponent(id) : undefined;
	} catch {
		if (/^[a-z0-9][a-z0-9._-]*_\d+$/i.test(trimmed)) return trimmed;
		return undefined;
	}
}

function manhwaWebItemToSearchResult(
	item: ManhwaWebSearchItem,
): MetadataSearchResult {
	return {
		source: "manhwaweb",
		id: item.real_id ?? item._id,
		title: item.the_real_name ?? item.name_esp ?? item._name ?? "Sin titulo",
		coverUrl: proxyManhwaWebImageUrl(item._imagen),
		status: mapManhwaWebStatus(item._status),
		latestChapter: nullableChapter(item._numero_cap),
		latestChapterSource: "scraping",
		latestChapterCheckedAt: Date.now(),
		canonicalUrl: `https://www.manhwaweb.com/manhwa/${item.real_id ?? item._id}`,
	};
}

export function proxyManhwaWebImageUrl(value?: string) {
	if (!value) return undefined;
	if (value.startsWith(MANHWA_WEB_IMAGE_PROXY_PATH)) return value;

	try {
		const url = new URL(value);
		if (!MANHWA_WEB_IMAGE_HOSTS.has(url.hostname)) return value;
		return `${MANHWA_WEB_IMAGE_PROXY_PATH}?url=${encodeURIComponent(url.toString())}`;
	} catch {
		return value;
	}
}

export function isAllowedManhwaWebImageUrl(value: string) {
	try {
		const url = new URL(value);
		return (
			(url.protocol === "https:" || url.protocol === "http:") &&
			MANHWA_WEB_IMAGE_HOSTS.has(url.hostname)
		);
	} catch {
		return false;
	}
}

function isManhwaWebTypeMatch(value?: string, obraType?: ObraType) {
	if (!obraType || obraType !== "manhwa") return true;
	return value === "manhwa";
}

function mapManhwaWebStatus(value?: string) {
	switch (value?.toLowerCase()) {
		case "publicandose":
		case "publicándose":
			return "RELEASING";
		case "finalizado":
			return "FINISHED";
		case "hiatus":
			return "HIATUS";
		default:
			return value;
	}
}

function nullableChapter(value: unknown) {
	return typeof value === "number" && Number.isFinite(value)
		? value
		: undefined;
}

function getLatestManhwaWebChapter(chapters?: ManhwaWebChapter[]) {
	const numbers =
		chapters
			?.map((chapter) => nullableChapter(chapter.chapter))
			.filter((value): value is number => value !== undefined) ?? [];
	if (!numbers.length) return undefined;
	return Math.max(...numbers);
}

interface ManhwaWebSearchResponse {
	data?: ManhwaWebSearchItem[];
}

interface ManhwaWebSearchItem {
	_id: string;
	real_id?: string;
	_name?: string;
	the_real_name?: string;
	name_esp?: string;
	_imagen?: string;
	_status?: string;
	_numero_cap?: number;
	_tipo?: string;
}

interface ManhwaWebDetails extends ManhwaWebSearchItem {
	_sinopsis?: string;
	numero_cap_esp?: number;
	_extras?: {
		autores?: string[];
	};
	chapters?: ManhwaWebChapter[];
}

interface ManhwaWebChapter {
	chapter?: number;
}
