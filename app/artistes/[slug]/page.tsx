import AlbumRail from "@/components/AlbumRail";
import { companyOf } from "@/lib/companies";
import HelpTip from "@/components/HelpTip";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Play, ArrowRight, Disc3, Users, Music2, ChevronLeft } from "lucide-react";
import { SITE } from "@/lib/seo";
import { EXTRA_ARTIST_SLUGS } from "@/lib/themes";
import { THEME_ARTISTS } from "@/lib/themeSources";
import { ARTISTS, findArtist, findArtistByName, formatDuration, formatFans } from "@/lib/artists";
import { resolveArtist, artistTopTracksFull, artistAlbums, artistRelated, albumLabel } from "@/lib/deezerArtist";
import { artistFaq, faqKeywords } from "@/lib/artistFaq";
import { jsonLd as toJsonLd } from "@/lib/jsonld";
import TrackPreviewList from "@/components/TrackPreviewList";
import ArtistTop from "@/components/ArtistTop";
import GimmickChips from "@/components/GimmickChips";
import BrandMark from "@/components/BrandMark";
import { artworkAt } from "@/lib/artworkSize";
import { gimmicksOf } from "@/lib/gimmicks";
import { getWiki, bioSentences, frDate, yearOf, cleanGenres, sameAs, WIKI_DATE } from "@/lib/artistWiki";
import { artistNews } from "@/lib/news";
import { getBriefs } from "@/lib/briefs";
import InstagramProfile from "@/components/InstagramProfile";
import Tabs from "@/components/Tabs";
import { brandPhoto } from "@/lib/brandPhotos";
import { themeSlug } from "@/lib/seo";
import Feed from "@/components/Feed";
import { labelsOf, STATUS, years } from "@/lib/labels";
import RELEASE from "@/content/release-links.json";
import { instagramFollowers } from "@/lib/instagramStats";
import { certifsOf, certifsDetail, CERTIFS_PERIOD, CERTIFS_SPAN } from "@/lib/certifs";
import { Award, Eye, Heart, Headphones, IdCard, Building2 } from "lucide-react";
import { buildFeed } from "@/lib/feed";
import { artistClips, channelStats } from "@/lib/youtubeFeed";

/*
 * /artistes/[slug] — « Top sons de <artiste> » : le classement des titres les plus écoutés
 * (Deezer, renouvelé chaque jour), la discographie et les artistes proches, avec un seul
 * appel à l'action : jouer au blind test de cet artiste. Contenu unique par page, pensé pour
 * les requêtes « meilleurs sons de X », « top X », « X discographie ».
 */
export const revalidate = 21600; // 6 h : l'actu de l'artiste reste fraîche
export const dynamicParams = true; // les artistes ajoutés en nombre sont construits à la première visite (un slug inconnu reste en 404)

export function generateStaticParams() {
  return ARTISTS.filter((a) => !EXTRA_ARTIST_SLUGS.has(a.slug)).map((a) => ({ slug: a.slug }));
}

const YEAR = new Date().getFullYear();

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = findArtist(slug);
  if (!a) return {};
  const url = `${SITE}/artistes/${a.slug}`;
  const w = getWiki(a.slug);
  // Le titre reprend les mots que les gens ajoutent au nom (« âge », « vrai nom », « label »…), seulement si la page y répond.
  const qa = artistFaq({ name: a.name, wiki: w, labels: labelsOf(a.slug), lastLabel: null, certifs: null, fans: null, topTrack: null, albums: 0, firstAlbum: null, lastAlbum: null, firstReleaseYear: null });
  const kw = faqKeywords(qa);
  const title = kw.length >= 2 ? `${a.name} : ${kw.join(", ")}, biographie et meilleurs sons (${YEAR})` : `${a.name} : biographie, actu, meilleurs sons et discographie (${YEAR})`;
  const pick = (k: string) => qa.find((x) => x.key === k)?.a ?? "";
  const lb = labelsOf(a.slug);
  const lead = [pick("age"), pick("nom").split(". ")[0] && `${pick("nom").split(". ")[0]}.`, lb && `Label : ${lb.now.label}.`].filter(Boolean).join(" ");
  const description = lead
    ? `${lead} Sa biographie, son actu, ses 10 titres les plus écoutés, ses albums et le blind test ${a.name}.`.slice(0, 300)
    : `${a.name}${w?.desc ? `, ${w.desc.replace(/\s*\([^)]*\)/g, "")}` : ""} : sa fiche, son actu récente, ses 10 titres les plus écoutés et tous ses albums. Et le blind test ${a.name}, gratuit.`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "article", images: [{ url: `${url}/opengraph-image`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [`${url}/opengraph-image`] },
  };
}

