import type { LucideIcon } from "lucide-react";
import { Check, MapPin } from "lucide-react";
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

const REGIONS: Record<string, { code: string; place: string }> = {
  "75": { code: "75", place: "Île-de-France" }, "93": { code: "93", place: "Seine-Saint-Denis" }, "91": { code: "91", place: "Essonne" },
  "92": { code: "92", place: "Hauts-de-Seine" }, "94": { code: "94", place: "Val-de-Marne" }, "77": { code: "77", place: "Seine-et-Marne" },
  "78": { code: "78", place: "Yvelines" }, idf: { code: "IDF", place: "Région parisienne" }, "13": { code: "13", place: "Bouches-du-Rhône" },
  "69": { code: "69", place: "Rhône" }, "59": { code: "59", place: "Nord" }, "31": { code: "31", place: "Haute-Garonne" },
  belgique: { code: "BE", place: "Bruxelles, Liège…" }, suisse: { code: "CH", place: "Genève, Lausanne…" }, quebec: { code: "QC", place: "Montréal" },
  antilles: { code: "97", place: "Martinique, Guadeloupe" }, maghreb: { code: "MAG", place: "Maroc, Algérie, Tunisie" },
  maroc: { code: "MA", place: "Casablanca, Rabat…" }, algerie: { code: "DZ", place: "Alger, Oran…" }, tunisie: { code: "TN", place: "Tunis" },
};

export default function ThemeCover({
  Icon,
  label,
  index = 0,
  active = false,
  photoUrl,
  tag,
  size = 500,
  plain = false,
  category,
  themeId,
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
  /** Catégorie du thème : décide du dessin du titre (cartouche, plaque de région…). */
  category?: string;
  themeId?: string;
}) {
  const photos = Array.isArray(photoUrl) ? photoUrl.filter(Boolean) : photoUrl ? [photoUrl] : [];
  // Thèmes par région ou département : le numéro (ou le code du pays) devient le motif de la cover.
  const region = category === "Régions" && themeId ? REGIONS[themeId] ?? null : null;
  const clean = label.replace(/^Blind Test /i, "").replace(region ? /\s*\(\d+\)\s*$/ : /$^/, "");

  // Titre façon covers DailyRap : toujours gros. Les mots sont répartis sur 2 ou 3 lignes pour
  // garder la même taille partout ; les premières lignes en Regular, la dernière en gras.
  // Un mot de liaison (« de », « les », « en »…) ne finit jamais une ligne : il part avec le mot suivant.
  const LINK = /^(de|du|des|d'|la|le|les|l'|en|et|&|à|au|aux|x|feat\.?|vs)$/i;
  const units = (text: string) => {
    const ws = text.split(/\s+/).filter(Boolean);
    const out: string[] = [];
    let carry = "";
    for (const w of ws) {
      if (LINK.test(w) && w !== ws[ws.length - 1]) { carry = carry ? `${carry} ${w}` : w; continue; }
      out.push(carry ? `${carry} ${w}` : w);
      carry = "";
    }
    return out;
  };
  // Un deux-points impose un retour à la ligne (« Rétro 2026 : les tubes »).
  const segments = clean.split(/\s*:\s*/).filter(Boolean).map(units);
  const pack = (max: number) => segments.flatMap((seg) => {
    const out: string[] = [];
    for (const u of seg) {
      const last = out[out.length - 1];
      if (last !== undefined && last.length + 1 + u.length <= max) out[out.length - 1] = `${last} ${u}`;
      else out.push(u);
    }
    return out;
  });
  let lines = pack(10);
  for (let max = 11; lines.length > 3 && max < 40; max++) lines = pack(max);
  // Quelle ligne est en gras ? Par défaut la dernière. Mais un nom d'artiste ou de groupe ne se
  // coupe jamais en deux graisses : « Aya Nakamura » est tout en gras, et dans « Classiques de
  // Freeze Corleone » seul le nom l'est (le « de » reste fin).
  const classic = category === "Classiques" ? clean.match(/^(Classiques)\s+(de\s+|d['’])(.+)$/i) : null;
  let rows: { text: string; bold: boolean; lead?: string }[];
  if (classic) {
    const nameUnits = units(classic[3]);
    const nameLines: string[] = [];
    for (const u of nameUnits) {
      const last = nameLines[nameLines.length - 1];
      if (last !== undefined && last.length + 1 + u.length <= 10) nameLines[nameLines.length - 1] = `${last} ${u}`;
      else nameLines.push(u);
    }
    while (nameLines.length > 2) nameLines.splice(0, 2, `${nameLines[0]} ${nameLines[1]}`);
    rows = [{ text: classic[1], bold: false }, ...nameLines.map((t, i) => ({ text: t, bold: true, lead: i === 0 ? classic[2].replace(/\s+$/, " ") : undefined }))];
  } else {
    rows = lines.map((t, i) => ({ text: t, bold: category === "Artistes" || i === lines.length - 1 }));
  }
  const thinLines = rows.filter((r) => !r.bold).map((r) => r.text);
  const longest = Math.max(...rows.map((r) => (r.lead ?? "").length * 0.9 + r.text.length * (r.bold ? 1 : 0.9)), 5);
  const titleSize = Math.max(9.5, Math.min(16, 86 / (0.6 * longest)));
  // Variante « encadrée » (comme la cover New gen') : un seul petit mot au-dessus du mot en gras.
  // Jamais sur un nom d'artiste (ni sur une région, qui a déjà son cartouche de lieu).
  const boxed = !region && category !== "Artistes" && category !== "Classiques" && thinLines.length === 1 && thinLines[0].length <= 5 && !/\s/.test(thinLines[0]);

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
      {region && !plain && <span className="theme-poster-code" data-len={region.code.length} data-alpha={/[A-Z]/.test(region.code) || undefined} aria-hidden="true">{region.code}</span>}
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
          {region && <span className="theme-poster-place"><MapPin aria-hidden="true" />{region.place}</span>}
          {rows.map((r, i) => r.bold
            ? <b key={i}>{r.lead && <span className="theme-poster-lead">{r.lead}</span>}{r.text}</b>
            : <span key={i} className="theme-poster-thin" data-boxed={boxed || undefined}>{r.text}</span>)}
        </p>
      )}
    </div>
  );
}
