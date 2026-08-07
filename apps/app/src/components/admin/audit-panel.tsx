"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { History } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "../../../convex/_generated/api";

export function AuditPanel() {
	const listAudit = useMutation(api.audit.list);
	type AuditEvent = FunctionReturnType<typeof api.audit.list>["page"][number];
	const [results, setResults] = useState<AuditEvent[]>([]);
	const [cursor, setCursor] = useState<string | null>(null);
	const [isDone, setIsDone] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const loadMore = async () => {
		if (loading || isDone) return;
		setLoading(true);
		try {
			setError(null);
			const page = await listAudit({
				paginationOpts: { numItems: 30, cursor },
			});
			setResults((current) => [...current, ...page.page]);
			setCursor(page.continueCursor);
			setIsDone(page.isDone);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Chargement de l’audit impossible",
			);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		setLoading(true);
		void listAudit({ paginationOpts: { numItems: 30, cursor: null } })
			.then((page) => {
				setResults(page.page);
				setCursor(page.continueCursor);
				setIsDone(page.isDone);
			})
			.catch((cause: unknown) => {
				setError(
					cause instanceof Error
						? cause.message
						: "Chargement de l’audit impossible",
				);
			})
			.finally(() => setLoading(false));
	}, [listAudit]);
	return (
		<section>
			<h2 className="text-xl font-semibold">Journal d’audit</h2>
			<p className="mt-1 text-sm text-muted-foreground">
				Métadonnées des actions privilégiées, sans historique de conversation ni
				contenu de message. Conservation : 365 jours.
			</p>
			{error && (
				<p role="alert" className="mt-3 text-sm text-destructive">
					{error}
				</p>
			)}
			<div className="mt-5 overflow-hidden rounded-xl border border-border bg-surface">
				<div className="divide-y divide-border">
					{results.map((event) => (
						<div
							key={event._id}
							className="flex flex-wrap items-center gap-3 px-4 py-3"
						>
							<div className="flex size-8 items-center justify-center rounded-lg bg-surface-sunken">
								<History className="size-4 text-muted-foreground" />
							</div>
							<div className="min-w-52 flex-1">
								<p className="text-sm font-medium">{event.action}</p>
								<p className="truncate text-xs text-muted-foreground">
									{event.targetType} · {event.targetId}
								</p>
								<p className="truncate text-xs text-muted-foreground">
									Acteur :{" "}
									{event.actor?.displayName ??
										event.actor?.username ??
										(event.actorId ? event.actorId : "Système Alloo")}
								</p>
							</div>
							<Badge variant="outline">{event.reasonCode}</Badge>
							<time className="text-xs text-muted-foreground">
								{new Date(event.createdAt).toLocaleString("fr-FR")}
							</time>
						</div>
					))}
					{results.length === 0 && isDone && (
						<p className="p-8 text-center text-sm text-muted-foreground">
							Aucun événement.
						</p>
					)}
				</div>
			</div>
			{!isDone && (
				<div className="mt-4 text-center">
					<Button
						variant="outline"
						disabled={loading}
						onClick={() => void loadMore()}
					>
						{loading ? "Chargement…" : "Charger la suite"}
					</Button>
				</div>
			)}
		</section>
	);
}
