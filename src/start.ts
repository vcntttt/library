import { createMiddleware, createStart } from "@tanstack/react-start";

// Orígenes de Convex que usa el navegador (HTTP y WebSocket). Sale de import.meta.env, igual que el cliente en __root.tsx, para que la CSP coincida con el build.
// Sin URL válida devuelve "" en vez de lanzar: un fallo aquí tumbaría el servidor al cargar.
function convexConnectSources(): string {
	const url = URL.parse(import.meta.env.VITE_CONVEX_URL ?? "");
	if (!url) return "";
	const wsProtocol = url.protocol === "https:" ? "wss:" : "ws:";
	return `${url.origin} ${wsProtocol}//${url.host}`;
}

// Report-only: observa violaciones sin bloquear; script-src conserva 'unsafe-inline' hasta revisar los reportes.
const contentSecurityPolicy = [
	"default-src 'self'",
	"base-uri 'self'",
	"object-src 'none'",
	"img-src 'self' https: data:",
	"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
	"font-src 'self' https://fonts.gstatic.com",
	"script-src 'self' 'unsafe-inline'",
	`connect-src 'self' ${convexConnectSources()}`,
	"worker-src 'self'",
	"frame-ancestors 'none'",
].join("; ");

// X-Frame-Options va aparte porque frame-ancestors dentro de report-only no bloquea nada.
const securityHeaders: Record<string, string> = {
	"Content-Security-Policy-Report-Only": contentSecurityPolicy,
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"X-Frame-Options": "DENY",
};

// Se aplica a SSR, server routes y server functions. Copia la respuesta porque algunas
// (Response.redirect, un fetch reenviado) traen cabeceras inmutables.
const securityHeadersMiddleware = createMiddleware().server(
	async ({ next }) => {
		const result = await next();
		const headers = new Headers(result.response.headers);
		for (const [name, value] of Object.entries(securityHeaders)) {
			headers.set(name, value);
		}
		return {
			...result,
			response: new Response(result.response.body, {
				status: result.response.status,
				statusText: result.response.statusText,
				headers,
			}),
		};
	},
);

export const startInstance = createStart(() => ({
	requestMiddleware: [securityHeadersMiddleware],
}));
