import { useId, useState } from "react";
import { focusOnMount } from "@/components/add-obra/focus-on-mount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateInput, parseDateInput } from "@/lib/utils";

const HALF_DAY_MS = 12 * 60 * 60 * 1000;

// Hoy y ayer en el calendario de Chile, como `YYYY-MM-DD`. Medio día antes de la medianoche siempre cae en ayer.
export function getRecentDays(now: number) {
	const today = formatDateInput(now);
	const midnight = parseDateInput(today) ?? now;
	return { today, yesterday: formatDateInput(midnight - HALF_DAY_MS) };
}

interface DateChipsProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
}

// Fecha opcional en un toque. El valor es `YYYY-MM-DD`; vacío significa que no se recuerda.
export function DateChips({ label, value, onChange }: DateChipsProps) {
	const labelId = useId();
	const [{ today, yesterday }] = useState(() => getRecentDays(Date.now()));
	const [isCustom, setIsCustom] = useState(
		value !== "" && value !== today && value !== yesterday,
	);

	const renderChip = (chipLabel: string, chipValue: string) => (
		<Button
			key={chipLabel}
			type="button"
			variant={!isCustom && value === chipValue ? "default" : "secondary"}
			aria-pressed={!isCustom && value === chipValue}
			onClick={() => {
				setIsCustom(false);
				onChange(chipValue);
			}}
			className="h-9 px-3"
		>
			{chipLabel}
		</Button>
	);

	return (
		<fieldset aria-labelledby={labelId} className="min-w-0">
			<span id={labelId} className="mb-2 block text-sm font-medium">
				{label}
			</span>
			<div className="flex flex-wrap gap-2">
				{renderChip("Hoy", today)}
				{renderChip("Ayer", yesterday)}
				{isCustom ? (
					<Input
						ref={focusOnMount}
						type="date"
						aria-label={`${label} Otra fecha`}
						min="1900-01-01"
						max={today}
						defaultValue={value}
						onChange={(event) => {
							// Mientras se escribe el año, el navegador entrega fechas como 0002-05-01.
							const { value: next, validity } = event.target;
							if (next && validity.valid) onChange(next);
						}}
						className="w-40 dark:[color-scheme:dark]"
					/>
				) : (
					<Button
						type="button"
						variant="secondary"
						aria-pressed={false}
						onClick={() => setIsCustom(true)}
						className="h-9 px-3"
					>
						Otra fecha
					</Button>
				)}
				{renderChip("No recuerdo", "")}
			</div>
		</fieldset>
	);
}
