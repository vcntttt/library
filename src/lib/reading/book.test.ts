import { describe, expect, it } from "vitest";
import { describeBook } from "./book";

describe("describeBook", () => {
	it("limpia el nombre de archivo de un documento sin obra", () => {
		expect(describeBook("duelo (Spanish Edition), El - Gabriel Rolón")).toEqual(
			{ title: "El duelo", author: "Gabriel Rolón" },
		);
		expect(
			describeBook("Siddhartha_ (Spanish Edition) - Hermann Hesse").title,
		).toBe("Siddhartha");
		expect(describeBook("Show your work!").title).toBe("Show your work!");
	});

	it("omite el subtítulo", () => {
		expect(
			describeBook("El Mom Test: Cómo mantener conversaciones").title,
		).toBe("El Mom Test");
	});

	it("prefiere la obra enlazada y sus campos corregidos", () => {
		expect(
			describeBook("Show your work!", {
				title: "Show Your Work",
				customTitle: "Show Your Work!",
				creator: "Austin Kleon",
			}),
		).toEqual({ title: "Show Your Work!", author: "Austin Kleon" });
	});
});
