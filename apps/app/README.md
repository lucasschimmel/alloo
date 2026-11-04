# @alloo/app

The Alloo chat application: TanStack Start front end plus the Convex backend it talks
to. Setup, scripts and testing are documented in the
[repository README](../../README.md) — run everything from the repository root.

```
convex/    Schema, queries, mutations and actions, with their tests alongside
src/routes/  File routes (auth, chat, invite) — TanStack Router
src/router.tsx  Router factory; routeTree.gen.ts is generated
src/styles.css  Shared styles and design tokens
src/       components/ hooks/ lib/ providers/
```

Convex skips any file in `convex/` whose name contains more than one dot, which
is why the tests (`*.test.ts`) and their helpers (`test.setup.ts`) live next to
the functions without ever being deployed.

The root document supplies metadata, themes and a Convex client per mounted
application. The `/_authenticated` route is pathless and sets `ssr: false`;
its children keep their public URLs (`/chat`, `/admin`, `/setup-profile`,
`/onboarding`). Convex Auth restores the browser localStorage session, then the
client gate renders private routes. Convex functions remain responsible for
all authorization. OAuth providers and their Convex HTTP callback endpoints
are unchanged.

`next-themes` remains as a generic React theme provider. It does not require a
Next.js runtime. Fonts are self-hosted through Fontsource, and the PWA manifest
is served from `public/manifest.webmanifest`.

Run `bun run --cwd apps/app typecheck` to regenerate route types and check them.
Do not edit `src/routeTree.gen.ts` manually. See
[ADR-002](../../docs/adr/002-tanstack-start.md) for migration constraints.
