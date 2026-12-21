import { DayPicker, type DropdownProps } from "@daypicker/react";
import { es } from "@daypicker/react/locale/es";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { ChangeEvent, ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const chevrons = {
	left: ChevronLeft,
	right: ChevronRight,
	up: ChevronDown,
	down: ChevronDown,
};

const navButton = cn(
	buttonVariants({ variant: "ghost", size: "icon" }),
	"size-9 aria-disabled:pointer-events-none aria-disabled:opacity-40",
);

// Calendario mensual en español, con la semana desde el lunes y selectores de mes y año.
export function Calendar(props: ComponentProps<typeof DayPicker>) {
	return (
		<DayPicker
			locale={es}
			captionLayout="dropdown"
			reverseYears
			classNames={{
				months: "relative",
				month: "space-y-2",
				nav: "absolute inset-x-0 top-0 flex justify-between",
				button_previous: navButton,
				button_next: navButton,
				month_caption: "flex h-9 items-center justify-center",
				dropdowns: "z-10 flex items-center gap-1",
				month_grid: "border-collapse",
				weekday: "size-9 text-xs font-normal text-muted-foreground",
				day: "p-0 text-center",
				day_button:
					"size-9 rounded-md tabular-nums outline-none transition-colors duration-100 hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none",
				today: "font-semibold text-primary",
				selected:
					"[&>button]:bg-primary [&>button]:font-medium [&>button]:text-primary-foreground [&>button]:hover:bg-primary",
				disabled: "text-muted-foreground opacity-40",
				hidden: "invisible",
			}}
			components={{ Chevron, Dropdown: CaptionSelect }}
			{...props}
		/>
	);
}

function Chevron({
	orientation = "down",
}: {
	orientation?: keyof typeof chevrons;
}) {
	const Icon = chevrons[orientation];
	return <Icon className="size-4" />;
}

function CaptionSelect({
	options = [],
	value,
	onChange,
	"aria-label": ariaLabel,
}: DropdownProps) {
	return (
		<Select
			items={options}
			value={Number(value)}
			onValueChange={(next) => {
				// DayPicker solo lee `target.value` del evento de un `<select>`.
				onChange?.({
					target: { value: String(next) },
				} as ChangeEvent<HTMLSelectElement>);
			}}
		>
			<SelectTrigger
				aria-label={ariaLabel}
				className="border-transparent px-2 font-medium capitalize hover:bg-muted dark:bg-transparent"
			>
				<SelectValue />
			</SelectTrigger>
			<SelectContent alignItemWithTrigger={false} className="max-h-64 min-w-28">
				{options.map((option) => (
					<SelectItem
						key={option.value}
						value={option.value}
						disabled={option.disabled}
						className="capitalize"
					>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
