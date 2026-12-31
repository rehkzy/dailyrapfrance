import { frDate, yearOf, placeAt, type ArtistWiki } from "@/lib/artistWiki";
import { STATUS, years, type LabelRow } from "@/lib/labels";
import { certifsDetail, type Certifs } from "@/lib/certifs";

/*
 * Les questions que les gens tapent sur un artiste (« âge Ninho », « vrai nom », « label »…),
 * avec une réponse courte écrite à partir de nos données : Wikidata (identité), crédits des
 * sorties (labels), SNEP (certifications), Deezer (discographie, écoutes).
 * Règle : pas de fait, pas de question. Rien n'est deviné ni recopié d'un autre site.
 */
export type Qa = { q: string; a: string; key: string };
type Album = { title: string; year: string };
export type FaqInput = {
  name: string; wiki: ArtistWiki | null;
  labels: { now: LabelRow; history: LabelRow[] } | null;
  /** Label crédité sur la dernière sortie (Deezer), quand on n'a pas l'historique complet. */
  lastLabel: { label: string; release: string; year: string } | null;
  certifs: Certifs | null; fans: number | null; topTrack: string | null;
  albums: number; firstAlbum: Album | null; lastAlbum: Album | null; firstReleaseYear: string | null;
};

const NATIONALITY: Record<string, string> = {
  France: "française", Belgique: "belge", Suisse: "suisse", Canada: "canadienne", Maroc: "marocaine", "Algérie": "algérienne", Tunisie: "tunisienne",
  "Sénégal": "sénégalaise", "Côte d'Ivoire": "ivoirienne", "République démocratique du Congo": "congolaise (RDC)", "République du Congo": "congolaise",
  Cameroun: "camerounaise", Mali: "malienne", "Guinée": "guinéenne", Comores: "comorienne", "Haïti": "haïtienne", Gabon: "gabonaise", "États-Unis": "américaine",
  "Royaume-Uni": "britannique", Italie: "italienne", Espagne: "espagnole", Portugal: "portugaise", Allemagne: "allemande", "Pays-Bas": "néerlandaise", "Cap-Vert": "cap-verdienne", Colombie: "colombienne", Madagascar: "malgache",
};
/** « de Ninho », « d'Aya Nakamura ». */
const de = (name: string) => (/^[aeiouyhàâéèêëîïôöùûü]/i.test(name) && !/^(h[aeiou]|y)/i.test(name) ? `d'${name}` : `de ${name}`);
const at = placeAt;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs[xs.length - 1]}`);
const fansText = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".0", "").replace(".", ",")} million${n >= 2e6 ? "s" : ""} de` : `${Math.round(n / 1000)} 000`);
function age(born: string, at: string) {
  const [by, bm, bd] = born.split("-").map(Number), [ey, em, ed] = at.split("-").map(Number);
  return ey - by - (em < bm || (em === bm && ed < bd) ? 1 : 0);
}
const via = (r: LabelRow) => (r.via && r.via.toLowerCase() !== r.label.toLowerCase() ? `${r.kind === "distribution" || r.kind === "auto" ? ", distribué par" : ", chez"} ${r.via}` : "");

