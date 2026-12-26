/*
 * Actu rap français — les titres du jour, lus dans Google Actualités (flux gratuit, toujours
 * à jour, qui regroupe toute la presse). Les sites des médias rap ne publient plus assez
 * souvent pour alimenter l'onglet, et lire les réseaux sociaux d'autres comptes est payant
 * ou fermé. Pas de base à remplir : flux lus à la demande (cache 30 min), filtrés pour ne
 * garder que le rap francophone, dédoublonnés, chaque titre ouvre l'article d'origine.
 */
import { THEME_ARTISTS } from "@/lib/themeSources";
import { resolveArtist } from "@/lib/deezerArtist";
import { brandPhotoByName } from "@/lib/brandPhotos";

export type NewsItem = { title: string; link: string; source: string; date: string | null; image: string | null; artist?: string | null };

const GN = (q: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} when:7d`)}&hl=fr&gl=FR&ceid=FR:fr`;
const STARS = ["Jul", "Ninho", "Gims", "Booba", "Damso", "Orelsan", "PNL", "Nekfeu", "SCH", "Tiakola", "Gazo", "Werenoi", "PLK", "SDM", "Theodora", "Laylow", "Hamza", "Niska", "Soprano", "Aya Nakamura", "Kaaris", "Vald", "Lomepal", "Josman", "Zamdane", "Alpha Wann"];
const DEFAULT_FEEDS: { name: string; url: string }[] = [
  { name: "Google Actualités", url: GN('"rap français" OR "rap fr" OR "rap francophone"') },
  { name: "Google Actualités", url: GN("rappeur OR rappeuse album OR clip OR concert OR tournée OR single") },
  { name: "Google Actualités", url: GN(`(${STARS.slice(0, 13).map((n) => `"${n}"`).join(" OR ")}) rap`) },
  { name: "Google Actualités", url: GN(`(${STARS.slice(13).map((n) => `"${n}"`).join(" OR ")}) rap`) },
];

function feeds() {
  const env = process.env.NEWS_FEEDS;
  if (!env) return DEFAULT_FEEDS;
  return env.split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
    const [name, url] = s.split("|");
    return { name: (name ?? "").trim(), url: (url ?? "").trim() };
  }).filter((f) => f.name && f.url);
}

/* Ne garder que le rap francophone : le titre doit citer un artiste de notre catalogue ou
   parler explicitement de rap français. Les noms trop courts ou ambigus sont ignorés. */
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const AMBIGUOUS = new Set(["rk", "tif", "oli", "leto", "soprano", "dinos", "niro", "mister you", "black m", "la zarra", "mig", "ven1", "rsko", "sat", "naza", "kalash", "joe", "dry", "lim", "ali", "sam", "sofiane", "luidji", "georgio", "disiz", "hatik", "bosh", "zola", "marwa loud", "imen es", "eva", "lynda", "wejdene", "ronisia", "wallen", "shay", "meryl", "doria", "le crime"]);
const ARTIST_NAMES: string[] = [...new Set(Object.values(THEME_ARTISTS).flat().map(plain))].filter((n) => n.length >= 4 && !AMBIGUOUS.has(n));
const ARTIST_RE = new RegExp(`(^| )(${[...ARTIST_NAMES, "jul", "sch", "pnl", "plk", "sdm", "iam", "ntm", "soprano", "dinos", "disiz", "zola", "leto", "bigflo"].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})( |$)`);
const TOPIC_RE = /rap francais|rap fr |rap francophone|rappeur francais|rappeuse francaise|rappeur marseillais|rappeur parisien|rap marseillais|rap belge/;
const US_RE = /50 cent|kanye|drake|future |lil |travis scott|eminem|jay z|kendrick|snoop|diddy|cardi b|nicki minaj|tupac|asap rocky|young thug|tory lanez|megan thee/;
function isFrenchRap(title: string): boolean {
  const t = plain(title);
  if (US_RE.test(`${t} `)) return TOPIC_RE.test(`${t} `);
  return TOPIC_RE.test(`${t} `) || ARTIST_RE.test(t);
}

/* Photo d'illustration : celle de l'artiste cité dans le titre (photo officielle Deezer, déjà
   utilisée partout sur le site). Google Actualités ne fournit pas d'image, et reprendre la photo
   d'un journal sans accord n'est pas une option. Pas d'artiste reconnu → pas de photo. */
const SHORT_OK = ["jul", "sch", "pnl", "plk", "sdm", "iam", "ntm", "soprano", "dinos", "disiz", "zola", "leto", "bigflo"];
const NAME_BY_PLAIN = new Map<string, string>();
for (const n of Object.values(THEME_ARTISTS).flat()) if (!NAME_BY_PLAIN.has(plain(n))) NAME_BY_PLAIN.set(plain(n), n);
const PHOTO_NAMES = [...new Set([...ARTIST_NAMES, ...SHORT_OK])].sort((a, b) => b.length - a.length);

/** Le premier artiste du catalogue cité dans un titre (nom tel qu'on le cherche sur Deezer). */
export function artistInTitle(title: string): string | null {
  const t = ` ${plain(title)} `;
  let best: { at: number; name: string } | null = null;
  for (const n of PHOTO_NAMES) {
    const at = t.indexOf(` ${n} `);
    if (at >= 0 && (!best || at < best.at)) best = { at, name: n };
  }
  return best ? NAME_BY_PLAIN.get(best.name) ?? best.name : null;
}

