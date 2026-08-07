"use client";

import { useMutation, useQuery } from "convex/react";
import { FileLock2, Flag, Scale, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

const REQUEST_TYPES = [
	["access", "Accès à mes données"],
	["export", "Exporter mes données"],
	["rectification", "Rectifier mes données"],
	["deletion", "Supprimer mon compte et mes données"],
	["objection", "M’opposer à un traitement"],
	["restriction", "Limiter un traitement"],
] as const;

type RequestType = (typeof REQUEST_TYPES)[number][0];

export function AccountGovernancePanel() {
	const enforcements = useQuery(api.moderation.myEnforcements);
	const appeals = useQuery(api.moderation.myAppeals);
	const reports = useQuery(api.moderation.myReports);
	const privacyRequests = useQuery(api.privacy.myRequests);
	const createAppeal = useMutation(api.moderation.createAppeal);
	const createPrivacyRequest = useMutation(api.privacy.createRequest);
	const [requestType, setRequestType] = useState<RequestType>("access");
	const [requestDetails, setRequestDetails] = useState("");
	const [appealFor, setAppealFor] = useState<Id<"accountEnforcements"> | null>(
		null,
	);
	const [appealReason, setAppealReason] = useState("");
	const [notice, setNotice] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	const submitPrivacy = async () => {
		setError(null);
		try {
			await createPrivacyRequest({
				type: requestType,
				details: requestDetails.trim() || undefined,
			});
			setRequestDetails("");
			setNotice(
				"Demande enregistrée. Son échéance est maintenant visible ci-dessous.",
			);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Demande impossible");
		}
	};

	const submitAppeal = async () => {
		if (!appealFor) return;
		setError(null);
		try {
			await createAppeal({ enforcementId: appealFor, reason: appealReason });
			setAppealFor(null);
			setAppealReason("");
			setNotice("Recours transmis à un autre modérateur.");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Recours impossible");
		}
	};

	return (
		<section className="space-y-4 border-t border-border pt-4">
			<div>
				<h3 className="text-sm font-semibold">
					Sécurité, décisions et données
				</h3>
				<p className="mt-1 text-xs text-muted-foreground">
					Suis tes signalements, conteste une décision et exerce tes droits sur
					tes données.
				</p>
			</div>
			{notice && (
				<p className="rounded-lg bg-primary-subtle p-2.5 text-xs text-primary">
					{notice}
				</p>
			)}
			{error && (
				<p
					role="alert"
					className="rounded-lg bg-destructive/10 p-2.5 text-xs text-destructive"
				>
					{error}
				</p>
			)}

			{enforcements && enforcements.length > 0 && (
				<div className="rounded-lg border border-border p-3">
					<h4 className="flex items-center gap-2 text-xs font-semibold">
						<ShieldAlert className="size-4 text-primary" /> Décisions concernant
						mon compte
					</h4>
					<div className="mt-2 space-y-2">
						{enforcements.map((enforcement) => (
							<div
								key={enforcement._id}
								className="rounded-md bg-surface-sunken p-2.5"
							>
								<div className="flex items-center gap-2">
									<Badge
										variant={
											enforcement.status === "active"
												? "destructive"
												: "outline"
										}
									>
										{enforcement.status}
									</Badge>
									<span className="text-xs font-medium">
										{enforcement.kind}
									</span>
								</div>
								<p className="mt-1.5 text-xs text-muted-foreground">
									{enforcement.userVisibleReason}
								</p>
								{enforcement.status === "active" &&
									!appeals?.some(
										(appeal) =>
											appeal.enforcementId === enforcement._id &&
											appeal.status === "pending",
									) && (
										<Button
											className="mt-2"
											size="sm"
											variant="outline"
											onClick={() => setAppealFor(enforcement._id)}
										>
											<Scale /> Contester
										</Button>
									)}
								{appealFor === enforcement._id && (
									<div className="mt-2 space-y-2">
										<Input
											value={appealReason}
											onChange={(event) => setAppealReason(event.target.value)}
											placeholder="Explique les faits ou le contexte à réexaminer"
										/>
										<Button
											size="sm"
											disabled={appealReason.trim().length < 10}
											onClick={() => void submitAppeal()}
										>
											Envoyer le recours
										</Button>
									</div>
								)}
							</div>
						))}
					</div>
				</div>
			)}

			<div className="rounded-lg border border-border p-3">
				<h4 className="flex items-center gap-2 text-xs font-semibold">
					<FileLock2 className="size-4 text-primary" /> Mes droits sur les
					données
				</h4>
				<div className="mt-2 grid gap-2">
					<select
						value={requestType}
						onChange={(event) =>
							setRequestType(event.target.value as RequestType)
						}
						className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus:ring-2 focus:ring-ring/30"
					>
						{REQUEST_TYPES.map(([value, label]) => (
							<option key={value} value={value}>
								{label}
							</option>
						))}
					</select>
					<Input
						value={requestDetails}
						onChange={(event) => setRequestDetails(event.target.value)}
						placeholder="Précisions facultatives"
					/>
					<Button
						size="sm"
						variant="outline"
						onClick={() => void submitPrivacy()}
					>
						Créer la demande
					</Button>
				</div>
				{privacyRequests && privacyRequests.length > 0 && (
					<div className="mt-3 space-y-1.5">
						{privacyRequests.slice(0, 5).map((request) => (
							<div
								key={request._id}
								className="flex items-center gap-2 text-xs"
							>
								<Badge variant="outline">{request.status}</Badge>
								<span className="flex-1">
									{REQUEST_TYPES.find(([value]) => value === request.type)?.[1]}
								</span>
								<time className="text-muted-foreground">
									échéance {new Date(request.dueAt).toLocaleDateString("fr-FR")}
								</time>
							</div>
						))}
					</div>
				)}
			</div>

			{reports && reports.length > 0 && (
				<div className="rounded-lg border border-border p-3">
					<h4 className="flex items-center gap-2 text-xs font-semibold">
						<Flag className="size-4 text-primary" /> Mes derniers signalements
					</h4>
					<div className="mt-2 space-y-1.5">
						{reports.slice(0, 5).map((report) => (
							<div key={report._id} className="flex items-center gap-2 text-xs">
								<Badge variant="outline">{report.status}</Badge>
								<span>{report.category}</span>
								<time className="ml-auto text-muted-foreground">
									{new Date(report.createdAt).toLocaleDateString("fr-FR")}
								</time>
							</div>
						))}
					</div>
				</div>
			)}
		</section>
	);
}
