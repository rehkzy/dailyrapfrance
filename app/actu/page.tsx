import { Flame, Newspaper, Disc3, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BrandTile } from "@/components/BrandMark";
import { getNewReleases } from "@/lib/trending";
import { getChart, CHART_HISTORY_DAYS } from "@/lib/charts";
import { getBriefs } from "@/lib/briefs";
import { getWiki } from "@/lib/artistWiki";
import { InstagramStories, type IgArtist } from "@/components/InstagramWall";
import { artistPhoto } from "@/lib/news";
import Feed from "@/components/Feed";
import { buildFeed } from "@/lib/feed";
import { latestClips } from "@/lib/youtubeFeed";
import { withPhotos } from "@/lib/news";
import { getNews } from "@/lib/news";
import TrendingList from "@/components/TrendingList";

const META: Record<string, { title: string; description: string }> = {
  tendances: { title: "Top rap français : le classement des sons du moment — DailyRapFrance", description: "Le classement des sons rap français du moment, toutes plateformes croisées (Deezer, Apple Music, YouTube), avec les hausses, baisses et entrées du jour. Écoute les extraits, puis lance un blind test sur l'artiste." },
  sorties: { title: "Nouveautés rap français : les dernières sorties — DailyRapFrance", description: "Les derniers titres rap FR sortis, du plus récent au plus ancien, avec extraits. Teste-toi dessus en blind test." },
  actu: { title: "Actu rap français du jour : infos, clips, sorties — DailyRapFrance", description: "Toute l'actu du rap français dans un seul fil : les brèves, les titres de la presse et les derniers clips, du plus récent au plus ancien, avec la fiche de chaque artiste." },
  dailyrap: { title: "DailyRap : nos derniers posts — DailyRapFrance", description: "Les derniers posts de DailyRapFrance : interviews, freestyles, découvertes, coulisses — Instagram, TikTok, YouTube." },
};
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const sp = await searchParams;
  const o = sp.onglet === "clips" || sp.onglet === "instagram" ? "actu" : sp.onglet;
  const key = o && META[o] ? o : "tendances";
  const m = META[key];
  const canonical = key === "tendances" ? "https://dailyrapfrance.best/actu" : `https://dailyrapfrance.best/actu?onglet=${key}`;
  return { title: m.title, description: m.description, alternates: { canonical }, openGraph: { title: m.title, description: m.description, url: canonical, type: "website" as const } };
}
export const revalidate = 1800;

const TABS = [
  { id: "tendances", label: "Tendances", Icon: Flame },
  { id: "sorties", label: "Sorties", Icon: Disc3 },
  { id: "actu", label: "Actu", Icon: Newspaper },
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
  // Les anciens onglets Clips et Instagram sont fondus dans le fil Actu.
  const asked = sp.onglet === "clips" || sp.onglet === "instagram" ? "actu" : sp.onglet;
  const tab: Tab = (TABS.find((t) => t.id === asked)?.id ?? "tendances") as Tab;
  const genre = sp.genre === "tout" ? "tout" : "rap";

  const briefs = tab === "actu" ? await withPhotos(getBriefs(12)) : [];
  const [tracks, releases, news, posts] = await Promise.all([
    tab === "tendances" ? getChart(genre, 30) : Promise.resolve([]),
    tab === "sorties" ? getNewReleases(18) : Promise.resolve([]),
    tab === "actu" ? getNews(30) : Promise.resolve([]),
    tab === "dailyrap" ? (async () => { try { const sb = await createClient(); const { data } = await sb.from("media_posts").select("id,title,url,image,kind,body,pinned,created_at").eq("published", true).order("pinned", { ascending: false }).order("created_at", { ascending: false }).limit(40); return (data ?? []) as Post[]; } catch { return [] as Post[]; } })() : Promise.resolve([] as Post[]),
  ]);
  // Instagram dans le fil : les artistes cités dans l'actu du jour (dans l'ordre), complétés par les têtes d'affiche.
  const igKey = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const clips = tab === "actu" ? await latestClips(14, 14) : [];
  const feed = tab === "actu" ? buildFeed({ briefs, news, clips }) : [];
  // Les artistes du moment : ceux du fil, dans l'ordre. Un tap ouvre leur fiche, où tout est réuni.
  const heads: IgArtist[] = await Promise.all(
    feed.map((i) => i.artist).filter((x): x is { slug: string; name: string } => !!x).filter((x, i, arr) => arr.findIndex((y) => y.slug === x.slug) === i).slice(0, 14)
      .map(async (x) => ({ ...x, handle: getWiki(x.slug)?.instagram ?? "", photo: await artistPhoto(x.name) })),
  );

  return (
    <section className={`max-w-2xl ${tab === "actu" ? "lg:max-w-5xl" : "lg:max-w-4xl"} mx-auto px-7 sm:px-8 pt-8 sm:pt-14 pb-32`}>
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
          <p className="text-xs text-ink-faint mb-3">Le Top DailyRap croise les écoutes de plusieurs plateformes ({[...new Set(tracks.flatMap((t) => t.on))].join(", ")}) : un titre fort partout passe devant. {CHART_HISTORY_DAYS > 0 ? "La flèche indique les places gagnées ou perdues depuis hier." : "Les hausses et baisses s'afficheront dès demain."}</p>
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
          {heads.length > 0 && (
            <section className="mb-7" aria-labelledby="heads-title">
              <h2 id="heads-title" className="font-display text-xl font-bold mb-1">Dans l&apos;actu</h2>
              <p className="text-xs text-ink-faint mb-3">Touche un artiste : sa fiche réunit son actu, ses clips, son Instagram et sa musique.</p>
              <InstagramStories artists={heads} hrefFor={(a) => `/artistes/${a.slug}`} />
            </section>
          )}
          <h2 className="font-display text-xl font-bold mb-1">Le fil</h2>
          <p className="text-xs text-ink-faint mb-2">Brèves, presse et clips au même endroit, du plus récent au plus ancien. La source est citée sur chaque ligne.</p>
          <Feed items={feed} cols empty="Pas d'actu à afficher pour l'instant. Reviens dans quelques minutes." />
        </>
      )}
    </section>
  );
}
