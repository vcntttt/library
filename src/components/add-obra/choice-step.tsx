import {
	ArrowLeft,
	Bookmark,
	BookOpen,
	Check,
	ChevronDown,
	Play,
} from "lucide-react";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { focusOnMount } from "@/components/add-obra/focus-on-mount";
import { ObraCover } from "@/components/add-obra/obra-cover";
import {
	type ObraDraft,
	type ObraSource,
	resolveDraft,
} from "@/components/add-obra/obra-draft";
import { bookFormats } from "@/components/obra-edit-patches";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDurationMinutes, getProgressUnitLabel } from "@/lib/progress";
import { getStatusLabel, matchGender } from "@/lib/status";
import type { ObraFormat, ObraStatus, ObraType } from "@/lib/types";

const formatLabels: Record<ObraFormat, string> = {
	physical: "Libro físico",
	ebook: "Ebook",
	audiobook: "Audiolibro",
};

const creatorLabels: Record<ObraType, string> = {
	book: "Autoría",
	movie: "Dirección",
	series: "Creación",
	anime: "Estudio",
	manga: "Autoría",
	manhwa: "Autoría",
};

const otherStatuses: ObraStatus[] = ["paused", "hiatus", "dropped"];

function getChoices(type: ObraType) {
	const pronoun = matchGender(type, "lo", "la");
	const subject = matchGender(type, "Lo", "La");
	const isRead = type === "book" || type === "manga" || type === "manhwa";
	return [
		{
			status: "backlog",
			icon: Bookmark,
			label: `Quiero ${isRead ? "leer" : "ver"}${pronoun}`,
			hint: "Va a tus pendientes",
		},
		{
			status: "in-progress",
			icon: isRead ? BookOpen : Play,
			label: `${subject} estoy ${isRead ? "leyendo" : "viendo"}`,
			hint: "Empieza hoy",
		},
		{
			status: "finished",
			icon: Check,
			label: `Ya ${pronoun} ${isRead ? "leí" : "vi"}`,
			hint: "Puedes dejar una reseña",
		},
	] satisfies { status: ObraStatus; [key: string]: unknown }[];
}

interface ChoiceStepProps {
	source: ObraSource;
	/** El estado que ya tiene, si la obra está en la biblioteca. */
	currentStatus?: ObraStatus;
	draft: ObraDraft;
	onDraftChange: (patch: Partial<ObraDraft>) => void;
	isLoadingDetails: boolean;
	isBusy: boolean;
	error: string | null;
	onChoose: (status: ObraStatus) => void;
	onBack: () => void;
}

