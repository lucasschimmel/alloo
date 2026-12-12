# Public website

Owns SSR landing, privacy and support. Run `bun run dev:landing` at the root. VITE_APP_ORIGIN links to the independent messenger. This application has no backend/auth dependency. See [architecture](../../specs/monorepo.md).

## Landing identity and behavior

Bricolage Grotesque headings and Figtree body are self-hosted. Ivory, electric blue and lime tokens are scoped to `.landing-page`; the messenger keeps its existing identity. The messenger scene uses HTML/CSS and fictitious conversations. Its vertical tabs support Up/Down and Home/End. GSAP loads as optional enhancement, honors reduced motion, pauses outside the scene and in hidden tabs, and exposes a pause button. FAQ uses native `details` elements.

Set `VITE_LANDING_ORIGIN` to the actual public HTTPS origin when building for release. Home canonical, absolute social URLs and `/sitemap.xml` are emitted only for that configured origin; no domain is invented for a local preview. `/robots.txt` is served by the Worker. `social-card.png` is the raster social preview; the SVG source is retained beside it.

## Verification

`bunx playwright test tests/e2e/landing.spec.ts` covers SSR/metadata, CTA destinations, public documents, conversation keyboard navigation, FAQ, motion pause, mobile menu, reduced motion and normal-motion resize bounds. It requires only the landing server. `public.spec.ts` additionally needs the web application.

Lighthouse 13.5.0, mobile simulation on the local production preview, 2026-10-16: SEO 100, accessibility 100, best practices 100, performance 82. The local preview serves uncompressed HTTP assets. These are lab measurements, not production field data or a full accessibility certification. Browser checks use Chromium; real-device/Safari/Firefox validation remains outside this pass.

## Photography

Demonstration portraits are locally stored, optimized WebP images from Unsplash. They depict illustrative people, not customers or testimonials:

- Camille / call portrait: [Unsplash source image](https://images.unsplash.com/photo-1534528741775-53994a69daeb).
- Jules: [Unsplash source image](https://images.unsplash.com/photo-1500648767791-00dcc994a43e).
- Léa: [Unsplash source image](https://images.unsplash.com/photo-1524504388940-b1c1722653e1).

Primary implementation references: [GSAP matchMedia](https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/) and [TanStack head management](https://tanstack.com/router/latest/docs/guide/document-head-management).
