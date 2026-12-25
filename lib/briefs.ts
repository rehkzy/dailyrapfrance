import raw from "@/content/briefs.json";

/*
 * Les brèves DailyRap : infos rap du moment, réécrites en deux phrases, source citée.
 * Le fichier content/briefs.json est mis à jour par une tâche planifiée (voir content/LISEZ-MOI.md) ;
 * chaque mise à jour redéploie le site. Entrées invalides ignorées, 7 jours d'ancienneté au plus.
 */
export type Brief = { id: string; date: string; title: string; text: string; source: string; url: string };

export function getBriefs(limit = 12): Brief[] {
  const list = (Array.isArray(raw) ? raw : []) as Partial<Brief>[];
  const since = Date.now() - 7 * 86_400_000;
  return list
    .filter((b): b is Brief => !!b && typeof b.id === "string" && typeof b.title === "string" && typeof b.text === "string" && typeof b.source === "string" && typeof b.url === "string" && /^https:\/\//.test(b.url) && typeof b.date === "string" && !Number.isNaN(Date.parse(b.date)))
    .filter((b) => Date.parse(b.date) >= since)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, limit);
}
