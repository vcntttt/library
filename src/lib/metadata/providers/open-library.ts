import type { MetadataDetails } from "../types";
import { pickIsbn } from "./book-utils";
import { fetchJson, parseYear } from "./shared";

export async function searchOpenLibrary(query: string) {
	const url = new URL("https://openlibrary.org/search.json");
	url.searchParams.set("q", query);
	url.searchParams.set("limit", "6");

	const data = await fetchJson<OpenLibraryResponse>(url.toString());
	return (
		data.docs?.map((doc) => {
			const id = getOpenLibrarySearchResultId(doc);
			return {
				source: "open-library" as const,
				id,
				title: doc.title,
				creator: doc.author_name?.join(", "),
				year: doc.first_publish_year,
				coverUrl: doc.cover_i ? getOpenLibraryCoverUrl(doc.cover_i) : undefined,
				pages: doc.number_of_pages_median,
				isbn10: pickIsbn(doc.isbn, 10),
				isbn13: pickIsbn(doc.isbn, 13),
				publisher: doc.publisher?.[0],
				publishedDate: doc.first_publish_year
					? String(doc.first_publish_year)
					: undefined,
				language: doc.language?.[0],
			};
		}) ?? []
	);
}

export async function getOpenLibraryDetails(
	id: string,
): Promise<MetadataDetails> {
	const normalized = normalizeOpenLibraryId(id);

	if (normalized.startsWith("/books/")) {
		const data = await fetchJson<OpenLibraryEditionDetails>(
			`https://openlibrary.org${normalized}.json`,
		);
		const creator = await resolveOpenLibraryAuthors(data.authors);

		return {
			source: "open-library",
			id: normalized,
			title: data.title,
			subtitle: data.subtitle,
			creator,
			year: parseYear(data.publish_date),
			coverUrl: getOpenLibraryCoverUrl(data.covers?.[0]),
			pages: data.number_of_pages,
			publisher: data.publishers?.[0],
			publishedDate: data.publish_date,
			language: await resolveOpenLibraryLanguage(data.languages?.[0]?.key),
			isbn10: data.isbn_10?.[0],
			isbn13: data.isbn_13?.[0],
			categories: normalizeBookSubjects(data.subjects),
			canonicalUrl: `https://openlibrary.org${normalized}`,
		};
	}

	const data = await fetchJson<OpenLibraryWorkDetails>(
		`https://openlibrary.org${normalized}.json`,
	);
	const [creator, bestEdition] = await Promise.all([
		resolveOpenLibraryAuthors(data.authors),
		getBestOpenLibraryEdition(normalized),
	]);

	return {
		source: "open-library",
		id: normalized,
		title: data.title,
		subtitle: data.subtitle,
		creator,
		year:
			parseYear(data.first_publish_date) ??
			parseYear(bestEdition?.publish_date),
		coverUrl:
			getOpenLibraryCoverUrl(data.covers?.[0]) ??
			getOpenLibraryCoverUrl(bestEdition?.covers?.[0]),
		pages: bestEdition?.number_of_pages,
		publisher: bestEdition?.publishers?.[0],
		publishedDate: data.first_publish_date ?? bestEdition?.publish_date,
		language: await resolveOpenLibraryLanguage(
			bestEdition?.languages?.[0]?.key,
		),
		isbn10: bestEdition?.isbn_10?.[0],
		isbn13: bestEdition?.isbn_13?.[0],
		categories: normalizeBookSubjects(data.subjects),
		canonicalUrl: `https://openlibrary.org${normalized}`,
	};
}

export function extractOpenLibraryBookId(value: string) {
	try {
		const url = new URL(value);
		if (url.hostname.replace(/^www\./, "") !== "openlibrary.org") {
			return undefined;
		}
		const segments = url.pathname.split("/").filter(Boolean);
		if (segments.length < 2) return undefined;
		const [kind, id] = segments;
		if (
			(kind === "books" && /^OL\d+M$/i.test(id)) ||
			(kind === "works" && /^OL\d+W$/i.test(id))
		) {
			return `/${kind}/${id}`;
		}
		return undefined;
	} catch {
		return undefined;
	}
}

