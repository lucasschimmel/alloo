# ADR-002: Use TanStack Start for both frontends

Date: 2026-10-04
Status: accepted

## Context

The user authorized replacing Next.js in both the chat application and landing
page. The migration must preserve the existing Convex backend, authentication,
chat and call components, profile flow, deep links and PWA assets. The landing
page must retain server-rendered content. A framework change does not establish
a performance improvement without a controlled comparison.

## Decision drivers

- Preserve product behavior and existing Convex authorization boundaries.
- Use typed file routes and one Vite-based build workflow for both frontends.
- Keep authenticated browser state out of server rendering.
- Produce runnable Node services with explicit public configuration.

## Decision

We chose TanStack Start with TanStack Router, Vite and Nitro's Node adapter for
both apps. Initial pinned versions are Start `1.168.60`, Router `1.170.41`,
Vite `8.3.2`, and Nitro `3.0.260903-beta`. Nitro is a beta dependency and must be
validated deliberately when upgraded. Tooling requires Bun 1.3.14 or newer;
the server and build environment require Node.js 22.12.0 or newer.

Routes live in `src/routes/`, with a generated `src/routeTree.gen.ts` and a
router factory in `src/router.tsx`. The root shell provides HTML, metadata and
scripts. The landing page renders on the server. The app's pathless
`/_authenticated` parent uses `ssr: false`, retaining `/chat`, conversation,
profile, onboarding and administration URLs.

The existing Convex Auth React provider persists sessions in browser
localStorage. Its Convex client is created per mounted application, and OAuth
URL cleanup updates router history. Private data reads remain client-side;
there are no authenticated server loaders. UI redirects do not replace Convex
function authorization. Backend auth providers, Convex HTTP callback endpoints,
and the backend data model are unaffected by this framework decision. The
Convex SITE_URL must still match the intended frontend origin.

The app reads the public `VITE_CONVEX_URL`; the landing page reads
`VITE_APP_URL`. Vite configs explicitly accept the corresponding
`NEXT_PUBLIC_CONVEX_URL` and `NEXT_PUBLIC_APP_URL` aliases, with the Vite names
preferred. Rebuild when changing these values. Server credentials stay outside
the public variable namespace and belong in the backend deployment config.

Each service builds into `.output/` and starts with
`node .output/server/index.mjs`. Its start script selects `PORT`, then the
respective `ALLOO_APP_PORT` or `ALLOO_LANDING_PORT`, then defaults to 3000 or
3001. Deploy each frontend as a separate service. `next-themes` remains a
framework-independent React dependency. Fontsource provides local fonts and
static public files provide the manifest and icons.

## Consequences

### Positive

- Existing Convex APIs and product components continue to serve both browser
  navigation and direct route entry.
- Both frontends use typed routes and the same build and server approach.
- Request-local router construction and provider-local clients avoid shared
  authenticated state between server requests.

### Negative

- The beta Nitro adapter requires additional care during dependency upgrades.
- Private pages wait for browser session restoration; server-authenticated
  rendering would require a separate session design.
- Hosting must run the generated Node server and use the new output layout.

### Neutral

- Typechecking first generates route types with `tsr generate`; generated route
  trees are not edited manually.
- The migration makes no measured speed or bundle-size improvement claim.
- Unit and browser regression tests remain required. Live OAuth callbacks and
  authenticated two-device media behavior need a configured deployment; public
  browser smoke tests and backend unit tests do not validate those flows.

## Alternatives considered

### Retain Next.js

Keeping the existing framework would avoid this migration's routing and build
changes. It did not satisfy the authorized framework replacement.

### Add server-authenticated loaders during migration

This would require a session mechanism accessible on the server, beyond the
existing localStorage flow. It was excluded to preserve the auth architecture
and keep this migration focused on the frontend framework.

## References

- [TanStack Start build setup](https://tanstack.com/start/latest/docs/framework/react/build-from-scratch)
- [TanStack Start hosting](https://tanstack.com/start/latest/docs/framework/react/guide/hosting)
- [Selective SSR](https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr)
- [Convex Auth React provider](https://labs.convex.dev/auth/api_reference/react)
- [Convex OAuth configuration](https://labs.convex.dev/auth/config/oauth)
- [ADR-001: Platform authority and privacy by design](./001-platform-authority-and-privacy-by-design.md)
