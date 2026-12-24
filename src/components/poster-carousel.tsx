import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Obra } from "@/lib/types";
import { ChevronLeft, ChevronRight } from "./icons";
import { ObraCard } from "./obra-card";

// Fila única de portadas con desplazamiento lateral; las flechas aparecen solo hacia donde queda contenido.
export function PosterCarousel({ obras }: { obras: Obra[] }) {
	const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
	const [edges, setEdges] = useState({ start: false, end: false });

	const measure = useCallback((element: HTMLDivElement) => {
		const remaining =
			element.scrollWidth - element.clientWidth - element.scrollLeft;
		const next = { start: element.scrollLeft > 1, end: remaining > 1 };
		setEdges((previous) =>
			previous.start === next.start && previous.end === next.end
				? previous
				: next,
		);
	}, []);

	const attach = useCallback(
		(element: HTMLDivElement | null) => {
			if (!element) return;
			setScroller(element);
			const observer = new ResizeObserver(() => measure(element));
			observer.observe(element);
			for (const child of element.children) observer.observe(child);
			return () => observer.disconnect();
		},
		[measure],
	);

	const page = (direction: 1 | -1) =>
		scroller?.scrollBy({
			left: direction * scroller.clientWidth,
			behavior: "smooth",
		});

	return (
		<div className="relative">
			<div
				ref={attach}
				onScroll={(event) => measure(event.currentTarget)}
				className="-my-1 flex snap-x snap-mandatory gap-4 overflow-x-auto py-1 [scrollbar-width:none]"
			>
				{obras.map((obra) => (
					<ObraCard
						key={obra.id}
						obra={obra}
						variant="poster"
						className="w-[calc((100%-1rem)/2.15)] shrink-0 snap-start sm:w-[calc((100%-3rem)/3.3)] lg:w-[calc((100%-5rem)/5.3)]"
					/>
				))}
			</div>
			{edges.start && (
				<Button
					variant="secondary"
					size="icon-lg"
					aria-label="Ver anteriores"
					className="absolute top-[35%] left-2 z-20 rounded-full shadow-md max-sm:hidden"
					onClick={() => page(-1)}
				>
					<ChevronLeft />
				</Button>
			)}
			{edges.end && (
				<Button
					variant="secondary"
					size="icon-lg"
					aria-label="Ver siguientes"
					className="absolute top-[35%] right-2 z-20 rounded-full shadow-md max-sm:hidden"
					onClick={() => page(1)}
				>
					<ChevronRight />
				</Button>
			)}
		</div>
	);
}