export function artistFaq(i: FaqInput): Qa[] {
  const { name, wiki: w } = i;
  const out: Qa[] = [];
  const add = (key: string, q: string, a: string | null | false | undefined) => { if (a) out.push({ key, q, a: a.replace(/\s+/g, " ").trim() }); };
  const person = w?.kind === "person";
  const desc = (w?.desc ?? "").replace(/\s*\([^)]*\)/g, "").replace(/,?\s*née? en \d{4}/, "").trim();
  const fem = /^(rappeuse|chanteuse|autrice|musicienne)/i.test(desc);
  const il = !w ? name : w.kind === "group" ? "Le groupe" : fem ? "Elle" : "Il";
  const e = fem ? "e" : "";
  const realName = person && w!.birthName && /^[A-Za-zÀ-ÿ\s.'’-]+$/.test(w!.birthName) && w!.birthName.trim().toLowerCase() !== name.trim().toLowerCase() ? w!.birthName.trim() : null;
  const today = new Date().toISOString().slice(0, 10);

  // Qui est… ?
  if (w && desc) {
    const article = /^(groupe|duo|collectif|trio)/i.test(desc) ? "un" : fem ? "une" : "un";
    add("qui", `Qui est ${name} ?`, `${name} est ${article} ${desc}${realName ? `, de son vrai nom ${realName}` : ""}.${i.fans && i.fans >= 1000 ? ` ${il} est suivi${w.kind === "group" ? "" : e} par ${fansText(i.fans)} fans sur Deezer.` : ""}${i.topTrack ? ` Son titre le plus écouté en ce moment est « ${i.topTrack} ».` : ""}`);
  }

  // Âge, date de naissance
  if (person && w!.born) {
    const b = frDate(w!.born), full = w!.born.precision >= 11;
    if (w!.died) {
      const full2 = full && w!.died.precision >= 11;
      add("age", `Quel âge avait ${name} ?`, `${name} est décédé${e} ${w!.died.precision >= 11 ? "le" : "en"} ${frDate(w!.died)}${full2 ? `, à ${age(w!.born.t, w!.died.t)} ans` : ""}. ${il} était né${e} ${full ? "le" : "en"} ${b}${w!.birthPlace ? ` ${at(w!.birthPlace!)}` : ""}.`);
    } else if (full) {
      add("age", `Quel âge a ${name} ?`, `${name} a ${age(w!.born.t, today)} ans. ${il} est né${e} le ${b}${w!.birthPlace ? ` ${at(w!.birthPlace!)}` : ""}.`);
    } else {
      add("age", `Quel âge a ${name} ?`, `${name} est né${e} en ${b}${w!.birthPlace ? ` ${at(w!.birthPlace!)}` : ""}. Nous n'avons pas sa date de naissance exacte.`);
    }
  }

  // Vrai nom
  add("nom", `Quel est le vrai nom ${de(name)} ?`, realName && `Le vrai nom ${de(name)} est ${realName}. ${name} est son nom de scène.`);

  // Origine, nationalité
  if (w) {
    const nat = w.countries.map((c) => NATIONALITY[c]).filter(Boolean);
    if (person && (w.birthPlace || nat.length)) {
      add("origine", `D'où vient ${name} ?`, `${w.birthPlace ? `${name} est né${e} ${at(w.birthPlace)}.` : ""} ${nat.length ? `${w.birthPlace ? il : name} est de nationalité ${list(nat)}.` : ""}`);
    } else if (!person && (w.formedAt || w.countries.length)) {
      add("origine", `D'où vient ${name} ?`, `${name} ${w.formedAt ? `s'est formé ${at(w.formedAt)}${yearOf(w.formed) ? ` en ${yearOf(w.formed)}` : ""}` : `vient de ${list(w.countries)}`}.`);
    }
    if (person && w.memberOf.length) add("groupe", `${name} fait partie de quel groupe ?`, `${name} est membre de ${list(w.memberOf)}.`);
    if (!person && w.members.length) add("membres", `Qui sont les membres ${de(name)} ?`, `${name} réunit ${list(w.members)}.${w.ended ? ` Le groupe s'est séparé en ${yearOf(w.ended)}.` : ""}`);
  }

  // Label actuel, anciens labels
  if (i.labels) {
    const n = i.labels.now, st = STATUS[n.kind];
    add("label", `Quel est le label ${de(name)} ?`, `Les dernières sorties ${de(name)} sont créditées au label ${n.label}${via(n)}${n.from !== n.to ? `, depuis ${n.from}` : ` (${n.to})`}.${st ? ` Statut : ${st.toLowerCase()}.` : ""} Ce sont les crédits des sorties, pas le détail de ses contrats.`);
    const old = i.labels.history.filter((h) => !(h.label === n.label && h.via === n.via) && h.label !== n.label && h.to - h.from >= 1)
      .filter((h, k, arr) => arr.findIndex((x) => x.label === h.label) === k);
    add("ancien-label", `Quel était l'ancien label ${de(name)} ?`, old.length > 0 && `Avant ${n.label}, les sorties ${de(name)} ont été créditées à ${list(old.slice(0, 3).map((h) => `${h.label}${h.via && h.via.toLowerCase() !== h.label.toLowerCase() ? ` (${h.via})` : ""} de ${years(h).replace("–", " à ")}`))}.`);
  } else if (i.lastLabel) {
    add("label", `Quel est le label ${de(name)} ?`, `La dernière sortie ${de(name)}, « ${i.lastLabel.release} » (${i.lastLabel.year}), est créditée au label ${i.lastLabel.label} sur Deezer. C'est le crédit de cette sortie, pas le détail de son contrat.`);
  }

  // Débuts, discographie
  const start = w ? yearOf(w.activeFrom) : null;
  if (start) add("debuts", `Depuis quand ${name} fait de la musique ?`, `${name} est acti${w!.kind === "group" ? "f" : fem ? "ve" : "f"} dans la musique depuis ${start}.${i.firstAlbum ? ` Son premier album, « ${i.firstAlbum.title} », est sorti en ${i.firstAlbum.year}.` : ""}`);
  else if (i.firstReleaseYear) add("debuts", `Depuis quand ${name} fait de la musique ?`, `La plus ancienne sortie ${de(name)} disponible sur Deezer date de ${i.firstReleaseYear}.${i.firstAlbum ? ` Son premier album, « ${i.firstAlbum.title} », est sorti en ${i.firstAlbum.year}.` : ""}`);
  if (i.albums > 1 && i.firstAlbum && i.lastAlbum) add("albums", `Combien d'albums a sorti ${name} ?`, `${name} compte ${i.albums} albums sur Deezer, de « ${i.firstAlbum.title} » (${i.firstAlbum.year}) à « ${i.lastAlbum.title} » (${i.lastAlbum.year}). Les rééditions ne sont pas comptées.`);
  else if (i.albums === 1 && i.firstAlbum) add("albums", `Combien d'albums a sorti ${name} ?`, `${name} a sorti un album, « ${i.firstAlbum.title} », en ${i.firstAlbum.year}.`);
  if (i.albums > 1 && i.lastAlbum) add("dernier-album", `Quel est le dernier album ${de(name)} ?`, `Le dernier album ${de(name)} est « ${i.lastAlbum.title} », sorti en ${i.lastAlbum.year}.`);

  // Certifications (SNEP)
  if (i.certifs && i.certifs.total > 0) {
    const d = certifsDetail(i.certifs);
    add("certifs", `Combien de certifications a ${name} ?`, `${name} compte ${i.certifs.total} certification${i.certifs.total > 1 ? "s" : ""} du SNEP ${i.certifs.scope === "carriere" ? i.certifs.span : `sur ${i.certifs.span}`}${d ? ` : ${d}` : ""}.`);
  }
  return out;
}

/** Les mots que les gens ajoutent au nom de l'artiste, pour le titre de la page — seulement ceux auxquels la page répond. */
export function faqKeywords(qa: Qa[]): string[] {
  const has = (k: string) => qa.some((x) => x.key === k);
  return [has("age") && "âge", has("nom") && "vrai nom", has("origine") && "origine", has("label") && "label"].filter((x): x is string => !!x);
}
