import { api as convexApi } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { ChoiceStep } from "@/components/add-obra/choice-step";
import {
	type CreatedObra,
	CreatedStep,
} from "@/components/add-obra/created-step";
import {
	buildCreateInput,
	type ObraDraft,
} from "@/components/add-obra/obra-draft";
import type { useObraMetadata } from "@/components/add-obra/use-obra-metadata";
import { restoreTrackingPatch } from "@/lib/obra-tracking";
import { datesForStatus, type ReadingDates } from "@/lib/reading/dates";
import type { ObraStatus, ObraType } from "@/lib/types";

// Devuelve una obra que ya existía a como estaba, con lo que se puede cambiar en el último paso.
function restorePatch(obra: CreatedObra) {
	return {
		...restoreTrackingPatch(obra),
		review: obra.review ?? null,
		tags: obra.tags,
		recommendedBy: obra.recommendedBy ?? null,
		readingUrl: obra.readingUrl ?? null,
	};
}

interface FinalStepProps {
	type: ObraType;
	metadata: ReturnType<typeof useObraMetadata>;
	onBack: () => void;
	onDone: () => void;
	dates?: ReadingDates;
	onAdded?: (obraId: CreatedObra["id"]) => void;
}

// Agrega la obra al elegir su estado, o cambia el de la que ya estaba en la biblioteca, y después ofrece los datos opcionales.
// El borrador vive aquí: volver a la búsqueda o cerrar el diálogo lo descarta; deshacer lo conserva.
export function FinalStep({
	type,
	metadata,
	onBack,
	onDone,
	dates,
	onAdded,
}: FinalStepProps) {
	const createObra = useMutation(convexApi.obras.create);
	const updateObra = useMutation(convexApi.obras.update);
	const removeObra = useMutation(convexApi.obras.remove);
	const [draft, setDraft] = useState<ObraDraft>({ format: "ebook" });
	const [saved, setSaved] = useState<{
		obra: CreatedObra;
		previous: CreatedObra | null;
	} | null>(null);
	const [isCreating, setIsCreating] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const { selected, details } = metadata;
	const existing = useQuery(
		convexApi.obras.findExisting,
		selected
			? {
					type,
					title: details?.title || selected.title,
					year: details?.year ?? selected.year,
					external: { source: selected.source, id: selected.id },
				}
			: "skip",
	);
	const isCheckingExisting = selected !== null && existing === undefined;

	const handleChoose = async (status: ObraStatus) => {
		setIsCreating(true);
		setError(null);
		try {
			if (existing) {
				const obra = await updateObra({ id: existing.id, patch: { status } });
				setSaved({ obra, previous: existing });
				onAdded?.(obra.id);
				setIsCreating(false);
				return;
			}
			const source = {
				type,
				selected,
				details: await metadata.waitForDetails(),
			};
			const sourceUrl = metadata.directUrlFallback?.url ?? "";
			const obra = await createObra({
				...buildCreateInput(source, draft, status, sourceUrl),
				...datesForStatus(status, dates),
			});
			setSaved({ obra, previous: null });
			onAdded?.(obra.id);
		} catch (createError) {
			setError(
				createError instanceof Error
					? createError.message
					: "No se pudo agregar la obra.",
			);
		}
		setIsCreating(false);
	};

	if (saved) {
		const { obra, previous } = saved;
		return (
			<CreatedStep
				obra={obra}
				onUndo={async () => {
					if (previous) {
						await updateObra({ id: obra.id, patch: restorePatch(previous) });
					} else {
						await removeObra({ id: obra.id });
					}
					setSaved(null);
				}}
				onDone={onDone}
			/>
		);
	}

	return (
		<ChoiceStep
			source={{ type, selected, details }}
			currentStatus={existing?.status}
			draft={draft}
			onDraftChange={(patch) =>
				setDraft((current) => ({ ...current, ...patch }))
			}
			isLoadingDetails={metadata.isLoadingDetails}
			isBusy={isCreating || isCheckingExisting}
			error={error}
			onChoose={(status) => void handleChoose(status)}
			onBack={onBack}
		/>
	);
}
