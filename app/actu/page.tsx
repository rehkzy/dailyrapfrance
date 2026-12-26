import { Flame, Newspaper, Disc3, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BrandTile } from "@/components/BrandMark";
import { getTrending, getNewReleases } from "@/lib/trending";
import NewsList from "@/components/NewsList";
import BriefList from "@/components/BriefList";
import { getBriefs } from "@/lib/briefs";
import { ARTISTS } from "@/lib/artists";
import { getWiki } from "@/lib/artistWiki";
import InstagramWall, { InstagramStories, type IgArtist } from "@/components/InstagramWall";
import { artistInTitle, artistPhoto } from "@/lib/news";
import { Instagram, Clapperboard } from "lucide-react";
import ClipGrid from "@/components/ClipGrid";
import { latestClips, CHANNELS } from "@/lib/youtubeFeed";
import { withPhotos } from "@/lib/news";
import { getNews } from "@/lib/news";
import TrendingList from "@/components/TrendingList";

const META: Record<string, { title: string; description: string }> = {
  tendances: { title: "Tendances rap français : les sons du moment — DailyRapFrance", description: "Le top des écoutes rap français et tout genre, mis à jour toutes les 30 minutes. Écoute les extraits, puis lance un blind test sur l'artiste." },
  sorties: { title: "Nouveautés rap français : les dernières sorties — DailyRapFrance", description: "Les derniers titres rap FR sortis, du plus récent au plus ancien, avec extraits. Teste-toi dessus en blind test." },
  actu: { title: "Actu rap français du jour — DailyRapFrance", description: "L'actualité du rap français du jour : sorties, annonces, concerts, interviews — les titres de toute la presse, mis à jour en continu." },
  clips: { title: "Derniers clips rap français : les nouvelles vidéos des rappeurs — DailyRapFrance", description: "Les derniers clips de rap français, mis à jour toutes les heures : les nouvelles vidéos des chaînes officielles de Jul, Ninho, Gazo, Tiakola, SCH et de tous les autres, à regarder sur une seule page." },
  instagram: { title: "Les rappeurs français sur Instagram : leurs dernières publications — DailyRapFrance", description: "Les dernières publications Instagram des rappeurs français dont on parle aujourd'hui : Gazo, Jul, Tiakola, Ninho… réunies sur une seule page." },
  dailyrap: { title: "DailyRap : nos derniers posts — DailyRapFrance", description: "Les derniers posts de DailyRapFrance : interviews, freestyles, découvertes, coulisses — Instagram, TikTok, YouTube." },
};
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const sp = await searchParams;
  const key = sp.onglet && META[sp.onglet] ? sp.onglet : "tendances";
  const m = META[key];
  const canonical = key === "tendances" ? "https://dailyrapfrance.best/actu" : `https://dailyrapfrance.best/actu?onglet=${key}`;
  return { title: m.title, description: m.description, alternates: { canonical }, openGraph: { title: m.title, description: m.description, url: canonical, type: "website" as const } };
}
export const revalidate = 1800;

const TABS = [
  { id: "tendances", label: "Tendances", Icon: Flame },
  { id: "sorties", label: "Sorties", Icon: Disc3 },
  { id: "actu", label: "Actu", Icon: Newspaper },
  { id: "clips", label: "Clips", Icon: Clapperboard },
  { id: "instagram", label: "Instagram", Icon: Instagram },
  { id: "dailyrap", label: "DailyRap", Icon: null },
] as const;
type Post = { id: string; title: string; url: string; image: string | null; kind: string; body: string | null; pinned: boolean; created_at: string };
const KIND_LABEL: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", x: "X", article: "Article" };
type Tab = (typeof TABS)[number]["id"];

/*
 * /actu — le côté média de DailyRapFrance, à côté du jeu. Trois onglets (liens, donc
 * partageables) : Tendances (rap / tout), Sorties, Actu. Chaque titre s'écoute sur place et
 * peut devenir un blind test en un tap.
 */
