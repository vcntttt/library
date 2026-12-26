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

it("abre cien pendientes sincronizados sin releer su progreso, fuentes ni anotaciones", async () => {
	const { owner } = await setup();
	for (let i = 0; i < 100; i++) {
		await owner.mutation(api.reading.upsertDocument, {
			document: {
				title: book.title,
				sourcePath: book.sourcePath,
				format: book.format,
				sourceKey: String(i),
				progress: [{ deviceId: "reader", percent: 0.3 }],
				annotations: [],
			},
		});
	}
	const { count, metrics } = await owner.query(async (ctx) => {
		const rows = await ctx.runQuery(api.reading.listInboxDocuments, {
			onlyUnlinked: true,
		});
		return {
			count: rows.length,
			metrics: await ctx.meta.getTransactionMetrics(),
		};
	});
	expect(count).toBe(100);
	expect(metrics.databaseQueries.used).toBe(1);
	expect(metrics.documentsRead.used).toBe(100);
});

it("conserva el máximo y las fechas de KOReader al volver a sincronizar", async () => {
	const { owner } = await setup();
	const document = {
		title: book.title,
		sourcePath: book.sourcePath,
		format: book.format,
		sourceKey: book.sourceKey,
		progress: [{ deviceId: "reader", percent: 0.8, revision: 1 }],
		annotations: [
			{ sourceKey: "1", text: "Subrayado", capturedAt: "2024-01-23 21:00:00" },
		],
	};
	const { documentId } = await owner.mutation(api.reading.upsertDocument, {
		document,
	});
	const read = async () =>
		(
			await owner.query(api.reading.listInboxDocuments, { onlyUnlinked: true })
		)[0].reading;
	const startedAt = Date.UTC(2024, 0, 23, 12);
	expect(await read()).toEqual({ percent: 0.8, startedAt, completed: false });
	await owner.mutation(api.reading.upsertDocument, {
		document: {
			...document,
			progress: [
				{
					deviceId: "reader",
					percent: 0.1,
					revision: 2,
					completionStatus: "complete",
					completedOn: "2024-02-05",
				},
			],
		},
	});
	const expected = {
		percent: 0.8,
		startedAt,
		completed: true,
		finishedAt: Date.UTC(2024, 1, 5, 12),
	};
	expect(await read()).toEqual(expected);
	await owner.run(({ db }) => db.patch(documentId, { reading: undefined }));
	expect(await read()).toEqual(expected);
	await owner.mutation(api.reading.autoLinkDocuments);
	expect((await owner.run(({ db }) => db.get(documentId)))?.reading).toEqual(
		expected,
	);
});
