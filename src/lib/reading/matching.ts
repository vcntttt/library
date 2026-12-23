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

// La obra que sin duda es este libro: título equivalente, o casi igual entre idiomas, y una sola
// candidata. Ante la duda, ninguna.
export function findObraMatch<Id>(
	document: MatchDocument,
	obras: readonly MatchObra<Id>[],
) {
	const file = parseFileName(document.sourcePath);
	const titles = [document.title, file.title].flatMap(titleKeys);
	const author = words(document.author ?? file.author);
	const candidates = obras.filter((obra) => {
		if (obra.type !== "book") return false;
		const obraAuthor = words(obra.customCreator ?? obra.creator);
		if (
			author.length > 0 &&
			obraAuthor.length > 0 &&
			!author.some((word) => obraAuthor.includes(word))
		) {
			return false;
		}
		return true;
	});
	// El título exacto manda; el parecido solo se mira cuando no hay ninguno.
	for (const same of [isSameTitle, isCognateTitle]) {
		const matches = candidates.filter((obra) =>
			[obra.title, obra.customTitle ?? ""]
				.flatMap(titleKeys)
				.some((key) => titles.some((title) => same(title, key))),
		);
		if (matches.length > 0) {
			return matches.length === 1 ? matches[0] : undefined;
		}
	}
	return undefined;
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
// Artículos y «de/of» no cuentan.
function titleKeys(title: string) {
	return title
		.replace(/\([^)]*\)/g, "")
		.split(" / ")
		.flatMap((variant) => [variant, variant.split(/[:_]/)[0]])
		.map((variant) => words(variant).filter((word) => !FILLER_WORDS.has(word)))
		.filter((key) => key.length > 0);
}

const FILLER_WORDS = new Set(
	"el la los las un una de del the an of".split(" "),
);

function isSameTitle(a: string[], b: string[]) {
	return a.join(" ") === b.join(" ");
}

// «Almanaque de Naval Ravikant» es «Almanack of Naval Ravikant»: mismas palabras, alguna escrita
// como en el otro idioma. Exige al menos una idéntica, para no confundir títulos de una palabra.
function isCognateTitle(a: string[], b: string[]) {
	return (
		a.length === b.length &&
		a.some((word, index) => word === b[index]) &&
		a.every((word, index) => word === b[index] || isCognate(word, b[index]))
	);
}

// Palabras largas que comparten raíz y solo cambian la terminación.
function isCognate(a: string, b: string) {
	let shared = 0;
	while (shared < a.length && a[shared] === b[shared]) shared++;
	return shared >= 5 && Math.max(a.length, b.length) - shared <= 3;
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
