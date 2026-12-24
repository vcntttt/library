import type {
	MetadataDetails,
	MetadataDirectUrlFallback,
	MetadataSearchResult,
} from "@/lib/metadata/types";
import type { ObraType } from "@/lib/types";

interface RequestOptions {
	token: string | null;
	signal?: AbortSignal;
}

async function getJson(
	url: string,
	fallbackMessage: string,
	{ token, signal }: RequestOptions,
) {
	const response = await fetch(url, {
		headers: token ? { authorization: `Bearer ${token}` } : undefined,
		signal,
	});
	if (!response.ok) {
		const payload = await response.json().catch(() => ({}));
		console.error("[metadata] request failed", {
			status: response.status,
			payload,
			url: response.url,
		});
		throw new Error(
			typeof payload?.error === "string" ? payload.error : fallbackMessage,
		);
	}
	return response.json();
}

export async function searchMetadata(
	type: ObraType | "",
	query: string,
	options: RequestOptions,
) {
	const payload = await getJson(
		`/api/metadata/search?type=${encodeURIComponent(type)}&q=${encodeURIComponent(query)}`,
		"No se pudo buscar metadatos.",
		options,
	);
	return {
		results: Array.isArray(payload?.results)
			? (payload.results as MetadataSearchResult[])
			: [],
		directUrlFallback: isDirectUrlFallback(payload?.directUrlFallback)
			? payload.directUrlFallback
			: null,
	};
}

export async function fetchCovers(
	{
		type,
		title,
		author,
		tmdbId,
	}: { type: ObraType; title: string; author?: string; tmdbId?: string },
	options: RequestOptions,
) {
	const params = new URLSearchParams({ type, title });
	if (author) params.set("author", author);
	if (tmdbId) params.set("tmdbId", tmdbId);
	const payload = await getJson(
		`/api/metadata/covers?${params}`,
		"No se pudieron buscar portadas.",
		options,
	);
	return payload.covers as string[];
}

export async function fetchMetadataDetails(
	type: ObraType | "",
	result: MetadataSearchResult,
	options: RequestOptions,
) {
	const payload = await getJson(
		`/api/metadata/details?source=${encodeURIComponent(result.source)}&id=${encodeURIComponent(result.id)}&type=${encodeURIComponent(type)}`,
		"No se pudo cargar metadatos.",
		options,
	);
	return payload?.details as MetadataDetails | undefined;
}

function isDirectUrlFallback(
	value: unknown,
): value is MetadataDirectUrlFallback {
	return (
		typeof value === "object" &&
		value !== null &&
		"url" in value &&
		typeof value.url === "string" &&
		"label" in value &&
		typeof value.label === "string" &&
		"reason" in value &&
		typeof value.reason === "string"
	);
}
