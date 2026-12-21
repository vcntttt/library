import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import { cn } from "@/lib/utils";

// Menú de clic derecho o pulsación larga. Su contenido usa los mismos ítems que `DropdownMenu`.
function ContextMenu(props: ContextMenuPrimitive.Root.Props) {
	return <ContextMenuPrimitive.Root {...props} />;
}

// Los diálogos y menús abiertos desde dentro burbujean por React aunque estén en otro lugar del DOM.
function isFromPortal(event: React.SyntheticEvent) {
	return !event.currentTarget.contains(event.target as Node);
}

// Con `scope="page"` el menú cede los enlaces y el tacto al navegador; ver `useNativeContextMenu`.
function ContextMenuTrigger({
	scope = "element",
	style,
	...props
}: ContextMenuPrimitive.Trigger.Props & { scope?: "element" | "page" }) {
	return (
		<ContextMenuPrimitive.Trigger
			data-slot="context-menu-trigger"
			data-scope={scope}
			style={
				scope === "page" ? { WebkitTouchCallout: "default", ...style } : style
			}
			onContextMenu={(event) => {
				if (isFromPortal(event)) event.preventBaseUIHandler();
			}}
			onTouchStart={(event) => {
				if (scope === "page" || isFromPortal(event)) {
					event.preventBaseUIHandler();
				}
			}}
			{...props}
		/>
	);
}

function ContextMenuContent({
	className,
	...props
}: ContextMenuPrimitive.Popup.Props) {
	return (
		<ContextMenuPrimitive.Portal>
			<ContextMenuPrimitive.Positioner className="isolate z-50 outline-none">
				<ContextMenuPrimitive.Popup
					data-slot="context-menu-content"
					className={cn(
						"max-h-(--available-height) min-w-56 max-w-80 origin-(--transform-origin) overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none",
						className,
					)}
					{...props}
				/>
			</ContextMenuPrimitive.Positioner>
		</ContextMenuPrimitive.Portal>
	);
}

export { ContextMenu, ContextMenuContent, ContextMenuTrigger };
