import "server-only";
import { X_ACCOUNTS } from "@/lib/xAccounts";

/*
 * Les derniers posts des comptes X suivis, lus par l'API officielle de X (v2).
 * Il n'existe plus d'autre moyen fiable : X a fermé ses flux, son widget de fil ne s'affiche
 * qu'aux visiteurs connectés à X, et l'accès non officiel est bloqué depuis nos serveurs.
 *
 * Activation : variable d'environnement X_BEARER_TOKEN (compte développeur X avec des crédits).
 * Sans elle, getXFeed() renvoie null et l'écran affiche la liste des comptes.
 *
 * Coût (paiement à l'usage, 0,005 $ par post lu, un même post n'étant compté qu'une fois par
 * 24 h) : on lit les 10 derniers posts de chaque compte, au plus une fois toutes les 30 min,
 * et les identifiants des comptes une fois par semaine. Ordre de grandeur : quelques dizaines
 * de posts facturés par jour.
 */
export type XPost = {
  id: string;
  url: string;
  handle: string;
  name: string;
  avatar: string | null;
  text: string;
  date: string;
  image: string | null;
  video: boolean;
  likes: number;
  reposts: number;
};

const API = process.env.X_API_BASE ?? "https://api.x.com/2"; // X_API_BASE : uniquement pour les tests
const PER_ACCOUNT = 10;

type ApiUser = { id: string; username: string; name: string; profile_image_url?: string };
type ApiMedia = { media_key: string; type: string; url?: string; preview_image_url?: string };
type ApiTweet = {
  id: string; text: string; created_at: string;
  public_metrics?: { like_count?: number; retweet_count?: number };
  attachments?: { media_keys?: string[] };
  entities?: { urls?: { url: string; expanded_url?: string; display_url?: string; media_key?: string }[] };
};

async function xGet<T>(path: string, revalidate: number): Promise<T | null> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token.trim()}` }, next: { revalidate }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) { console.error("[x] API", res.status, path.split("?")[0]); return null; }
    return (await res.json()) as T;
  } catch (e) {
    console.error("[x] API —", e);
    return null;
  }
}

/** Texte lisible : liens courts t.co remplacés par leur forme affichable, lien du média retiré. */
function cleanText(t: ApiTweet): string {
  let s = t.text;
  for (const u of t.entities?.urls ?? []) {
    s = s.split(u.url).join(u.media_key || /\/(photo|video)\/\d+$/.test(u.expanded_url ?? "") ? "" : (u.display_url ?? u.expanded_url ?? u.url));
  }
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/[ \t]+\n/g, "\n").trim();
}

export function xFeedEnabled(): boolean {
  return !!process.env.X_BEARER_TOKEN;
}

/** Les posts les plus récents, tous comptes confondus. null = API non configurée ou indisponible. */
export async function getXFeed(limit = 30): Promise<XPost[] | null> {
  if (!xFeedEnabled()) return null;
  const handles = X_ACCOUNTS.map((a) => a.handle);
  const users = await xGet<{ data?: ApiUser[] }>(`/users/by?usernames=${handles.join(",")}&user.fields=profile_image_url`, 7 * 86400);
  if (!users?.data?.length) return null;

  const lists = await Promise.all(users.data.map(async (u) => {
    const r = await xGet<{ data?: ApiTweet[]; includes?: { media?: ApiMedia[] } }>(
      `/users/${u.id}/tweets?max_results=${PER_ACCOUNT}&exclude=retweets,replies&tweet.fields=created_at,public_metrics,attachments,entities&expansions=attachments.media_keys&media.fields=url,preview_image_url,type`,
      1800
    );
    const media = new Map((r?.includes?.media ?? []).map((m) => [m.media_key, m]));
    const label = X_ACCOUNTS.find((a) => a.handle.toLowerCase() === u.username.toLowerCase())?.name ?? u.name;
    return (r?.data ?? []).map((t): XPost => {
      const m = (t.attachments?.media_keys ?? []).map((k) => media.get(k)).find(Boolean);
      return {
        id: t.id,
        url: `https://x.com/${u.username}/status/${t.id}`,
        handle: u.username,
        name: label,
        avatar: u.profile_image_url ? u.profile_image_url.replace("_normal", "_bigger") : null,
        text: cleanText(t),
        date: t.created_at,
        image: m ? (m.url ?? m.preview_image_url ?? null) : null,
        video: !!m && m.type !== "photo",
        likes: t.public_metrics?.like_count ?? 0,
        reposts: t.public_metrics?.retweet_count ?? 0,
      };
    });
  }));
  const all = lists.flat().sort((a, b) => b.date.localeCompare(a.date));
  return all.length ? all.slice(0, limit) : null;
}
