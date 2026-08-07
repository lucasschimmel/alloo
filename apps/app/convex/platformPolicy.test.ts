import { describe, expect, it } from "vitest";
import {
	hasPermission,
	permissionsForRoles,
	ROLE_PERMISSIONS,
} from "./platformPolicy";

describe("platform role policy", () => {
	it("T-AC1 grants no implicit moderation power to governance roles", () => {
		for (const role of ["owner", "administrator"] as const) {
			expect(ROLE_PERMISSIONS[role]).not.toContain("reported_content.read");
			expect(ROLE_PERMISSIONS[role]).not.toContain("enforcements.manage");
			expect(ROLE_PERMISSIONS[role]).not.toContain("reports.manage");
		}
	});

	it("T-AC2 keeps support limited to the directory", () => {
		expect(ROLE_PERMISSIONS.support).toEqual([
			"dashboard.access",
			"users.read",
		]);
	});

	it("T-AC3 keeps privacy and audit duties separated", () => {
		expect(hasPermission(["privacy_officer"], "privacy_requests.manage")).toBe(
			true,
		);
		expect(hasPermission(["privacy_officer"], "audit.read")).toBe(false);
		expect(hasPermission(["auditor"], "audit.read")).toBe(true);
		expect(hasPermission(["auditor"], "privacy_requests.manage")).toBe(false);
	});

	it("T-AC4 unions multiple active roles without duplicates", () => {
		const permissions = permissionsForRoles(["support", "moderator"]);
		expect(permissions).toContain("users.read");
		expect(permissions).toContain("enforcements.manage");
		expect(permissions.filter((p) => p === "users.read")).toHaveLength(1);
	});

	it("T-AC5 matches the complete reviewed permission matrix", () => {
		expect(ROLE_PERMISSIONS).toEqual({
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
		});
	});
});
