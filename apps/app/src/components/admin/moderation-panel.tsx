"use client";

import { useMutation, type useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Eye, Gavel, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ConfirmationDialog } from "@/components/admin/confirmation-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

type Permission = NonNullable<
	ReturnType<typeof useQuery<typeof api.staff.current>>
>["permissions"][number];
type PendingDecision =
	| { type: "restriction" }
	| {
			type: "appeal";
			appealId: Id<"moderationAppeals">;
			decision: "upheld" | "overturned";
	  };

export function ModerationPanel({
	permissions,
}: {
	permissions: Permission[];
}) {
	const loadReports = useMutation(api.moderation.listReports);
	const loadAppeals = useMutation(api.moderation.listAppeals);
	const openReport = useMutation(api.moderation.openReport);
	const updateReport = useMutation(api.moderation.updateReport);
	const createEnforcement = useMutation(api.moderation.createEnforcement);
	const decideAppeal = useMutation(api.moderation.decideAppeal);
	const [opened, setOpened] = useState<{
		reportId: Id<"moderationReports">;
		targetId: Id<"users">;
		content: string;
	} | null>(null);
	const [visibleReason, setVisibleReason] = useState("");
	const [decisionReason, setDecisionReason] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [pendingDecision, setPendingDecision] =
		useState<PendingDecision | null>(null);
	const [busy, setBusy] = useState(false);
	const [reports, setReports] = useState<
		FunctionReturnType<typeof api.moderation.listReports> | undefined
	>();
	const [appeals, setAppeals] = useState<
		FunctionReturnType<typeof api.moderation.listAppeals> | undefined
	>();

	const refreshReports = useCallback(async () => {
		try {
			const [pending, reviewing] = await Promise.all([
				loadReports({ status: "pending" }),
				loadReports({ status: "reviewing" }),
			]);
			setReports([...pending, ...reviewing]);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Chargement des signalements impossible",
			);
		}
	}, [loadReports]);

	const refreshAppeals = useCallback(async () => {
		if (!permissions.includes("appeals.read")) return;
		try {
			setAppeals(await loadAppeals({ status: "pending" }));
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Chargement des recours impossible",
			);
		}
	}, [loadAppeals, permissions]);

	useEffect(() => {
		void refreshReports();
		void refreshAppeals();
	}, [refreshAppeals, refreshReports]);

	const inspect = async (
		reportId: Id<"moderationReports">,
		targetId: Id<"users">,
	) => {
		setError(null);
		try {
			const result = await openReport({
				reportId,
				reason: "Consultation depuis la file de modération attribuée",
			});
			setOpened({ reportId, targetId, content: result.message.content });
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Ouverture impossible");
		}
	};

	const restrict = async () => {
		if (!opened) return;
		setBusy(true);
		setError(null);
		try {
			await createEnforcement({
				userId: opened.targetId,
				reportId: opened.reportId,
				kind: "restriction",
				restrictedCapabilities: ["send_messages"],
				reasonCode: "reported_message_violation",
				userVisibleReason: visibleReason,
				expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
			});
			await refreshReports();
			setOpened(null);
			setVisibleReason("");
			setPendingDecision(null);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Décision impossible");
		} finally {
			setBusy(false);
		}
	};

	const claim = async (reportId: Id<"moderationReports">) => {
		setError(null);
		try {
			await updateReport({ reportId, status: "reviewing" });
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "Prise en charge impossible",
			);
		} finally {
			await refreshReports();
		}
	};

	const decide = async (
		appealId: Id<"moderationAppeals">,
		decision: "upheld" | "overturned",
	) => {
		setBusy(true);
		setError(null);
		try {
			await decideAppeal({ appealId, decision, reason: decisionReason });
			setDecisionReason("");
			setPendingDecision(null);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Recours impossible");
		} finally {
			setBusy(false);
			await refreshAppeals();
		}
	};

	return (
		<section>
			<h2 className="text-xl font-semibold">Modération</h2>
			<p className="mt-1 text-sm text-muted-foreground">
				La file ne contient aucun message. Son contenu est révélé unitaire­ment
				et chaque ouverture est journalisée.
			</p>
			{error && (
				<p
					role="alert"
					className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
				>
					{error}
				</p>
			)}
			<div className="mt-5 grid gap-5 xl:grid-cols-2">
				<div className="overflow-hidden rounded-xl border border-border bg-surface">
					<div className="border-b border-border px-4 py-3">
						<h3 className="text-sm font-semibold">Signalements</h3>
					</div>
					<div className="divide-y divide-border">
						{reports?.map((report) => (
							<div key={report._id} className="p-4">
								<div className="flex flex-wrap items-center gap-2">
									<Badge
										variant={
											report.priority === "high" ? "destructive" : "secondary"
										}
									>
										{report.priority}
									</Badge>
									<Badge variant="outline">{report.category}</Badge>
									<span className="ml-auto text-xs text-muted-foreground">
										{new Date(report._creationTime).toLocaleDateString("fr-FR")}
									</span>
								</div>
								<p className="mt-2 text-sm">
									{report.reporter?.displayName ??
										report.reporter?.username ??
										"Compte supprimé"}{" "}
									signale{" "}
									{report.target?.displayName ??
										report.target?.username ??
										"un compte"}
								</p>
								<div className="mt-3 flex gap-2">
									{permissions.includes("reported_content.read") &&
										report.status === "reviewing" &&
										report.target && (
											<Button
												size="sm"
												variant="outline"
												onClick={() =>
													report.target &&
													void inspect(report._id, report.target._id)
												}
											>
												<Eye /> Ouvrir le message
											</Button>
										)}
									{permissions.includes("reports.manage") &&
										report.status === "pending" && (
											<Button
												size="sm"
												variant="ghost"
												onClick={() => void claim(report._id)}
											>
												Prendre en charge
											</Button>
										)}
								</div>
							</div>
						))}
						{reports?.length === 0 && (
							<p className="p-6 text-center text-sm text-muted-foreground">
								Aucun signalement.
							</p>
						)}
					</div>
				</div>

				{opened && (
					<div className="rounded-xl border border-primary/30 bg-surface p-4 shadow-e1">
						<h3 className="flex items-center gap-2 text-sm font-semibold">
							<ShieldAlert className="size-4 text-primary" /> Contenu révélé
							pour cette instruction
						</h3>
						<blockquote className="mt-3 rounded-lg bg-surface-sunken p-3 text-sm">
							{opened.content}
						</blockquote>
						{permissions.includes("enforcements.manage") && (
							<>
								<Input
									className="mt-3"
									value={visibleReason}
									onChange={(event) => setVisibleReason(event.target.value)}
									placeholder="Motif clair et visible par la personne concernée"
								/>
								<div className="mt-3 flex flex-wrap gap-2">
									<Button
										size="sm"
										disabled={visibleReason.trim().length < 10}
										onClick={() => setPendingDecision({ type: "restriction" })}
									>
										<Gavel /> Restreindre les messages 7 jours
									</Button>
									<Button
										size="sm"
										variant="ghost"
										onClick={() => {
											setOpened(null);
											setVisibleReason("");
										}}
									>
										Fermer
									</Button>
								</div>
							</>
						)}
					</div>
				)}
			</div>

			{appeals && (
				<div className="mt-5 overflow-hidden rounded-xl border border-border bg-surface">
					<div className="border-b border-border px-4 py-3">
						<h3 className="text-sm font-semibold">Recours</h3>
					</div>
					<div className="divide-y divide-border">
						{appeals.map((appeal) => (
							<div key={appeal._id} className="p-4">
								<div className="flex items-center gap-2">
									<Badge variant="outline">{appeal.status}</Badge>
									<span className="text-xs text-muted-foreground">
										{new Date(appeal.createdAt).toLocaleDateString("fr-FR")}
									</span>
								</div>
								{appeal.reason && (
									<p className="mt-2 text-sm">{appeal.reason}</p>
								)}
								{appeal.enforcement && (
									<div className="mt-3 rounded-lg bg-surface-sunken p-3 text-xs">
										<div className="flex flex-wrap items-center gap-2">
											<Badge variant="secondary">
												{appeal.enforcement.kind}
											</Badge>
											<span>{appeal.enforcement.status}</span>
										</div>
										{appeal.enforcement.userVisibleReason && (
											<p className="mt-2 text-muted-foreground">
												{appeal.enforcement.userVisibleReason}
											</p>
										)}
										{appeal.enforcement.restrictedCapabilities && (
											<p className="mt-1 text-muted-foreground">
												Portée :{" "}
												{appeal.enforcement.restrictedCapabilities.join(", ") ||
													"avertissement sans restriction"}
											</p>
										)}
										<p className="mt-1 text-muted-foreground">
											Décision initiale :{" "}
											{appeal.enforcement.createdBy?.displayName ??
												appeal.enforcement.createdBy?.username ??
												"compte supprimé"}
										</p>
									</div>
								)}
								{permissions.includes("appeals.manage") &&
									appeal.status === "pending" && (
										<div className="mt-3 flex flex-wrap gap-2">
											<Input
												value={decisionReason}
												onChange={(event) =>
													setDecisionReason(event.target.value)
												}
												placeholder="Motivation de la décision"
												className="min-w-64 flex-1"
											/>
											<Button
												size="sm"
												variant="outline"
												disabled={
													decisionReason.trim().length < 10 || !appeal.canDecide
												}
												onClick={() =>
													setPendingDecision({
														type: "appeal",
														appealId: appeal._id,
														decision: "upheld",
													})
												}
											>
												Confirmer
											</Button>
											<Button
												size="sm"
												disabled={
													decisionReason.trim().length < 10 || !appeal.canDecide
												}
												onClick={() =>
													setPendingDecision({
														type: "appeal",
														appealId: appeal._id,
														decision: "overturned",
													})
												}
											>
												Annuler la sanction
											</Button>
										</div>
									)}
							</div>
						))}
						{appeals.length === 0 && (
							<p className="p-6 text-center text-sm text-muted-foreground">
								Aucun recours.
							</p>
						)}
					</div>
				</div>
			)}
			<ConfirmationDialog
				open={pendingDecision !== null}
				onOpenChange={(open) => {
					if (!open) setPendingDecision(null);
				}}
				title={
					pendingDecision?.type === "restriction"
						? "Confirmer la restriction"
						: pendingDecision?.decision === "overturned"
							? "Annuler la sanction"
							: "Maintenir la sanction"
				}
				description={
					pendingDecision?.type === "restriction"
						? "L’envoi de messages sera bloqué pendant sept jours. Le motif déjà saisi sera visible par la personne concernée."
						: "La motivation saisie sera communiquée dans l’historique du recours."
				}
				confirmLabel={
					pendingDecision?.type === "restriction"
						? "Appliquer 7 jours"
						: pendingDecision?.decision === "overturned"
							? "Annuler la sanction"
							: "Maintenir la sanction"
				}
				danger={
					pendingDecision?.type === "restriction" ||
					pendingDecision?.decision === "upheld"
				}
				busy={busy}
				onConfirm={() => {
					if (pendingDecision?.type === "restriction") void restrict();
					if (pendingDecision?.type === "appeal")
						void decide(pendingDecision.appealId, pendingDecision.decision);
				}}
			/>
		</section>
	);
}
