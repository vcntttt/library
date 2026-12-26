import { hasChanges } from "./lib/changes";
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
	mutation,
	query,
	type MutationCtx,
	type QueryCtx,
} from "./_generated/server";
import {
	assertCreateObraInput,
	assertUpdateObraPatch,
	completeProgressForStatus,
	datesForStatusChange,
	effectiveString,
	effectiveYear,
	isSameObra,
	normalizeCustomString,
	normalizeOptionalString,
	normalizeTags,
	nullableNumber,
	resolveWatchedAt,
	sameProgress,
	sameProgressSeasons,
	sanitizeExternal,
	sanitizeMetadata,
	sanitizeProgress,
	sanitizeProgressSeasons,
	sanitizeQuotes,
	shouldReopenFinishedProgress,
	syncProgressTotal,
	type ObraType,
	type UpdateObraPatch,
} from "./lib/obras";
import {
	createObraFields,
	externalReferenceValidator,
	obraStatusValidator,
	obraTypeValidator,
	updateObraPatchValidator,
} from "./lib/validators";
import { videoLink } from "./lib/video";

const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 500;

export const list = query({
	args: {
		status: v.optional(obraStatusValidator),
		type: v.optional(obraTypeValidator),
		limit: v.optional(v.number()),
	},
	handler: async (ctx, input) => {
		const userId = await requireUserId(ctx);
		const limit = normalizeLimit(input.limit);
		let rows: Doc<"obras">[];

		const { status, type } = input;
		if (status) {
			rows = await ctx.db
				.query("obras")
				.withIndex("by_user_status_updatedAt", (q) =>
					q.eq("userId", userId).eq("status", status),
				)
				.filter((q) => (type ? q.eq(q.field("type"), type) : true))
				.order("desc")
				.take(limit);
		} else if (type) {
			rows = await ctx.db
				.query("obras")
				.withIndex("by_user_type_updatedAt", (q) =>
					q.eq("userId", userId).eq("type", type),
				)
				.order("desc")
				.take(limit);
		} else {
			rows = await ctx.db
				.query("obras")
				.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
				.order("desc")
				.take(limit);
		}

		const jellyfinUrls = await getJellyfinUrls(ctx, userId);
		return await Promise.all(
			rows.map(async (row) => ({
				...toObra(row),
				readingFile: await getReadingFile(ctx, row),
				jellyfinUrl: jellyfinUrls.get(row._id),
			})),
		);
	},
});

export const get = query({
	args: { id: v.id("obras") },
	handler: async (ctx, { id }) => {
		const userId = await requireUserId(ctx);
		const row = await ctx.db.get(id);
		if (!row || row.userId !== userId) return null;
		const quotes = await listQuotesForObra(ctx, userId, id);
		return {
			...toObra(row, quotes),
			readingFile: await getReadingFile(ctx, row),
			jellyfinUrl: (await getJellyfinUrls(ctx, userId)).get(row._id),
		};
	},
});

// La obra que ya está en la biblioteca y corresponde a un resultado de búsqueda, o `null`.
export const findExisting = query({
	args: {
		type: obraTypeValidator,
		title: v.string(),
		year: v.optional(v.number()),
		external: v.optional(externalReferenceValidator),
	},
	handler: async (ctx, input) => {
		const userId = await requireUserId(ctx);
		const row = await findSameObra(ctx, userId, input);
		return row
			? toObra(row, await listQuotesForObra(ctx, userId, row._id))
			: null;
	},
});

