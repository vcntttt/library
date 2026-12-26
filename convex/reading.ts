import { replacementChanged } from "./lib/changes";
import { mapWithConcurrency } from "../src/lib/async";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
	mutation,
	query,
	type MutationCtx,
	type QueryCtx,
} from "./_generated/server";
import { pendingBooks } from "./lib/inbox";
import {
	isIntegrationOwner as checkIntegrationOwner,
	requireIntegrationOwner,
} from "./lib/integrationOwner";
import {
	readingAnnotationStatusValidator,
	readingDocumentInputValidator,
	readingSummaryValidator,
} from "./lib/validators";
import {
	decideObraProgressPatch,
	lacksReadingPages,
} from "./lib/readingProjection";
import { readingDates } from "../src/lib/reading/dates";
import { findObraMatch } from "../src/lib/reading/matching";
import {
	buildAnnotationIdentity,
	compareProgressSource,
	isPossibleDuplicate,
	matchAnnotationRows,
	selectCanonicalProgress,
} from "../src/lib/reading/reconciliation";

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;
const readingSyncErrorValidator = v.object({
	path: v.string(),
	message: v.string(),
});

export const isIntegrationOwner = query({
	args: {},
	handler: async (ctx) => {
		return checkIntegrationOwner(ctx);
	},
});

export const listInboxDocuments = query({
	args: { onlyUnlinked: v.boolean() },
	returns: v.array(
		v.object({
			_id: v.id("readingDocuments"),
			sourcePath: v.string(),
			title: v.string(),
			author: v.optional(v.string()),
			obraId: v.optional(v.id("obras")),
			obra: v.optional(
				v.object({
					title: v.string(),
					creator: v.optional(v.string()),
					coverUrl: v.optional(v.string()),
				}),
			),
			reading: readingSummaryValidator,
		}),
	),
	handler: async (ctx, { onlyUnlinked }) => {
		const userId = await requireUserId(ctx);
		const [pending, recent] = await Promise.all([
			pendingBooks(ctx, userId).take(DEFAULT_LIMIT),
			onlyUnlinked
				? []
				: ctx.db
						.query("readingDocuments")
						.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
						.order("desc")
						.take(DEFAULT_LIMIT),
		]);
		// «Ver todos» conserva los pendientes aunque sean anteriores a la página reciente.
		const documents = [...pending, ...recent.filter((row) => row.obraId)];
		documents.sort(
			(a, b) => b.updatedAt - a.updatedAt || b._creationTime - a._creationTime,
		);
		return Promise.all(
			documents.map(async (document) => {
				const { _id, sourcePath, title, author, obraId } = document;
				const [reading, obra] = await Promise.all([
					documentReading(ctx, document),
					obraId && ctx.db.get(obraId),
				]);
				return {
					_id,
					sourcePath,
					title,
					author,
					obraId,
					obra:
						obra?.userId === userId
							? {
									title: obra.customTitle ?? obra.title,
									creator: obra.customCreator ?? obra.creator,
									coverUrl: obra.customCoverUrl ?? obra.coverUrl,
								}
							: undefined,
					reading,
				};
			}),
		);
	},
});

export const listDocuments = query({
	args: { limit: v.optional(v.number()) },
	handler: async (ctx, { limit }) => {
		const userId = await requireUserId(ctx);
		const documentsQuery = ctx.db
			.query("readingDocuments")
			.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
			.order("desc")
			.take(normalizeLimit(limit));
		const obrasQuery = ctx.db
			.query("obras")
			.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
			.collect();

		const [rows, obras] = await Promise.all([documentsQuery, obrasQuery]);
		return Promise.all(
			rows.map(async (document) => {
				const [sources, reading] = await Promise.all([
					ctx.db
						.query("readingSources")
						.withIndex("by_document_updatedAt", (q) =>
							q.eq("documentId", document._id),
						)
						.order("desc")
						.collect(),
					documentReading(ctx, document),
				]);
				return toDocumentView(document, sources, obras, reading);
			}),
		);
	},
});

