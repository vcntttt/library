// @vitest-environment jsdom
import { api } from "@convex/_generated/api";
import {
	cleanup,
	configure,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AddObraDialog } from "./add-obra-dialog";

// Consultar por rol en jsdom es lento cuando la suite corre en paralelo.
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 5_000 });

const mutations = vi.hoisted(() => new Map<string, (args: never) => unknown>());
const library = vi.hoisted(() => ({ existing: null as unknown }));

vi.mock("convex/react", () => ({
	useMutation: (reference: Parameters<typeof getFunctionName>[0]) =>
		mutations.get(getFunctionName(reference)),
	useQuery: (
		reference: Parameters<typeof getFunctionName>[0],
		args: unknown,
	) => {
		if (args === "skip") return undefined;
		return getFunctionName(reference) === "obras:findExisting"
			? library.existing
			: [{ tags: ["sci-fi"] }];
	},
}));
vi.mock("@convex-dev/auth/react", () => ({ useAuthToken: () => "token" }));

const create = vi.fn(async (input: { status: string }) => ({
	id: "obra-1",
	tags: [],
	quotes: [],
	createdAt: 1,
	updatedAt: 1,
	finishedAt: input.status === "finished" ? Date.now() : undefined,
	...input,
}));
const update = vi.fn(async ({ patch }: { patch: object }) => ({
	...(library.existing as object),
	...patch,
}));
const remove = vi.fn(async (_args: unknown) => undefined);

beforeEach(() => {
	mutations.set(getFunctionName(api.obras.create), create);
	mutations.set(getFunctionName(api.obras.update), update);
	mutations.set(getFunctionName(api.obras.remove), remove);
});

afterEach(() => {
	cleanup();
	library.existing = null;
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

function OpenDialog() {
	const [open, setOpen] = useState(true);
	return <AddObraDialog open={open} onOpenChange={setOpen} />;
}

async function openMovieSearch() {
	render(<OpenDialog />);
	fireEvent.click(await screen.findByRole("button", { name: "Película" }));
}

async function openManualMovie() {
	await openMovieSearch();
	fireEvent.click(
		screen.getByRole("button", { name: "Saltar búsqueda y crear manualmente" }),
	);
	fireEvent.change(await screen.findByLabelText("Título"), {
		target: { value: "Dune" },
	});
}

it("agrega con una tecla, guarda la reseña al cerrar y no la pide de nuevo", async () => {
	await openManualMovie();
	fireEvent.keyDown(document.body, { key: "3" });

	fireEvent.change(await screen.findByLabelText("¿Qué te pareció?"), {
		target: { value: "Enorme" },
	});
	expect(update).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "Listo" }));

	await waitFor(() =>
		expect(update).toHaveBeenCalledWith({
			id: "obra-1",
			patch: { review: "Enorme" },
		}),
	);
	expect(create).toHaveBeenCalledOnce();
	expect(create.mock.calls[0][0]).toMatchObject({
		title: "Dune",
		status: "finished",
	});
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("deshacer borra la obra recién agregada y conserva lo escrito", async () => {
	await openManualMovie();
	fireEvent.click(screen.getByRole("button", { name: /^Quiero verla/ }));
	fireEvent.click(await screen.findByRole("button", { name: "Deshacer" }));

	expect(await screen.findByRole("heading", { name: "Dune" })).toBeTruthy();
	expect(remove).toHaveBeenCalledWith({ id: "obra-1" });
	expect(screen.getByRole("button", { name: /^Quiero verla/ })).toBeTruthy();
});

it("los números escritos en un campo no eligen un estado", async () => {
	await openManualMovie();
	fireEvent.keyDown(screen.getByLabelText("Año"), { key: "2" });
	fireEvent.click(screen.getByRole("button", { name: /^Quiero verla/ }));

	await screen.findByRole("button", { name: "Deshacer" });
	expect(create.mock.calls.map(([input]) => input.status)).toEqual(["backlog"]);
});

it("si falla la creación muestra el error y permite reintentar", async () => {
	create.mockRejectedValueOnce(new Error("Sin conexión"));
	await openManualMovie();
	fireEvent.click(screen.getByRole("button", { name: /^Ya la vi/ }));

	expect((await screen.findByRole("alert")).textContent).toBe("Sin conexión");
	fireEvent.click(screen.getByRole("button", { name: /^Ya la vi/ }));
	expect(
		await screen.findByRole("heading", { name: "Dune quedó terminada" }),
	).toBeTruthy();
});

it("una obra que ya estaba pendiente cambia de estado en vez de duplicarse", async () => {
	library.existing = {
		id: "obra-9",
		title: "Dune",
		type: "movie",
		status: "backlog",
		review: "La espero",
		tags: ["sci-fi"],
		quotes: [],
		createdAt: 1,
		updatedAt: 1,
	};
	vi.stubGlobal(
		"fetch",
		vi.fn(async () =>
			Response.json({
				results: [{ source: "tmdb", id: "438631", title: "Dune", year: 2021 }],
				details: { source: "tmdb", id: "438631", title: "Dune", year: 2021 },
			}),
		),
	);
	await openMovieSearch();
	fireEvent.change(screen.getByRole("textbox"), { target: { value: "Dune" } });
	fireEvent.click(await screen.findByRole("button", { name: /Dune/ }));

	const current = await screen.findByRole("button", { name: /^Quiero verla/ });
	expect(current.hasAttribute("disabled")).toBe(true);
	fireEvent.click(screen.getByRole("button", { name: /^Ya la vi/ }));
	fireEvent.click(await screen.findByRole("button", { name: "Deshacer" }));

	await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
	expect(update.mock.calls[0][0]).toEqual({
		id: "obra-9",
		patch: { status: "finished" },
	});
	expect(update.mock.calls[1][0]).toMatchObject({
		id: "obra-9",
		patch: {
			status: "backlog",
			finishedAt: null,
			review: "La espero",
			tags: ["sci-fi"],
		},
	});
	expect(create).not.toHaveBeenCalled();
	expect(remove).not.toHaveBeenCalled();
});
