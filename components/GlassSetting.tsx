"use client";

import { useEffect, useState } from "react";

/*
 * Réglage Liquid Glass — l'équivalent du curseur iOS 27 (Réglages › Apparence › Liquid Glass) :
 * teinté (plus opaque, plus lisible), standard, transparent (plus de fond qui traverse).
 * Stocké sur l'appareil (localStorage), appliqué sur <html data-glass> avant le premier rendu
 * par un script inline du layout. « Réduire la transparence » du système gagne toujours.
 */
const OPTIONS = [
  { id: "tinted", label: "Teinté", sub: "Plus opaque, plus lisible" },
  { id: "default", label: "Standard", sub: "Le réglage par défaut" },
  { id: "clear", label: "Transparent", sub: "Le fond traverse davantage" },
] as const;
type Glass = (typeof OPTIONS)[number]["id"];

export default function GlassSetting() {
  const [value, setValue] = useState<Glass>("default");
  useEffect(() => {
    try {
      const g = localStorage.getItem("drf-glass");
      if (g === "tinted" || g === "clear") setValue(g);
    } catch {}
  }, []);
  function apply(g: Glass) {
    setValue(g);
    try {
      if (g === "default") localStorage.removeItem("drf-glass");
      else localStorage.setItem("drf-glass", g);
    } catch {}
    if (g === "default") document.documentElement.removeAttribute("data-glass");
    else document.documentElement.setAttribute("data-glass", g);
  }
  return (
    <div className="ticket p-4">
      <p className="text-sm font-semibold mb-1">Liquid Glass</p>
      <p className="text-xs text-ink-faint mb-3">Transparence des barres, boutons et menus. Comme sur iOS 27, c&apos;est toi qui règles.</p>
      <div className="segmented" role="radiogroup" aria-label="Transparence">
        {OPTIONS.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={value === o.id} aria-pressed={value === o.id} onClick={() => apply(o.id)} title={o.sub}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-ink-faint mt-2">{OPTIONS.find((o) => o.id === value)?.sub}</p>
    </div>
  );
}
