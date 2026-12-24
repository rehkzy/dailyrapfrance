"use client";

import { useEffect, useState } from "react";
import { Clapperboard, Play } from "lucide-react";

/*
 * Mise en avant de « Devine le clip » sur l'accueil : le jeu vidéo du site, jusque-là rangé
 * dans une petite tuile. Trois vignettes de vrais clips du catalogue, floutées pour ne pas
 * donner la réponse. Si le catalogue est vide, le bloc ne s'affiche pas.
 */
export default function ClipPromo() {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/clips/feed?count=3")
      .then((r) => r.json())
      .then((d: { clips?: { videoId: string }[] }) => { if (alive) setIds((d.clips ?? []).map((c) => c.videoId).filter(Boolean).slice(0, 3)); })
      .catch(() => { if (alive) setIds([]); });
    return () => { alive = false; };
  }, []);
  if (ids && ids.length === 0) return null;
  const tiles = ids ?? ["", "", ""];
  while (tiles.length < 3) tiles.push(tiles[0]);

  return (
    <a href="/jouer?mode=clips" className="clip-promo" aria-labelledby="clip-promo-title">
      <span className="clip-promo-text">
        <span className="clip-promo-kicker"><Clapperboard size={14} /> Le jeu vidéo du site</span>
        <span id="clip-promo-title" className="block font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-[0.95] mt-2">Devine le clip</span>
        <span className="block text-sm sm:text-[15px] text-ink-muted leading-relaxed mt-3 max-w-md">
          Le clip officiel en plein écran, lancé après l&apos;intro. Trois propositions, quelques secondes pour dire qui est à l&apos;écran, puis tu swipes au suivant.
        </span>
        <span className="sticker h-12 px-6 mt-5 inline-flex"><Play size={16} fill="currentColor" /> Regarder et deviner</span>
      </span>
      <span className="clip-promo-stack" aria-hidden="true">
        {tiles.map((id, i) => (
          <span key={i} className="clip-promo-tile" data-i={i}>
            {id && <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />}
            {i === 1 && (
              <>
                <span className="clip-promo-play"><Play size={22} fill="currentColor" /></span>
                <span className="clip-promo-q">Qui est à l&apos;écran ?</span>
              </>
            )}
          </span>
        ))}
      </span>
    </a>
  );
}
