import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
	// Compatibility for existing deployments; expose only this public URL.
	const legacy = loadEnv(mode, process.cwd(), "NEXT_PUBLIC_CONVEX_URL");
	const env = loadEnv(mode, process.cwd(), "VITE_CONVEX_URL");
	const convexUrl = env.VITE_CONVEX_URL ?? legacy.NEXT_PUBLIC_CONVEX_URL;
	if (!convexUrl)
		throw new Error(
			"Set VITE_CONVEX_URL to your public Convex deployment URL.",
		);
	return {
		resolve: {
			alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
		},
		define: { "import.meta.env.VITE_CONVEX_URL": JSON.stringify(convexUrl) },
		plugins: [
			tailwindcss(),
			tanstackStart(),
			nitro({ preset: "node" }),
			react(),
		],
		server: {
			port: Number(process.env.ALLOO_APP_PORT ?? 3000),
			strictPort: true,
		},
	};
});
