import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, adminClient } from "@/lib/adminAuth";
import { selectAll } from "@/lib/dbAll";
import { botName, sourceOfVisit, type Family } from "@/lib/trafficSource";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/*
 * GET /api/admin/visits?days=1|7|30&source=TikTok
 * Les pages vues du journal sont regroupées en VISITES : même appareil (IP + navigateur),
 * moins de 30 minutes entre deux pages. Chaque visite reçoit une provenance (TikTok,
 * Instagram, Google, ChatGPT, direct…). Les robots sont comptés à part.
 */
type Row = { ip: string | null; country: string | null; city: string | null; path: string | null; referer: string | null; user_agent: string | null; created_at: string };
type Visit = {
  id: string; start: string; end: string; source: string; family: Family;
  city: string | null; country: string | null; ip: string | null; device: string;
  landing: string; pages: { path: string; at: string }[]; pageCount: number;
};

const GAP = 30 * 60_000;
const MAX_LISTED = 300;

function device(ua: string | null) {
  if (!ua) return "Inconnu";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os || (/Mobi/i.test(ua) ? "Mobile" : "Ordinateur");
}

/** Minuit à Paris, en heure UTC. */
function parisMidnight(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(now);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return new Date(now.getTime() - ((n("hour") % 24) * 3600 + n("minute") * 60 + n("second")) * 1000);
}

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  const sp = req.nextUrl.searchParams;
  const days = [1, 7, 30].includes(Number(sp.get("days"))) ? Number(sp.get("days")) : 7;
  const only = sp.get("source");
  const now = new Date();
  const from = new Date(parisMidnight(now).getTime() - (days - 1) * 86_400_000);

  const db = adminClient();
  let rows: Row[];
  try {
    rows = await selectAll<Row>(() => db.from("visit_logs")
      .select("ip, country, city, path, referer, user_agent, created_at")
      .gte("created_at", from.toISOString()).order("created_at", { ascending: true }).order("id", { ascending: true }));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Lecture impossible." }, { status: 500 });
  }

  // 1. Robots à part.
  const bots = new Map<string, number>();
  const human: Row[] = [];
  for (const r of rows) {
    const b = botName(r.user_agent);
    if (b) bots.set(b, (bots.get(b) ?? 0) + 1); else human.push(r);
  }

  // 2. Pages vues → visites.
  const open = new Map<string, { rows: Row[]; last: number }>();
  const groups: Row[][] = [];
  for (const r of human) {
    const key = `${r.ip ?? "?"}|${r.user_agent ?? ""}`;
    const t = Date.parse(r.created_at);
    const cur = open.get(key);
    if (cur && t - cur.last <= GAP) { cur.rows.push(r); cur.last = t; }
    else { const g = { rows: [r], last: t }; open.set(key, g); groups.push(g.rows); }
  }

  // 3. Provenance et totaux.
  const visitors = new Set<string>();
  const bySource = new Map<string, { source: string; family: Family; visits: number; pages: number; who: Set<string> }>();
  const visits: Visit[] = [];
  groups.forEach((g, i) => {
    const first = g[0], last = g[g.length - 1];
    const src = sourceOfVisit(g.map((r) => r.referer), first.user_agent);
    const who = `${first.ip ?? "?"}|${first.user_agent ?? ""}`;
    visitors.add(who);
    const agg = bySource.get(src.source) ?? { ...src, visits: 0, pages: 0, who: new Set<string>() };
    agg.visits++; agg.pages += g.length; agg.who.add(who); bySource.set(src.source, agg);
    if (only && src.source !== only) return;
    visits.push({
      id: `${first.created_at}-${i}`, start: first.created_at, end: last.created_at, source: src.source, family: src.family,
      city: first.city, country: first.country, ip: first.ip, device: device(first.user_agent),
      landing: first.path ?? "/", pageCount: g.length,
      pages: g.slice(0, 40).map((r) => ({ path: r.path ?? "/", at: r.created_at })),
    });
  });
  visits.sort((a, b) => (a.start < b.start ? 1 : -1));

  return NextResponse.json({
    days,
    totals: { visits: groups.length, visitors: visitors.size, pages: human.length, bots: rows.length - human.length },
    sources: [...bySource.values()].map((s) => ({ source: s.source, family: s.family, visits: s.visits, visitors: s.who.size, pages: s.pages }))
      .sort((a, b) => b.visits - a.visits),
    bots: [...bots.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
    listed: visits.length,
    visits: visits.slice(0, MAX_LISTED),
  });
}
