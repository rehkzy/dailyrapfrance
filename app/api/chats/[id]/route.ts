import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/adminAuth";
import { chatInfo, chatsReady, currentUserId, friendIdsOf, markChatRead, membership, postMessage, sysBody, MAX_GROUP } from "@/lib/chatServer";

export const dynamic = "force-dynamic";

const isId = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/.test(s);

async function gate(id: string) {
  const me = await currentUserId();
  if (!me) return { fail: NextResponse.json({ error: "not_authenticated" }, { status: 401 }) };
  if (!isId(id) || !(await chatsReady())) return { fail: NextResponse.json({ error: "not_found" }, { status: 404 }) };
  const db = adminClient();
  const mem = await membership(db, id, me);
  if (!mem) return { fail: NextResponse.json({ error: "not_member" }, { status: 403 }) };
  return { me, db, role: mem.role };
}

/** GET /api/chats/<id>?after=<id du dernier message connu> — infos, membres, messages. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await gate(id);
  if ("fail" in g) return g.fail;
  const after = parseInt(req.nextUrl.searchParams.get("after") ?? "", 10);
  let q = g.db.from("chat_messages").select("id,chat_id,sender_id,body,created_at").eq("chat_id", id).order("id", { ascending: false }).limit(300);
  if (Number.isFinite(after)) q = q.gt("id", after);
  const [info, { data: rows }] = await Promise.all([chatInfo(g.db, id), q]);
  return NextResponse.json({ chat: info, messages: (rows ?? []).reverse() });
}

/**
 * POST /api/chats/<id> — { action }
 *   send   { body }      envoyer un message
 *   read                 marquer la conversation lue
 *   rename { title }     renommer le groupe (admin)
 *   add    { userIds }   ajouter des amis au groupe
 *   remove { userId }    retirer un membre (admin)
 *   leave                quitter le groupe
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await gate(id);
  if ("fail" in g) return g.fail;
  const { me, db } = g;
  const body = (await req.json().catch(() => null)) as { action?: string; body?: string; title?: string; userIds?: string[]; userId?: string } | null;
  const nameOf = async (uid: string) => { const { data } = await db.from("profiles").select("display_name,username").eq("id", uid).maybeSingle(); return data?.display_name ?? data?.username ?? "Un pote"; };

  if (body?.action === "send") {
    const text = typeof body.body === "string" ? body.body.trim().slice(0, 6000) : "";
    if (!text) return NextResponse.json({ error: "empty" }, { status: 400 });
    if (text.startsWith('{"k":"sys"')) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    // Garde-fou anti-flood : 20 messages par 10 secondes au plus.
    const { count } = await db.from("chat_messages").select("id", { count: "exact", head: true }).eq("sender_id", me).gt("created_at", new Date(Date.now() - 10_000).toISOString());
    if ((count ?? 0) >= 20) return NextResponse.json({ error: "too_fast" }, { status: 429 });
    const msg = await postMessage(db, id, me, text);
    if (!msg) return NextResponse.json({ error: "db" }, { status: 500 });
    return NextResponse.json({ message: msg });
  }

  if (body?.action === "read") {
    await markChatRead(db, id, me);
    return NextResponse.json({ ok: true });
  }

  const { data: chat } = await db.from("chats").select("kind,title").eq("id", id).maybeSingle();
  if (!chat || chat.kind !== "group") return NextResponse.json({ error: "not_group" }, { status: 400 });

  if (body?.action === "rename") {
    if (g.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const title = (body.title ?? "").trim().slice(0, 40);
    if (!title) return NextResponse.json({ error: "title" }, { status: 400 });
    await db.from("chats").update({ title }).eq("id", id);
    await postMessage(db, id, me, sysBody(`${await nameOf(me)} a renommé le groupe en « ${title} »`), { silent: true });
    return NextResponse.json({ ok: true });
  }

  if (body?.action === "add") {
    const wanted = [...new Set((body.userIds ?? []).filter(isId))];
    const [friends, { data: cur }] = await Promise.all([friendIdsOf(db, me), db.from("chat_members").select("user_id").eq("chat_id", id)]);
    const have = new Set((cur ?? []).map((m) => m.user_id as string));
    const add = wanted.filter((u) => friends.has(u) && !have.has(u));
    if (!add.length) return NextResponse.json({ error: "nobody" }, { status: 400 });
    if (have.size + add.length > MAX_GROUP) return NextResponse.json({ error: "too_many" }, { status: 400 });
    const { error: addErr } = await db.from("chat_members").insert(add.map((user_id) => ({ chat_id: id, user_id, role: "member" })));
    if (addErr) { console.error("[chat] ajout de membres —", addErr.message); return NextResponse.json({ error: "db" }, { status: 500 }); }
    const names = await Promise.all(add.map(nameOf));
    await postMessage(db, id, me, sysBody(`${await nameOf(me)} a ajouté ${names.join(", ")}`), { silent: true, notifyOnly: add });
    return NextResponse.json({ ok: true, added: add.length });
  }

  if (body?.action === "remove") {
    if (g.role !== "admin" || !isId(body.userId) || body.userId === me) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const who = await nameOf(body.userId);
    await db.from("chat_members").delete().eq("chat_id", id).eq("user_id", body.userId);
    await postMessage(db, id, me, sysBody(`${await nameOf(me)} a retiré ${who}`), { silent: true });
    return NextResponse.json({ ok: true });
  }

  if (body?.action === "leave") {
    const who = await nameOf(me);
    await db.from("chat_members").delete().eq("chat_id", id).eq("user_id", me);
    const { data: left } = await db.from("chat_members").select("user_id,role,joined_at").eq("chat_id", id).order("joined_at");
    if (!left?.length) { await db.from("chats").delete().eq("id", id); return NextResponse.json({ ok: true }); }
    // Plus d'admin : le plus ancien membre le devient.
    if (!left.some((m) => m.role === "admin")) await db.from("chat_members").update({ role: "admin" }).eq("chat_id", id).eq("user_id", left[0].user_id);
    await postMessage(db, id, null, sysBody(`${who} a quitté le groupe`), { silent: true });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "bad_request" }, { status: 400 });
}
