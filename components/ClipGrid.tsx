"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import type { Clip } from "@/lib/youtubeFeed";

/*
 * Grille de clips : la miniature d'abord (légère), le lecteur officiel de YouTube seulement au
 * clic (en mode « sans cookies » tant qu'on n'a pas lancé la vidéo). Un seul lecteur à la fois.
 */
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return d <= 0 ? "aujourd'hui" : d === 1 ? "hier" : d < 7 ? `il y a ${d} j` : d < 31 ? `il y a ${Math.floor(d / 7)} sem.` : `il y a ${Math.floor(d / 30)} mois`;
};
const views = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".0", "").replace(".", ",")} M de vues` : n >= 1e3 ? `${Math.round(n / 1e3)} k vues` : n > 0 ? `${n} vues` : "");

export default function ClipGrid({ clips, showArtist = true, lead = false }: { clips: Clip[]; showArtist?: boolean; lead?: boolean }) {
  const [playing, setPlaying] = useState<string | null>(null);
  if (!clips.length) return null;
  return (
    <ul className="clips" data-lead={lead || undefined}>
      {clips.map((c, i) => (
        <li key={c.id} className="clip">
          <div className="clip-frame">
            {playing === c.id ? (
              <iframe src={`https://www.youtube-nocookie.com/embed/${c.id}?autoplay=1&rel=0&playsinline=1`} title={c.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
            ) : (
              <button type="button" onClick={() => setPlaying(c.id)} aria-label={`Lire : ${c.title}`}>
                <img ref={(im) => { if (im && im.complete && im.naturalWidth > 0 && im.naturalWidth < 200 && !im.dataset.fb) { im.dataset.fb = "1"; im.src = `https://i.ytimg.com/vi/${c.id}/hqdefault.jpg`; } }} src={`https://i.ytimg.com/vi/${c.id}/${lead && i === 0 ? "maxresdefault" : "hqdefault"}.jpg`} alt="" loading={i < 3 ? "eager" : "lazy"} decoding="async" onLoad={(e) => { const im = e.currentTarget; if (im.naturalWidth < 200 && !im.dataset.fb) { im.dataset.fb = "1"; im.src = `https://i.ytimg.com/vi/${c.id}/hqdefault.jpg`; } }} onError={(e) => { const im = e.currentTarget; if (!im.dataset.fb) { im.dataset.fb = "1"; im.src = `https://i.ytimg.com/vi/${c.id}/hqdefault.jpg`; } }} />
                <span className="clip-play" aria-hidden="true"><Play size={22} fill="currentColor" /></span>
                {c.official && <span className="clip-tag">Clip</span>}
              </button>
            )}
          </div>
          <p className="clip-title">{c.title}</p>
          <p className="clip-meta">
            {showArtist && <a href={`/artistes/${c.slug}`}>{c.artist}</a>}
            <span>{ago(c.date)}</span>
            {views(c.views) && <span>{views(c.views)}</span>}
          </p>
        </li>
      ))}
    </ul>
  );
}
