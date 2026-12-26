import { findArtistByName } from "@/lib/artists";
import { artistInTitle, type NewsItem } from "@/lib/news";
import type { Brief } from "@/lib/briefs";
import type { Clip } from "@/lib/youtubeFeed";

/*
 * Le fil unique : brèves, articles de presse et clips rangés ensemble, du plus récent au plus
 * ancien. Chaque élément porte l'artiste concerné, pour renvoyer vers sa fiche où tout est réuni.
 */
export type FeedItem = {
  key: string; kind: "clip" | "breve" | "presse"; date: string | null; title: string;
  text?: string; href?: string; source?: string; image?: string | null; videoId?: string; views?: number;
  artist?: { slug: string; name: string } | null;
};

const who = (title: string) => { const n = artistInTitle(title); const a = n ? findArtistByName(n) : undefined; return a ? { slug: a.slug, name: a.name } : null; };

export function buildFeed({ briefs = [], news = [], clips = [], limit = 60 }: { briefs?: (Brief & { image?: string | null })[]; news?: NewsItem[]; clips?: Clip[]; limit?: number }): FeedItem[] {
  const seen = new Set<string>();
  const items: FeedItem[] = [
    ...briefs.map((b): FeedItem => ({ key: `b-${b.id}`, kind: "breve", date: b.date, title: b.title, text: b.text, href: b.url, source: b.source, image: b.image ?? null, artist: who(b.title) })),
    ...clips.map((c): FeedItem => ({ key: `c-${c.id}`, kind: "clip", date: c.date, title: c.title, videoId: c.id, views: c.views, artist: { slug: c.slug, name: c.artist } })),
    ...news.map((n): FeedItem => ({ key: `n-${n.link}`, kind: "presse", date: n.date, title: n.title, href: n.link, source: n.source, image: n.image, artist: who(n.title) })),
  ].filter((i) => { const k = i.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; });
  return items.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, limit);
}