export const listSourceStates = query({
	args: {},
	handler: async (ctx) => {
		const userId = await requireUserId(ctx);
		const sources = await ctx.db
			.query("readingSources")
			.withIndex("by_user_sourceKey", (q) => q.eq("userId", userId))
			.collect();
		return sources
			.filter((source) => source.status !== "missing")
			.map(({ userId: _userId, ...source }) => source);
	},
});

export const getDocument = query({
	args: { id: v.id("readingDocuments") },
	handler: async (ctx, { id }) => {
		const userId = await requireUserId(ctx);
		const document = await ctx.db.get(id);
		if (!document || document.userId !== userId) return null;

		const [progressRows, annotationRows, sourceRows] = await Promise.all([
			ctx.db
				.query("readingProgress")
				.withIndex("by_document_device", (q) => q.eq("documentId", id))
				.collect(),
			ctx.db
				.query("readingAnnotations")
				.withIndex("by_document_sourceKey", (q) => q.eq("documentId", id))
				.order("asc")
				.collect(),
			ctx.db
				.query("readingSources")
				.withIndex("by_document_updatedAt", (q) => q.eq("documentId", id))
				.order("desc")
				.collect(),
		]);

		return {
			document: toDocumentView(document, sourceRows, []),
			progress: progressRows.map(
				({ userId: _progressUserId, ...progress }) => progress,
			),
			annotations: annotationRows.map(
				({ userId: _annotationUserId, ...annotation }) => ({
					...annotation,
					text:
						annotation.curatedText ??
						annotation.originalText ??
						annotation.text,
				}),
			),
			sources: sourceRows.map(({ userId: _sourceUserId, ...source }) => source),
		};
	},
});

export const listAnnotations = query({
	args: {
		status: v.optional(readingAnnotationStatusValidator),
		limit: v.optional(v.number()),
	},
	handler: async (ctx, { status, limit }) => {
		const userId = await requireUserId(ctx);
		const take = normalizeLimit(limit);
		const rows = status
			? await ctx.db
					.query("readingAnnotations")
					.withIndex("by_user_status_updatedAt", (q) =>
						q.eq("userId", userId).eq("status", status),
					)
					.order("desc")
					.take(take)
			: await ctx.db
					.query("readingAnnotations")
					.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
					.order("desc")
					.take(take);

		return withDocuments(ctx, rows);
	},
});

export const getAnnotationContextSource = query({
	args: { id: v.id("readingAnnotations") },
	handler: async (ctx, { id }) => {
		const userId = await requireUserId(ctx);
		const annotation = await ctx.db.get(id);
		if (!annotation || annotation.userId !== userId) return null;
		const document = await ctx.db.get(annotation.documentId);
		if (!document || document.userId !== userId) return null;
		const source = annotation.sourceId
			? await ctx.db.get(annotation.sourceId)
			: null;
		return {
			format: document.format,
			sourcePath: source?.sourcePath ?? document.sourcePath,
			text: annotation.originalText ?? annotation.text,
			chapter: annotation.chapter,
		};
	},
});

export const listSyncRuns = query({
	args: { limit: v.optional(v.number()) },
	handler: async (ctx, { limit }) => {
		const userId = await requireUserId(ctx);
		const rows = await ctx.db
			.query("readingSyncRuns")
			.withIndex("by_user_startedAt", (q) => q.eq("userId", userId))
			.order("desc")
			.take(normalizeLimit(limit));
		return rows.map(({ userId: _userId, ...run }) => run);
	},
});

export const upsertDocument = mutation({
	args: { document: readingDocumentInputValidator },
	handler: async (ctx, { document: input }) => {
		const userId = await requireUserId(ctx);
		return upsertDocumentForUser(ctx, userId, input);
	},
});

