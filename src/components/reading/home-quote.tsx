import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SectionAction, SectionHeader } from "@/components/dashboard-section";
import { useReadingIntegrationAccess } from "@/components/reading/reading-access";
import { shuffleEntries } from "@/components/reading/reading-gallery-model";
import { useHighlights } from "@/components/reading/use-highlights";
import { Skeleton } from "@/components/ui/skeleton";

const ROTATION_MS = 45_000;
// Los pasajes largos se leen en Lectura: aquí moverían la página al rotar.
const MAX_LENGTH = 320;

// Un subrayado al azar para repasar de paso. Rota solo y espera mientras se está leyendo.
export function HomeQuote() {
	const { hasAccess } = useReadingIntegrationAccess();
	const { highlights, books } = useHighlights(hasAccess);
	const [seed] = useState(() => Date.now());
	const [position, setPosition] = useState(0);
	const [isHeld, setIsHeld] = useState(false);
	const quotes = useMemo(
		() =>
			highlights &&
			shuffleEntries(
				highlights.filter(
					({ annotation }) => annotation.text.length <= MAX_LENGTH,
				),
				seed,
			),
		[highlights, seed],
	);
	const entry = quotes?.[position % quotes.length];
	const annotationId = entry?.annotation._id;

	// Depende de la cita visible: pedir otra a mano reinicia la espera.
	useEffect(() => {
		if (!annotationId || isHeld) return;
		const timer = setInterval(() => {
			if (!document.hidden) setPosition((current) => current + 1);
		}, ROTATION_MS);
		return () => clearInterval(timer);
	}, [annotationId, isHeld]);

	if (!hasAccess) return null;
	if (quotes === undefined) return <Skeleton className="h-40 w-full" />;
	if (!entry) return null;

	const book = books.get(entry.annotation.documentId);
	const cover = book?.coverUrl ? (
		<img src={book.coverUrl} alt="" className="h-full w-full object-cover" />
	) : (
		<span className="flex h-full items-center justify-center text-xs text-muted-foreground">
			—
		</span>
	);
	const coverClass = "h-24 w-16 shrink-0 overflow-hidden rounded-md bg-muted";
	return (
		<section
			aria-label="Un subrayado al azar"
			className="space-y-3.5"
			onMouseEnter={() => setIsHeld(true)}
			onMouseLeave={() => setIsHeld(false)}
			onFocus={() => setIsHeld(true)}
			onBlur={() => setIsHeld(false)}
		>
			<SectionHeader
				title="Subrayados"
				count={highlights?.length ?? 0}
				action={
					<SectionAction onClick={() => setPosition((current) => current + 1)}>
						Otra cita
					</SectionAction>
				}
			/>
			<figure
				key={entry.annotation._id}
				className="flex min-h-28 animate-in items-start gap-4 fade-in duration-150"
			>
				{book?.obraId ? (
					<Link
						to="/obra/$obraId"
						params={{ obraId: book.obraId }}
						aria-label={`Abrir ${book.title}`}
						className={coverClass}
					>
						{cover}
					</Link>
				) : (
					<div className={coverClass}>{cover}</div>
				)}
				<div className="min-w-0 max-w-3xl space-y-1.5">
					<blockquote className="break-words font-serif text-base leading-relaxed text-pretty sm:text-lg">
						{entry.annotation.text}
					</blockquote>
					<figcaption className="text-xs text-muted-foreground">
						{[
							book?.title,
							book?.author,
							entry.annotation.pageNumber &&
								`p. ${entry.annotation.pageNumber}`,
						]
							.filter(Boolean)
							.join(" · ")}
					</figcaption>
				</div>
			</figure>
		</section>
	);
}
