"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";

/*
 * Le compte Instagram d'un artiste, affiché par Instagram lui-même (module officiel et gratuit) :
 * sa photo, son nombre d'abonnés et ses dernières publications. Rien n'est copié chez nous.
 * Le module n'est chargé que lorsqu'on arrive dessus, et seulement après un clic si le visiteur
 * préfère (il dépose les cookies d'Instagram) : la page reste rapide.
 */
declare global { interface Window { instgrm?: { Embeds: { process: () => void } } } }

export default function InstagramProfile({ handle, name }: { handle: string; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  // Une fois l'affichage accepté, on s'en souvient : les blocs suivants se chargent tout seuls.
  useEffect(() => { try { if (localStorage.getItem("drf:ig-ok") === "1") setShow(true); } catch {} }, []);
  const accept = () => { try { localStorage.setItem("drf:ig-ok", "1"); } catch {} setShow(true); };
  const url = `https://www.instagram.com/${handle}/`;

  useEffect(() => {
    if (!show) return;
    const run = () => window.instgrm?.Embeds.process();
    if (window.instgrm) { run(); return; }
    const id = "ig-embed-js";
    let s = document.getElementById(id) as HTMLScriptElement | null;
    if (!s) { s = document.createElement("script"); s.id = id; s.async = true; s.src = "https://www.instagram.com/embed.js"; document.body.appendChild(s); }
    s.addEventListener("load", run);
    return () => s?.removeEventListener("load", run);
  }, [show]);

  return (
    <div className="ig" ref={box}>
      {show ? (
        <blockquote className="instagram-media" data-instgrm-permalink={url} data-instgrm-version="14" style={{ margin: 0, width: "100%", minWidth: 0, maxWidth: 540, background: "#fff", borderRadius: 14 }}>
          <a href={url} target="_blank" rel="noopener noreferrer nofollow">Voir @{handle} sur Instagram</a>
        </blockquote>
      ) : (
        <button type="button" className="ig-load" onClick={accept}>
          <Icon icon="simple-icons:instagram" width={22} height={22} aria-hidden />
          <span><b>Afficher les dernières publications de {name}</b><small>@{handle} · chargé depuis Instagram</small></span>
        </button>
      )}
      <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="ig-open">Ouvrir @{handle} sur Instagram</a>
    </div>
  );
}