export const projectDocumentProgress = mutation({
	args: { id: v.id("readingDocuments") },
	handler: async (ctx, { id }) => {
		const userId = await requireUserId(ctx);
		const document = await ctx.db.get(id);
		if (!document || document.userId !== userId) {
			throw new Error("Documento de lectura no encontrado.");
		}
		await projectProgressForDocument(ctx, document, Date.now());
		return id;
	},
});

export const linkDocument = mutation({
	args: {
		id: v.id("readingDocuments"),
		obraId: v.union(v.id("obras"), v.null()),
	},
	handler: async (ctx, { id, obraId }) => {
		const userId = await requireUserId(ctx);
		const document = await ctx.db.get(id);
		if (!document || document.userId !== userId) {
			throw new Error("Documento de lectura no encontrado.");
		}
		if (obraId !== null) {
			const obra = await ctx.db.get(obraId);
			if (!obra || obra.userId !== userId)
				throw new Error("Obra no encontrada.");
		}

		await ctx.db.patch(id, {
			obraId: obraId ?? undefined,
			autoLinkDisabled: obraId === null ? true : undefined,
			updatedAt: Date.now(),
		});
		if (document.obraId && document.obraId !== obraId) {
			await clearReadingProjection(ctx, document.obraId, id);
		}
		const linkedDocument = await ctx.db.get(id);
		if (linkedDocument?.obraId) {
			await projectProgressForDocument(ctx, linkedDocument, Date.now(), {
				linking: true,
			});
		}
		return id;
	},
});

// Enlaza los documentos cuyo libro ya está en la biblioteca, proyecta su progreso y completa páginas pendientes.
export const autoLinkDocuments = mutation({
	args: {},
	handler: async (ctx) => {
		const userId = await requireUserId(ctx);
		const [documents, obras] = await Promise.all([
			ctx.db
				.query("readingDocuments")
				.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
				.collect(),
			ctx.db
				.query("obras")
				.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
				.collect(),
		]);
		// Los archivos sin cambios no pasan por upsertDocument. Completa sus resúmenes por lotes.
		for (const document of documents
			.filter((row) => !row.reading)
			.slice(0, 5)) {
			await ctx.db.patch(document._id, {
				reading: await documentReading(ctx, document),
			});
		}
		const taken = new Set(documents.map((document) => document.obraId));
		const obraById = new Map(obras.map((obra) => [obra._id, obra]));
		let linked = 0;
		for (const document of documents) {
			if (document.obraId) {
				const obra = obraById.get(document.obraId);
				if (obra && lacksReadingPages(obra)) {
					await projectProgressForDocument(ctx, document, Date.now());
				}
				continue;
			}
			if (document.autoLinkDisabled) continue;
			const obraId = findObraMatch(document, obras)?._id;
			// Dos copias del mismo libro se pisarían el progreso: la segunda se enlaza a mano.
			if (!obraId || taken.has(obraId)) continue;
			taken.add(obraId);
			const now = Date.now();
			await ctx.db.patch(document._id, { obraId, updatedAt: now });
			await projectProgressForDocument(ctx, { ...document, obraId }, now, {
				linking: true,
			});
			linked += 1;
		}
		return { linked };
	},
});

// Los subrayados de la biblioteca: todos los importados salvo los que la persona ocultó.
export const listHighlights = query({
	args: {},
	handler: async (ctx) => {
		const userId = await requireUserId(ctx);
		const rows = await ctx.db
			.query("readingAnnotations")
			.withIndex("by_user_updatedAt", (q) => q.eq("userId", userId))
			.order("desc")
			.collect();
		return withDocuments(
			ctx,
			rows.filter(
				(row) => row.status !== "ignored" && row.status !== "discarded",
			),
		);
	},
});

