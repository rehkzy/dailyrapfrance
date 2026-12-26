// Relevé quotidien du Top DailyRap : lit le classement du site et l'ajoute à content/chart-history.json
// (un jour = la liste des titres dans l'ordre). C'est ce qui permet d'afficher hausses, baisses et entrées.
// Usage : node scripts/snapshot-chart.mjs [url du site]   — lancé chaque matin par .github/workflows/chart-snapshot.yml
import { readFileSync, writeFileSync } from "node:fs";
const site = process.argv[2] ?? "https://dailyrapfrance.best";
const file = new URL("../content/chart-history.json", import.meta.url);
const res = await fetch(`${site}/api/charts`, { headers: { "user-agent": "dailyrap-chart-snapshot" } });
if (!res.ok) throw new Error(`classement indisponible (${res.status})`);
const { rap = [], tout = [] } = await res.json();
if (rap.length < 10 && tout.length < 10) throw new Error("classement trop court, relevé ignoré");
const hist = JSON.parse(readFileSync(file, "utf8"));
const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
hist.days[day] = { ...(rap.length >= 10 ? { rap: rap.map((t) => t.key) } : {}), ...(tout.length >= 10 ? { tout: tout.map((t) => t.key) } : {}) };
for (const d of Object.keys(hist.days).sort().slice(0, -90)) delete hist.days[d]; // 90 jours gardés
writeFileSync(file, JSON.stringify(hist) + "\n");
console.log(`relevé du ${day} : ${rap.length} titres rap, ${tout.length} tout genre`);
