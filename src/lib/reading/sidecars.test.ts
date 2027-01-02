import { describe, expect, it } from "vitest";
import { parseReadingSidecars } from "./sidecars";

describe("parseReadingSidecars", () => {
	it("normaliza el progreso de varios dispositivos sin perder revisiones", () => {
		const result = parseReadingSidecars({
			sourceKey: "books/el-mom-test.epub",
			title: "El Mom Test",
			format: "epub",
			progress: {
				entries: {
					kindle: {
						device_id: "kindle-id",
						label: "Kindle",
						file: "/mnt/us/books/El Mom Test.epub",
						page: 109,
						percent: 0.56,
						total_pages: 192,
						timestamp: 1784440638,
						revision: 14,
					},
					linux: {
						device_id: "linux-id",
						label: "Linux",
						file: "/home/vrivera/Books/El Mom Test.epub",
						page: 92,
						percent: 0.53,
						total_pages: 171,
						timestamp: 1784435221,
						revision: 2,
					},
				},
			},
			annotations: { annotations: {} },
		});

		expect(result.document).toMatchObject({
			sourceKey: "books/el-mom-test.epub",
			title: "El Mom Test",
			format: "epub",
		});
		expect(result.progress).toEqual([
			expect.objectContaining({ deviceId: "kindle-id", page: 109 }),
			expect.objectContaining({ deviceId: "linux-id", page: 92 }),
		]);
	});

	it("conserva la ubicación y la nota opcional de una anotación", () => {
		const result = parseReadingSidecars({
			sourceKey: "books/el-mom-test.epub",
			title: "El Mom Test",
			format: "epub",
			progress: { entries: {} },
			annotations: {
				annotations: {
					"locator||locator-end": {
						text: "Una idea importante.",
						note: "Conectarlo con Library.",
						chapter: "Capítulo 1",
						color: "gray",
						page: "locator",
						pageno: 12,
						pos0: "locator",
						pos1: "locator-end",
						datetime: "2026-07-16 15:30:16",
						device_id: "linux-id",
						device_label: "Linux",
					},
				},
			},
		});

		expect(result.annotations).toEqual([
			{
				sourceKey: "locator||locator-end",
				text: "Una idea importante.",
				note: "Conectarlo con Library.",
				chapter: "Capítulo 1",
				color: "gray",
				page: "locator",
				pageNumber: 12,
				positionStart: "locator",
				positionEnd: "locator-end",
				capturedAt: "2026-07-16 15:30:16",
				deviceId: "linux-id",
				deviceLabel: "Linux",
			},
		]);
	});

	it("separa con espacios las continuaciones de línea de KOReader", () => {
		const result = parseReadingSidecars({
			sourceKey: "books/show-your-work.epub",
			title: "Show your work!",
			format: "epub",
			metadata: String.raw`return {
	annotations = {
		[1] = {
			["text"] = "puedas\
expresarte y siendo\
		una inversión de tiempo",
			["pos0"] = "start",
			["pos1"] = "end",
		},
	},
}`,
		});

		expect(result.annotations).toEqual([
			expect.objectContaining({
				text: "puedas expresarte y siendo una inversión de tiempo",
			}),
		]);
	});

	it("descarta anotaciones sin texto y acepta sidecars ausentes", () => {
		const result = parseReadingSidecars({
			sourceKey: "books/empty.epub",
			title: "Empty",
			format: "epub",
			progress: undefined,
			annotations: {
				annotations: {
					bookmark: { text: "   " },
					valid: { text: "  Texto válido  " },
				},
			},
		});

		expect(result.progress).toEqual([]);
		expect(result.annotations).toEqual([
			expect.objectContaining({ sourceKey: "valid", text: "Texto válido" }),
		]);
	});

	it("conserva el estado explícito de finalización de KOReader", () => {
		const result = parseReadingSidecars({
			sourceKey: "books/finished.epub",
			title: "Finished",
			format: "epub",
			metadata: `return {
				percent_finished = 1,
				summary = { status = "complete" },
			}`,
		});

		expect(result.progress[0]).toMatchObject({
			percent: 1,
			completionStatus: "complete",
		});
	});

	it("expresa el timestamp de KOReader en segundos, como los demás dispositivos", () => {
		const result = parseReadingSidecars({
			sourceKey: "books/koreader.epub",
			title: "KOReader",
			format: "epub",
			metadata: "return { percent_finished = 0.5 }",
			metadataSourceTimestamp: 1784440638123,
		});

		expect(result.progress[0]).toMatchObject({
			deviceId: "koreader",
			sourceTimestamp: 1784440638,
		});
	});

	it("conserva el número de página de una anotación de PDF de KOReader", () => {
		const result = parseReadingSidecars({
			sourceKey: "books/paper.pdf",
			title: "Paper",
			format: "pdf",
			metadata: `return {
	annotations = {
		[1] = {
			["text"] = "Idea",
			["page"] = 12,
			["pos0"] = "a",
			["pos1"] = "b",
		},
	},
}`,
		});

		expect(result.annotations).toEqual([
			expect.objectContaining({ text: "Idea", page: "12" }),
		]);
	});

	it("usa las anotaciones del sidecar más reciente sin duplicar cuando conviven lua y syncery", () => {
		const metadata = `return {
	annotations = {
		[1] = { ["text"] = "Antigua", ["pos0"] = "a", ["pos1"] = "b" },
	},
}`;
		const annotations = {
			annotations: {
				"a||b": { text: "Antigua", pos0: "a", pos1: "b" },
				"c||d": { text: "Nueva en Syncery", pos0: "c", pos1: "d" },
			},
		};

		const synceryNewer = parseReadingSidecars({
			sourceKey: "books/mom.epub",
			title: "El Mom Test",
			format: "epub",
			metadata,
			metadataSourceTimestamp: 1000,
			annotations,
			annotationsSourceTimestamp: 2000,
		});
		expect(synceryNewer.annotations).toHaveLength(2);
		expect(synceryNewer.annotations.map((item) => item.text)).toEqual([
			"Antigua",
			"Nueva en Syncery",
		]);

		const metadataNewer = parseReadingSidecars({
			sourceKey: "books/mom.epub",
			title: "El Mom Test",
			format: "epub",
			metadata,
			metadataSourceTimestamp: 3000,
			annotations,
			annotationsSourceTimestamp: 2000,
		});
		expect(metadataNewer.annotations).toHaveLength(1);
		expect(metadataNewer.annotations[0]?.text).toBe("Antigua");
	});
});
