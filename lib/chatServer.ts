import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "@/lib/adminAuth";
import { createClient } from "@/lib/supabase/server";
import { notify } from "@/lib/notify";
import { sendPushToUsers } from "@/lib/push";
import { previewOf, parsePayload } from "@/lib/dm";

/*
 * Messagerie v2 — côté serveur. Les tables (chats, chat_members, chat_messages) ne sont
 * écrites que d'ici, avec la clé service, après vérification de qui parle et à qui.
 */
export type ChatLite = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; verified?: boolean | null; last_seen_at?: string | null };
export type ChatMember = ChatLite & { role: string; last_read_at: string };
export type ChatInfo = { id: string; kind: "dm" | "group"; title: string | null; members: ChatMember[] };
export type ChatMessage = { id: number; chat_id: string; sender_id: string | null; body: string; created_at: string };

export const MAX_GROUP = 30;
const PROFILE = "id,username,display_name,avatar_url,verified,last_seen_at";

export async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user && !user.is_anonymous ? user.id : null;
}

/** Les tables v2 existent-elles ? (tant que la migration n'est pas passée, on garde l'ancienne messagerie) */
let readyCache: { at: number; ok: boolean } | null = null;
export async function chatsReady(): Promise<boolean> {
  if (readyCache && (readyCache.ok || Date.now() - readyCache.at < 30_000)) return readyCache.ok;
  const { error } = await adminClient().from("chats").select("id").limit(1);
  readyCache = { at: Date.now(), ok: !error };
  return !error;
}

export async function areFriends(db: SupabaseClient, a: string, b: string): Promise<boolean> {
  const { data } = await db.from("friendships").select("id").eq("status", "accepted").or(`and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a})`).limit(1);
  return !!data?.length;
}

export async function friendIdsOf(db: SupabaseClient, me: string): Promise<Set<string>> {
  const { data } = await db.from("friendships").select("requester_id,addressee_id").eq("status", "accepted").or(`requester_id.eq.${me},addressee_id.eq.${me}`).limit(2000);
  return new Set((data ?? []).map((r) => (r.requester_id === me ? r.addressee_id : r.requester_id) as string));
}

export async function membership(db: SupabaseClient, chatId: string, userId: string): Promise<{ role: string } | null> {
  const { data } = await db.from("chat_members").select("role").eq("chat_id", chatId).eq("user_id", userId).maybeSingle();
  return data ?? null;
}

export async function chatInfo(db: SupabaseClient, chatId: string): Promise<ChatInfo | null> {
  const [{ data: chat }, { data: mem }] = await Promise.all([
    db.from("chats").select("id,kind,title").eq("id", chatId).maybeSingle(),
    db.from("chat_members").select("user_id,role,last_read_at,joined_at").eq("chat_id", chatId).order("joined_at"),
  ]);
  if (!chat) return null;
  const ids = (mem ?? []).map((m) => m.user_id as string);
  const { data: profiles } = ids.length ? await db.from("profiles").select(PROFILE).in("id", ids) : { data: [] };
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p as ChatLite]));
  const members = (mem ?? []).map((m) => ({ ...(byId.get(m.user_id) ?? { id: m.user_id, username: null, display_name: null, avatar_url: null }), role: m.role as string, last_read_at: m.last_read_at as string }));
  return { id: chat.id, kind: chat.kind, title: chat.title, members };
}

/** Conversation à deux : la retrouve, ou la crée si les deux sont amis. */
export async function ensureDm(db: SupabaseClient, me: string, peer: string): Promise<{ id: string } | { error: "self" | "not_friends" | "db" }> {
  if (me === peer) return { error: "self" };
  const dm_key = [me, peer].sort().join("|");
  const { data: found } = await db.from("chats").select("id").eq("dm_key", dm_key).maybeSingle();
  if (found) return { id: found.id };
  if (!(await areFriends(db, me, peer))) return { error: "not_friends" };
  const { data: made, error } = await db.from("chats").insert({ kind: "dm", dm_key, created_by: me }).select("id").single();
  if (error || !made) {
    // Créée au même instant par l'autre : on la relit.
    const { data: again } = await db.from("chats").select("id").eq("dm_key", dm_key).maybeSingle();
    return again ? { id: again.id } : { error: "db" };
  }
  const { error: memErr } = await db.from("chat_members").insert([{ chat_id: made.id, user_id: me, role: "member" }, { chat_id: made.id, user_id: peer, role: "member" }]);
  if (memErr) { console.error("[chat] création de conversation —", memErr.message); await db.from("chats").delete().eq("id", made.id); return { error: "db" }; }
  return { id: made.id };
}

