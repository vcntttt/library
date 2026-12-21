import type { PopoverTriggerProps } from "@base-ui/react/popover";
import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";

const FIRST_MONTH = new Date(1950, 0);

const longDate = new Intl.DateTimeFormat("es-CL", {
	day: "numeric",
	month: "short",
	year: "numeric",
});

// El calendario trabaja con fechas locales; `YYYY-MM-DD` se convierte por partes para no cambiar de día según la zona.
function toLocalDate(value: string) {
	if (!value) return undefined;
	const [year, month, day] = value.split("-").map(Number);
	return new Date(year, month - 1, day);
}

function toDateValue(date: Date) {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
}

export function formatDateValue(value: string) {
	const date = toLocalDate(value);
	return date ? longDate.format(date) : "";
}

interface DatePickerProps {
	value: string;
	max: string;
	onChange: (value: string) => void;
	trigger: PopoverTriggerProps["render"];
}

// Calendario que se abre desde `trigger` y se cierra al elegir. `value` y `max` usan `YYYY-MM-DD`.
export function DatePicker({ value, max, onChange, trigger }: DatePickerProps) {
	const [open, setOpen] = useState(false);
	const selected = toLocalDate(value);
	const lastDay = toLocalDate(max) ?? new Date();

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger render={trigger} />
			<PopoverContent aria-label="Elegir fecha" initialFocus={false}>
				<Calendar
					mode="single"
					required
					autoFocus
					selected={selected}
					onSelect={(date) => {
						onChange(toDateValue(date));
						setOpen(false);
					}}
					today={lastDay}
					defaultMonth={selected ?? lastDay}
					startMonth={FIRST_MONTH}
					endMonth={lastDay}
					disabled={{ after: lastDay }}
				/>
			</PopoverContent>
		</Popover>
	);
}
