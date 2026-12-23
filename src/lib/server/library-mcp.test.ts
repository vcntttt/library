import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { ConvexHttpClient } from "convex/browser";
import { getFunctionName } from "convex/server";
import { afterEach, describe, expect, it } from "vitest";
import { createLibraryMcpServer } from "./library-mcp";

type ToolResult = { isError?: boolean; content: { text: string }[] };

describe("library MCP obras", () => {
	const baseObra = {
		id: "obra-1",
		title: "Dune",
		originalTitle: "Dune",
		type: "movie",
		status: "finished",
		creator: "Denis Villeneuve",
		originalCreator: "Denis Villeneuve",
		tags: [],
		quotes: [],
		createdAt: 1,
		updatedAt: 1,
	};
	let mutations: { name: string; args: Record<string, unknown> }[];
	let client: Client;

	// Convex simulado en el borde de red: responde la obra indicada y registra cada escritura con el nombre de su función.
	async function connect(obra: Record<string, unknown> | null) {
		mutations = [];
		const convex = {
			query: async () => obra,
			mutation: async (
				reference: Parameters<typeof getFunctionName>[0],
				args: Record<string, unknown>,
			) => {
				mutations.push({ name: getFunctionName(reference), args });
				return obra ?? baseObra;
			},
		} as unknown as ConvexHttpClient;
		const server = createLibraryMcpServer(convex, {
			booksPath: undefined,
		});
		const [clientTransport, serverTransport] =
			InMemoryTransport.createLinkedPair();
		client = new Client({ name: "test", version: "0.0.0" });
		await Promise.all([
			server.connect(serverTransport),
			client.connect(clientTransport),
		]);
	}

	afterEach(() => client.close());

	async function call(name: string, args: Record<string, unknown>) {
		return (await client.callTool({ name, arguments: args })) as ToolResult;
	}

	it("elimina solo la obra pedida y dice cuál era", async () => {
		await connect(baseObra);
		const response = await call("library_delete_obra", { id: "obra-1" });

		expect(mutations).toEqual([
			{ name: "obras:remove", args: { id: "obra-1" } },
		]);
		expect(JSON.parse(response.content[0].text).deleted).toMatchObject({
			title: "Dune",
			status: "finished",
		});
	});

	it("no intenta eliminar una obra que no existe", async () => {
		await connect(null);
		const response = await call("library_delete_obra", { id: "otra" });

		expect(response.isError).toBe(true);
		expect(mutations).toEqual([]);
	});

	it("guarda la fecha de una película en el inicio y el término", async () => {
		await connect(baseObra);
		await call("library_update_obra", {
			id: "obra-1",
			startedAt: "2026-12-16",
		});
		await call("library_update_obra", { id: "obra-1", finishedAt: null });

		// Medianoche en Chile (UTC-3 en verano).
		const watchedAt = Date.UTC(2026, 11, 16, 3);
		expect(mutations[0].args.patch).toMatchObject({
			startedAt: watchedAt,
			finishedAt: watchedAt,
		});
		expect(mutations[1].args.patch).toMatchObject({
			startedAt: null,
			finishedAt: null,
		});
	});

	it("rechaza una fecha que no existe", async () => {
		await connect(baseObra);
		const response = await call("library_update_obra", {
			id: "obra-1",
			finishedAt: "2026-02-30",
		});

		expect(response.isError).toBe(true);
		expect(mutations).toEqual([]);
	});

	it("edita los datos visibles sin pisar los del proveedor", async () => {
		await connect(baseObra);
		await call("library_update_obra", {
			id: "obra-1",
			title: "Duna",
			creator: null,
			year: 2021,
		});

		expect(mutations[0].args.patch).toEqual({
			customTitle: "Duna",
			customCreator: "",
			customYear: 2021,
		});
	});

	it("exige un título al crear sin proveedor", async () => {
		await connect(null);
		const response = await call("library_create_obra", { type: "book" });

		expect(response.isError).toBe(true);
		expect(mutations).toEqual([]);
	});
});