export const create = mutation({
	args: createObraFields,
	handler: async (ctx, rawInput) => {
		const userId = await requireUserId(ctx);
		const input = assertCreateObraInput(rawInput);
		const now = Date.now();
		let progress = sanitizeProgress(input.progress);
		const progressSeasons = sanitizeProgressSeasons(input.progressSeasons);
		const external = sanitizeExternal(input.external);
		const existing = await findSameObra(ctx, userId, {
			type: input.type,
			title: input.title,
			year: input.year,
			external,
		});
		if (existing) {
			throw new Error(
				`«${existing.customTitle ?? existing.title}» ya está en tu biblioteca.`,
			);
		}
		const metadata = sanitizeMetadata(input.metadata, input.type);
		const knownTotal = syncProgressTotal(
			progress?.total,
			metadata,
			input.type,
			{
				format: input.format,
				progressSeasons,
			},
		);
		progress = completeProgressForStatus(
			input.status,
			input.type,
			progress,
			knownTotal,
		);

		let startedAt = nullableNumber(input.startedAt);
		let finishedAt = nullableNumber(input.finishedAt);
		const normalizedReview = normalizeOptionalString(input.review);

		if (input.status === "in-progress" && startedAt == null) {
			startedAt = now;
		}

		// El inicio de una obra que se agrega ya terminada queda vacío si no se conoce.
		if (input.status === "finished") finishedAt ??= now;

		if (input.type === "movie") {
			const watchedAt = finishedAt ?? startedAt;
			startedAt = watchedAt;
			finishedAt = watchedAt;
		}

		const id = await ctx.db.insert("obras", {
			userId,
			title: input.title.trim(),
			type: input.type,
			format: input.type === "book" ? input.format : undefined,
			status: input.status,
			review: normalizedReview,
			reviewStatus:
				normalizedReview !== undefined
					? "completed"
					: input.status === "finished"
						? "pending"
						: undefined,
			reviewRequestedAt:
				input.status === "finished" && normalizedReview === undefined
					? now
					: undefined,
			reviewedAt: normalizedReview !== undefined ? now : undefined,
			tags: normalizeTags(input.tags),
			recommendedBy: normalizeOptionalString(input.recommendedBy),
			readingUrl: normalizeOptionalString(input.readingUrl),
			sourceUrl: normalizeOptionalString(input.sourceUrl),
			externalSource: external?.source,
			externalId: external?.id,
			metadata,
			coverUrl: normalizeOptionalString(input.coverUrl),
			customCoverUrl: normalizeOptionalString(input.customCoverUrl),
			creator: normalizeOptionalString(input.creator),
			customCreator: normalizeOptionalString(input.customCreator),
			year: nullableNumber(input.year),
			customYear: nullableNumber(input.customYear),
			customTitle: normalizeOptionalString(input.customTitle),
			progressCurrent: progress?.current,
			progressTotal: progress?.total,
			progressSeasons,
			startedAt,
			finishedAt,
			createdAt: now,
			updatedAt: now,
		});

		const row = await ctx.db.get(id);
		if (!row) throw new Error("No se pudo crear la obra.");
		return toObra(row);
	},
});

