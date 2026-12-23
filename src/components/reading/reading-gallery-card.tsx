import { Copy, EyeOff, MoreHorizontal, PanelRightOpen } from "lucide-react";
import { ActionContextMenu } from "@/components/action-context-menu";
import type { GalleryEntry } from "@/components/reading/reading-gallery-model";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { copyText } from "@/lib/clipboard";

interface AnnotationCardProps {
	entry: GalleryEntry;
	obraTitles: ReadonlyMap<string, string>;
	isUpdating: boolean;
	onOpen: () => void;
	onHide: () => void;
}

// Tarjeta de la galería. El cuerpo abre el detalle; el menú la oculta.
export function AnnotationCard({
	entry: { annotation, document },
	obraTitles,
	isUpdating,
	onOpen,
	onHide,
}: AnnotationCardProps) {
	return (
		<ActionContextMenu
			actions={[
				{ label: "Abrir detalle", icon: PanelRightOpen, onSelect: onOpen },
				{
					label: "Copiar pasaje",
					icon: Copy,
					onSelect: () => void copyText(annotation.text, "Pasaje copiado"),
				},
				{
					label: "Ocultar",
					icon: EyeOff,
					disabled: isUpdating,
					onSelect: onHide,
				},
			]}
		>
			<article className="relative flex h-72 flex-col gap-3 overflow-hidden border border-border bg-card p-5 transition-colors hover:border-primary/60">
				<button
					type="button"
					className="flex min-h-0 flex-1 flex-col gap-5 pr-8 text-left"
					onClick={onOpen}
				>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div>
							<p className="line-clamp-2 text-xs text-muted-foreground">
								{(document?.obraId && obraTitles.get(document.obraId)) ||
									document?.title ||
									"Documento sin título"}
							</p>
						</div>
						<div className="text-xs text-muted-foreground">
							{annotation.pageNumber ? `p. ${annotation.pageNumber}` : ""}
						</div>
					</div>
					<blockquote className="flex-1 overflow-hidden border-l-2 border-primary pl-4 font-serif text-base leading-relaxed">
						<span
							className={
								annotation.note || annotation.comment
									? "line-clamp-3"
									: "line-clamp-5"
							}
						>
							{annotation.text}
						</span>
					</blockquote>
					{annotation.note && (
						<p className="line-clamp-1 text-sm text-muted-foreground">
							Nota: {annotation.note}
						</p>
					)}
					{annotation.comment && (
						<p className="line-clamp-1 text-sm text-muted-foreground">
							Tu comentario: {annotation.comment}
						</p>
					)}
				</button>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								className="absolute top-3 right-3 rounded-none"
							/>
						}
					>
						<MoreHorizontal />
						<span className="sr-only">Acciones de la anotación</span>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem disabled={isUpdating} onClick={onHide}>
							Ocultar
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</article>
		</ActionContextMenu>
	);
}
