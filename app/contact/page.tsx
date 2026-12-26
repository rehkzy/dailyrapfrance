export const metadata = {
  title: "Contact — DailyRapFrance",
  description: "Contacter DailyRapFrance : signaler un bug, proposer un thème, demander le retrait d'un contenu, exercer ses droits sur ses données, presse et partenariats.",
  alternates: { canonical: "https://dailyrapfrance.best/contact" },
};

const MAIL = "contact@dailyrapfrance.best";

const TOPICS = [
  { h: "Un bug ou une idée pour le jeu", p: "Dis-nous sur quel appareil et dans quel mode de jeu ça se passe, et si possible joins une capture d'écran. Les idées de thèmes sont les bienvenues : beaucoup de ceux qui existent viennent de joueurs.", subject: "Bug ou idée" },
  { h: "Une erreur dans un article ou une fiche artiste", p: "Indique la page et ce qui doit être corrigé. Nous vérifions et mettons à jour.", subject: "Correction" },
  { h: "Droits d'auteur et retrait de contenu", p: "Les extraits musicaux de 30 secondes et les pochettes sont fournis par Deezer et Spotify. Si tu es ayant droit et que tu souhaites le retrait d'un contenu, ou si un blind test créé par un joueur pose problème, écris-nous avec le lien concerné : la demande est traitée en priorité.", subject: "Droits d'auteur" },
  { h: "Tes données personnelles", p: "Accès, rectification, suppression du compte : la plupart de ces actions se font directement dans Paramètres. Pour le reste, écris-nous depuis l'adresse de ton compte.", subject: "Données personnelles" },
  { h: "Presse, labels et partenariats", p: "Présente ton projet en quelques lignes, avec les dates et ce que tu attends de nous.", subject: "Partenariat" },
];

export default function ContactPage() {
  return (
    <section className="max-w-2xl mx-auto px-5 sm:px-6 pt-10 sm:pt-16 pb-32">
      <p className="stage-kicker mb-2">Contact</p>
      <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight mb-3">Nous écrire.</h1>
      <p className="text-ink-muted mb-3 leading-relaxed">
        DailyRapFrance est un média indépendant consacré au rap français, édité depuis Paris depuis 2020. Une seule adresse pour tout, lue par une vraie personne :
      </p>
      <p className="mb-8"><a href={`mailto:${MAIL}`} className="font-display text-2xl font-bold text-glow break-all">{MAIL}</a></p>
      <p className="text-sm text-ink-muted mb-10">Nous répondons en général sous deux à trois jours ouvrés. Pour une réponse plus rapide, choisis ci-dessous le sujet qui correspond à ta demande.</p>

      <div className="space-y-4">
        {TOPICS.map((t) => (
          <div key={t.h} className="card p-5">
            <h2 className="font-display text-lg font-bold mb-1.5">{t.h}</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{t.p}</p>
            <a href={`mailto:${MAIL}?subject=${encodeURIComponent(t.subject)}`} className="inline-block mt-3 text-sm text-gold hover:text-glow font-semibold">Écrire à ce sujet</a>
          </div>
        ))}
      </div>

      <h2 className="font-display text-xl font-bold mt-12 mb-2">Nous suivre</h2>
      <p className="text-sm text-ink-muted leading-relaxed">
        L&apos;actualité du rap français au quotidien sur <a href="https://www.instagram.com/dailyrapfrance/" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">Instagram</a>, <a href="https://www.tiktok.com/@dailyrapfrance" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">TikTok</a> et <a href="https://x.com/DailyRapFrance" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">X</a>. Pour en savoir plus sur le projet, lis <a href="/a-propos" className="underline hover:text-ink">notre histoire</a>, la <a href="/confidentialite" className="underline hover:text-ink">politique de confidentialité</a> et les <a href="/conditions" className="underline hover:text-ink">conditions d&apos;utilisation</a>.
      </p>

      <h2 className="font-display text-xl font-bold mt-12 mb-2">Crédits</h2>
      <p className="text-sm text-ink-muted leading-relaxed">
        Objets 3D du jeu : enceinte par Thomas Paul Mouilleron et télévision par Gabriel Radić, publiés sur <a href="https://polyhaven.com/models" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">Poly Haven</a> (domaine public, CC0). Les disques 3D sont réalisés par DailyRapFrance. Extraits et photos d&apos;artistes : Deezer. Fiches artistes : Wikidata.
      </p>
    </section>
  );
}
