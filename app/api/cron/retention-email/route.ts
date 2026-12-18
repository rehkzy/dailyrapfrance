import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "@/lib/adminAuth";
import { sendEmail, emailConfigured } from "@/lib/email";
import { optedOutIds, unsubUrl } from "@/lib/emailPrefs";
import { getDailyTheme } from "@/lib/themes";
import { weekKey, weeklyNumber } from "@/lib/dailyStreak";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/*
 * GET /api/cron/retention-email — les deux mails qui font revenir, envoyés par le cron du soir.
 *
 *  1. « Reviens jouer » : un joueur dont la dernière partie (solo OU salon en ligne) date de
 *     10 à 45 jours. Un seul mail par absence (dédup sur le jour de sa dernière partie) :
 *     s'il revient puis repart, il en recevra un autre ; sinon plus jamais.
 *  2. « Défi de la semaine » : du lundi au mercredi, aux joueurs actifs ces 10 derniers
 *     jours qui n'ont PAS encore joué le défi en cours. Un par défi.
 *
 * Garde-fous :
 *  · désinscrits exclus (lib/emailPrefs) ; lien de désinscription en un clic dans chaque mail
 *  · jamais deux mails automatiques au même joueur en moins de 6 jours
 *  · 30 envois max par exécution, espacés de 550 ms (plan gratuit Resend : 100/jour et
 *    2 requêtes/s ; le mail J+3 en prend jusqu'à 40 ; la fonction du soir a 60 s)
 *  · les chiffres cités dans les mails sont lus en base, jamais inventés
 */
const DAY = 86_400_000;
const CAP = 30;
const SITE = "https://dailyrapfrance.best";

async function allRows<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null }>, max = 20000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data } = await q(from, from + 999);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

async function confirmedUsers(db: SupabaseClient): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const u of data.users) if (u.email && (u.email_confirmed_at || u.app_metadata?.provider === "google")) map.set(u.id, u.email);
    if (data.users.length < 1000) break;
  }
  return map;
}