export const update = mutation({
	args: { id: v.id("obras"), patch: updateObraPatchValidator },
	handler: async (ctx, { id, patch: rawPatch }) => {
		const userId = await requireUserId(ctx);
		const patch: UpdateObraPatch = { ...assertUpdateObraPatch(rawPatch) };
		const existing = await ctx.db.get(id);
		if (!existing || existing.userId !== userId) {
			throw new Error("Obra no encontrada.");
		}

		// Las claves que no cambian nada se quitan para que no activen ramas de cambio.
		const existingProgress =
			existing.progressCurrent != null && existing.progressTotal != null
				? { current: existing.progressCurrent, total: existing.progressTotal }
				: undefined;
		if (hasOwn(patch, "progress")) {
			if (sameProgress(sanitizeProgress(patch.progress), existingProgress)) {
				delete patch.progress;
			} else if (existing.readingDocumentId) {
				throw new Error(
					"El progreso está controlado por la integración de lectura. Desvincula el documento para editarlo manualmente.",
				);
			}
		}
		if (hasOwn(patch, "progressSeasons")) {
			if (
				sameProgressSeasons(
					sanitizeProgressSeasons(patch.progressSeasons),
					sanitizeProgressSeasons(existing.progressSeasons),
				)
			) {
				delete patch.progressSeasons;
			} else if (existing.readingDocumentId) {
				throw new Error(
					"El progreso está controlado por la integración de lectura. Desvincula el documento para editarlo manualmente.",
				);
			}
		}
		if (
			hasOwn(patch, "review") &&
			normalizeOptionalString(patch.review) ===
				normalizeOptionalString(existing.review)
		) {
			delete patch.review;
		}
		// Al cambiar de estado, una fecha vacía sí dice algo: no se recuerda y no debe completarse sola.
		if (patch.status == null || patch.status === existing.status) {
			for (const key of ["startedAt", "finishedAt"] as const) {
				if (hasOwn(patch, key) && patch[key] == null && existing[key] == null) {
					delete patch[key];
				}
			}
		}

		const now = Date.now();
		const nextPatch: Partial<Doc<"obras">> = {};

		if (hasOwn(patch, "title") && patch.title != null) {
			nextPatch.title = patch.title.trim();
		}
		if (hasOwn(patch, "type") && patch.type != null) {
			nextPatch.type = patch.type;
		}
		if (hasOwn(patch, "format")) {
			const nextType = nextPatch.type ?? existing.type;
			nextPatch.format =
				nextType === "book" && patch.format != null ? patch.format : undefined;
		}
		if (hasOwn(patch, "status") && patch.status != null) {
			nextPatch.status = patch.status;
		}
		if (hasOwn(patch, "review")) {
			nextPatch.review = normalizeOptionalString(patch.review);
		}
		if (hasOwn(patch, "tags")) {
			nextPatch.tags = normalizeTags(patch.tags);
		}
		if (hasOwn(patch, "recommendedBy")) {
			nextPatch.recommendedBy = normalizeOptionalString(patch.recommendedBy);
		}
		if (hasOwn(patch, "readingUrl")) {
			nextPatch.readingUrl = normalizeOptionalString(patch.readingUrl);
		}
		if (hasOwn(patch, "sourceUrl")) {
			nextPatch.sourceUrl = normalizeOptionalString(patch.sourceUrl);
		}
		if (hasOwn(patch, "external")) {
			const external = sanitizeExternal(patch.external);
			nextPatch.externalSource = external?.source;
			nextPatch.externalId = external?.id;
		}
		if (hasOwn(patch, "metadata")) {
			nextPatch.metadata = sanitizeMetadata(
				patch.metadata,
				patch.type ?? existing.type,
			);
		}
		if (hasOwn(patch, "coverUrl")) {
			nextPatch.coverUrl = normalizeOptionalString(patch.coverUrl);
		}
		if (hasOwn(patch, "customCoverUrl")) {
			nextPatch.customCoverUrl = normalizeCustomString(patch.customCoverUrl);
		}
		if (hasOwn(patch, "creator")) {
			nextPatch.creator = normalizeOptionalString(patch.creator);
		}
		if (hasOwn(patch, "customCreator")) {
			nextPatch.customCreator = normalizeCustomString(patch.customCreator);
		}
		if (hasOwn(patch, "year")) {
			nextPatch.year = nullableNumber(patch.year);
		}
		if (hasOwn(patch, "customYear")) {
			nextPatch.customYear = nullableNumber(patch.customYear);
		}
		if (hasOwn(patch, "customTitle")) {
			nextPatch.customTitle = normalizeOptionalString(patch.customTitle);
		}
		if (hasOwn(patch, "progress")) {
			const progress = sanitizeProgress(patch.progress);
			nextPatch.progressCurrent = progress?.current;
			nextPatch.progressTotal = progress?.total;
		}
		if (hasOwn(patch, "progressSeasons")) {
			nextPatch.progressSeasons = sanitizeProgressSeasons(
				patch.progressSeasons,
			);
		}
		if (hasOwn(patch, "startedAt")) {
			nextPatch.startedAt = nullableNumber(patch.startedAt);
		}
		if (hasOwn(patch, "finishedAt")) {
			nextPatch.finishedAt = nullableNumber(patch.finishedAt);
		}

		let nextStatus = nextPatch.status ?? existing.status;
		const nextType = nextPatch.type ?? existing.type;
		const nextMetadata = hasOwn(patch, "metadata")
			? nextPatch.metadata
			: existing.metadata;
		const nextProgressSeasons = hasOwn(patch, "progressSeasons")
			? nextPatch.progressSeasons
			: existing.progressSeasons;
		const currentProgress =
			hasOwn(patch, "progress") || nextPatch.progressTotal !== undefined
				? nextPatch.progressTotal !== undefined
					? {
							current: nextPatch.progressCurrent ?? 0,
							total: nextPatch.progressTotal,
						}
					: undefined
				: existing.progressCurrent != null && existing.progressTotal != null
					? {
							current: existing.progressCurrent,
							total: existing.progressTotal,
						}
					: undefined;
		const shouldSyncProgress =
			Boolean(currentProgress) ||
			nextStatus === "finished" ||
			hasOwn(patch, "progressSeasons");
		const knownTotal = shouldSyncProgress
			? syncProgressTotal(currentProgress?.total, nextMetadata, nextType, {
					format: nextPatch.format ?? existing.format,
					progressSeasons: nextProgressSeasons,
				})
			: undefined;
		const explicitlyFinishing =
			hasOwn(patch, "status") && patch.status === "finished";
		const newlyFinished =
			nextStatus === "finished" && existing.status !== "finished";
		const completedProgress = completeProgressForStatus(
			explicitlyFinishing ? "finished" : "in-progress",
			nextType,
			currentProgress,
			knownTotal,
		);
		if (completedProgress) {
			nextPatch.progressCurrent = completedProgress.current;
			nextPatch.progressTotal = completedProgress.total;
		}
		const trackingChanged =
			hasOwn(patch, "progress") ||
			hasOwn(patch, "progressSeasons") ||
			hasOwn(patch, "metadata");
		if (
			shouldReopenFinishedProgress({
				status: nextStatus,
				explicitlyFinishing,
				trackingChanged,
				progress: completedProgress,
			})
		) {
			nextStatus = "in-progress";
			nextPatch.status = "in-progress";
		}
		if (nextType !== "book") {
			nextPatch.format = undefined;
		}
		Object.assign(
			nextPatch,
			datesForStatusChange({ existing, nextStatus, patch, now }),
		);

		if (newlyFinished && !hasOwn(patch, "review") && !existing.review) {
			nextPatch.reviewStatus = "pending";
			nextPatch.reviewRequestedAt = now;
			nextPatch.reviewedAt = undefined;
			nextPatch.reviewSkippedAt = undefined;
		}

		if (
			existing.status === "finished" &&
			nextStatus !== "finished" &&
			!hasOwn(patch, "finishedAt")
		) {
			nextPatch.finishedAt = undefined;
		}
		if (
			existing.status === "finished" &&
			nextStatus !== "finished" &&
			existing.reviewStatus === "pending"
		) {
			// Una obra que deja de estar terminada no debe quedar en la cola de reseñas.
			nextPatch.reviewStatus = undefined;
		}

		if (nextType === "movie") {
			const watchedAt = resolveWatchedAt({ existing, nextPatch, patch });
			nextPatch.startedAt = watchedAt;
			nextPatch.finishedAt = watchedAt;
		}

		if (hasOwn(patch, "review")) {
			const review = normalizeOptionalString(patch.review);
			nextPatch.review = review;
			nextPatch.reviewStatus = review
				? "completed"
				: nextStatus === "finished"
					? "pending"
					: undefined;
			nextPatch.reviewedAt = review ? now : undefined;
			nextPatch.reviewSkippedAt = undefined;
			if (review)
				nextPatch.reviewRequestedAt = existing.reviewRequestedAt ?? now;
		}

		if (hasOwn(patch, "quotes") || hasChanges(existing, nextPatch)) {
			await ctx.db.patch(id, { ...nextPatch, updatedAt: now });
		}

		if (hasOwn(patch, "quotes")) {
			await replaceQuotesForObra(
				ctx,
				userId,
				id,
				sanitizeQuotes(patch.quotes ?? []),
				now,
			);
		}

		const row = await ctx.db.get(id);
		if (!row) throw new Error("Obra no encontrada.");
		const quotes = await listQuotesForObra(ctx, userId, id);
		return toObra(row, quotes);
	},
});

