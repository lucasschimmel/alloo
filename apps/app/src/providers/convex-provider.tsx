import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { useRouter } from "@tanstack/react-router";
import { ConvexReactClient } from "convex/react";
import { type ReactNode, useState } from "react";

export function ConvexProvider({ children }: { children: ReactNode }) {
	// One client per mounted application, never shared between SSR requests.
	const [client] = useState(
		() => new ConvexReactClient(import.meta.env.VITE_CONVEX_URL),
	);
	const router = useRouter();
	return (
		<ConvexAuthProvider
			client={client}
			replaceURL={(url) => router.history.replace(url)}
		>
			{children}
		</ConvexAuthProvider>
	);
}
