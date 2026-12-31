import raw from "@/content/artists-wiki.json";

/*
 * Fiche d'identité d'un artiste — données Wikidata (libres, CC0), figées dans
 * content/artists-wiki.json par scripts/build-artist-wiki.mjs. Le texte de la biographie
 * est rédigé ici à partir de ces faits : rien n'est recopié d'un autre site.
 */
type WDate = { t: string; precision: number } | null;
export type ArtistWiki = {
  qid: string; kind: "person" | "group"; desc: string | null; wikipedia: string | null; birthName: string | null;
  born: WDate; died: WDate; birthPlace: string | null; formed: WDate; formedAt: string | null; ended: WDate; activeFrom: WDate;
  countries: string[]; labels: string[]; genres: string[]; members: string[]; memberOf: string[];
  website: string | null; instagram: string | null; x: string | null; tiktok: string | null; youtube: string | null; spotify: string | null;
};
const DATA = raw as unknown as { generatedAt: string; artists: Record<string, ArtistWiki> };
export const WIKI_DATE = DATA.generatedAt;
export function getWiki(slug: string): ArtistWiki | null { return DATA.artists[slug] ?? null; }

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export function frDate(d: WDate): string | null {
  if (!d) return null;
  const [y, m, day] = d.t.split("-").map(Number);
  if (!y) return null;
  if (d.precision >= 11 && m && day) return `${day === 1 ? "1er" : day} ${MONTHS[m - 1]} ${y}`;
  if (d.precision === 10 && m) return `${MONTHS[m - 1]} ${y}`;
  return String(y);
}
export const yearOf = (d: WDate) => (d ? Number(d.t.slice(0, 4)) || null : null);
function ageAt(born: WDate, at: Date | WDate): number | null {
  if (!born || born.precision < 11) return null;
  const end = at instanceof Date ? at.toISOString().slice(0, 10) : at?.precision && at.precision >= 11 ? at.t : null;
  if (!end) return null;
  const [by, bm, bd] = born.t.split("-").map(Number); const [ey, em, ed] = end.split("-").map(Number);
  return ey - by - (em < bm || (em === bm && ed < bd) ? 1 : 0);
}
const PLACE_PREP: Record<string, string> = { "Seine-Maritime": "en Seine-Maritime", "Seine-Saint-Denis": "en Seine-Saint-Denis", "Seine-et-Marne": "en Seine-et-Marne", "Île-de-France": "en Île-de-France", Guadeloupe: "en Guadeloupe", Martinique: "en Martinique", "Val-d'Oise": "dans le Val-d'Oise", "Val-de-Marne": "dans le Val-de-Marne", Essonne: "dans l'Essonne", Yvelines: "dans les Yvelines", "Hauts-de-Seine": "dans les Hauts-de-Seine", Maroc: "au Maroc", "Algérie": "en Algérie", Tunisie: "en Tunisie", France: "en France", Belgique: "en Belgique", Suisse: "en Suisse" };
/** « à Melun », « dans le 5e arrondissement de Marseille », « au Havre », « en Seine-Maritime ». */
export const placeAt = (place: string) => PLACE_PREP[place] ?? (/^\d+(er|e|ᵉ) arrondissement/i.test(place) ? `dans le ${place}` : /^Le /.test(place) ? `au ${place.slice(3)}` : /^Les /.test(place) ? `aux ${place.slice(4)}` : `à ${place}`);
const GENRE_OK = /rap|hip|trap|drill|r&b|rnb|pop|afro|cloud|raï|rai|zouk|soul|reggae|dancehall|variété/i;
export const cleanGenres = (w: ArtistWiki) => w.genres.filter((g) => GENRE_OK.test(g)).slice(0, 3);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs[xs.length - 1]}`);

/** La biographie, en phrases courtes, écrite à partir des faits connus (aucune phrase si le fait manque). */
export function bioSentences(name: string, w: ArtistWiki, deezer: { fans?: number | null; topTrack?: string | null; firstAlbum?: { title: string; year: string } | null; lastAlbum?: { title: string; year: string } | null; albums?: number }): string[] {
  const out: string[] = [];
  const desc = (w.desc ?? "").replace(/\s*\([^)]*\)/g, "").replace(/,?\s*née? en \d{4}/, "").trim();
  const fem = /^(rappeuse|chanteuse|autrice|artiste féminine|musicienne)/i.test(desc);
  const il = w.kind === "group" ? "Le groupe" : fem ? "Elle" : "Il";
  const article = /^(groupe|duo|collectif|trio)/i.test(desc) ? "un" : fem ? "une" : "un";
  if (desc) out.push(`${name}${w.birthName && w.kind === "person" && /^[A-Za-zÀ-ÿ\s.'’-]+$/.test(w.birthName) && w.birthName.trim().toLowerCase() !== name.trim().toLowerCase() ? `, de son vrai nom ${w.birthName},` : ""} est ${article} ${desc}.`);
  if (w.kind === "person") {
    const b = frDate(w.born);
    if (b) {
      const dead = !!w.died;
      const age = dead ? null : ageAt(w.born, new Date());
      out.push(`${il} est ${fem ? "née" : "né"} ${w.born!.precision >= 11 ? "le" : "en"} ${b}${w.birthPlace ? ` ${placeAt(w.birthPlace)}` : ""}${age ? ` et a ${age} ans` : ""}.`);
    } else if (w.birthPlace) out.push(`${il} est ${fem ? "née" : "né"} ${placeAt(w.birthPlace)}.`);
    if (w.died) { const a = ageAt(w.born, w.died); out.push(`${il} est ${fem ? "décédée" : "décédé"} le ${frDate(w.died)}${a ? `, à ${a} ans` : ""}.`); }
    if (w.memberOf.length) out.push(`${il} est aussi ${fem ? "connue" : "connu"} comme membre de ${list(w.memberOf)}.`);
  } else {
    const f = frDate(w.formed);
    if (f || w.formedAt) out.push(`Le groupe s'est formé${f ? ` en ${yearOf(w.formed)}` : ""}${w.formedAt ? ` ${placeAt(w.formedAt)}` : ""}.`);
    if (w.members.length) out.push(`Il réunit ${list(w.members)}.`);
    if (w.ended) out.push(`Le groupe s'est séparé en ${yearOf(w.ended)}.`);
  }
  const start = yearOf(w.activeFrom);
  if (start && !w.died && !w.ended && !(w.kind === "group" && yearOf(w.formed) === start)) out.push(`${il} est ${w.kind === "group" ? "actif" : fem ? "active" : "actif"} dans la musique depuis ${start}.`);
  if (w.labels.length) out.push(`${il} a publié sa musique chez ${list(w.labels.slice(0, 3))}.`);
  if (deezer.firstAlbum && deezer.albums && deezer.albums > 1) out.push(`Sa discographie compte ${deezer.albums} albums, de « ${deezer.firstAlbum.title} » (${deezer.firstAlbum.year}) à « ${deezer.lastAlbum?.title} » (${deezer.lastAlbum?.year}).`);
  else if (deezer.firstAlbum) out.push(`Son album « ${deezer.firstAlbum.title} » est sorti en ${deezer.firstAlbum.year}.`);
  if (deezer.topTrack) out.push(`Son titre le plus écouté en ce moment sur Deezer est « ${deezer.topTrack} ».`);
  return out;
}

export function sameAs(w: ArtistWiki): string[] {
  return [
    `https://www.wikidata.org/wiki/${w.qid}`,
    w.wikipedia ? `https://fr.wikipedia.org/wiki/${encodeURIComponent(w.wikipedia.replace(/ /g, "_"))}` : null,
    w.instagram ? `https://www.instagram.com/${w.instagram}` : null,
    w.x ? `https://x.com/${w.x}` : null,
    w.tiktok ? `https://www.tiktok.com/@${w.tiktok}` : null,
    w.youtube ? `https://www.youtube.com/channel/${w.youtube}` : null,
    w.spotify ? `https://open.spotify.com/artist/${w.spotify}` : null,
    w.website && /^https?:\/\//.test(w.website) ? w.website : null,
  ].filter((x): x is string => !!x);
}
