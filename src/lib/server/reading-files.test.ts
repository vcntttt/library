import {
	mkdir,
	mkdtemp,
	rm,
	symlink,
	utimes,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readingDocumentInputValidator } from "@convex/lib/validators";
import { afterEach, describe, expect, it } from "vitest";
import { scanReadingBooks, scanReadingBooksDetailed } from "./reading-files";

const temporaryRoots: string[] = [];

afterEach(async () => {
	await Promise.all(
		temporaryRoots
			.splice(0)
			.map((root) => rm(root, { recursive: true, force: true })),
	);
});

describe("scanReadingBooks", () => {
	it("no lee libros que enlazan fuera de la biblioteca", async () => {
		const root = await mkdtemp(join(tmpdir(), "library-reading-root-"));
		const outside = await mkdtemp(join(tmpdir(), "library-reading-outside-"));
		temporaryRoots.push(root, outside);
		await writeFile(join(outside, "Secreto.epub"), "private");
		await symlink(join(outside, "Secreto.epub"), join(root, "Secreto.epub"));
		await writeFile(join(root, "Visible.epub"), "book");

		const result = await scanReadingBooksDetailed(root);

		expect(result.files.map((file) => file.sourcePath)).toEqual([
			"Visible.epub",
		]);
		expect(result.errors).toEqual([
			expect.objectContaining({ path: "Secreto.epub" }),
		]);
	});

	it("importa los sidecars de Syncery cuando no hay metadata.lua", async () => {
		const root = await mkdtemp(join(tmpdir(), "library-reading-"));
		temporaryRoots.push(root);
		const sidecarDirectory = join(root, "El Mom Test.sdr");
		await mkdir(sidecarDirectory);
		await writeFile(join(root, "El Mom Test.epub"), "book");
		await writeFile(
			join(sidecarDirectory, "El Mom Test.epub.syncery-progress.json"),
			JSON.stringify({
				entries: {
					kindle: {
						device_id: "kindle",
						label: "Kindle",
						percent: 0.656,
						timestamp: 1798867998,
						revision: 42,
					},
				},
			}),
		);
		await writeFile(
			join(sidecarDirectory, "El Mom Test.epub.syncery-annotations.json"),
			JSON.stringify({
				annotations: {
					"p1||p2": {
						text: "Una idea.",
						note: "Volver a ella.",
						pos0: "p1",
						pos1: "p2",
					},
				},
			}),
		);

		const [book] = await scanReadingBooks(root, { stabilityWindowMs: 0 });

		expect(book).toMatchObject({
			title: "El Mom Test",
			sourcePath: "El Mom Test.epub",
			annotationsComplete: true,
			progress: [
				expect.objectContaining({
					deviceId: "kindle",
					percent: 0.656,
					sourceTimestamp: 1798867998,
					revision: 42,
				}),
			],
			annotations: [
				expect.objectContaining({
					sourceKey: "p1||p2",
					text: "Una idea.",
					note: "Volver a ella.",
				}),
			],
		});
	});

	it("reprocesa el libro si solo cambió syncery-progress.json y conserva timestamps separados", async () => {
		const root = await mkdtemp(join(tmpdir(), "library-reading-syncery-"));
		temporaryRoots.push(root);
		const sidecarDirectory = join(root, "El Mom Test.sdr");
		await mkdir(sidecarDirectory);
		await writeFile(join(root, "El Mom Test.epub"), "book");
		const metadataPath = join(sidecarDirectory, "metadata.epub.lua");
		const progressPath = join(
			sidecarDirectory,
			"El Mom Test.epub.syncery-progress.json",
		);
		const annotationsPath = join(
			sidecarDirectory,
			"El Mom Test.epub.syncery-annotations.json",
		);
		await writeFile(
			metadataPath,
			`return {
	["percent_finished"] = 0.62,
	["annotations"] = {
		[1] = { ["text"] = "Desde lua.", ["pos0"] = "p1", ["pos1"] = "p2" },
	},
}
`,
		);
		await writeFile(
			annotationsPath,
			JSON.stringify({
				annotations: {
					"p1||p2": { text: "Desde syncery antiguo.", pos0: "p1", pos1: "p2" },
				},
			}),
		);
		const tAnnotations = new Date(1798867335000);
		const tMetadata = new Date(1798867783000);
		const tProgress = new Date(1798867998000);
		await utimes(annotationsPath, tAnnotations, tAnnotations);
		await utimes(metadataPath, tMetadata, tMetadata);

		const first = await scanReadingBooksDetailed(root, {
			stabilityWindowMs: 0,
		});
		expect(first.files[0]?.sidecarModifiedAt).toBe(1798867783000);

		await writeFile(
			progressPath,
			JSON.stringify({
				entries: {
					kindle: {
						device_id: "kindle",
						percent: 0.656,
						timestamp: 1798867998,
						revision: 42,
					},
				},
			}),
		);
		await utimes(progressPath, tProgress, tProgress);

		const second = await scanReadingBooksDetailed(root, {
			stabilityWindowMs: 0,
			knownSources: [
				{
					sourceKey: "El Mom Test.epub",
					fileModifiedAt: first.files[0]?.fileModifiedAt,
					sidecarModifiedAt: first.files[0]?.sidecarModifiedAt,
				},
			],
		});

		expect(second.skipped).toEqual([]);
		expect(second.files).toHaveLength(1);
		expect(second.files[0]).toMatchObject({
			sidecarModifiedAt: 1798867998000,
			progress: [
				expect.objectContaining({
					deviceId: "kindle",
					percent: 0.656,
					sourceTimestamp: 1798867998,
				}),
				expect.objectContaining({
					deviceId: "koreader",
					percent: 0.62,
					sourceTimestamp: 1798867783,
				}),
			],
			annotations: [expect.objectContaining({ text: "Desde lua." })],
		});
	});

	it("importa el sidecar nativo metadata.epub.lua de KOReader", async () => {
		const root = await mkdtemp(join(tmpdir(), "library-reading-koreader-"));
		temporaryRoots.push(root);
		const sidecarDirectory = join(root, "Persona normal.sdr");
		await mkdir(sidecarDirectory);
		await writeFile(join(root, "Persona normal.epub"), "book");
		await writeFile(
			join(sidecarDirectory, "metadata.epub.lua"),
			`return {
\t["doc_path"] = "/home/vrivera/Books/Persona normal.epub",
\t["percent_finished"] = 0.6164,
\t["last_xpointer"] = "/body/DocFragment[39]/body/p[21]/text().130",
\t["annotations"] = {
\t\t[1] = {
\t\t\t["text"] = "Una anotación nueva.",
\t\t\t["pos0"] = "/body/DocFragment[1]/body/p[1]/text().0",
\t\t\t["pos1"] = "/body/DocFragment[1]/body/p[1]/text().20",
\t\t},
\t},
}
`,
		);

		const [book] = await scanReadingBooks(root);

		expect(book).toMatchObject({
			progress: [
				expect.objectContaining({
					deviceId: "koreader",
					percent: 0.6164,
					locator: "/body/DocFragment[39]/body/p[21]/text().130",
				}),
			],
			annotations: [
				expect.objectContaining({
					text: "Una anotación nueva.",
					positionStart: "/body/DocFragment[1]/body/p[1]/text().0",
				}),
			],
		});
	});

	it("produce un documento terminado que acepta el validador de Convex", async () => {
		const root = await mkdtemp(join(tmpdir(), "library-reading-finished-"));
		temporaryRoots.push(root);
		await mkdir(join(root, "Terminado.sdr"));
		await writeFile(join(root, "Terminado.epub"), "book");
		await writeFile(
			join(root, "Terminado.sdr", "metadata.epub.lua"),
			`return {
\t["percent_finished"] = 1,
\t["summary"] = { ["status"] = "complete" },
\t["annotations"] = {},
}
`,
		);

		const [book] = await scanReadingBooks(root);

		const accepted = Object.keys(readingDocumentInputValidator.fields);
		expect(Object.keys(book).filter((key) => !accepted.includes(key))).toEqual(
			[],
		);
		expect(book.progress[0]).toMatchObject({ completionStatus: "complete" });
	});

	it("continúa con otros archivos cuando un sidecar está corrupto", async () => {
		const root = await mkdtemp(join(tmpdir(), "library-reading-partial-"));
		temporaryRoots.push(root);
		await mkdir(join(root, "Broken.sdr"));
		await mkdir(join(root, "Valid.sdr"));
		await writeFile(join(root, "Broken.epub"), "broken");
		await writeFile(join(root, "Valid.epub"), "valid");
		await writeFile(join(root, "Broken.sdr", "metadata.epub.lua"), "return {");
		await writeFile(
			join(root, "Valid.sdr", "metadata.epub.lua"),
			"return { percent_finished = 0.2 }",
		);

		const result = await scanReadingBooksDetailed(root, {
			stabilityWindowMs: 0,
		});

		expect(result.files).toHaveLength(1);
		expect(result.files[0]?.sourcePath).toBe("Valid.epub");
		expect(result.errors).toEqual([
			expect.objectContaining({ path: "Broken.epub" }),
		]);
	});

	it("omite una fuente sin cambios en una ejecución incremental", async () => {
		const root = await mkdtemp(join(tmpdir(), "library-reading-incremental-"));
		temporaryRoots.push(root);
		await writeFile(join(root, "Stable.epub"), "stable");

		const first = await scanReadingBooksDetailed(root, {
			stabilityWindowMs: 0,
		});
		const second = await scanReadingBooksDetailed(root, {
			stabilityWindowMs: 0,
			knownSources: [
				{
					sourceKey: "Stable.epub",
					fileModifiedAt: first.files[0]?.fileModifiedAt,
					sidecarModifiedAt: first.files[0]?.sidecarModifiedAt,
				},
			],
		});

		expect(second.files).toHaveLength(0);
		expect(second.skipped).toEqual(["Stable.epub"]);
	});
});
