import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ConvexHttpClient } from "convex/browser";
import { registerObraTools } from "./library-mcp/obras";
import { registerPlatformTools } from "./library-mcp/platforms";
import { registerReadingTools } from "./library-mcp/reading";

interface LibraryMcpPaths {
	booksPath: string | undefined;
}

// Servidor MCP que actúa como el usuario de `client`, con las mismas acciones que la interfaz.
export function createLibraryMcpServer(
	client: ConvexHttpClient,
	{ booksPath }: LibraryMcpPaths,
) {
	const server = new McpServer(
		{ name: "library", version: "0.2.0" },
		{
			instructions:
				"Library es la biblioteca cultural privada de su propietario: obras (libros, películas, series, anime, manga) y anotaciones de lectura. Consulta con las tools de lectura antes de modificar y pide confirmación a la persona antes de crear, editar, eliminar o cambiar el estado de cualquier registro. Eliminar una obra no se puede deshacer.",
		},
	);
	registerObraTools(server, client);
	registerReadingTools(server, client, booksPath);
	registerPlatformTools(server, client);
	return server;
}
