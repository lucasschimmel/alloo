"use client";

import { Link } from "@tanstack/react-router";
import { useMutation, type useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
	Activity,
	ArrowLeft,
	FileLock2,
	Flag,
	LayoutDashboard,
	Scale,
	ShieldCheck,
	UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AuditPanel } from "@/components/admin/audit-panel";
import { ModerationPanel } from "@/components/admin/moderation-panel";
import { PrivacyPanel } from "@/components/admin/privacy-panel";
import { RolesPanel } from "@/components/admin/roles-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { api } from "../../../convex/_generated/api";

type Access = NonNullable<
	ReturnType<typeof useQuery<typeof api.staff.current>>
>;
type Permission = Access["permissions"][number];

const NAVIGATION = [
	{ id: "overview", label: "Vue d’ensemble", icon: LayoutDashboard },
	{
		id: "roles",
		label: "Équipe et rôles",
		icon: UsersRound,
		permission: "roles.read",
	},
	{
		id: "moderation",
		label: "Modération",
		icon: Flag,
		permission: "reports.read",
	},
	{
		id: "privacy",
		label: "Demandes RGPD",
		icon: FileLock2,
		permission: "privacy_requests.read",
	},
	{
		id: "audit",
		label: "Journal d’audit",
		icon: Scale,
		permission: "audit.read",
	},
] as const;

type SectionId = (typeof NAVIGATION)[number]["id"];

export function AdminDashboard({ access }: { access: Access }) {
	const [section, setSection] = useState<SectionId>("overview");
	const allowed = (permission?: Permission) =>
		permission === undefined || access.permissions.includes(permission);

	return (
		<div className="min-h-dvh bg-canvas text-foreground">
			<header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
				<div className="mx-auto flex h-14 max-w-[82rem] items-center gap-2.5 px-3 sm:px-5">
					<Button
						variant="ghost"
						size="icon"
						render={<Link to="/chat" />}
						nativeButton={false}
						aria-label="Retour aux conversations"
						className="size-9 rounded-lg"
					>
						<ArrowLeft />
					</Button>
					<div className="flex size-8 items-center justify-center rounded-lg bg-primary-subtle text-primary">
						<ShieldCheck className="size-[18px]" />
					</div>
					<div className="min-w-0">
						<h1 className="truncate text-sm font-semibold">
							Administration Alloo
						</h1>
						<p className="truncate text-[11px] text-muted-foreground">
							{access.roleLabels.join(" · ")}
						</p>
					</div>
					<div className="ml-auto hidden items-center gap-2 sm:flex">
						<Badge variant="outline">
							<Activity /> Accès journalisé
						</Badge>
					</div>
				</div>
			</header>

			<div className="mx-auto grid w-full max-w-[82rem] gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6 lg:py-6">
				<aside className="min-w-0">
					<nav
						className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1 lg:sticky lg:top-20 lg:flex-col lg:p-2"
						aria-label="Sections d’administration"
					>
						{NAVIGATION.filter((item) =>
							allowed("permission" in item ? item.permission : undefined),
						).map((item) => {
							const Icon = item.icon;
							const isCurrent = section === item.id;
							return (
								<button
									key={item.id}
									type="button"
									onClick={() => setSection(item.id)}
									aria-current={isCurrent ? "page" : undefined}
									className={cn(
										"flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium transition-colors lg:w-full",
										isCurrent
											? "bg-primary-subtle text-primary"
											: "text-muted-foreground hover:bg-accent hover:text-foreground",
									)}
								>
									<Icon className="size-4" /> {item.label}
								</button>
							);
						})}
					</nav>
				</aside>

				<main className="min-w-0 pb-10">
					{section === "overview" && (
						<Overview permissions={access.permissions} />
					)}
					{section === "roles" && allowed("roles.read") && (
						<RolesPanel canManage={allowed("roles.manage")} />
					)}
					{section === "moderation" && allowed("reports.read") && (
						<ModerationPanel permissions={access.permissions} />
					)}
					{section === "privacy" && allowed("privacy_requests.read") && (
						<PrivacyPanel canManage={allowed("privacy_requests.manage")} />
					)}
					{section === "audit" && allowed("audit.read") && <AuditPanel />}
				</main>
			</div>
		</div>
	);
}

function Overview({ permissions }: { permissions: Permission[] }) {
	const loadOverview = useMutation(api.staff.overview);
	const [overview, setOverview] = useState<
		FunctionReturnType<typeof api.staff.overview> | undefined
	>();
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		void loadOverview({})
			.then(setOverview)
			.catch((cause: unknown) => {
				setError(
					cause instanceof Error
						? cause.message
						: "Chargement du tableau de bord impossible",
				);
			});
	}, [loadOverview]);
	const cards = [
		permissions.includes("roles.read")
			? (["Équipe active", overview?.activeStaff, UsersRound] as const)
			: null,
		permissions.includes("reports.read")
			? (["Signalements en attente", overview?.pendingReports, Flag] as const)
			: null,
		permissions.includes("appeals.read")
			? (["Recours en attente", overview?.pendingAppeals, Scale] as const)
			: null,
		permissions.includes("privacy_requests.read")
			? (["Demandes RGPD", overview?.openPrivacyRequests, FileLock2] as const)
			: null,
	].filter((card) => card !== null);
	return (
		<section>
			<h2 className="text-xl font-semibold">Vue d’ensemble</h2>
			<p className="mt-1 text-sm text-muted-foreground">
				Les compteurs sont bornés pour garder le dashboard rapide et sobre en
				données.
			</p>
			{error && (
				<p role="alert" className="mt-3 text-sm text-destructive">
					{error}
				</p>
			)}
			<div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				{cards.map(([label, value, Icon]) => (
					<div
						key={label}
						className="rounded-xl border border-border bg-surface p-4"
					>
						<div className="flex items-center justify-between">
							<p className="text-xs font-medium text-muted-foreground">
								{label}
							</p>
							<Icon className="size-4 text-primary" />
						</div>
						<p className="mt-3 text-2xl font-semibold tabular-nums">
							{value ?? "—"}
						</p>
					</div>
				))}
			</div>
			{cards.length === 0 && (
				<p className="mt-5 rounded-xl border border-border bg-surface p-5 text-sm text-muted-foreground">
					Votre rôle donne accès aux outils autorisés, sans exposer les
					compteurs des autres équipes.
				</p>
			)}
			<div className="mt-5 rounded-xl border border-border bg-surface p-5">
				<h3 className="text-sm font-semibold">Principes de fonctionnement</h3>
				<ul className="mt-3 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
					<li>Les droits sont contrôlés côté serveur à chaque action.</li>
					<li>
						Un contenu n’est visible qu’après un signalement et une ouverture
						auditée.
					</li>
					<li>
						Les décisions sont motivées, réversibles et ouvertes au recours.
					</li>
				</ul>
			</div>
		</section>
	);
}
