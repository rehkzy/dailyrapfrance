// Labels et maisons de disques de chaque artiste, dans le temps, d'après les crédits de ses sorties :
//  - la colonne « Éditeur / Distributeur » des exports SNEP que Florian télécharge (label / maison ou distributeur), datée par la sortie ;
//  - le champ « label » des dernières sorties sur Deezer (API publique), pour savoir où il sort sa musique aujourd'hui.
// On en tire une chronologie par artiste et un repère « major / distribution / autoproduit ». Ce sont des crédits de sorties,
// pas des contrats (ils ne sont pas publics) : le site le dit à côté.
// Usage : node scripts/build-labels.mjs <dossier CSV> [<dossier CSV>…]   (ajouter --sans-deezer pour ne lire que les exports)
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const dirs = process.argv.slice(2).filter((a) => !a.startsWith("--")), noDeezer = process.argv.includes("--sans-deezer");
if (!dirs.length) throw new Error("donne au moins un dossier d'exports CSV");
const root = new URL("../", import.meta.url);
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9']+/g, " ").trim();
const src = readFileSync(new URL("lib/themes.ts", root), "utf8");
const artists = [...src.matchAll(/id:\s*"artist-([^"]+)",\s*label:\s*"Blind Test ([^"]+)"/g)].map((m) => ({ slug: m[1], name: m[2], key: plain(m[2]) }));
const ALIAS = { "heuss l'enfoire": "heuss l enfoire", "mauvais dj": "mauvais djo" };
const YEAR = new Date().getFullYear();