const SIGN = `Florian
DailyRapFrance`;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!emailConfigured()) return NextResponse.json({ ok: true, skipped: "mailing non configuré" });

  const db = adminClient();
  const now = Date.now();
  const since = new Date(now - 46 * DAY).toISOString();
  const theme = getDailyTheme();
  const themeLabel = theme.label.replace(/^Blind Test /i, "");
  const monday = weekKey();
  const n = weeklyNumber();
  const playUrl = `${SITE}/jouer?mode=solo&theme=${encodeURIComponent(theme.id)}&daily=1&autostart=1`;

  const [emails, optout, scores, rooms, logs] = await Promise.all([
    confirmedUsers(db),
    optedOutIds(db),
    allRows<{ user_id: string; theme: string; created_at: string }>((a, b) => db.from("blindtest_scores").select("user_id, theme, created_at").gte("created_at", since).order("created_at", { ascending: false }).range(a, b)),
    allRows<{ players: { user_id?: string }[] | null; finished_at: string }>((a, b) => db.from("room_results").select("players, finished_at").gte("finished_at", since).order("finished_at", { ascending: false }).range(a, b), 5000),
    allRows<{ user_id: string; kind: string; sent_at: string }>((a, b) => db.from("email_log").select("user_id, kind, sent_at").like("kind", "auto:%").gte("sent_at", new Date(now - 60 * DAY).toISOString()).range(a, b)),
  ]);

  // Dernière activité par joueur (solo + salons), et qui a déjà joué le défi en cours
  const last = new Map<string, number>();
  const playedChallenge = new Set<string>();
  const mondayMs = new Date(`${monday}T00:00:00+01:00`).getTime() - 2 * 3600_000; // marge heure d'été
  for (const s of scores) {
    const t = new Date(s.created_at).getTime();
    if (t > (last.get(s.user_id) ?? 0)) last.set(s.user_id, t);
    if (s.theme === theme.id && t >= mondayMs) playedChallenge.add(s.user_id);
  }
  for (const r of rooms) {
    const t = new Date(r.finished_at).getTime();
    for (const p of r.players ?? []) if (p.user_id && t > (last.get(p.user_id) ?? 0)) last.set(p.user_id, t);
  }
  const challengers = playedChallenge.size;

  // Journal : dernier mail automatique reçu, et clés déjà envoyées
  const lastAuto = new Map<string, number>();
  const sentKinds = new Set<string>();
  for (const l of logs) {
    const t = new Date(l.sent_at).getTime();
    if (t > (lastAuto.get(l.user_id) ?? 0)) lastAuto.set(l.user_id, t);
    sentKinds.add(`${l.user_id}|${l.kind}`);
  }
  const eligible = (id: string) => emails.has(id) && !optout.has(id) && now - (lastAuto.get(id) ?? 0) > 6 * DAY;

  type Job = { id: string; kind: string; subject: string; body: string; style: "plain" | "branded" };
  const jobs: Job[] = [];

  // 1. Reviens jouer — les plus récemment partis d'abord (ce sont eux qui reviennent le mieux)
  const lapsed = [...last.entries()].filter(([id, t]) => now - t >= 10 * DAY && now - t <= 45 * DAY && eligible(id)).sort((a, b) => b[1] - a[1]);
  for (const [id, t] of lapsed) {
    const kind = `auto:winback:${new Date(t).toISOString().slice(0, 10)}`;
    if (sentKinds.has(`${id}|${kind}`)) continue;
    const days = Math.round((now - t) / DAY);
    jobs.push({
      id, kind, style: "plain",
      subject: `Le défi de la semaine : ${themeLabel}`,
      body: `Salut,

Ça fait ${days} jours qu'on ne t'a pas vu sur le blind test. Le défi de cette semaine, c'est « ${themeLabel} » : 10 extraits, le même thème pour tout le monde jusqu'à dimanche${challengers >= 5 ? `, et ${challengers} joueurs l'ont déjà tenté` : ""}.

Une partie prend deux minutes :

> Jouer le défi|${playUrl}

Et si tu veux jouer avec tes potes, crée un salon et envoie-leur le code, ça marche sur n'importe quel téléphone.

${SIGN}`,
    });
    if (jobs.length >= 15) break;
  }

  // 2. Défi de la semaine — lundi à mercredi (heure de Paris), aux actifs qui ne l'ont pas joué
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", weekday: "short" }).format(new Date());
  if (["Mon", "Tue", "Wed"].includes(weekday)) {
    const kind = `auto:weekly:${n}`;
    const active = [...last.entries()].filter(([id, t]) => now - t < 10 * DAY && eligible(id) && !playedChallenge.has(id) && !sentKinds.has(`${id}|${kind}`)).sort((a, b) => b[1] - a[1]);
    const queued = new Set(jobs.map((j) => j.id));
    for (const [id] of active) {
      if (queued.has(id)) continue;
      jobs.push({
        id, kind, style: "plain",
        subject: `Défi #${n} : ${themeLabel}`,
        body: `Salut,

Nouveau défi de la semaine : « ${themeLabel} ».

${theme.text}. 10 extraits, le même thème pour tout le monde, et ton meilleur score compte au classement jusqu'à dimanche soir.${challengers >= 5 ? `\n\n${challengers} joueurs l'ont déjà joué.` : ""}

> Jouer le défi #${n}|${playUrl}

Tu peux aussi le lancer en salon avec tes potes : crée la partie, envoie le code.

${SIGN}`,
      });
      if (jobs.length >= CAP) break;
    }
  }

  let sent = 0;
  const byKind: Record<string, number> = {};
  for (const j of jobs.slice(0, CAP)) {
    const r = await sendEmail(emails.get(j.id)!, j.subject, j.body, j.style, unsubUrl(j.id));
    if (r.ok) {
      sent++;
      const k = j.kind.split(":").slice(0, 2).join(":");
      byKind[k] = (byKind[k] ?? 0) + 1;
      await db.from("email_log").upsert({ user_id: j.id, kind: j.kind }, { onConflict: "user_id,kind", ignoreDuplicates: true });
    } else if (/429|rate/i.test(r.error ?? "")) break;
    await new Promise((res) => setTimeout(res, 550));
  }
  return NextResponse.json({ ok: true, sent, byKind, queued: jobs.length });
}
