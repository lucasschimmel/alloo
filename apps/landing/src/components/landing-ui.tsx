import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { appHref } from "./landing-content";

export function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <a
      href="#top"
      className={`alloo-brand${footer ? " footer-brand" : ""}`}
      aria-label="Alloo, accueil"
    >
      alloo<span aria-hidden="true">✳</span>
    </a>
  );
}

export function AppLink({
  children = "On se dit alloo ?",
  light = false,
}: {
  children?: ReactNode;
  light?: boolean;
}) {
  return (
    <a className={`alloo-cta${light ? " cta-light" : ""}`} href={appHref}>
      {children}
      <span className="cta-arrow">
        <ArrowUpRight size={19} aria-hidden="true" />
      </span>
    </a>
  );
}

export function Portrait({ person, size = 34 }: { person: string; size?: number }) {
  return (
    <img
      className="portrait"
      src={`/images/${person}.webp`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
    />
  );
}

export function SectionLabel({ children, number }: { children: ReactNode; number: string }) {
  return (
    <p className="section-label">
      <span>{number} /</span> {children}
    </p>
  );
}
