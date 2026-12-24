import { Copy, EyeOff, PanelRightOpen } from "lucide-react";
import { ActionContextMenu } from "@/components/action-context-menu";
import type { GalleryEntry } from "@/components/reading/reading-gallery-model";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

interface AnnotationQuoteProps {
	entry: GalleryEntry;
	bookTitle: string;
	isUpdating: boolean;
	onOpen: () => void;
	onHide: () => void;
}

// Un subrayado de la galería, completo y sin caja. El pasaje abre el detalle.
export function AnnotationQuote({
	entry: { annotation },
	bookTitle,
	isUpdating,
	onOpen,
	onHide,
}: AnnotationQuoteProps) {
	const copy = () => void copyText(annotation.text, "Pasaje copiado");
	const actions = [
		{ label: "Copiar", onSelect: copy },
		{
			label: annotation.comment ? "Ver comentario" : "Comentar",
			onSelect: onOpen,
		},
		{ label: "Ocultar", onSelect: onHide, disabled: isUpdating },
	];

	return (
		<ActionContextMenu
			actions={[
				{ label: "Abrir detalle", icon: PanelRightOpen, onSelect: onOpen },
				{ label: "Copiar pasaje", icon: Copy, onSelect: copy },
				{
					label: "Ocultar",
					icon: EyeOff,
					disabled: isUpdating,
					onSelect: onHide,
				},
			]}
		>
			<figure className="group mb-9 break-inside-avoid">
				<button type="button" className="w-full text-left" onClick={onOpen}>
					<blockquote
						className={cn(
							"break-words font-serif text-pretty",
							annotation.text.length < 90
								? "text-2xl leading-snug"
								: annotation.text.length < 220
									? "text-lg leading-relaxed"
									: "text-base leading-relaxed",
						)}
					>
						{annotation.text}
					</blockquote>
				</button>
				<figcaption className="mt-2 text-xs text-muted-foreground">
					<span className="font-semibold text-primary">{bookTitle}</span>
					{annotation.pageNumber ? ` · p. ${annotation.pageNumber}` : ""}
				</figcaption>
				{annotation.note && (
					<p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
						Nota: {annotation.note}
					</p>
				)}
				{annotation.comment && (
					<p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
						Tu comentario: {annotation.comment}
					</p>
				)}
				<div className="mt-1 -ml-2.5 flex flex-wrap transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
					{actions.map(({ label, onSelect, disabled }) => (
						<Button
							key={label}
							type="button"
							variant="ghost"
							size="sm"
							className="text-xs text-muted-foreground"
							disabled={disabled}
							onClick={onSelect}
						>
							{label}
						</Button>
					))}
				</div>
			</figure>
		</ActionContextMenu>
	);
}
