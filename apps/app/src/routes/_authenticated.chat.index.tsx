import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/components/chat/empty-state";

/** Right pane when no conversation is open. The two-pane shell lives in `layout.tsx`. */
function ChatIndexPage() {
	return <EmptyState />;
}

export const Route = createFileRoute("/_authenticated/chat/")({
	component: ChatIndexPage,
});
