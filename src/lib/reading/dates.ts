export interface ReadingDates {
	startedAt?: number;
	finishedAt?: number;
}

// Las fechas que corresponden a una obra que entra con ese estado.
export function datesForStatus(
	status: string,
	{ startedAt, finishedAt }: ReadingDates = {},
): ReadingDates {
	if (status === "finished") return { startedAt, finishedAt };
	return status === "in-progress" ? { startedAt } : {};
}

// Fechas de una lectura según KOReader: empieza con el primer subrayado y, si el libro está
// terminado, acaba el día en que se marcó o con el último subrayado.
export function readingDates({
	highlightedAt,
	completed,
	completedOn,
}: {
	highlightedAt: readonly (string | undefined)[];
	completed: boolean;
	completedOn?: string;
}): ReadingDates {
	const days = highlightedAt
		.map(toTimestamp)
		.filter((day): day is number => day !== undefined)
		.sort((left, right) => left - right);
	return {
		startedAt: days[0],
		finishedAt: completed
			? (toTimestamp(completedOn) ?? days.at(-1))
			: undefined,
	};
}

// «2024-12-29 21:10:00» al mediodía UTC, para que el día no cambie con la zona horaria.
// Lo que no es una fecha, como los subrayados importados de Kindle, se ignora.
function toTimestamp(value: string | undefined) {
	const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
	if (!match) return undefined;
	const [, year, month, day] = match.map(Number);
	return Date.UTC(year, month - 1, day, 12);
}
