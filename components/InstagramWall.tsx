"use client";

import { useState } from "react";
import InstagramProfile from "@/components/InstagramProfile";

/* Dans le fil d'actu : l'Instagram des artistes dont on parle aujourd'hui, un à la fois. */
export default function InstagramWall({ artists }: { artists: { slug: string; name: string; handle: string }[] }) {
  const [cur, setCur] = useState(artists[0]?.slug);
  const a = artists.find((x) => x.slug === cur);
  if (!a) return null;
  return (
    <div>
      <div className="ig-tabs" role="tablist" aria-label="Artistes">
        {artists.map((x) => (
          <button key={x.slug} type="button" role="tab" aria-selected={x.slug === cur} onClick={() => setCur(x.slug)}>{x.name}</button>
        ))}
      </div>
      <InstagramProfile key={a.slug} handle={a.handle} name={a.name} />
      <a href={`/artistes/${a.slug}`} className="inline-flex text-sm text-gold hover:text-glow mt-3">La fiche de {a.name}</a>
    </div>
  );
}
