import { Gift, PartyPopper, Star, Disc3, Users, Tv, Smartphone, Globe } from "lucide-react";

/*
 * « Spécial fêtes » — les blind tests du moment, pensés pour jouer à plusieurs (salon, famille,
 * réveillon). Affiché du 20 décembre au 3 janvier (heure de Paris), puis disparaît tout seul.
 * Chaque carte lance directement le bon mode avec le thème déjà choisi.
 */
function parisMonthDay(): [number, number] {
  const p = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "numeric", day: "numeric" }).formatToParts(new Date());
  return [Number(p.find((x) => x.type === "month")?.value), Number(p.find((x) => x.type === "day")?.value)];
}

const CARDS = [
  { id: "noel-classiques", Icon: Gift, title: "Noël : les classiques", sub: "Mariah Carey, Wham!, Tino Rossi… toute la table joue", tag: "En famille", noel: true },
  { id: "noel-famille", Icon: Users, title: "Noël en famille", sub: "Du rap pour toutes les générations, des années 90 à 2026", tag: "En famille", noel: true },
  { id: "reveillon", Icon: PartyPopper, title: "Réveillon : les bangers", sub: "Les refrains que tout le monde crie à minuit", tag: "En soirée", noel: false },
  { id: "hits-2026", Icon: Star, title: "Rétro 2026 : les tubes", sub: "Les sons les plus écoutés de l'année", tag: "Tendance", noel: false },
  { id: "albums-du-moment", Icon: Disc3, title: "Les albums de décembre", sub: "Jul, Laylow, Alpha Wann, Zamdane, TIF…", tag: "Nouveau", noel: false },
];

export default function FestiveShelf() {
  const [m, d] = parisMonthDay();
  const on = (m === 12 && d >= 20) || (m === 1 && d <= 3);
  if (!on) return null;
  // Jusqu'au 26 décembre Noël passe devant ; ensuite le réveillon et la rétro.
  const noelFirst = m === 12 && d <= 26;
  const cards = [...CARDS].sort((a, b) => Number(noelFirst ? b.noel : a.noel) - Number(noelFirst ? a.noel : b.noel));
  return (
    <section className="festive" aria-labelledby="festive-title">
      <p className="stage-kicker mb-1">Spécial fêtes</p>
      <h2 id="festive-title" className="font-display text-2xl sm:text-3xl font-bold tracking-tight">À jouer à plusieurs, ce soir</h2>
      <p className="text-sm text-ink-muted mt-1 mb-4">Choisis un blind test, puis comment vous jouez : la partie se lance avec le thème déjà prêt.</p>
      <ul className="festive-row">
        {cards.map((c) => (
          <li key={c.id} className="festive-card">
            <span className="festive-top">
              <span className="festive-ic"><c.Icon size={20} /></span>
              <span className="festive-tag">{c.tag}</span>
            </span>
            <span className="block font-display text-lg font-bold leading-tight mt-3">{c.title}</span>
            <span className="block text-[13px] text-ink-muted leading-snug mt-1 min-h-[2.6em]">{c.sub}</span>
            <span className="festive-actions">
              <a href={`/jouer?mode=party&theme=${c.id}`} className="festive-go main"><Tv size={15} /> Sur la TV</a>
              <a href={`/jouer?mode=local&theme=${c.id}`} className="festive-go" aria-label={`${c.title} : sur un seul téléphone`}><Smartphone size={15} /> 1 téléphone</a>
              <a href={`/jouer?mode=online&theme=${c.id}`} className="festive-go" aria-label={`${c.title} : à distance, en ligne`}><Globe size={15} /> En ligne</a>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
