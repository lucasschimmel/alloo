import {
  ArrowDown,
  ArrowUpRight,
  BellOff,
  CheckCheck,
  Globe2,
  Heart,
  Link2,
  MessageCircle,
  Plus,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";
import { questions } from "./landing-content";
import { AppLink, Brand, Portrait, SectionLabel } from "./landing-ui";

export function Manifesto() {
  return (
    <section className="manifesto section-shell" id="esprit" aria-labelledby="manifesto-title">
      <div className="manifesto-side">
        <SectionLabel number="01">LA PLACE AUX VRAIS LIENS</SectionLabel>
        <span className="hand-drawn-star" aria-hidden="true">
          ✳
        </span>
      </div>
      <div>
        <h2 id="manifesto-title">
          Il y a les notifications.
          <br />
          Et puis, il y a <span>vos gens.</span>
        </h2>
        <p>
          Ceux à qui on envoie une bonne nouvelle. Un « t’es où ? ».
          <br className="desktop-break" /> Ou rien de très important. Juste pour être ensemble.
        </p>
        <p className="manifesto-signoff">Alloo, c’est un endroit pour ça.</p>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section
      className="features-section section-shell"
      id="fonctionnalites"
      aria-labelledby="features-title"
    >
      <div className="section-heading">
        <div>
          <SectionLabel number="02">L’ESSENTIEL, ET C’EST TOUT</SectionLabel>
          <h2 id="features-title">
            Tout pour se parler.
            <br />
            <span>Rien pour s’éparpiller.</span>
          </h2>
        </div>
        <p>
          Des messages, des groupes, des appels.
          <br />
          Votre quotidien a déjà tout ce qu’il faut à raconter.
        </p>
      </div>
      <div className="feature-grid">
        <article className="feature-card messages-feature">
          <div className="feature-copy">
            <span className="feature-kicker">
              <MessageCircle size={16} aria-hidden="true" /> LES MESSAGES
            </span>
            <h3>
              Les petits mots font
              <br />
              les grandes journées.
            </h3>
            <p>
              Une pensée, une photo, une réaction.
              <br />
              Tout ce qui fait durer la conversation.
            </p>
          </div>
          <div className="message-art" aria-hidden="true">
            <div className="art-message">
              <Portrait person="jules" size={38} />
              <span>Bien rentré ?</span>
              <small>22:48</small>
            </div>
            <div className="art-reply">
              Oui, et déjà envie de recommencer. 💙<CheckCheck size={16} />
            </div>
            <span className="reaction-sticker">
              🥰 <span>1</span>
            </span>
          </div>
          <span className="feature-index">01 — ÉCRIRE</span>
        </article>
        <article className="feature-card calls-feature">
          <div className="feature-copy">
            <span className="feature-kicker">
              <Video size={16} aria-hidden="true" /> AUDIO & VIDÉO
            </span>
            <h3>
              « Attends,
              <br />
              je t’appelle. »
            </h3>
            <p>
              Parce que parfois, un visage
              <br />
              raconte bien plus qu’un message.
            </p>
          </div>
          <div className="call-art" aria-hidden="true">
            <span className="call-art-ring ring-a" />
            <span className="call-art-ring ring-b" />
            <Portrait person="camille" size={88} />
            <span className="call-art-label">
              <Video size={15} /> Alloo, toi.
            </span>
            <span className="call-star">✳</span>
          </div>
          <span className="feature-index">02 — SE RETROUVER</span>
        </article>
        <article className="groups-feature">
          <div>
            <span className="feature-kicker">
              <Users size={16} aria-hidden="true" /> LES GROUPES
            </span>
            <h3>
              Chacun sa bande.
              <br />À chaque bande, son alloo.
            </h3>
            <p>
              Les copains, la famille, les projets qui rapprochent.
              <br />
              Créez un groupe et invitez votre petit monde avec un lien.
            </p>
          </div>
          <div className="groups-art" aria-hidden="true">
            <div className="group-ticket">
              <span>☀</span>
              <strong>Les copains du coin</strong>
              <div className="portrait-stack">
                <Portrait person="camille" />
                <Portrait person="jules" />
                <Portrait person="lea" />
                <span>vous</span>
              </div>
              <p>Ça part d’un petit alloo.</p>
              <span className="group-ticket-link">
                <Link2 size={15} /> Le lien qui rassemble
                <ArrowUpRight size={15} />
              </span>
            </div>
            <span className="groups-doodle">
              ensemble,
              <br />
              c’est mieux ↗
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}

export function Anywhere() {
  return (
    <section
      className="anywhere-section section-shell"
      id="partout"
      aria-labelledby="anywhere-title"
    >
      <div className="anywhere-art" aria-hidden="true">
        <span className="anywhere-grid" />
        <div className="mini-desktop">
          <div>
            <span />
            <span />
            <span />
          </div>
          <span className="mini-brand">alloo✳</span>
          <div className="mini-desktop-lines">
            <span />
            <span />
            <span />
          </div>
          <div className="mini-desktop-bubble">
            Un alloo, où que vous soyez. <Heart size={16} />
          </div>
        </div>
        <div className="mini-phone">
          <span className="phone-time">
            09:41 <span>•••</span>
          </span>
          <span className="mini-brand">alloo✳</span>
          <div className="phone-contact">
            <Portrait person="jules" size={30} />
            <span>
              Jules<small>Votre prochaine conversation.</small>
            </span>
          </div>
          <span className="phone-message">Alors, on se raconte ? ☕</span>
          <span className="phone-reply">Toujours.</span>
          <span className="phone-composer">
            Écrire un message… <Plus size={14} />
          </span>
        </div>
        <span className="browser-sticker">
          <Globe2 size={18} /> Zéro téléchargement.
        </span>
      </div>
      <div className="anywhere-copy">
        <SectionLabel number="03">LA VIE BOUGE. ALLOO AUSSI.</SectionLabel>
        <h2 id="anywhere-title">
          Votre monde.
          <br />À portée de <span>bonjour.</span>
        </h2>
        <p>
          Sur votre ordinateur à la maison. Sur votre téléphone entre deux métros. Ouvrez votre
          navigateur, vos conversations vous attendent.
        </p>
        <ul>
          <li>
            <CheckCheck size={18} aria-hidden="true" /> Sur mobile comme sur ordinateur
          </li>
          <li>
            <CheckCheck size={18} aria-hidden="true" /> Rien à installer pour commencer
          </li>
          <li>
            <CheckCheck size={18} aria-hidden="true" /> Un compte pour retrouver vos échanges
          </li>
        </ul>
        <AppLink>Faire un premier alloo</AppLink>
      </div>
    </section>
  );
}

export function Principles() {
  return (
    <section className="principles-section section-shell" aria-labelledby="principles-title">
      <div className="principles-heading">
        <SectionLabel number="04">À VOTRE RYTHME</SectionLabel>
        <h2 id="principles-title">Vous avez le dernier mot.</h2>
      </div>
      <div className="principles-grid">
        <article>
          <BellOff aria-hidden="true" size={24} />
          <h3>Le calme se choisit.</h3>
          <p>
            Des notifications facultatives. Des conversations à mettre en sourdine. Vous décidez
            quand vous êtes disponible.
          </p>
        </article>
        <article>
          <Users aria-hidden="true" size={24} />
          <h3>Votre cercle, vos règles.</h3>
          <p>
            Retrouvez vos proches, choisissez vos groupes. Et si besoin, bloquez une personne ou
            signalez un message.
          </p>
        </article>
        <article>
          <ShieldCheck aria-hidden="true" size={24} />
          <h3>Des choix, en clair.</h3>
          <p>
            Pas de suivi publicitaire. Et pas de promesse floue : Alloo ne chiffre pas les messages
            de bout en bout.
          </p>
          <a href="/privacy">
            Comprendre la confidentialité <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </article>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section className="faq-section section-shell" id="questions" aria-labelledby="faq-title">
      <div>
        <SectionLabel number="05">ON VOUS ÉCOUTE</SectionLabel>
        <h2 id="faq-title">
          Un petit
          <br />« mais du coup… » ?
        </h2>
        <p>
          On s’est dit que vous
          <br />
          vous poseriez ces questions.
        </p>
        <a className="text-link" href="/support">
          Un coup de main ? <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </div>
      <div className="faq-list">
        {questions.map(({ question, answer }) => (
          <details key={question}>
            <summary>
              {question}
              <Plus size={20} aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Closing() {
  return (
    <>
      <section className="closing-section" aria-labelledby="closing-title">
        <span className="closing-star" aria-hidden="true">
          ✳
        </span>
        <p className="section-label">LE DÉBUT D’UNE BONNE CONVERSATION</p>
        <h2 id="closing-title">
          Ça commence
          <br />
          par un <span>alloo.</span>
        </h2>
        <AppLink light>Retrouver mon monde</AppLink>
        <p className="closing-note">Dans votre navigateur. Avec vos gens. Tout simplement.</p>
        <span className="closing-orbit" aria-hidden="true" />
      </section>
    </>
  );
}

export function LandingFooter() {
  return (
    <footer className="landing-footer section-shell">
      <div className="footer-top">
        <Brand footer />
        <p>
          Moins de bruit.
          <br />
          Plus de vous.
        </p>
        <a href="#top" className="back-top" aria-label="Retour en haut">
          <ArrowDown size={22} aria-hidden="true" />
        </a>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Alloo</span>
        <span>Une messagerie pour les vrais liens.</span>
        <nav aria-label="Informations">
          <a href="/privacy">Confidentialité</a>
          <a href="/support">Aide & contact</a>
        </nav>
      </div>
    </footer>
  );
}