export const setAnnotationStatus = mutation({
	args: {
		id: v.id("readingAnnotations"),
		status: readingAnnotationStatusValidator,
	},
	handler: async (ctx, { id, status }) => {
		const userId = await requireUserId(ctx);
		const annotation = await getOwnedAnnotation(ctx, id, userId);
		const now = Date.now();
		const patch: Partial<Doc<"readingAnnotations">> = {
			status,
			updatedAt: now,
		};
		if (status === "kept") {
			patch.curatedText =
				annotation.curatedText ?? annotation.originalText ?? annotation.text;
			patch.curatedAt ??= annotation.curatedAt ?? now;
		}
		await ctx.db.patch(id, patch);
		return id;
	},
});

export const updateAnnotationCuration = mutation({
	args: {
		id: v.id("readingAnnotations"),
		curatedText: v.string(),
		comment: v.string(),
	},
	handler: async (ctx, { id, curatedText, comment }) => {
		const userId = await requireUserId(ctx);
		await getOwnedAnnotation(ctx, id, userId);
		const now = Date.now();
		await ctx.db.patch(id, {
			status: "kept",
			curatedText: curatedText.trim() || undefined,
			curatedAt: now,
			comment: comment.trim() || undefined,
			updatedAt: now,
		});
		return id;
	},
});

export const updateAnnotationComment = mutation({
	args: { id: v.id("readingAnnotations"), comment: v.string() },
	handler: async (ctx, { id, comment }) => {
		const userId = await requireUserId(ctx);
		await getOwnedAnnotation(ctx, id, userId);
		await ctx.db.patch(id, {
			comment: comment.trim() || undefined,
			updatedAt: Date.now(),
		});
		return id;
	},
});

export const markMissingSources = mutation({
	args: { sourceKeys: v.array(v.string()) },
	handler: async (ctx, { sourceKeys }) => {
		const userId = await requireUserId(ctx);
		return markMissingSourcesForUser(ctx, userId, sourceKeys);
	},
});

export const markSourceErrors = mutation({
	args: { errors: v.array(readingSyncErrorValidator) },
	handler: async (ctx, { errors }) => {
		const userId = await requireUserId(ctx);
		return markSourceErrorsForUser(ctx, userId, errors);
	},
});

export const beginSyncRun = mutation({
	args: { trigger: v.union(v.literal("manual"), v.literal("automatic")) },
	handler: async (ctx, { trigger }) => {
		const userId = await requireUserId(ctx);
		const now = Date.now();
		return await ctx.db.insert("readingSyncRuns", {
			userId,
			trigger,
			status: "running",
			startedAt: now,
			processedDocuments: 0,
			changedDocuments: 0,
			skippedFiles: 0,
			errors: [],
		});
	},
});

export const finishSyncRun = mutation({
	args: {
		id: v.id("readingSyncRuns"),
		status: v.union(
			v.literal("completed"),
			v.literal("partial"),
			v.literal("failed"),
		),
		processedDocuments: v.number(),
		changedDocuments: v.number(),
		skippedFiles: v.number(),
		errors: v.array(readingSyncErrorValidator),
	},
	handler: async (ctx, input) => {
		const userId = await requireUserId(ctx);
		const run = await ctx.db.get(input.id);
		if (!run || run.userId !== userId)
			throw new Error("Ejecución de sync no encontrada.");
		const { id: _id, ...patch } = input;
		await ctx.db.patch(_id, { ...patch, finishedAt: Date.now() });
		return input.id;
	},
});

function withDocuments(ctx: QueryCtx, rows: Doc<"readingAnnotations">[]) {
	return Promise.all(
		rows.map(async ({ userId: _userId, ...annotation }) => {
			const document = await ctx.db.get(annotation.documentId);
			return {
				annotation: {
					...annotation,
					text:
						annotation.curatedText ??
						annotation.originalText ??
						annotation.text,
				},
				document: document
					? {
							id: document._id,
							title: document.title,
							obraId: document.obraId,
							sourceKey: document.sourceKey,
							format: document.format,
						}
					: null,
			};
		}),
	);
}