/* « 2,1 M » : le nombre en grand, l'unité en petit. */
function Num({ v }: { v: string }) {
  const [n, u] = v.split(/\s+/);
  return <b>{n}{u ? <small>{u}</small> : null}</b>;
}

export default async function ArtistPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = findArtist(slug);
  if (!a) notFound();
  const url = `${SITE}/artistes/${a.slug}`;

  const artist = await resolveArtist(a.name);
  const [tracks, albums, related] = artist
    ? await Promise.all([artistTopTracksFull(artist.id, 10), artistAlbums(artist.id, 60), artistRelated(artist.id, 10)])
    : [[], [], []];
  const fullAlbums = albums.filter((al) => al.type === "album");
  const firstYear = albums.length ? albums[albums.length - 1].releaseDate.slice(0, 4) : null;
  const latest = albums[0];
  const relatedLinked = related.map((r) => ({ ...r, entry: findArtistByName(r.name) }));
  const heroImg = brandPhoto(a.slug) ?? artist?.picture_xl ?? (artist?.picture_medium ? artworkAt(artist.picture_medium, 1000) : artist?.picture_big ?? null);
  // Deezer n'a pas répondu (quota dépassé pendant la mise en ligne) : on demande à la page de se
  // régénérer dans la minute au lieu de rester vide pendant des heures.
  if (!artist || tracks.length === 0) await fetch("https://api.deezer.com/infos", { next: { revalidate: 60 } }).catch(() => null);
  const gimmicks = gimmicksOf(a.theme.id);

  // Fiche façon encyclopédie : faits (Wikidata), biographie rédigée ici, actu récente.
  const wiki = getWiki(a.slug);
  const news = await artistNews(a.name, 6);
  const certifs = certifsOf(a.slug);
  const labels = labelsOf(a.slug);
  const company = labels && labels.now.kind !== "major" ? companyOf(labels.now.label) : null;
  const [clips, yt, insta] = await Promise.all([artistClips(a.slug, 6), channelStats(a.slug), instagramFollowers(wiki?.instagram)]);
  const big = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1).replace(".0", "").replace(".", ",")} Md` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".0", "").replace(".", ",")} M` : `${Math.round(n / 1e3)} k`);
  const nameKey = a.name.toLowerCase();
  const briefs = getBriefs(40).filter((b) => `${b.title} ${b.text}`.toLowerCase().includes(nameKey)).slice(0, 3);
  const feed = buildFeed({ briefs, news, clips });
  // Chronologie : les rééditions (« Deluxe », « Réédition »…) ne comptent pas comme un album de plus.
  const baseTitle = (t: string) => t.replace(/\s*[([].*$/, "").replace(/\s+-\s+(deluxe|r[ée][ée]dition|edition|version).*$/i, "").trim().toLowerCase();
  const seenAlbums = new Set<string>();
  // Une même sortie existe souvent en plusieurs éditions : une seule pochette par titre dans la rangée.
  const editionKey = (t: string) => t.replace(/\s*[(\[][^)\]]*[)\]]\s*$/, "").trim().toLowerCase();
  const railAlbums = fullAlbums.filter((al, i, arr) => arr.findIndex((x) => editionKey(x.title) === editionKey(al.title)) === i);
  const chrono = [...fullAlbums].filter((al) => al.releaseDate).sort((x, y) => x.releaseDate.localeCompare(y.releaseDate))
    .filter((al) => { const k = baseTitle(al.title); if (seenAlbums.has(k)) return false; seenAlbums.add(k); return true; });
  const bio = wiki ? bioSentences(a.name, labels ? { ...wiki, labels: [...new Set(labels.history.map((h) => h.label))].slice(0, 3) } : wiki, {
    fans: artist?.nb_fan, topTrack: tracks[0]?.title ?? null, albums: chrono.length,
    firstAlbum: chrono[0] ? { title: chrono[0].title, year: chrono[0].releaseDate.slice(0, 4) } : null,
    lastAlbum: chrono.length ? { title: chrono[chrono.length - 1].title, year: chrono[chrono.length - 1].releaseDate.slice(0, 4) } : null,
  }) : [];
  const genres = wiki ? cleanGenres(wiki) : [];
  // Questions fréquentes (âge, vrai nom, origine, label…) : une réponse par fait connu, rien d'autre.
  const lastLabelName = !labels && latest ? await albumLabel(latest.id) : null;
  const qa = artistFaq({
    name: a.name, wiki, labels, certifs,
    lastLabel: lastLabelName && latest ? { label: lastLabelName, release: latest.title, year: latest.releaseDate.slice(0, 4) } : null,
    fans: artist?.nb_fan ?? null, topTrack: tracks[0]?.title ?? null, albums: chrono.length, firstReleaseYear: firstYear,
    firstAlbum: chrono[0] ? { title: chrono[0].title, year: chrono[0].releaseDate.slice(0, 4) } : null,
    lastAlbum: chrono.length ? { title: chrono[chrono.length - 1].title, year: chrono[chrono.length - 1].releaseDate.slice(0, 4) } : null,
  });
  const headline = faqKeywords(qa).length >= 2 ? `${a.name} : ${faqKeywords(qa).join(", ")}, biographie et meilleurs sons (${YEAR})` : `${a.name} : biographie, actu, meilleurs sons et discographie (${YEAR})`;
  const facts: [string, string][] = wiki ? ([
    ["Nom de naissance", wiki.kind === "person" ? wiki.birthName : null],
    ["Naissance", wiki.kind === "person" ? [frDate(wiki.born), wiki.birthPlace].filter(Boolean).join(", ") : null],
    ["Décès", frDate(wiki.died)],
    ["Formation", wiki.kind === "group" ? [yearOf(wiki.formed), wiki.formedAt].filter(Boolean).join(", ") : null],
    ["Membres", wiki.members.join(", ")],
    ["Groupe", wiki.memberOf.join(", ")],
    ["Pays", wiki.countries.join(", ")],
    ["Actif depuis", yearOf(wiki.activeFrom) ? String(yearOf(wiki.activeFrom)) : firstYear],
    ["Genres", genres.join(", ")],
  ] as [string, string | null][]).filter((f): f is [string, string] => !!f[1]) : [];
  const links = wiki ? ([
    ["Instagram", wiki.instagram && `https://www.instagram.com/${wiki.instagram}`],
    ["TikTok", wiki.tiktok && `https://www.tiktok.com/@${wiki.tiktok}`],
    ["X", wiki.x && `https://x.com/${wiki.x}`],
    ["YouTube", wiki.youtube && `https://www.youtube.com/channel/${wiki.youtube}`],
    ["Spotify", wiki.spotify && `https://open.spotify.com/artist/${wiki.spotify}`],
    ["Site officiel", wiki.website && /^https?:\/\//.test(wiki.website) ? wiki.website : null],
  ] as [string, string | null][]).filter((l): l is [string, string] => !!l[1]) : [];
  const ago = (iso: string | null) => { if (!iso) return ""; const d = Math.round((Date.now() - Date.parse(iso)) / 86_400_000); return d <= 0 ? "aujourd'hui" : d === 1 ? "hier" : `il y a ${d} j`; };
  const others = ARTISTS.filter((x) => x.slug !== a.slug);
  const fallbackRelated = others.sort(() => 0.5 - Math.random()).slice(0, 8);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": wiki?.kind === "person" ? ["Person", "MusicGroup"] : "MusicGroup",
        "@id": `${url}#artist`,
        name: a.name,
        url,
        genre: genres.length ? genres : "Rap français",
        ...(wiki?.desc ? { description: wiki.desc } : {}),
        ...(wiki?.kind === "person" && wiki.birthName ? { alternateName: wiki.birthName } : {}),
        ...(wiki?.kind === "person" && wiki.born && wiki.born.precision >= 11 ? { birthDate: wiki.born.t } : {}),
        ...(wiki?.kind === "person" && wiki.birthPlace ? { birthPlace: { "@type": "Place", name: wiki.birthPlace } } : {}),
        ...(wiki?.kind === "person" && wiki.died && wiki.died.precision >= 11 ? { deathDate: wiki.died.t } : {}),
        ...(wiki?.kind === "group" && yearOf(wiki.formed) ? { foundingDate: String(yearOf(wiki.formed)) } : {}),
        ...(wiki ? { sameAs: sameAs(wiki) } : {}),
        ...(artist?.picture_big ? { image: artist.picture_big } : {}),
        ...(fullAlbums.length ? { album: fullAlbums.slice(0, 20).map((al) => ({ "@type": "MusicAlbum", name: al.title, ...(al.releaseDate ? { datePublished: al.releaseDate } : {}), ...(al.cover ? { image: al.cover } : {}) })) } : {}),
      },
      {
        "@type": "ItemList",
        "@id": `${url}#top`,
        name: `Top 10 des sons de ${a.name}`,
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        numberOfItems: tracks.length,
        itemListElement: tracks.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: { "@type": "MusicRecording", name: t.title, byArtist: { "@id": `${url}#artist` }, ...(t.album ? { inAlbum: { "@type": "MusicAlbum", name: t.album } } : {}), ...(t.duration ? { duration: `PT${Math.floor(t.duration / 60)}M${t.duration % 60}S` } : {}), ...(t.link ? { url: t.link } : {}) },
        })),
      },
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline,
        inLanguage: "fr-FR",
        dateModified: new Date().toISOString().slice(0, 10),
        author: { "@id": `${SITE}/#florian` },
        publisher: { "@id": `${SITE}/#org` },
        about: { "@id": `${url}#artist` },
        mainEntityOfPage: url,
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: [
          ...qa.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
          { "@type": "Question", name: `Quel est le son le plus écouté de ${a.name} ?`, acceptedAnswer: { "@type": "Answer", text: tracks[0] ? `D'après les écoutes Deezer, le titre le plus populaire de ${a.name} est « ${tracks[0].title} »${tracks[0].album && tracks[0].album.toLowerCase() !== tracks[0].title.toLowerCase() ? ` (album ${tracks[0].album})` : ""}. Le classement complet des 10 sons les plus écoutés est mis à jour chaque jour sur cette page.` : `Le classement des sons les plus écoutés de ${a.name} est mis à jour chaque jour sur cette page, d'après les écoutes Deezer.` } },
          { "@type": "Question", name: `Comment jouer au blind test ${a.name} ?`, acceptedAnswer: { "@type": "Answer", text: `Sur dailyrapfrance.best, choisis le thème « Blind Test ${a.name} » : un extrait démarre, tu dois retrouver le titre (et le featuring s'il y en a un) le plus vite possible. Gratuit, en solo, entre potes ou en ligne.` } },
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "DailyRapFrance", item: SITE },
          { "@type": "ListItem", position: 2, name: "Artistes", item: `${SITE}/artistes` },
          { "@type": "ListItem", position: 3, name: a.name, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }} />
      {/* Affiche plein écran : le portrait, le nom par-dessus, les chiffres, et le bouton Jouer. */}
      <div className="ap">
      <header className="artist-hero">
        {heroImg && <img src={heroImg} alt="" className="artist-hero-img" fetchPriority="high" />}
        <div className="artist-hero-fade" aria-hidden="true" />
        {heroImg && <img src={heroImg} alt="" className="ap-cover" aria-hidden="true" />}
        <div className="artist-hero-body">
          <a href="/artistes" className="ap-back"><ChevronLeft size={18} aria-hidden /> Tous les artistes</a>
          <h1 className="artist-hero-name">{a.name}</h1>
          {/* Les chiffres en grand, lisibles d'un coup d'œil ; le titre du moment en pastille avec sa pochette. */}
          <ul className="ap-tiles" aria-label={`${a.name} en chiffres`}>
            {artist?.nb_fan ? (
              <li className="ap-tile">
                <h3><img src="/logos/deezer.svg" alt="" width={18} height={18} /> Deezer</h3>
                <p><Num v={formatFans(artist.nb_fan)} /><span><Heart size={13} aria-hidden /> fans</span></p>
              </li>
            ) : null}
            {insta ? (
              <li className="ap-tile">
                <h3><img src="/logos/instagram.png" alt="" width={18} height={18} /> Instagram</h3>
                <p><Num v={big(insta)} /><span><Users size={13} aria-hidden /> abonnés</span></p>
              </li>
            ) : null}
            {yt ? (
              <li className="ap-tile" data-wide={yt.subs ? "" : undefined}>
                <h3><img src="/logos/youtube.svg" alt="" width={24} height={17} /> YouTube</h3>
                <div className="ap-tile-row">
                  {yt.subs ? <p><Num v={big(yt.subs)} /><span><Users size={13} aria-hidden /> abonnés</span></p> : null}
                  <p><Num v={big(yt.views)} /><span><Eye size={13} aria-hidden /> vues au total</span></p>
                </div>
              </li>
            ) : null}
            {certifs ? (
              <li className="ap-tile" data-full="">
                <h3><Award size={16} aria-hidden /> Certifications SNEP <span>{certifs.span}</span> <a className="ap-tile-help" href="/guides/certifications-or-platine-diamant">Comment ça se compte</a></h3>
                <div className="ap-tile-row">
                  <p><Num v={String(certifs.total)} /><span>{certifs.scope === "carriere" ? `titre${certifs.total > 1 ? "s" : ""} certifié${certifs.total > 1 ? "s" : ""}` : `certification${certifs.total > 1 ? "s" : ""}`}</span></p>
                  <div className="ap-cert-split">
                    {([["single", certifs.singles], ["album", certifs.albums]] as const).map(([word, t]) => t.total ? (
                      <div key={word} className="ap-certifs">
                        <p className="ap-cert-h"><b>{t.total}</b> {word}{t.total > 1 ? "s" : ""}</p>
                        <span className="ap-certifs-bar" aria-hidden="true">
                          {t.diamant ? <i data-c="diamant" style={{ flexGrow: t.diamant }} /> : null}
                          {t.platine ? <i data-c="platine" style={{ flexGrow: t.platine }} /> : null}
                          {t.or ? <i data-c="or" style={{ flexGrow: t.or }} /> : null}
                        </span>
                        <span className="ap-discs">
                          {t.diamant ? <i data-c="diamant">{t.diamant}<em> diamant</em></i> : null}
                          {t.platine ? <i data-c="platine">{t.platine}<em> platine</em></i> : null}
                          {t.or ? <i data-c="or">{t.or}<em> or</em></i> : null}
                        </span>
                      </div>
                    ) : null)}
                  </div>
                </div>
              </li>
            ) : null}
          </ul>
          <div className="ap-chips">
            {tracks[0] ? (
              <a href="#musique" className="ap-now">
                {tracks[0].cover && <img src={tracks[0].cover} alt="" width={44} height={44} />}
                <span><small>N°1 en ce moment</small><b>{tracks[0].title}</b></span>
                <ArrowRight size={16} aria-hidden />
              </a>
            ) : null}
            {(RELEASE as Record<string, string>)[a.slug] ? (
              <a href={(RELEASE as Record<string, string>)[a.slug]} target="_blank" rel="noopener" className="ap-now" data-plain="" data-release="">
                <i aria-hidden="true"><Headphones size={20} /></i>
                <span><small>Écouter partout</small><b>Toutes les plateformes</b></span>
                <ArrowRight size={16} aria-hidden />
              </a>
            ) : null}
            {fullAlbums.length ? (
              <a href="#musique" className="ap-now" data-plain="">
                <i aria-hidden="true"><Disc3 size={20} /></i>
                <span><small>Discographie</small><b>{fullAlbums.length} album{fullAlbums.length > 1 ? "s" : ""}{firstYear ? ` depuis ${firstYear}` : ""}</b></span>
                <ArrowRight size={16} aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <article className="max-w-5xl mx-auto px-5 sm:px-6 pb-20">
        {/* Actions : un bouton principal, les autres façons de jouer en discret */}
        <div className="ap-actions">
          <a href={`/jouer?mode=solo&theme=${a.theme.id}&autostart=1`} className="ap-play"><BrandMark size={18} className="text-white" /> Jouer au blind test</a>
          <nav className="ap-modes" aria-label="Autres façons de jouer">
            <a href={`/jouer?mode=solo&theme=${a.theme.id}`}>Seul</a>
            <a href={`/jouer?mode=local&theme=${a.theme.id}`}>Même téléphone</a>
            <a href={`/jouer?mode=online&theme=${a.theme.id}`}>Avec mes amis</a>
            <a href={`/jouer?mode=party&theme=${a.theme.id}`}>Soirée</a>
            {THEME_ARTISTS[`classics-${a.slug}`] ? <a href={`/jouer?mode=solo&theme=classics-${a.slug}`}>Classiques</a> : null}
          </nav>
        </div>

        <div className="fiche">
          {/* Colonne principale : la bio en quelques lignes, puis tout le reste rangé en onglets */}
          <div className="fiche-main">
            {wiki && bio.length > 0 && (
              <section id="bio" aria-labelledby="bio-title" className="wiki-text">
                <h2 id="bio-title" className="sr-only">Biographie de {a.name}</h2>
                <p>{bio.join(" ")}</p>
              </section>
            )}

            <Tabs
              label={`Tout sur ${a.name}`}
              aliases={{ clips: "actu", instagram: "actu", titres: "musique", albums: "musique", ecouter: "musique", proches: "blindtest" }}
              tabs={[
                ...(feed.length > 0 || wiki?.instagram ? [{
                  id: "actu", label: "Actu", count: feed.length,
                  content: (
                    <>
                      {feed.length > 0 && (
                        <>
                          <h2 className="fiche-h">L&apos;actu de {a.name}</h2>
                          <Feed items={feed} showArtist={false} />
                        </>
                      )}
                      {wiki?.instagram && (
                        <>
                          <h2 className="fiche-h">{a.name} sur Instagram</h2>
                          <InstagramProfile handle={wiki.instagram} name={a.name} />
                        </>
                      )}
                    </>
                  ),
                }] : []),
                {
                  id: "musique", label: "Musique",
                  content: (
                    <>
          <div className="flex items-end justify-between gap-3 mb-1">
            <h2 id="top-title" className="fiche-h" style={{ margin: 0 }}>Titres les plus écoutés de {a.name}</h2>
            <HelpTip title="D'où vient ce classement ?" label="D'où vient ce classement ?"><p className="text-sm">Classement par popularité Deezer, actualisé chaque jour. Les extraits de 30 secondes sont fournis par Deezer.</p></HelpTip>
          </div>
          <div className="mb-4" />
          {tracks.length === 0 ? (
            <p className="text-sm text-ink-faint">Le classement n'est pas disponible pour le moment.</p>
          ) : (
            <TrackPreviewList tracks={tracks.map((t) => ({ id: t.id, title: t.title, album: t.album, cover: t.cover, preview: t.preview, duration: formatDuration(t.duration), explicit: t.explicit, link: t.link }))} />
          )}


                      {wiki?.spotify && (
                        <>
                          <h2 className="fiche-h">Écouter {a.name}</h2>
                          <iframe className="sp-frame" src={`https://open.spotify.com/embed/artist/${wiki.spotify}?utm_source=generator&theme=0`} height={352} loading="lazy" title={`${a.name} sur Spotify`} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
                        </>
                      )}
                      {fullAlbums.length > 0 && (
                        <>
                          <h2 id="disco-title" className="fiche-h">Albums de {a.name}</h2>
            <AlbumRail label={`Albums de ${a.name}`}>
              {railAlbums.slice(0, 14).map((al) => (
                <li key={al.id}>
                  {al.cover && <img src={al.cover} alt={`${al.title} — ${a.name}`} width={250} height={250} loading="lazy" />}
                  <p className="text-xs font-semibold mt-2 truncate">{al.title}</p>
                  {al.releaseDate && <p className="text-[11px] text-ink-faint">{al.releaseDate.slice(0, 4)}</p>}
                </li>
              ))}
            </AlbumRail>
            {chrono.length > 1 && (
              <details className="wiki-chrono">
                <summary>Chronologie des albums ({chrono.length})</summary>
                <ol>
                  {chrono.map((al) => <li key={al.id}><time dateTime={al.releaseDate}>{al.releaseDate.slice(0, 4)}</time> <span>{al.title}</span></li>)}
                </ol>
              </details>
            )}
            {albums.length > fullAlbums.length && <p className="text-xs text-ink-faint mt-3">+ {albums.length - fullAlbums.length} EP et singles.</p>}
                        </>
                      )}
                    </>
                  ),
                },
                {
                  id: "blindtest", label: "Blind test",
                  content: (
                    <>
                      <div><ArtistTop themeId={a.theme.id} artistName={a.name} /></div>
                      {gimmicks.length > 0 && (
                        <section className="mt-6" aria-labelledby="gim-title">
                          <h2 id="gim-title" className="font-display text-lg font-bold mb-1">Ses gimmicks réagissent pendant la partie</h2>
                          <GimmickChips items={gimmicks} />
                        </section>
                      )}
                      <section className="mt-8">
          <h2 className="font-display text-lg font-bold mb-2">Le blind test {a.name}</h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            {tracks[0] ? <>Le son le plus écouté de {a.name} aujourd&apos;hui est « {tracks[0].title} »{tracks[0].album && tracks[0].album.toLowerCase() !== tracks[0].title.toLowerCase() ? ` (album ${tracks[0].album})` : ""}{latest ? `, dernier projet : ${latest.title}${latest.releaseDate ? ` (${latest.releaseDate.slice(0, 4)})` : ""}` : ""}. </> : null}
            {a.theme.text}. Un extrait démarre, tu retrouves le titre, et le featuring s&apos;il y en a un, le plus vite possible. Le classement de ce thème est séparé : ton meilleur score se compare à ceux des autres fans. <a href={`/blindtest/${themeSlug(a.theme)}`} className="text-gold font-semibold">Blind test {a.name} : tout savoir <ArrowRight size={12} className="inline" /></a>
          </p>

                      </section>

                      <h2 id="rel-title" className="fiche-h">Les fans de {a.name} aiment aussi</h2>
          <ul className="artist-related">
            {(relatedLinked.some((r) => r.entry) ? relatedLinked : fallbackRelated.map((e) => ({ id: 0, name: e.name, picture: "", entry: e }))).map((r) =>
              r.entry ? (
                <li key={r.entry.slug}>
                  <a href={`/artistes/${r.entry.slug}`} className="artist-related-item">
                    {r.picture ? <img src={r.picture} alt="" width={72} height={72} /> : <span className="ph"><Music2 size={18} /></span>}
                    <span>{r.name}</span>
                  </a>
                </li>
              ) : (
                <li key={r.id} className="artist-related-item" data-dim="true">
                  {r.picture ? <img src={r.picture} alt="" width={72} height={72} /> : <span className="ph"><Music2 size={18} /></span>}
                  <span>{r.name}</span>
                </li>
              )
            )}
          </ul>
          <a href="/artistes" className="inline-flex items-center gap-1.5 text-sm text-gold hover:text-glow mt-5">Tous les artistes <ArrowRight size={14} /></a>
                    </>
                  ),
                },
              ]}
            />

            {qa.length > 0 && (
              <section id="questions" aria-labelledby="qa-title" className="fiche-qa">
                <h2 id="qa-title" className="fiche-h">Questions fréquentes sur {a.name}</h2>
                {qa.map((x) => (
                  <details key={x.key}>
                    <summary><h3>{x.q}</h3></summary>
                    <p>{x.a}</p>
                  </details>
                ))}
                {wiki && <p className="fiche-qa-src">Sources : <a href={`https://www.wikidata.org/wiki/${wiki.qid}`} target="_blank" rel="noopener noreferrer nofollow">Wikidata</a> pour l&apos;identité, crédits des sorties pour les labels, SNEP pour les certifications, Deezer pour la discographie.</p>}
              </section>
            )}
          </div>

          {/* Fiche d'identité : toujours visible à droite sur ordinateur, sous la bio sur téléphone */}
          {wiki && facts.length > 0 && (
            <aside className="fiche-side" aria-label={`Fiche de ${a.name}`}>
              <section className="side-card" aria-labelledby="side-id">
                <h2 id="side-id"><IdCard size={16} aria-hidden /> Carte d&apos;identité</h2>
                <dl className="side-facts">
                  {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
                {links.length > 0 && (
                  <p className="side-links">
                    {links.map(([l, h]) => (
                      <a key={l} href={h} target="_blank" rel="noopener noreferrer nofollow">
                        {l === "Instagram" ? <img src="/logos/instagram.png" alt="" width={16} height={16} /> : l === "YouTube" ? <img src="/logos/youtube.svg" alt="" width={20} height={14} /> : null}
                        {l}
                      </a>
                    ))}
                  </p>
                )}
              </section>
              {labels && (
                <section className="side-card" aria-labelledby="side-label">
                  <h2 id="side-label"><Building2 size={16} aria-hidden /> Maison de disques</h2>
                  <div className="side-label-now">
                    <p className="side-label-name">{labels.now.label}</p>
                    {labels.now.via && labels.now.via.toLowerCase() !== labels.now.label.toLowerCase() ? <p className="side-label-via">{labels.now.kind === "distribution" || labels.now.kind === "auto" ? "distribué par" : "chez"} <b>{labels.now.via}</b></p> : null}
                    <p className="side-label-tags">
                      {STATUS[labels.now.kind] ? <span data-kind={labels.now.kind}>{STATUS[labels.now.kind]}</span> : null}
                      <span>{labels.now.from === labels.now.to ? labels.now.to : `depuis ${labels.now.from}`}</span>
                    </p>
                  </div>
                  {company && (
                    <dl className="side-company">
                      <dt>Société</dt>
                      <dd>
                        {[company.form, company.year ? `créée en ${company.year}` : null, company.city].filter(Boolean).join(" · ")}
                        <a href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${company.siren}`} target="_blank" rel="noopener noreferrer nofollow">Annuaire des entreprises</a>
                      </dd>
                    </dl>
                  )}
                  {labels.history.length > 1 && (
                    <>
                      <h3>Avant</h3>
                      <ol className="side-timeline">
                        {labels.history.slice(1).map((h) => (
                          <li key={`${h.label}-${h.via}-${h.from}`}>
                            <time>{years(h)}</time>
                            <span><b>{h.label}</b>{h.via && h.via.toLowerCase() !== h.label.toLowerCase() ? <> · {h.via}</> : null}</span>
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                  <a className="side-more" href="/guides/major-label-independant-distribution">Major, indépendant, distribution : comprendre <ArrowRight size={13} aria-hidden /></a>
                </section>
              )}
              <p className="wiki-src">
              Fiche établie à partir de <a href={`https://www.wikidata.org/wiki/${wiki.qid}`} target="_blank" rel="noopener noreferrer nofollow">Wikidata</a> (relevé du {new Date(WIKI_DATE).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}) et des chiffres Deezer.
              {wiki.wikipedia && <> Pour aller plus loin : <a href={`https://fr.wikipedia.org/wiki/${encodeURIComponent(wiki.wikipedia.replace(/ /g, "_"))}`} target="_blank" rel="noopener noreferrer nofollow">{a.name} sur Wikipédia</a>.</>}
              {labels && <> Labels : d&apos;après les crédits des sorties (SNEP, Deezer), pas d&apos;après les contrats, qui ne sont pas publics.</>}
              {company && <> Société : société du même nom que le label dans l&apos;annuaire public des entreprises.</>}
              {certifs && (certifs.scope === "carriere"
                ? <> Certifications : constats du SNEP {certifs.span}, featurings compris ; chaque titre est compté une fois, à son plus haut niveau.</>
                : <> Certifications : constats du SNEP {CERTIFS_PERIOD}, featurings compris ; ce n&apos;est pas le total de sa carrière.</>)}
              {" "}Une erreur ? <a href="/contact">Écris-nous</a>.
              </p>
            </aside>
          )}
        </div>
      </article>
      </div>
    </>
  );
}