export const remove = mutation({
	args: { id: v.id("obras") },
	handler: async (ctx, { id }) => {
		const userId = await requireUserId(ctx);
		const row = await ctx.db.get(id);
		if (!row || row.userId !== userId) {
			throw new Error("Obra no encontrada.");
		}

		const quotes = await listQuotesForObra(ctx, userId, id);
		await Promise.all(
			quotes.map(async (quote) => {
				await ctx.db.delete(quote._id);
			}),
		);

		// Al deshacer una incorporación, las importaciones vuelven a la Bandeja.
		const now = Date.now();
		const documents = ctx.db
			.query("readingDocuments")
			.withIndex("by_user_obra_updatedAt", (q) =>
				q.eq("userId", userId).eq("obraId", id),
			);
		for await (const document of documents) {
			await ctx.db.patch(document._id, { obraId: undefined, updatedAt: now });
		}
		for (const table of ["jellyfinItems", "stremioImports"] as const) {
			const items = ctx.db
				.query(table)
				.withIndex("by_user_obra", (q) =>
					q.eq("userId", userId).eq("obraId", id),
				);
			for await (const item of items) {
				await ctx.db.patch(item._id, videoLink());
			}
		}

		// Alfred no debe recibir avisos de una obra borrada.
		for (const status of ["pending", "processing"] as const) {
			const queued = await ctx.db
				.query("notificationEvents")
				.withIndex("by_user_status_createdAt", (q) =>
					q.eq("userId", userId).eq("status", status),
				)
				.collect();
			await Promise.all(
				queued
					.filter((event) => event.obraId === id)
					.map((event) => ctx.db.delete(event._id)),
			);
		}

		await ctx.db.delete(id);
		return { id };
	},
});

