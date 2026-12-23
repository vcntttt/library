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

// Enlaza un documento con un libro que ya está en la biblioteca, por ejemplo una traducción.
export function LinkObraDialog({
	documentTitle,
	onSelect,
	onClose,
}: {
	documentTitle: string;
	onSelect: (obraId: Id<"obras">) => void;
	onClose: () => void;
}) {
	const obras = useQuery(convexApi.obras.list, { limit: 500 });
	const [query, setQuery] = useState("");
	const books = obras?.filter(
		(obra) =>
			obra.type === "book" &&
			(obra.customTitle ?? obra.title)
				.toLocaleLowerCase()
				.includes(query.trim().toLocaleLowerCase()),
	);

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="font-serif text-lg">
						¿Qué libro es «{documentTitle}»?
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
					{books?.map((obra) => (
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
				{books?.length === 0 && (
					<p className="text-sm text-muted-foreground">
						No tienes un libro con ese nombre.
					</p>
				)}
			</DialogContent>
		</Dialog>
	);
}
