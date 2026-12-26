// Sociétés derrière les labels indépendants des fiches artistes, d'après l'API publique
// « Recherche d'entreprises » (recherche-entreprises.api.gouv.fr, gratuite, sans clé).
//
//   node scripts/build-companies.mjs
//
// Garde-fous :
//  - on cherche le NOM DU LABEL (pas l'artiste), et on ne retient une société que si son nom est
//    exactement celui du label, qu'elle est active, que son activité est musicale, qu'elle est la
//    seule dans ce cas et qu'elle existait déjà à la première sortie créditée : au moindre doute, rien ;
//  - on ne garde que le nom, la forme juridique, l'année de création, la commune du siège et le
//    SIREN (pour le lien vers l'annuaire officiel) ; jamais l'adresse ni les dirigeants ;
//  - les entreprises individuelles (une personne physique) et les fiches à diffusion partielle
//    sont écartées : ce sont des données personnelles.
import fs from "node:fs";

const LABELS = JSON.parse(fs.readFileSync("content/artist-labels.json", "utf8")).artists;
const OUT = "content/label-companies.json";
const MUSIC = new Set(["59.20Z", "90.01Z", "90.02Z", "90.03A", "90.03B", "90.04Z", "59.11A", "59.11B", "59.11C", "59.13A", "58.19Z", "74.90B", "70.22Z", "70.10Z", "64.20Z", "47.91B", "18.20Z", "46.43Z"]);
const FORMS = { 5710: "SAS", 5720: "SASU", 5499: "SARL", 5498: "EURL", 5410: "SARL", 5422: "SARL", 5599: "SA", 5505: "SA", 5510: "SA", 5515: "SA", 5699: "SA", 5202: "SNC", 6540: "SCI", 9220: "Association", 9210: "Association", 6599: "Société civile", 5308: "SCA", 5785: "SELAS" };
const STOP = /\b(sas|sasu|sarl|eurl|sa|snc|records?|recordz|music|musique|prod|production|productions|editions?|publishing|label|entertainment|inc|corp|industry|industrie)\b/g;
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " et ").replace(/[^a-z0-9]+/g, " ").trim();
const core = (s) => plain(s).replace(STOP, " ").replace(/\s+/g, " ").trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const names = new Map(); // nom du label -> slugs d'artistes
for (const [slug, v] of Object.entries(LABELS)) {
  const n = v.now;
  if (!n || n.kind === "major") continue;
  if (n.via && plain(n.via) === plain(n.label)) continue; // le distributeur lui-même (Believe, IDOL…)
  if (!names.has(n.label)) names.set(n.label, []);
  names.get(n.label).push(slug);
}

const out = {};
let kept = 0, ambiguous = 0, none = 0;
for (const [label, slugs] of names) {
  if (core(label).length < 3) { none++; continue; }
  let data = null;
  for (let t = 0; t < 3 && !data; t++) {
    try {
      const r = await fetch(`https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(label)}&per_page=10`);
      if (r.status === 429) { await sleep(1500); continue; }
      if (r.ok) data = await r.json();
    } catch { await sleep(800); }
  }
  await sleep(180);
  const hits = (data?.results ?? []).filter((c) =>
    c.etat_administratif === "A" &&
    c.statut_diffusion !== "P" &&
    String(c.nature_juridique) !== "1000" &&
    !String(c.nature_juridique).startsWith("9") && // associations : trop d'homonymes sans rapport
    MUSIC.has(c.activite_principale) &&
    (plain(c.nom_raison_sociale ?? c.nom_complet ?? "") === plain(label) || core(c.nom_raison_sociale ?? c.nom_complet ?? "") === core(label)));
  // priorité au nom strictement identique ; sinon une seule société au nom équivalent
  const strict = hits.filter((c) => plain(c.nom_raison_sociale ?? c.nom_complet ?? "") === plain(label));
  // nom strictement identique et une seule société dans ce cas : sinon, rien
  const pick = strict.length === 1 ? strict[0] : null;
  if (!pick) { hits.length ? ambiguous++ : none++; continue; }
  const year = Number(String(pick.date_creation ?? "").slice(0, 4)) || null;
  // une société créée après la première sortie créditée au label n'est sans doute pas la bonne
  const first = Math.min(...slugs.map((sl) => Math.min(...LABELS[sl].history.filter((h) => h.label === label).map((h) => h.from))));
  if (!year || year > first) { ambiguous++; continue; }
  const city = pick.siege?.libelle_commune ? pick.siege.libelle_commune.replace(/\s+\d+$/, "").toLowerCase().replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase()) : null;
  out[label] = { name: pick.nom_raison_sociale ?? pick.nom_complet, form: FORMS[pick.nature_juridique] ?? null, year, city, siren: pick.siren };
  kept++;
}
fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), source: "recherche-entreprises.api.gouv.fr", labels: out }, null, 1) + "\n");
console.log(`labels cherchés: ${names.size} · retenus: ${kept} · ambigus écartés: ${ambiguous} · sans résultat sûr: ${none}`);
for (const [k, v] of Object.entries(out)) console.log(` ${names.get(k).join(',')} : ${k} -> ${v.name} | ${v.form} | ${v.year} | ${v.city}`);
