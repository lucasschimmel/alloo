import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useConvexAuth } from "convex/react";
import { useEffect } from "react";
import { FullPageSpinner } from "@/components/ui/spinner";

function Home() {
	const { isAuthenticated, isLoading } = useConvexAuth();
	const navigate = useNavigate();

	useEffect(() => {
		if (isLoading) return;
		if (isAuthenticated) {
			navigate({ to: "/chat", replace: true });
		} else {
			navigate({ to: "/login", replace: true });
		}
	}, [isAuthenticated, isLoading, navigate]);

	return <FullPageSpinner label="Chargement…" />;
}

export const Route = createFileRoute("/")({ component: Home });
