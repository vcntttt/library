import { describe, expect, it } from "vitest";
import { buildPasswordProfile, isValidInviteCode } from "./invite-code";

describe("isValidInviteCode", () => {
	it("accepts the correct code", () => {
		expect(isValidInviteCode("secreto-123", "secreto-123")).toBe(true);
	});

	it("rejects a wrong code of the same length", () => {
		expect(isValidInviteCode("secreto-124", "secreto-123")).toBe(false);
	});

	it("rejects an empty received code", () => {
		expect(isValidInviteCode("", "secreto-123")).toBe(false);
	});

	it("rejects non-string values", () => {
		expect(isValidInviteCode(false, "secreto-123")).toBe(false);
		expect(isValidInviteCode(null, "secreto-123")).toBe(false);
		expect(isValidInviteCode(42, "secreto-123")).toBe(false);
	});

	it("rejects any code when the expected value is undefined", () => {
		expect(isValidInviteCode("secreto-123", undefined)).toBe(false);
	});

	it("rejects codes with a different length", () => {
		expect(isValidInviteCode("secreto", "secreto-123")).toBe(false);
	});
});

describe("buildPasswordProfile", () => {
	it("permite iniciar sesión sin código de invitación", () => {
		expect(
			buildPasswordProfile(
				{ flow: "signIn", email: " Ana@Example.com ", password: "x" },
				"secreto-123",
			),
		).toEqual({ email: "ana@example.com", name: "Usuario" });
	});

	it("exige el código correcto para registrarse", () => {
		const params = { flow: "signUp", email: "ana@example.com" };
		expect(() =>
			buildPasswordProfile({ ...params, inviteCode: "otro" }, "secreto-123"),
		).toThrow("Código de invitación inválido.");
		expect(
			buildPasswordProfile(
				{ ...params, inviteCode: "secreto-123" },
				"secreto-123",
			).email,
		).toBe("ana@example.com");
	});
});
