/*
 * Abonnés Instagram d'un artiste, par la voie officielle de Meta (Business Discovery) : notre compte
 * professionnel interroge le compte public de l'artiste par son identifiant. Gratuit, sans aspiration de pages.
 * Il faut IG_USER_ID et IG_ACCESS_TOKEN (Vercel) ; sans eux, ou si le compte n'est pas professionnel,
 * on ne renvoie rien et la fiche n'affiche simplement pas ce chiffre.
 */
export async function instagramFollowers(username: string | null | undefined): Promise<number | null> {
  const id = process.env.IG_USER_ID, token = process.env.IG_ACCESS_TOKEN;
  if (!id || !token || !username || !/^[a-z0-9._]{1,30}$/i.test(username)) return null;
  try {
    const url = `https://graph.facebook.com/v27.0/${id}?fields=${encodeURIComponent(`business_discovery.username(${username}){followers_count}`)}&access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const n = Number((await res.json())?.business_discovery?.followers_count);
    return n > 0 ? n : null;
  } catch { return null; }
}
