"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/*
 * Rangée d'albums défilante. Deux soucis réglés ici :
 *  - le défilement fluide du site (Lenis) attrapait aussi les gestes horizontaux, d'où une
 *    rangée qui accroche et une page qui remonte : un geste surtout horizontal est traité ici
 *    et ne remonte plus jusqu'à la page ; un geste vertical continue de faire défiler la page ;
 *  - des flèches pour avancer d'un écran, à la souris comme au clavier.
 */
export default function AlbumRail({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical : on laisse la page défiler
      e.preventDefault();
      e.stopPropagation();
      el.scrollLeft += e.deltaX;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [measure]);

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.8), behavior: "smooth" });
  };

  const scrollable = !(edge.start && edge.end);
  return (
    <div className="album-rail">
      <ul ref={ref} className="artist-albums" aria-label={label}>{children}</ul>
      {scrollable && (
        <>
          <button type="button" className="album-rail-btn" data-side="prev" onClick={() => go(-1)} disabled={edge.start} aria-label="Albums précédents"><ChevronLeft size={20} /></button>
          <button type="button" className="album-rail-btn" data-side="next" onClick={() => go(1)} disabled={edge.end} aria-label="Albums suivants"><ChevronRight size={20} /></button>
        </>
      )}
    </div>
  );
}
