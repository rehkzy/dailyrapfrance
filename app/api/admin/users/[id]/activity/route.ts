import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, adminClient } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/*
 * GET /api/admin/users/[id]/activity — vue détaillée d'un joueur pour le back-office :
 *  - présence en ligne (dernière activité de moins d'1 minute)
 *  - salon en cours + coéquipiers, s'il est en train de jouer
 *  - historique des 50 derniers événements (pages vues, clics réseaux, partages...)
 *  - compteurs agrégés (pages vues, clics Instagram, partages)
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  const { id } = await params;
  const db = adminClient();

  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const head = (type: string) => db.from("user_events").select("id", { count: "exact", head: true }).eq("user_id", id).eq("event_type", type);
  const [{ data: profile }, { data: events }, { data: beats }, pv, ig, sh, { data: myRooms }, { data: results }] = await Promise.all([
    db.from("profiles").select("id, display_name, username, last_seen_at").eq("id", id).maybeSingle(),
    // Le parcours : tout sauf les signaux de présence (un toutes les 25 s, ils noyaient le reste).
    db.from("user_events").select("event_type, path, meta, created_at").eq("user_id", id).neq("event_type", "heartbeat").order("created_at", { ascending: false }).limit(80),
    // Les signaux de présence servent à reconstituer les visites : « sur /jouer de 02:49 à 02:55 ».
    db.from("user_events").select("path, created_at").eq("user_id", id).eq("event_type", "heartbeat").gte("created_at", weekAgo).order("created_at", { ascending: false }).limit(3000),
    head("page_view"), head("click_instagram"), head("share"),
    // Salons où il se trouve encore (en attente ou en partie), avec les autres joueurs.
    db.from("room_players").select("room_id, spectator, rooms(id, code, theme, status, current_round, rounds, created_at)").eq("user_id", id),
    // Parties en salon terminées (gardées même après le ménage des salons).
    db.from("room_results").select("code, theme, rounds, players, winner_ids, finished_at").contains("players", [{ user_id: id }]).order("finished_at", { ascending: false }).limit(20),
  ]);

  type RoomJoin = { id: string; code: string; theme: string; status: string; current_round: number; rounds: number; created_at: string; is_party?: boolean | null };
  const live = (myRooms ?? []).map((r) => (Array.isArray(r.rooms) ? r.rooms[0] : r.rooms) as RoomJoin | null).filter((r): r is RoomJoin => !!r);
  const liveIds = live.map((r) => r.id);
  const { data: mates } = liveIds.length ? await db.from("room_players").select("room_id, user_id, display_name").in("room_id", liveIds) : { data: [] as { room_id: string; user_id: string; display_name: string }[] };
  const matesOf = (roomId: string) => (mates ?? []).filter((m) => m.room_id === roomId && m.user_id !== id).map((m) => m.display_name);
  const current = live.find((r) => r.status !== "finished") ?? null;

  // Visites : on regroupe les signaux de présence espacés de moins de 3 minutes.
  const visits: { from: string; to: string; path: string | null; minutes: number }[] = [];
  const asc = [...(beats ?? [])].reverse();
  for (const b of asc) {
    const last = visits[visits.length - 1];
    if (last && new Date(b.created_at).getTime() - new Date(last.to).getTime() < 180_000 && last.path === b.path) last.to = b.created_at;
    else visits.push({ from: b.created_at, to: b.created_at, path: b.path, minutes: 0 });
  }
  for (const v of visits) v.minutes = Math.max(1, Math.round((new Date(v.to).getTime() - new Date(v.from).getTime()) / 60_000));

  const lastSeenAt = profile?.last_seen_at ?? null;
  const isOnline = lastSeenAt ? Date.now() - new Date(lastSeenAt).getTime() < 130_000 : false;

  return NextResponse.json({
    isOnline,
    lastSeenAt,
    currentRoom: current ? { code: current.code, theme: current.theme, players: matesOf(current.id) } : null,
    events: events ?? [],
    counts: { pageViews: pv.count ?? 0, instagramClicks: ig.count ?? 0, shares: sh.count ?? 0 },
    visits: visits.reverse().slice(0, 30),
    rooms: [
      ...live.map((r) => ({ code: r.code, theme: r.theme, state: r.status === "finished" ? "finished" : r.status === "playing" ? "playing" : "lobby", round: r.current_round + 1, rounds: r.rounds, at: r.created_at, with: matesOf(r.id), score: null as number | null, won: null as boolean | null })),
      ...(results ?? []).filter((r) => !live.some((l) => l.code === r.code && l.status === "finished")).map((r) => {
        const pl = (r.players ?? []) as { user_id?: string; name?: string; score?: number }[];
        return { code: r.code as string, theme: r.theme as string, state: "finished", round: r.rounds as number, rounds: r.rounds as number, at: r.finished_at as string, with: pl.filter((x) => x.user_id !== id).map((x) => x.name ?? "?"), score: pl.find((x) => x.user_id === id)?.score ?? null, won: ((r.winner_ids ?? []) as string[]).includes(id) };
      }),
    ],
  });
}
