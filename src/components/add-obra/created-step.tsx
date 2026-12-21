import { api as convexApi } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Check } from "lucide-react";
import { useId, useState } from "react";
import { DateChips } from "@/components/add-obra/date-chips";
import { focusOnMount } from "@/components/add-obra/focus-on-mount";
import { ObraCover } from "@/components/add-obra/obra-cover";
import { TagsField } from "@/components/add-obra/tags-field";
import {
	type ObraAutoSave,
	useObraAutoSave,
} from "@/components/obra-edit-autosave";
import { getEditValues } from "@/components/obra-edit-patches";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { matchGender } from "@/lib/status";
import type { ObraStatus, ObraType } from "@/lib/types";
import { parseDateInput } from "@/lib/utils";

export type CreatedObra = FunctionReturnType<typeof convexApi.obras.create>;

const MAX_SUGGESTIONS = 6;

function getOutcome(status: ObraStatus, type: ObraType) {
	const outcomes: Record<ObraStatus, string> = {
		backlog: "está en tus pendientes",
		"in-progress": "está en progreso",
		paused: "quedó en pausa",
		hiatus: "quedó en hiatus",
		finished: `quedó ${matchGender(type, "terminado", "terminada")}`,
		dropped: `quedó ${matchGender(type, "abandonado", "abandonada")}`,
	};
	return outcomes[status];
}

function getFrequentTags(obras: { tags: string[] }[]) {
	const counts = new Map<string, number>();
	for (const tag of obras.flatMap((obra) => obra.tags)) {
		counts.set(tag, (counts.get(tag) ?? 0) + 1);
	}
	return [...counts]
		.sort((a, b) => b[1] - a[1])
		.slice(0, MAX_SUGGESTIONS)
		.map(([tag]) => tag);
}

interface CreatedStepProps {
	obra: CreatedObra;
	onUndo: () => Promise<void>;
	onDone: () => void;
}

// Datos opcionales de una obra recién agregada. Todo se guarda solo; al desmontar se envía lo pendiente.
export function CreatedStep({ obra, onUndo, onDone }: CreatedStepProps) {
	const autoSave = useObraAutoSave(obra.id);
	const obras = useQuery(convexApi.obras.list, {});
	const [initial] = useState(() => getEditValues(obra));
	const [tags, setTags] = useState(obra.tags);
	const [isUndoing, setIsUndoing] = useState(false);
	const [undoError, setUndoError] = useState<string | null>(null);
	const { type, status } = obra;
	const isReadable = type === "book" || type === "manga" || type === "manhwa";

	const saveText = (field: "recommendedBy" | "readingUrl" | "review") => {
		return (value: string) =>
			autoSave.savePatch(
				{ [field]: value.trim() || null },
				{ debounceKey: field },
			);
	};

	const handleUndo = async () => {
		setIsUndoing(true);
		setUndoError(null);
		// Los cambios pendientes salen antes del borrado; después ya no encontrarían la obra.
		autoSave.flushPendingSaves();
		try {
			await onUndo();
		} catch {
			setUndoError("No se pudo deshacer. Inténtalo de nuevo.");
			setIsUndoing(false);
		}
	};

	return (
		<div className="min-w-0">
			<SaveStatus autoSave={autoSave} />

			<div className="mt-3 flex items-center gap-4">
				<ObraCover
					type={type}
					url={obra.coverUrl}
					className="h-21 w-14 rounded"
				/>
				<DialogTitle
					ref={focusOnMount}
					tabIndex={-1}
					className="min-w-0 flex-1 text-balance break-words font-serif text-2xl leading-tight outline-none"
				>
					<span className="line-clamp-3">{obra.title}</span>{" "}
					{getOutcome(status, type)}
				</DialogTitle>
			</div>

			<div className="my-6 space-y-5">
				<TrackingDates obra={obra} initial={initial} autoSave={autoSave} />
				{status === "finished" && (
					<TextField
						label="¿Qué te pareció?"
						placeholder="Puedes escribirlo después"
						initialValue={initial.review}
						onChange={saveText("review")}
						isMultiline
					/>
				)}
				<TextField
					label={`¿Quién ${matchGender(type, "lo", "la")} recomendó?`}
					placeholder="Nombre"
					initialValue={initial.recommendedBy}
					onChange={saveText("recommendedBy")}
				/>
				<TagsField
					tags={tags}
					suggestions={getFrequentTags(obras ?? [])}
					onChange={(nextTags) => {
						setTags(nextTags);
						autoSave.savePatch({ tags: nextTags }, { debounceKey: "tags" });
					}}
				/>
				{isReadable && (
					<TextField
						label="Enlace para leer"
						placeholder="https://cubari.moe/…"
						initialValue={initial.readingUrl}
						onChange={saveText("readingUrl")}
					/>
				)}
			</div>

			{undoError && (
				<p role="alert" className="mb-2 text-sm text-destructive">
					{undoError}
				</p>
			)}
			<div className="sticky -bottom-5 -mx-5 -mb-5 flex items-center justify-between bg-background px-5 pt-3 pb-5 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-6">
				<Button
					type="button"
					variant="ghost"
					size="lg"
					disabled={isUndoing}
					onClick={() => void handleUndo()}
					className="-ml-2.5 text-muted-foreground"
				>
					Deshacer
				</Button>
				<Button
					type="button"
					size="lg"
					disabled={isUndoing}
					onClick={onDone}
					className="px-5"
				>
					Listo
				</Button>
			</div>
		</div>
	);
}

