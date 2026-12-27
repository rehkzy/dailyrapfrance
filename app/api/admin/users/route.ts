import { NextRequest, NextResponse } from "next/server";
import { notify } from "@/lib/notify";
import { sendPushToUsers } from "@/lib/push";
import { sendEmail, emailConfigured } from "@/lib/email";
import { optedOutIds, unsubUrl } from "@/lib/emailPrefs";
import { REFERRAL_CONTEST } from "@/lib/referral";
import { requireAdmin, adminClient, adminEmails } from "@/lib/adminAuth";
import { selectAll } from "@/lib/dbAll";

export const dynamic = "force-dynamic";

/*
 * GET /api/admin/users?q=&filter=&page=&sort=
 * Tous les comptes (auth.users + profils + nb de parties), recherche et filtres SUR TOUT LE
 * MONDE — avant, la recherche ne regardait que la page courante de 50 comptes, d'où des
 * joueurs introuvables. On lit auth.users par pages de 1000 (cache 30 s en mémoire).
 *   filter : verification (demandes en attente) · verified · online · admins · new7d
 *   sort   : created (défaut) · lastSeen · lastGame · games · name
 */
export type AdminUserRow = {
  id: string; email: string; provider: string; createdAt: string; lastSignInAt: string | null;
  displayName: string | null; username: string | null; avatarUrl: string | null;
  /** Total des parties terminées : solo (scores enregistrés) + salons en ligne / soirées + entre potes sur un même téléphone. */
  games: number; soloGames: number; onlineGames: number; localGames: number; lastGameAt: string | null;
  /** Parties lancées puis quittées avant la fin (aucune partie comptée). */
  unfinishedGames: number;
  /** Parties solo allées jusqu'au bout mais dont le score n'a pas été enregistré : ne devrait pas arriver. */
  unsavedSolo: number;
  isOnline: boolean; lastSeenAt: string | null; verified: boolean; verificationRequestedAt: string | null;
  isAdmin: boolean; referrals: number; customs: number;
};

let cache: { at: number; rows: AdminUserRow[] } | null = null;

