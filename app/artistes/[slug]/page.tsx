import HelpTip from "@/components/HelpTip";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Play, ArrowRight, Disc3, Users, Music2, ChevronLeft } from "lucide-react";
import { SITE } from "@/lib/seo";
import { ARTISTS, findArtist, findArtistByName, formatDuration, formatFans } from "@/lib/artists";
import { resolveArtist, artistTopTracksFull, artistAlbums, artistRelated } from "@/lib/deezerArtist";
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
import ClipGrid from "@/components/ClipGrid";
import { artistClips } from "@/lib/youtubeFeed";

/*
 * /artistes/[slug] — « Top sons de <artiste> » : le classement des titres les plus écoutés
 * (Deezer, renouvelé chaque jour), la discographie et les artistes proches, avec un seul
 * appel à l'action : jouer au blind test de cet artiste. Contenu unique par page, pensé pour
 * les requêtes « meilleurs sons de X », « top X », « X discographie ».
 */
export const revalidate = 21600; // 6 h : l'actu de l'artiste reste fraîche
export const dynamicParams = false;

export function generateStaticParams() {
  return ARTISTS.map((a) => ({ slug: a.slug }));
}

const YEAR = new Date().getFullYear();

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = findArtist(slug);
  if (!a) return {};
  const url = `${SITE}/artistes/${a.slug}`;
  const w = getWiki(a.slug);
  const title = `${a.name} : biographie, actu, meilleurs sons et discographie (${YEAR})`;
  const description = `${a.name}${w?.desc ? `, ${w.desc.replace(/\s*\([^)]*\)/g, "")}` : ""} : sa fiche (âge, origine, vrai nom), son actu récente, ses 10 titres les plus écoutés et tous ses albums. Et le blind test ${a.name}, gratuit.`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "article", images: [{ url: `${url}/opengraph-image`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [`${url}/opengraph-image`] },
  };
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
  const clips = await artistClips(a.slug, 6);
  const nameKey = a.name.toLowerCase();
  const briefs = getBriefs(40).filter((b) => `${b.title} ${b.text}`.toLowerCase().includes(nameKey)).slice(0, 3);
  // Chronologie : les rééditions (« Deluxe », « Réédition »…) ne comptent pas comme un album de plus.
  const baseTitle = (t: string) => t.replace(/\s*[([].*$/, "").replace(/\s+-\s+(deluxe|r[ée][ée]dition|edition|version).*$/i, "").trim().toLowerCase();
  const seenAlbums = new Set<string>();
  const chrono = [...fullAlbums].filter((al) => al.releaseDate).sort((x, y) => x.releaseDate.localeCompare(y.releaseDate))
    .filter((al) => { const k = baseTitle(al.title); if (seenAlbums.has(k)) return false; seenAlbums.add(k); return true; });
  const bio = wiki ? bioSentences(a.name, wiki, {
    fans: artist?.nb_fan, topTrack: tracks[0]?.title ?? null, albums: chrono.length,
    firstAlbum: chrono[0] ? { title: chrono[0].title, year: chrono[0].releaseDate.slice(0, 4) } : null,
    lastAlbum: chrono.length ? { title: chrono[chrono.length - 1].title, year: chrono[chrono.length - 1].releaseDate.slice(0, 4) } : null,
  }) : [];
  const genres = wiki ? cleanGenres(wiki) : [];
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
    ["Labels", wiki.labels.slice(0, 4).join(", ")],
    ["Albums", chrono.length ? String(chrono.length) : null],
    ["Fans Deezer", artist?.nb_fan ? formatFans(artist.nb_fan) : null],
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
        headline: `${a.name} : biographie, actu, meilleurs sons et discographie (${YEAR})`,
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
          <p className="text-sm text-ink-muted mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {artist?.nb_fan ? <span className="inline-flex items-center gap-1.5"><Users size={13} /> {formatFans(artist.nb_fan)} fans</span> : null}
            {fullAlbums.length ? <span className="inline-flex items-center gap-1.5"><Disc3 size={13} /> {fullAlbums.length} album{fullAlbums.length > 1 ? "s" : ""}{firstYear ? ` depuis ${firstYear}` : ""}</span> : null}
            {tracks[0] ? <span className="inline-flex items-center gap-1.5"><Music2 size={13} /> N°1 : {tracks[0].title}</span> : null}
          </p>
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
            <a href={`/jouer?mode=solo&theme=classics-${a.slug}`}>Classiques</a>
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
              tabs={[
                {
                  id: "titres", label: "Titres",
                  content: (
                    <>
          <div className="flex items-end justify-between gap-3 mb-1">
            <h2 id="top-title" className="font-display text-xl font-bold">Titres les plus écoutés de {a.name}</h2>
            <HelpTip title="D'où vient ce classement ?" label="D'où vient ce classement ?"><p className="text-sm">Classement par popularité Deezer, actualisé chaque jour. Les extraits de 30 secondes sont fournis par Deezer.</p></HelpTip>
          </div>
          <div className="mb-4" />
          {tracks.length === 0 ? (
            <p className="text-sm text-ink-faint">Le classement n'est pas disponible pour le moment.</p>
          ) : (
            <TrackPreviewList tracks={tracks.map((t) => ({ id: t.id, title: t.title, album: t.album, cover: t.cover, preview: t.preview, duration: formatDuration(t.duration), explicit: t.explicit, link: t.link }))} />
          )}

                      <div className="mt-6"><ArtistTop themeId={a.theme.id} artistName={a.name} /></div>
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
                    </>
                  ),
                },
                ...(news.length > 0 || briefs.length > 0 ? [{
                  id: "actu", label: "Actu", count: news.length + briefs.length,
                  content: (
                    <>
                      <h2 className="font-display text-xl font-bold mb-2">Actu récente de {a.name}</h2>
            <ul className="wiki-news">
              {briefs.map((b) => (
                <li key={b.id}>
                  <a href={b.url} target="_blank" rel="noopener noreferrer nofollow"><b>{b.title}</b></a>
                  <p>{b.text}</p>
                  <small>Source : {b.source} · {ago(b.date)}</small>
                </li>
              ))}
              {news.map((n) => (
                <li key={n.link}>
                  <a href={n.link} target="_blank" rel="noopener noreferrer nofollow"><b>{n.title}</b></a>
                  <small>{n.source} · {ago(n.date)}</small>
                </li>
              ))}
            </ul>
            <a href="/actu?onglet=actu" className="inline-flex items-center gap-1.5 text-sm text-gold hover:text-glow mt-3">Toute l&apos;actu rap <ArrowRight size={14} /></a>
                    </>
                  ),
                }] : []),
                ...(fullAlbums.length > 0 ? [{
                  id: "albums", label: "Albums", count: chrono.length || fullAlbums.length,
                  content: (
                    <>
                      <h2 id="disco-title" className="font-display text-xl font-bold mb-4">Albums de {a.name}</h2>
            <ul className="artist-albums">
              {fullAlbums.slice(0, 14).map((al) => (
                <li key={al.id}>
                  {al.cover && <img src={al.cover} alt={`${al.title} — ${a.name}`} width={250} height={250} loading="lazy" />}
                  <p className="text-xs font-semibold mt-2 truncate">{al.title}</p>
                  {al.releaseDate && <p className="text-[11px] text-ink-faint">{al.releaseDate.slice(0, 4)}</p>}
                </li>
              ))}
            </ul>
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
                  ),
                }] : []),
                ...(clips.length > 0 ? [{
                  id: "clips", label: "Clips", count: clips.length,
                  content: (
                    <>
                      <h2 className="font-display text-xl font-bold mb-4">Derniers clips de {a.name}</h2>
                      <ClipGrid clips={clips} showArtist={false} />
                      {wiki?.youtube && <a href={`https://www.youtube.com/channel/${wiki.youtube}`} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-sm text-gold hover:text-glow mt-5">La chaîne YouTube de {a.name} <ArrowRight size={14} /></a>}
                    </>
                  ),
                }] : []),
                ...(wiki?.spotify ? [{
                  id: "ecouter", label: "Écouter",
                  content: (
                    <>
                      <h2 className="font-display text-xl font-bold mb-4">Écouter {a.name}</h2>
                      <iframe className="sp-frame" src={`https://open.spotify.com/embed/artist/${wiki.spotify}?utm_source=generator&theme=0`} height={420} loading="lazy" title={`${a.name} sur Spotify`} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
                    </>
                  ),
                }] : []),
                ...(wiki?.instagram ? [{
                  id: "instagram", label: "Instagram",
                  content: (
                    <>
                      <h2 className="font-display text-xl font-bold mb-4">{a.name} sur Instagram</h2>
                      <InstagramProfile handle={wiki.instagram} name={a.name} />
                    </>
                  ),
                }] : []),
                {
                  id: "proches", label: "Artistes proches",
                  content: (
                    <>
                      <h2 id="rel-title" className="font-display text-xl font-bold mb-4">Les fans de {a.name} aiment aussi</h2>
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
          </div>

          {/* Fiche d'identité : toujours visible à droite sur ordinateur, sous la bio sur téléphone */}
          {wiki && facts.length > 0 && (
            <aside className="fiche-side" aria-label={`Fiche de ${a.name}`}>
              <div className="wiki-box">
                <p className="wiki-box-name">À propos</p>
                <dl>
                  {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
                {links.length > 0 && (
                  <p className="wiki-links">
                    {links.map(([l, h]) => <a key={l} href={h} target="_blank" rel="noopener noreferrer nofollow">{l}</a>)}
                  </p>
                )}
              </div>
              <p className="wiki-src">
              Fiche établie à partir de <a href={`https://www.wikidata.org/wiki/${wiki.qid}`} target="_blank" rel="noopener noreferrer nofollow">Wikidata</a> (relevé du {new Date(WIKI_DATE).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}) et des chiffres Deezer.
              {wiki.wikipedia && <> Pour aller plus loin : <a href={`https://fr.wikipedia.org/wiki/${encodeURIComponent(wiki.wikipedia.replace(/ /g, "_"))}`} target="_blank" rel="noopener noreferrer nofollow">{a.name} sur Wikipédia</a>.</>}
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
