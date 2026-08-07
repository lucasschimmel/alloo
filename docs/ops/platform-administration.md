# Platform administration runbook

This runbook is for the people who deploy and operate Alloo. It describes application controls, not legal advice. Confirm the documented retention periods, response deadlines and moderation policy with the organisation responsible for the deployed service before production launch.

## Before production launch

- Require multi-factor authentication for every staff identity at the configured identity provider. The current application does not claim to enforce MFA itself.
- Complete a data protection impact assessment if the deployed processing is likely to create a high risk for individuals.
- Publish privacy, moderation, appeal and contact notices in language users can understand.
- Name the people responsible for owner, privacy and moderation duties. Avoid assigning every role to one account.
- Configure a real Convex deployment and verify the daily `platform retention` cron, including role expiry, report redaction and terminal-record deletion.
- Run `bun run verify` and `bun audit` from a clean checkout.

## Bootstrap the first owner

1. Create and verify the owner's ordinary Alloo account.
2. In the trusted Convex dashboard, find the account ID in the `users` table.
3. Run the internal mutation `staff:bootstrapOwner` with that ID and a specific reason, for example:

   ```json
   {
     "userId": "<convex-user-id>",
     "reason": "Initial production owner approved by <name/date>"
   }
   ```

4. Confirm that one `platformRoleAssignments` row and one `role.bootstrap_owner` audit event were written.
5. Sign in as the owner, open `/admin`, and assign operational roles to separate verified accounts.

The bootstrap mutation refuses to run once an active owner exists. Public functions cannot self-promote, and the last active owner cannot be revoked.

## Permission matrix

| Role | Intended access | Explicit exclusions |
| --- | --- | --- |
| Owner | Governance, role management, privacy operations, audit | No reported content, enforcement or appeal decisions without moderator role |
| Administrator | Same operational governance permissions as owner | Cannot grant or revoke owner/administrator; no implicit moderation |
| Moderator | Report queue, one-item content access, enforcement and appeals | No role management, privacy operations, global audit or general message access |
| Support | Safe username directory | No reports, content, enforcement, roles, privacy or audit |
| Privacy officer | Safe directory and data-subject requests | No moderation, roles or global audit |
| Auditor | Read-only role/report/appeal/privacy metadata and audit | No content and no mutations |

The executable source of truth is `apps/app/convex/platformPolicy.ts`.

## Routine operations

### Review staff access

- Review active assignments at least quarterly and after every team change.
- Use the dashboard's visible due/overdue date to prioritize reviews. Record a specific rationale: each review is appended to `platformRoleReviews` and the global audit receives only its content-free reason code.
- Confirm grants and revocations in the Alloo dialog; role revocation always requires a specific reason.
- Prefer expiring assignments for temporary cover.
- Investigate an account that repeatedly opens reported content without claiming or resolving reports.

### Handle a report

1. Claim the report before opening content.
2. Open only when the queue metadata is insufficient; this writes the content-free `report.content_opened` audit event atomically.
3. Apply the least restrictive capability and shortest reasonable duration.
4. Write a factual user-visible reason. Never paste unrelated message content into notes or audit reasons.
5. Resolve or dismiss the report with a reason. A sanction and its report resolution commit in one transaction.

Do not monitor conversations generally. Alloo has no general message browser, impersonation mode or automated content scanner.

### Handle an appeal

- The reviewer must not be the moderator who created the enforcement.
- Reassess the displayed enforcement scope, user-visible reason, expiry and original decision maker before deciding.
- Overturning an appeal revokes the active enforcement in the same transaction.
- Give the user a concrete decision reason without exposing another person's private data.

### Handle a data-subject request

- Assign the request to a privacy officer or authorised governance operator.
- Verify identity proportionately; do not request more identity evidence than necessary.
- Treat the displayed 30-day date as an operational target, not a substitute for legal analysis of extensions or exceptions.
- Record what was actually completed. Closing a ticket does not itself export, rectify or erase Convex data.

## Retention and incidents

- Privileged audit events are deleted 365 days after creation by a bounded daily job.
- A closed report cannot be reopened. Its message/conversation pointers and free-form details are erased 90 days after closure; the remaining report metadata is deleted 365 days after closure.
- Closed privacy requests, decided appeals and terminal enforcement records are deleted 365 days after closure. A pending appeal prevents deletion of its enforcement record; expired or already revoked decisions cannot receive a new appeal.
- Revoked or expired role assignments are deleted two years after the authority ended; active assignments remain necessary to enforce access.
- These are initial purpose-based product limits, not universal legal answers. The controller must document and, where necessary, shorten or lawfully adjust them in its records of processing and DPIA.
- If privileged access is suspected to be compromised, revoke the assignment, disable the identity at the provider, preserve relevant audit metadata and follow the organisation's breach-response process.
- Never copy production messages, report details or personal data into issue trackers, logs or test fixtures.

## Verification checklist

```bash
bun install --frozen-lockfile
bun run lint
bun run typecheck
bun run test
export NEXT_PUBLIC_CONVEX_URL=https://example.convex.cloud
bun --filter @alloo/app build
bun audit
```

The placeholder Convex URL is suitable only for compile-time verification. A deployed application must use its actual generated Convex URL.

All staff lists and dashboards are bounded, role-projected mutations rather than unaudited queries. Each access appends a content-free event containing an action, target, reason code, actor when human, and timestamp; the audit screen resolves that actor to a safe identity or labels an automated event as “Système Alloo”. Free-form operational explanations stay in their narrowly authorized workflow record and are never copied into the global audit log. Public self-service queries similarly use explicit user-facing projections and never return internal staff IDs or lifecycle timestamps.
