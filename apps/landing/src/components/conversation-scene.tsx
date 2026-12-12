import {
  ArrowUpRight,
  CheckCheck,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Phone,
  Plus,
  Search,
  Send,
  Smile,
  Video,
} from "lucide-react";
import { useState } from "react";
import { conversations } from "./landing-content";
import { Portrait } from "./landing-ui";

export function ConversationScene({ ready }: { ready: boolean }) {
  const [selected, setSelected] = useState(0);
  const conversation = conversations[selected] ?? conversations[0];
  return (
    <section
      className="conversation-stage"
      aria-label="Aperçu interactif d’Alloo avec des conversations fictives"
    >
      <div className="stage-orbit orbit-one" aria-hidden="true" />
      <div className="stage-orbit orbit-two" aria-hidden="true" />
      <span className="stage-spark spark-one" aria-hidden="true">
        ✳
      </span>
      <span className="stage-spark spark-two" aria-hidden="true">
        ✦
      </span>
      <div className="scene-note motion-float" aria-hidden="true">
        <span>le programme ?</span>
        <strong>
          Se raconter
          <br />
          la vraie vie.
        </strong>
        <span className="note-asterisk">✳</span>
      </div>
      <div className="messenger-demo motion-pop">
        <div className="demo-chrome" aria-hidden="true">
          <span />
          <span />
          <span />
          <p>Un petit aperçu d’Alloo</p>
          <span className="chrome-mark">a.</span>
        </div>
        <div className="demo-layout">
          <aside className="demo-sidebar" aria-label="Conversations de démonstration">
            <div className="demo-sidebar-title">
              Messages <Plus size={17} aria-hidden="true" />
            </div>
            <div className="demo-search" aria-hidden="true">
              <Search size={14} /> Votre petit monde
            </div>
            <div
              className="demo-tabs"
              role="tablist"
              aria-orientation="vertical"
              aria-label="Choisir une conversation fictive"
            >
              {conversations.map((item, index) => (
                <button
                  key={item.name}
                  type="button"
                  disabled={!ready}
                  role="tab"
                  id={`conversation-tab-${index}`}
                  aria-selected={selected === index}
                  aria-controls="conversation-panel"
                  tabIndex={selected === index ? 0 : -1}
                  onClick={() => setSelected(index)}
                  onKeyDown={(event) => {
                    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                    event.preventDefault();
                    const next =
                      event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? conversations.length - 1
                          : (selected +
                              (event.key === "ArrowDown" ? 1 : -1) +
                              conversations.length) %
                            conversations.length;
                    setSelected(next);
                    document.getElementById(`conversation-tab-${next}`)?.focus();
                  }}
                >
                  <span className={`conversation-icon conversation-icon-${index}`}>
                    {item.initial}
                  </span>
                  <span className="conversation-name">
                    <strong>{item.name}</strong>
                    <small>{item.preview}</small>
                  </span>
                  {index === 0 && (
                    <span className="conversation-unread" aria-hidden="true">
                      2
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="demo-account">
              <span className="account-initial">V</span>
              <span>
                Votre espace<small>À votre rythme.</small>
              </span>
              <MoreHorizontal size={17} aria-hidden="true" />
            </div>
          </aside>
          <div
            className="demo-conversation"
            role="tabpanel"
            id="conversation-panel"
            aria-labelledby={`conversation-tab-${selected}`}
          >
            <div className="demo-contact">
              <span className={`conversation-icon conversation-icon-${selected}`}>
                {conversation.initial}
              </span>
              <div>
                <strong>{conversation.name}</strong>
                <small>{conversation.detail}</small>
              </div>
              <Video size={19} aria-hidden="true" />
              <MoreHorizontal size={18} aria-hidden="true" />
            </div>
            <div className="demo-messages" key={selected}>
              <span className="demo-today">Aujourd’hui, c’est un bon jour pour se parler.</span>
              {conversation.messages.map((message) => (
                <div
                  key={message.text}
                  className={`demo-message${message.author === "Vous" ? " from-you" : ""}`}
                >
                  {message.avatar && <Portrait person={message.avatar} size={30} />}
                  <div>
                    <span className="message-author">{message.author}</span>
                    <div className="message-body">
                      {message.text}
                      <small>
                        {message.time}
                        {message.author === "Vous" && <CheckCheck size={13} aria-label="Lu" />}
                      </small>
                    </div>
                  </div>
                </div>
              ))}
              <div className="demo-typing" aria-hidden="true">
                <Portrait person="lea" size={24} />
                <span>•••</span>
                <small>Léa écrit…</small>
              </div>
            </div>
            <div className="demo-composer" aria-hidden="true">
              <Paperclip size={17} />
              <span>Un petit mot pour commencer…</span>
              <Smile size={18} />
              <span className="demo-send">
                <Send size={15} />
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="floating-call motion-float" aria-hidden="true">
        <div className="floating-call-photo">
          <img
            src="/images/call.webp"
            width="208"
            height="215"
            alt=""
            loading="eager"
            decoding="async"
          />
          <span className="call-live">
            <span /> EN DIRECT
          </span>
          <span className="call-name">
            Camille <span>00:42</span>
          </span>
        </div>
        <div className="call-controls">
          <span>
            <Video size={15} />
          </span>
          <span className="call-end">
            <Phone size={15} />
          </span>
          <span>
            <MoreHorizontal size={16} />
          </span>
        </div>
      </div>
      <div className="floating-message motion-float" aria-hidden="true">
        <span className="floating-message-icon">
          <MessageCircle size={20} />
        </span>
        <span>
          Un message, et tout commence.<small>Jules vous a envoyé un alloo.</small>
        </span>
        <ArrowUpRight size={18} />
      </div>
      <div className="scene-caption">
        <span /> Vrais liens. Conversations fictives pour cet aperçu.
      </div>
    </section>
  );
}
