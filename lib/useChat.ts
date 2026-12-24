"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/*
 * Messagerie v2, côté écran. Une conversation = un identifiant ; les messages sont lus et
 * écrits par /api/chats/<id> (le serveur vérifie l'appartenance et prévient les autres).
 * Trois filets pour ne jamais rater un message : le temps réel, une relecture toutes les
 * quelques secondes tant que l'écran est visible, et une relecture au retour sur l'onglet.
 */
export type Lite = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; verified?: boolean | null; last_seen_at?: string | null };
export type Member = Lite & { role: string; last_read_at: string };
export type ChatInfo = { id: string; kind: "dm" | "group"; title: string | null; members: Member[] };
export type DM = { id: number; msgId: string; from: string; peer: string; text: string | null; at: string; mine: boolean; read: boolean };
type Row = { id: number; chat_id: string; sender_id: string | null; body: string; created_at: string };

export type InboxItem = { id: string; kind: "dm" | "group"; title: string | null; members: Lite[]; last: { body: string; at: string; from: string | null; seen: boolean } | null; at: string; unread: number };

export async function fetchInbox(): Promise<{ chats: InboxItem[]; setup?: boolean } | null> {
  return fetch("/api/chats", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

export async function chatAction(chatId: string, action: string, extra: Record<string, unknown> = {}): Promise<{ ok: boolean; data: Record<string, unknown> | null }> {
  try {
    const r = await fetch(`/api/chats/${chatId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
    return { ok: r.ok, data: await r.json().catch(() => null) };
  } catch { return { ok: false, data: null }; }
}

/** Retrouve (ou crée) la conversation avec un ami et y envoie un message. */
export async function sendToFriend(userId: string, body: string): Promise<boolean> {
  const r = await fetch("/api/chats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "dm", userId }) }).then((x) => (x.ok ? x.json() : null)).catch(() => null) as { id?: string } | null;
  if (!r?.id) return false;
  return (await chatAction(r.id, "send", { body })).ok;
}

export function useChat(initial: ChatInfo, userId: string | null) {
  const supabase = useMemo(() => createClient(), []);
  const chatId = initial.id;
  const [chat, setChat] = useState<ChatInfo>(initial);
  const [msgs, setMsgs] = useState<DM[] | null>(null);
  const [typing, setTyping] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const lastId = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingCh = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastPing = useRef(0);

  const toDM = useCallback((r: Row): DM => ({ id: r.id, msgId: String(r.id), from: r.sender_id ?? "", peer: chatId, text: r.body, at: r.created_at, mine: !!userId && r.sender_id === userId, read: false }), [chatId, userId]);

  // Identifiants déjà affichés : dit tout de suite si un message est nouveau (le temps réel,
  // la relecture et la réponse d'envoi peuvent tous apporter le même).
  const known = useRef(new Set<number>());
  const merge = useCallback((rows: Row[]) => {
    const add = rows.filter((r) => !known.current.has(r.id));
    if (!add.length) return false;
    for (const r of add) { known.current.add(r.id); if (r.id > lastId.current) lastId.current = r.id; }
    const dms = add.map(toDM);
    setMsgs((prev) => {
      const have = new Set((prev ?? []).map((m) => m.id));
      return [...(prev ?? []), ...dms.filter((d) => !have.has(d.id))].sort((a, b) => a.id - b.id);
    });
    return true;
  }, [toDM]);

  const markRead = useCallback(() => {
    void chatAction(chatId, "read").then(() => window.dispatchEvent(new Event("drf:chat-read")));
  }, [chatId]);

  const sync = useCallback(async (full = false) => {
    const url = `/api/chats/${chatId}${!full && lastId.current ? `?after=${lastId.current}` : ""}`;
    const res = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (!res) return;
    if (res.status === 403 || res.status === 404) { setGone(true); return; }
    if (!res.ok) return;
    const d = (await res.json()) as { chat: ChatInfo | null; messages: Row[] };
    if (d.chat) setChat(d.chat);
    if (full) { setMsgs((prev) => prev ?? []); }
    const got = merge(d.messages);
    if ((full || (got && d.messages.some((r) => r.sender_id !== userId))) && document.visibilityState === "visible") markRead();
  }, [chatId, merge, markRead, userId]);

  useEffect(() => {
    if (!userId) return;
    lastId.current = 0; known.current = new Set(); setMsgs(null); setGone(false);
    void sync(true);
    const ch = supabase
      .channel(`chat:${chatId}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `chat_id=eq.${chatId}` }, (p) => {
        const r = p.new as Row;
        const fresh = merge([r]);
        if (r.sender_id !== userId) { setTyping(null); if (fresh && document.visibilityState === "visible") markRead(); }
        const body = r.body ?? "";
        if (body.startsWith('{"k":"sys"')) void sync(true); // membres ou titre ont changé
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_members", filter: `chat_id=eq.${chatId}` }, (p) => {
        const m = p.new as { user_id: string; last_read_at: string };
        setChat((c) => ({ ...c, members: c.members.map((x) => (x.id === m.user_id ? { ...x, last_read_at: m.last_read_at } : x)) }));
      })
      .subscribe();
    const tc = supabase.channel(`chat-typing:${chatId}`).on("broadcast", { event: "typing" }, (p) => {
      const from = p.payload as { from?: string; name?: string };
      if (!from?.from || from.from === userId) return;
      setTyping(from.name ?? "…");
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(null), 3500);
    }).subscribe();
    typingCh.current = tc;
    const timer = setInterval(() => { if (document.visibilityState === "visible") void sync(); }, 6000);
    const onVis = () => { if (document.visibilityState === "visible") void sync(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onVis);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("online", onVis); supabase.removeChannel(ch); supabase.removeChannel(tc); typingCh.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, userId]);

  /** Envoie ; renvoie l'identifiant du message, ou null si l'envoi a échoué. */
  const send = useCallback(async (body: string): Promise<string | null> => {
    const r = await chatAction(chatId, "send", { body });
    const row = r.data?.message as Row | undefined;
    if (!r.ok || !row) { if (r.data?.error === "not_member") setGone(true); return null; }
    merge([row]);
    return String(row.id);
  }, [chatId, merge]);

  const pingTyping = useCallback((name: string) => {
    const now = Date.now();
    if (!userId || now - lastPing.current < 2500) return;
    lastPing.current = now;
    void typingCh.current?.send({ type: "broadcast", event: "typing", payload: { from: userId, name } });
  }, [userId]);

  /** Combien d'autres membres ont lu jusqu'à ce message. */
  const seenBy = useCallback((dm: DM): number => {
    const t = new Date(dm.at).getTime();
    return chat.members.filter((m) => m.id !== userId && new Date(m.last_read_at).getTime() >= t).length;
  }, [chat.members, userId]);

  return { chat, msgs, typing, gone, send, pingTyping, seenBy, refresh: () => sync(true) };
}
