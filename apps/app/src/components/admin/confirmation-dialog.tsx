"use client";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function ConfirmationDialog({
	open,
	onOpenChange,
	title,
	description,
	confirmLabel,
	onConfirm,
	busy = false,
	danger = false,
	reason,
	onReasonChange,
	reasonPlaceholder = "Motif précis de cette action",
	minReasonLength = 3,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: string;
	confirmLabel: string;
	onConfirm: () => void;
	busy?: boolean;
	danger?: boolean;
	reason?: string;
	onReasonChange?: (reason: string) => void;
	reasonPlaceholder?: string;
	minReasonLength?: number;
}) {
	const requiresReason = reason !== undefined && onReasonChange !== undefined;
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				{requiresReason && (
					<Input
						value={reason}
						onChange={(event) => onReasonChange(event.target.value)}
						placeholder={reasonPlaceholder}
						autoFocus
					/>
				)}
				<DialogFooter>
					<Button
						variant="outline"
						disabled={busy}
						onClick={() => onOpenChange(false)}
					>
						Annuler
					</Button>
					<Button
						variant={danger ? "destructive" : "default"}
						disabled={
							busy || (requiresReason && reason.trim().length < minReasonLength)
						}
						onClick={onConfirm}
					>
						{busy ? "Traitement…" : confirmLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
