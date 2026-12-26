import { Play, Flame, KeyRound, User, Clapperboard, Users, Globe, Swords, Tv, ChevronRight } from "lucide-react";
import LivePlayersBadge from "@/components/LivePlayersBadge";
import StreakNudge from "@/components/StreakNudge";
import DailyCard from "@/components/DailyCard";
import Model3D from "@/components/Model3D";
import { configToSearch, DEFAULT_CONFIG } from "@/lib/presets";

/*
 * Accueil v3 — sobre, noir, la typo et les covers de la marque. Plus de mur de visages en
 * bichromie ni de dégradé plein écran : UN visuel (les covers des playlists, celles que Florian
 * a faites), une promesse, un bouton.
 *
 * Deux expériences, pas une page responsive :
 *  · Téléphone : un écran d'app. Promesse courte, Jouer sous le pouce, puis les six modes en
 *    grille d'icônes (comme un écran d'accueil iOS), puis le défi de la semaine.
 *  · Ordinateur : page éditoriale sur deux colonnes — le texte à gauche, un éventail de covers
 *    dans un cadre de verre à droite ; en dessous, le défi et la partie libre côte à côte.
 */

const MODES = [
  { href: "/jouer?mode=solo", label: "Solo", tag: "1 joueur", Icon: User },
  { href: "/jouer?mode=clips", label: "Le clip", tag: "Vidéo", Icon: Clapperboard },
  { href: "/jouer?mode=local", label: "Entre potes", tag: "1 téléphone", Icon: Users },
  { href: "/jouer?mode=online", label: "En ligne", tag: "Un lien", Icon: Globe },
  { href: "/jouer?mode=online&match=1v1", label: "Matchmaking", tag: "1 vs 1", Icon: Swords },
  { href: "/jouer?mode=party", label: "Soirée TV", tag: "TV + tél.", Icon: Tv, hot: true },
];

/* Les covers : les vraies, celles des playlists Spotify DailyRapFrance. Chacune ouvre
   directement le blind test de cette playlist (thème pl-*, solo, lancement immédiat). */
const COVERS = [
  { id: "pl-rap-fr-2026", src: "/themes/playlists/pl-rap-fr-2026.jpg", alt: "Rap français 2026" },
  { id: "pl-radar", src: "/themes/playlists/pl-radar.jpg", alt: "Dernières sorties" },
  { id: "pl-nouvelle-gen", src: "/themes/playlists/pl-nouvelle-gen.jpg", alt: "Nouvelle génération" },
  { id: "pl-tiktok", src: "/themes/playlists/pl-tiktok.jpg", alt: "Hits TikTok" },
  { id: "pl-mood-triste", src: "/themes/playlists/pl-mood-triste.jpg", alt: "Mood triste" },
  { id: "pl-perdu", src: "/themes/playlists/pl-perdu.jpg", alt: "Perdu(e)" },
  { id: "pl-nouvel-an", src: "/themes/playlists/pl-nouvel-an.jpg", alt: "Nouvel an" },
  { id: "pl-booba", src: "/themes/playlists/pl-booba.jpg", alt: "Booba prime" },
  { id: "pl-ete", src: "/themes/playlists/pl-ete.jpg", alt: "Rap estival" },
];
const playHref = (theme: string) => `/jouer?${configToSearch({ ...DEFAULT_CONFIG, theme }, { autostart: "1" })}`;

function ModeGrid({ className = "" }: { className?: string }) {
  return (
    <nav className={`h3-modes ${className}`} aria-label="Façons de jouer">
      {MODES.map((m) => (
        <a key={m.href} href={m.href} className="h3-mode" data-hot={m.hot || undefined}>
          <span className="h3-mode-ic"><m.Icon size={22} strokeWidth={2.2} /></span>
          <span className="h3-mode-label">{m.label}</span>
          <span className="h3-mode-tag">{m.tag}</span>
        </a>
      ))}
    </nav>
  );
}

function CoverFan({ className = "", limit = COVERS.length, from = 0 }: { className?: string; limit?: number; from?: number }) {
  return (
    <div className={`h3-fan ${className}`} aria-label="Blind tests des playlists DailyRapFrance">
      {COVERS.slice(from, from + limit).map((c, i) => (
        <a key={c.id} href={playHref(c.id)} title={`Blind test ${c.alt}`} aria-label={`Lancer le blind test ${c.alt}`} style={{ "--i": i } as React.CSSProperties}>
          <img src={c.src} alt="" loading={i < 3 ? "eager" : "lazy"} decoding="async" />
        </a>
      ))}
    </div>
  );
}

