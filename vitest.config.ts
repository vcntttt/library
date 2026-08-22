import { configDefaults, defineConfig } from "vitest/config";
import viteTsConfigPaths from "vite-tsconfig-paths";

const config = defineConfig({
	plugins: [viteTsConfigPaths({ projects: ["./tsconfig.json"] })],
	test: {
		exclude: [...configDefaults.exclude, "e2e/**"],
		// providers.test.ts ejercita rutas de TMDB con fetch mockeado; la key
		// solo debe existir. Dummy para no depender del entorno local.
		env: { TMDB_API_KEY: "dummy-test-key-not-real" },
	},
});

export default config;
