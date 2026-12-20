import type {
	MetadataDetails,
	MetadataDirectUrlFallback,
	MetadataSearchResult,
	MetadataSource,
} from "../types";

export const CACHE_TTL_MS = 5 * 60 * 1000;

const METADATA_FETCH_TIMEOUT_MS = 10_000;

const providerRateLimits: Record<MetadataSource, number> = {
	"google-books": 250,
	"open-library": 250,
	"apple-books": 250,
	amazon: 1000,
	tmdb: 300,
	anilist: 300,
	manhwaweb: 500,
};

// Estado del proceso: caché y rate-limit se comparten entre proveedores; no duplicar en sus módulos.
export const providerCache = new Map<
	string,
	{ expiresAt: number; value: MetadataSearchOutcome }
>();

export const detailsCache = new Map<
	string,
	{ expiresAt: number; value: MetadataDetails }
>();

export const DETAILS_CACHE_VERSION = "v3";

const providerLastRequest = new Map<MetadataSource, number>();

export interface MetadataSearchOutcome {
	provider: MetadataSource;
	results: MetadataSearchResult[];
	directUrlFallback?: MetadataDirectUrlFallback;
}

export async function enforceRateLimit(provider: MetadataSource) {
	const minIntervalMs = providerRateLimits[provider];
	const lastRequest = providerLastRequest.get(provider) ?? 0;
	const elapsed = Date.now() - lastRequest;
	if (elapsed < minIntervalMs) {
		await new Promise((resolve) =>
			setTimeout(resolve, minIntervalMs - elapsed),
		);
	}
	providerLastRequest.set(provider, Date.now());
}

export function normalizeTitle(value?: string) {
	if (!value) return "";
	return value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "")
		.trim();
}

export function parseChapterNumber(value?: string | null) {
	if (!value) return undefined;
	const match = value.match(/(\d+(?:\.\d+)?)/);
	if (!match?.[1]) return undefined;
	const parsed = Number(match[1]);
	return Number.isFinite(parsed) ? parsed : undefined;
}

export async function fetchWithTimeout(url: string, init: RequestInit = {}) {
	try {
		return await fetch(url, {
			...init,
			signal: init.signal ?? AbortSignal.timeout(METADATA_FETCH_TIMEOUT_MS),
		});
	} catch (error) {
		if (error instanceof DOMException && error.name === "TimeoutError") {
			throw new Error(
				"El proveedor de metadatos tardó demasiado en responder.",
			);
		}
		throw error;
	}
}

export async function fetchJson<T>(url: string, init?: RequestInit) {
	const response = await fetchWithTimeout(url, init);
	if (!response.ok) {
		const details = await readMetadataErrorDetails(response);
		const message = getMetadataErrorMessage(response, url, details);
		const error = new Error(message) as Error & {
			status?: number;
			url?: string;
			metadata?: { reason?: string };
		};
		error.status = response.status;
		error.url = url;
		if (details?.reason) {
			error.metadata = { reason: details.reason };
		}
		throw error;
	}
	return (await response.json()) as T;
}

function getMetadataErrorMessage(
	response: Response,
	url: string,
	details?: Awaited<ReturnType<typeof readMetadataErrorDetails>>,
) {
	const fallback = "No se pudo consultar metadatos.";
	const detail = details?.message;

	if (response.status === 403 && url.includes("googleapis.com/books")) {
		if (
			details?.reason === "quotaExceeded" ||
			isGoogleBooksQuotaMessage(detail)
		) {
			return "Google Books agotó su cuota diaria. Configura GOOGLE_BOOKS_API_KEY o usa Open Library.";
		}

		return (
			detail ??
			"Google Books requiere una API key para esta IP. Configura GOOGLE_BOOKS_API_KEY."
		);
	}

	if (detail) {
		return detail;
	}

	return `${fallback} (HTTP ${response.status}).`;
}

async function readMetadataErrorDetails(response: Response) {
	try {
		const text = await response.text();
		if (!text) return undefined;

		const payload = JSON.parse(text) as {
			error?:
				| string
				| {
						message?: string;
						errors?: Array<{
							reason?: string;
						}>;
				  };
		};

		if (!payload?.error) return undefined;

		if (typeof payload.error === "string") {
			return { message: payload.error };
		}

		return {
			message: payload.error.message,
			reason: payload.error.errors?.[0]?.reason,
		};
	} catch {
		return undefined;
	}
}

export function isGoogleBooksQuotaError(error: unknown) {
	if (!(error instanceof Error)) return false;

	const metadataError = error as Error & {
		status?: number;
		url?: string;
		metadata?: { reason?: string };
	};
	const message = error.message;
	const reason = metadataError.metadata?.reason?.toLowerCase();

	return Boolean(
		metadataError.url?.includes("googleapis.com/books") &&
			(metadataError.status === 403 || metadataError.status === 429) &&
			(isGoogleBooksQuotaMessage(message) ||
				reason === "quotaexceeded" ||
				reason === "dailylimitexceeded" ||
				reason === "userratelimitexceeded"),
	);
}