export default async function ActuPage({ searchParams }: { searchParams: Promise<{ onglet?: string; genre?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = (TABS.find((t) => t.id === sp.onglet)?.id ?? "tendances") as Tab;
  const genre = sp.genre === "tout" ? "tout" : "rap";

  const briefs = tab === "actu" ? await withPhotos(getBriefs(12)) : [];
  const [tracks, releases, news, posts] = await Promise.all([
    tab === "tendances" ? getTrending(genre, 30) : Promise.resolve([]),
    tab === "sorties" ? getNewReleases(18) : Promise.resolve([]),
    tab === "actu" ? getNews(30) : Promise.resolve([]),
    tab === "dailyrap" ? (async () => { try { const sb = await createClient(); const { data } = await sb.from("media_posts").select("id,title,url,image,kind,body,pinned,created_at").eq("published", true).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(40); return (data ?? []) as Post[]; } catch { return [] as Post[]; } })() : Promise.resolve([] as Post[]),
  ]);
  // Instagram dans le fil : les artistes cités dans l'actu du jour (dans l'ordre), complétés par les têtes d'affiche.
  const igKey = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const clips = tab === "clips" ? await latestClips(36) : tab === "actu" ? await latestClips(4, 21) : [];
  const igAll = ARTISTS.flatMap((a) => { const h = getWiki(a.slug)?.instagram; return h ? [{ slug: a.slug, name: a.name, handle: h }] : []; });
  const wantIg = tab === "actu" || tab === "instagram";
  const cited = wantIg ? [...briefs, ...(tab === "instagram" ? await getNews(30) : news)].map((n) => artistInTitle(n.title)).filter((x): x is string => !!x).map(igKey) : [];
  const igPick = [...new Set(cited)].map((k) => igAll.find((a) => igKey(a.name) === k)).filter((a): a is (typeof igAll)[number] => !!a).concat(igAll).filter((a, i, arr) => arr.indexOf(a) === i).slice(0, tab === "instagram" ? 12 : 10);
  const igNow: IgArtist[] = wantIg ? await Promise.all(igPick.map(async (a) => ({ ...a, photo: await artistPhoto(a.name) }))) : [];

  return (
    <section className={`max-w-2xl ${tab === "instagram" || tab === "clips" ? "lg:max-w-6xl" : "lg:max-w-4xl"} mx-auto px-7 sm:px-8 pt-8 sm:pt-14 pb-32`}>
      <p className="stage-kicker mb-2">Le média</p>
      <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight mb-2">Actu &amp; tendances</h1>
      <p className="text-ink-muted mb-5">Ce qui tourne, les sorties, l&apos;actu. Un blind test dessus en un tap.</p>

      <nav className="segmented mb-5" aria-label="Rubriques">
        {TABS.map((t) => (
          <a key={t.id} href={`/actu?onglet=${t.id}`} aria-pressed={tab === t.id} className="inline-flex items-center justify-center gap-1.5">{t.Icon ? <t.Icon size={14} /> : <BrandTile size={14} />} {t.label}</a>
        ))}
      </nav>

      {tab === "tendances" && (
        <>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            {[{ id: "rap", label: "Rap FR" }, { id: "tout", label: "Tout genre" }].map((g) => (
              <a key={g.id} href={`/actu?onglet=tendances&genre=${g.id}`} aria-current={genre === g.id ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${genre === g.id ? "bg-white text-black border-white" : "bg-white/6 border-white/10 text-ink-muted hover:text-ink"}`}>{g.label}</a>
            ))}
          </div>
          <TrendingList tracks={tracks} />
        </>
      )}

      {tab === "sorties" && (
        <>
          <TrendingList tracks={releases} numbered={false} />
        </>
      )}

      {tab === "dailyrap" && (
        posts.length === 0 ? (
          <div className="ticket p-6 text-sm text-ink-muted">Rien pour l&apos;instant — nos derniers posts arrivent ici. En attendant : <a href="https://www.instagram.com/dailyrapfrance/" target="_blank" rel="noopener noreferrer" className="text-glow font-semibold">Instagram</a> · <a href="https://www.tiktok.com/@dailyrapfrance" target="_blank" rel="noopener noreferrer" className="text-glow font-semibold">TikTok</a>.</div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {posts.map((p) => (
              <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="ticket overflow-hidden flex flex-col">
                {p.image ? <img src={p.image} alt="" className="w-full aspect-[4/3] object-cover" loading="lazy" /> : <span className="block w-full h-24 bg-gradient-to-br from-[#3a0a0f] to-[#8a0010]" />}
                <span className="p-4">
                  <span className="block text-[11px] font-semibold text-gold mb-1 inline-flex items-center gap-1">{KIND_LABEL[p.kind] ?? p.kind}{p.pinned ? " · épinglé" : ""} <ExternalLink size={10} /></span>
                  <span className="block font-display text-lg font-bold leading-snug">{p.title}</span>
                  {p.body && <span className="block text-sm text-ink-muted mt-1">{p.body}</span>}
                </span>
              </a>
            ))}
          </div>
        )
      )}

      {tab === "actu" && (
        <>
          {igNow.length > 0 && (
            <section className="mb-8" aria-labelledby="igs-title">
              <div className="flex items-baseline justify-between gap-3 mb-3">
                <h2 id="igs-title" className="font-display text-xl font-bold">Sur Instagram</h2>
                <a href="/actu?onglet=instagram" className="text-sm font-semibold text-gold hover:text-glow">Tout voir</a>
              </div>
              <InstagramStories artists={igNow} hrefFor={(a) => `/actu?onglet=instagram#ig-${a.slug}`} />
            </section>
          )}
          {briefs.length > 0 && (
            <div className="mb-8">
              <h2 className="font-display text-xl font-bold mb-1">Les brèves DailyRap</h2>
              <p className="text-xs text-ink-faint mb-3">L&apos;info en deux phrases, relevée plusieurs fois par jour. La source est citée sous chaque brève.</p>
              <BriefList items={briefs} />
              <h2 className="font-display text-xl font-bold mt-8 mb-3">Dans la presse</h2>
            </div>
          )}
          {clips.length > 0 && (
            <section className="mb-10" aria-labelledby="clips-title">
              <div className="flex items-baseline justify-between gap-3 mb-3">
                <h2 id="clips-title" className="font-display text-xl font-bold">Derniers clips</h2>
                <a href="/actu?onglet=clips" className="text-sm font-semibold text-gold hover:text-glow">Tout voir</a>
              </div>
              <ClipGrid clips={clips} />
            </section>
          )}
          <NewsList items={news} />

        </>
      )}

      {tab === "clips" && (
        <>
          <p className="text-sm text-ink-muted mb-5">Les dernières vidéos des chaînes officielles de {CHANNELS.length} artistes, les plus récentes d&apos;abord. Elles se lisent ici, dans le lecteur de YouTube.</p>
          {clips.length > 0 ? <ClipGrid clips={clips} lead /> : <p className="text-sm text-ink-muted">Les clips ne sont pas disponibles pour le moment. Réessaie dans quelques minutes.</p>}
        </>
      )}

      {tab === "instagram" && (
        <>
          <p className="text-sm text-ink-muted mb-5">Les dernières publications des artistes dont on parle aujourd&apos;hui. Touche une tête pour aller à son compte.</p>
          <InstagramStories artists={igNow} hrefFor={(a) => `#ig-${a.slug}`} />
          <div className="h-6" />
          <InstagramWall artists={igNow} />
          <h2 className="font-display text-xl font-bold mt-10 mb-3">Tous les artistes</h2>
          <div className="ig-strip">
            {igAll.map((a) => <a key={a.slug} href={`/artistes/${a.slug}#instagram`}>{a.name}</a>)}
          </div>
        </>
      )}
    </section>
  );
}
