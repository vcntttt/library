import type { MetadataDetails } from "../types";
import { fetchJson, parseChapterNumber } from "./shared";

export async function getCubariReadingUrlDetails(
	readingUrl: string,
): Promise<MetadataDetails | undefined> {
	const manifestUrl = getCubariManifestUrl(readingUrl);
	if (!manifestUrl) return undefined;

	try {
		const manifest = await fetchJson<CubariManifest>(manifestUrl);
		const latestChapter = getLatestCubariChapter(manifest);
		if (latestChapter === undefined) return undefined;

		return {
			source: "anilist",
			id: manifestUrl,
			title: manifest.title,
			creator: manifest.author ?? manifest.artist,
			coverUrl: manifest.cover,
			canonicalUrl: readingUrl,
			latestChapter,
			latestChapterSource: "scraping",
			latestChapterCheckedAt: Date.now(),
		};
	} catch (error) {
		void error;
		return undefined;
	}
}

function getCubariManifestUrl(value: string) {
	try {
		const url = new URL(value);
		if (url.hostname.replace(/^www\./, "") !== "cubari.moe") {
			return undefined;
		}

		const segments = url.pathname.split("/").filter(Boolean);
		const gistIndex = segments.indexOf("gist");
		const encodedPath = gistIndex >= 0 ? segments[gistIndex + 1] : undefined;
		if (!encodedPath) return undefined;

		const decodedPath = decodeBase64Url(encodedPath);
		if (!decodedPath?.startsWith("raw/")) return undefined;

		const [, owner, repo, branch, ...pathParts] = decodedPath.split("/");
		if (!owner || !repo || !branch || !pathParts.length) return undefined;

		const path = pathParts
			.map((part) => encodeURIComponent(part).replace(/%25/g, "%"))
			.join("/");
		return `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${path}`;
	} catch {
		return undefined;
	}
}

function decodeBase64Url(value: string) {
	const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
	const alphabet =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	const bytes: number[] = [];
	let buffer = 0;
	let bits = 0;

	for (const char of normalized.replace(/=+$/, "")) {
		const index = alphabet.indexOf(char);
		if (index < 0) return undefined;
		buffer = (buffer << 6) | index;
		bits += 6;
		if (bits >= 8) {
			bits -= 8;
			bytes.push((buffer >> bits) & 0xff);
		}
	}

	return String.fromCharCode(...bytes);
}

function getLatestCubariChapter(manifest: CubariManifest) {
	const chapterNumbers = Object.keys(manifest.chapters ?? {})
		.map((chapter) => parseChapterNumber(chapter))
		.filter((value): value is number => value !== undefined);
	if (!chapterNumbers.length) return undefined;
	return Math.max(...chapterNumbers);
}

interface CubariManifest {
	title?: string;
	author?: string;
	artist?: string;
	cover?: string;
	chapters?: Record<string, unknown>;
}
