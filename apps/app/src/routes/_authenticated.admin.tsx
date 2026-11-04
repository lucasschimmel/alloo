import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { useEffect } from "react";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { FullPageSpinner } from "@/components/ui/spinner";
import { api } from "../../convex/_generated/api";

function AdminPage() {
	const access = useQuery(api.staff.current);
	const navigate = useNavigate();

	useEffect(() => {
		if (access === null) navigate({ to: "/chat", replace: true });
	}, [access, navigate]);

	if (access === undefined) return <FullPageSpinner />;
	if (access === null) return <FullPageSpinner />;

	return <AdminDashboard access={access} />;
}

export const Route = createFileRoute("/_authenticated/admin")({
	component: AdminPage,
});
