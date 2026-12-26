// Compte les certifications SNEP par artiste du catalogue, à partir des exports CSV que Florian télécharge
// lui-même sur le site du SNEP (on ne parcourt pas leur site). On ne garde que des compteurs : la liste
// détaillée reste chez le SNEP. Les exports se recoupent : chaque ligne n'est comptée qu'une fois, et on peut
// relancer le script avec de nouveaux exports, ils s'ajoutent (content/certifs-seen.json retient ce qui est déjà compté).
// Usage : node scripts/build-certifs.mjs <dossier des .csv>
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("donne le dossier des exports CSV");
const root = new URL("../", import.meta.url);
const outFile = new URL("content/certifs.json", root), seenFile = new URL("content/certifs-seen.json", root);
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9']+/g, " ").trim();

// Le catalogue : slug + nom, lus dans lib/themes.ts (noms longs d'abord, pour que « Kalash Criminel » ne compte pas pour « Kalash »).
const src = readFileSync(new URL("lib/themes.ts", root), "utf8");
const artists = [...src.matchAll(/id:\s*"artist-([^"]+)",\s*label:\s*"Blind Test ([^"]+)"/g)].map((m) => ({ slug: m[1], key: plain(m[2]) })).sort((a, b) => b.key.length - a.key.length);
if (artists.length < 50) throw new Error(`catalogue illisible (${artists.length} artistes)`);
const ALIAS = { "heuss l'enfoire": "heuss l enfoire", "mauvais dj": "mauvais djo" };

const out = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : { from: null, to: null, rows: 0, artists: {} };
const seen = new Set(existsSync(seenFile) ? JSON.parse(readFileSync(seenFile, "utf8")) : []);
const iso = (d) => d.split("/").reverse().join("-");
let added = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith(".csv"))) {
  for (const line of readFileSync(join(dir, f), "utf8").split(/\r?\n/).slice(1)) {
    const c = line.split(";").map((x) => x.replace(/\t/g, " ").trim());
    if (c.length < 7 || !/^\d\d\/\d\d\/\d{4}$/.test(c[6])) continue;
    const [who, title, , cat, level, , date] = c;
    const id = createHash("sha1").update([plain(who), plain(title), cat, level, date].join("|")).digest("hex").slice(0, 10);
    if (seen.has(id)) continue;
    seen.add(id); added++; out.rows++;
    const d = iso(date);
    if (!out.from || d < out.from) out.from = d;
    if (!out.to || d > out.to) out.to = d;
    const tier = /diamant/i.test(level) ? "diamant" : /platine/i.test(level) ? "platine" : "or";
    let w = ` ${plain(who)} `;
    for (const [a, b] of Object.entries(ALIAS)) w = w.replace(` ${a} `, ` ${b} `);
    const lead = w.trim();
    for (const a of artists) {
      const k = ` ${ALIAS[a.key] ?? a.key} `;
      const at = w.indexOf(k);
      if (at < 0) continue;
      w = w.replace(k, " # "); // masque : un nom plus court contenu dans celui-ci ne recompte pas
      const r = (out.artists[a.slug] ??= { total: 0, or: 0, platine: 0, diamant: 0, singles: 0, albums: 0, feat: 0 });
      r.total++; r[tier]++; r[/album/i.test(cat) ? "albums" : "singles"]++;
      if (!lead.startsWith(k.trim())) r.feat++;
    }
  }
}
out.updated = new Date().toISOString().slice(0, 10);
writeFileSync(outFile, JSON.stringify(out, null, 1) + "\n");
writeFileSync(seenFile, JSON.stringify([...seen]) + "\n");
console.log(`${added} nouvelles lignes (${out.rows} au total), du ${out.from} au ${out.to}, ${Object.keys(out.artists).length} artistes du catalogue certifiés`);