async function upsertDocumentForUser(
	ctx: MutationCtx,
	userId: Id<"users">,
	input: {
		sourceKey: string;
		sourcePath: string;
		title: string;
		format: "epub" | "pdf" | "other";
		documentKey?: string;
		author?: string;
		fileHash?: string;
		fileModifiedAt?: number;
		sidecarModifiedAt?: number;
		annotationsComplete?: boolean;
		progress: Array<{
			deviceId: string;
			deviceLabel?: string;
			filePath?: string;
			page?: number;
			percent?: number;
			maxPercent?: number;
			totalPages?: number;
			revision?: number;
			sourceTimestamp?: number;
			locator?: string;
			completionStatus?: "complete" | "in-progress";
		}>;
		annotations: Array<{
			sourceKey: string;
			text: string;
			note?: string;
			chapter?: string;
			color?: string;
			page?: string;
			pageNumber?: number;
			positionStart?: string;
			positionEnd?: string;
			capturedAt?: string;
			updatedAtSource?: string;
			deviceId?: string;
			deviceLabel?: string;
		}>;
	},
) {
	const now = Date.now();
	const documentKey = input.documentKey ?? input.fileHash ?? input.sourceKey;
	const existing = await findDocument(ctx, userId, documentKey, input);
	const documentId =
		existing?._id ??
		(await ctx.db.insert("readingDocuments", {
			userId,
			sourceKey: input.sourceKey,
			sourcePath: input.sourcePath,
			title: input.title.trim(),
			format: input.format,
			documentKey,
			author: input.author?.trim() || undefined,
			fileHash: input.fileHash,
			fileModifiedAt: input.fileModifiedAt,
			sidecarModifiedAt: input.sidecarModifiedAt,
			lastSyncedAt: now,
			createdAt: now,
			updatedAt: now,
		}));

	if (existing) {
		await ctx.db.patch(existing._id, {
			sourceKey: existing.sourceKey || input.sourceKey,
			sourcePath: input.sourcePath,
			title: input.title.trim(),
			format: input.format,
			documentKey,
			author: input.author?.trim() || existing.author,
			fileHash: input.fileHash,
			fileModifiedAt: input.fileModifiedAt,
			sidecarModifiedAt: input.sidecarModifiedAt,
			lastSyncedAt: now,
			updatedAt: now,
		});
	}

	let source = await ctx.db
		.query("readingSources")
		.withIndex("by_user_sourceKey", (q) =>
			q.eq("userId", userId).eq("sourceKey", input.sourceKey),
		)
		.unique();
	if (source && source.documentId !== documentId) {
		throw new Error("La ruta de lectura ya pertenece a otro documento.");
	}
	if (!source) {
		const sourceId = await ctx.db.insert("readingSources", {
			userId,
			documentId,
			sourceKey: input.sourceKey,
			sourcePath: input.sourcePath,
			fileHash: input.fileHash,
			fileModifiedAt: input.fileModifiedAt,
			sidecarModifiedAt: input.sidecarModifiedAt,
			status: "active",
			lastSeenAt: now,
			lastProcessedAt: now,
			createdAt: now,
			updatedAt: now,
		});
		source = await ctx.db.get(sourceId);
	} else {
		await ctx.db.patch(source._id, {
			sourcePath: input.sourcePath,
			fileHash: input.fileHash,
			fileModifiedAt: input.fileModifiedAt,
			sidecarModifiedAt: input.sidecarModifiedAt,
			status: "active",
			lastSeenAt: now,
			lastProcessedAt: now,
			lastError: undefined,
			updatedAt: now,
		});
		source = await ctx.db.get(source._id);
	}
	if (!source) throw new Error("No se pudo guardar la fuente de lectura.");

	let importedProgress = 0;
	await mapWithConcurrency(input.progress, 1, async (progress) => {
		const current = await findProgress(
			ctx,
			documentId,
			source._id,
			progress.deviceId,
		);
		if (current && compareProgressSource(progress, current) < 0) return;
		const maxPercent = Math.max(
			current?.maxPercent ?? 0,
			current?.percent ?? 0,
			progress.maxPercent ?? 0,
			progress.percent ?? 0,
		);
		const fields = {
			userId,
			documentId,
			sourceId: source._id,
			...progress,
			maxPercent,
			updatedAt: now,
		};
		if (current) await ctx.db.patch(current._id, fields);
		else await ctx.db.insert("readingProgress", { ...fields, createdAt: now });
		importedProgress += 1;
	});

	const matchedAnnotationIds = new Set<Id<"readingAnnotations">>();
	let importedAnnotations = 0;
	const existingAnnotations = await ctx.db
		.query("readingAnnotations")
		.withIndex("by_document_sourceKey", (q) => q.eq("documentId", documentId))
		.collect();
	const incomingAnnotations = input.annotations.flatMap((annotation, index) => {
		const text = annotation.text.trim();
		if (!text) return [];
		return [
			{
				annotation,
				text,
				index,
				sourceFingerprint: buildAnnotationIdentity(annotation, index),
			},
		];
	});
	const matches = matchAnnotationRows(
		existingAnnotations,
		incomingAnnotations.map(({ annotation, sourceFingerprint }) => ({
			sourceKey: annotation.sourceKey,
			sourceFingerprint,
		})),
	);
	await Promise.all(
		incomingAnnotations.map(
			async ({ annotation, text, index, sourceFingerprint }, position) => {
				const current = matches[position];
				if (current) matchedAnnotationIds.add(current._id);
				const possibleDuplicateOf = current
					? current.possibleDuplicateOf
					: existingAnnotations.find(
							(candidate) =>
								isPossibleDuplicate(
									candidate.originalText ?? candidate.text,
									text,
								) && candidate.sourceFingerprint !== sourceFingerprint,
						)?._id;
				const fields = {
					userId,
					documentId,
					sourceId: source._id,
					sourceKey: annotation.sourceKey,
					sourceFingerprint,
					sourceIndex: index,
					sourceCreatedAt: annotation.capturedAt,
					text,
					originalText: text,
					note: annotation.note,
					chapter: annotation.chapter,
					color: annotation.color,
					page: annotation.page,
					pageNumber: annotation.pageNumber,
					positionStart: annotation.positionStart,
					positionEnd: annotation.positionEnd,
					capturedAt: annotation.capturedAt,
					updatedAtSource: annotation.updatedAtSource,
					deviceId: annotation.deviceId,
					deviceLabel: annotation.deviceLabel,
					sourceStatus: "active" as const,
					sourceMissingAt: undefined,
					possibleDuplicateOf,
					updatedAt: now,
				};
				if (current) await ctx.db.patch(current._id, fields);
				else {
					await ctx.db.insert("readingAnnotations", {
						...fields,
						status: "unprocessed",
						createdAt: now,
					});
				}
				importedAnnotations += 1;
			},
		),
	);

	if (input.annotationsComplete) {
		await Promise.all(
			existingAnnotations.map(async (annotation) => {
				if (annotation.sourceId !== source._id) return;
				if (matchedAnnotationIds.has(annotation._id)) return;
				await ctx.db.patch(annotation._id, {
					sourceStatus: "missing",
					sourceMissingAt: now,
					updatedAt: now,
				});
			}),
		);
	}

	const updatedDocument = await ctx.db.get(documentId);
	if (updatedDocument) {
		await projectProgressForDocument(ctx, updatedDocument, now);
	}
	return {
		documentId,
		sourceId: source._id,
		importedProgress,
		importedAnnotations,
		changedDocuments: 1,
	};
}

