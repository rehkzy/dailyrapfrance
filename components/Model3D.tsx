"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import type { Model3DKind, Motion } from "@/components/Model3DCanvas";

const Canvas3D = dynamic(() => import("@/components/Model3DCanvas"), { ssr: false });

/*
 * Objet 3D décoratif. Le moteur 3D n'est téléchargé que si la page en affiche un, jamais en
 * mode « économie de données », et le visuel de secours (`fallback`) reste affiché tant que
 * l'objet n'est pas prêt ou si l'appareil ne sait pas faire de 3D.
 */
export default function Model3D({ kind, motion = "spin", active = true, interactive = false, className = "", fallback = null, label, yaw }: {
  kind: Model3DKind; motion?: Motion; active?: boolean; interactive?: boolean; className?: string; fallback?: ReactNode; label?: string; yaw?: number;
}) {
  const [ok, setOk] = useState(false);     // on tente la 3D
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return;
    try { const c = document.createElement("canvas"); if (!(c.getContext("webgl2") || c.getContext("webgl"))) return; } catch { return; }
    setOk(true);
  }, []);
  return (
    <div className={`m3d ${className}`} data-ready={ready || undefined} data-grab={interactive || undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {!ready && fallback && <div className="m3d-fallback">{fallback}</div>}
      {ok && <Canvas3D kind={kind} motion={motion} active={active} interactive={interactive} yaw={yaw} onReady={() => setReady(true)} onFail={() => setOk(false)} />}
    </div>
  );
}