function normalizeBookSubjects(subjects?: string[]) {
	return subjects
		?.map((subject) => subject.trim())
		.filter(Boolean)
		.slice(0, 8);
}

function getOpenLibrarySearchResultId(
	doc: NonNullable<OpenLibraryResponse["docs"]>[number],
) {
	const editionId = doc.cover_edition_key ?? doc.edition_key?.[0];
	if (editionId) return `/books/${editionId}`;
	return normalizeOpenLibraryId(doc.key);
}

function normalizeOpenLibraryId(id: string) {
	const normalized = id.startsWith("/") ? id : `/${id}`;
	if (normalized.startsWith("/books/") || normalized.startsWith("/works/")) {
		return normalized;
	}

	const olid = normalized.replace(/^\//, "");
	if (/^OL\d+M$/i.test(olid)) return `/books/${olid}`;
	if (/^OL\d+W$/i.test(olid)) return `/works/${olid}`;
	return normalized;
}

async function resolveOpenLibraryLanguage(key?: string) {
	if (!key) return undefined;
	try {
		const normalized = key.startsWith("/") ? key : `/languages/${key}`;
		const language = await fetchJson<OpenLibraryLanguageDetails>(
			`https://openlibrary.org${normalized}.json`,
		);
		return language.name;
	} catch {
		return key.split("/").pop();
	}
}

function getOpenLibraryCoverUrl(coverId?: number) {
	return coverId
		? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`
		: undefined;
}

async function getBestOpenLibraryEdition(workId: string) {
	try {
		const url = new URL(`https://openlibrary.org${workId}/editions.json`);
		url.searchParams.set("limit", "10");
		const data = await fetchJson<OpenLibraryEditionsResponse>(url.toString());
		const editions = data.entries ?? [];
		return (
			editions.find(
				(edition) =>
					edition.number_of_pages !== undefined &&
					(edition.publish_date || edition.covers?.length),
			) ??
			editions.find((edition) => edition.number_of_pages !== undefined) ??
			editions.find((edition) => edition.publish_date || edition.covers?.length)
		);
	} catch {
		return undefined;
	}
}

async function resolveOpenLibraryAuthors(
	authors?: Array<{ key?: string } | { author?: { key?: string } }>,
) {
	const keys = authors
		?.map((entry) => {
			if ("author" in entry) return entry.author?.key;
			return (entry as { key?: string }).key;
		})
		.filter((key): key is string => Boolean(key))
		.slice(0, 3);

	if (!keys?.length) return undefined;

	try {
		const names = await Promise.all(
			keys.map(async (key) => {
				const normalized = key.startsWith("/") ? key : `/authors/${key}`;
				const author = await fetchJson<OpenLibraryAuthorDetails>(
					`https://openlibrary.org${normalized}.json`,
				);
				return author.name;
			}),
		);
		const resolved = names.filter((name): name is string => Boolean(name));
		return resolved.length ? resolved.join(", ") : undefined;
	} catch {
		return undefined;
	}
}

interface OpenLibraryResponse {
	docs?: Array<{
		key: string;
		title: string;
		author_name?: string[];
		first_publish_year?: number;
		number_of_pages_median?: number;
		cover_i?: number;
		edition_key?: string[];
		cover_edition_key?: string;
		isbn?: string[];
		publisher?: string[];
		language?: string[];
	}>;
}

interface OpenLibraryEditionDetails {
	title?: string;
	subtitle?: string;
	number_of_pages?: number;
	publish_date?: string;
	covers?: number[];
	publishers?: string[];
	languages?: Array<{ key?: string }>;
	isbn_10?: string[];
	isbn_13?: string[];
	subjects?: string[];
	authors?: Array<{ key?: string }>;
}

interface OpenLibraryWorkDetails {
	title?: string;
	subtitle?: string;
	first_publish_date?: string;
	covers?: number[];
	subjects?: string[];
	authors?: Array<{ author?: { key?: string } }>;
}

interface OpenLibraryEditionsResponse {
	entries?: OpenLibraryEditionDetails[];
}

interface OpenLibraryAuthorDetails {
	name?: string;
}

interface OpenLibraryLanguageDetails {
	name?: string;
}