function SaveStatus({ autoSave }: { autoSave: ObraAutoSave }) {
	if (autoSave.status === "error") {
		return (
			<div role="alert" className="flex h-8 items-center gap-1 text-sm">
				<span className="text-destructive">No se pudo guardar.</span>
				<Button
					type="button"
					variant="link"
					className="text-foreground underline"
					onClick={autoSave.retry}
				>
					Reintentar
				</Button>
			</div>
		);
	}
	return (
		<output className="flex h-8 items-center gap-1.5 text-sm text-muted-foreground">
			<Check className="size-4 text-primary" aria-hidden="true" />
			{autoSave.status === "saving" ? "Guardando…" : "Guardado"}
		</output>
	);
}

function TrackingDates({
	obra,
	initial,
	autoSave,
}: {
	obra: CreatedObra;
	initial: ReturnType<typeof getEditValues>;
	autoSave: ObraAutoSave;
}) {
	const [startedAt, setStartedAt] = useState(initial.startedAt);
	const [finishedAt, setFinishedAt] = useState(initial.finishedAt);
	const isMovie = obra.type === "movie";

	const saveDate = (
		key: "startedAt" | "finishedAt",
		setValue: (value: string) => void,
	) => {
		return (value: string) => {
			setValue(value);
			const date = parseDateInput(value) ?? null;
			autoSave.savePatch(
				isMovie ? { startedAt: date, finishedAt: date } : { [key]: date },
				{ debounceKey: key },
			);
		};
	};

	const isFinished = obra.status === "finished";
	const hasStart = obra.status === "in-progress" || (isFinished && !isMovie);
	return (
		<>
			{hasStart && (
				<DateChips
					label={isFinished ? "Empezaste" : "¿Desde cuándo?"}
					value={startedAt}
					onChange={saveDate("startedAt", setStartedAt)}
				/>
			)}
			{isFinished && (
				<DateChips
					label={isMovie ? "¿Cuándo la viste?" : "Terminaste"}
					value={finishedAt}
					onChange={saveDate("finishedAt", setFinishedAt)}
				/>
			)}
		</>
	);
}

function TextField({
	label,
	placeholder,
	initialValue,
	onChange,
	isMultiline = false,
}: {
	label: string;
	placeholder: string;
	initialValue: string;
	onChange: (value: string) => void;
	isMultiline?: boolean;
}) {
	const id = useId();
	const Control = isMultiline ? Textarea : Input;
	return (
		<div className="space-y-2">
			<Label htmlFor={id}>{label}</Label>
			<Control
				id={id}
				defaultValue={initialValue}
				placeholder={placeholder}
				onChange={(event) => onChange(event.target.value)}
			/>
		</div>
	);
}
