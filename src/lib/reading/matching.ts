interface MatchDocument {
	title: string;
	author?: string;
	sourcePath: string;
}

interface MatchObra<Id> {
	_id: Id;
	type: string;
	title: string;
	customTitle?: string;
	creator?: string;
	customCreator?: string;
}

// La obra que sin duda es este libro: un título equivalente y una sola candidata. Ante la duda, ninguna.
export function findObraMatch<Id>(
	document: MatchDocument,
	obras: readonly MatchObra<Id>[],
) {
	const file = parseFileName(document.sourcePath);
	const titles = new Set([document.title, file.title].flatMap(titleKeys));
	const author = words(document.author ?? file.author);
	const matches = obras.filter((obra) => {
		if (obra.type !== "book") return false;
		const obraAuthor = words(obra.customCreator ?? obra.creator);
		if (
			author.length > 0 &&
			obraAuthor.length > 0 &&
			!author.some((word) => obraAuthor.includes(word))
		) {
			return false;
		}
		return [obra.title, obra.customTitle ?? ""]
			.flatMap(titleKeys)
			.some((key) => titles.has(key));
	});
	return matches.length === 1 ? matches[0] : undefined;
}

// «Título (Edición), El - Autor.epub» es como suelen llegar los archivos exportados.
export function parseFileName(sourcePath: string) {
	const name = (sourcePath.split("/").pop() ?? "").replace(/\.[^.]+$/, "");
	const separator = name.lastIndexOf(" - ");
	const rawTitle = separator === -1 ? name : name.slice(0, separator);
	const title = rawTitle
		.replace(/\([^)]*\)/g, "")
		.replaceAll("_", ":")
		.replace(/^(.*?)\s*,\s*(el|la|los|las|the)\s*$/i, "$2 $1")
		.trim();
	return {
		title,
		author: separator === -1 ? undefined : name.slice(separator + 3),
	};
}

// Un título vale completo y sin subtítulo; las ediciones bilingües separan con « / ».
function titleKeys(title: string) {
	return title
		.replace(/\([^)]*\)/g, "")
		.split(" / ")
		.flatMap((variant) => [variant, variant.split(/[:_]/)[0]])
		.map((variant) =>
			words(variant)
				.join(" ")
				.replace(/^(el|la|los|las|un|una|the|a) /, ""),
		)
		.filter(Boolean);
}

function words(value: string | undefined): string[] {
	return (
		(value ?? "")
			.normalize("NFD")
			.replace(/\p{Diacritic}/gu, "")
			.toLocaleLowerCase()
			.match(/[\p{L}\p{N}]{2,}/gu) ?? []
	);
}