/** Texte court d'aperçu, pour l'inbox et les notifications. */
export function chatPreview(body: string): string {
  const p = parsePayload(body);
  if (p && (p as { k: string }).k === "sys") return (p as unknown as { t: string }).t;
  return previewOf(body).slice(0, 140);
}

/**
 * Enregistre un message, met à jour la conversation et prévient les autres membres
 * (cloche + notification push). Les réactions et les votes ne notifient pas.
 */
export async function postMessage(db: SupabaseClient, chatId: string, senderId: string | null, body: string, opts: { silent?: boolean; notifyOnly?: string[] } = {}): Promise<ChatMessage | null> {
  const { data: msg, error } = await db.from("chat_messages").insert({ chat_id: chatId, sender_id: senderId, body }).select("id,chat_id,sender_id,body,created_at").single();
  if (error || !msg) { console.error("[chat] envoi —", error?.message); return null; }
  const p = parsePayload(body) as { k?: string } | null;
  const quiet = opts.silent || p?.k === "react" || p?.k === "vote";
  const updates: Promise<unknown>[] = [];
  if (!quiet || p?.k === "sys") updates.push(Promise.resolve(db.from("chats").update({ last_message_at: msg.created_at, last_message: body.slice(0, 600), last_sender: senderId }).eq("id", chatId)));
  if (senderId) updates.push(Promise.resolve(db.from("chat_members").update({ last_read_at: msg.created_at }).eq("chat_id", chatId).eq("user_id", senderId)));
  await Promise.all(updates);
  // Une invitation en salon est déjà annoncée par /api/rooms/invite : pas de doublon.
  if (opts.notifyOnly?.length && senderId) void announce(db, msg as ChatMessage, opts.notifyOnly).catch((e) => console.error("[chat] notif —", e));
  else if (!quiet && senderId && p?.k !== "invite") void announce(db, msg as ChatMessage).catch((e) => console.error("[chat] notif —", e));
  return msg as ChatMessage;
}

async function announce(db: SupabaseClient, msg: ChatMessage, only?: string[]) {
  const [{ data: chat }, { data: mem }, { data: sender }] = await Promise.all([
    db.from("chats").select("kind,title").eq("id", msg.chat_id).maybeSingle(),
    db.from("chat_members").select("user_id").eq("chat_id", msg.chat_id),
    db.from("profiles").select("display_name,username").eq("id", msg.sender_id!).maybeSingle(),
  ]);
  const others = (mem ?? []).map((m) => m.user_id as string).filter((id) => id !== msg.sender_id && (!only || only.includes(id)));
  if (!others.length || !chat) return;
  const who = sender?.display_name ?? sender?.username ?? "Un pote";
  const preview = chatPreview(msg.body);
  const title = chat.kind === "group" ? (chat.title ?? "Groupe") : who;
  const isSys = msg.body.startsWith('{"k":"sys"');
  const text = chat.kind === "group" && !isSys ? `${who} : ${preview}` : preview;
  const url = `/messages/c/${msg.chat_id}`;
  const dedupe = `chat:${msg.chat_id}`;
  // Une seule ligne non lue par conversation dans la cloche : on remplace la précédente.
  await db.from("notifications").delete().eq("dedupe", dedupe).in("user_id", others);
  await notify(others, { kind: "message", title, body: text, url, actorId: msg.sender_id, dedupe });
  await sendPushToUsers(others, { title, body: text, url, tag: dedupe });
}

/** L'utilisateur a lu la conversation : curseur de lecture + retrait de la ligne dans la cloche. */
export async function markChatRead(db: SupabaseClient, chatId: string, userId: string) {
  await Promise.all([
    db.from("chat_members").update({ last_read_at: new Date().toISOString() }).eq("chat_id", chatId).eq("user_id", userId),
    db.from("notifications").delete().eq("user_id", userId).eq("dedupe", `chat:${chatId}`),
  ]);
}

export const sysBody = (t: string) => JSON.stringify({ k: "sys", t });
