"use client";

import { useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { FullPageSpinner } from "@/components/ui/spinner";
import { api } from "../../../../convex/_generated/api";

export default function AdminPage() {
	const access = useQuery(api.staff.current);
	const router = useRouter();

	useEffect(() => {
		if (access === null) router.replace("/chat");
	}, [access, router]);

	if (access === undefined) return <FullPageSpinner />;
	if (access === null) return <FullPageSpinner />;

	return <AdminDashboard access={access} />;
}
