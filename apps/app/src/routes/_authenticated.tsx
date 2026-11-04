import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useConvexAuth, useMutation } from "convex/react";
import { useEffect } from "react";
import { CallProvider } from "@/components/call/call-provider";
import { FullPageSpinner } from "@/components/ui/spinner";
import { api } from "../../convex/_generated/api";

function ChatLayout() {
	const { isAuthenticated, isLoading } = useConvexAuth();
	const navigate = useNavigate();
	const setOnlineStatus = useMutation(api.users.setOnlineStatus);

	useEffect(() => {
		if (!isLoading && !isAuthenticated) {
			navigate({ to: "/login", replace: true });
		}
	}, [isAuthenticated, isLoading, navigate]);

	useEffect(() => {
		if (!isAuthenticated) return;
		const sessionId = crypto.randomUUID();

		// Initial ping
		void setOnlineStatus({ isOnline: true, sessionId });

		// Heartbeat every 30s to keep lastSeenAt fresh
		const heartbeat = setInterval(() => {
			if (!document.hidden) {
				void setOnlineStatus({ isOnline: true, sessionId });
			}
		}, 30_000);

		const handleVisibilityChange = () => {
			void setOnlineStatus({ isOnline: !document.hidden, sessionId });
		};

		document.addEventListener("visibilitychange", handleVisibilityChange);

		return () => {
			clearInterval(heartbeat);
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			void setOnlineStatus({ isOnline: false, sessionId });
		};
	}, [isAuthenticated, setOnlineStatus]);

	if (isLoading) {
		return <FullPageSpinner />;
	}

	if (!isAuthenticated) return null;

	return (
		<CallProvider>
			<Outlet />
		</CallProvider>
	);
}

export const Route = createFileRoute("/_authenticated")({
	component: ChatLayout,
	ssr: false,
});
