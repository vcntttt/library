import { isSameWork } from "@/lib/reading/matching";
import type { ObraType } from "@/lib/types";
import { searchAppleBooks } from "./apple-books";
import { searchGoogleBooks } from "./google-books";
import { providerByType, searchMetadata } from "./search";
import { fetchJson } from "./shared";

const MAX_COVERS = 24;

interface CoverQuery {
	type: ObraType;
	title: string;
	author?: string;
	tmdbId?: string;
}

// Portadas de una sola obra: ediciones de un libro, afiches de una película o serie.
export async function searchCovers(query: CoverQuery): Promise<string[]> {
	const covers = await findCovers(query);
	return [...new Set(covers)].slice(0, MAX_COVERS);
}

async function findCovers({ type, title, author, tmdbId }: CoverQuery) {
	if (tmdbId && (type === "movie" || type === "series")) {
		return tmdbPosters(type, tmdbId);
	}
	// El subtítulo hace que el buscador traiga cualquier cosa que comparta una palabra.
	const shortTitle = title.split(/[:_(/]/)[0].trim() || title;
	const work = { title, author };
	const sameWork = <Result extends { title: string; creator?: string }>(
		results: Result[],
	) => results.filter((result) => isSameWork(work, result));

	if (type !== "book") {
		const { results } = await searchMetadata(
			providerByType[type],
			shortTitle,
			type,
		);
		return sameWork(results).flatMap(({ coverUrl }) => coverUrl ?? []);
	}

	const text = [shortTitle, author].filter(Boolean).join(" ");
	const sources = await Promise.allSettled([
		searchGoogleBooks(text).then(({ results }) => results),
		searchAppleBooks(text),
		openLibraryEditions(shortTitle, sameWork),
	]);
	const found = sources.flatMap((source) =>
		source.status === "fulfilled" ? [source.value] : [],
	);
	if (found.length === 0) throw new Error("No se pudieron buscar portadas.");
	const [google = [], apple = [], openLibrary = []] = sources.map((source) =>
		source.status === "fulfilled" ? source.value : [],
	);
	return [...sameWork([...apple, ...google]), ...openLibrary].flatMap(
		({ coverUrl }) => coverUrl ?? [],
	);
}

// Open Library junta las ediciones de una obra, cada una con su tapa.
async function openLibraryEditions(
	title: string,
	sameWork: <Result extends { title: string; creator?: string }>(
		results: Result[],
	) => Result[],
) {
	const url = new URL("https://openlibrary.org/search.json");
	url.searchParams.set("title", title);
	url.searchParams.set("fields", "key,title,author_name");
	url.searchParams.set("limit", "5");
	const { docs = [] } = await fetchJson<{
		docs?: { key: string; title: string; author_name?: string[] }[];
	}>(url.toString());
	const works = sameWork(
		docs.map((doc) => ({ ...doc, creator: doc.author_name?.join(", ") })),
	).slice(0, 2);
	const editions = await Promise.all(
		works.map(async ({ key, creator }) => {
			const { entries = [] } = await fetchJson<{
				entries?: { title: string; covers?: number[] }[];
			}>(`https://openlibrary.org${key}/editions.json?limit=50`);
			return sameWork(entries.map((entry) => ({ ...entry, creator }))).flatMap(
				({ title, covers }) =>
					// Los ids negativos son tapas borradas.
					(covers ?? [])
						.filter((id) => id > 0)
						.slice(0, 1)
						.map((id) => ({
							title,
							coverUrl: `https://covers.openlibrary.org/b/id/${id}-L.jpg`,
						})),
			);
		}),
	);
	return editions.flat();
}

async function tmdbPosters(type: "movie" | "series", tmdbId: string) {
	const apiKey = process.env.TMDB_API_KEY;
	if (!apiKey) throw new Error("Falta configurar TMDB_API_KEY.");
	const url = new URL(
		`https://api.themoviedb.org/3/${type === "movie" ? "movie" : "tv"}/${encodeURIComponent(tmdbId)}/images`,
	);
	url.searchParams.set("api_key", apiKey);
	// Afiches en español, en inglés y sin texto.
	url.searchParams.set("include_image_language", "es,en,null");
	const { posters = [] } = await fetchJson<{
		posters?: { file_path: string }[];
	}>(url.toString());
	return posters.map(
		(poster) => `https://image.tmdb.org/t/p/original${poster.file_path}`,
	);
}
