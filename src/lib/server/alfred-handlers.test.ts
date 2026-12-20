import { api as convexApi } from "@convex/_generated/api";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type AlfredRouteDeps,
	handleAlfredAck,
	handleAlfredMarkRead,
	handleAlfredPull,
} from "./alfred-handlers";

const alfredSecret = "alfred-secret-ok";
const env = { ALFRED_NOTIFY_SECRET: alfredSecret };

function alfredRequest(body: unknown, headers: Record<string, string> = {}) {
	return new Request("https://library.test/internal/alfred/notifications", {
		method: "POST",
		headers: { "content-type": "application/json", ...headers },
		body: JSON.stringify(body),
	});
}

function setup(overrides: Partial<AlfredRouteDeps> = {}) {
	const mutation = vi.fn(async () => ({ ok: true }));
	const deps = {
		env,
		createClient: () => ({ mutation }),
		...overrides,
	} satisfies AlfredRouteDeps;
	return { mutation, deps };
}

afterEach(() => {
	vi.restoreAllMocks();
});

const handlers = [
	["pull", handleAlfredPull, {}],
	["ack", handleAlfredAck, { eventId: "evt-1", status: "delivered" }],
	["mark-read", handleAlfredMarkRead, { eventId: "evt-1" }],
] as const;

describe.each(handlers)(
	"handleAlfred%s: autorización",
	(_name, handler, body) => {
		it("sin cabecera de secreto responde 401 y no llama a Convex", async () => {
			const { mutation, deps } = setup();

			const response = await handler(alfredRequest(body), deps);

			expect(response.status).toBe(401);
			expect(await response.json()).toEqual({ error: "No autorizado." });
			expect(mutation).not.toHaveBeenCalled();
		});

		it("con secreto incorrecto, de otra longitud, responde 401 idéntico y no llama a Convex", async () => {
			const { mutation, deps } = setup();

			const wrong = await handler(
				alfredRequest(body, { "x-library-secret": "alfred-secret-bad" }),
				deps,
			);
			const short = await handler(
				alfredRequest(body, { "x-library-secret": "alfred" }),
				deps,
			);

			expect(wrong.status).toBe(401);
			expect(short.status).toBe(401);
			expect(await wrong.text()).toBe(await short.text());
			expect(mutation).not.toHaveBeenCalled();
		});

		it("sin ALFRED_NOTIFY_SECRET responde 503 genérico y no llama a Convex", async () => {
			const { mutation, deps } = setup({ env: {} });

			const response = await handler(
				alfredRequest(body, { "x-library-secret": alfredSecret }),
				deps,
			);

			expect(response.status).toBe(503);
			expect(await response.json()).toEqual({
				error: "Servicio no disponible.",
			});
			expect(mutation).not.toHaveBeenCalled();
		});
	},
);

describe("handleAlfredPull", () => {
	it("con secreto correcto llama a pull con el secreto recibido y el límite, y devuelve su resultado", async () => {
		const { mutation, deps } = setup();

		const response = await handleAlfredPull(
			alfredRequest({ limit: 5 }, { "x-library-secret": alfredSecret }),
			deps,
		);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ ok: true });
		expect(mutation).toHaveBeenCalledWith(convexApi.notifications.pull, {
			secret: alfredSecret,
			limit: 5,
		});
	});
});

describe("handleAlfredAck", () => {
	it("con secreto correcto reenvía eventId, estado y error a ack", async () => {
		const { mutation, deps } = setup();

		const response = await handleAlfredAck(
			alfredRequest(
				{ eventId: "evt-1", status: "failed", error: "Discord caído" },
				{ "x-library-secret": alfredSecret },
			),
			deps,
		);

		expect(response.status).toBe(200);
		expect(mutation).toHaveBeenCalledWith(convexApi.notifications.ack, {
			secret: alfredSecret,
			eventId: "evt-1",
			status: "failed",
			error: "Discord caído",
		});
	});

	it("con estado fuera de delivered/failed responde 400 y no llama a Convex", async () => {
		const { mutation, deps } = setup();

		const response = await handleAlfredAck(
			alfredRequest(
				{ eventId: "evt-1", status: "pending" },
				{ "x-library-secret": alfredSecret },
			),
			deps,
		);

		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ error: "Payload invalido." });
		expect(mutation).not.toHaveBeenCalled();
	});
});

describe("handleAlfredMarkRead", () => {
	it("con eventId vacío responde 400 y no llama a Convex", async () => {
		const { mutation, deps } = setup();

		const response = await handleAlfredMarkRead(
			alfredRequest({ eventId: "   " }, { "x-library-secret": alfredSecret }),
			deps,
		);

		expect(response.status).toBe(400);
		expect(mutation).not.toHaveBeenCalled();
	});
});
