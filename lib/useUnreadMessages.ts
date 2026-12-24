"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Nombre de conversations avec du nouveau (pastille de l'icône messages).
 * Temps réel sur les nouveaux messages + relecture régulière : le temps réel peut se couper
 * (onglet en veille, réseau mobile), la pastille ne doit pas en dépendre.
 */
export function useUnreadMessages(userId: string | null | undefined): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!userId) { setN(0); return; }
    const supabase = createClient();
    let alive = true;
    let pending: ReturnType<typeof setTimeout> | null = null;
    const count = async () => {
      const r = await fetch("/api/chats/unread", { cache: "no-store" }).then((x) => x.json()).catch(() => null) as { n?: number } | null;
      if (alive && r && typeof r.n === "number") setN(r.n);
    };
    const soon = () => { if (pending) clearTimeout(pending); pending = setTimeout(() => void count(), 400); };
    void count();
    const ch = supabase.channel(`chat-unread:${userId}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, soon)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_members", filter: `user_id=eq.${userId}` }, soon)
      .subscribe();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void count(); }, 45_000);
    const onVis = () => { if (document.visibilityState === "visible") void count(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("drf:chat-read", soon);
    return () => { alive = false; if (pending) clearTimeout(pending); clearInterval(timer); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("drf:chat-read", soon); supabase.removeChannel(ch); };
  }, [userId]);
  return n;
}
