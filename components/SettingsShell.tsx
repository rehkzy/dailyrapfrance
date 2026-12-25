"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/*
 * Réglages rangés comme sur Instagram : un menu à gauche, une seule rubrique affichée à droite.
 * Sur téléphone : d'abord le menu, puis la rubrique choisie avec un retour. L'adresse garde la
 * rubrique (#profil, #compte…) pour qu'un lien ou un rechargement y revienne.
 */
export type SettingsSection = { id: string; label: string; hint: string; icon: ReactNode; group: string; content: ReactNode };

export default function SettingsShell({ sections }: { sections: SettingsSection[] }) {
  const [active, setActive] = useState<string | null>(null); // null = menu (téléphone) / 1re rubrique (ordinateur)
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1);
      const id = h === "profil-social" ? "profil" : h;
      setActive(sections.some((s) => s.id === id) ? id : null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (id: string | null) => { history.replaceState(null, "", id ? `#${id}` : location.pathname); setActive(id); window.scrollTo({ top: 0 }); };
  const shown = active ?? sections[0].id;
  const groups = [...new Set(sections.map((s) => s.group))];

  return (
    <div className="set" data-open={active ? "true" : undefined}>
      <nav className="set-nav" aria-label="Rubriques des réglages">
        {groups.map((g) => (
          <div key={g}>
            <p className="set-group">{g}</p>
            {sections.filter((s) => s.group === g).map((s) => (
              <button key={s.id} type="button" className="set-item" aria-current={shown === s.id ? "page" : undefined} onClick={() => go(s.id)}>
                <span className="set-ico" aria-hidden>{s.icon}</span>
                <span className="min-w-0 flex-1"><b>{s.label}</b><small>{s.hint}</small></span>
                <ChevronRight size={16} className="set-chev" aria-hidden />
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="set-main">
        {sections.map((s) => (
          <section key={s.id} hidden={shown !== s.id} aria-labelledby={`set-${s.id}`}>
            <button type="button" className="set-back back-link" onClick={() => go(null)}><ChevronLeft size={16} /> Retour</button>
            <h2 id={`set-${s.id}`} className="set-title">{s.label}</h2>
            <div className="space-y-4">{s.content}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