async function findDocument(
	ctx: MutationCtx,
	userId: Id<"users">,
	documentKey: string,
	input: { sourceKey: string; fileHash?: string },
) {
	const byKey = await ctx.db
		.query("readingDocuments")
		.withIndex("by_user_documentKey", (q) =>
			q.eq("userId", userId).eq("documentKey", documentKey),
		)
		.unique();
	if (byKey) return byKey;
	if (input.fileHash) {
		const byHash = await ctx.db
			.query("readingDocuments")
			.withIndex("by_user_fileHash", (q) =>
				q.eq("userId", userId).eq("fileHash", input.fileHash),
			)
			.unique();
		if (byHash) return byHash;
	}
	return await ctx.db
		.query("readingDocuments")
		.withIndex("by_user_sourceKey", (q) =>
			q.eq("userId", userId).eq("sourceKey", input.sourceKey),
		)
		.unique();
}

async function findProgress(
	ctx: MutationCtx,
	documentId: Id<"readingDocuments">,
	sourceId: Id<"readingSources">,
	deviceId: string,
) {
	const rows = await ctx.db
		.query("readingProgress")
		.withIndex("by_document_device", (q) =>
			q.eq("documentId", documentId).eq("deviceId", deviceId),
		)
		.collect();
	return (
		rows.find((row) => row.sourceId === sourceId) ??
		rows.find((row) => !row.sourceId)
	);
}

