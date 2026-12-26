import { deezerFetch } from "@/lib/deezerTrack";
import { getTrending, type TrendTrack, type TrendKind } from "@/lib/trending";
import { ARTISTS } from "@/lib/artists";
import HISTORY from "@/content/chart-history.json";

/*
 * Le Top DailyRap : un classement qui croise plusieurs plateformes, toutes gratuites.
 *   Deezer       : playlists éditoriales France (Actu Rap / Top France)
 *   Apple Music  : les 100 titres les plus écoutés en France (fil public d'Apple, sans clé)
 *   YouTube      : les vidéos musicales les plus vues en France (avec la clé déjà en place) ; ne
 *                  sert qu'à faire monter un titre déjà classé ailleurs, les titres de vidéos étant trop irréguliers
 * Chaque plateforme donne des points selon le rang (1er = 1, dernier ≈ 0) ; on additionne.
 * Un titre présent partout passe donc devant un titre fort sur une seule plateforme.
 * La progression (hausse, baisse, entrée) se calcule avec le relevé quotidien de content/chart-history.json.
 */
export type ChartMove = { delta: number | null; isNew: boolean; days: number; best: number };
export type ChartTrack = TrendTrack & { key: string; on: string[]; move: ChartMove | null };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const cleanTitle = (t: string) => plain(t).replace(/\(.*?\)|\[.*?\]/g, " ").replace(/\b(feat|ft)\b.*$/, " ").replace(/[^a-z0-9]+/g, " ").trim();
const firstArtist = (a: string) => plain(a).split(/,|&| x | et | feat| ft\.?/)[0].replace(/[^a-z0-9]+/g, " ").trim();
export const chartKey = (artist: string, title: string) => `${firstArtist(artist)}|${cleanTitle(title)}`;
const KNOWN = new Set(ARTISTS.map((a) => firstArtist(a.name)));

type Src = { key: string; rank: number; title: string; artist: string; cover: string; link: string; track?: TrendTrack };

async function appleTop(rapOnly: boolean): Promise<Src[]> {
  try {
    const res = await fetch("https://rss.marketingtools.apple.com/api/v2/fr/music/most-played/100/songs.json", { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const rows = ((await res.json())?.feed?.results ?? []) as { name: string; artistName: string; artworkUrl100?: string; url: string; genres?: { name: string }[] }[];
    return rows
      .filter((r) => !rapOnly || r.genres?.some((g) => /hip-?hop|rap/i.test(g.name)))
      .map((r, i) => ({ key: chartKey(r.artistName, r.name), rank: i + 1, title: r.name, artist: r.artistName, cover: (r.artworkUrl100 ?? "").replace("100x100bb", "300x300bb"), link: r.url }));
  } catch { return []; }
}

async function youtubeTop(): Promise<string[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&regionCode=FR&videoCategoryId=10&maxResults=50&key=${key}`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const items = ((await res.json())?.items ?? []) as { snippet?: { title?: string } }[];
    return items.flatMap((v) => { const m = (v.snippet?.title ?? "").match(/^(.+?)\s[-–—]\s(.+)$/); return m ? [chartKey(m[1], m[2])] : []; });
  } catch { return []; }
}

async function deezerMatch(s: Src): Promise<TrendTrack | null> {
  try {
    const j = await deezerFetch<{ data?: { id: number; title_short?: string; title: string; preview?: string; link: string; artist: { id: number; name: string }; album: { cover_medium?: string } }[] }>(`/search?q=${encodeURIComponent(`artist:"${s.artist.split(/,|&/)[0].trim()}" track:"${s.title.replace(/\(.*?\)/g, "").trim()}"`)}&limit=1`, 86400);
    const t = j?.data?.[0];
    if (!t || firstArtist(t.artist.name) !== firstArtist(s.artist)) return null;
    return { id: t.id, title: t.title_short ?? t.title, artist: t.artist.name, artistId: t.artist.id, cover: t.album?.cover_medium ?? s.cover, preview: t.preview || null, link: t.link, rank: 0 };
  } catch { return null; }
}

const parisDay = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
type Days = Record<string, Partial<Record<TrendKind, string[]>>>;

function moveOf(kind: TrendKind, key: string, rank: number): ChartMove | null {
  const days = (HISTORY as { days: Days }).days;
  const today = parisDay();
  const past = Object.keys(days).filter((d) => d < today && days[d][kind]?.length).sort();
  if (!past.length) return null;
  const prev = days[past[past.length - 1]][kind]!;
  const was = prev.indexOf(key);
  let n = 1, best = rank;
  for (const d of past) { const i = days[d][kind]!.indexOf(key); if (i >= 0) { n++; best = Math.min(best, i + 1); } }
  return { delta: was >= 0 ? was + 1 - rank : null, isNew: was < 0, days: n, best };
}

export const CHART_HISTORY_DAYS = Object.keys((HISTORY as { days: Days }).days).length;

export async function getChart(kind: TrendKind = "rap", limit = 30): Promise<ChartTrack[]> {
  const [dz, ap, yt] = await Promise.all([getTrending(kind, 50), appleTop(kind === "rap"), youtubeTop()]);
  const pool = new Map<string, { pts: number; on: string[]; track?: TrendTrack; src?: Src }>();
  dz.forEach((t, i) => { const key = chartKey(t.artist, t.title); if (!pool.has(key)) pool.set(key, { pts: (dz.length - i) / dz.length, on: ["Deezer"], track: t }); });
  ap.forEach((s, i) => {
    const pts = (ap.length - i) / ap.length;
    const e = pool.get(s.key);
    if (e) { e.pts += pts; e.on.push("Apple Music"); }
    // En rap : un titre vu seulement sur Apple Music n'entre que si l'artiste est au catalogue (sinon le rap US prend la place).
    else if (kind === "tout" || KNOWN.has(firstArtist(s.artist))) pool.set(s.key, { pts, on: ["Apple Music"], src: s });
  });
  yt.forEach((key, i) => { const e = pool.get(key); if (e && !e.on.includes("YouTube")) { e.pts += (yt.length - i) / yt.length; e.on.push("YouTube"); } });
  const top = [...pool.entries()].sort((a, b) => b[1].pts - a[1].pts).slice(0, limit);
  // Les titres venus d'Apple Music seul : on retrouve le même titre sur Deezer pour avoir l'extrait.
  const filled = await Promise.all(top.map(async ([key, e]) => ({ key, e, track: e.track ?? (e.src ? await deezerMatch(e.src) : null) })));
  return filled.map(({ key, e, track }, i) => {
    const base: TrendTrack = track ?? { id: 0, title: e.src!.title, artist: e.src!.artist, artistId: 0, cover: e.src!.cover, preview: null, link: e.src!.link, rank: 0 };
    return { ...base, rank: i + 1, key, on: e.on, move: moveOf(kind, key, i + 1) };
  });
}
