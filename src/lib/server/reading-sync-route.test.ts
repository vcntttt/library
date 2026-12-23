import type { ConvexHttpClient } from "convex/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	handleReadingSyncPost,
	type ReadingSyncRouteDeps,
} from "./reading-sync-route";

const syncSecret = "sync-secret-ok";
const env = {
	READING_INTEGRATION_OWNER_ID: "owner-1",
	READING_SYNC_SECRET: syncSecret,
	READING_BOOKS_PATH: "/books",
};

const partialSummary = {
	importedDocuments: 2,
	linkedDocuments: 0,
	changedDocuments: 1,
	importedAnnotations: 0,
	importedProgress: 0,
	skippedFiles: [],
	errors: [{ path: "/books/a.epub", message: "Formato no soportado" }],
};

function syncRequest(headers: Record<string, string> = {}) {
	return new Request("https://library.test/api/internal/reading/sync", {
		method: "POST",
		headers,
	});
}

function setup(overrides: Partial<ReadingSyncRouteDeps> = {}) {
	const client = {} as ConvexHttpClient;
	const deps = {
		env,
		createClient: vi.fn(() => client),
		runReadingSync: vi.fn(async () => partialSummary),
		...overrides,
	} satisfies ReadingSyncRouteDeps;
	return { client, deps };
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("handleReadingSyncPost", () => {
	it("sin READING_SYNC_SECRET responde el mismo 401 que un secreto incorrecto y lo registra", async () => {
		const consoleError = vi
			.spyOn(console, "error")
			.mockImplementation(() => undefined);
		const { deps } = setup({
			env: { ...env, READING_SYNC_SECRET: undefined },
		});

		const response = await handleReadingSyncPost(
			syncRequest({ "x-reading-sync-secret": syncSecret }),
			deps,
		);

		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ error: "No autorizado." });
		expect(consoleError).toHaveBeenCalled();
		expect(deps.runReadingSync).not.toHaveBeenCalled();
	});

	it.each(["READING_INTEGRATION_OWNER_ID", "READING_BOOKS_PATH"])(
		"autenticado y sin %s responde 503 genérico y no sincroniza",
		async (missing) => {
			const consoleError = vi
				.spyOn(console, "error")
				.mockImplementation(() => undefined);
			const { deps } = setup({ env: { ...env, [missing]: undefined } });

			const response = await handleReadingSyncPost(
				syncRequest({ "x-reading-sync-secret": syncSecret }),
				deps,
			);

			expect(response.status).toBe(503);
			expect(await response.json()).toEqual({
				error: "Servicio no disponible.",
			});
			expect(consoleError).toHaveBeenCalled();
			expect(deps.runReadingSync).not.toHaveBeenCalled();
		},
	);

	it.each([
		["sin credencial", {}],
		["con secreto incorrecto", { "x-reading-sync-secret": "sync-secret-bad" }],
		["con Bearer incorrecto", { authorization: "Bearer xxxxxx" }],
	])("%s responde 401 y no sincroniza", async (_label, headers) => {
		const { deps } = setup();

		const response = await handleReadingSyncPost(syncRequest(headers), deps);

		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ error: "No autorizado." });
		expect(deps.createClient).not.toHaveBeenCalled();
		expect(deps.runReadingSync).not.toHaveBeenCalled();
	});

	it.each([
		["x-reading-sync-secret", { "x-reading-sync-secret": syncSecret }],
		["Bearer", { authorization: `Bearer ${syncSecret}` }],
	])(
		"con %s correcto ejecuta la sincronización automática y devuelve el resumen parcial",
		async (_label, headers) => {
			const { client, deps } = setup();

			const response = await handleReadingSyncPost(syncRequest(headers), deps);

			expect(response.status).toBe(200);
			expect(await response.json()).toEqual(partialSummary);
			expect(deps.createClient).toHaveBeenCalledWith("owner-1");
			expect(deps.runReadingSync).toHaveBeenCalledWith(
				client,
				"/books",
				"automatic",
			);
		},
	);

	it("si la importación falla responde 500 con el mensaje del error", async () => {
		const consoleError = vi
			.spyOn(console, "error")
			.mockImplementation(() => undefined);
		const { deps } = setup({
			runReadingSync: vi.fn(async () => {
				throw new Error("Disco no disponible");
			}),
		});

		const response = await handleReadingSyncPost(
			syncRequest({ "x-reading-sync-secret": syncSecret }),
			deps,
		);

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: "Disco no disponible" });
		expect(consoleError).toHaveBeenCalled();
	});
});
