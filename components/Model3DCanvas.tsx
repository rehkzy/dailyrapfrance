"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { BRAND_MARK_PATH } from "@/components/BrandMark";

/*
 * Un objet 3D dans un cadre transparent. Chargé à part (voir Model3D) pour ne pas alourdir
 * les pages qui n'en ont pas. Modèles : Poly Haven (libres de droits), ou disque fabriqué ici.
 * Sobre pour la batterie : une seule lumière d'ambiance, rendu en pause hors écran et onglet caché.
 */
export type Model3DKind = "boombox" | "television" | "vinyl" | "gold-disc";
export type Motion = "spin" | "sway" | "still";
type Props = { kind: Model3DKind; motion: Motion; active: boolean; interactive: boolean; yaw?: number; onReady?: () => void; onFail?: () => void };

const TV_YAW = 0.5; // réglé pour que l'écran soit face à nous
const cache = new Map<string, Promise<GLTF>>();
function loadModel(url: string): Promise<GLTF> {
  let p = cache.get(url);
  if (!p) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    p = loader.loadAsync(url);
    cache.set(url, p);
    p.catch(() => cache.delete(url));
  }
  return p;
}

/* Le disque : sillons dessinés sur une texture, macaron rouge DailyRap au centre. Or pour les résultats. */
function makeDisc(gold: boolean): THREE.Object3D {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = gold ? "#c9972b" : "#0b0b0d";
  g.fillRect(0, 0, 1024, 1024);
  for (let r = 190; r < 500; r += 3) {
    g.beginPath(); g.arc(512, 512, r, 0, Math.PI * 2);
    const band = r % 60 < 6;
    g.strokeStyle = gold ? (band ? "rgba(90,60,5,.55)" : `rgba(255,236,170,${0.10 + (r % 9) * 0.02})`) : (band ? "rgba(0,0,0,.9)" : `rgba(255,255,255,${0.035 + (r % 9) * 0.008})`);
    g.lineWidth = band ? 3 : 1; g.stroke();
  }
  g.beginPath(); g.arc(512, 512, 176, 0, Math.PI * 2); g.fillStyle = gold ? "#f7efe6" : "#f0001c"; g.fill();
  g.save(); g.translate(512 - 86, 512 - 68); g.scale(0.183, 0.183); g.fillStyle = gold ? "#f0001c" : "#fff"; g.fill(new Path2D(BRAND_MARK_PATH)); g.restore();
  g.beginPath(); g.arc(512, 512, 12, 0, Math.PI * 2); g.fillStyle = "#0a0707"; g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map: tex, metalness: gold ? 1 : 0.55, roughness: gold ? 0.28 : 0.42 });
  const side = new THREE.MeshStandardMaterial({ color: gold ? 0xb8862a : 0x050505, metalness: gold ? 1 : 0.4, roughness: 0.4 });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.035, 96), [side, face, face]);
  mesh.rotation.x = Math.PI / 2; // face vers la caméra
  const grp = new THREE.Group(); grp.add(mesh);
  return grp;
}

export default function Model3DCanvas({ kind, motion, active, interactive, yaw, onReady, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ active, motion });
  live.current = { active, motion };

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); }
    catch { onFail?.(); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block;touch-action:pan-y";

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 4); scene.add(key);
    const rim = new THREE.PointLight(0xf0001c, 14, 12); rim.position.set(-2.4, 0.6, -1.6); scene.add(rim); // liseré rouge de la marque
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.25, 4.6); camera.lookAt(0, 0, 0);

    const pivot = new THREE.Group(); scene.add(pivot);
    const isDisc = kind === "vinyl" || kind === "gold-disc";
    const baseTilt = isDisc ? -0.5 : 0.12;
    const baseYaw = yaw ?? (isDisc ? -0.35 : kind === "television" ? TV_YAW : -0.5);
    let disposed = false, ready = false;

    const place = (obj: THREE.Object3D) => {
      if (disposed) return;
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const k = (isDisc ? 2.5 : kind === "television" ? 1.9 : 2.3) / Math.max(size.x, size.y, size.z);
      obj.position.sub(center); const wrap = new THREE.Group(); wrap.add(obj); wrap.scale.setScalar(k);
      pivot.add(wrap); ready = true; onReady?.();
    };
    if (isDisc) place(makeDisc(kind === "gold-disc"));
    else loadModel(`/models/${kind}.glb`).then((g) => place(g.scene.clone(true))).catch(() => onFail?.());

    const resize = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);

    // Faire tourner l'objet au doigt ou à la souris (là où c'est permis)
    let drag = 0, dragging = false, lastX = 0, vel = 0;
    const down = (e: PointerEvent) => { if (!interactive) return; dragging = true; lastX = e.clientX; vel = 0; };
    const move = (e: PointerEvent) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; vel = dx * 0.012; drag += vel; };
    const up = () => { dragging = false; };
    renderer.domElement.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true;
    const io = new IntersectionObserver((e) => { visible = e[0]?.isIntersecting ?? true; });
    io.observe(el);
    let raf = 0, t = 0, spin = 0, energy = 0, last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden || !ready) { last = now; return; }
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const { active: on, motion: m } = live.current;
      energy += ((on && !calm ? 1 : 0) - energy) * Math.min(1, dt * 4); // démarre et s'arrête en douceur
      t += dt * energy;
      if (!dragging) { drag += vel; vel *= 0.93; }
      if (m === "spin") {
        spin += dt * energy * (isDisc ? 2.6 : 0.7);
        if (isDisc) { pivot.rotation.set(baseTilt, baseYaw + drag, 0); pivot.children[0]?.rotation.set(0, 0, -spin); }
        else pivot.rotation.set(baseTilt, baseYaw + spin + drag, 0);
      } else {
        // « sway » : l'objet se balance et rebondit comme sur le tempo
        const beat = Math.abs(Math.sin(t * 5.2));
        pivot.rotation.set(baseTilt + Math.sin(t * 2.6) * 0.04 * energy, baseYaw + Math.sin(t * 1.3) * 0.5 * energy + drag, Math.sin(t * 2.6) * 0.05 * energy);
        pivot.position.y = (m === "sway" ? beat * 0.07 : 0) * energy;
        pivot.scale.setScalar(1 + (m === "sway" ? beat * 0.035 : 0) * energy);
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      scene.traverse((o) => { const m = o as THREE.Mesh; if (isDisc && m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }); } });
      pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, interactive]);

  return <div ref={host} className="m3d-canvas" />;
}
