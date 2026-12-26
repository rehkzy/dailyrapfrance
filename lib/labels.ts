import DATA from "@/content/artist-labels.json";

/*
 * Labels et maisons de disques d'un artiste dans le temps, d'après les crédits de ses sorties
 * (scripts/build-labels.mjs : exports SNEP + dernières sorties Deezer). Ce sont des crédits, pas des contrats.
 */
export type LabelRow = { label: string; via: string | null; kind: "major" | "label-major" | "distribution" | "auto" | "inconnu"; from: number; to: number };
const D = (DATA as unknown as { artists: Record<string, { now: LabelRow; history: LabelRow[] }> }).artists;
export const labelsOf = (slug: string) => D[slug] ?? null;

/** Le repère affiché : où se situe l'artiste entre major, distribution et autoproduction. */
export const STATUS: Record<LabelRow["kind"], string | null> = {
  major: "En major",
  "label-major": "Label associé à une major",
  distribution: "Indépendant, en distribution",
  auto: "Autoproduit",
  inconnu: null,
};
export const labelLine = (r: LabelRow) => (r.via && r.via.toLowerCase() !== r.label.toLowerCase() ? `${r.label} · ${r.via}` : r.label);
export const years = (r: LabelRow) => (r.from === r.to ? String(r.from) : `${r.from}–${r.to}`);
