import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/adminAuth";
import { chatsReady, currentUserId, ensureDm, friendIdsOf, postMessage, sysBody, MAX_GROUP, type ChatLite } from "@/lib/chatServer";

export const dynamic = "force-dynamic";

const ts = (s: string | null | undefined) => (s ? new Date(s).getTime() : 0);

/*
 * GET  /api/chats — mes conversations : membres, dernier message, non-lus.
 * POST /api/chats — { kind: "dm", userId } retrouve/crée la conversation avec un ami ;
 *                   { kind: "group", title, memberIds } crée un groupe (amis seulement).
 */
export async function GET() {
  const me = await currentUserId();
  if (!me) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  if (!(await chatsReady())) return NextResponse.json({ setup: true, chats: [] });
  const db = adminClient();
  const { data: mine } = await db.from("chat_members").select("chat_id,last_read_at").eq("user_id", me).limit(300);
  const ids = (mine ?? []).map((m) => m.chat_id as string);
  if (!ids.length) return NextResponse.json({ chats: [] });
  const readAt = new Map((mine ?? []).map((m) => [m.chat_id as string, m.last_read_at as string]));
  const [{ data: chats }, { data: members }] = await Promise.all([
    db.from("chats").select("id,kind,title,last_message_at,last_message,last_sender").in("id", ids).order("last_message_at", { ascending: false }),
    db.from("chat_members").select("chat_id,user_id,last_read_at").in("chat_id", ids).limit(5000),
  ]);
  const userIds = [...new Set((members ?? []).map((m) => m.user_id as string))];
  const { data: profiles } = await db.from("profiles").select("id,username,display_name,avatar_url,verified,last_seen_at").in("id", userIds);
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p as ChatLite]));

  // Non-lus : seulement pour les conversations dont le dernier message est plus récent que ma lecture.
  const stale = (chats ?? []).filter((c) => c.last_message && c.last_sender !== me && ts(c.last_message_at) > ts(readAt.get(c.id)));
  const counts = new Map<string, number>();
  await Promise.all(stale.slice(0, 40).map(async (c) => {
    const { count } = await db.from("chat_messages").select("id", { count: "exact", head: true }).eq("chat_id", c.id).neq("sender_id", me).gt("created_at", readAt.get(c.id) ?? "1970-01-01");
    counts.set(c.id, count ?? 1);
  }));

  const out = (chats ?? []).filter((c) => c.kind === "group" || c.last_message).map((c) => {
    const mem = (members ?? []).filter((m) => m.chat_id === c.id);
    const others = mem.filter((m) => m.user_id !== me);
    return {
      id: c.id, kind: c.kind, title: c.title,
      members: mem.map((m) => byId.get(m.user_id as string)).filter(Boolean),
      last: c.last_message ? { body: c.last_message, at: c.last_message_at, from: c.last_sender, seen: c.last_sender === me && others.length > 0 && others.every((m) => ts(m.last_read_at as string) >= ts(c.last_message_at)) } : null,
      at: c.last_message_at,
      unread: counts.get(c.id) ?? 0,
    };
  });
  return NextResponse.json({ chats: out });
}

export async function POST(req: NextRequest) {
  const me = await currentUserId();
  if (!me) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  if (!(await chatsReady())) return NextResponse.json({ error: "setup" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { kind?: string; userId?: string; title?: string; memberIds?: string[] } | null;
  const db = adminClient();
  const isId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/.test(s);

  if (body?.kind === "dm") {
    if (!isId(body.userId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    const r = await ensureDm(db, me, body.userId);
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.error === "not_friends" ? 403 : 400 });
    return NextResponse.json({ id: r.id });
  }

  if (body?.kind === "group") {
    const title = (body.title ?? "").trim().slice(0, 40);
    const wanted = [...new Set((body.memberIds ?? []).filter(isId))].filter((id) => id !== me);
    if (!title) return NextResponse.json({ error: "title" }, { status: 400 });
    if (wanted.length < 2) return NextResponse.json({ error: "too_few" }, { status: 400 });
    if (wanted.length + 1 > MAX_GROUP) return NextResponse.json({ error: "too_many" }, { status: 400 });
    const friends = await friendIdsOf(db, me);
    if (!wanted.every((id) => friends.has(id))) return NextResponse.json({ error: "not_friends" }, { status: 403 });
    const { data: chat, error } = await db.from("chats").insert({ kind: "group", title, created_by: me }).select("id").single();
    if (error || !chat) return NextResponse.json({ error: "db" }, { status: 500 });
    // Toutes les lignes portent le rôle : dans un envoi groupé, une colonne absente d'une ligne
    // vaut NULL (pas la valeur par défaut) et faisait échouer tout l'ajout des membres.
    const { error: memErr } = await db.from("chat_members").insert([{ chat_id: chat.id, user_id: me, role: "admin" }, ...wanted.map((user_id) => ({ chat_id: chat.id, user_id, role: "member" }))]);
    if (memErr) {
      console.error("[chat] création de groupe —", memErr.message);
      await db.from("chats").delete().eq("id", chat.id);
      return NextResponse.json({ error: "db" }, { status: 500 });
    }
    // Ménage : groupes restés sans aucun membre après une création ratée.
    const { data: mineGroups } = await db.from("chats").select("id").eq("kind", "group").eq("created_by", me).neq("id", chat.id).limit(50);
    if (mineGroups?.length) {
      const { data: withMembers } = await db.from("chat_members").select("chat_id").in("chat_id", mineGroups.map((g) => g.id as string));
      const alive = new Set((withMembers ?? []).map((m) => m.chat_id as string));
      const dead = mineGroups.map((g) => g.id as string).filter((id) => !alive.has(id));
      if (dead.length) await db.from("chats").delete().in("id", dead);
    }
    const { data: p } = await db.from("profiles").select("display_name,username").eq("id", me).maybeSingle();
    await postMessage(db, chat.id, me, sysBody(`${p?.display_name ?? p?.username ?? "Un pote"} a créé le groupe « ${title} »`));
    return NextResponse.json({ id: chat.id });
  }
  return NextResponse.json({ error: "bad_request" }, { status: 400 });
}
