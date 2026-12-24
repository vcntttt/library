import { afterEach, describe, expect, it, vi } from "vitest";
import { searchCovers } from "./providers/covers";

const json = (body: unknown) => Response.json(body);

describe("searchCovers", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("solo trae portadas de la obra pedida", async () => {
		const apple = (trackName: string, artistName: string) => ({
			trackName,
			artistName,
			artworkUrl100: `https://img/${trackName.length}.jpg/100x100bb.jpg`,
		});
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string) =>
				url.includes("itunes")
					? json({
							results: [
								apple("We Are the Nerds", "Christine Lagorio-Chafkin"),
								apple("The Power Law", "Sebastian Mallaby"),
							],
						})
					: json({}),
			),
		);

		const covers = await searchCovers({
			type: "book",
			title: "We Are the Nerds: The Birth and Tumultuous Life of Reddit",
			author: "Christine Lagorio-Chafkin",
		});

		expect(covers).toEqual(["https://img/16.jpg/600x900bb.jpg"]);
	});
});
