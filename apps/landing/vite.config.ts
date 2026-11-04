import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
	// Keep existing deployments working while they adopt the Vite public variable.
	const publicEnv = loadEnv(mode, process.cwd(), [
		"VITE_APP_URL",
		"NEXT_PUBLIC_APP_URL",
	]);
	const appUrl =
		process.env.VITE_APP_URL ??
		publicEnv.VITE_APP_URL ??
		process.env.NEXT_PUBLIC_APP_URL ??
		publicEnv.NEXT_PUBLIC_APP_URL;

	return {
		resolve: {
			alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
		},
		define: appUrl
			? { "import.meta.env.VITE_APP_URL": JSON.stringify(appUrl) }
			: {},
		server: {
			port: Number(process.env.PORT ?? process.env.ALLOO_LANDING_PORT ?? 3001),
			strictPort: true,
		},
		plugins: [
			tailwindcss(),
			tanstackStart(),
			nitro({ preset: "node" }),
			react(),
		],
	};
});