// Qui est derrière le dernier maillon de la chaîne : une major, sa filiale de distribution, ou un distributeur indépendant.
const GROUPS = [
  [/tunecore/, "TuneCore", "auto"],
  [/all ?points|believe/, "Believe", "distribution"],
  [/\bidol\b/, "IDOL", "distribution"], [/wagram/, "Wagram", "distribution"], [/pias/, "[PIAS]", "distribution"], [/because/, "Because Music", "distribution"],
  [/musicast/, "Musicast", "distribution"], [/pk interactive/, "PK Interactive", "distribution"], [/igroove/, "iGroove", "distribution"], [/bigwax/, "Bigwax", "distribution"],
  [/orchard|awal/, "The Orchard (Sony)", "distribution"], [/\bada\b/, "ADA (Warner)", "distribution"], [/virgin music/, "Virgin Music (Universal)", "distribution"],
  [/universal|capitol|polydor|def jam|millenium|barclay|island|carthage|romance musique|virgin records/, "Universal Music", "major"],
  [/sony|columbia|epic|rca|arista|jive/, "Sony Music", "major"],
  [/warner|atlantic|elektra|parlophone|rec ?\.? ?118/, "Warner Music", "major"],
];
const groupOf = (chain) => { const c = plain(chain).replace(/'/g, " "); for (const [re, name, kind] of GROUPS) if (re.test(c)) return { via: name, kind }; return { via: null, kind: "inconnu" }; };
const labelKey = (l) => plain(l).replace(/\b(records?|recordings?|music|musique|productions?|prod|industry|industrie|entertainment|officiel)\b/g, "").replace(/[^a-z0-9]/g, "");

const acc = {}; // slug → clé → { label, via, kind, from, to, n }
const add = (slug, label, g, year) => {
  if (!label || !(year >= 1985 && year <= YEAR)) return;
  const k = `${labelKey(label)}|${g.via ?? ""}`;
  const e = ((acc[slug] ??= {})[k] ??= { label, via: g.via, kind: g.kind, from: year, to: year, n: 0 });
  e.from = Math.min(e.from, year); e.to = Math.max(e.to, year); e.n++;
};

for (const dir of dirs) for (const f of readdirSync(dir).filter((x) => x.endsWith(".csv"))) {
  for (const line of readFileSync(join(dir, f), "utf8").split(/\r?\n/).slice(1)) {
    const c = line.split(";").map((x) => x.replace(/\t/g, " ").replace(/\s+/g, " ").trim());
    if (c.length < 7 || !/^\d\d\/\d\d\/\d{4}$/.test(c[5])) continue;
    let w = ` ${plain(c[0])} `;
    for (const [a, b] of Object.entries(ALIAS)) w = w.replace(` ${a} `, ` ${b} `);
    // Seul l'interprète principal porte le label de la sortie : un featuring ne dit rien du label de l'invité.
    const lead = artists.filter((a) => w.startsWith(` ${ALIAS[a.key] ?? a.key} `)).sort((x, y) => y.key.length - x.key.length)[0];
    if (!lead || /[&,]|\bfeat|\sx\s/i.test(c[0])) continue; // duos, collectifs et featurings : label partagé ou label d'un autre, on passe
    const parts = c[2].split("/").map((x) => x.trim()).filter(Boolean);
    if (parts.length) add(lead.slug, parts[0].toUpperCase(), groupOf(c[2]), Number(c[5].slice(6)));
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dz = async (path) => { for (let i = 0; i < 4; i++) { try { const j = await (await fetch(`https://api.deezer.com${path}`)).json(); if (!j.error) return j; } catch {} await sleep(1500); } return null; };
const cache = process.env.DZ_CACHE;
const latest = cache && existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : {};
if (!noDeezer && !Object.keys(latest).length) for (const a of artists) {
  const s = await dz(`/search/artist?q=${encodeURIComponent(a.name)}&limit=10`);
  const cand = s?.data ?? [], exact = cand.filter((c) => c.name.toLowerCase().trim() === a.name.toLowerCase().trim());
  const hit = (exact.length ? exact : []).sort((x, y) => (y.nb_fan ?? 0) - (x.nb_fan ?? 0))[0]; // nom exact seulement : pas d'homonyme approximatif
  if (!hit) continue;
  const al = await dz(`/artist/${hit.id}/albums?limit=100`);
  const recent = (al?.data ?? []).filter((x) => x.release_date).sort((x, y) => y.release_date.localeCompare(x.release_date)).slice(0, 5);
  for (const r of recent) {
    const d = await dz(`/album/${r.id}`); await sleep(110);
    if (!d?.label || d.artist?.id !== hit.id) continue; // sortie d'un autre artiste (featuring) : pas son label
    const year = Number(d.release_date.slice(0, 4));
    (latest[a.slug] ??= []).push({ label: d.label, year });
  }
  process.stderr.write(`${a.name}: ${(latest[a.slug] ?? []).map((x) => `${x.label} ${x.year}`).join(" | ")}\n`);
}

if (cache) writeFileSync(cache, JSON.stringify(latest));
// « PLATA O PLOMO RECORDS » → « Plata o Plomo Records » ; les sigles restent en capitales.
const SMALL = new Set(["et", "de", "du", "des", "la", "le", "les", "o", "and", "of", "the", "a"]), KEEP = new Set(["RCA", "AWA", "IDOL", "ADA", "SAS", "TCE", "UMG"]);
const pretty = (l) => l.toLowerCase().split(" ").map((w, i) => {
  const up = w.toUpperCase();
  if (KEEP.has(up) || /^\D+\d/.test(w) || (w.replace(/[^a-z]/g, "").length <= 3 && !/[aeiouy]/.test(w))) return up;
  if (i > 0 && SMALL.has(w)) return w;
  return w.replace(/(^|[-'’./])([a-zà-ÿ])/g, (m, p, ch) => p + ch.toUpperCase());
}).join(" ");
const MAJOR_IMPRINT = /universal|capitol|polydor|def jam|millenium|barclay|island|virgin|sony|columbia|epic|rca|arista|jive|warner|atlantic|elektra|parlophone|rec ?\.? ?118/;

const out = {};
for (const a of artists) {
  // Une sortie isolée (bande originale, compilation) ne fait pas un label : on garde ce qui revient au moins deux fois.
  const all = Object.values(acc[a.slug] ?? {});
  let hist = all.filter((h) => h.n >= 3 || (h.n >= 2 && h.to > h.from));
  if (!hist.length) hist = all.sort((x, y) => y.n - x.n).slice(0, 1);
  // Deezer ne donne que le nom du label, et ses dernières sorties comptent aussi des compilations : on ne s'en sert que pour
  // prolonger un label déjà connu, ou, s'il n'y a rien d'autre, quand le même label revient sur au moins deux sorties récentes.
  const dz0 = (latest[a.slug] ?? []).filter((d) => d.year <= YEAR && plain(d.label) !== a.key);
  for (const d of dz0) { const same = hist.filter((h) => labelKey(h.label) === labelKey(d.label)).sort((x, y) => y.to - x.to)[0]; if (same) same.to = Math.max(same.to, d.year); }
  if (!hist.length) {
    const by = {}; for (const d of dz0) (by[labelKey(d.label)] ??= []).push(d);
    const top = Object.values(by).filter((v) => v.length >= 2).sort((x, y) => y.length - x.length)[0];
    if (top) { const g = groupOf(top[0].label), ys = top.map((d) => d.year); hist.push({ label: top[0].label.toUpperCase(), via: g.via, kind: g.kind, from: Math.min(...ys), to: Math.max(...ys), n: top.length }); }
  }
  if (!hist.length) continue;
  hist.sort((x, y) => y.to - x.to || y.n - x.n || y.from - x.from);
  const row = ({ label, via, kind, from, to }) => ({ label: pretty(label), via, kind: kind === "major" && !MAJOR_IMPRINT.test(plain(label)) ? "label-major" : kind, from, to });
  out[a.slug] = { now: row(hist[0]), history: hist.slice(0, 5).map(row) };
}
writeFileSync(new URL("content/artist-labels.json", root), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), artists: out }, null, 1) + "\n");
const kinds = {}; for (const v of Object.values(out)) kinds[v.now.kind] = (kinds[v.now.kind] ?? 0) + 1;
console.log(`${Object.keys(out).length} artistes avec un label daté`, JSON.stringify(kinds));
