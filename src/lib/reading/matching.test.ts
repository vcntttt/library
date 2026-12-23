import { describe, expect, it } from "vitest";
import { findObraMatch } from "./matching";

const obra = (id: string, title: string, creator?: string) => ({
	_id: id,
	type: "book",
	title,
	creator,
});
const document = (name: string) => ({
	title: name,
	sourcePath: `${name}.epub`,
});
const obras = [
	obra("tiempos", "El amor en los tiempos del cólera (Edición ilustrada)"),
	obra("siddhartha", "Siddhartha", "Herman Hesse"),
	obra("mom", "El Mom Test: Cómo mantener conversaciones", "Rob Fitzpatrick"),
	obra("almanack", "The Almanack of Naval Ravikant"),
];

describe("findObraMatch", () => {
	it.each([
		[
			"amor en los tiempos del cólera (edición ilustradation), El - Gabriel García Márquez",
			"tiempos",
		],
		["Siddhartha_ (Spanish Edition) - Hermann Hesse", "siddhartha"],
		["El Mom Test", "mom"],
		["El Almanaque de Naval Ravikant", "almanack"],
	])("reconoce %s", (name, expected) => {
		expect(findObraMatch(document(name), obras)?._id).toBe(expected);
	});

	it("no adivina otro libro, otro autor ni entre dos candidatas", () => {
		expect(
			findObraMatch(document("El Almanaque de Elon Musk"), obras),
		).toBeUndefined();
		expect(
			findObraMatch(document("Principito"), [obra("1", "Principles")]),
		).toBeUndefined();
		expect(
			findObraMatch(document("Siddhartha - Otra Persona"), obras),
		).toBeUndefined();
		expect(
			findObraMatch(document("Dune"), [
				obra("1", "Dune"),
				obra("2", "Dune: Mesías"),
			]),
		).toBeUndefined();
	});
});