async function loadAll(): Promise<AdminUserRow[]> {
  if (cache && Date.now() - cache.at < 30_000) return cache.rows;
  const db = adminClient();
  const authUsers: { id: string; email?: string; created_at: string; last_sign_in_at?: string | null; app_metadata?: { provider?: string }; user_metadata?: { full_name?: string } }[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    authUsers.push(...data.users);
    if (data.users.length < 1000) break;
  }
  // Tout est lu par pages : un select simple est plafonné à 1000 lignes, ce qui faisait
  // disparaître les parties (et les profils) les plus récents dès que le site a grossi.
  type P = { id: string; display_name: string | null; username: string | null; avatar_url: string | null; last_seen_at: string | null; verified: boolean | null; verification_requested_at: string | null };
  type Ev = { user_id: string; event_type: string; meta: { mode?: string } | null; created_at: string };
  const [profiles, scores, refs, customs, results, gameEvents] = await Promise.all([
    selectAll<P>(() => db.from("profiles").select("id, display_name, username, avatar_url, last_seen_at, verified, verification_requested_at").order("id")),
    selectAll<{ user_id: string; created_at: string }>(() => db.from("blindtest_scores").select("user_id, created_at").order("created_at").order("id")),
    selectAll<{ referrer_id: string }>(() => db.from("referrals").select("referrer_id").order("id")),
    selectAll<{ user_id: string }>(() => db.from("custom_blindtests").select("user_id").order("id")),
    // Parties en salon (en ligne, matchmaking, soirée TV) : une ligne par partie terminée.
    selectAll<{ players: { user_id?: string | null }[] | null; finished_at: string }>(() => db.from("room_results").select("players, finished_at").order("finished_at").order("room_id")).catch(() => []),
    // Parcours de jeu (partie lancée / terminée), tous modes : sert à compter l'entre-potes et les abandons.
    selectAll<Ev>(() => db.from("user_events").select("user_id, event_type, meta, created_at").in("event_type", ["game_start", "game_end"]).order("created_at").order("id")).catch(() => [] as Ev[]),
  ]);
  const onlineGames = new Map<string, number>(), lastGame = new Map<string, string>();
  const seen = (id: string, at: string) => { const cur = lastGame.get(id); if (!cur || at > cur) lastGame.set(id, at); };
  for (const s of scores) if (s.user_id) seen(s.user_id, s.created_at);
  for (const r of results) for (const pl of r.players ?? []) {
    if (!pl?.user_id) continue;
    onlineGames.set(pl.user_id, (onlineGames.get(pl.user_id) ?? 0) + 1);
    seen(pl.user_id, r.finished_at);
  }
  // Le suivi « partie lancée / terminée » est plus récent que les scores : on ne compare que depuis le premier événement du joueur.
  const starts = new Map<string, number>(), ends = new Map<string, number>(), localEnds = new Map<string, number>(), soloEnds = new Map<string, number>(), firstEnd = new Map<string, string>();
  const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const e of gameEvents) {
    if (!e.user_id) continue;
    if (e.event_type === "game_start") { bump(starts, e.user_id); continue; }
    bump(ends, e.user_id);
    if (!firstEnd.has(e.user_id)) firstEnd.set(e.user_id, e.created_at);
    if (e.meta?.mode === "local") { bump(localEnds, e.user_id); seen(e.user_id, e.created_at); }
    else if (e.meta?.mode === "solo") bump(soloEnds, e.user_id);
  }
  const savedSince = new Map<string, number>();
  for (const sc of scores) { const f = sc.user_id && firstEnd.get(sc.user_id); if (f && sc.created_at >= new Date(new Date(f).getTime() - 60_000).toISOString()) bump(savedSince, sc.user_id); }
  const count = (rows: { [k: string]: unknown }[] | null, key: string) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) { const k = r[key] as string; m.set(k, (m.get(k) ?? 0) + 1); }
    return m;
  };
  const games = count(scores, "user_id"), referrals = count(refs, "referrer_id"), customsBy = count(customs, "user_id");
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const admins = new Set(adminEmails());
  const now = Date.now();
  const rows: AdminUserRow[] = authUsers.map((u) => {
    const p = profileById.get(u.id);
    const lastSeenAt = p?.last_seen_at ?? null;
    return {
      id: u.id,
      email: u.email ?? "",
      provider: u.app_metadata?.provider ?? "email",
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      displayName: p?.display_name ?? u.user_metadata?.full_name ?? null,
      username: p?.username ?? null,
      avatarUrl: p?.avatar_url ?? null,
      games: (games.get(u.id) ?? 0) + (onlineGames.get(u.id) ?? 0) + (localEnds.get(u.id) ?? 0),
      soloGames: games.get(u.id) ?? 0,
      onlineGames: onlineGames.get(u.id) ?? 0,
      localGames: localEnds.get(u.id) ?? 0,
      unfinishedGames: Math.max(0, (starts.get(u.id) ?? 0) - (ends.get(u.id) ?? 0)),
      unsavedSolo: Math.max(0, (soloEnds.get(u.id) ?? 0) - (savedSince.get(u.id) ?? 0)),
      lastGameAt: lastGame.get(u.id) ?? null,
      isOnline: lastSeenAt ? now - new Date(lastSeenAt).getTime() < 130_000 : false,
      lastSeenAt,
      verified: !!p?.verified,
      verificationRequestedAt: p?.verification_requested_at ?? null,
      isAdmin: !!u.email && admins.has(u.email.toLowerCase()),
      referrals: referrals.get(u.id) ?? 0,
      customs: customsBy.get(u.id) ?? 0,
    };
  });
  cache = { at: Date.now(), rows };
  return rows;
}

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const filter = sp.get("filter") ?? "";
  const sort = sp.get("sort") ?? "created";
  const page = Math.max(1, parseInt(sp.get("page") ?? "1", 10) || 1);
  const perPage = 50;

  let rows: AdminUserRow[];
  try { rows = await loadAll(); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }

  const week = Date.now() - 7 * 86_400_000;
  if (filter === "verification") rows = rows.filter((u) => u.verificationRequestedAt && !u.verified);
  else if (filter === "verified") rows = rows.filter((u) => u.verified);
  else if (filter === "online") rows = rows.filter((u) => u.isOnline);
  else if (filter === "admins") rows = rows.filter((u) => u.isAdmin);
  else if (filter === "new7d") rows = rows.filter((u) => new Date(u.createdAt).getTime() > week);
  if (q) rows = rows.filter((u) => u.email.toLowerCase().includes(q) || (u.displayName ?? "").toLowerCase().includes(q) || (u.username ?? "").toLowerCase().includes(q));

  rows = [...rows].sort((a, b) => {
    if (sort === "lastSeen") return (b.lastSeenAt ?? "").localeCompare(a.lastSeenAt ?? "");
    if (sort === "games") return b.games - a.games;
    if (sort === "lastGame") return (b.lastGameAt ?? "").localeCompare(a.lastGameAt ?? "");
    if (sort === "name") return (a.displayName ?? a.email).localeCompare(b.displayName ?? b.email, "fr");
    return b.createdAt.localeCompare(a.createdAt);
  });

  const total = rows.length;
  const users = rows.slice((page - 1) * perPage, page * perPage);
  return NextResponse.json({ users, page, perPage, total, hasMore: page * perPage < total, pendingVerification: (await loadAll()).filter((u) => u.verificationRequestedAt && !u.verified).length });
}

