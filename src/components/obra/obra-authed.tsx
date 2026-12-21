import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { Link } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { ObraActionBar } from "@/components/obra/obra-action-bar";
import { ObraDetailView } from "@/components/obra/obra-detail-view";
import { ObraPageSkeleton } from "@/components/obra/obra-page-skeleton";
import { useObraActions } from "@/components/obra-actions";
import { ObraContextMenu } from "@/components/obra-context-menu";
import { isMetadataOngoing, isObraUpToDate } from "@/lib/metadata/format";
import { buildTechnicalItems } from "@/lib/obra-detail-items";
import { obraFromDoc } from "@/lib/obras";
import { getProgressUnitLabel } from "@/lib/progress";
import type { ObraId } from "@/lib/types";
import { normalizeReadingUrl } from "@/lib/url";

export function ObraAuthed({ id }: { id: ObraId }) {
	const convexId = id as Id<"obras">;
	const doc = useQuery(convexApi.obras.get, { id: convexId });
	const { openEdit, requestDelete } = useObraActions();

	if (doc === undefined) {
		return <ObraPageSkeleton />;
	}

	if (doc === null) {
		return (
			<div className="mx-auto max-w-6xl px-6 py-10">
				<div className="max-w-lg border border-border bg-card p-6 space-y-3">
					<p className="text-sm text-muted-foreground">Obra no encontrada.</p>
					<Link
						to="/biblioteca"
						className="text-sm underline underline-offset-3 text-primary"
					>
						Volver a la biblioteca
					</Link>
				</div>
			</div>
		);
	}

	const obra = obraFromDoc(doc);
	const progressUnitLabel = getProgressUnitLabel(obra);
	const metadata = obra.metadata;
	const showOngoingBadge =
		(obra.type === "series" || obra.type === "anime") &&
		isMetadataOngoing(metadata?.status);
	const showUpToDateBadge = isObraUpToDate(obra);
	const technicalItems = buildTechnicalItems(obra);

	const handleOpenReadingLink = (urlValue: string) => {
		const nextUrl = normalizeReadingUrl(urlValue);
		if (!nextUrl) return;
		window.open(nextUrl, "_blank", "noopener,noreferrer");
	};

	return (
		<ObraContextMenu obra={obra} scope="page">
			<div className="min-h-[calc(100vh-4rem)]">
				<div className="mx-auto max-w-6xl px-6 py-10 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
					<ObraActionBar
						obra={obra}
						onDelete={() => requestDelete(obra)}
						onEdit={() => openEdit(obra.id)}
						onOpenReadingLink={handleOpenReadingLink}
					/>

					<ObraDetailView
						obra={obra}
						progressUnitLabel={progressUnitLabel}
						showOngoingBadge={showOngoingBadge}
						showUpToDateBadge={showUpToDateBadge}
						technicalItems={technicalItems}
					/>
				</div>
			</div>
		</ObraContextMenu>
	);
}
