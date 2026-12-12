import { frontendHealth, frontendResponse } from "@alloo/shared/http";
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { publicOrigin } from "./seo";

export default createServerEntry({
  async fetch(request, options) {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/healthz") return frontendHealth("alloo-landing");
    if (pathname === "/robots.txt") {
      const origin = publicOrigin();
      return frontendResponse(
        request,
        new Response(
          `User-agent: *\nAllow: /\n${origin ? `Sitemap: ${origin}/sitemap.xml\n` : ""}`,
          { headers: { "Content-Type": "text/plain; charset=utf-8" } },
        ),
      );
    }
    if (pathname === "/sitemap.xml" && publicOrigin()) {
      const urls = ["/", "/privacy", "/support"]
        .map((path) => `<url><loc>${publicOrigin()}${path}</loc></url>`)
        .join("");
      return frontendResponse(
        request,
        new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { headers: { "Content-Type": "application/xml; charset=utf-8" } },
        ),
      );
    }
    return frontendResponse(request, await handler.fetch(request, options));
  },
});
