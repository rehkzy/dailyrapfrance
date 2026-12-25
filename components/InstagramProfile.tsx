"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Le compte Instagram d'un artiste, affiché par Instagram lui-même (module officiel et gratuit) :
 * sa photo, son nombre d'abonnés et ses dernières publications, visibles directement, sans clic.
 * Le module se charge tout seul quand on approche du bloc en faisant défiler : la page reste
 * rapide pour ceux qui ne descendent pas jusque-là.
 */
declare global { interface Window { instgrm?: { Embeds: { process: () => void } } } }

export default function InstagramProfile({ handle, name }: { handle: string; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const url = `https://www.instagram.com/${handle}/`;

  useEffect(() => {
    const el = box.current;
    if (!el || show) return;
    if (!("IntersectionObserver" in window)) { setShow(true); return; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setShow(true); io.disconnect(); } }, { rootMargin: "500px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [show]);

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
      <div className="ig-frame">
        {show && (
          <blockquote className="instagram-media" data-instgrm-permalink={url} data-instgrm-version="14" style={{ margin: 0, width: "100%", minWidth: 0, maxWidth: 540, background: "#fff", borderRadius: 14 }}>
            <a href={url} target="_blank" rel="noopener noreferrer nofollow">Chargement des publications de {name}…</a>
          </blockquote>
        )}
      </div>
      <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="ig-open">Ouvrir @{handle} sur Instagram</a>
    </div>
  );
}
