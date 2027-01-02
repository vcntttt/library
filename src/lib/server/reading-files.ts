import { createHash } from "node:crypto";
import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { basename, dirname, extname, relative, resolve, sep } from "node:path";
import { mapWithConcurrency } from "@/lib/async";
import {
	parseReadingSidecars,
	type ReadingAnnotationSnapshot,
	type ReadingFormat,
	type ReadingProgressSnapshot,
} from "@/lib/reading/sidecars";

const readableExtensions = new Set([".epub", ".pdf", ".azw3", ".mobi"]);
const DEFAULT_MAX_FILES = 500;
const DEFAULT_STABILITY_WINDOW_MS = 200;

export interface ReadingFilePayload {
	sourceKey: string;
	sourcePath: string;
	title: string;
	author?: string;
	format: ReadingFormat;
	documentKey: string;
	fileHash: string;
	fileModifiedAt: number;
	sidecarModifiedAt?: number;
	annotationsComplete: boolean;
	progress: ReadingProgressSnapshot[];
	annotations: ReadingAnnotationSnapshot[];
}

export interface ReadingKnownSource {
	sourceKey: string;
	fileModifiedAt?: number;
	sidecarModifiedAt?: number;
	fileHash?: string;
	status?: "active" | "missing" | "error";
}

export interface ReadingScanError {
	path: string;
	message: string;
}

export interface ReadingScanResult {
	files: ReadingFilePayload[];
	skipped: string[];
	errors: ReadingScanError[];
	observedSourceKeys: string[];
	truncated: boolean;
}

export async function scanReadingBooks(
	rootPath: string,
	options: {
		knownSources?: ReadingKnownSource[];
		stabilityWindowMs?: number;
	} = {},
) {
	const result = await scanReadingBooksDetailed(rootPath, options);
	return result.files;
}

export async function scanReadingBooksDetailed(
	rootPath: string,
	options: {
		knownSources?: ReadingKnownSource[];
		stabilityWindowMs?: number;
	} = {},
): Promise<ReadingScanResult> {
	const root = resolve(rootPath);
	const bookPaths = await findBookPaths(root);
	const maxFiles = parseLimit(process.env.READING_SYNC_MAX_FILES);
	const limitedPaths = bookPaths.slice(0, maxFiles);
	const knownSources = new Map(
		(options.knownSources ?? []).map((source) => [source.sourceKey, source]),
	);
	const result: ReadingScanResult = {
		files: [],
		skipped: [],
		errors: [],
		observedSourceKeys: [],
		truncated: bookPaths.length > limitedPaths.length,
	};

	await Promise.all(
		limitedPaths.map(async (bookPath) => {
			const sourceKey = relative(root, bookPath).split("\\").join("/");
			result.observedSourceKeys.push(sourceKey);
			try {
				const quickStats = await inspectBook(bookPath);
				const sidecarPaths = getSidecarPaths(bookPath);
				const [metadataStats, progressStats, annotationsStats] =
					await Promise.all([
						inspectOptionalFile(sidecarPaths.metadata),
						inspectOptionalFile(sidecarPaths.progress),
						inspectOptionalFile(sidecarPaths.annotations),
					]);
				const sidecarModifiedAt = latestModifiedAt(
					metadataStats?.mtimeMs,
					progressStats?.mtimeMs,
					annotationsStats?.mtimeMs,
				);
				const known = knownSources.get(sourceKey);
				if (
					known &&
					known.status !== "error" &&
					known.fileModifiedAt === quickStats.mtimeMs &&
					known.sidecarModifiedAt === sidecarModifiedAt
				) {
					result.skipped.push(sourceKey);
					return;
				}

				result.files.push(
					await readBookPayload(root, bookPath, {
						stabilityWindowMs: options.stabilityWindowMs,
					}),
				);
			} catch (error) {
				result.errors.push({
					path: sourceKey,
					message:
						error instanceof Error
							? error.message
							: "No se pudo leer el archivo de lectura.",
				});
			}
		}),
	);

	result.files.sort((left, right) =>
		left.sourceKey.localeCompare(right.sourceKey),
	);
	result.skipped.sort((left, right) => left.localeCompare(right));
	result.observedSourceKeys.sort((left, right) => left.localeCompare(right));
	result.errors.sort((left, right) => left.path.localeCompare(right.path));
	return result;
}

async function findBookPaths(root: string): Promise<string[]> {
	const entries = await readdir(root, { withFileTypes: true });
	const paths: string[] = [];

	await mapWithConcurrency(entries, 4, async (entry) => {
		if (entry.name === ".stfolder" || entry.name.startsWith(".")) return;
		const entryPath = resolve(root, entry.name);
		if (entry.isDirectory()) {
			paths.push(...(await findBookPaths(entryPath)));
			return;
		}

		if (readableExtensions.has(extname(entry.name).toLowerCase())) {
			paths.push(entryPath);
		}
	});

	return paths.sort((left, right) => left.localeCompare(right));
}

