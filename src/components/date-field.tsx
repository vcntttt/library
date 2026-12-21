import { CalendarDays } from "lucide-react";
import { useId, useState } from "react";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatDateValue } from "@/lib/local-date";
import { cn, formatDateInput } from "@/lib/utils";

interface DateFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
}

// Campo de formulario con calendario. El valor es `YYYY-MM-DD`; vacío significa sin fecha.
export function DateField({ label, value, onChange }: DateFieldProps) {
	const id = useId();
	const [today] = useState(() => formatDateInput(Date.now()));

	return (
		<div className="flex flex-col gap-2">
			<Label id={`${id}-label`} htmlFor={id}>
				{label}
			</Label>
			<DatePicker
				value={value}
				max={today}
				onChange={onChange}
				clearable
				trigger={
					<Button
						id={id}
						type="button"
						variant="outline"
						aria-labelledby={`${id}-label ${id}`}
						className={cn(
							"h-9 w-full justify-between rounded-none px-3 text-base font-normal md:text-sm",
							!value && "text-muted-foreground",
						)}
					>
						{formatDateValue(value) || "Sin fecha"}
						<CalendarDays className="text-muted-foreground" />
					</Button>
				}
			/>
		</div>
	);
}
