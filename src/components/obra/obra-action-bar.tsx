import { ExternalLink, Pencil } from "lucide-react";
import { Trash2 } from "@/components/icons";
import { ObraBackButton } from "@/components/obra/obra-back-button";
import { Button } from "@/components/ui/button";
import type { Obra } from "@/lib/types";

export function ObraActionBar({
	obra,
	onDelete,
	onEdit,
	onOpenReadingLink,
}: {
	obra: Obra;
	onDelete: () => void;
	onEdit: () => void;
	onOpenReadingLink: (urlValue: string) => void;
}) {
	return (
		<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<ObraBackButton />

			<div className="flex flex-wrap items-center gap-2">
				{obra.readingUrl && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="h-9 gap-1.5 rounded-md border-border/70 bg-card text-xs font-medium hover:border-primary/50 hover:text-primary"
						onClick={() => onOpenReadingLink(obra.readingUrl ?? "")}
					>
						<ExternalLink className="size-3.5" />
						Ir a leer
					</Button>
				)}
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="h-9 gap-1.5 rounded-md border-border/70 bg-card text-xs font-medium hover:border-primary/50 hover:text-primary"
					onClick={onEdit}
				>
					<Pencil className="size-3.5" />
					Editar
				</Button>
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="h-9 gap-1.5 rounded-md border-border/70 bg-card text-xs font-medium hover:border-destructive/50 hover:text-destructive"
					onClick={onDelete}
				>
					<Trash2 className="size-3.5" />
					Eliminar
				</Button>
			</div>
		</div>
	);
}
