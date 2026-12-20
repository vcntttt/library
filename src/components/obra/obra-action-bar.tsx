import { ExternalLink, Pencil } from "lucide-react";
import { Trash2 } from "@/components/icons";
import { ObraBackButton } from "@/components/obra/obra-back-button";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Obra } from "@/lib/types";

export function ObraActionBar({
	obra,
	onDelete,
	onEdit,
	onOpenReadingLink,
}: {
	obra: Obra;
	onDelete: () => Promise<void>;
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
				<AlertDialog>
					<AlertDialogTrigger
						render={
							<Button
								variant="outline"
								size="sm"
								className="h-10 gap-2 rounded-none border-border hover:border-destructive hover:text-destructive"
							/>
						}
					>
						<Trash2 className="h-4 w-4" />
						Eliminar
					</AlertDialogTrigger>
					<AlertDialogContent className="rounded-none border-border bg-card">
						<AlertDialogHeader>
							<AlertDialogTitle className="font-serif">
								¿Eliminar obra?
							</AlertDialogTitle>
							<AlertDialogDescription>
								Esto no se puede deshacer.
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel className="rounded-none border-border">
								Cancelar
							</AlertDialogCancel>
							<AlertDialogAction
								onClick={onDelete}
								className="rounded-none bg-[#9A3B2E] hover:bg-[#9A3B2E]/90"
							>
								Eliminar
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</div>
		</div>
	);
}
