import { api as convexApi } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useQuery } from "convex/react";
import { useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ObraType } from "@/lib/types";

// Enlaza una sugerencia con una obra que ya está en la biblioteca, por ejemplo una traducción.
const BOOKS = new Set<ObraType>(["book"]);

export function LinkObraDialog({
	title,
	types = BOOKS,
	onSelect,
	onClose,
}: {
	title: string;
	types?: Set<ObraType>;
	onSelect: (obraId: Id<"obras">) => void;
	onClose: () => void;
}) {
	const obras = useQuery(convexApi.obras.list, { limit: 500 });
	const [query, setQuery] = useState("");
	const matches = obras?.filter(
		(obra) =>
			types.has(obra.type) &&
			(obra.customTitle ?? obra.title)
				.toLocaleLowerCase()
				.includes(query.trim().toLocaleLowerCase()),
	);

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="font-serif text-lg">
						¿Qué obra es «{title}»?
					</DialogTitle>
				</DialogHeader>
				<Input
					autoFocus
					aria-label="Buscar en tu biblioteca"
					placeholder="Buscar en tu biblioteca…"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
				/>
				<ul>
					{matches?.map((obra) => (
						<li key={obra.id}>
							<button
								type="button"
								className="w-full rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
								onClick={() => onSelect(obra.id)}
							>
								{obra.customTitle ?? obra.title}
							</button>
						</li>
					))}
				</ul>
				{matches?.length === 0 && (
					<p className="text-sm text-muted-foreground">
						No tienes una obra con ese nombre.
					</p>
				)}
			</DialogContent>
		</Dialog>
	);
}
