import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { buildPasswordProfile } from "./lib/invite-code";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
	providers: [
		Password({
			profile: (params) =>
				buildPasswordProfile(params, process.env.SIGNUP_INVITE_CODE?.trim()),
		}),
	],
});
