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
					? "group size-14 rounded-full shadow-lg shadow-primary/30 transition-[box-shadow,scale,translate,background-color] duration-150 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/40"
					: "group h-9 gap-1.5 rounded-full px-3.5 text-xs font-medium shadow-sm shadow-primary/20 transition-[box-shadow,translate,background-color] duration-150 hover:-translate-y-0.5 hover:shadow-md hover:shadow-primary/25"
			}
			aria-label="Agregar nueva obra"
			onClick={openAdd}
		>
			<Plus
				className={`${isFab ? "size-5" : "size-3.5"} transition-transform duration-150 group-hover:rotate-90`}
			/>
			{!isFab && "Agregar obra"}
		</Button>
	);
}