export const listPendingReviews = query({
	args: { limit: v.optional(v.number()) },
	handler: async (ctx, { limit }) => {
		const userId = await requireUserId(ctx);
		const rows = await ctx.db
			.query("obras")
			.withIndex("by_user_reviewStatus_updatedAt", (q) =>
				q.eq("userId", userId).eq("reviewStatus", "pending"),
			)
			.order("desc")
			.take(normalizeLimit(limit));
		return rows.map((row) => toObra(row));
	},
});

export const saveReview = mutation({
	args: { id: v.id("obras"), review: v.string() },
	handler: async (ctx, { id, review }) => {
		const userId = await requireUserId(ctx);
		const obra = await getOwnedObra(ctx, id, userId);
		if (obra.status !== "finished")
			throw new Error("La obra aún no está terminada.");
		const normalizedReview = normalizeOptionalString(review);
		if (!normalizedReview) throw new Error("La reseña no puede estar vacía.");
		const now = Date.now();
		await ctx.db.patch(id, {
			review: normalizedReview,
			reviewStatus: "completed",
			reviewRequestedAt: obra.reviewRequestedAt ?? now,
			reviewedAt: now,
			reviewSkippedAt: undefined,
			updatedAt: now,
		});
		const row = await ctx.db.get(id);
		if (!row) throw new Error("Obra no encontrada.");
		return toObra(row, await listQuotesForObra(ctx, userId, id));
	},
});

export const snoozeReview = mutation({
	args: { id: v.id("obras") },
	handler: async (ctx, { id }) => {
		const userId = await requireUserId(ctx);
		const obra = await getOwnedObra(ctx, id, userId);
		if (obra.status !== "finished")
			throw new Error("La obra aún no está terminada.");
		if (obra.review) throw new Error("La obra ya tiene reseña.");
		await ctx.db.patch(id, {
			reviewStatus: "pending",
			reviewRequestedAt: obra.reviewRequestedAt ?? Date.now(),
			reviewSkippedAt: undefined,
			updatedAt: Date.now(),
		});
		return id;
	},
});

export const skipReview = mutation({
	args: { id: v.id("obras") },
	handler: async (ctx, { id }) => {
		const userId = await requireUserId(ctx);
		const obra = await getOwnedObra(ctx, id, userId);
		if (obra.status !== "finished")
			throw new Error("La obra aún no está terminada.");
		if (obra.review) throw new Error("La obra ya tiene reseña.");
		const now = Date.now();
		await ctx.db.patch(id, {
			reviewStatus: "skipped",
			reviewRequestedAt: obra.reviewRequestedAt ?? now,
			reviewSkippedAt: now,
			updatedAt: now,
		});
		return id;
	},
});

function toObra(row: Doc<"obras">, quoteRows: Doc<"obraQuotes">[] = []) {
	return {
		id: row._id,
		title: row.customTitle ?? row.title,
		originalTitle: row.title,
		customTitle: row.customTitle,
		type: row.type,
		format: row.format,
		status: row.status,
		review: row.review,
		reviewStatus: row.reviewStatus,
		reviewRequestedAt: row.reviewRequestedAt,
		reviewedAt: row.reviewedAt,
		reviewSkippedAt: row.reviewSkippedAt,
		tags: row.tags,
		quotes: quoteRows.map((quote) => ({
			id: quote._id,
			obraId: quote.obraId,
			content: quote.content,
			characterName: quote.characterName,
			createdAt: quote.createdAt,
			updatedAt: quote.updatedAt,
		})),
		recommendedBy: row.recommendedBy,
		readingUrl: row.readingUrl,
		sourceUrl: row.sourceUrl,
		coverUrl: effectiveString(row.customCoverUrl, row.coverUrl),
		originalCoverUrl: row.coverUrl,
		customCoverUrl: row.customCoverUrl,
		creator: effectiveString(row.customCreator, row.creator),
		originalCreator: row.creator,
		customCreator: row.customCreator,
		year: effectiveYear(row.customYear, row.year),
		originalYear: row.year,
		customYear: row.customYear,
		external:
			row.externalSource && row.externalId
				? { source: row.externalSource, id: row.externalId }
				: undefined,
		metadata: row.metadata,
		progress:
			row.progressCurrent != null && row.progressTotal != null
				? {
						current: row.progressCurrent,
						total: row.progressTotal,
					}
				: undefined,
		progressSeasons: row.progressSeasons,
		startedAt: row.startedAt,
		finishedAt: row.finishedAt,
		readingDocumentId: row.readingDocumentId,
		readingProgressPercent: row.readingProgressPercent,
		readingCurrentPercent: row.readingCurrentPercent,
		readingProgressUpdatedAt: row.readingProgressUpdatedAt,
		readingProgressSourceTimestamp: row.readingProgressSourceTimestamp,
		readingProgressRevision: row.readingProgressRevision,
		readingProgressStatus: row.readingProgressStatus,
		readingRereadSuggestedAt: row.readingRereadSuggestedAt,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	};
}

