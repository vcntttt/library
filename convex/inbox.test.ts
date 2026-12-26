import { convexTest } from "convex-test";
import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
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

const video = {
	title: "Solaris",
	isAnime: false,
	ended: true,
	started: false,
	played: false,
	episodesTotal: 0,
	episodesWatched: 0,
	updatedAt: 1,
};
const movie = {
	title: video.title,
	type: "movie" as const,
	status: "backlog" as const,
	tags: [],
	createdAt: 1,
	updatedAt: 1,
};

it("el menú no recorre el historial y las sugerencias vuelven al borrar su obra", async () => {
	const { owner, userId, t } = await setup();
	const { id, jellyfin, stremio } = await owner.run(async ({ db }) => {
		const id = await db.insert("obras", { ...movie, userId });
		const jellyfin = await db.insert("jellyfinItems", {
			...video,
			userId,
			itemId: "j",
			serverId: "j",
			kind: "movie",
			watchedAt: 1,
		});
		const stremio = await db.insert("stremioImports", {
			...video,
			userId,
			stremioId: "s",
			imdbId: "s",
			type: "movie",
			mtime: 2,
			watchedAt: 2,
		});
		return { id, jellyfin, stremio };
	});
	expect(await t.query(api.videos.hasPending)).toBe(false);
	expect(await owner.query(api.videos.hasPending)).toBe(true);
	await owner.mutation(api.videos.link, { id: stremio, obraId: id });
	expect(await owner.query(api.videos.hasPending)).toBe(true);
	await owner.mutation(api.videos.link, { id: jellyfin, obraId: id });
	const { pending, metrics } = await owner.query(async (ctx) => {
		const pending = await ctx.runQuery(api.videos.hasPending, {});
		return { pending, metrics: await ctx.meta.getTransactionMetrics() };
	});
	expect(pending).toBe(false);
	expect(metrics.documentsRead.used).toBe(0);
	expect(await owner.query(api.videos.listSuggestions)).toEqual([]);
	await owner.mutation(api.obras.remove, { id });
	expect(await owner.query(api.videos.hasPending)).toBe(true);
	expect(
		(await owner.query(api.videos.listSuggestions)).map((item) => item._id),
	).toEqual([stremio, jellyfin]);
});

it("respeta la cuenta y recupera enlaces antiguos a obras que ya no existen", async () => {
	const { owner, userId, t } = await setup();
	const other = await t.run(({ db }) => db.insert("users", {}));
	const orphan = await owner.run(async ({ db }) => {
		const obraId = await db.insert("obras", { ...movie, userId });
		await db.delete(obraId);
		await db.insert("jellyfinItems", {
			...video,
			userId: other,
			itemId: "j",
			serverId: "j",
			kind: "movie",
		});
		return db.insert("stremioImports", {
			...video,
			userId,
			obraId,
			stremioId: "s",
			imdbId: "s",
			type: "movie",
			mtime: 2,
		});
	});
	const account = t.withIdentity({ subject: other });
	expect(await account.query(api.videos.hasPending)).toBe(false);
	expect(await account.query(api.videos.listSuggestions)).toEqual([]);
	await expect(
		account.query(api.reading.listInboxDocuments, { onlyUnlinked: true }),
	).rejects.toThrow("No autorizado");
	expect(await owner.query(api.videos.hasPending)).toBe(true);
	expect(
		(await owner.query(api.videos.listSuggestions)).map((item) => item._id),
	).toEqual([orphan]);
});

it("la sincronización saca los enlaces antiguos válidos de las lecturas del menú", async () => {
	const { owner, userId } = await setup();
	await owner.run(async ({ db }) => {
		const obraId = await db.insert("obras", { ...movie, userId });
		for (let i = 0; i < 100; i++) {
			await db.insert("stremioImports", {
				...video,
				userId,
				obraId,
				type: "movie",
				imdbId: String(i),
				stremioId: String(i),
				mtime: i,
			});
		}
	});
	const menu = () =>
		owner.query(async (ctx) => {
			const pending = await ctx.runQuery(api.videos.hasPending, {});
			const { documentsRead } = await ctx.meta.getTransactionMetrics();
			return { pending, read: documentsRead.used };
		});
	expect((await menu()).pending).toBe(false);
	await owner.mutation(internal.stremio.linkAdded, { userId });
	expect(await menu()).toEqual({ pending: false, read: 0 });
});

it("un autoguardado equivalente conserva la fecha de la obra", async () => {
	const { owner, userId } = await setup();
	const id = await owner.run(({ db }) =>
		db.insert("obras", { ...movie, userId }),
	);
	await owner.mutation(api.obras.update, { id, patch: { title: " Solaris " } });
	expect((await owner.run(({ db }) => db.get(id)))?.updatedAt).toBe(1);
});

it("Jellyfin conserva la fecha si nada cambia y retira metadatos ausentes", async () => {
	const { owner, userId } = await setup();
	const { updatedAt, ...fields } = video;
	const item = { ...fields, kind: "movie" as const, itemId: "j" };
	const id = await owner.run(({ db }) =>
		db.insert("jellyfinItems", {
			...item,
			updatedAt,
			userId,
			serverId: "s",
			year: 1972,
		}),
	);
	await owner.mutation(internal.jellyfin.apply, {
		serverId: "s",
		items: [{ ...item, year: 1972 }],
	});
	expect((await owner.run(({ db }) => db.get(id)))?.updatedAt).toBe(1);
	await owner.mutation(internal.jellyfin.apply, {
		serverId: "s",
		items: [item],
	});
	expect((await owner.run(({ db }) => db.get(id)))?.year).toBeUndefined();
});
