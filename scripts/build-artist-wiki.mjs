// Fiches d'identité des artistes (Wikidata, données libres CC0) → content/artists-wiki.json
// Usage : node scripts/build-artist-wiki.mjs   (à relancer de temps en temps pour rafraîchir)
import fs from "node:fs";
const UA = { "User-Agent": "DailyRapFrance/1.0 (https://dailyrapfrance.best; contact@dailyrapfrance.best)" };
const API = "https://www.wikidata.org/w/api.php";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function wd(params) {
  const url = `${API}?${new URLSearchParams({ format: "json", origin: "*", ...params })}`;
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, { headers: UA }); if (r.ok) return await r.json(); } catch {}
    await sleep(1500 * (i + 1));
  }
  return null;
}
const norm = (s) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const ids = (e, p) => (e.claims?.[p] ?? []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
const str = (e, p) => (e.claims?.[p] ?? []).map((c) => c.mainsnak?.datavalue?.value).filter((v) => typeof v === "string");
const mono = (e, p) => (e.claims?.[p] ?? []).map((c) => c.mainsnak?.datavalue?.value?.text).filter(Boolean);
const time = (e, p) => { const v = (e.claims?.[p] ?? []).filter((c) => c.rank !== "deprecated")[0]?.mainsnak?.datavalue?.value; return v ? { t: v.time.replace(/^\+/, "").slice(0, 10), precision: v.precision } : null; };
const MUSIC_JOBS = new Set(["Q2252262", "Q177220", "Q639669", "Q488205", "Q753110", "Q183945", "Q36834", "Q130857", "Q855091", "Q4610556"]);
const GROUPS = new Set(["Q215380", "Q2088357", "Q9212979", "Q109940", "Q56816954", "Q281643", "Q14623351", "Q5741069"]);
const RAPISH = /rapp|\brap\b|hip.?hop|chanteu|musicien|groupe|duo|collectif|auteur-compositeur/i;

function score(e, name) {
  const labels = [e.labels?.fr?.value, e.labels?.en?.value, ...(e.aliases?.fr ?? []).map((a) => a.value), ...(e.aliases?.en ?? []).map((a) => a.value)].map(norm);
  if (!labels.includes(norm(name))) return -1;
  const desc = `${e.descriptions?.fr?.value ?? ""} ${e.descriptions?.en?.value ?? ""}`;
  const inst = ids(e, "P31");
  let s = 0, musical = false;
  if (inst.includes("Q5")) { const jobs = ids(e, "P106"); if (jobs.some((j) => MUSIC_JOBS.has(j))) { musical = true; s += 2; } if (jobs.includes("Q2252262")) s += 3; }
  if (inst.some((i) => GROUPS.has(i))) { musical = true; s += 3; }
  if (RAPISH.test(desc)) { s += 2; if (/rapp|\brap\b|hip.?hop/i.test(desc)) { s += 2; musical = true; } }
  if (norm(e.labels?.fr?.value) === norm(name)) s += 1;
  if (e.sitelinks?.frwiki) s += 2;
  return musical ? s : -1;
}

// Comptes Instagram de Wikidata contrôlés à la main le 25/12/2026 et écartés (faux compte, compte fermé ou non intégrable).
const IG_SKIP = new Set(["booba", "nekfeu", "djadja-dinaz", "lefa", "rohff", "supreme-ntm", "hatik", "kalash-criminel"]);
const names = JSON.parse(fs.readFileSync(process.argv[2] ?? "/tmp/artists.json", "utf8")); // [{slug,name}]
const out = {}; const need = new Set(); const misses = [];
for (const a of names) {
  const s = await wd({ action: "wbsearchentities", search: a.name, language: "fr", uselang: "fr", type: "item", limit: "8" });
  const cand = (s?.search ?? []).map((x) => x.id);
  if (!cand.length) { misses.push(a.name); continue; }
  const g = await wd({ action: "wbgetentities", ids: cand.join("|"), props: "labels|aliases|descriptions|claims|sitelinks", languages: "fr|en", sitefilter: "frwiki" });
  const ents = Object.values(g?.entities ?? {});
  const best = ents.map((e) => ({ e, s: score(e, a.name) })).sort((x, y) => y.s - x.s)[0];
  if (!best || best.s < 5) { misses.push(a.name); await sleep(150); continue; }
  const e = best.e; const human = ids(e, "P31").includes("Q5");
  const rec = {
    qid: e.id, kind: human ? "person" : "group", desc: e.descriptions?.fr?.value ?? null,
    wikipedia: e.sitelinks?.frwiki?.title ?? null,
    birthName: mono(e, "P1477")[0] ?? null,
    born: time(e, "P569"), died: time(e, "P570"), birthPlace: ids(e, "P19")[0] ?? null,
    formed: time(e, "P571"), formedAt: ids(e, "P740")[0] ?? null, ended: time(e, "P576"),
    activeFrom: time(e, "P2031"), countries: ids(e, human ? "P27" : "P495").slice(0, 2),
    labels: ids(e, "P264").slice(0, 5), genres: ids(e, "P136").slice(0, 4), members: ids(e, "P527").slice(0, 8), memberOf: ids(e, "P463").slice(0, 3),
    website: str(e, "P856")[0] ?? null, instagram: str(e, "P2003")[0] ?? null, x: str(e, "P2002")[0] ?? null, tiktok: str(e, "P7085")[0] ?? null, youtube: str(e, "P2397")[0] ?? null, spotify: str(e, "P1902")[0] ?? null,
  };
  for (const k of ["birthPlace", "formedAt"]) if (rec[k]) need.add(rec[k]);
  for (const k of ["countries", "labels", "genres", "members", "memberOf"]) rec[k].forEach((q) => need.add(q));
  if (IG_SKIP.has(a.slug)) rec.instagram = null;
  if (a.slug === "tiakola") rec.instagram = "tiakola"; // Wikidata pointait vers un faux compte ; compte certifié vérifié à la main
  // Chaînes données par Florian le 26/12/2026 (Wikidata pointait ailleurs) : Laylow = DigitalTV, Alpha Wann = DonDada Télévision, Freeze Corleone = Mangemort Squad, IAM = IAMofficiel.
  const YT_FIX = {"laylow": "UCdurFHA7O22wzSKpQCcW4eg", "alpha-wann": "UCD6giw9pPlKqDA9D-JKcCbg", "freeze": "UCaW8nWryLD0TunnyUYqp5dQ", "iam": "UCucyYBZK92N79N1xT1hlEXQ", "la-fouine": "UCZ8lXecIr6UOwAJNyW1XDDg",
    // Les chaînes VEVO ne sont plus alimentées : chaîne officielle de l'artiste quand elle est vérifiée, sinon rien.
    "alonzo": "UChrLHImT12OXBPl3AlBJuxQ", "vald": "UCUNv0EUZYhuelHXWoFLTqwg", "vegedream": "UCBGPpIZG2IEkEOm_s8BOoQw", "kaaris": "UCelI_bl2bVS1AFKaZEx44Vw", "supreme-ntm": null, "nemir": null};
  if (a.slug in YT_FIX) rec.youtube = YT_FIX[a.slug];
  rec.tiktok = null; rec.x = null; // non vérifiables un par un : on ne publie pas ces liens
  out[a.slug] = rec;
  process.stderr.write(`${a.name} → ${e.id} (${rec.desc ?? "?"}) [${best.s}]\n`);
  await sleep(150);
}
// Libellés français des éléments cités
const L = {}; const all = [...need];
for (let i = 0; i < all.length; i += 50) {
  const g = await wd({ action: "wbgetentities", ids: all.slice(i, i + 50).join("|"), props: "labels", languages: "fr|en" });
  for (const [q, e] of Object.entries(g?.entities ?? {})) L[q] = e.labels?.fr?.value ?? e.labels?.en?.value ?? null;
  await sleep(200);
}
const lab = (q) => L[q] ?? null;
for (const r of Object.values(out)) {
  r.birthPlace = r.birthPlace && lab(r.birthPlace); r.formedAt = r.formedAt && lab(r.formedAt);
  for (const k of ["countries", "labels", "genres", "members", "memberOf"]) r[k] = r[k].map(lab).filter(Boolean);
}
fs.writeFileSync("content/artists-wiki.json", JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), artists: out }, null, 1));
console.log(`OK ${Object.keys(out).length}/${names.length} — sans fiche : ${misses.join(", ")}`);
