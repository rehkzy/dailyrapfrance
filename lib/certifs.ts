import DATA from "@/content/certifs.json";
import CAREER from "@/content/certifs-career.json";

/*
 * Certifications SNEP par artiste : des compteurs seulement (or, platine, diamant ; singles et albums à part),
 * calculés par scripts/build-certifs.mjs à partir des exports que Florian télécharge sur le site du SNEP.
 * Deux portées, toujours affichées à côté du chiffre :
 *  - « carrière » quand on a l'export complet de l'artiste : ses titres certifiés, chacun compté une fois à son plus haut niveau ;
 *  - « période » sinon : les certifications constatées sur les années couvertes par les exports.
 */
export type Tiers = { total: number; or: number; platine: number; diamant: number };
export type Certifs = Tiers & { scope: "carriere" | "periode"; span: string; singles: Tiers; albums: Tiers; feat: number };
type Row = { total: number; or: number; platine: number; diamant: number; singles: number; albums: number; feat: number; s: Omit<Tiers, "total">; a: Omit<Tiers, "total"> };
const D = DATA as unknown as { from: string | null; to: string | null; updated?: string; artists: Record<string, Row> };
const C = CAREER as unknown as Record<string, { from: string | null; to: string | null; t: Record<string, string> }>;
const fr = (iso: string, year = true) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) });

/** « 2026 » ou « 2025–2026 » : l'étendue des constats de la période. */
export const CERTIFS_SPAN = D.from && D.to ? (D.from.slice(0, 4) === D.to.slice(0, 4) ? D.to.slice(0, 4) : `${D.from.slice(0, 4)}–${D.to.slice(0, 4)}`) : "";
export const CERTIFS_PERIOD = D.from && D.to ? `du ${fr(D.from, D.from.slice(0, 4) !== D.to.slice(0, 4))} au ${fr(D.to)}` : "";

const tiers = (t: Omit<Tiers, "total">): Tiers => ({ ...t, total: t.or + t.platine + t.diamant });

export function certifsOf(slug: string): Certifs | null {
  const c = C[slug];
  if (c?.from && Object.keys(c.t).length) {
    const v = Object.values(c.t), n = (p: string) => v.filter((x) => x.startsWith(p)).length;
    const singles = tiers({ or: n("s1"), platine: n("s2"), diamant: n("s3") }), albums = tiers({ or: n("a1"), platine: n("a2"), diamant: n("a3") });
    return { scope: "carriere", span: `depuis ${c.from.slice(0, 4)}`, total: v.length, or: singles.or + albums.or, platine: singles.platine + albums.platine, diamant: singles.diamant + albums.diamant, singles, albums, feat: v.filter((x) => x.endsWith("f")).length };
  }
  const r = D.artists[slug];
  return r ? { scope: "periode", span: CERTIFS_SPAN, total: r.total, or: r.or, platine: r.platine, diamant: r.diamant, singles: tiers(r.s), albums: tiers(r.a), feat: r.feat } : null;
}
export const certifsDetail = (c: Tiers) => [c.diamant && `${c.diamant} diamant`, c.platine && `${c.platine} platine`, c.or && `${c.or} or`].filter(Boolean).join(", ");