async function markMissingSourcesForUser(
	ctx: MutationCtx,
	userId: Id<"users">,
	sourceKeys: string[],
) {
	const observed = new Set(sourceKeys);
	const sources = await ctx.db
		.query("readingSources")
		.withIndex("by_user_sourceKey", (q) => q.eq("userId", userId))
		.collect();
	const now = Date.now();
	let marked = 0;
	await Promise.all(
		sources.map(async (source) => {
			if (source.status === "missing") return;
			if (observed.has(source.sourceKey)) return;
			await ctx.db.patch(source._id, {
				status: "missing",
				updatedAt: now,
			});
			const annotations = await ctx.db
				.query("readingAnnotations")
				.withIndex("by_document_sourceKey", (q) =>
					q.eq("documentId", source.documentId),
				)
				.collect();
			await Promise.all(
				annotations.map(async (annotation) => {
					if (annotation.sourceId !== source._id) return;
					await ctx.db.patch(annotation._id, {
						sourceStatus: "missing",
						sourceMissingAt: now,
						updatedAt: now,
					});
				}),
			);
			marked += 1;
		}),
	);
	return { marked };
}

async function markSourceErrorsForUser(
	ctx: MutationCtx,
	userId: Id<"users">,
	errors: Array<{ path: string; message: string }>,
) {
	const now = Date.now();
	let marked = 0;
	await mapWithConcurrency(errors, 1, async (error) => {
		if (!error.path) return;
		const source = await ctx.db
			.query("readingSources")
			.withIndex("by_user_sourceKey", (q) =>
				q.eq("userId", userId).eq("sourceKey", error.path),
			)
			.unique();
		if (!source) return;
		await ctx.db.patch(source._id, {
			status: "error",
			lastError: error.message,
			updatedAt: now,
		});
		marked += 1;
	});
	return { marked };
}

// Lo que se sabe de la lectura de un documento: avance y fechas.
async function loadReading(ctx: QueryCtx, documentId: Id<"readingDocuments">) {
	const [progressRows, annotations] = await Promise.all([
		ctx.db
			.query("readingProgress")
			.withIndex("by_document_device", (q) => q.eq("documentId", documentId))
			.collect(),
		ctx.db
			.query("readingAnnotations")
			.withIndex("by_document_sourceKey", (q) => q.eq("documentId", documentId))
			.collect(),
	]);
	const selection = selectCanonicalProgress(progressRows);
	const dates = readingDates({
		highlightedAt: annotations.map((annotation) => annotation.capturedAt),
		completed: selection.completionStatus === "complete",
		completedOn: progressRows
			.map((row) => row.completedOn)
			.filter((day) => day !== undefined)
			.sort()
			.at(-1),
	});
	return { selection, dates };
}

function summarizeReading({
	dates,
	selection,
}: Awaited<ReturnType<typeof loadReading>>) {
	return {
		...dates,
		percent: selection.maxPercent ?? selection.currentPercent,
		completed: selection.completionStatus === "complete",
	};
}

