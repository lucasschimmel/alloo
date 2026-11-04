import {
	createRootRoute,
	HeadContent,
	Link,
	Scripts,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import stylesUrl from "@/styles/globals.css?url";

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
		],
		links: [{ rel: "stylesheet", href: stylesUrl }],
	}),
	shellComponent: RootDocument,
	notFoundComponent: NotFound,
});

function RootDocument({ children }: { children: ReactNode }) {
	return (
		<html lang="fr" className="font-sans">
			<head>
				<HeadContent />
				<meta
					name="theme-color"
					media="(prefers-color-scheme: light)"
					content="#f7f8fa"
				/>
				<meta
					name="theme-color"
					media="(prefers-color-scheme: dark)"
					content="#1c1d21"
				/>
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}

function NotFound() {
	return (
		<main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
			<h1 className="text-2xl font-bold">Page introuvable</h1>
			<Link to="/" className="text-primary underline">
				Retour à l’accueil
			</Link>
		</main>
	);
}
