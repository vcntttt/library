import { expect, it, vi } from "vitest";
import { restoreTrackingPatch } from "../src/lib/obra-tracking";
import type { Obra } from "../src/lib/types";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { update } from "./obras";

vi.mock("@convex-dev/auth/server", () => ({
	getAuthUserId: async () => "user",
}));

const handler = (
	update as unknown as {
		_handler: (
			ctx: MutationCtx,
			args: { id: Id<"obras">; patch: object },
		) => Promise<Obra>;
	}
)._handler;

it("deshacer un cambio de estado no inventa la fecha de inicio que no se recordaba", async () => {
	let row: Record<string, unknown> = {
		_id: "obra",
		userId: "user",
		title: "Meditaciones",
		type: "book",
		status: "finished",
		finishedAt: 1_000,
		reviewStatus: "completed",
		review: "Vuelvo a él cada año.",
		tags: [],
		createdAt: 1,
		updatedAt: 1,
	};
	const emptyQuery = {
		withIndex: () => emptyQuery,
		order: () => emptyQuery,
		collect: async () => [],
	};
	const ctx = {
		db: {
			get: async () => row,
			patch: async (_id: string, patch: object) => {
				row = { ...row, ...patch };
			},
			query: () => emptyQuery,
		},
	} as unknown as MutationCtx;
	const id = "obra" as Id<"obras">;

	const before = { ...row, id } as unknown as Obra;
	await handler(ctx, { id, patch: { status: "backlog" } });
	expect(row.finishedAt).toBeUndefined();
	await handler(ctx, { id, patch: restoreTrackingPatch(before) });

	expect(row).toMatchObject({ status: "finished", finishedAt: 1_000 });
	expect(row.startedAt).toBeUndefined();
});
