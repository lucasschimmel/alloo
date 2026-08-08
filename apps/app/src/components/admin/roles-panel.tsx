"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
	Clock3,
	Search,
	ShieldPlus,
	UserRoundCheck,
	UserRoundX,
	UsersRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmationDialog } from "@/components/admin/confirmation-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";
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

const ROLE_DETAILS: Record<(typeof ROLES)[number][0], string> = {
	owner:
		"Gouvernance des accès, de la confidentialité et de l’audit, sans modération implicite.",
	administrator:
		"Gouvernance opérationnelle, sans attribution propriétaire/administrateur ni modération implicite.",
	moderator:
		"Traitement des signalements, restrictions ciblées et examen des recours.",
	support:
		"Accès minimal au dashboard et aux seules données utilisateur utiles au support.",
	privacy_officer:
		"Prise en charge des demandes liées aux droits sur les données.",
	auditor: "Lecture seule des métadonnées autorisées et du journal d’audit.",
};

type Role = (typeof ROLES)[number][0];
type PendingAction =
	| {
			type: "grant";
			userId: Id<"users">;
			targetLabel: string;
			targetUsername?: string;
	  }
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
		let cancelled = false;
		setResults(undefined);
		const timeout = window.setTimeout(() => {
			void searchUsers({ search: normalized })
				.then((users) => {
					if (!cancelled) setResults(users);
				})
				.catch((cause: unknown) => {
					if (!cancelled) {
						setError(
							cause instanceof Error
								? cause.message
								: "Recherche utilisateur impossible",
						);
					}
				});
		}, 250);
		return () => {
			cancelled = true;
			window.clearTimeout(timeout);
		};
	}, [search, searchUsers]);

	const orderedAssignments = useMemo(() => {
		if (!assignments) return undefined;
		const now = Date.now();
		return [...assignments].sort((left, right) => {
			const leftActive =
				left.revokedAt === undefined &&
				(left.expiresAt === undefined || left.expiresAt > now);
			const rightActive =
				right.revokedAt === undefined &&
				(right.expiresAt === undefined || right.expiresAt > now);
			if (leftActive !== rightActive) return rightActive ? 1 : -1;
			return right.assignedAt - left.assignedAt;
		});
	}, [assignments]);

	const activeCount =
		orderedAssignments?.filter(
			(assignment) =>
				assignment.revokedAt === undefined &&
				(assignment.expiresAt === undefined ||
					assignment.expiresAt > Date.now()),
		).length ?? 0;
	const selectedRoleLabel =
		ROLES.find(([value]) => value === role)?.[1] ?? role;
	const pendingGrantTarget =
		pendingAction?.type === "grant"
			? `${pendingAction.targetLabel}${pendingAction.targetUsername ? ` (@${pendingAction.targetUsername})` : ""}`
			: null;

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
		<section aria-labelledby="roles-title">
			<div className="flex flex-wrap items-end justify-between gap-3">
				<div>
					<h2 id="roles-title" className="text-xl font-semibold tracking-tight">
						Équipe et rôles
					</h2>
					<p className="mt-1 max-w-2xl text-sm text-muted-foreground">
						Gérez les accès à l’échelle d’Alloo. Les rôles de plateforme sont
						indépendants de ceux des groupes.
					</p>
				</div>
				{orderedAssignments && (
					<Badge variant="outline" className="h-6 px-2.5 tabular-nums">
						{activeCount} accès {activeCount === 1 ? "actif" : "actifs"}
					</Badge>
				)}
			</div>

			{error && (
				<p
					role="alert"
					className="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
				>
					{error}
				</p>
			)}

			<div
				className={cn(
					"mt-5 grid items-start gap-4",
					canManage && "xl:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]",
				)}
			>
				{canManage && (
					<aside className="overflow-hidden rounded-xl border border-border bg-surface xl:sticky xl:top-20">
						<div className="border-b border-border px-4 py-3.5">
							<h3 className="flex items-center gap-2 text-sm font-semibold">
								<ShieldPlus className="size-4 text-primary" /> Attribuer un rôle
							</h3>
							<p className="mt-1 text-xs text-muted-foreground">
								Choisissez une personne, son périmètre, puis justifiez l’accès.
							</p>
						</div>

						<div className="space-y-4 p-4">
							<label
								htmlFor="role-account-search"
								className="block space-y-1.5"
							>
								<span className="text-xs font-medium">Compte</span>
								<div className="relative">
									<Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
									<Input
										id="role-account-search"
										value={search}
										onChange={(event) => setSearch(event.target.value)}
										placeholder="Rechercher par username"
										aria-describedby="account-search-hint"
										className="h-10 bg-surface pl-9 text-sm"
									/>
								</div>
								<span
									id="account-search-hint"
									className="block text-[11px] text-muted-foreground"
								>
									Deux caractères minimum. Seules les informations utiles sont
									affichées.
								</span>
							</label>

							<label htmlFor="platform-role" className="block space-y-1.5">
								<span className="text-xs font-medium">Rôle de plateforme</span>
								<select
									id="platform-role"
									value={role}
									onChange={(event) => setRole(event.target.value as Role)}
									aria-describedby="platform-role-description"
									className="h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
								>
									{ROLES.map(([value, label]) => (
										<option key={value} value={value}>
											{label}
										</option>
									))}
								</select>
								<span
									id="platform-role-description"
									className="block text-[11px] leading-relaxed text-muted-foreground"
								>
									{ROLE_DETAILS[role]}
								</span>
							</label>

							<label
								htmlFor="role-assignment-reason"
								className="block space-y-1.5"
							>
								<span className="text-xs font-medium">Motif de l’accès</span>
								<Input
									id="role-assignment-reason"
									className="h-10 bg-surface text-sm"
									value={reason}
									onChange={(event) => setReason(event.target.value)}
									placeholder="Ex. permanence support d’août"
									minLength={3}
									maxLength={500}
									aria-describedby="role-assignment-reason-hint"
								/>
								<span
									id="role-assignment-reason-hint"
									className="block text-[11px] text-muted-foreground"
								>
									3 caractères minimum. Ce motif reste dans le dossier d’accès.
								</span>
							</label>

							<div aria-live="polite">
								{search.trim().length < 2 && (
									<p className="rounded-lg bg-surface-sunken px-3 py-2.5 text-xs text-muted-foreground">
										Saisissez un username pour choisir le compte destinataire.
									</p>
								)}
								{search.trim().length >= 2 && results === undefined && (
									<p className="px-1 py-2 text-xs text-muted-foreground">
										Recherche en cours…
									</p>
								)}
								{results?.length === 0 && (
									<p className="rounded-lg border border-border px-3 py-2.5 text-xs text-muted-foreground">
										Aucun compte ne correspond à cette recherche.
									</p>
								)}
								{results && results.length > 0 && (
									<div className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
										{results.map((user) => (
											<div
												key={user._id}
												className="flex items-center gap-2.5 p-2.5"
											>
												<UserAvatar
													src={user.image}
													fallback={user.displayName ?? user.username ?? "?"}
													size="sm"
												/>
												<div className="min-w-0 flex-1">
													<p className="truncate text-sm font-medium">
														{user.displayName ?? user.username}
													</p>
													<p className="truncate text-[11px] text-muted-foreground">
														@{user.username}
													</p>
												</div>
												<Button
													size="lg"
													className="h-9"
													disabled={
														reason.trim().length < 3 || busy === user._id
													}
													onClick={() =>
														setPendingAction({
															type: "grant",
															userId: user._id,
															targetLabel:
																user.displayName ?? user.username ?? "Compte",
															targetUsername: user.username,
														})
													}
												>
													Choisir
												</Button>
											</div>
										))}
									</div>
								)}
							</div>
						</div>
					</aside>
				)}

				<div className="overflow-hidden rounded-xl border border-border bg-surface">
					<div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
						<div>
							<h3 className="flex items-center gap-2 text-sm font-semibold">
								<UsersRound className="size-4 text-primary" /> Accès attribués
							</h3>
							<p className="mt-1 text-xs text-muted-foreground">
								Les accès actifs sont affichés en premier.
							</p>
						</div>
						{orderedAssignments && (
							<span className="text-xs tabular-nums text-muted-foreground">
								{orderedAssignments.length} au total
							</span>
						)}
					</div>

					<div className="divide-y divide-border">
						{orderedAssignments?.map((assignment) => {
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
									className="grid gap-3 px-4 py-4 sm:grid-cols-[auto_minmax(0,1fr)]"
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
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2">
											<p className="min-w-0 truncate text-sm font-semibold">
												{assignment.user?.displayName ??
													assignment.user?.username ??
													"Compte supprimé"}
											</p>
											<Badge variant="secondary">
												{
													ROLES.find(
														([value]) => value === assignment.role,
													)?.[1]
												}
											</Badge>
											<Badge
												variant="outline"
												className={cn(
													isActive
														? "bg-surface-sunken text-foreground"
														: "text-muted-foreground",
												)}
											>
												{isActive ? "Actif" : "Inactif"}
											</Badge>
											{reviewOverdue && (
												<Badge variant="destructive">Revue en retard</Badge>
											)}
										</div>
										{assignment.user?.username && (
											<p className="mt-0.5 text-[11px] text-muted-foreground">
												@{assignment.user.username}
											</p>
										)}
										{assignment.reason && (
											<p className="mt-2 text-xs text-muted-foreground">
												Motif : {assignment.reason}
											</p>
										)}
										<p
											className={cn(
												"mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground",
												reviewOverdue && "text-destructive",
											)}
										>
											<Clock3 className="size-3" />
											Revue{" "}
											{reviewOverdue ? "en retard depuis le" : "prévue le"}{" "}
											{new Date(reviewDueAt).toLocaleDateString("fr-FR")}
										</p>

										{canManage && isActive && (
											<div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
												<Button
													variant="outline"
													size="lg"
													className="h-9"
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
													variant="destructive"
													size="lg"
													className="h-9"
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
								</div>
							);
						})}
						{orderedAssignments?.length === 0 && (
							<p className="p-6 text-center text-sm text-muted-foreground">
								Aucune attribution.
							</p>
						)}
						{orderedAssignments === undefined && (
							<p className="p-6 text-center text-sm text-muted-foreground">
								Chargement des accès…
							</p>
						)}
					</div>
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
						? `Le rôle ${selectedRoleLabel} sera attribué à ${pendingGrantTarget} à l’échelle de toute la plateforme avec le motif saisi.`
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
