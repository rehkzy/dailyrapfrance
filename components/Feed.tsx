"use client";

import { useState } from "react";
import { Play, ExternalLink, ArrowRight } from "lucide-react";
import type { FeedItem } from "@/lib/feed";

/*
 * Le fil : un seul flux pour tout (brèves, presse, clips). Une ligne = une vignette, le type,
 * le titre, puis l'artiste concerné (lien vers sa fiche). Un clip se lit sur place au clic.
 * Un article de presse ne fait plus sortir du site au premier clic : la ligne s'ouvre sur place et
 * propose d'abord la suite chez nous (fiche, blind test) ; le lien vers la source reste là, cité, en second.
 */
function ago(iso: string | null) {
  if (!iso) return "";
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hier" : d < 14 ? `il y a ${d} j` : `il y a ${Math.round(d / 7)} sem.`;
}
const views = (n?: number) => (!n ? "" : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".0", "").replace(".", ",")} M de vues` : n >= 1e3 ? `${Math.round(n / 1e3)} k vues` : `${n} vues`);
const KIND = { clip: "Clip", breve: "Brève", presse: "Presse" } as const;

export default function Feed({ items, showArtist = true, cols = false, empty }: { items: FeedItem[]; showArtist?: boolean; cols?: boolean; empty?: string }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [more, setMore] = useState<string | null>(null);
  if (!items.length) return empty ? <p className="text-sm text-ink-muted">{empty}</p> : null;
  return (
    <ul className="fil" data-cols={cols || undefined}>
      {items.map((it, i) => {
        const open = it.kind === "clip" && playing === it.key;
        const thumb = it.kind === "clip" ? `https://i.ytimg.com/vi/${it.videoId}/hqdefault.jpg` : it.image;
        return (
          <li key={it.key} className="fil-item" data-kind={it.kind} data-open={open || undefined}>
            {open ? (
              <div className="fil-player"><iframe src={`https://www.youtube-nocookie.com/embed/${it.videoId}?autoplay=1&rel=0&playsinline=1`} title={it.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div>
            ) : thumb ? (
              it.kind === "clip" ? (
                <button type="button" className="fil-fig" onClick={() => setPlaying(it.key)} aria-label={`Lire le clip : ${it.title}`}>
                  <img src={thumb} alt="" loading={i < 4 ? "eager" : "lazy"} decoding="async" />
                  <span className="fil-play" aria-hidden="true"><Play size={16} fill="currentColor" /></span>
                </button>
              ) : (
                <button type="button" className="fil-fig" onClick={() => setMore(more === it.key ? null : it.key)} tabIndex={-1} aria-hidden="true">
                  <img src={thumb} alt="" loading={i < 4 ? "eager" : "lazy"} decoding="async" />
                </button>
              )
            ) : null}
            <div className="fil-body">
              <p className="fil-kind"><b>{KIND[it.kind]}</b>{it.kind !== "clip" && it.source ? <span>{it.source}</span> : null}<span>{ago(it.date)}</span>{views(it.views) && <span>{views(it.views)}</span>}</p>
              {it.kind === "clip" ? (
                <button type="button" className="fil-title" onClick={() => setPlaying(open ? null : it.key)}>{it.title}</button>
              ) : (
                <button type="button" className="fil-title" aria-expanded={more === it.key} onClick={() => setMore(more === it.key ? null : it.key)}>{it.title}</button>
              )}
              {it.text && <p className="fil-text">{it.text}</p>}
              {it.kind !== "clip" && more === it.key ? (
                <div className="fil-more">
                  {it.artist && <a href={`/artistes/${it.artist.slug}`} data-main="">Tout sur {it.artist.name} <ArrowRight size={13} aria-hidden /></a>}
                  {it.artist && <a href={`/jouer?mode=solo&theme=artist-${it.artist.slug}&autostart=1`}><Play size={12} fill="currentColor" aria-hidden /> Blind test {it.artist.name}</a>}
                  {it.href && <a href={it.href} target="_blank" rel="noopener noreferrer nofollow" data-src="">Lire l&apos;article{it.source ? ` sur ${it.source}` : ""} <ExternalLink size={12} aria-hidden /></a>}
                </div>
              ) : showArtist && it.artist ? <a className="fil-artist" href={`/artistes/${it.artist.slug}`}>Tout sur {it.artist.name} <ArrowRight size={12} aria-hidden /></a> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
