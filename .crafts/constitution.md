---
criticity: production
design: active
updated: 2026-08-07
---
# Constitution — Alloo

## Principles

1. Every backend operation authenticates the caller and enforces authorization at the data boundary; the UI is never a security boundary.
2. Staff access follows least privilege and separation of duties; no global role grants silent, unrestricted access to message content.
3. Personal data is collected, exposed, and retained only for an explicit product, safety, support, or legal purpose.
4. Every privileged read or mutation is attributable to one staff identity and recorded in an append-only audit trail without copying message content into logs.
5. Moderation decisions are explainable, reversible where possible, and open to review by a different staff member.
6. Authorization and privacy guarantees ship with behavioral tests that fail closed when identity, scope, or policy is missing.

## Conventions

- Bun workspaces and Turborepo; TanStack Start, TanStack Router, Vite, Nitro (Node adapter), React, TypeScript, Convex, Tailwind CSS v4, Base UI, Vitest, Playwright, and Biome.
- Conventional commits in English; kebab-case source files; named exports; strict TypeScript with explicit Convex validators.
- Convex queries used by reactive clients tolerate unauthenticated startup where appropriate; privileged mutations always fail explicitly.
- Existing components, hooks, helpers, and semantic design tokens are extended before new primitives are introduced.

## Design

`apps/app/DESIGN.md` is active and authoritative. The administration surface uses the same calm, dense, blue visual system and does not introduce a separate “enterprise dashboard” aesthetic.
