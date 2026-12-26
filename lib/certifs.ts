import DATA from "@/content/certifs.json";

/*
 * Certifications SNEP par artiste : des compteurs seulement (or, platine, diamant), calculés par
 * scripts/build-certifs.mjs à partir des exports que Florian télécharge sur le site du SNEP.
 * La période couverte dépend des exports fournis : on l'affiche toujours à côté du chiffre.
 */
export type Certifs = { total: number; or: number; platine: number; diamant: number; singles: number; albums: number; feat: number };
const D = DATA as { from: string | null; to: string | null; updated?: string; artists: Record<string, Certifs> };
const fr = (iso: string, year = true) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) });

export const certifsOf = (slug: string): Certifs | null => D.artists[slug] ?? null;
export const CERTIFS_PERIOD = D.from && D.to ? `du ${fr(D.from, D.from.slice(0, 4) !== D.to.slice(0, 4))} au ${fr(D.to)}` : "";
export const certifsDetail = (c: Certifs) => [c.diamant && `${c.diamant} diamant`, c.platine && `${c.platine} platine`, c.or && `${c.or} or`].filter(Boolean).join(", ");
/** « 2026 » ou « 2025–2026 » : l'étendue des constats, à afficher à côté du compteur. */
export const CERTIFS_SPAN = D.from && D.to ? (D.from.slice(0, 4) === D.to.slice(0, 4) ? D.to.slice(0, 4) : `${D.from.slice(0, 4)}–${D.to.slice(0, 4)}`) : "";
