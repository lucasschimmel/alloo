import {
	createFileRoute,
	Outlet,
	useNavigate,
	useParams,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { useCurrentUser } from "@/hooks/use-current-user";
import { cn } from "@/lib/utils";
import type { Id } from "../../convex/_generated/dataModel";

/**
 * Two-pane chat shell.
 *
 * The selected conversation lives in the URL (`/chat/<id>`), not in component
 * state, so deep links, browser back/forward and a page refresh all work. This
 * layout keeps the sidebar mounted across navigations; `children` is the right
 * pane (the empty state at `/chat`, a conversation at `/chat/<id>`).
 *
 * Full-bleed by design: the app owns the whole viewport. On mobile only one
 * pane is visible at a time; both show from `md` up.
 */
function ChatShellLayout() {
	const { user, isLoading } = useCurrentUser();
	const navigate = useNavigate();
	const params = useParams({ strict: false });
	const selectedConversation =
		(params?.conversationId as Id<"conversations"> | undefined) ?? null;

	useEffect(() => {
		if (isLoading || !user) return;
		if (!user.username) {
			navigate({ to: "/setup-profile", replace: true });
			return;
		}
		if (!user.onboardingCompleted) {
			navigate({ to: "/onboarding", replace: true });
			return;
		}
		// An invite link followed before signing in parks the code here; now that
		// the account is usable, finish the join instead of dropping the invite.
		const pendingInvite = sessionStorage.getItem("pendingInvite");
		if (pendingInvite) {
			sessionStorage.removeItem("pendingInvite");
			navigate({
				to: "/invite/$code",
				params: { code: pendingInvite },
				replace: true,
			});
		}
	}, [user, isLoading, navigate]);

	return (
		<div className="flex h-dvh overflow-hidden bg-canvas">
			<div
				className={cn(
					"w-full flex-shrink-0 border-border md:block md:w-[312px] md:border-r lg:w-[344px] xl:w-[376px]",
					selectedConversation ? "hidden" : "block",
				)}
			>
				<Sidebar selectedConversation={selectedConversation} />
			</div>
			<div
				className={cn(
					"min-w-0 flex-1 md:block",
					selectedConversation ? "block" : "hidden",
				)}
			>
				<Outlet />
			</div>
		</div>
	);
}

export const Route = createFileRoute("/_authenticated/chat")({
	component: ChatShellLayout,
});
