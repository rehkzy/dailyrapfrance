"use client";

import { useEffect } from "react";

/* Un lien « #partager » ouvre la rubrique repliée correspondante avant d'y défiler. */
export default function OpenOnHash() {
  useEffect(() => {
    const run = () => {
      const id = location.hash.slice(1);
      const el = id ? document.getElementById(id) : null;
      if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView({ block: "start", behavior: "smooth" }); }
    };
    run();
    window.addEventListener("hashchange", run);
    return () => window.removeEventListener("hashchange", run);
  }, []);
  return null;
}