// Los documentos anteriores al resumen siguen mostrando sus fechas hasta la próxima sincronización.
async function documentReading(
	ctx: QueryCtx,
	document: Doc<"readingDocuments">,
) {
	return (
		document.reading ?? summarizeReading(await loadReading(ctx, document._id))
	);
}

async function projectProgressForDocument(
	ctx: MutationCtx,
	document: Doc<"readingDocuments">,
	now: number,
	{ linking = false }: { linking?: boolean } = {},
) {
	const reading = await loadReading(ctx, document._id);
	const summary = summarizeReading(reading);
	if (!document.reading || replacementChanged(document.reading, summary)) {
		await ctx.db.patch(document._id, { reading: summary });
	}
	if (!document.obraId) return;
	const obra = await ctx.db.get(document.obraId);
	if (!obra || obra.userId !== document.userId) return;
	const { selection, dates } = reading;
	if (
		selection.currentPercent === undefined &&
		selection.maxPercent === undefined &&
		selection.completionStatus === undefined &&
		!linking
	) {
		return;
	}

	const patch = decideObraProgressPatch({
		obra,
		documentId: document._id,
		currentPercent: selection.currentPercent,
		maxPercent: selection.maxPercent,
		completionStatus: selection.completionStatus,
		sourceTimestamp: selection.selected?.sourceTimestamp,
		revision: selection.selected?.revision,
		dates,
		linking,
		now,
	});
	await ctx.db.patch(obra._id, patch);
}

async function clearReadingProjection(
	ctx: MutationCtx,
	obraId: Id<"obras">,
	documentId: Id<"readingDocuments">,
) {
	const obra = await ctx.db.get(obraId);
	if (!obra || obra.readingDocumentId !== documentId) return;
	await ctx.db.patch(obraId, {
		readingDocumentId: undefined,
		readingProgressPercent: undefined,
		readingCurrentPercent: undefined,
		readingProgressUpdatedAt: undefined,
		readingProgressSourceTimestamp: undefined,
		readingProgressRevision: undefined,
		readingProgressStatus: undefined,
		readingRereadSuggestedAt: undefined,
		updatedAt: Date.now(),
	});
}

function toDocumentView(
	document: Doc<"readingDocuments">,
	sources: Doc<"readingSources">[],
	obras: Doc<"obras">[],
	reading?: Doc<"readingDocuments">["reading"],
) {
	const match = document.obraId ? undefined : findObraMatch(document, obras);
	const suggestion = match && { id: match._id, title: match.title };
	return {
		_id: document._id,
		id: document._id,
		sourceKey: document.sourceKey,
		sourcePath: document.sourcePath,
		title: document.title,
		author: document.author,
		format: document.format,
		documentKey: document.documentKey ?? document.fileHash,
		fileHash: document.fileHash,
		fileModifiedAt: document.fileModifiedAt,
		sidecarModifiedAt: document.sidecarModifiedAt,
		obraId: document.obraId,
		suggestion,
		reading,
		createdAt: document.createdAt,
		updatedAt: document.updatedAt,
		sources: sources.map(({ userId: _userId, ...source }) => source),
	};
}

async function getOwnedAnnotation(
	ctx: MutationCtx,
	id: Id<"readingAnnotations">,
	userId: Id<"users">,
) {
	const annotation = await ctx.db.get(id);
	if (!annotation || annotation.userId !== userId) {
		throw new Error("Anotación de lectura no encontrada.");
	}
	return annotation;
}

function normalizeLimit(value: number | undefined) {
	if (!value || !Number.isFinite(value)) return DEFAULT_LIMIT;
	return Math.min(MAX_LIMIT, Math.max(1, Math.floor(value)));
}

async function requireUserId(ctx: QueryCtx | MutationCtx) {
	return requireIntegrationOwner(ctx);
}
