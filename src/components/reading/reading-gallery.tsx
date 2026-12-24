import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useAuthToken } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { Shuffle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AnnotationQuote } from "@/components/reading/reading-gallery-card";
import { AnnotationDetail } from "@/components/reading/reading-gallery-detail";
import {
	filterGalleryEntries,
	type GalleryEntry,
	shuffleEntries,
} from "@/components/reading/reading-gallery-model";
import { useHighlights } from "@/components/reading/use-highlights";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

// Cada tanda es su propio muro: pedir más no recoloca lo que ya se está leyendo.
const PAGE_SIZE = 24;

function toPages(entries: GalleryEntry[]) {
	const pages: GalleryEntry[][] = [];
	for (let start = 0; start < entries.length; start += PAGE_SIZE) {
		pages.push(entries.slice(start, start + PAGE_SIZE));
	}
	return pages;
}

export function ReadingGallery() {
	const { highlights, books } = useHighlights();
	const setStatus = useMutation(convexApi.reading.setAnnotationStatus);
	const authToken = useAuthToken();
	const [updatingAnnotationId, setUpdatingAnnotationId] =
		useState<Id<"readingAnnotations"> | null>(null);
	const [selectedAnnotationId, setSelectedAnnotationId] =
		useState<Id<"readingAnnotations"> | null>(null);
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedDocumentId, setSelectedDocumentId] = useState("all");
	const [shuffleSeed, setShuffleSeed] = useState(() => Date.now());
	const [pageCount, setPageCount] = useState(1);
	const selectedEntry =
		highlights?.find(
			({ annotation }) => annotation._id === selectedAnnotationId,
		) ?? null;
	const shuffled = useMemo(
		() => highlights && shuffleEntries(highlights, shuffleSeed),
		[highlights, shuffleSeed],
	);
	const filteredEntries = useMemo(
		() =>
			shuffled &&
			filterGalleryEntries(shuffled, {
				searchQuery,
				selectedDocumentId,
				books,
			}),
		[shuffled, books, searchQuery, selectedDocumentId],
	);
	const sortedBooks = useMemo(
		() =>
			[...books].sort(([, left], [, right]) =>
				left.title.localeCompare(right.title, "es"),
			),
		[books],
	);
	const remaining = (filteredEntries?.length ?? 0) - pageCount * PAGE_SIZE;

	const handleHide = async (id: Id<"readingAnnotations">) => {
		setUpdatingAnnotationId(id);
		try {
			await setStatus({ id, status: "ignored" });
			toast.success("Subrayado oculto", {
				action: {
					label: "Deshacer",
					onClick: () => {
						setStatus({ id, status: "kept" }).catch(() =>
							toast.error("No se pudo deshacer."),
						);
					},
				},
			});
		} catch {
			toast.error("No se pudo ocultar el subrayado.");
		} finally {
			setUpdatingAnnotationId(null);
		}
	};

	return (
		<section className="space-y-8">
			<div className="flex flex-wrap items-center gap-2">
				<Input
					type="search"
					value={searchQuery}
					onChange={(event) => {
						setSearchQuery(event.target.value);
						setPageCount(1);
					}}
					placeholder="Buscar en tus subrayados…"
					aria-label="Buscar en tus subrayados"
					className="min-w-48 flex-1 border-transparent bg-muted"
				/>
				<select
					value={selectedDocumentId}
					onChange={(event) => {
						setSelectedDocumentId(event.target.value);
						setPageCount(1);
					}}
					aria-label="Filtrar por libro"
					className="max-w-full rounded-md bg-muted px-3 py-2 text-sm sm:max-w-56"
				>
					<option value="all">Todos los libros</option>
					{sortedBooks.map(([documentId, book]) => (
						<option key={documentId} value={documentId}>
							{book.title}
						</option>
					))}
				</select>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="gap-1.5 text-xs"
					onClick={() => {
						setShuffleSeed(Date.now());
						setPageCount(1);
					}}
				>
					<Shuffle className="size-3.5" />
					Mezclar
				</Button>
			</div>

			{filteredEntries === undefined ? (
				<Skeleton className="h-40 w-full" />
			) : filteredEntries.length === 0 ? (
				<p className="py-6 text-sm text-muted-foreground">
					{highlights?.length === 0
						? "Todavía no hay subrayados. Aparecen solos al sincronizar KOReader."
						: "No hay subrayados que coincidan con estos filtros."}
				</p>
			) : (
				<div>
					{toPages(filteredEntries.slice(0, pageCount * PAGE_SIZE)).map(
						(page) => (
							<div
								key={page[0].annotation._id}
								className="gap-10 sm:columns-2 lg:columns-3"
							>
								{page.map((entry) => (
									<AnnotationQuote
										key={entry.annotation._id}
										entry={entry}
										bookTitle={
											books.get(entry.annotation.documentId)?.title ?? ""
										}
										isUpdating={updatingAnnotationId === entry.annotation._id}
										onOpen={() => setSelectedAnnotationId(entry.annotation._id)}
										onHide={() => void handleHide(entry.annotation._id)}
									/>
								))}
							</div>
						),
					)}
					{remaining > 0 && (
						<Button
							type="button"
							variant="ghost"
							className="mx-auto flex"
							onClick={() => setPageCount((count) => count + 1)}
						>
							Mostrar más ({remaining})
						</Button>
					)}
				</div>
			)}

			<Sheet
				open={selectedEntry !== null}
				onOpenChange={(open) => {
					if (!open) setSelectedAnnotationId(null);
				}}
			>
				<SheetContent className="h-dvh max-h-dvh w-full max-w-none overflow-hidden border-l-border bg-card p-0 sm:max-w-xl">
					{selectedEntry && (
						<AnnotationDetail
							key={selectedEntry.annotation._id}
							entry={selectedEntry}
							bookTitle={
								books.get(selectedEntry.annotation.documentId)?.title ?? ""
							}
							authToken={authToken}
						/>
					)}
				</SheetContent>
			</Sheet>
		</section>
	);
}
