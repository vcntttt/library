import { Link } from "@tanstack/react-router";
import {
	BookOpen,
	CheckCheck,
	CircleDot,
	Copy,
	ExternalLink,
	FolderOpen,
	Link2,
	MessageSquareText,
	MonitorPlay,
	Pencil,
	Plus,
	Trash2,
} from "lucide-react";
import type { ReactElement } from "react";
import { useObraActions } from "@/components/obra-actions";
import { statusDots } from "@/components/status-tokens";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { copyText } from "@/lib/clipboard";
import { getKoreaderUrl } from "@/lib/koreader";
import {
	allStatuses,
	getNextUnit,
	getUpToDatePatch,
} from "@/lib/obra-tracking";
import { getStatusLabel } from "@/lib/status";
import type { Obra, ObraStatus } from "@/lib/types";
import { normalizeReadingUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

interface ObraContextMenuProps {
	obra: Obra;
	/** El elemento que abre el menú: la fila, la tarjeta o la ficha. */
	children: ReactElement;
	/** `page` cuando el elemento es la ficha completa: no ofrece abrirla y cede los enlaces al navegador. */
	scope?: "element" | "page";
}

export function ObraContextMenu({
	obra,
	children,
	scope,
}: ObraContextMenuProps) {
	return (
		<ContextMenu>
			<ContextMenuTrigger scope={scope} render={children} />
			<ContextMenuContent>
				<ObraMenuItems obra={obra} canOpen={scope !== "page"} />
			</ContextMenuContent>
		</ContextMenu>
	);
}

function ObraMenuItems({ obra, canOpen }: { obra: Obra; canOpen: boolean }) {
	const actions = useObraActions();
	const readingUrl = normalizeReadingUrl(obra.readingUrl);
	const koreaderUrl = getKoreaderUrl(obra.readingFile);
	const nextUnit = getNextUnit(obra);
	const upToDatePatch = getUpToDatePatch(obra);
	const path = `/obra/${obra.id}`;

	return (
		<>
			{canOpen && (
				<>
					<DropdownMenuItem
						render={<Link to="/obra/$obraId" params={{ obraId: obra.id }} />}
					>
						<FolderOpen />
						Abrir
					</DropdownMenuItem>
					<DropdownMenuItem
						onClick={() => window.open(path, "_blank", "noopener")}
					>
						<ExternalLink />
						Abrir en pestaña nueva
					</DropdownMenuItem>
				</>
			)}
			{readingUrl && (
				<DropdownMenuItem
					onClick={() => window.open(readingUrl, "_blank", "noopener")}
				>
					<BookOpen />
					Ir a leer
				</DropdownMenuItem>
			)}
			{koreaderUrl && (
				<DropdownMenuItem onClick={() => window.location.assign(koreaderUrl)}>
					<BookOpen />
					Abrir en KOReader
				</DropdownMenuItem>
			)}
			{obra.jellyfinUrl && (
				<DropdownMenuItem
					onClick={() => window.open(obra.jellyfinUrl, "_blank", "noopener")}
				>
					<MonitorPlay />
					Abrir en Jellyfin
				</DropdownMenuItem>
			)}
			{(canOpen || readingUrl || koreaderUrl || obra.jellyfinUrl) && (
				<DropdownMenuSeparator />
			)}

			<DropdownMenuSub>
				<DropdownMenuSubTrigger>
					<CircleDot />
					Estado
				</DropdownMenuSubTrigger>
				<DropdownMenuSubContent className="min-w-44">
					<DropdownMenuRadioGroup
						value={obra.status}
						onValueChange={(status: ObraStatus) =>
							void actions.changeStatus(obra, status)
						}
					>
						{allStatuses.map((status) => (
							<DropdownMenuRadioItem key={status} value={status} closeOnClick>
								<span
									className={cn("mx-1 size-2 rounded-full", statusDots[status])}
								/>
								{getStatusLabel(status, obra.type)}
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
				</DropdownMenuSubContent>
			</DropdownMenuSub>
			{nextUnit && (
				<DropdownMenuItem
					onClick={() =>
						void actions.saveTracking(obra, nextUnit.patch, "Progreso guardado")
					}
				>
					<Plus />
					{nextUnit.label}
				</DropdownMenuItem>
			)}
			{upToDatePatch && (
				<DropdownMenuItem
					onClick={() =>
						void actions.saveTracking(obra, upToDatePatch, "Quedó al día")
					}
				>
					<CheckCheck />
					Marcar al día
				</DropdownMenuItem>
			)}
			{obra.status === "finished" && (
				<DropdownMenuItem onClick={() => actions.openReview(obra)}>
					<MessageSquareText />
					{obra.review ? "Editar reseña" : "Escribir reseña"}
				</DropdownMenuItem>
			)}
			<DropdownMenuItem onClick={() => actions.openEdit(obra.id)}>
				<Pencil />
				Editar
			</DropdownMenuItem>

			<DropdownMenuSeparator />
			<DropdownMenuItem
				onClick={() => void copyText(obra.title, "Título copiado")}
			>
				<Copy />
				Copiar título
			</DropdownMenuItem>
			<DropdownMenuItem
				onClick={() =>
					void copyText(window.location.origin + path, "Enlace copiado")
				}
			>
				<Link2 />
				Copiar enlace
			</DropdownMenuItem>

			<DropdownMenuSeparator />
			<DropdownMenuItem
				variant="destructive"
				onClick={() => actions.requestDelete(obra)}
			>
				<Trash2 />
				Eliminar…
			</DropdownMenuItem>
		</>
	);
}
