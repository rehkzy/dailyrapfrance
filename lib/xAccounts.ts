/*
 * L'actu rap, là où elle se publie vraiment : les comptes X (Twitter) des médias. Les sites
 * web de ces médias ne sont plus tenus à jour (articles vieux de plusieurs mois), et X ne
 * permet plus d'afficher les posts d'un compte sur un autre site (flux fermés, widget réservé
 * aux visiteurs connectés à X) : on renvoie donc vers les comptes eux-mêmes.
 * Pour changer la liste : modifier ce tableau (identifiant sans le @).
 */
export type XAccount = { name: string; handle: string; about: string; own?: boolean };

export const X_ACCOUNTS: XAccount[] = [
  { name: "DailyRapFrance", handle: "DailyRapFrance", about: "Notre fil : sorties, annonces, extraits et sondages, tous les jours.", own: true },
  { name: "Raplume", handle: "shadesfrance", about: "L'actu rap français en continu : annonces, chiffres, exclus." },
  { name: "Booska-P", handle: "booska_p", about: "Clips, freestyles, interviews et infos rap français et US." },
  { name: "Ventes Rap", handle: "VentesRap", about: "Les chiffres : ventes de la semaine, certifications, records." },
  { name: "RapMinerz", handle: "RapMinerz", about: "Le rap en statistiques : streams, classements, comparatifs." },
  { name: "Mouv'", handle: "Mouv", about: "La radio rap de Radio France : sorties, lives, interviews." },
];

export const xUrl = (handle: string) => `https://x.com/${handle}`;
