import type { Value } from "convex/values";

export function isValidInviteCode(received: unknown, expected: string | undefined) {
	if (!expected || typeof received !== "string") return false;
	if (received.length !== expected.length) return false;
	let diff = 0;
	for (let i = 0; i < expected.length; i++) {
		diff |= received.charCodeAt(i) ^ expected.charCodeAt(i);
	}
	return diff === 0;
}

// Perfil del proveedor Password. Convex Auth lo calcula en todos los flujos (también al
// iniciar sesión), así que el código de invitación solo se exige al registrarse.
export function buildPasswordProfile(
	params: Record<string, Value | undefined>,
	expectedInviteCode: string | undefined,
) {
	if (
		params.flow === "signUp" &&
		!isValidInviteCode(params.inviteCode, expectedInviteCode)
	) {
		throw new Error("Código de invitación inválido.");
	}
	const email = String(params.email ?? "").trim().toLowerCase();
	const name = String(params.name ?? "").trim() || "Usuario";
	return { email, name };
}
