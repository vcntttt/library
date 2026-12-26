import { convexTest } from "convex-test";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
afterEach(() => vi.unstubAllEnvs());

async function setup() {
	const t = convexTest({ schema, modules, transactionLimits: true });
	const userId = await t.run(({ db }) => db.insert("users", {}));
	vi.stubEnv("READING_INTEGRATION_OWNER_ID", userId);
	return { userId, owner: t.withIdentity({ subject: userId }), t };
}

const book = {
	title: "Meditaciones",
	sourceKey: "meditaciones",
	sourcePath: "Meditaciones.epub",
	format: "epub" as const,
	createdAt: 1,
	updatedAt: 1,
};

it.each([99, 100])(
	"muestra el pendiente que anuncia el menú tras %i documentos vinculados",
	async (count) => {
		const { owner, userId } = await setup();
		const id = await owner.run(async ({ db }) => {
			const other = await db.insert("users", {});
			await db.insert("readingDocuments", {
				...book,
				userId: other,
				updatedAt: 500,
			});
			const obraId = await db.insert("obras", {
				userId,
				title: "Obra vinculada",
				type: "book",
				status: "backlog",
				tags: [],
				createdAt: 1,
				updatedAt: 1,
			});
			for (let i = 0; i < count; i++) {
				await db.insert("readingDocuments", {
					...book,
					sourceKey: String(i),
					userId,
					obraId,
					updatedAt: 2 + i,
				});
			}
			return db.insert("readingDocuments", { ...book, userId });
		});
		expect(await owner.query(api.videos.hasPending)).toBe(true);
		const documents = await owner.query(api.reading.listInboxDocuments, {
			onlyUnlinked: true,
		});
		expect(documents.map((row) => row._id)).toEqual([id]);
		const all = await owner.query(api.reading.listInboxDocuments, {
			onlyUnlinked: false,
		});
		expect(all).toHaveLength(count + 1);
		expect(all.at(-1)?._id).toBe(id);
		expect(all[0].obra?.title).toBe("Obra vinculada");
	},
);