const CERT_KIND = "tx:certified";

async function thankCertified(userId: string, name: string | null): Promise<{ notif: boolean; email: string }> {
  const db = adminClient();
  await notify([userId], {
    kind: "system",
    title: "Tu es certifié",
    body: "Merci de jouer autant. Ton badge est visible partout — partage le jeu à tes potes.",
    url: "/parrainage",
    dedupe: "certified",
  });
  void sendPushToUsers([userId], { title: "Tu es certifié sur DailyRapFrance", body: "Merci de jouer autant. Ton badge est en ligne.", url: "/parrainage", tag: "certified" });

  if (!emailConfigured()) return { notif: true, email: "mailing non configuré" };
  const [{ data: logged }, optout, { data: authUser }] = await Promise.all([
    db.from("email_log").select("user_id").eq("user_id", userId).eq("kind", CERT_KIND).maybeSingle(),
    optedOutIds(db),
    db.auth.admin.getUserById(userId),
  ]);
  const to = authUser?.user?.email;
  if (logged) return { notif: true, email: "déjà envoyé" };
  if (optout.has(userId)) return { notif: true, email: "désinscrit des mails" };
  if (!to) return { notif: true, email: "pas d'adresse" };
  const first = (name ?? "").trim().split(/\s+/)[0];
  const r = await sendEmail(
    to,
    "Ton compte est certifié",
    `Salut${first ? ` ${first}` : ""},

Je viens de certifier ton compte sur DailyRapFrance. Tu fais partie des joueurs qui jouent le plus, et je voulais te remercier : le badge s'affiche maintenant à côté de ton nom, sur ton profil, dans les salons et au classement.

Si le jeu te plaît, le meilleur coup de main que tu puisses me donner, c'est de le faire découvrir à tes potes. Ton lien d'invitation est ici :

> Mon lien d'invitation|https://dailyrapfrance.best/parrainage

Chaque ami qui s'inscrit avec ton lien te donne une chance au tirage (${REFERRAL_CONTEST.short}).

Et si tu as une idée ou un truc qui t'agace dans le jeu, réponds directement à ce mail, je lis tout.

Florian
DailyRapFrance`,
    "plain",
    unsubUrl(userId)
  );
  if (r.ok) await db.from("email_log").upsert({ user_id: userId, kind: CERT_KIND }, { onConflict: "user_id,kind", ignoreDuplicates: true });
  return { notif: true, email: r.ok ? "envoyé" : r.error ?? "échec" };
}

// PATCH /api/admin/users { id, verified } — donne ou retire la certification.
export async function PATCH(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });
  const body = (await req.json().catch(() => null)) as { id?: string; verified?: boolean } | null;
  if (!body?.id || typeof body.verified !== "boolean") return NextResponse.json({ error: "id et verified requis" }, { status: 400 });
  const db = adminClient();
  const { data: before } = await db.from("profiles").select("verified, display_name").eq("id", body.id).maybeSingle();
  const { error } = await db.from("profiles").update({ verified: body.verified, ...(body.verified ? {} : { verification_requested_at: null }) }).eq("id", body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  cache = null;
  // Nouvelle certification : on remercie le joueur — fenêtre à sa prochaine visite (la
  // notification "certified" non lue l'ouvre, voir CertifiedWelcome), cloche, push et mail.
  // Une seule fois par compte, même si la certification est retirée puis redonnée.
  let thanked: { notif: boolean; email: string } | undefined;
  if (body.verified && !before?.verified) thanked = await thankCertified(body.id, (before?.display_name as string | null) ?? null).catch((e) => ({ notif: false, email: String(e) }));
  return NextResponse.json({ ok: true, thanked });
}

// DELETE /api/admin/users?id= — supprime un compte (cascade). Jamais un admin.
export async function DELETE(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id manquant" }, { status: 400 });
  const db = adminClient();
  const { data: target } = await db.auth.admin.getUserById(id);
  if (target?.user?.email && adminEmails().includes(target.user.email.toLowerCase())) {
    return NextResponse.json({ error: "Impossible de supprimer un compte admin." }, { status: 400 });
  }
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  cache = null;
  return NextResponse.json({ ok: true });
}
