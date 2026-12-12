export const landingTitle = "Alloo — Moins de scroll. Plus de liens.";
export const landingDescription =
  "Retrouvez vos proches sur Alloo : messages, groupes et appels audio ou vidéo. Une messagerie simple, directement dans votre navigateur, sur mobile et ordinateur.";

export function publicOrigin() {
  const configured = import.meta.env.VITE_LANDING_ORIGIN;
  if (!configured) return undefined;
  try {
    const url = new URL(configured);
    return url.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      ? url.origin
      : undefined;
  } catch {
    return undefined;
  }
}

export function landingHead() {
  const origin = publicOrigin();
  return {
    meta: [
      { title: landingTitle },
      { name: "description", content: landingDescription },
      { name: "theme-color", content: "#f7f8f2" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "fr_FR" },
      { property: "og:site_name", content: "Alloo" },
      { property: "og:title", content: landingTitle },
      { property: "og:description", content: landingDescription },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: landingTitle },
      { name: "twitter:description", content: landingDescription },
      ...(origin
        ? [
            { property: "og:url", content: `${origin}/` },
            { property: "og:image", content: `${origin}/social-card.png` },
            { name: "twitter:image", content: `${origin}/social-card.png` },
          ]
        : []),
    ],
    links: [
      {
        rel: "preload",
        href: headingFont,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous" as const,
      },
      ...(origin ? [{ rel: "canonical", href: `${origin}/` }] : []),
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Alloo",
          description: landingDescription,
          applicationCategory: "CommunicationApplication",
          operatingSystem: "Web",
          inLanguage: "fr",
          featureList: ["Messages privés", "Conversations de groupe", "Appels audio et vidéo"],
          ...(origin ? { url: `${origin}/` } : {}),
        }).replace(/</g, "\\u003c"),
      },
    ],
  };
}

import headingFont from "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2?url";
