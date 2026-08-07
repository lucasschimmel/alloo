"use client";

import { useMutation } from "convex/react";
import { Flag } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

const CATEGORIES = [
	["harassment", "Harcèlement ou intimidation"],
	["spam", "Spam ou arnaque"],
	["hate", "Discours haineux"],
	["violence", "Violence ou menace"],
	["sexual_content", "Contenu sexuel non sollicité"],
	["self_harm", "Risque d’automutilation"],
	["other", "Autre"],
] as const;

type Category = (typeof CATEGORIES)[number][0];

export function ReportMessageDialog({
	messageId,
	open,
	onOpenChange,
}: {
	messageId: Id<"messages"> | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const createReport = useMutation(api.moderation.createReport);
	const [category, setCategory] = useState<Category>("harassment");
	const [details, setDetails] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [submitted, setSubmitted] = useState(false);

	const submit = async () => {
		if (!messageId) return;
		setSubmitting(true);
		setError(null);
		try {
			await createReport({
				messageId,
				category,
				details: details.trim() || undefined,
			});
			setSubmitted(true);
		} catch (cause) {
			setError(
				cause instanceof Error ? cause.message : "Signalement impossible",
			);
		} finally {
			setSubmitting(false);
		}
	};

	const close = () => {
		setCategory("harassment");
		setDetails("");
		setError(null);
		setSubmitted(false);
		onOpenChange(false);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => (next ? onOpenChange(true) : close())}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Flag className="size-4 text-primary" /> Signaler ce message
					</DialogTitle>
					<DialogDescription>
						Seul ce message pourra être ouvert par une personne habilitée. Le
						reste de la conversation n’est pas transmis. En cas de danger
						immédiat, contacte directement les services d’urgence locaux.
					</DialogDescription>
				</DialogHeader>
				{submitted ? (
					<>
						<div className="rounded-lg bg-primary-subtle p-3 text-sm text-primary">
							Signalement transmis. Tu peux suivre son statut depuis ton compte.
						</div>
						<DialogFooter>
							<Button onClick={close}>Fermer</Button>
						</DialogFooter>
					</>
				) : (
					<>
						<label className="space-y-1.5 text-sm font-medium">
							Motif
							<select
								value={category}
								onChange={(event) =>
									setCategory(event.target.value as Category)
								}
								className="mt-1 block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:ring-2 focus:ring-ring/30"
							>
								{CATEGORIES.map(([value, label]) => (
									<option key={value} value={value}>
										{label}
									</option>
								))}
							</select>
						</label>
						<label className="space-y-1.5 text-sm font-medium">
							Contexte facultatif
							<textarea
								value={details}
								onChange={(event) => setDetails(event.target.value)}
								maxLength={1000}
								rows={4}
								placeholder="Explique ce qui aidera à comprendre le signalement, sans ajouter de données inutiles."
								className="mt-1 block w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-ring/30"
							/>
						</label>
						{error && (
							<p role="alert" className="text-sm text-destructive">
								{error}
							</p>
						)}
						<DialogFooter>
							<Button variant="ghost" onClick={close}>
								Annuler
							</Button>
							<Button disabled={submitting} onClick={() => void submit()}>
								{submitting ? "Envoi…" : "Envoyer le signalement"}
							</Button>
						</DialogFooter>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
