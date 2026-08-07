export const PLATFORM_ROLES = [
	"owner",
	"administrator",
	"moderator",
	"support",
	"privacy_officer",
	"auditor",
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const PLATFORM_PERMISSIONS = [
	"dashboard.access",
	"users.read",
	"roles.read",
	"roles.manage",
	"reports.read",
	"reports.manage",
	"reported_content.read",
	"enforcements.manage",
	"appeals.read",
	"appeals.manage",
	"privacy_requests.read",
	"privacy_requests.manage",
	"audit.read",
] as const;

export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];

/**
 * Closed, reviewable role matrix. There are intentionally no wildcards or
 * implicit “super-admin” permissions.
 */
export const ROLE_PERMISSIONS: Record<
	PlatformRole,
	readonly PlatformPermission[]
> = {
	owner: [
		"dashboard.access",
		"users.read",
		"roles.read",
		"roles.manage",
		"reports.read",
		"appeals.read",
		"privacy_requests.read",
		"privacy_requests.manage",
		"audit.read",
	],
	administrator: [
		"dashboard.access",
		"users.read",
		"roles.read",
		"roles.manage",
		"reports.read",
		"appeals.read",
		"privacy_requests.read",
		"privacy_requests.manage",
		"audit.read",
	],
	moderator: [
		"dashboard.access",
		"users.read",
		"reports.read",
		"reports.manage",
		"reported_content.read",
		"enforcements.manage",
		"appeals.read",
		"appeals.manage",
	],
	support: ["dashboard.access", "users.read"],
	privacy_officer: [
		"dashboard.access",
		"users.read",
		"privacy_requests.read",
		"privacy_requests.manage",
	],
	auditor: [
		"dashboard.access",
		"roles.read",
		"reports.read",
		"appeals.read",
		"privacy_requests.read",
		"audit.read",
	],
};

export const ROLE_LABELS: Record<PlatformRole, string> = {
	owner: "Propriétaire",
	administrator: "Administrateur",
	moderator: "Modérateur",
	support: "Support",
	privacy_officer: "Délégué à la protection des données",
	auditor: "Auditeur",
};

export const AUDIT_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const REPORT_CONTENT_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
export const REPORT_RECORD_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const OPERATIONAL_RECORD_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const ROLE_RECORD_RETENTION_MS = 2 * 365 * 24 * 60 * 60 * 1000;

export function permissionsForRoles(
	roles: readonly PlatformRole[],
): PlatformPermission[] {
	const permissions = new Set<PlatformPermission>();
	for (const role of roles) {
		for (const permission of ROLE_PERMISSIONS[role])
			permissions.add(permission);
	}
	return PLATFORM_PERMISSIONS.filter((permission) =>
		permissions.has(permission),
	);
}

export function hasPermission(
	roles: readonly PlatformRole[],
	permission: PlatformPermission,
): boolean {
	return roles.some((role) => ROLE_PERMISSIONS[role].includes(permission));
}
