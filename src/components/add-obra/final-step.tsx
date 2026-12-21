import { api as convexApi } from "@convex/_generated/api";
import { useMutation } from "convex/react";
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
import type { ObraStatus, ObraType } from "@/lib/types";

interface FinalStepProps {
	type: ObraType;
	metadata: ReturnType<typeof useObraMetadata>;
	onBack: () => void;
	onDone: () => void;
}

// Agrega la obra al elegir su estado y después ofrece los datos opcionales.
// El borrador vive aquí: volver a la búsqueda o cerrar el diálogo lo descarta; deshacer lo conserva.
export function FinalStep({ type, metadata, onBack, onDone }: FinalStepProps) {
	const createObra = useMutation(convexApi.obras.create);
	const removeObra = useMutation(convexApi.obras.remove);
	const [draft, setDraft] = useState<ObraDraft>({ format: "ebook" });
	const [created, setCreated] = useState<CreatedObra | null>(null);
	const [isCreating, setIsCreating] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const { selected, details } = metadata;

	const handleChoose = async (status: ObraStatus) => {
		setIsCreating(true);
		setError(null);
		try {
			const source = {
				type,
				selected,
				details: await metadata.waitForDetails(),
			};
			const sourceUrl = metadata.directUrlFallback?.url ?? "";
			setCreated(
				await createObra(buildCreateInput(source, draft, status, sourceUrl)),
			);
		} catch (createError) {
			setError(
				createError instanceof Error
					? createError.message
					: "No se pudo agregar la obra.",
			);
		}
		setIsCreating(false);
	};

	if (created) {
		return (
			<CreatedStep
				obra={created}
				onUndo={async () => {
					await removeObra({ id: created.id });
					setCreated(null);
				}}
				onDone={onDone}
			/>
		);
	}

	return (
		<ChoiceStep
			source={{ type, selected, details }}
			draft={draft}
			onDraftChange={(patch) =>
				setDraft((current) => ({ ...current, ...patch }))
			}
			isLoadingDetails={metadata.isLoadingDetails}
			isCreating={isCreating}
			error={error}
			onChoose={(status) => void handleChoose(status)}
			onBack={onBack}
		/>
	);
}
