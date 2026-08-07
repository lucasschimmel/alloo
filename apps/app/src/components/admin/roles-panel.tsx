"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Search, ShieldPlus, UserRoundCheck, UserRoundX } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ConfirmationDialog } from "@/components/admin/confirmation-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

const ROLES = [
	["owner", "Propriétaire"],
	["administrator", "Administrateur"],
	["moderator", "Modérateur"],
	["support", "Support"],
	["privacy_officer", "Délégué RGPD"],
	["auditor", "Auditeur"],
] as const;

type Role = (typeof ROLES)[number][0];
type PendingAction =
	| { type: "grant"; userId: Id<"users"> }
	| { type: "review"; assignmentId: Id<"platformRoleAssignments"> }
	| { type: "revoke"; assignmentId: Id<"platformRoleAssignments"> };

const ACCESS_REVIEW_INTERVAL_MS = 365 * 24 * 60 * 60 * 1000;

export function RolesPanel({ canManage }: { canManage: boolean }) {
	const loadAssignments = useMutation(api.staff.listAssignments);
	const searchUsers = useMutation(api.staff.searchUsers);
	const assignRole = useMutation(api.staff.assignRole);
	const revokeRole = useMutation(api.staff.revokeRole);
	const reviewAssignment = useMutation(api.staff.reviewAssignment);
	const [search, setSearch] = useState("");
	const [role, setRole] = useState<Role>("support");
	const [reason, setReason] = useState("");
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [pendingAction, setPendingAction] = useState<PendingAction | null>(
		null,
	);
	const [actionReason, setActionReason] = useState("");
	const [assignments, setAssignments] = useState<
		FunctionReturnType<typeof api.staff.listAssignments> | undefined
	>();
	const [results, setResults] = useState<
		FunctionReturnType<typeof api.staff.searchUsers> | undefined
	>();

	const refreshAssignments = useCallback(async () => {
		try {
			setAssignments(await loadAssignments({}));
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Chargement des rôles impossible",
			);
		}
	}, [loadAssignments]);

	useEffect(() => {
		void refreshAssignments();
	}, [refreshAssignments]);

	useEffect(() => {
		const normalized = search.trim();
		if (normalized.length < 2) {
			setResults(undefined);
			return;
		}
		const timeout = window.setTimeout(() => {
			void searchUsers({ search: normalized })
				.then(setResults)
				.catch((cause: unknown) => {
					setError(
						cause instanceof Error
							? cause.message
							: "Recherche utilisateur impossible",
					);
				});
		}, 250);
		return () => window.clearTimeout(timeout);
	}, [search, searchUsers]);

	const grant = async (userId: Id<"users">) => {
		setBusy(userId);
		setError(null);
		try {
			await assignRole({ userId, role, reason });
			await refreshAssignments();
			setSearch("");
			setReason("");
			setPendingAction(null);
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "Attribution impossible",
			);
		} finally {
			setBusy(null);
		}
	};

	const revoke = async (assignmentId: Id<"platformRoleAssignments">) => {
		setBusy(assignmentId);
		setError(null);
		try {
			await revokeRole({ assignmentId, reason: actionReason });
			await refreshAssignments();
			setPendingAction(null);
			setActionReason("");
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "Révocation impossible",
			);
		} finally {
			setBusy(null);
		}
	};

	const review = async (assignmentId: Id<"platformRoleAssignments">) => {
		setBusy(assignmentId);
		setError(null);
		try {
			await reviewAssignment({ assignmentId, reason: actionReason });
			await refreshAssignments();
			setPendingAction(null);
			setActionReason("");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Revue impossible");
		} finally {
			setBusy(null);
		}
	};

	return (
		<section>
			<h2 className="text-xl font-semibold">Équipe et rôles</h2>
			<p className="mt-1 text-sm text-muted-foreground">
				Les rôles globaux sont indépendants des rôles dans les groupes. Les
				cumuls sont explicites.
			</p>
			{error && (
				<p role="alert" className="mt-3 text-sm text-destructive">
					{error}
				</p>
			)}

			{canManage && (
				<div className="mt-5 rounded-xl border border-border bg-surface p-4 shadow-e1">
					<h3 className="flex items-center gap-2 text-sm font-semibold">
						<ShieldPlus className="size-4 text-primary" /> Attribuer un rôle
					</h3>
					<div className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px]">
						<div className="relative">
							<Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
							<Input
								value={search}
								onChange={(event) => setSearch(event.target.value)}
								placeholder="Username (2 caractères minimum)"
								className="pl-9"
							/>
						</div>
						<select
							value={role}
							onChange={(event) => setRole(event.target.value as Role)}
							className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30"
						>
							{ROLES.map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
					</div>
					<Input
						className="mt-2"
						value={reason}
						onChange={(event) => setReason(event.target.value)}
						placeholder="Motif obligatoire de l’attribution"
					/>
					{results && results.length > 0 && (
						<div className="mt-2 divide-y divide-border rounded-lg border border-border">
							{results.map((user) => (
								<div key={user._id} className="flex items-center gap-3 p-2.5">
									<UserAvatar
										src={user.image}
										fallback={user.displayName ?? user.username ?? "?"}
										size="sm"
									/>
									<div className="min-w-0 flex-1">
										<p className="truncate text-sm font-medium">
											{user.displayName ?? user.username}
										</p>
										<p className="truncate text-xs text-muted-foreground">
											@{user.username}
										</p>
									</div>
									<Button
										size="sm"
										disabled={reason.trim().length < 3 || busy === user._id}
										onClick={() =>
											setPendingAction({ type: "grant", userId: user._id })
										}
									>
										Attribuer
									</Button>
								</div>
							))}
						</div>
					)}
				</div>
			)}

			<div className="mt-5 overflow-hidden rounded-xl border border-border bg-surface">
				<div className="border-b border-border px-4 py-3">
					<h3 className="text-sm font-semibold">Historique des attributions</h3>
				</div>
				<div className="divide-y divide-border">
					{assignments?.map((assignment) => {
						const isActive =
							assignment.revokedAt === undefined &&
							(assignment.expiresAt === undefined ||
								assignment.expiresAt > Date.now());
						const reviewDueAt =
							(assignment.lastReviewedAt ?? assignment.assignedAt) +
							ACCESS_REVIEW_INTERVAL_MS;
						const reviewOverdue = isActive && reviewDueAt <= Date.now();
						return (
							<div
								key={assignment._id}
								className="flex flex-wrap items-center gap-3 px-4 py-3"
							>
								<UserAvatar
									src={assignment.user?.image}
									fallback={
										assignment.user?.displayName ??
										assignment.user?.username ??
										"?"
									}
									size="sm"
								/>
								<div className="min-w-40 flex-1">
									<p className="truncate text-sm font-medium">
										{assignment.user?.displayName ??
											assignment.user?.username ??
											"Compte supprimé"}
									</p>
									<p className="text-xs text-muted-foreground">
										{assignment.reason}
									</p>
									<p className="mt-1 text-xs text-muted-foreground">
										Revue {reviewOverdue ? "en retard depuis le" : "prévue le"}{" "}
										{new Date(reviewDueAt).toLocaleDateString("fr-FR")}
									</p>
								</div>
								<Badge variant={isActive ? "secondary" : "outline"}>
									{ROLES.find(([value]) => value === assignment.role)?.[1]}
								</Badge>
								<Badge variant={isActive ? "default" : "outline"}>
									{isActive ? "Actif" : "Inactif"}
								</Badge>
								{reviewOverdue && (
									<Badge variant="destructive">Revue en retard</Badge>
								)}
								{canManage && isActive && (
									<div className="flex gap-1">
										<Button
											variant="ghost"
											size="sm"
											onClick={() => {
												setActionReason("");
												setPendingAction({
													type: "review",
													assignmentId: assignment._id,
												});
											}}
										>
											<UserRoundCheck /> Revoir
										</Button>
										<Button
											variant="ghost"
											size="sm"
											className="text-destructive"
											onClick={() => {
												setActionReason("");
												setPendingAction({
													type: "revoke",
													assignmentId: assignment._id,
												});
											}}
										>
											<UserRoundX /> Révoquer
										</Button>
									</div>
								)}
							</div>
						);
					})}
					{assignments?.length === 0 && (
						<p className="p-6 text-center text-sm text-muted-foreground">
							Aucune attribution.
						</p>
					)}
				</div>
			</div>
			<ConfirmationDialog
				open={pendingAction !== null}
				onOpenChange={(open) => {
					if (!open) {
						setPendingAction(null);
						setActionReason("");
					}
				}}
				title={
					pendingAction?.type === "grant"
						? "Confirmer l’attribution"
						: pendingAction?.type === "review"
							? "Documenter la revue d’accès"
							: "Confirmer la révocation"
				}
				description={
					pendingAction?.type === "grant"
						? `Le rôle ${role} sera actif à l’échelle de toute la plateforme avec le motif saisi.`
						: pendingAction?.type === "review"
							? "Consignez les éléments vérifiés et la raison du maintien de cet accès."
							: "Cet accès sera retiré immédiatement et l’action sera auditée."
				}
				confirmLabel={
					pendingAction?.type === "grant"
						? "Attribuer le rôle"
						: pendingAction?.type === "review"
							? "Enregistrer la revue"
							: "Révoquer le rôle"
				}
				danger={pendingAction?.type === "revoke"}
				busy={busy !== null}
				reason={pendingAction?.type === "grant" ? undefined : actionReason}
				onReasonChange={
					pendingAction?.type === "grant" ? undefined : setActionReason
				}
				onConfirm={() => {
					if (pendingAction?.type === "grant") void grant(pendingAction.userId);
					if (pendingAction?.type === "review")
						void review(pendingAction.assignmentId);
					if (pendingAction?.type === "revoke")
						void revoke(pendingAction.assignmentId);
				}}
			/>
		</section>
	);
}