// Elegir el estado agrega la obra, o mueve la que ya estaba. Las teclas 1, 2 y 3 eligen las opciones principales.
export function ChoiceStep({
	source,
	currentStatus,
	draft,
	onDraftChange,
	isLoadingDetails,
	isBusy,
	error,
	onChoose,
	onBack,
}: ChoiceStepProps) {
	const { type, selected, details } = source;
	const values = resolveDraft(source, draft);
	const [isCorrecting, setIsCorrecting] = useState(!selected);
	const choices = getChoices(type);
	const isDisabled = isBusy || !values.title.trim();

	const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
		if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
		if (
			event.target instanceof Element &&
			event.target.closest("input, textarea, [role=menu]")
		) {
			return;
		}
		const choice = choices[Number(event.key) - 1];
		if (!choice || isDisabled || choice.status === currentStatus) return;
		event.preventDefault();
		onChoose(choice.status);
	});

	// biome-ignore lint/correctness/useExhaustiveDependencies: un Effect Event no es una dependencia; esta versión de Biome aún no lo reconoce.
	useEffect(() => {
		const listener = (event: KeyboardEvent) => handleShortcut(event);
		window.addEventListener("keydown", listener);
		return () => window.removeEventListener("keydown", listener);
	}, []);

	return (
		<div className="min-w-0">
			<Button
				type="button"
				variant="ghost"
				onClick={onBack}
				disabled={isBusy}
				className="-ml-2 mb-3 text-muted-foreground"
			>
				<ArrowLeft />
				Elegir otra
			</Button>

			<div className="flex items-center gap-4 sm:gap-5">
				<ObraCover
					type={type}
					url={details?.coverUrl ?? selected?.coverUrl}
					className="h-33 w-22 rounded-md sm:h-39 sm:w-26"
				/>
				<div className="min-w-0 flex-1">
					<DialogTitle
						ref={focusOnMount}
						tabIndex={-1}
						className="line-clamp-4 text-balance break-words font-serif text-2xl leading-tight outline-none sm:text-3xl"
					>
						{values.title.trim() || "Sin título"}
					</DialogTitle>
					<p className="mt-1.5 line-clamp-2 text-base text-muted-foreground">
						{[values.creator.trim(), values.year].filter(Boolean).join(", ")}
					</p>
					<ObraFacts
						source={source}
						values={values}
						isLoading={isLoadingDetails}
						onFormatChange={
							currentStatus
								? undefined
								: (format) => onDraftChange({ format, total: undefined })
						}
					/>
					{!isCorrecting && !currentStatus && (
						<Button
							type="button"
							variant="link"
							onClick={() => setIsCorrecting(true)}
							className="h-9 px-0 text-muted-foreground underline decoration-border hover:text-foreground"
						>
							Corregir datos
						</Button>
					)}
				</div>
			</div>

			{isCorrecting && !currentStatus && (
				<CorrectionFields
					type={type}
					values={values}
					onDraftChange={onDraftChange}
				/>
			)}

			{currentStatus && (
				<p className="mt-5 text-pretty">
					Ya {matchGender(type, "lo", "la")} tienes en tu biblioteca como «
					{getStatusLabel(currentStatus, type)}». Elige otro estado para{" "}
					{matchGender(type, "cambiarlo", "cambiarla")}.
				</p>
			)}

			<div className="mt-5 grid gap-2">
				{choices.map(({ status, icon: Icon, label, hint }, index) => (
					<button
						key={status}
						type="button"
						disabled={isDisabled || status === currentStatus}
						aria-keyshortcuts={String(index + 1)}
						onClick={() => onChoose(status)}
						className="flex items-center gap-3 rounded-lg bg-card p-3 pr-4 text-left outline-none transition-[background-color,scale] duration-100 ease-out hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
					>
						<span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
							<Icon className="size-5" aria-hidden="true" />
						</span>
						<span className="min-w-0 flex-1">
							<span className="block text-lg font-semibold leading-snug">
								{label}
							</span>
							<span className="block text-sm text-muted-foreground">
								{status === currentStatus ? "Así está ahora" : hint}
							</span>
						</span>
						<span
							aria-hidden="true"
							className="hidden text-sm text-muted-foreground sm:block"
						>
							{index + 1}
						</span>
					</button>
				))}
			</div>

			<div className="mt-1 flex justify-center">
				<DropdownMenu>
					<DropdownMenuTrigger
						disabled={isDisabled}
						render={
							<Button
								type="button"
								variant="ghost"
								size="lg"
								className="text-muted-foreground"
							/>
						}
					>
						Está en otro estado
						<ChevronDown />
					</DropdownMenuTrigger>
					<DropdownMenuContent align="center">
						{otherStatuses.map((status) =>
							status === currentStatus ? null : (
								<DropdownMenuItem
									key={status}
									onClick={() => onChoose(status)}
									className="py-2"
								>
									{getStatusLabel(status, type)}
								</DropdownMenuItem>
							),
						)}
					</DropdownMenuContent>
				</DropdownMenu>
			</div>

			<output className="sr-only">{isBusy ? "Cargando…" : ""}</output>
			{error && (
				<p role="alert" className="mt-2 text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

type DraftValues = ReturnType<typeof resolveDraft>;

function pluralize(count: number, singular: string, plural: string) {
	return `${count.toLocaleString("es-CL")} ${count === 1 ? singular : plural}`;
}

function getFacts(source: ObraSource, values: DraftValues) {
	const { type, selected, details } = source;
	const seasons = details?.seasons ?? selected?.seasons;
	const runtime = details?.runtime ?? selected?.runtime;
	const providers = details?.watchProviders ?? selected?.watchProviders;
	const total = Number.parseInt(values.total, 10);
	const unit = getProgressUnitLabel({ type, format: values.format });
	return [
		type === "movie" && runtime ? formatDurationMinutes(runtime) : "",
		// Las unidades en plural terminan en «s»: «páginas», «episodios», «capítulos», «minutos».
		type !== "movie" && total > 0
			? pluralize(total, unit.slice(0, -1), unit)
			: "",
		type === "series" && seasons
			? pluralize(seasons, "temporada", "temporadas")
			: "",
		providers?.slice(0, 3).join(", ") ?? "",
	].filter(Boolean);
}

function ObraFacts({
	source,
	values,
	isLoading,
	onFormatChange,
}: {
	source: ObraSource;
	values: DraftValues;
	isLoading: boolean;
	/** Ausente cuando el formato no se puede elegir. */
	onFormatChange?: (format: ObraFormat) => void;
}) {
	const facts = getFacts(source, values);
	return (
		<div className="flex flex-wrap items-center gap-x-3.5 text-sm text-muted-foreground">
			{values.format && onFormatChange && (
				<DropdownMenu>
					<DropdownMenuTrigger
						aria-label={`Formato: ${formatLabels[values.format]}`}
						render={
							<Button
								type="button"
								variant="ghost"
								className="-ml-2 px-2 font-normal"
							/>
						}
					>
						{formatLabels[values.format]}
						<ChevronDown />
					</DropdownMenuTrigger>
					<DropdownMenuContent>
						{bookFormats.map((format) => (
							<DropdownMenuItem
								key={format}
								onClick={() => onFormatChange(format)}
								className="py-2"
							>
								{formatLabels[format]}
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
			{facts.map((fact) => (
				<span key={fact}>{fact}</span>
			))}
			{isLoading && facts.length === 0 && <span>Buscando más datos…</span>}
		</div>
	);
}

function CorrectionFields({
	type,
	values,
	onDraftChange,
}: {
	type: ObraType;
	values: DraftValues;
	onDraftChange: (patch: Partial<ObraDraft>) => void;
}) {
	const id = useId();
	const fields = [
		{ key: "title", label: "Título", isNumber: false },
		{ key: "creator", label: creatorLabels[type], isNumber: false },
		{ key: "year", label: "Año", isNumber: true },
		{
			key: "total",
			label: `Total de ${getProgressUnitLabel({ type, format: values.format })}`,
			isNumber: true,
		},
	] as const;
	return (
		<div className="mt-4 grid grid-cols-2 gap-3">
			{fields
				.filter(({ key }) => key !== "total" || type !== "movie")
				.map(({ key, label, isNumber }) => (
					<div
						key={key}
						className={isNumber ? "space-y-1.5" : "col-span-2 space-y-1.5"}
					>
						<Label htmlFor={`${id}-${key}`}>{label}</Label>
						<Input
							id={`${id}-${key}`}
							ref={key === "title" ? focusOnMount : undefined}
							inputMode={isNumber ? "numeric" : undefined}
							value={values[key]}
							onChange={(event) =>
								onDraftChange({
									[key]: isNumber
										? event.target.value.replace(/\D/g, "")
										: event.target.value,
								})
							}
						/>
					</div>
				))}
		</div>
	);
}
