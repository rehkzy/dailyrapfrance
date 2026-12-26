import type { LucideIcon } from "lucide-react";
import { Check } from "lucide-react";
import { artworkAt, type ArtworkSize } from "@/lib/artworkSize";

/*
 * Cover de thème — même écriture que les covers des playlists DailyRap : photo en couleurs
 * naturelles, icône DR en haut à gauche, logo « dailyrap » en haut à droite, titre en bas en
 * Bricolage Grotesque sur deux lignes (Regular puis gras), étiquette rouge façon « Live ».
 * Pas de photo (époques, styles) : grand motif icône sur dégradé de marque, même signature.
 */
const GRADIENTS = [
  "linear-gradient(160deg, #3a0a0f 0%, #8a0010 60%, #f0001c 130%)",
  "linear-gradient(160deg, #2a0608 0%, #5c000b 60%, #c20016 120%)",
  "linear-gradient(160deg, #1b0507 0%, #7a0f0f 60%, #ff3b4e 140%)",
  "linear-gradient(160deg, #2b1505 0%, #7a2a0a 60%, #f0001c 130%)",
];

export default function ThemeCover({
  Icon,
  label,
  index = 0,
  active = false,
  photoUrl,
  tag,
  size = 500,
  plain = false,
}: {
  Icon: LucideIcon;
  label: string;
  index?: number;
  active?: boolean;
  photoUrl?: string | string[] | null;
  tag?: string;
  /** Taille d'image demandée au CDN : 500 en tuile, 1000 en plein écran (swipe). */
  size?: ArtworkSize;
  /** Cover déjà composée (playlists) : image carrée telle quelle, sans bichromie, libellé dessous. */
  plain?: boolean;
}) {
  const photos = Array.isArray(photoUrl) ? photoUrl.filter(Boolean) : photoUrl ? [photoUrl] : [];
  const clean = label.replace(/^Blind Test /i, "");

  // Titre façon covers DailyRap : première ligne en Regular, seconde en gras (« Dernières » / « Sorties »).
  const words = clean.split(/\s+/).filter(Boolean);
  let cut = 0;
  if (words.length === 2) cut = 1;
  else if (words.length > 2) {
    const total = clean.length;
    let acc = 0;
    for (let i = 0; i < words.length - 1; i++) { acc += words[i].length + 1; cut = i + 1; if (acc >= total * 0.42) break; }
  }
  // « Réveillon : les bangers » → on coupe au deux-points, qui ne passe jamais à la ligne.
  const colon = clean.match(/^(.+?)\s*:\s*(.+)$/);
  const thin = colon ? colon[1] : words.slice(0, cut).join(" ");
  const bold = colon ? colon[2].replace(/^./, (c) => c.toUpperCase()) : words.slice(cut).join(" ");
  const longest = Math.max(thin.length * 0.92, bold.length, 4);
  const titleSize = Math.max(7, Math.min(16.5, 84 / (0.6 * longest)));

  return (
    <div className="theme-poster" data-active={active} data-plain={plain || undefined} style={{ background: GRADIENTS[index % GRADIENTS.length] }}>
      {photos.length > 0 ? (
        <div className="theme-poster-photos" data-count={Math.min(photos.length, 2)}>
          {photos.slice(0, 2).map((src, i) => (
            <img key={i} src={plain ? src : artworkAt(src, size)} alt="" aria-hidden="true" loading="lazy" decoding="async" />
          ))}
        </div>
      ) : (
        <Icon size={120} strokeWidth={1} className="theme-poster-icon" aria-hidden="true" />
      )}
      <div className="theme-poster-shade" aria-hidden="true" />
      {/* La signature des covers : l'icône en haut à gauche, le logo en haut à droite (déjà dans l'image pour les playlists) */}
      {!plain && (
        <>
          <img src="/icon-192.png" alt="" aria-hidden="true" className="theme-poster-app" loading="lazy" decoding="async" />
          <img src="/logo.svg" alt="" aria-hidden="true" className="theme-poster-logo" loading="lazy" decoding="async" />
        </>
      )}
      {active && (
        <span className="theme-poster-check solved-pop">
          <Check size={14} strokeWidth={3} />
        </span>
      )}
      {plain ? (
        <>
          {tag && <span className="theme-poster-tag">{tag}</span>}
          <p className="theme-poster-label">{clean}</p>
        </>
      ) : (
        <p className="theme-poster-title" style={{ fontSize: `${titleSize}cqw` }}>
          {tag && <span className="theme-poster-live"><i aria-hidden="true" />{tag}</span>}
          {thin && <span className="theme-poster-thin">{thin}</span>}
          <b>{bold}</b>
        </p>
      )}
    </div>
  );
}
