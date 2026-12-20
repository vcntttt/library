import { describe, expect, it } from "vitest";
import { normalizeReadingUrl } from "./url";

describe("normalizeReadingUrl", () => {
	it("devuelve undefined cuando no hay enlace útil", () => {
		expect(normalizeReadingUrl(undefined)).toBeUndefined();
		expect(normalizeReadingUrl("")).toBeUndefined();
		expect(normalizeReadingUrl("   ")).toBeUndefined();
	});

	it("conserva http y https sin importar mayúsculas del esquema", () => {
		expect(normalizeReadingUrl(" https://example.com/a ")).toBe(
			"https://example.com/a",
		);
		expect(normalizeReadingUrl("HTTP://example.com")).toBe(
			"HTTP://example.com",
		);
	});

	it("antepone https:// a un dominio sin esquema", () => {
		expect(normalizeReadingUrl("  mangadex.org/title/1 ")).toBe(
			"https://mangadex.org/title/1",
		);
	});
});
