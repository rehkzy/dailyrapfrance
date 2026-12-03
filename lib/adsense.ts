/*
 * Identifiant éditeur AdSense, toujours sous la forme « ca-pub-<chiffres> ».
 * La variable NEXT_PUBLIC_ADSENSE_CLIENT a déjà été remplie sur Vercel avec tout le
 * <script …> copié depuis AdSense : ads.txt devenait une ligne invalide (Google : « Introuvable »)
 * et les blocs recevaient un faux identifiant. On extrait donc l'identifiant, quoi qu'il y ait.
 */
const FALLBACK = "ca-pub-9972214408882751";

export function adsenseClient(): string {
  const raw = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
  const m = raw.match(/(?:ca-)?pub-(\d{10,20})/);
  return m ? `ca-pub-${m[1]}` : FALLBACK;
}

/** Pour ads.txt : « pub-<chiffres> » (sans le « ca- »). */
export function adsensePublisherId(): string {
  return adsenseClient().replace(/^ca-/, "");
}
