import { X } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

interface TagsFieldProps {
	tags: string[];
	suggestions: string[];
	onChange: (tags: string[]) => void;
}

// Etiquetas como fichas: Enter o coma agregan, y Retroceso en el campo vacío quita la última.
export function TagsField({ tags, suggestions, onChange }: TagsFieldProps) {
	const inputId = useId();
	const [text, setText] = useState("");
	const available = suggestions.filter((tag) => !tags.includes(tag));

	const addFrom = (raw: string) => {
		const added = raw
			.split(",")
			.map((tag) => tag.trim())
			.filter(Boolean);
		setText("");
		if (added.length > 0) onChange([...new Set([...tags, ...added])]);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.nativeEvent.isComposing) return;
		if (event.key === "Enter") {
			event.preventDefault();
			addFrom(text);
		} else if (event.key === "Backspace" && !text && tags.length > 0) {
			onChange(tags.slice(0, -1));
		}
	};

	return (
		<div className="space-y-2">
			<Label htmlFor={inputId}>Etiquetas</Label>
			<div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input px-1.5 py-1 shadow-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
				{tags.map((tag) => (
					<Button
						key={tag}
						type="button"
						variant="secondary"
						size="sm"
						aria-label={`Quitar ${tag}`}
						onClick={() => onChange(tags.filter((other) => other !== tag))}
						className="max-w-full"
					>
						<span className="truncate">{tag}</span>
						<X />
					</Button>
				))}
				<input
					id={inputId}
					value={text}
					placeholder={tags.length > 0 ? "" : "Escribe y pulsa Enter"}
					onChange={(event) => {
						// En el teclado del teléfono la coma solo se ve en el texto, no en la tecla.
						const next = event.target.value;
						if (next.includes(",")) addFrom(next);
						else setText(next);
					}}
					onKeyDown={handleKeyDown}
					onBlur={() => addFrom(text)}
					className="h-7 min-w-32 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground md:text-sm"
				/>
			</div>
			{available.length > 0 && (
				<div className="flex flex-wrap gap-1.5">
					{available.map((tag) => (
						<Button
							key={tag}
							type="button"
							variant="ghost"
							size="sm"
							aria-label={`Agregar ${tag}`}
							// Conserva el foco del campo para que su `onBlur` no agregue el texto a medias.
							onPointerDown={(event) => event.preventDefault()}
							onClick={() => onChange([...tags, tag])}
							className="max-w-full text-muted-foreground"
						>
							<span className="truncate">{tag}</span>
						</Button>
					))}
				</div>
			)}
		</div>
	);
}
