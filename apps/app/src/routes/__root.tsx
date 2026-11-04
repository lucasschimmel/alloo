import {
	createRootRoute,
	HeadContent,
	Link,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ConvexProvider } from "@/providers/convex-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import "@fontsource-variable/figtree";
import "@fontsource-variable/geist-mono";
import "../styles.css";

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover",
			},
			{ title: "Alloo — Juste discuter. Rien d'autre." },
			{
				name: "description",
				content:
					"Chat minimaliste dans ton navigateur. Messages privés et groupes, zéro bloat. Gratuit.",
			},
			{ name: "application-name", content: "Alloo" },
			{ name: "apple-mobile-web-app-capable", content: "yes" },
			{ name: "apple-mobile-web-app-title", content: "Alloo" },
			{ name: "apple-mobile-web-app-status-bar-style", content: "default" },
		],
		links: [
			{ rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
			{ rel: "apple-touch-icon", href: "/icon.svg" },
			{ rel: "manifest", href: "/manifest.webmanifest" },
		],
	}),
	shellComponent: Document,
	component: App,
	notFoundComponent: () => (
		<main className="flex min-h-dvh flex-col items-center justify-center gap-4">
			<h1>Page introuvable</h1>
			<Link to="/chat">Retour aux conversations</Link>
		</main>
	),
	errorComponent: ({ reset }) => (
		<main className="flex min-h-dvh flex-col items-center justify-center gap-4">
			<h1>Impossible d’afficher cette page</h1>
			<button type="button" onClick={reset}>
				Réessayer
			</button>
		</main>
	),
});

function App() {
	return (
		<ThemeProvider>
			<ConvexProvider>
				<Outlet />
			</ConvexProvider>
		</ThemeProvider>
	);
}

function Document({ children }: { children: ReactNode }) {
	return (
		<html lang="fr" suppressHydrationWarning className="antialiased font-sans">
			<head>
				<HeadContent />
				<meta
					name="theme-color"
					content="#f7f8fa"
					media="(prefers-color-scheme: light)"
				/>
				<meta
					name="theme-color"
					content="#1c1d21"
					media="(prefers-color-scheme: dark)"
				/>
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}
