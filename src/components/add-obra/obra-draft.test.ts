import { describe, expect, it } from "vitest";
import type { MetadataSearchResult } from "@/lib/metadata/types";
import { buildCreateInput, resolveDraft } from "./obra-draft";

const book: MetadataSearchResult = {
	source: "google-books",
	id: "b1",
	title: "Meditaciones",
	creator: "Marco Aurelio",
	year: 2006,
	pages: 304,
	durationMinutes: 330,
};

describe("borrador de una obra nueva", () => {
	it("conserva lo corregido a mano cuando llega el detalle y completa el resto", () => {
		const values = resolveDraft(
			{
				type: "book",
				selected: book,
				details: { ...book, title: "Meditations", pages: 256 },
			},
			{ format: "ebook", title: "Meditaciones (bolsillo)" },
		);
		expect(values).toMatchObject({
			title: "Meditaciones (bolsillo)",
			creator: "Marco Aurelio",
			total: "256",
		});
	});

	it("mide un audiolibro en minutos y no en páginas", () => {
		const source = { type: "book", selected: book, details: null } as const;
		expect(
			buildCreateInput(source, { format: "audiobook" }, "backlog", "").progress,
		).toEqual({ current: 0, total: 330 });
	});

	it("omite los campos vacíos de una obra escrita a mano", () => {
		expect(
			buildCreateInput(
				{ type: "movie", selected: null, details: null },
				{ format: "ebook", title: " Dune ", year: "" },
				"finished",
				"https://ejemplo.cl/dune",
			),
		).toEqual({
			type: "movie",
			status: "finished",
			title: "Dune",
			sourceUrl: "https://ejemplo.cl/dune",
		});
	});
});
