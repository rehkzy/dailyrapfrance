/*
 * D'où vient une visite : TikTok, Instagram, Google, ChatGPT…
 * On croise trois indices, du plus fiable au moins fiable :
 *   1. le site d'où arrive le visiteur (en-tête « referer ») ou le marqueur du lien
 *      (?utm_source=…, ttclid, fbclid, gclid), rangé dans `referer` sous la forme « utm:xxx » ;
 *   2. le navigateur intégré d'une appli (TikTok, Instagram, Snapchat… se signalent eux-mêmes) ;
 *   3. sinon « Direct » : lien tapé, favori, ou appli qui ne dit pas d'où elle vient.
 * Les robots (Google, ChatGPT qui lit une page, aperçus de lien…) sont rangés à part.
 */

export type Family = "Réseaux sociaux" | "Recherche" | "IA" | "Direct" | "Autres sites" | "Robots";
export type Source = { source: string; family: Family };

// Lien marqué par Meta (fbclid) : Facebook ou Instagram, le navigateur de l'appli tranche.
const META = "Facebook ou Instagram";
const DIRECT: Source = { source: "Direct", family: "Direct" };

// [motif sur le nom de domaine ou le marqueur, nom affiché, famille]
const RULES: [RegExp, string, Family][] = [
  // IA (avant Google : gemini.google.com)
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$|^chatgpt$|^openai$/, "ChatGPT", "IA"],
  [/(^|\.)perplexity\.ai$|^perplexity$/, "Perplexity", "IA"],
  [/^(gemini|bard)\.google\.com$|^gemini$/, "Gemini", "IA"],
  [/(^|\.)claude\.ai$|^claude$/, "Claude", "IA"],
  [/^copilot\.microsoft\.com$|^copilot$/, "Copilot", "IA"],
  [/(^|\.)mistral\.ai$|^mistral$|^lechat$/, "Mistral", "IA"],
  [/(^|\.)grok\.com$|(^|\.)x\.ai$|^grok$/, "Grok", "IA"],
  [/(^|\.)meta\.ai$/, "Meta AI", "IA"],
  [/(^|\.)deepseek\.com$|^deepseek$/, "DeepSeek", "IA"],
  [/(^|\.)you\.com$|(^|\.)phind\.com$/, "Autre IA", "IA"],
  // Réseaux sociaux
  [/(^|\.)tiktok\.com$|^tiktok$|^tt$|musically/, "TikTok", "Réseaux sociaux"],
  [/(^|\.)instagram\.com$|^instagram$|^ig$|^insta$|instagram\.android/, "Instagram", "Réseaux sociaux"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$|^fb\.me$|^facebook$|^fb$|facebook\.katana/, "Facebook", "Réseaux sociaux"],
  [/^meta$/, META, "Réseaux sociaux"],
  [/^t\.co$|(^|\.)twitter\.com$|(^|\.)x\.com$|^twitter$|^x$|twitter\.android/, "X (Twitter)", "Réseaux sociaux"],
  [/(^|\.)youtube\.com$|^youtu\.be$|^youtube$|android\.youtube/, "YouTube", "Réseaux sociaux"],
  [/(^|\.)snapchat\.com$|^snapchat$|^snap$|snapchat\.android/, "Snapchat", "Réseaux sociaux"],
  [/(^|\.)threads\.(net|com)$|^threads$/, "Threads", "Réseaux sociaux"],
  [/(^|\.)reddit\.com$|^reddit$|reddit\.frontpage/, "Reddit", "Réseaux sociaux"],
  [/(^|\.)discord(app)?\.com$|^discord$|^com\.discord$/, "Discord", "Réseaux sociaux"],
  [/(^|\.)whatsapp\.com$|^wa\.me$|^whatsapp$|^com\.whatsapp$/, "WhatsApp", "Réseaux sociaux"],
  [/^t\.me$|(^|\.)telegram\.org$|^telegram$|telegram\.messenger/, "Telegram", "Réseaux sociaux"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$|^linkedin$/, "LinkedIn", "Réseaux sociaux"],
  [/(^|\.)twitch\.tv$|^twitch$/, "Twitch", "Réseaux sociaux"],
  [/(^|\.)pinterest\.[a-z.]+$|^pinterest$/, "Pinterest", "Réseaux sociaux"],
  [/(^|\.)linktr\.ee$|^linktree$/, "Linktree", "Réseaux sociaux"],
  // Recherche
  [/(^|\.)google\.[a-z.]+$|^google$|googlequicksearchbox|^adwords$/, "Google", "Recherche"],
  [/(^|\.)bing\.com$|^bing$/, "Bing", "Recherche"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo", "Recherche"],
  [/(^|\.)yahoo\.[a-z.]+$/, "Yahoo", "Recherche"],
  [/(^|\.)qwant\.com$/, "Qwant", "Recherche"],
  [/(^|\.)ecosia\.org$/, "Ecosia", "Recherche"],
  [/(^|\.)brave\.com$/, "Brave", "Recherche"],
  [/(^|\.)yandex\.[a-z.]+$|(^|\.)baidu\.com$|(^|\.)startpage\.com$/, "Autre moteur", "Recherche"],
];

