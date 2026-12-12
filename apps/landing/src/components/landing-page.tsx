import { ArrowDown, ArrowUpRight, Menu, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConversationScene } from "./conversation-scene";
import { appHref } from "./landing-content";
import {
  Anywhere,
  Closing,
  Faq,
  Features,
  LandingFooter,
  Manifesto,
  Principles,
} from "./landing-sections";
import { AppLink, Brand } from "./landing-ui";
import { useLandingMotion } from "./use-landing-motion";

const navigation = [
  { label: "L’esprit Alloo", href: "#esprit" },
  { label: "Au quotidien", href: "#fonctionnalites" },
  { label: "Des questions ?", href: "#questions" },
];

/** Composes the public page; state is limited to navigation and optional animation playback. */
export function LandingPage() {
  const root = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useLandingMotion(root, paused);
  return (
    <div className={`landing-page${paused ? " motion-paused" : ""}`} ref={root} id="top">
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      <header className="landing-header section-shell">
        <Brand />
        <nav className="desktop-nav" aria-label="Navigation principale">
          {navigation.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <a className="header-cta" href={appHref}>
          Ouvrir Alloo <ArrowUpRight size={17} aria-hidden="true" />
        </a>
        <button
          className="menu-toggle"
          disabled={!ready}
          type="button"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>
        {menuOpen && (
          <nav
            id="mobile-navigation"
            className="mobile-navigation"
            aria-label="Navigation mobile"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setMenuOpen(false);
                root.current?.querySelector<HTMLButtonElement>(".menu-toggle")?.focus();
              }
            }}
          >
            {navigation.map((item) => (
              <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
                {item.label}
                <ArrowUpRight size={18} aria-hidden="true" />
              </a>
            ))}
            <a href={appHref}>
              Ouvrir Alloo
              <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </nav>
        )}
      </header>
      <main id="contenu">
        <section className="landing-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="hero-eyebrow">
              <span /> LA MESSAGERIE QUI RAPPROCHE
            </p>
            <h1 id="hero-title">
              Moins de scroll.
              <br />
              Plus de{" "}
              <span className="hero-alloo">
                « alloo »
                <svg aria-hidden="true" viewBox="0 0 480 25" preserveAspectRatio="none">
                  <path d="M6 15C100 1 295 1 472 13M58 22C178 9 341 9 428 17" />
                </svg>
              </span>
              .
            </h1>
            <p className="hero-description">
              Le groupe des copains. Un café improvisé. Une voix familière.
              <br className="desktop-break" /> Vos messages et appels, avec juste ce qu’il faut.
            </p>
            <AppLink>Retrouver mon monde</AppLink>
            <p className="hero-reassurance">Sur votre navigateur. Sans rien installer.</p>
            <span className="hero-margin-note" aria-hidden="true">
              les liens,
              <br />
              en mieux. <span>↙</span>
            </span>
          </div>
          <ConversationScene ready={ready} />
          <div className="hero-bottom section-shell">
            <a href="#esprit">
              <ArrowDown size={15} aria-hidden="true" /> Faites comme chez vous.
            </a>
            <button
              type="button"
              className="motion-control"
              disabled={!ready}
              onClick={() => setPaused(!paused)}
              aria-pressed={paused}
            >
              {paused ? (
                <Play size={13} aria-hidden="true" />
              ) : (
                <Pause size={13} aria-hidden="true" />
              )}
              {paused ? "Reprendre les animations" : "Mettre les animations en pause"}
            </button>
          </div>
        </section>
        <Manifesto />
        <Features />
        <Anywhere />
        <Principles />
        <Faq />
        <Closing />
      </main>
      <LandingFooter />
    </div>
  );
}