function isGoogleBooksQuotaMessage(message?: string) {
	if (!message) return false;
	const normalized = message.toLowerCase();
	return Boolean(
		normalized.includes("quota") ||
			normalized.includes("rate limit") ||
			normalized.includes("daily limit") ||
			normalized.includes("queries per day"),
	);
}

export function normalizeUrlCandidate(value: string) {
	const trimmed = value.trim();
	if (!trimmed) return undefined;
	try {
		return new URL(trimmed).toString();
	} catch {
		try {
			return new URL(`https://${trimmed}`).toString();
		} catch {
			return undefined;
		}
	}
}

export function metadataDetailsToSearchResult(
	details: MetadataDetails,
): MetadataSearchResult {
	return {
		source: details.source,
		id: details.id,
		title: details.title ?? "Sin titulo",
		subtitle: details.subtitle,
		creator: details.creator,
		year: details.year,
		coverUrl: details.coverUrl,
		pages: details.pages,
		durationMinutes: details.durationMinutes,
		publisher: details.publisher,
		publishedDate: details.publishedDate,
		language: details.language,
		isbn10: details.isbn10,
		isbn13: details.isbn13,
		categories: details.categories,
		description: details.description,
		status: details.status,
		seasons: details.seasons,
		episodes: details.episodes,
		seasonDetails: details.seasonDetails,
		episodesAired: details.episodesAired,
		latestSeasonNumber: details.latestSeasonNumber,
		latestEpisodeNumber: details.latestEpisodeNumber,
		nextEpisodeDate: details.nextEpisodeDate,
		latestEpisodeCheckedAt: details.latestEpisodeCheckedAt,
		lastNotifiedEpisode: details.lastNotifiedEpisode,
		runtime: details.runtime,
		watchProviders: details.watchProviders,
		volumes: details.volumes,
		season: details.season,
		seasonYear: details.seasonYear,
		latestChapter: details.latestChapter,
		latestChapterSource: details.latestChapterSource,
		latestChapterCheckedAt: details.latestChapterCheckedAt,
		mangaPlusTitleId: details.mangaPlusTitleId,
		mangaDexId: details.mangaDexId,
		canonicalUrl: details.canonicalUrl,
	};
}

export function parseYear(value?: string) {
	if (!value) return undefined;
	const match = value.match(/\d{4}/);
	return match ? Number(match[0]) : undefined;
}

export function cleanText(value?: string) {
	if (!value) return undefined;
	const normalized = decodeHtmlEntities(value).replace(/\s+/g, " ").trim();
	return normalized || undefined;
}

export function decodeHtmlEntities(value: string) {
	return value
		.replace(/&nbsp;/g, " ")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&apos;/g, "'")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&ntilde;/g, "ñ")
		.replace(/&Ntilde;/g, "Ñ")
		.replace(/&aacute;/g, "á")
		.replace(/&eacute;/g, "é")
		.replace(/&iacute;/g, "í")
		.replace(/&oacute;/g, "ó")
		.replace(/&uacute;/g, "ú")
		.replace(/&Aacute;/g, "Á")
		.replace(/&Eacute;/g, "É")
		.replace(/&Iacute;/g, "Í")
		.replace(/&Oacute;/g, "Ó")
		.replace(/&Uacute;/g, "Ú")
		.replace(/&#(\d+);/g, (_, codepoint: string) =>
			codePointToString(Number(codepoint)),
		)
		.replace(/&#x([0-9a-f]+);/gi, (_, codepoint: string) =>
			codePointToString(Number.parseInt(codepoint, 16)),
		)
		.replace(/&amp;/g, "&");
}

function codePointToString(codePoint: number) {
	return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : "�";
}

export function stripHtml(value?: string) {
	if (!value) return undefined;
	return cleanText(value.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""));
}

export interface AnilistDetailsResponse {
	data: {
		Media: {
			id: number;
			idMal?: number;
			title: {
				romaji?: string;
				english?: string;
				native?: string;
			};
			coverImage?: {
				extraLarge?: string;
				large?: string;
			};
			startDate?: {
				year?: number;
			};
			studios?: {
				nodes?: Array<{
					name?: string;
				}>;
			};
			staff?: {
				edges?: Array<{
					role?: string;
					node?: {
						name?: {
							full?: string;
						};
					};
				}>;
			};
			season?: string;
			seasonYear?: number;
			status?: string;
			episodes?: number;
			chapters?: number;
			volumes?: number;
			nextAiringEpisode?: {
				episode?: number;
				airingAt?: number;
			} | null;
			externalLinks?: Array<{
				site?: string;
				url?: string;
			}>;
		};
	};
}