export default function HomeHero() {
  return (
    <>
      {/* ───────── Téléphone : écran d'app ───────── */}
      <section className="h3 h3-m lg:hidden" aria-labelledby="h3-title-m">
        <div className="h3-glow" aria-hidden="true" />
        <div className="relative px-5 pt-6 pb-2">
          <div className="mb-4"><LivePlayersBadge /></div>
          <h1 id="h3-title-m" className="h3-title">Reconnais le son<br /><em>avant tes potes.</em></h1>
          <p className="h3-sub">Le blind test rap français. Gratuit, sans application.</p>
          <div className="mt-5 flex flex-col gap-2.5">
            <a href="/jouer" className="sticker w-full h-14 text-base"><Play size={18} fill="currentColor" /> Jouer</a>
            <a href="/blindtest/defi" className="sticker sticker-ghost w-full h-12 text-sm"><Flame size={16} /> Le défi de la semaine</a>
          </div>
          <a href="/rejoindre" className="h3-joinlink mt-3"><KeyRound size={14} /> Un pote t&apos;a donné un code ? <b>Rejoindre son salon</b></a>
          <StreakNudge />
        </div>
        <CoverFan className="h3-fan-m" />
        <div className="px-5 pt-1">
          <p className="h3-kicker">Comment tu joues ?</p>
          <ModeGrid />
          <div className="mt-8 pb-2"><DailyCard variant="band" /></div>
        </div>
      </section>

      {/* ───────── Ordinateur : éditorial, deux colonnes ───────── */}
      <section className="h3 h3-d hidden lg:block" aria-labelledby="h3-title-d">
        <div className="h3-glow" aria-hidden="true" />
        <div className="relative max-w-6xl mx-auto px-6 pt-16 pb-10">
          <div className="grid grid-cols-[1.1fr_0.9fr] gap-10 items-center">
            <div>
              <div className="mb-6"><LivePlayersBadge /></div>
              <h1 id="h3-title-d" className="h3-title h3-title-d">Reconnais le son<br /><em>avant tes potes.</em></h1>
              <p className="h3-sub max-w-md">Le blind test rap français. 190 thèmes, six façons de jouer, seul ou à huit, sur téléphone ou sur la TV. Gratuit.</p>
              <div className="mt-8 flex items-center gap-3">
                <a href="/jouer" className="sticker h-14 px-8 text-base"><Play size={18} fill="currentColor" /> Jouer maintenant</a>
                <a href="/blindtest/defi" className="sticker sticker-ghost h-14 px-6 text-sm"><Flame size={16} /> Le défi de la semaine</a>
              </div>
              <a href="/rejoindre" className="h3-joinlink mt-4"><KeyRound size={14} /> Un pote t&apos;a donné un code ? <b>Rejoindre son salon</b></a>
              <StreakNudge />
              <ul className="h3-facts" aria-label="En bref">
                <li><b>190</b> thèmes</li>
                <li><b>6</b> façons de jouer</li>
                <li><b>30 s</b> par extrait</li>
                <li><b>0</b> application à installer</li>
              </ul>
            </div>
            <div className="h3-stage">
              <CoverFan className="h3-fan-d" limit={3} />
            </div>
          </div>

          <ModeGrid className="h3-modes-d mt-14" />

          {/* Le défi et la partie libre : même écriture que le haut de page — la typo, les covers, pas de cadre */}
          <div className="h3-band">
            <DailyCard variant="band" />
            <div className="h3-stage h3-stage-3d"><Model3D kind="boombox" motion="spin" interactive className="h3-3d" label="Enceinte en 3D : fais-la tourner" fallback={<CoverFan className="h3-fan-d h3-fan-s" from={3} limit={3} />} /></div>
          </div>
          <div className="h3-band h3-band-rev">
            <div className="h3-stage"><CoverFan className="h3-fan-d h3-fan-s" from={6} limit={3} /></div>
            <section className="h3-band-txt" aria-labelledby="free-title">
              <p className="h3-band-k"><span className="h3-dot h3-dot-off" aria-hidden="true" /> Partie libre</p>
              <h2 id="free-title" className="h3-title h3-band-title">Ton mode,<br /><em>ton thème.</em></h2>
              <p className="h3-sub max-w-md">Artistes, époques, styles, régions, tes playlists : tu règles, tu lances.</p>
              <div className="h3-band-cta">
                <a href="/jouer" className="sticker h-14 px-8 text-base"><Play size={18} fill="currentColor" /> Lancer une partie</a>
                <a href="/blindtest" className="h3-band-link">Tous les thèmes <ChevronRight size={16} /></a>
              </div>
            </section>
          </div>
        </div>
      </section>
    </>
  );
}