function byName(name: string): Source | null {
  const n = name.toLowerCase().replace(/^www\./, "");
  for (const [re, source, family] of RULES) if (re.test(n)) return { source, family };
  return null;
}

/** Robot ou aperçu de lien : pas un visiteur. Renvoie son nom, ou null si c'est un humain. */
export function botName(ua: string | null): string | null {
  if (!ua || ua.length < 20) return "Robot sans nom";
  if (/GPTBot|ChatGPT-User|OAI-SearchBot/i.test(ua)) return "ChatGPT (robot)";
  if (/Googlebot|GoogleOther|Google-InspectionTool|AdsBot-Google|Mediapartners-Google|Google-Read-Aloud|Storebot-Google|Google-Extended/i.test(ua)) return "Google (robot)";
  if (/bingbot|BingPreview|msnbot/i.test(ua)) return "Bing (robot)";
  if (/ClaudeBot|Claude-User|anthropic/i.test(ua)) return "Claude (robot)";
  if (/PerplexityBot|Perplexity-User/i.test(ua)) return "Perplexity (robot)";
  if (/Bytespider|TikTokSpider/i.test(ua)) return "TikTok (robot)";
  if (/facebookexternalhit|meta-externalagent|FacebookBot|Facebot/i.test(ua)) return "Meta (aperçu de lien)";
  if (/Twitterbot|Discordbot|TelegramBot|WhatsApp\/|Slackbot|LinkedInBot|Snap URL Preview|redditbot|Pinterestbot/i.test(ua)) return "Aperçu de lien (messagerie, réseau)";
  if (/Applebot|YandexBot|DuckDuckBot|Baiduspider|PetalBot|SeznamBot|Qwantbot|Amazonbot|CCBot/i.test(ua)) return "Autre moteur (robot)";
  if (/AhrefsBot|SemrushBot|MJ12bot|DotBot|DataForSeoBot|BLEXBot|serpstat|Barkrowler/i.test(ua)) return "Outil SEO (robot)";
  if (/vercel|Lighthouse|PageSpeed|GTmetrix|Pingdom|UptimeRobot|HeadlessChrome|PhantomJS|Playwright|Puppeteer/i.test(ua)) return "Outil de test";
  if (/bot\b|bot\/|crawl|spider|slurp|scrap|curl\/|wget|python-|axios|node-fetch|Go-http|okhttp|libwww|httpclient|Java\//i.test(ua)) return "Autre robot";
  return null;
}

/** Appli dont le navigateur intégré se signale dans le « user agent ». */
function inApp(ua: string | null): Source | null {
  if (!ua) return null;
  if (/musical_ly|BytedanceWebview|TikTok|\btrill\b/i.test(ua)) return { source: "TikTok", family: "Réseaux sociaux" };
  if (/Instagram/i.test(ua)) return { source: "Instagram", family: "Réseaux sociaux" };
  if (/Snapchat/i.test(ua)) return { source: "Snapchat", family: "Réseaux sociaux" };
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { source: "Facebook", family: "Réseaux sociaux" };
  if (/Barcelona/i.test(ua)) return { source: "Threads", family: "Réseaux sociaux" };
  if (/LinkedInApp/i.test(ua)) return { source: "LinkedIn", family: "Réseaux sociaux" };
  if (/\bGSA\//.test(ua)) return { source: "Google", family: "Recherche" };
  return null;
}

/** Source lue dans `referer` seul. `internal` = le visiteur vient d'une autre page du site. */
export function fromReferer(referer: string | null): { known: Source | null; other: string | null; internal: boolean } {
  if (!referer) return { known: null, other: null, internal: false };
  if (referer.startsWith("utm:")) {
    const token = referer.slice(4).trim().slice(0, 40);
    if (!token) return { known: null, other: null, internal: false };
    return { known: byName(token), other: token, internal: false };
  }
  if (referer.startsWith("android-app://")) {
    const pkg = referer.slice(14).split("/")[0];
    return { known: byName(pkg), other: pkg || null, internal: false };
  }
  try {
    const host = new URL(referer).hostname.replace(/^www\./, "");
    if (host.includes("dailyrapfrance")) return { known: null, other: null, internal: true };
    return { known: byName(host), other: host, internal: false };
  } catch {
    return { known: null, other: null, internal: false };
  }
}

/** Source d'une visite, à partir de ses pages vues (dans l'ordre) et de son navigateur. */
export function sourceOfVisit(referers: (string | null)[], ua: string | null): Source {
  let other: string | null = null;
  for (const r of referers) {
    const f = fromReferer(r);
    if (f.known) return f.known.source === META ? inApp(ua) ?? f.known : f.known;
    if (f.other && !other) other = f.other;
  }
  const app = inApp(ua);
  if (app) return app;
  if (other) return { source: other, family: "Autres sites" };
  return DIRECT;
}

/** Marqueur de provenance porté par l'adresse (liens de campagne, ChatGPT, pubs). */
export function utmOf(params: URLSearchParams): string | null {
  const utm = params.get("utm_source");
  if (utm && /^[\w.\- ]{1,40}$/.test(utm)) return `utm:${utm.toLowerCase()}`;
  if (params.has("ttclid")) return "utm:tiktok";
  if (params.has("fbclid")) return "utm:meta";
  if (params.has("gclid") || params.has("gad_source")) return "utm:google";
  return null;
}
