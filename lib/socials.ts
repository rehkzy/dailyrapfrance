/*
 * Réseaux sociaux affichés sur un profil. On ne stocke QUE l'identifiant (jamais une
 * adresse) : le lien est reconstruit ici, et tout identifiant qui ne passe pas le
 * filtre est ignoré — un joueur ne peut donc pas glisser un lien piégé sur son profil.
 */
export type SocialId = "instagram" | "tiktok" | "snapchat" | "x" | "youtube" | "twitch" | "soundcloud";

export const SOCIALS: { id: SocialId; label: string; icon: string; prefix: string; re: RegExp; url: (h: string) => string }[] = [
  { id: "instagram", label: "Instagram", icon: "simple-icons:instagram", prefix: "instagram.com/", re: /^[a-z0-9._]{1,30}$/i, url: (h) => `https://www.instagram.com/${h}` },
  { id: "tiktok", label: "TikTok", icon: "simple-icons:tiktok", prefix: "tiktok.com/@", re: /^[a-z0-9._]{2,24}$/i, url: (h) => `https://www.tiktok.com/@${h}` },
  { id: "snapchat", label: "Snapchat", icon: "simple-icons:snapchat", prefix: "snapchat.com/add/", re: /^[a-z0-9._-]{3,15}$/i, url: (h) => `https://www.snapchat.com/add/${h}` },
  { id: "x", label: "X", icon: "simple-icons:x", prefix: "x.com/", re: /^[a-z0-9_]{1,15}$/i, url: (h) => `https://x.com/${h}` },
  { id: "youtube", label: "YouTube", icon: "simple-icons:youtube", prefix: "youtube.com/@", re: /^[a-z0-9._-]{3,30}$/i, url: (h) => `https://www.youtube.com/@${h}` },
  { id: "twitch", label: "Twitch", icon: "simple-icons:twitch", prefix: "twitch.tv/", re: /^[a-z0-9_]{3,25}$/i, url: (h) => `https://www.twitch.tv/${h}` },
  { id: "soundcloud", label: "SoundCloud", icon: "simple-icons:soundcloud", prefix: "soundcloud.com/", re: /^[a-z0-9_-]{3,25}$/i, url: (h) => `https://soundcloud.com/${h}` },
];

/** « https://instagram.com/toto/?hl=fr », « @toto » → « toto ». Vide si invalide. */
export function cleanHandle(id: SocialId, raw: string): string {
  const def = SOCIALS.find((s) => s.id === id);
  if (!def) return "";
  let h = (raw ?? "").trim();
  h = h.replace(/^https?:\/\//i, "").replace(/^(www\.|m\.)/i, "");
  if (h.includes("/")) {
    const parts = h.split(/[?#]/)[0].split("/").filter(Boolean);
    // snapchat.com/add/toto → dernier morceau ; les autres : premier morceau après le domaine
    h = (id === "snapchat" ? parts[parts.length - 1] : parts[1]) ?? "";
  }
  h = h.replace(/^@/, "").split(/[?#]/)[0];
  return def.re.test(h) ? h : "";
}

export type SocialLink = { id: SocialId; label: string; icon: string; handle: string; href: string };

export function socialLinks(raw: unknown): SocialLink[] {
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  return SOCIALS.flatMap((s) => {
    const v = obj[s.id];
    const h = typeof v === "string" ? cleanHandle(s.id, v) : "";
    return h ? [{ id: s.id, label: s.label, icon: s.icon, handle: h, href: s.url(h) }] : [];
  });
}

export function cleanArtists(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 30)).filter(Boolean).slice(0, 3);
}
