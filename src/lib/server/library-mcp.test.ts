import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { ConvexHttpClient } from "convex/browser";
import { getFunctionName } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLibraryMcpServer } from "./library-mcp";

type ToolResult = { isError?: boolean; content: { text: string }[] };

describe("library MCP ideas", () => {
	let vault: string;
	let mutation: ReturnType<typeof vi.fn>;
	let client: Client;

	beforeEach(async () => {
		vault = await mkdtemp(join(tmpdir(), "library-mcp-"));
		mutation = vi.fn().mockResolvedValue("idea-id");
		const convex = { query: vi.fn(), mutation } as unknown as ConvexHttpClient;
		const server = createLibraryMcpServer(convex, {
			vaultPath: vault,
			booksPath: undefined,
		});
		const [clientTransport, serverTransport] =
			InMemoryTransport.createLinkedPair();
		client = new Client({ name: "test", version: "0.0.0" });
		await Promise.all([
			server.connect(serverTransport),
			client.connect(clientTransport),
		]);
	});

	afterEach(async () => {
		await client.close();
		await rm(vault, { recursive: true, force: true });
	});

	async function call(name: string, args: Record<string, unknown>) {
		const response = (await client.callTool({
			name,
			arguments: args,
		})) as ToolResult;
		const text = response.content[0].text;
		return {
			isError: Boolean(response.isError),
			text,
			json: response.isError ? undefined : JSON.parse(text),
		};
	}

	it("crea la nota y la indexa en Convex", async () => {
		const created = await call("library_create_idea", {
			title: "Ideas sobre foco",
			content: "Una sola cosa a la vez.",
		});

		expect(created.json.relativePath).toBe(
			"100 - Knowledge/Ideas/ideas-sobre-foco.md",
		);
		const file = await readFile(join(vault, created.json.relativePath), "utf8");
		expect(file).toBe("# Ideas sobre foco\n\nUna sola cosa a la vez.");
		expect(mutation).toHaveBeenCalledTimes(1);
		expect(mutation.mock.calls[0][1].idea).toMatchObject({
			relativePath: created.json.relativePath,
			title: "Ideas sobre foco",
			contentHash: created.json.contentHash,
		});
	});

	it("edita con el hash vigente y vuelve a indexar", async () => {
		const created = await call("library_create_idea", { title: "Nota" });
		mutation.mockClear();

		const updated = await call("library_update_idea", {
			relativePath: created.json.relativePath,
			content: "# Nota\n\nNuevo texto.",
			contentHash: created.json.contentHash,
		});

		expect(updated.json.conflict).toBe(false);
		expect(updated.json.contentHash).not.toBe(created.json.contentHash);
		const read = await call("library_read_idea", {
			relativePath: created.json.relativePath,
		});
		expect(read.json.content).toBe("# Nota\n\nNuevo texto.");
		expect(mutation).toHaveBeenCalledTimes(1);
	});

	it("rechaza la edición si la nota cambió y no escribe ni indexa", async () => {
		const created = await call("library_create_idea", { title: "Nota" });
		mutation.mockClear();
		// Cambio externo, por ejemplo desde Obsidian.
		await writeFile(
			join(vault, created.json.relativePath),
			"# Nota\n\nEditada en Obsidian.",
		);

		const attempt = await call("library_update_idea", {
			relativePath: created.json.relativePath,
			content: "# Nota\n\nReemplazo hecho por el agente.",
			contentHash: created.json.contentHash,
		});

		expect(attempt.json.conflict).toBe(true);
		expect(attempt.json.current.content).toBe("# Nota\n\nEditada en Obsidian.");
		expect(await readFile(join(vault, created.json.relativePath), "utf8")).toBe(
			"# Nota\n\nEditada en Obsidian.",
		);
		expect(mutation).not.toHaveBeenCalled();
	});

	it("no permite leer ni escribir fuera de la carpeta de ideas", async () => {
		await writeFile(join(vault, "secreto.md"), "# Privado");

		const read = await call("library_read_idea", {
			relativePath: "../../secreto.md",
		});
		const write = await call("library_update_idea", {
			relativePath: "secreto.md",
			content: "# Pisado",
			contentHash: "x",
		});

		expect(read.isError).toBe(true);
		expect(write.isError).toBe(true);
		expect(await readFile(join(vault, "secreto.md"), "utf8")).toBe("# Privado");
	});
});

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
			vaultPath: undefined,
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
