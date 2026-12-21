function result(value: unknown) {
	return {
		content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
	};
}

function toolError(error: unknown) {
	return {
		content: [
			{
				type: "text" as const,
				text:
					error instanceof Error
						? error.message
						: "Error inesperado en Library.",
			},
		],
		isError: true,
	};
}

// Ejecuta la operación de una tool y entrega su valor como JSON, o el mensaje del error.
export async function run<T>(operation: () => Promise<T>) {
	try {
		return result(await operation());
	} catch (error) {
		return toolError(error);
	}
}
