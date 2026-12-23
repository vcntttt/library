import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useMutation } from "convex/react";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useMemo,
	useState,
} from "react";
import { toast } from "sonner";
import { AddObraDialog, type AddObraSeed } from "@/components/add-obra-dialog";
import { CompletionReviewDialog } from "@/components/completion-review-dialog";
import type { SavePatch } from "@/components/obra-edit-patches";
import { ObraEditSheet } from "@/components/obra-edit-sheet";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { restoreTrackingPatch, shouldOfferReview } from "@/lib/obra-tracking";
import { getStatusLabel } from "@/lib/status";
import type { Obra, ObraId, ObraStatus } from "@/lib/types";

type ReviewableObra = Pick<Obra, "id" | "title" | "review">;

type OpenDialog =
	| { kind: "add"; key: number; seed?: AddObraSeed }
	| { kind: "edit"; id: ObraId }
	| { kind: "review"; obra: ReviewableObra }
	| { kind: "delete"; obra: Obra };

interface ObraActions {
	openAdd: (seed?: AddObraSeed) => void;
	openEdit: (id: ObraId) => void;
	openReview: (obra: ReviewableObra) => void;
	requestDelete: (obra: Obra) => void;
	changeStatus: (obra: Obra, status: ObraStatus) => Promise<void>;
	/** Guarda un avance de progreso con la opción de deshacer. */
	saveTracking: (
		obra: Obra,
		patch: SavePatch,
		message: string,
	) => Promise<boolean>;
}

const ObraActionsContext = createContext<ObraActions | null>(null);

export function useObraActions() {
	const actions = useContext(ObraActionsContext);
	if (!actions) throw new Error("Falta ObraActionsProvider.");
	return actions;
}

// Acciones sobre obras disponibles en toda la app, con un solo juego de diálogos para todas las filas y tarjetas.
export function ObraActionsProvider({ children }: { children: ReactNode }) {
	const updateObra = useMutation(convexApi.obras.update);
	const [dialog, setDialog] = useState<OpenDialog | null>(null);
	const [isOpen, setIsOpen] = useState(false);

	const show = useCallback((next: OpenDialog) => {
		setDialog(next);
		setIsOpen(true);
	}, []);

	const saveTracking = useCallback(
		async (obra: Obra, patch: SavePatch, message: string) => {
			const id = obra.id as Id<"obras">;
			try {
				await updateObra({ id, patch });
			} catch {
				toast.error(`No se pudo actualizar «${obra.title}».`);
				return false;
			}
			toast.success(message, {
				description: obra.title,
				// Más que los 4 s habituales: con la reseña abierta hay que alcanzar a leer y decidir.
				duration: 10_000,
				action: {
					label: "Deshacer",
					onClick: () => {
						updateObra({ id, patch: restoreTrackingPatch(obra) }).catch(() =>
							toast.error("No se pudo deshacer."),
						);
					},
				},
			});
			return true;
		},
		[updateObra],
	);

	const actions = useMemo<ObraActions>(
		() => ({
			// La clave remonta el diálogo para que cada apertura parta de su propia búsqueda.
			openAdd: (seed) => show({ kind: "add", key: Date.now(), seed }),
			openEdit: (id) => show({ kind: "edit", id }),
			openReview: (obra) => show({ kind: "review", obra }),
			requestDelete: (obra) => show({ kind: "delete", obra }),
			saveTracking,
			changeStatus: async (obra, status) => {
				if (status === obra.status) return;
				const label = getStatusLabel(status, obra.type);
				const saved = await saveTracking(obra, { status }, label);
				if (saved && status === "finished" && shouldOfferReview(obra)) {
					show({ kind: "review", obra });
				}
			},
		}),
		[saveTracking, show],
	);

	// El contenido se conserva al cerrar para que no desaparezca durante la animación de salida.
	return (
		<ObraActionsContext value={actions}>
			{children}
			<AddObraDialog
				key={dialog?.kind === "add" ? dialog.key : undefined}
				seed={dialog?.kind === "add" ? dialog.seed : undefined}
				open={isOpen && dialog?.kind === "add"}
				onOpenChange={setIsOpen}
			/>
			<ObraEditSheet
				obraId={dialog?.kind === "edit" ? dialog.id : null}
				open={isOpen && dialog?.kind === "edit"}
				onOpenChange={setIsOpen}
			/>
			{dialog?.kind === "review" && (
				<ReviewDialog
					obra={dialog.obra}
					open={isOpen}
					onOpenChange={setIsOpen}
				/>
			)}
			{dialog?.kind === "delete" && (
				<DeleteDialog
					obra={dialog.obra}
					open={isOpen}
					onOpenChange={setIsOpen}
				/>
			)}
		</ObraActionsContext>
	);
}

interface DialogProps<T> {
	obra: T;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

function ReviewDialog({
	obra,
	open,
	onOpenChange,
}: DialogProps<ReviewableObra>) {
	const saveReview = useMutation(convexApi.obras.saveReview);
	const snoozeReview = useMutation(convexApi.obras.snoozeReview);
	const skipReview = useMutation(convexApi.obras.skipReview);
	const id = obra.id as Id<"obras">;
	return (
		<CompletionReviewDialog
			open={open}
			onOpenChange={onOpenChange}
			title={obra.title}
			initialReview={obra.review}
			onSave={(review) => saveReview({ id, review })}
			// Una reseña escrita no se pospone ni se omite: cerrar la deja como está.
			onLater={obra.review ? undefined : () => snoozeReview({ id })}
			onSkip={obra.review ? undefined : () => skipReview({ id })}
		/>
	);
}

function DeleteDialog({ obra, open, onOpenChange }: DialogProps<Obra>) {
	const removeObra = useMutation(convexApi.obras.remove);
	const navigate = useNavigate();
	const router = useRouter();
	const [isDeleting, setIsDeleting] = useState(false);

	const handleDelete = async () => {
		setIsDeleting(true);
		try {
			await removeObra({ id: obra.id as Id<"obras"> });
			onOpenChange(false);
			toast.success("Obra eliminada", { description: obra.title });
			if (router.state.location.pathname === `/obra/${obra.id}`) {
				void navigate({ to: "/biblioteca" });
			}
		} catch {
			toast.error(`No se pudo eliminar «${obra.title}».`);
		}
		setIsDeleting(false);
	};

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle className="font-serif">
						¿Eliminar «{obra.title}»?
					</AlertDialogTitle>
					<AlertDialogDescription>
						Está en «{getStatusLabel(obra.status, obra.type)}». Se borra con su
						reseña, citas y progreso, y no se puede deshacer.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
					<AlertDialogAction
						variant="destructive"
						disabled={isDeleting}
						onClick={() => void handleDelete()}
					>
						Eliminar
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
