import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ConvexHttpClient } from "convex/browser";
import { registerIdeaTools } from "./library-mcp/ideas";
import { registerObraTools } from "./library-mcp/obras";
import { registerPlatformTools } from "./library-mcp/platforms";
import { registerReadingTools } from "./library-mcp/reading";

interface LibraryMcpPaths {
	vaultPath: string | undefined;
	booksPath: string | undefined;
}

// Servidor MCP que actúa como el usuario de `client`, con las mismas acciones que la interfaz.
export function createLibraryMcpServer(
	client: ConvexHttpClient,
	{ vaultPath, booksPath }: LibraryMcpPaths,
) {
	const server = new McpServer(
		{ name: "library", version: "0.2.0" },
		{
			instructions:
				"Library es la biblioteca cultural privada de su propietario: obras (libros, películas, series, anime, manga), anotaciones de lectura e ideas revisables guardadas en Obsidian. Consulta con las tools de lectura antes de modificar y pide confirmación a la persona antes de crear, editar, eliminar o cambiar el estado de cualquier registro. Eliminar una obra no se puede deshacer. Para editar una idea, lee primero su contenido con library_read_idea y envía el contentHash recibido: si el archivo cambió, la edición se rechaza.",
		},
	);
	registerObraTools(server, client);
	registerReadingTools(server, client, booksPath);
	registerIdeaTools(server, client, vaultPath);
	registerPlatformTools(server, client);
	return server;
}
