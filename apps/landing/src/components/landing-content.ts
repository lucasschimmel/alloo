export const appHref = `${(import.meta.env.VITE_APP_ORIGIN ?? "http://127.0.0.1:3000").replace(/\/$/, "")}/app`;

export const conversations = [
  {
    name: "Les copains du coin",
    initial: "☀",
    detail: "Camille, Jules, Léa et vous",
    preview: "Le meilleur plan, c’est vous.",
    messages: [
      { author: "Camille", avatar: "camille", text: "On se voit ce soir ? ☀️", time: "18:04" },
      { author: "Jules", avatar: "jules", text: "Je connais une petite terrasse…", time: "18:04" },
      { author: "Vous", avatar: "", text: "Le meilleur plan, c’est vous. 💙", time: "18:05" },
    ],
  },
  {
    name: "Camille",
    initial: "C",
    detail: "Une conversation, juste à deux",
    preview: "Un café et on refait le monde ?",
    messages: [
      {
        author: "Camille",
        avatar: "camille",
        text: "J’ai une bonne nouvelle à te raconter !",
        time: "10:12",
      },
      { author: "Vous", avatar: "", text: "Un café et on refait le monde ? ☕", time: "10:13" },
      { author: "Camille", avatar: "camille", text: "Tu me connais trop bien.", time: "10:13" },
    ],
  },
  {
    name: "Le prochain week-end",
    initial: "↗",
    detail: "Léa, Jules et vous",
    preview: "On coupe, on part, on respire.",
    messages: [
      {
        author: "Léa",
        avatar: "lea",
        text: "Et si on prenait le large samedi ? 🌊",
        time: "12:30",
      },
      { author: "Jules", avatar: "jules", text: "Je m’occupe de la playlist.", time: "12:31" },
      { author: "Vous", avatar: "", text: "On coupe, on part, on respire. ✨", time: "12:32" },
    ],
  },
] as const;

export const questions = [
  {
    question: "Alloo, c’est quoi exactement ?",
    answer:
      "Une messagerie pour discuter avec vos proches, créer des groupes et passer des appels audio ou vidéo. Alloo se concentre sur vos conversations, sans fil d’actualité à parcourir.",
  },
  {
    question: "Faut-il installer une application ?",
    answer:
      "Non. Alloo s’ouvre directement dans votre navigateur, sur ordinateur comme sur mobile. Vous pouvez aussi ajouter un raccourci à votre écran d’accueil pour le retrouver plus facilement.",
  },
  {
    question: "Comment retrouver mes proches ?",
    answer:
      "Créez votre compte, choisissez votre nom d’utilisateur et recherchez vos proches dans Alloo. Pour réunir un groupe, partagez son lien d’invitation ou son QR code.",
  },
  {
    question: "Mes messages sont-ils chiffrés de bout en bout ?",
    answer:
      "Non. Alloo ne propose pas de chiffrement de bout en bout. L’accès aux conversations est réservé à leurs membres autorisés. La page Confidentialité explique quelles données sont conservées et quels choix vous avez.",
  },
  {
    question: "Est-ce que je peux choisir mes notifications ?",
    answer:
      "Oui. Les notifications sont facultatives. Vous pouvez les activer dans les réglages, les désactiver ou mettre une conversation en sourdine. Leur contenu n’affiche ni le texte du message ni le nom de son auteur.",
  },
] as const;
