import { useAuthToken } from "@convex-dev/auth/react";
import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { coverSrc } from "@/lib/cover";
import { fetchCovers } from "@/lib/metadata/client";
import type { ObraType } from "@/lib/types";

// Elige solo la portada de una sugerencia entre las de esa misma obra; el resto de la ficha no cambia.
export function CoverPickerDialog({
	type,
	title,
	author,
	tmdbId,
	onSelect,
	onClose,
}: {
	type: ObraType;
	title: string;
	author?: string;
	tmdbId?: string;
	onSelect: (coverUrl: string) => void;
	onClose: () => void;
}) {
	const token = useAuthToken();
	// `null` es una búsqueda que falló.
	const [covers, setCovers] = useState<string[] | null>();
	useEffect(() => {
		const controller = new AbortController();
		fetchCovers(
			{ type, title, author, tmdbId },
			{ token, signal: controller.signal },
		)
			.then(setCovers)
			.catch(() => {
				if (!controller.signal.aborted) setCovers(null);
			});
		return () => controller.abort();
	}, [type, title, author, tmdbId, token]);

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle className="font-serif text-lg">
						Cambiar portada
					</DialogTitle>
				</DialogHeader>
				{covers === null || covers?.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						{covers
							? "No encontré otras portadas."
							: "No se pudieron buscar portadas. Cierra y vuelve a intentarlo."}
					</p>
				) : (
					<div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
						{covers
							? covers.map((url, index) => (
									<button
										key={url}
										type="button"
										aria-label={`Portada ${index + 1}`}
										className="aspect-[2/3] overflow-hidden rounded-md bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 hover:opacity-80"
										onClick={() => onSelect(url)}
									>
										<img
											src={coverSrc(url)}
											alt=""
											className="size-full object-cover"
										/>
									</button>
								))
							: ["a", "b", "c", "d"].map((key) => (
									<Skeleton key={key} className="aspect-[2/3]" />
								))}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