const photoCache = new Map<string, Promise<string | null>>();
export function artistPhoto(name: string): Promise<string | null> {
  const own = brandPhotoByName(name);
  if (own) return Promise.resolve(own);
  let p = photoCache.get(name);
  if (!p) {
    p = resolveArtist(name).then((a) => {
      const url = a?.picture_xl ?? a?.picture_big ?? null;
      return url && !/\/artist\/\//.test(url) ? url : null; // « /artist// » = silhouette par défaut
    }).catch(() => null);
    photoCache.set(name, p);
  }
  return p;
}

/** Ajoute `image` (photo de l'artiste cité) à des titres d'actu ou des brèves. */
export async function withPhotos<T extends { title: string }>(items: T[]): Promise<(T & { image: string | null; artist: string | null })[]> {
  return Promise.all(items.map(async (i) => {
    const artist = artistInTitle(i.title);
    const existing = (i as { image?: string | null }).image ?? null;
    return { ...i, artist, image: existing ?? (artist ? await artistPhoto(artist) : null) };
  }));
}

function clean(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&#8217;/g, "’").replace(/&#8216;/g, "‘").replace(/&#8230;/g, "…").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .trim();
}
function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? clean(m[1]) : null;
}
function image(block: string): string | null {
  const m =
    block.match(/<media:content[^>]+url="([^"]+)"/i) ||
    block.match(/<media:thumbnail[^>]+url="([^"]+)"/i) ||
    (/<enclosure[^>]+type="image/i.test(block) ? block.match(/<enclosure[^>]+url="([^"]+)"/i) : null) ||
    block.match(/<img[^>]+src="([^"]+)"/i);
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

async function readFeed(f: { name: string; url: string }): Promise<NewsItem[]> {
  try {
    const res = await fetch(f.url, { next: { revalidate: 1800 }, headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyRapFrance/1.0)" } });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
    return items.slice(0, 60).map((b) => {
      const src = tag(b, "source");
      let title = tag(b, "title") ?? "";
      if (src && title.endsWith(` - ${src}`)) title = title.slice(0, -(` - ${src}`).length).trim();
      const link = tag(b, "link") ?? (b.match(/<link[^>]+href="([^"]+)"/i)?.[1] ?? "");
      const dateRaw = tag(b, "pubDate") ?? tag(b, "published") ?? tag(b, "updated") ?? tag(b, "dc:date");
      const date = dateRaw && !Number.isNaN(Date.parse(dateRaw)) ? new Date(dateRaw).toISOString() : null;
      return { title, link, source: src ?? f.name, date, image: image(b) };
    }).filter((i) => i.title && i.link);
  } catch {
    return [];
  }
}

/* Certains flux (Booska-P) n'embarquent pas d'image : on va chercher l'og:image de l'article,
   en parallèle, avec un délai court — et le résultat est mis en cache avec le reste. */
async function ogImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 86400 }, headers: { "User-Agent": "Mozilla/5.0 (compatible; DailyRapFrance/1.0)" }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 120_000);
    const m = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) || html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

export async function getNews(limit = 30): Promise<NewsItem[]> {
  const all = (await Promise.all(feeds().map(readFeed))).flat();
  const custom = !!process.env.NEWS_FEEDS;
  const seenLinks = new Set<string>();
  const kept: Set<string>[] = [];
  const perSource = new Map<string, number>();
  const out: NewsItem[] = [];
  for (const i of all.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))) {
    if (!custom && (!isFrenchRap(i.title) || /billet|billetterie|reservation|places? disponibles/.test(plain(i.title)))) continue;
    if (seenLinks.has(i.link)) continue;
    // Une même info reprise par plusieurs journaux : on garde la première. Deux titres qui
    // partagent la moitié de leurs mots importants racontent la même chose.
    const words = new Set(plain(i.title).split(" ").filter((w) => w.length > 3));
    const dup = kept.some((k) => { let n = 0; for (const w of words) if (k.has(w)) n++; return n >= Math.max(2, Math.ceil(Math.min(words.size, k.size) * 0.5)); });
    if (dup) continue;
    const source = i.source.replace(/^[\s|_-]+|[\s|_-]+$/g, "").replace(/\s*[_|]\s.*$/, "").trim() || "Presse";
    const n = perSource.get(source) ?? 0;
    if (n >= 4) continue; // pas plus de 4 titres d'un même média
    seenLinks.add(i.link); kept.push(words); perSource.set(source, n + 1);
    out.push({ ...i, source });
    if (out.length >= limit) break;
  }
  return withPhotos(out);
}

/** Les derniers titres de presse qui citent un artiste (30 jours), pour sa fiche. */
export async function artistNews(name: string, limit = 6): Promise<NewsItem[]> {
  const key = plain(name);
  if (!key) return [];
  const items = await readFeed({ name: "Presse", url: `https://news.google.com/rss/search?q=${encodeURIComponent(`"${name}" (rap OR rappeur OR album OR concert OR clip) when:30d`)}&hl=fr&gl=FR&ceid=FR:fr` });
  const kept: Set<string>[] = [];
  const out: NewsItem[] = [];
  for (const i of items.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))) {
    const t = ` ${plain(i.title)} `;
    if (!t.includes(` ${key} `) || /billet|billetterie|reservation|places? disponibles|horoscope/.test(t)) continue;
    const words = new Set(t.trim().split(" ").filter((w) => w.length > 3 && !key.split(" ").includes(w)));
    if (kept.some((k) => { let n = 0; for (const w of words) if (k.has(w)) n++; return n >= Math.max(2, Math.ceil(Math.min(words.size, k.size) * 0.5)); })) continue;
    kept.push(words);
    out.push({ ...i, source: i.source.replace(/\s*[_|]\s.*$/, "").trim() || "Presse" });
    if (out.length >= limit) break;
  }
  return out;
}
