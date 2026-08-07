"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { CheckCircle2, Clock3, UserRoundCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ConfirmationDialog } from "@/components/admin/confirmation-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

export function PrivacyPanel({ canManage }: { canManage: boolean }) {
	const loadRequests = useMutation(api.privacy.listRequests);
	const assign = useMutation(api.privacy.assignRequest);
	const resolve = useMutation(api.privacy.resolveRequest);
	const [selected, setSelected] = useState<Id<"privacyRequests"> | null>(null);
	const [resolution, setResolution] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [pendingClose, setPendingClose] = useState<
		"completed" | "rejected" | null
	>(null);
	const [busy, setBusy] = useState(false);
	const [requests, setRequests] = useState<
		FunctionReturnType<typeof api.privacy.listRequests> | undefined
	>();

	const refresh = useCallback(async () => {
		try {
			const [submitted, inProgress] = await Promise.all([
				loadRequests({ status: "submitted" }),
				loadRequests({ status: "in_progress" }),
			]);
			setRequests([...submitted, ...inProgress]);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Chargement des demandes impossible",
			);
		}
	}, [loadRequests]);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	const close = async (status: "completed" | "rejected") => {
		if (!selected) return;
		setBusy(true);
		setError(null);
		try {
			await resolve({ requestId: selected, status, resolution });
			await refresh();
			setSelected(null);
			setResolution("");
			setPendingClose(null);
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "Mise à jour impossible",
			);
		} finally {
			setBusy(false);
		}
	};

	const claim = async (requestId: Id<"privacyRequests">) => {
		setError(null);
		try {
			await assign({ requestId });
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "Prise en charge impossible",
			);
		} finally {
			await refresh();
		}
	};

	return (
		<section>
			<h2 className="text-xl font-semibold">Demandes RGPD</h2>
			<p className="mt-1 text-sm text-muted-foreground">
				Échéance opérationnelle visible, historique conservé et traitement
				réservé aux rôles dédiés.
			</p>
			{error && (
				<p role="alert" className="mt-3 text-sm text-destructive">
					{error}
				</p>
			)}
			<div className="mt-5 overflow-hidden rounded-xl border border-border bg-surface">
				<div className="divide-y divide-border">
					{requests?.map((request) => {
						const overdue =
							request.dueAt < Date.now() &&
							request.status !== "completed" &&
							request.status !== "rejected";
						return (
							<div key={request._id} className="p-4">
								<div className="flex flex-wrap items-center gap-2">
									<Badge variant="secondary">{request.type}</Badge>
									<Badge variant={overdue ? "destructive" : "outline"}>
										{request.status}
									</Badge>
									<span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
										<Clock3 className="size-3" /> échéance{" "}
										{new Date(request.dueAt).toLocaleDateString("fr-FR")}
									</span>
								</div>
								<p className="mt-2 text-sm font-medium">
									{request.requester?.displayName ??
										request.requester?.username ??
										"Compte supprimé"}
								</p>
								{request.details && (
									<p className="mt-1 text-sm text-muted-foreground">
										{request.details}
									</p>
								)}
								{canManage &&
									request.status !== "completed" &&
									request.status !== "rejected" && (
										<div className="mt-3 flex flex-wrap gap-2">
											<Button
												size="sm"
												variant="outline"
												onClick={() => void claim(request._id)}
											>
												<UserRoundCheck /> Prendre en charge
											</Button>
											<Button
												size="sm"
												variant="ghost"
												onClick={() => setSelected(request._id)}
											>
												<CheckCircle2 /> Clôturer
											</Button>
										</div>
									)}
								{selected === request._id && (
									<div className="mt-3 flex flex-wrap gap-2">
										<Input
											className="min-w-64 flex-1"
											value={resolution}
											onChange={(event) => setResolution(event.target.value)}
											placeholder="Réponse et mesures effectivement réalisées"
										/>
										<Button
											size="sm"
											disabled={resolution.trim().length < 10}
											onClick={() => setPendingClose("completed")}
										>
											Terminée
										</Button>
										<Button
											size="sm"
											variant="outline"
											disabled={resolution.trim().length < 10}
											onClick={() => setPendingClose("rejected")}
										>
											Refus motivé
										</Button>
									</div>
								)}
							</div>
						);
					})}
					{requests?.length === 0 && (
						<p className="p-8 text-center text-sm text-muted-foreground">
							Aucune demande en cours.
						</p>
					)}
				</div>
			</div>
			<ConfirmationDialog
				open={pendingClose !== null}
				onOpenChange={(open) => {
					if (!open) setPendingClose(null);
				}}
				title={
					pendingClose === "completed"
						? "Confirmer la réalisation"
						: "Confirmer le refus"
				}
				description="La réponse saisie sera conservée dans le dossier de la demande et visible par la personne concernée."
				confirmLabel={
					pendingClose === "completed"
						? "Marquer terminée"
						: "Refuser la demande"
				}
				danger={pendingClose === "rejected"}
				busy={busy}
				onConfirm={() => {
					if (pendingClose) void close(pendingClose);
				}}
			/>
		</section>
	);
}
