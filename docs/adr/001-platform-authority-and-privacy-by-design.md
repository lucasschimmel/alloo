# ADR-001: Platform authority and privacy by design

Date: 2026-08-07
Status: accepted

## Context

Alloo needs a small operational team to handle abuse reports, user assistance and data-subject requests. Conversation-level `admin` membership cannot represent those platform responsibilities. Giving one global administrator unrestricted access would also conflict with least privilege, separation of duties and Alloo's promise of a quiet private messenger.

Moderation sometimes requires seeing reported material, but a general message browser or implicit owner access would turn an operational need into permanent surveillance capability. Decisions that restrict an account must also be explainable, reversible and open to independent appeal.

## Decision

Alloo uses a closed, server-enforced permission catalogue and six global roles: owner, administrator, moderator, support, privacy officer and auditor. Multiple active roles form an explicit union of permissions. Owner and administrator are governance roles, not superusers; they need a separate moderator assignment to open reported content or impose an enforcement.

Reported content is disclosed one message at a time through a mutation that records a controlled purpose code. Queue access is status-bounded: operational moderators receive only the safe identities needed to act, while governance and audit roles receive metadata only. Account enforcement is capability-scoped, time-bounded when appropriate, visible to the affected user and reviewable by a moderator other than the original decision-maker. Creating an enforcement and resolving its source report is one idempotent transaction.

Every privileged read and mutation appends a content-free audit event in the same Convex transaction. Audit reason codes accept identifiers only, so a caller cannot copy a message body into the global log. Events expire after 365 days. Staff assignments are revoked rather than overwritten, can expire, and carry assignment, review and revocation reasons. Data-subject requests have a dedicated workflow and are isolated from support and moderation permissions.

Closed reports stop exposing content immediately. Message pointers and free-form report material are erased after 90 days, and remaining report metadata after 365 days. Closed privacy requests, appeals and enforcement records expire after 365 days; ended role assignments expire after two years. The daily retention mutation processes bounded batches and reschedules itself when necessary.

Role reviews have an append-only rationale ledger and a visible annual due date. Appeal reviewers receive a minimized projection of the decision under review, including its scope, explanation, expiry and original decision maker. A pending appeal pins that enforcement record until a decision is possible. Ordinary-user history endpoints return purpose-built projections that omit staff identifiers, content pointers and retention internals.

## Consequences

### Positive

- A compromised support, audit or governance account cannot silently browse messages or moderate users.
- Access to sensitive reported content is exceptional, attributable and limited to the item placed in scope by the reporter.
- Users retain account, privacy-request and appeal access while messaging capabilities are restricted.
- The permission matrix is reviewable in one source file and covered by behavioral tests.

### Negative

- Small teams may need multiple role assignments for one person, adding deliberate operational friction.
- Convex Auth does not currently enforce staff MFA in application code; production operations must enforce it at the identity-provider level before launch.
- A 365-day audit period is an operational policy that must be reviewed against the deployed service's legal obligations and DPIA.

### Neutral

- Conversation `admin` remains unrelated to platform `administrator`.
- The first owner is created by a trusted internal bootstrap operation, never through a public self-service flow.
- Automated content scanning, impersonation, shadow bans and general message search remain out of scope.

## Alternatives Considered

### One global super-admin role

Every staff action and all content would be accessible to a single privileged role.

**Why rejected:** It prevents meaningful separation of duties and makes accidental or malicious access far more consequential.

### Reuse group administrator membership

Operational access would be granted by adding staff to conversations as group administrators.

**Why rejected:** It exposes staff presence to members, does not cover direct messages or privacy workflows, and conflates community governance with platform operations.

### General moderation message browser

Moderators could search all conversations and inspect surrounding history.

**Why rejected:** It is unnecessary for the report-driven workflow and creates a disproportionate surveillance surface.

## References

- [GDPR, Articles 5, 25 and 32](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- [CNIL: managing authorizations](https://www.cnil.fr/fr/securite-gerer-les-habilitations)
- [CNIL: logging recommendation](https://www.cnil.fr/fr/la-cnil-publie-une-recommandation-relative-aux-mesures-de-journalisation)
- [EDPB Guidelines 4/2019 on data protection by design and by default](https://www.edpb.europa.eu/documents/guideline/guidelines-42019-on-article-25-data-protection-by-design-and-by-default_en)
