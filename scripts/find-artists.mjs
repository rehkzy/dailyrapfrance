// Cherche les rappeurs francophones qui manquent au catalogue, en partant de ceux qu'on a déjà : on suit les
// « artistes similaires » de Deezer (API publique), de proche en proche, et on ne garde un artiste que s'il a
// de quoi faire un blind test : au moins 15 titres à lui avec extrait, une discographie classée rap, des titres
// en français, et un nom sans homonyme plus connu (le jeu retrouve l'artiste par son nom).
// Usage : node scripts/find-artists.mjs [Nom forcé…]   → écrit content/artists-extra.json
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const root = new URL("../", import.meta.url);
const src = readFileSync(new URL("lib/themes.ts", root), "utf8");
const have = [...src.matchAll(/id:\s*"artist-([^"]+)",\s*label:\s*"Blind Test ([^"]+)"/g)].map((m) => ({ slug: m[1], name: m[2] }));
const outFile = new URL("content/artists-extra.json", root);
const prev = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : [];
const forced = process.argv.slice(2);
const MAX_EVAL = Number(process.env.MAX_EVAL ?? 1500), ROUNDS = Number(process.env.ROUNDS ?? 3);
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const slugify = (s) => norm(s).replace(/ /g, "-");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
const dz = async (path) => { for (let i = 0; i < 5; i++) { calls++; try { const j = await (await fetch(`https://api.deezer.com${path}`)).json(); if (!j.error) return j; if (j.error.code !== 4) return null; } catch {} await sleep(1200 * (i + 1)); } return null; };
const exact = async (name) => { const s = await dz(`/search/artist?q=${encodeURIComponent(name)}&limit=10`); const c = (s?.data ?? []).filter((x) => norm(x.name) === norm(name)).sort((x, y) => (y.nb_fan ?? 0) - (x.nb_fan ?? 0)); return c[0] ?? null; };

const FR = /\b(le|la|les|des|du|un|une|mon|ma|mes|ton|ta|tes|je|j|tu|il|elle|nous|vous|pas|dans|sur|pour|avec|sans|plus|tout|toute|tous|moi|toi|ca|c|qui|quoi|ou|et|au|aux|ce|cette|comme|vie|nuit|coeur|rue|frere|bebe|encore|jamais|toujours|rien|quand|mais|faut|fais|suis|est|sont|veux|petit|petite|noir|rouge|seul|loin|ici|oui|non|merci|argent|temps|monde|amour|mort|ciel|feu|reve|freestyle|partie|pt|ep)\b/g;
const EN = /\b(the|you|your|my|of|and|love|with|is|it|to|for|dont|im|night|life|what|this|that|like|down|up|out|all|one|way|world|back|never|time|know|got|get)\b/g;
const french = (titles) => { let fr = 0, en = 0, acc = 0; for (const t of titles) { if (/[ñ¿¡ãõ]/i.test(t)) return false; if (/[éèêàùçôîûœ]/i.test(t)) acc++; const n = norm(t); fr += (n.match(FR) ?? []).length; en += (n.match(EN) ?? []).length; } return fr + acc >= 6 && fr + acc >= 1.6 * en; };

const SKIP = ["Booska-P", "Legendes Industries", "1minute2rap"]; // des médias et un label, pas des artistes
const known = new Set([...have.map((a) => norm(a.name)), ...SKIP.map(norm)]), slugs = new Set(have.map((a) => a.slug));
const accepted = new Map(prev.map((a) => [a.id, a])); for (const a of prev) { known.add(norm(a.name)); slugs.add(a.slug); }
const rejected = new Set(), score = new Map(), info = new Map();
const log = (m) => process.stderr.write(m + "\n");

async function evaluate(c, force = false) {
  if (accepted.has(c.id) || rejected.has(c.id) || known.has(norm(c.name))) return false;
  const top = await dz(`/artist/${c.id}/top?limit=50`); await sleep(60);
  const own = (top?.data ?? []).filter((t) => t.artist?.id === c.id && t.preview);
  const al = await dz(`/artist/${c.id}/albums?limit=50`); await sleep(60);
  const albums = al?.data ?? [], rap = albums.filter((x) => x.genre_id === 116).length;
  let count = own.length;
  // Le « top » d'un petit artiste est court : on compte alors les titres de ses sorties (le jeu puise aussi dans les albums).
  if (count < 15 && albums.length >= 2) {
    count = 0;
    for (const x of albums.slice(0, 14)) { const d = await dz(`/album/${x.id}`); await sleep(60); if (d?.artist?.id === c.id || (d?.contributors ?? []).some((k) => k.id === c.id && k.role === "Main")) count += d.nb_tracks ?? 0; if (count >= 15) break; }
  }
  if (count < 15) { rejected.add(c.id); return false; }
  const titles = [...own.map((t) => t.title), ...albums.map((x) => x.title)];
  if (!force && (!albums.length || rap < albums.length * 0.6 || !french(titles))) { rejected.add(c.id); return false; }
  const best = await exact(c.name); await sleep(60);
  if (!best || best.id !== c.id) { rejected.add(c.id); log(`  homonyme : ${c.name}`); return false; }
  let slug = slugify(c.name); if (!slug || slugs.has(slug)) { rejected.add(c.id); return false; }
  slugs.add(slug); known.add(norm(c.name));
  accepted.set(c.id, { slug, name: c.name, id: c.id, fans: best.nb_fan ?? 0, tracks: count });
  return true;
}
const related = async (id) => { const r = await dz(`/artist/${id}/related?limit=25`); await sleep(60); for (const x of r?.data ?? []) { score.set(x.id, (score.get(x.id) ?? 0) + 1); info.set(x.id, x); } };

// Graines : le catalogue actuel, ce qu'on a déjà trouvé, et les noms donnés à la main.
let frontier = [];
for (const a of have) { const h = await exact(a.name); await sleep(60); if (h) frontier.push(h.id); }
for (const a of prev) frontier.push(a.id);
for (const name of forced) { const h = await exact(name); if (!h) { log(`introuvable : ${name}`); continue; } const ok = await evaluate(h, true); log(`${ok ? "ajouté" : "écarté"} (demandé) : ${name}`); if (ok) frontier.push(h.id); }
let evaluated = 0;
for (let round = 1; round <= ROUNDS && frontier.length; round++) {
  for (const id of frontier) await related(id);
  // Proche d'au moins deux artistes déjà retenus : c'est ce qui garde la recherche dans le rap francophone.
  const cands = [...score.entries()].filter(([id, n]) => n >= 2 && !accepted.has(id) && !rejected.has(id)).sort((x, y) => y[1] - x[1]).map(([id]) => info.get(id));
  frontier = [];
  for (const c of cands) { if (evaluated >= MAX_EVAL) break; evaluated++; if (await evaluate(c)) { frontier.push(c.id); log(`+ ${c.name}`); } }
  log(`tour ${round} : ${accepted.size} retenus, ${evaluated} examinés, ${calls} appels`);
  writeFileSync(outFile, JSON.stringify([...accepted.values()].sort((x, y) => x.name.localeCompare(y.name, "fr")), null, 1) + "\n");
}
writeFileSync(outFile, JSON.stringify([...accepted.values()].sort((x, y) => x.name.localeCompare(y.name, "fr")), null, 1) + "\n");
console.log(`${accepted.size} artistes à ajouter (${evaluated} examinés, ${calls} appels Deezer)`);
