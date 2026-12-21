// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DatePicker } from "./date-picker";

vi.setConfig({ testTimeout: 20_000 });
afterEach(cleanup);

it("abre en el mes de la fecha, bloquea el futuro y entrega el día elegido", async () => {
	const onChange = vi.fn();
	render(
		<DatePicker
			value="2024-03-14"
			max="2024-03-20"
			onChange={onChange}
			trigger={<button type="button">Fecha</button>}
		/>,
	);
	fireEvent.click(screen.getByRole("button", { name: "Fecha" }));
	const grid = await screen.findByRole("grid", { name: /marzo 2024/i });
	const day = (number: string) =>
		[...grid.querySelectorAll("button")].find(
			(button) => button.textContent === number,
		) as HTMLButtonElement;

	expect(day("21").disabled).toBe(true);
	fireEvent.click(day("1"));
	expect(onChange).toHaveBeenCalledExactlyOnceWith("2024-03-01");
});

it("quita la fecha elegida solo si el campo lo permite", async () => {
	const onChange = vi.fn();
	const picker = (clearable: boolean) => (
		<DatePicker
			value="2024-03-14"
			max="2024-03-20"
			onChange={onChange}
			clearable={clearable}
			trigger={<button type="button">Fecha</button>}
		/>
	);
	const { rerender } = render(picker(false));
	fireEvent.click(screen.getByRole("button", { name: "Fecha" }));
	await screen.findByRole("grid", { name: /marzo 2024/i });
	expect(screen.queryByRole("button", { name: "Quitar fecha" })).toBeNull();

	rerender(picker(true));
	fireEvent.click(screen.getByRole("button", { name: "Quitar fecha" }));
	expect(onChange).toHaveBeenCalledExactlyOnceWith("");
});
