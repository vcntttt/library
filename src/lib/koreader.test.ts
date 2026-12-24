import { describe, expect, it } from "vitest";
import { getKoreaderUrl } from "./koreader";

const linux = "Mozilla/5.0 (X11; Linux x86_64) Chrome/140";

describe("getKoreaderUrl", () => {
	it("codifica la ruta del libro", () => {
		expect(getKoreaderUrl("a b/¿Hay & más?.epub", linux)).toBe(
			"koreader-library://open?file=a%20b%2F%C2%BFHay%20%26%20m%C3%A1s%3F.epub",
		);
	});

	it("no ofrece el enlace sin archivo ni fuera de un escritorio Linux", () => {
		expect(getKoreaderUrl(undefined, linux)).toBeUndefined();
		for (const userAgent of [
			"Mozilla/5.0 (Linux; Android 15) Chrome/140",
			"Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605",
		]) {
			expect(getKoreaderUrl("libro.epub", userAgent)).toBeUndefined();
		}
	});
});
