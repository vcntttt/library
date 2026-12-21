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
		<div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
			<ObraBackButton />

			<div className="flex flex-wrap items-center gap-2">
				{obra.readingUrl && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="h-10 gap-2 rounded-none border-border hover:border-primary hover:text-primary"
						onClick={() => onOpenReadingLink(obra.readingUrl ?? "")}
					>
						<ExternalLink className="h-4 w-4" />
						Ir a leer
					</Button>
				)}
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="h-10 gap-2 rounded-none border-border hover:border-primary hover:text-primary"
					onClick={onEdit}
				>
					<Pencil className="h-4 w-4" />
					Editar
				</Button>
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="h-10 gap-2 rounded-none border-border hover:border-destructive hover:text-destructive"
					onClick={onDelete}
				>
					<Trash2 className="h-4 w-4" />
					Eliminar
				</Button>
			</div>
		</div>
	);
}