// Ruta del libro enlazado, relativa a la carpeta de KOReader.
async function getReadingFile(ctx: QueryCtx, row: Doc<"obras">) {
	if (!row.readingDocumentId) return undefined;
	const document = await ctx.db.get(row.readingDocumentId);
	return document?.userId === row.userId ? document.sourcePath : undefined;
}

// Enlace a la ficha en Jellyfin de cada obra enlazada.
async function getJellyfinUrls(ctx: QueryCtx, userId: Id<"users">) {
	const base = process.env.JELLYFIN_PUBLIC_URL;
	if (!base) return new Map<Id<"obras">, string>();
	const items = await ctx.db
		.query("jellyfinItems")
		.withIndex("by_user_item", (q) => q.eq("userId", userId))
		.collect();
	return new Map(
		items.flatMap((item) =>
			item.obraId
				? [
						[
							item.obraId,
							`${base}/web/#/details?id=${item.itemId}&serverId=${item.serverId}`,
						] as const,
					]
				: [],
		),
	);
}

async function listQuotesForObra(
	ctx: QueryCtx | MutationCtx,
	userId: Id<"users">,
	obraId: Id<"obras">,
) {
	return await ctx.db
		.query("obraQuotes")
		.withIndex("by_user_obra_createdAt", (q) =>
			q.eq("userId", userId).eq("obraId", obraId),
		)
		.order("asc")
		.collect();
}

async function replaceQuotesForObra(
	ctx: MutationCtx,
	userId: Id<"users">,
	obraId: Id<"obras">,
	quotes: ReturnType<typeof sanitizeQuotes>,
	now: number,
) {
	const existingQuotes = await listQuotesForObra(ctx, userId, obraId);
	const createdAtById = new Map(
		existingQuotes.map((quote) => [quote._id, quote.createdAt]),
	);

	await Promise.all(
		existingQuotes.map(async (quote) => {
			await ctx.db.delete(quote._id);
		}),
	);

	await Promise.all(
		quotes.map(async (quote) => {
			const id = quote.id;
			await ctx.db.insert("obraQuotes", {
				userId,
				obraId,
				content: quote.content,
				characterName: quote.characterName,
				createdAt: id ? (createdAtById.get(id) ?? now) : now,
				updatedAt: now,
			});
		}),
	);
}

async function findSameObra(
	ctx: QueryCtx | MutationCtx,
	userId: Id<"users">,
	{ type, ...identity }: Parameters<typeof isSameObra>[0] & { type: ObraType },
) {
	const rows = await ctx.db
		.query("obras")
		.withIndex("by_user_type_updatedAt", (q) =>
			q.eq("userId", userId).eq("type", type),
		)
		.order("desc")
		.collect();
	return rows.find((row) =>
		isSameObra(identity, {
			title: row.title,
			year: row.year,
			external:
				row.externalSource && row.externalId
					? { source: row.externalSource, id: row.externalId }
					: undefined,
		}),
	);
}

async function requireUserId(ctx: QueryCtx | MutationCtx) {
	const userId = await getAuthUserId(ctx);
	if (userId === null) throw new Error("No autorizado.");
	return userId;
}

async function getOwnedObra(
	ctx: MutationCtx,
	id: Id<"obras">,
	userId: Id<"users">,
) {
	const obra = await ctx.db.get(id);
	if (!obra || obra.userId !== userId) throw new Error("Obra no encontrada.");
	return obra;
}

function normalizeLimit(limit: number | undefined) {
	return Math.max(1, Math.min(Math.floor(limit ?? DEFAULT_LIMIT), MAX_LIMIT));
}

function hasOwn<T extends object, K extends PropertyKey>(
	object: T,
	key: K,
): object is T & Record<K, unknown> {
	return Object.prototype.hasOwnProperty.call(object, key);
}