async function readBookPayload(
	root: string,
	bookPath: string,
	options: { stabilityWindowMs?: number },
): Promise<ReadingFilePayload> {
	await assertInsideRoot(root, bookPath);
	const fileStats = await readStableFile(bookPath, options.stabilityWindowMs);
	const sourcePath = relative(root, bookPath).split("\\").join("/");
	const sourceKey = sourcePath;
	const sidecarPaths = getSidecarPaths(bookPath);
	const [file, metadata, synceryProgress, synceryAnnotations] =
		await Promise.all([
			readFile(bookPath),
			readSidecarText(root, sidecarPaths.metadata, options.stabilityWindowMs),
			readSidecarJson(root, sidecarPaths.progress, options.stabilityWindowMs),
			readSidecarJson(
				root,
				sidecarPaths.annotations,
				options.stabilityWindowMs,
			),
		]);
	const parsed = parseReadingSidecars({
		sourceKey,
		title: basename(bookPath, extname(bookPath)),
		format: formatFromExtension(extname(bookPath)),
		progress: synceryProgress?.value,
		annotations: synceryAnnotations?.value,
		annotationsSourceTimestamp: synceryAnnotations?.modifiedAt,
		metadata: metadata?.value,
		metadataSourceTimestamp: metadata?.modifiedAt,
	});
	const sidecarModifiedAt = latestModifiedAt(
		metadata?.modifiedAt,
		synceryProgress?.modifiedAt,
		synceryAnnotations?.modifiedAt,
	);

	return {
		...parsed.document,
		sourcePath,
		documentKey: createHash("sha256").update(file).digest("hex"),
		fileHash: createHash("sha256").update(file).digest("hex"),
		fileModifiedAt: fileStats.mtimeMs,
		sidecarModifiedAt,
		annotationsComplete:
			metadata !== undefined || synceryAnnotations !== undefined,
		progress: parsed.progress,
		annotations: parsed.annotations,
	};
}

function getSidecarPaths(bookPath: string) {
	const extension = extname(bookPath).toLowerCase();
	const bookName = basename(bookPath);
	const sidecarDirectory = resolve(
		dirname(bookPath),
		`${basename(bookPath, extname(bookPath))}.sdr`,
	);
	return {
		metadata: `${sidecarDirectory}/metadata${extension}.lua`,
		progress: `${sidecarDirectory}/${bookName}.syncery-progress.json`,
		annotations: `${sidecarDirectory}/${bookName}.syncery-annotations.json`,
	};
}

// Evita que un enlace simbólico dentro de la biblioteca lea archivos fuera de ella.
export async function assertInsideRoot(root: string, path: string) {
	const [realRoot, realPath] = await Promise.all([
		realpath(root),
		realpath(path),
	]);
	if (realPath !== realRoot && !realPath.startsWith(`${realRoot}${sep}`)) {
		throw new Error("El archivo de lectura está fuera de la biblioteca.");
	}
}

async function readSidecarText(
	root: string,
	path: string,
	stabilityWindowMs?: number,
) {
	const fileStats = await inspectOptionalFile(path);
	if (!fileStats) return undefined;
	await assertInsideRoot(root, path);

	await ensureStable(path, fileStats, stabilityWindowMs);
	try {
		return {
			value: await readFile(path, "utf8"),
			modifiedAt: fileStats.mtimeMs,
		};
	} catch (error) {
		throw new Error(`No se pudo leer el sidecar ${path}.`, { cause: error });
	}
}

async function readSidecarJson(
	root: string,
	path: string,
	stabilityWindowMs?: number,
) {
	const raw = await readSidecarText(root, path, stabilityWindowMs);
	if (!raw) return undefined;
	try {
		return {
			value: JSON.parse(raw.value) as unknown,
			modifiedAt: raw.modifiedAt,
		};
	} catch (error) {
		throw new Error(`El sidecar JSON ${path} no es válido.`, { cause: error });
	}
}

function latestModifiedAt(...timestamps: Array<number | undefined>) {
	let latest: number | undefined;
	for (const timestamp of timestamps) {
		if (timestamp === undefined) continue;
		latest = latest === undefined ? timestamp : Math.max(latest, timestamp);
	}
	return latest;
}

async function readStableFile(path: string, stabilityWindowMs?: number) {
	const initial = await stat(path);
	await ensureStable(path, initial, stabilityWindowMs);
	return initial;
}

async function ensureStable(
	path: string,
	initial: { size: number; mtimeMs: number },
	stabilityWindowMs?: number,
) {
	const windowMs = normalizeStabilityWindow(stabilityWindowMs);
	if (windowMs === 0) return;
	await new Promise((resolvePromise) => setTimeout(resolvePromise, windowMs));
	const current = await stat(path);
	if (current.size !== initial.size || current.mtimeMs !== initial.mtimeMs) {
		throw new Error(
			"El archivo cambió mientras se sincronizaba; se volverá a intentar.",
		);
	}
}

async function inspectBook(path: string) {
	return stat(path);
}

async function inspectOptionalFile(path: string) {
	try {
		return await stat(path);
	} catch (error) {
		if (isNotFound(error)) return undefined;
		throw error;
	}
}

function formatFromExtension(extension: string): ReadingFormat {
	if (extension.toLowerCase() === ".epub") return "epub";
	if (extension.toLowerCase() === ".pdf") return "pdf";
	return "other";
}

function parseLimit(value: string | undefined) {
	const parsed = Number(value);
	if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_MAX_FILES;
	return Math.min(5000, Math.floor(parsed));
}

function normalizeStabilityWindow(value: number | undefined) {
	if (value !== undefined) return Math.max(0, Math.floor(value));
	const configured = Number(process.env.READING_SYNC_STABILITY_WINDOW_MS);
	if (Number.isFinite(configured) && configured >= 0) return configured;
	return DEFAULT_STABILITY_WINDOW_MS;
}

function isNotFound(error: unknown) {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		error.code === "ENOENT"
	);
}
