// Fiches d'identité des artistes (Wikidata, données libres CC0) → content/artists-wiki.json
// Variante pour les artistes ajoutés en masse (content/artists-extra.json) : la fiche n'est gardée que si
// la correspondance est certaine (même identifiant Deezer dans Wikidata, ou même nom + rappeur francophone).
// Les fiches déjà présentes ne sont pas touchées. Aucun lien de réseau social n'est repris (non vérifiés).
// Usage : node scripts/build-artist-wiki-extra.mjs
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


const FR_COUNTRIES = new Set(["Q142", "Q31", "Q39", "Q16", "Q1028", "Q262", "Q948", "Q1041", "Q1008", "Q974", "Q971", "Q1009", "Q912", "Q1006", "Q970", "Q790", "Q32", "Q235", "Q1019", "Q962", "Q965", "Q1032", "Q657", "Q1000", "Q1005", "Q1025", "Q17054", "Q17012", "Q17070"]);
const FR_DESC = /fran[cç]ais|belge|suisse|marocain|alg[ée]rien|tunisien|qu[ée]b[ée]cois|canadien|congolais|ivoirien|s[ée]n[ée]galais|camerounais|malien|guin[ée]en|comorien|ha[ïi]tien|gabonais|b[ée]ninois|togolais|burkinab|malgache|luxembourgeois|french|belgian|swiss/i;
const FILE = "content/artists-wiki.json";
const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const extra = JSON.parse(fs.readFileSync("content/artists-extra.json", "utf8")).filter((a) => !data.artists[a.slug]);
const CACHE = "/tmp/wiki-extra-cache.json"; const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
const out = {}; const need = new Set(); let n = 0, byId = 0, byName = 0;
for (const a of extra) {
  n++;
  if (!(a.slug in cache)) {
    const s = await wd({ action: "wbsearchentities", search: a.name, language: "fr", uselang: "fr", type: "item", limit: "8" });
    if (!s) { process.stderr.write(`! pas de réponse pour ${a.name}\n`); continue; }
    const cand = (s.search ?? []).map((x) => x.id);
    let rec = null;
    if (cand.length) {
      const g = await wd({ action: "wbgetentities", ids: cand.join("|"), props: "labels|aliases|descriptions|claims|sitelinks", languages: "fr|en", sitefilter: "frwiki" });
      if (!g) { process.stderr.write(`! pas de réponse pour ${a.name}\n`); continue; }
      const ok = [];
      for (const e of Object.values(g.entities ?? {})) {
        const sc = score(e, a.name); if (sc < 5) continue;
        const dz = str(e, "P2722");
        if (dz.length) { if (dz.includes(String(a.id))) ok.push({ e, sc: sc + 100, how: "id" }); continue; } // autre identifiant Deezer : homonyme
        const desc = `${e.descriptions?.fr?.value ?? ""} ${e.descriptions?.en?.value ?? ""}`;
        const human = ids(e, "P31").includes("Q5");
        const fr = ids(e, human ? "P27" : "P495").some((q) => FR_COUNTRIES.has(q)) || FR_DESC.test(desc);
        if (fr && /rapp|\brap\b|hip.?hop/i.test(desc)) ok.push({ e, sc, how: "nom" });
      }
      ok.sort((x, y) => y.sc - x.sc);
      // Deux candidats possibles sans identifiant pour trancher : on ne garde rien.
      if (ok.length && (ok[0].how === "id" || ok.length === 1)) {
        const e = ok[0].e; const human = ids(e, "P31").includes("Q5");
        rec = {
          qid: e.id, kind: human ? "person" : "group", desc: e.descriptions?.fr?.value ?? null, wikipedia: e.sitelinks?.frwiki?.title ?? null,
          birthName: mono(e, "P1477")[0] ?? null, born: time(e, "P569"), died: time(e, "P570"), birthPlace: ids(e, "P19")[0] ?? null,
          formed: time(e, "P571"), formedAt: ids(e, "P740")[0] ?? null, ended: time(e, "P576"), activeFrom: time(e, "P2031"),
          countries: ids(e, human ? "P27" : "P495").slice(0, 2), labels: ids(e, "P264").slice(0, 5), genres: ids(e, "P136").slice(0, 4),
          members: ids(e, "P527").slice(0, 8), memberOf: ids(e, "P463").slice(0, 3),
          website: null, instagram: null, x: null, tiktok: null, youtube: null, spotify: null, match: ok[0].how,
        };
      }
    }
    cache[a.slug] = rec; if (n % 20 === 0) fs.writeFileSync(CACHE, JSON.stringify(cache));
    await sleep(120);
  }
  const rec = cache[a.slug]; if (!rec) continue;
  rec.match === "id" ? byId++ : byName++;
  for (const k of ["birthPlace", "formedAt"]) if (rec[k]) need.add(rec[k]);
  for (const k of ["countries", "labels", "genres", "members", "memberOf"]) rec[k].forEach((q) => need.add(q));
  out[a.slug] = rec;
  if (n % 50 === 0) process.stderr.write(`${n}/${extra.length} — ${Object.keys(out).length} fiches\n`);
}
fs.writeFileSync(CACHE, JSON.stringify(cache));
const L = {}; const all = [...need].filter((q) => /^Q\d+$/.test(q));
for (let i = 0; i < all.length; i += 50) {
  const g = await wd({ action: "wbgetentities", ids: all.slice(i, i + 50).join("|"), props: "labels", languages: "fr|en" });
  for (const [q, e] of Object.entries(g?.entities ?? {})) L[q] = e.labels?.fr?.value ?? e.labels?.en?.value ?? null;
  await sleep(200);
}
const lab = (q) => (/^Q\d+$/.test(q) ? L[q] ?? null : q);
for (const [slug, r0] of Object.entries(out)) {
  const r = JSON.parse(JSON.stringify(r0));
  r.birthPlace = r.birthPlace && lab(r.birthPlace); r.formedAt = r.formedAt && lab(r.formedAt);
  if (r.birthPlace && /^(Hôpital|Clinique|Maternité)/.test(r.birthPlace)) r.birthPlace = null; // un établissement n'est pas une ville
  if (r.born?.precision >= 11 && r.born.t.endsWith("-01-01")) r.born.precision = 9; // 1er janvier : souvent une date par défaut, on ne garde que l'année
  for (const k of ["countries", "labels", "genres", "members", "memberOf"]) r[k] = r[k].map(lab).filter(Boolean);
  data.artists[slug] = r;
}
fs.writeFileSync(FILE, JSON.stringify(data, null, 1));
console.log(`OK ${Object.keys(out).length}/${extra.length} fiches ajoutées (${byId} par identifiant Deezer, ${byName} par nom + rappeur francophone)`);
