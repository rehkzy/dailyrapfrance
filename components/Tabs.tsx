"use client";

import { useEffect, useState, type ReactNode } from "react";

/*
 * Onglets : tout le contenu est dans la page (lisible par Google), mais on n'en montre qu'un
 * à la fois. L'adresse retient l'onglet (#actu, #albums…) : un lien peut ouvrir le bon.
 */
export type TabDef = { id: string; label: string; count?: number; content: ReactNode };

export default function Tabs({ tabs, label, aliases = {} }: { tabs: TabDef[]; label: string; aliases?: Record<string, string> }) {
  const [cur, setCur] = useState(tabs[0]?.id);
  useEffect(() => {
    const read = () => { const raw = location.hash.slice(1); const h = aliases[raw] ?? raw; if (tabs.some((t) => t.id === h)) { setCur(h); document.getElementById("onglets")?.scrollIntoView({ block: "start" }); } };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (id: string) => { setCur(id); history.replaceState(null, "", `#${id}`); };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = tabs[(i + d + tabs.length) % tabs.length];
    pick(n.id);
    document.getElementById(`tab-${n.id}`)?.focus();
  };
  return (
    <div id="onglets" className="tabs scroll-mt-24">
      <div className="tabs-bar" role="tablist" aria-label={label}>
        {tabs.map((t, i) => (
          <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" aria-selected={cur === t.id} aria-controls={`panel-${t.id}`} tabIndex={cur === t.id ? 0 : -1} onClick={() => pick(t.id)} onKeyDown={(e) => onKey(e, i)}>
            {t.label}{t.count ? <i>{t.count}</i> : null}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={cur !== t.id} className="tabs-panel">{t.content}</div>
      ))}
    </div>
  );
}
