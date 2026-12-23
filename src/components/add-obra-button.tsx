import { Plus } from "@/components/icons";
import { useObraActions } from "@/components/obra-actions";
import { Button } from "@/components/ui/button";

// Abre el diálogo de agregar. `fab` es el botón flotante del teléfono.
export function AddObraButton({
	variant = "default",
}: {
	variant?: "default" | "fab";
}) {
	const { openAdd } = useObraActions();
	const isFab = variant === "fab";
	return (
		<Button
			size={isFab ? "icon-lg" : "default"}
			className={
				isFab
					? "group size-14 rounded-full shadow-lg transition-[box-shadow,scale,translate,background-color] duration-150 hover:-translate-y-0.5 hover:shadow-xl"
					: "group h-9 gap-1.5 rounded-full px-3.5 text-xs font-medium shadow-xs transition-[box-shadow,translate,background-color] duration-150 hover:-translate-y-0.5 hover:shadow-sm"
			}
			aria-label="Agregar nueva obra"
			onClick={() => openAdd()}
		>
			<Plus
				className={`${isFab ? "size-5" : "size-3.5"} transition-transform duration-150 group-hover:rotate-90`}
			/>
			{!isFab && "Agregar obra"}
		</Button>
	);
}
