/*
 * Lire TOUTES les lignes d'une requête Supabase. Par défaut l'API ne renvoie que 1000 lignes
 * par appel, même avec un .limit() plus grand : dès que le site grossit, un simple select
 * compte faux (parties, profils…). On lit donc par pages de 1000 jusqu'à épuisement.
 * `build` doit renvoyer une requête NEUVE à chaque appel, avec un ordre stable.
 */
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export async function selectAll<T>(build: () => { range: (from: number, to: number) => Page<T> }, max = 200_000): Promise<T[]> {
  const out: T[] = [];
  const size = 1000;
  for (let from = 0; from < max; from += size) {
    const { data, error } = await build().range(from, from + size - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < size) break;
  }
  return out;
}
