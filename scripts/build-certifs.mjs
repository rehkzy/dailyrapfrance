// Compte les certifications SNEP par artiste du catalogue, à partir des exports CSV que Florian télécharge
// lui-même sur le site du SNEP (on ne parcourt pas leur site). On ne garde que des compteurs : la liste
// détaillée reste chez le SNEP. Les exports se recoupent : chaque ligne n'est comptée qu'une fois, et on peut
// relancer le script avec de nouveaux exports, ils s'ajoutent (content/certifs-seen.json retient ce qui est déjà compté).
//
// Deux usages :
//   node scripts/build-certifs.mjs <dossier>                    exports d'une période entière (tous artistes) :
//                                                               on compte les certifications constatées sur la période.
//   node scripts/build-certifs.mjs --artiste <slug> <dossier>   exports de la recherche d'UN artiste, toute sa carrière :
//                                                               on compte ses titres certifiés, chacun une seule fois, à son
//                                                               plus haut niveau (un single passé or, platine puis diamant = 1 diamant).
// Singles et albums sont comptés à part dans les deux cas.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const args = process.argv.slice(2);
const only = args[0] === "--artiste" ? args[1] : null;
const dir = only ? args[2] : args[0];
if (!dir) throw new Error("donne le dossier des exports CSV");
const root = new URL("../", import.meta.url);
const outFile = new URL("content/certifs.json", root), seenFile = new URL("content/certifs-seen.json", root), careerFile = new URL("content/certifs-career.json", root);
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9']+/g, " ").trim();
const sha = (s) => createHash("sha1").update(s).digest("hex").slice(0, 10);

// Le catalogue : slug + nom, lus dans lib/themes.ts (noms longs d'abord, pour que « Kalash Criminel » ne compte pas pour « Kalash »).
const src = readFileSync(new URL("lib/themes.ts", root), "utf8");
const artists = [...src.matchAll(/id:\s*"artist-([^"]+)",\s*label:\s*"Blind Test ([^"]+)"/g)].map((m) => ({ slug: m[1], key: plain(m[2]) })).sort((a, b) => b.key.length - a.key.length);
if (artists.length < 50) throw new Error(`catalogue illisible (${artists.length} artistes)`);
if (only && !artists.some((a) => a.slug === only)) throw new Error(`artiste inconnu : ${only}`);
const ALIAS = { "heuss l'enfoire": "heuss l enfoire", "mauvais dj": "mauvais djo" };

const blank = () => ({ total: 0, or: 0, platine: 0, diamant: 0, singles: 0, albums: 0, feat: 0, s: { or: 0, platine: 0, diamant: 0 }, a: { or: 0, platine: 0, diamant: 0 } });
const out = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : { from: null, to: null, rows: 0, artists: {} };
const seen = new Set(existsSync(seenFile) ? JSON.parse(readFileSync(seenFile, "utf8")) : []);
// Carrière : par artiste, { from, to, t: { empreinte du titre : "s3" | "a2f"… } } (s/a = single/album, 1-3 = or/platine/diamant, f = en featuring).
// On n'y garde que des empreintes, pas les titres.
const career = existsSync(careerFile) ? JSON.parse(readFileSync(careerFile, "utf8")) : {};
if (only) career[only] ??= { from: null, to: null, t: {} };
const iso = (d) => d.split("/").reverse().join("-");
const RANK = { or: 1, platine: 2, diamant: 3 };
// Le même titre apparaît sous plusieurs écritures (« JAMAIS FEAT DADJU », « MON POTO (EXTRAIT DE LA BO…) », « CROIS-MOI ») : on les ramène à une seule.
const titleKey = (t) => plain(t.replace(/\((?:extrait|feat)[^)]*\)/gi, " ").replace(/\s+feat\.?\s.*$/i, "")).replace(/[^a-z0-9]/g, "");

let added = 0, careerRows = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith(".csv"))) {
  for (const line of readFileSync(join(dir, f), "utf8").split(/\r?\n/).slice(1)) {
    const c = line.split(";").map((x) => x.replace(/\t/g, " ").trim());
    if (c.length < 7 || !/^\d\d\/\d\d\/\d{4}$/.test(c[6])) continue;
    const [who, title, , cat, level, , date] = c;
    const d = iso(date), album = /album/i.test(cat);
    const tier = /diamant/i.test(level) ? "diamant" : /platine/i.test(level) ? "platine" : "or";
    let w = ` ${plain(who)} `;
    for (const [a, b] of Object.entries(ALIAS)) w = w.replace(` ${a} `, ` ${b} `);
    const lead = w.trim();
    const hits = [];
    for (const a of artists) {
      const k = ` ${ALIAS[a.key] ?? a.key} `;
      if (w.indexOf(k) < 0) continue;
      w = w.replace(k, " # "); // masque : un nom plus court contenu dans celui-ci ne recompte pas
      hits.push({ slug: a.slug, feat: !lead.startsWith(k.trim()) });
    }
    // Carrière : chaque titre une fois, au plus haut niveau atteint.
    for (const h of hits) {
      const c0 = career[h.slug];
      if (!c0 || (only && h.slug !== only)) continue;
      const key = sha(`${album ? "a" : "s"}|${titleKey(title)}`), prev = c0.t[key];
      if (!prev || Number(prev[1]) < RANK[tier]) c0.t[key] = `${album ? "a" : "s"}${RANK[tier]}${h.feat ? "f" : ""}`;
      if (!c0.from || d < c0.from) c0.from = d;
      if (!c0.to || d > c0.to) c0.to = d;
      careerRows++;
    }
    if (only) continue; // export d'un seul artiste : il ne dit rien de complet sur les autres ni sur la période
    const id = sha([plain(who), plain(title), cat, level, date].join("|"));
    if (seen.has(id)) continue;
    seen.add(id); added++; out.rows++;
    if (!out.from || d < out.from) out.from = d;
    if (!out.to || d > out.to) out.to = d;
    for (const h of hits) {
      const r = (out.artists[h.slug] ??= blank());
      r.total++; r[tier]++; r[album ? "albums" : "singles"]++; r[album ? "a" : "s"][tier]++;
      if (h.feat) r.feat++;
    }
  }
}
out.updated = new Date().toISOString().slice(0, 10);
writeFileSync(careerFile, JSON.stringify(career) + "\n");
if (!only) {
  writeFileSync(outFile, JSON.stringify(out, null, 1) + "\n");
  writeFileSync(seenFile, JSON.stringify([...seen]) + "\n");
  console.log(`${added} nouvelles lignes (${out.rows} au total), du ${out.from} au ${out.to}, ${Object.keys(out.artists).length} artistes du catalogue certifiés`);
} else {
  const v = Object.values(career[only].t), n = (p) => v.filter((x) => x.startsWith(p)).length;
  console.log(`${only} : ${careerRows} lignes lues, ${v.length} titres certifiés du ${career[only].from} au ${career[only].to} — singles ${n("s")} (diamant ${n("s3")}, platine ${n("s2")}, or ${n("s1")}), albums ${n("a")} (diamant ${n("a3")}, platine ${n("a2")}, or ${n("a1")})`);
}
