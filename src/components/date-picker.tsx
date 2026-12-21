import type { PopoverTriggerProps } from "@base-ui/react/popover";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { toDateValue, toLocalDate } from "@/lib/local-date";

const FIRST_MONTH = new Date(1950, 0);

interface DatePickerProps {
	value: string;
	max: string;
	onChange: (value: string) => void;
	trigger: PopoverTriggerProps["render"];
	clearable?: boolean;
}

// Calendario que se abre desde `trigger` y se cierra al elegir. `value` y `max` usan `YYYY-MM-DD`;
// con `clearable`, una fecha elegida se puede quitar y `onChange` recibe un texto vacío.
export function DatePicker({
	value,
	max,
	onChange,
	trigger,
	clearable = false,
}: DatePickerProps) {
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
				{clearable && value && (
					<Button
						type="button"
						variant="ghost"
						onClick={() => {
							onChange("");
							setOpen(false);
						}}
						className="mt-2 w-full"
					>
						Quitar fecha
					</Button>
				)}
			</PopoverContent>
		</Popover>
	);
}
