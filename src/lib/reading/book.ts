import { parseBookName } from "./matching";

interface BookObra {
	title: string;
	customTitle?: string;
	creator?: string;
	customCreator?: string;
}

// Cómo se nombra el libro de un subrayado: manda la obra enlazada; sin ella, el nombre del
// documento sin edición ni autor pegado. El subtítulo se omite: bajo cada cita pesa más que la cita.
export function describeBook(
	documentTitle: string | undefined,
	obra?: BookObra,
) {
	const file = parseBookName(documentTitle ?? "");
	const title = obra?.customTitle ?? obra?.title ?? file.title;
	return {
		title: title.split(":")[0].trim() || "Documento sin título",
		author: obra?.customCreator ?? obra?.creator ?? file.author,
	};
}
