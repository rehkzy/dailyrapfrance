"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Maximize2, X } from "lucide-react";
import { useUser } from "@/lib/useUser";
import { useUnreadMessages } from "@/lib/useUnreadMessages";
import { fetchInbox, type InboxItem, type Lite } from "@/lib/useChat";
import { previewOf } from "@/lib/dm";

/*
 * Messages toujours à portée, comme sur Instagram : une pastille en bas à droite (ordinateur),
 * avec le nombre de non-lus et les dernières têtes. Un clic ouvre les conversations récentes
 * sans quitter la page ; l'icône du haut et la page Messages restent là.
 * Masquée en pleine partie, dans la messagerie elle-même et sur téléphone (barre du bas).
 */
const HIDE = /^\/(messages|jouer|b\/|admin|ecran|rejoindre|devine|jeux|clips)/;

function Face({ m, size }: { m: Lite | undefined; size: number }) {
  const s = { width: size, height: size };
  if (m?.avatar_url) return <span className="mdock-face" style={{ ...s, backgroundImage: `url("${m.avatar_url.replace(/["\\\n\r]/g, "")}")` }} />;
  return <span className="mdock-face dock-face-empty" style={{ ...s, fontSize: size * 0.42 }}>{(m?.display_name ?? "?").slice(0, 1).toUpperCase()}</span>;
}

export default function MessagesDock() {
  const { user } = useUser();
  const path = usePathname() ?? "/";
  const unread = useUnreadMessages(user?.id);
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<InboxItem[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const hidden = !user || HIDE.test(path);
  useEffect(() => {
    if (hidden) return;
    let alive = true;
    void fetchInbox().then((r) => { if (alive && r) setChats(r.chats ?? []); });
    return () => { alive = false; };
  }, [hidden, unread, open]);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  if (hidden || !user) return null;
  const others = (c: InboxItem) => c.members.filter((m) => m.id !== user.id);
  const nameOf = (c: InboxItem) => c.kind === "group" ? (c.title || others(c).map((m) => m.display_name ?? "Joueur").slice(0, 3).join(", ") || "Groupe") : (others(c)[0]?.display_name ?? "Joueur");
  const faces = (chats ?? []).slice(0, 3).map((c) => others(c)[0]);

  return (
    <div className="mdock" ref={box}>
      {open && (
        <div className="mdock-panel" role="dialog" aria-label="Messages récents">
          <div className="mdock-head">
            <b>Messages</b>
            <Link href="/messages" aria-label="Ouvrir la messagerie en grand" title="Ouvrir en grand"><Maximize2 size={16} /></Link>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer"><X size={18} /></button>
          </div>
          <div className="mdock-list">
            {chats === null && <p className="mdock-empty">Chargement…</p>}
            {chats?.length === 0 && <p className="mdock-empty">Aucune conversation. <Link href="/amis">Écris à un ami</Link></p>}
            {chats?.slice(0, 8).map((c) => (
              <Link key={c.id} href={`/messages/c/${c.id}`} className="mdock-row" data-unread={c.unread > 0 || undefined}>
                <Face m={others(c)[0]} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="mdock-name">{nameOf(c)}</span>
                  <span className="mdock-last">{c.last ? `${c.last.from === user.id ? "Toi : " : ""}${previewOf(c.last.body)}` : "Nouveau groupe"}</span>
                </span>
                {c.unread > 0 && <span className="mdock-dot" aria-label={`${c.unread} non lu${c.unread > 1 ? "s" : ""}`}>{c.unread > 9 ? "9+" : c.unread}</span>}
              </Link>
            ))}
          </div>
          <Link href="/messages" className="mdock-all">Voir toutes les conversations</Link>
        </div>
      )}
      <button type="button" className="mdock-pill" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={unread > 0 ? `Messages, ${unread} conversation${unread > 1 ? "s" : ""} non lue${unread > 1 ? "s" : ""}` : "Messages"}>
        <span className="mdock-ico"><MessageCircle size={20} />{unread > 0 && <i>{unread > 9 ? "9+" : unread}</i>}</span>
        <span className="mdock-label">Messages</span>
        {faces.length > 0 && <span className="mdock-faces">{faces.map((m, i) => <Face key={i} m={m} size={26} />)}</span>}
      </button>
    </div>
  );
}
