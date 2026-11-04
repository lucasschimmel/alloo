# App framework conventions

This app uses TanStack Start, TanStack Router, Vite and the Nitro Node adapter.
Check installed package versions and current official documentation before
changing framework APIs.

- Routes live in `src/routes/`; `src/router.tsx` creates a router per request.
- Run `bun run --cwd apps/app typecheck` to regenerate `src/routeTree.gen.ts`
  and check types. Never edit the generated route tree manually.
- Keep private routes under the pathless `/_authenticated` parent with
  `ssr: false`. Browser localStorage authentication is unavailable to server
  loaders; Convex functions enforce authorization independently of UI gates.
- Instantiate the Convex client inside the provider, never as shared server
  state. Preserve the router-aware OAuth URL cleanup.
- Browser configuration uses `VITE_CONVEX_URL`. The Vite config explicitly
  accepts `NEXT_PUBLIC_CONVEX_URL` for compatibility; do not expose server
  credentials through public environment variables.
- Shared styles and semantic tokens live in `src/styles.css`.
- Production builds emit `.output/`; the start script runs its Node server.
  Validate Nitro adapter upgrades against production builds and browser tests.
