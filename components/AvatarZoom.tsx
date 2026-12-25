"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/* Photo de profil : un tap l'ouvre en grand (comme sur Instagram). Sans photo : l'initiale, non cliquable. */
export default function AvatarZoom({ src, name, ring = false }: { src: string | null; name: string; ring?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  const cls = `pf-avatar ${ring ? "pf-avatar-ring" : ""}`;
  if (!src) return <span className={`${cls} pf-avatar-empty`} aria-hidden>{name.slice(0, 1).toUpperCase()}</span>;
  return (
    <>
      <button type="button" className={cls} onClick={() => setOpen(true)} aria-label={`Voir la photo de ${name} en grand`}>
        <span className="pf-avatar-img" style={{ backgroundImage: `url("${src.replace(/["\\\n\r]/g, "")}")` }} />
      </button>
      {open && createPortal(
        <div className="pf-zoom" role="dialog" aria-modal="true" aria-label={`Photo de ${name}`} onClick={() => setOpen(false)}>
          <button type="button" className="pf-zoom-close" aria-label="Fermer" autoFocus><X size={20} /></button>
          <img src={src} alt={`Photo de profil de ${name}`} onClick={(e) => e.stopPropagation()} />
          <p>{name}</p>
        </div>,
        document.body,
      )}
    </>
  );
}
