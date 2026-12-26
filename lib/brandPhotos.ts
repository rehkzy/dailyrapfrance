/*
 * Photos d'artistes fournies par DailyRapFrance (public/themes/artists). Elles passent avant
 * les photos Deezer partout où un artiste est illustré : covers de thème, fiche artiste, actu.
 * Ajouter un artiste : déposer `<slug>.jpg` (puis `<slug>-2.jpg`…) et l'inscrire ici.
 */
const COUNT: Record<string, number> = { freeze: 2, lagui: 1, maes: 3, ninho: 2, werenoi: 4, jul: 1, bouss: 1, booba: 1, rvfleuze: 1, zamdane: 1, aya: 1 };

const path = (slug: string, n: number) => `/themes/artists/${slug}${n <= 1 ? "" : `-${n}`}.jpg`;

/** La photo principale d'un artiste (slug de sa fiche : « ninho », « freeze »…), ou null. */
export function brandPhoto(slug: string, variant = 1): string | null {
  const n = COUNT[slug];
  if (!n) return null;
  return path(slug, ((variant - 1) % n) + 1);
}

/** Photos par identifiant de thème : « artist-ninho » → photo 1, « classics-ninho » → photo 2 si elle existe. */
export const BRAND_THEME_PHOTOS: Record<string, string> = Object.fromEntries(
  Object.keys(COUNT).flatMap((slug) => [
    [`artist-${slug}`, path(slug, 1)],
    [`classics-${slug}`, path(slug, Math.min(2, COUNT[slug]))],
  ]),
);

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const BY_NAME: Record<string, string> = { freezecorleone: "freeze", lagui: "lagui", maes: "maes", ninho: "ninho", werenoi: "werenoi", jul: "jul", bouss: "bouss", booba: "booba", larvfleuze: "rvfleuze", zamdane: "zamdane", ayanakamura: "aya" };
/** Même chose à partir du nom (« Freeze Corleone »), pour l'actu. */
export function brandPhotoByName(name: string): string | null {
  const slug = BY_NAME[norm(name)];
  return slug ? brandPhoto(slug) : null;
}
