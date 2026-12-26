import { ARTISTS } from "@/lib/artists";
import { getWiki } from "@/lib/artistWiki";

/*
 * Dernières vidéos des chaînes YouTube officielles des artistes, lues dans le fil public que
 * YouTube publie pour chaque chaîne (gratuit, sans clé, sans quota). Les vidéos restent sur
 * YouTube : on n'affiche que la miniature, puis son lecteur officiel au clic. Les Shorts sont écartés.
 */
export type Clip = { id: string; title: string; date: string; views: number; artist: string; slug: string; official: boolean };

const un = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const OFFICIAL = /clip|official|officiel|video|vidéo|visuali[sz]er|feat\.?|ft\.?/i;
const NOISE = /#shorts|teaser|trailer|bande[- ]annonce|making[- ]of|coulisses|interview|live stream|\blive\b.*\b(twitch|insta)|disponible partout|out now|tracklist|annonce|vlog|réaction|reaction|freestyle booska|épisode|episode|documentaire/i;

// Chaînes de label partagées avec d'autres artistes : on ne garde que les vidéos qui nomment l'artiste.
export const ONLY: Record<string, RegExp> = { freeze: /freeze/i, "alpha-wann": /alpha wann/i };

async function channelClips(channelId: string, artist: string, slug: string): Promise<Clip[]> {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const xml = await res.text();
    return xml.split("<entry>").slice(1).flatMap((e) => {
      const id = e.match(/<yt:videoId>([^<]+)/)?.[1];
      const title = un(e.match(/<title>([^<]*)/)?.[1] ?? "");
      const date = e.match(/<published>([^<]+)/)?.[1] ?? "";
      if (!id || !title || (ONLY[slug] && !ONLY[slug].test(title)) || /youtube\.com\/shorts\//.test(e) || NOISE.test(title)) return [];
      return [{ id, title, date, views: Number(e.match(/<media:statistics views="(\d+)"/)?.[1] ?? 0), artist, slug, official: OFFICIAL.test(title) }];
    });
  } catch {
    return [];
  }
}

export const CHANNELS = ARTISTS.flatMap((a) => { const id = getWiki(a.slug)?.youtube; return id ? [{ slug: a.slug, name: a.name, id }] : []; });

/** Les dernières vidéos d'un artiste (les plus récentes d'abord). */
export async function artistClips(slug: string, limit = 6): Promise<Clip[]> {
  const c = CHANNELS.find((x) => x.slug === slug);
  if (!c) return [];
  return (await channelClips(c.id, c.name, c.slug)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

/** Le fil de tous les artistes : les vidéos des `days` derniers jours, 3 au plus par artiste, les plus récentes d'abord. */
export async function latestClips(limit = 36, days = 45): Promise<Clip[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const all = await Promise.all(CHANNELS.map((c) => channelClips(c.id, c.name, c.slug)));
  return all.flatMap((list) => list.filter((v) => v.date >= since).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

/*
 * Les compteurs publics d'une chaîne (vues cumulées, abonnés), par l'API officielle de YouTube avec la clé
 * déjà en place : 1 unité de quota par jour et par artiste. Pas de chiffre pour les chaînes de label
 * partagées (le total serait celui du label, pas de l'artiste).
 */
export async function channelStats(slug: string): Promise<{ views: number; subs: number | null } | null> {
  const c = CHANNELS.find((x) => x.slug === slug);
  const key = process.env.YOUTUBE_API_KEY;
  if (!c || !key || ONLY[slug]) return null;
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${c.id}&key=${key}`, { next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const st = (await res.json())?.items?.[0]?.statistics as { viewCount?: string; subscriberCount?: string; hiddenSubscriberCount?: boolean } | undefined;
    const views = Number(st?.viewCount ?? 0);
    return views > 0 ? { views, subs: st?.hiddenSubscriberCount ? null : Number(st?.subscriberCount ?? 0) || null } : null;
  } catch { return null; }
}
