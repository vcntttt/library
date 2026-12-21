import { CalendarDays } from "lucide-react";
import { useId, useState } from "react";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { formatDateValue } from "@/lib/local-date";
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
	const isCustom = value !== "" && value !== today && value !== yesterday;

	const renderChip = (chipLabel: string, chipValue: string) => (
		<Button
			key={chipLabel}
			type="button"
			variant={value === chipValue ? "default" : "secondary"}
			aria-pressed={value === chipValue}
			onClick={() => onChange(chipValue)}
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
				<DatePicker
					value={value}
					max={today}
					onChange={onChange}
					trigger={
						<Button
							type="button"
							variant={isCustom ? "default" : "secondary"}
							aria-pressed={isCustom}
							className="h-9 px-3"
						>
							{isCustom ? formatDateValue(value) : "Otra fecha"}
							<CalendarDays />
						</Button>
					}
				/>
				{renderChip("No recuerdo", "")}
			</div>
		</fieldset>
	);
}
