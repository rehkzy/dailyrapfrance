"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, createContext, useContext, useLayoutEffect } from "react";
import { Pin, PinOff, Users, UserPlus, LogOut, Pencil, Send, ChevronLeft, MessageCircle, Swords, Plus, Image as ImageIcon, Music2, Search, X, Check, CheckCheck, ShieldCheck, Camera, Mic, BarChart3, Play, Pause, Trash2, Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/useUser";
import { useChat, fetchInbox, chatAction, type DM, type ChatInfo, type InboxItem, type Lite } from "@/lib/useChat";
import { encryptBlob, decryptBlob } from "@/lib/e2e";
import { parsePayload, previewOf, musicLinkIn, REACTIONS, type DMPayload } from "@/lib/dm";
import { THEME_OPTIONS } from "@/lib/themes";
import { GIMMICKS, type Gimmick } from "@/lib/gimmicks";
import { sfx } from "@/lib/sfx";
import BrandLoader from "@/components/BrandLoader";
import SignInCta from "@/components/SignInCta";
import PreviewButton from "@/components/PreviewPlayer";
import VerifiedBadge from "@/components/VerifiedBadge";


/* ── Petits blocs partagés ──────────────────────────────────────────────── */
function Avatar({ p, size = 40 }: { p: Lite | undefined; size?: number }) {
  return p?.avatar_url ? (
    <img src={p.avatar_url} alt="" className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
  ) : (
    <span className="rounded-full text-white grid place-items-center font-extrabold shrink-0" style={{ width: size, height: size, fontSize: size * 0.4, background: "linear-gradient(135deg,#ff3b4e,#780101)" }}>{(p?.display_name ?? "?").slice(0, 1).toUpperCase()}</span>
  );
}

/** En ligne = vu il y a moins de 3 minutes. */
const isOnline = (p: Lite | undefined) => !!p?.last_seen_at && Date.now() - new Date(p.last_seen_at).getTime() < 3 * 60_000;

/** Couleur stable du prénom dans un groupe (lisible sur fond sombre). */
const NAME_COLORS = ["#ffb020", "#ff6b9a", "#d9b08c", "#7fd1ff", "#c79bff", "#6fe3a1", "#ff8a5c"];
function colorOf(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

/** Conversations épinglées en haut de la liste (réglage gardé sur l'appareil). */
const PIN_KEY = "drf:chat-pins";
function usePins(): [Set<string>, (id: string) => void] {
  const read = () => { try { return new Set<string>(JSON.parse(localStorage.getItem(PIN_KEY) ?? "[]")); } catch { return new Set<string>(); } };
  const [pins, setPins] = useState<Set<string>>(new Set());
  useEffect(() => {
    setPins(read());
    const on = () => setPins(read());
    window.addEventListener("drf:pins", on); window.addEventListener("storage", on);
    return () => { window.removeEventListener("drf:pins", on); window.removeEventListener("storage", on); };
  }, []);
  const toggle = useCallback((id: string) => {
    const n = read(); if (n.has(id)) n.delete(id); else n.add(id);
    try { localStorage.setItem(PIN_KEY, JSON.stringify([...n])); } catch { /* stockage indisponible */ }
    window.dispatchEvent(new Event("drf:pins"));
  }, []);
  return [pins, toggle];
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
function fmtWhen(iso: string) {
  const d = new Date(iso); const now = new Date();
  if (d.toDateString() === now.toDateString()) return fmtTime(iso);
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
function dayLabel(iso: string) {
  const d = new Date(iso); const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Aujourd'hui";
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

function useFriends(userId: string | undefined) {
  const [friends, setFriends] = useState<Lite[] | null>(null);
  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();
    let alive = true;
    (async () => {
      const { data } = await supabase.from("friendships").select("requester_id,addressee_id,requester:requester_id(id,username,display_name,avatar_url,verified),addressee:addressee_id(id,username,display_name,avatar_url,verified)").eq("status", "accepted").or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
      const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
      const out: Lite[] = [];
      for (const r of (data ?? []) as unknown as { requester_id: string; requester: unknown; addressee: unknown }[]) { const o = one(r.requester_id === userId ? r.addressee : r.requester) as Lite | null; if (o) out.push(o); }
      if (alive) setFriends(out.sort((a, b) => (a.display_name ?? "").localeCompare(b.display_name ?? "")));
    })();
    return () => { alive = false; };
  }, [userId]);
  return friends;
}

function PrivacyNote() {
  return (
    <p className="flex items-start gap-2 text-[12px] text-ink-faint leading-snug px-1">
      <ShieldCheck size={14} className="shrink-0 mt-0.5" />
      <span>Tes conversations sont privées : seuls leurs membres peuvent les lire, sur tous leurs appareils. Entre amis seulement.</span>
    </p>
  );
}

/** Avatar d'une conversation : la photo du pote, ou une pastille de groupe. */
function ChatAvatar({ kind, others, size = 50 }: { kind: "dm" | "group"; others: Lite[]; size?: number }) {
  if (kind === "dm") return (
    <span className="relative shrink-0 block" style={{ width: size, height: size }}>
      <Avatar p={others[0]} size={size} />
      {isOnline(others[0]) && <span className="dm-online" aria-label="En ligne" />}
    </span>
  );
  const two = others.slice(0, 2);
  return (
    <span className="relative shrink-0 grid place-items-center rounded-full" style={{ width: size, height: size, background: "rgba(255,255,255,.07)" }}>
      {two.length === 2 ? (
        <>
          <span className="absolute left-0 top-0"><Avatar p={two[0]} size={Math.round(size * 0.64)} /></span>
          <span className="absolute right-0 bottom-0 rounded-full" style={{ boxShadow: "0 0 0 2px #0a0707" }}><Avatar p={two[1]} size={Math.round(size * 0.64)} /></span>
        </>
      ) : <Users size={Math.round(size * 0.44)} className="text-ink-muted" />}
    </span>
  );
}

function chatName(c: { kind: "dm" | "group"; title: string | null }, others: Lite[]): string {
  if (c.kind === "group") return c.title || others.map((o) => (o.display_name ?? "Joueur").split(" ")[0]).join(", ") || "Groupe";
  return others[0]?.display_name ?? others[0]?.username ?? "Joueur";
}

/** Choisir des amis (création de groupe, ajout de membres). */
function FriendPicker({ friends, picked, onToggle }: { friends: Lite[]; picked: Set<string>; onToggle: (id: string) => void }) {
  if (!friends.length) return <p className="text-sm text-ink-muted py-6 text-center">Aucun ami à ajouter pour l&apos;instant.</p>;
  return (
    <ul className="space-y-1">
      {friends.map((f) => {
        const on = picked.has(f.id);
        return (
          <li key={f.id}>
            <button type="button" onClick={() => onToggle(f.id)} aria-pressed={on} className="w-full flex items-center gap-3 rounded-2xl px-2.5 py-2 text-left hover:bg-white/5" style={on ? { background: "rgba(240,0,28,.12)" } : undefined}>
              <Avatar p={f} size={40} />
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold truncate">{f.display_name ?? "Joueur"}</span>{f.username && <span className="block text-xs text-ink-faint truncate">@{f.username}</span>}</span>
              <span className="w-6 h-6 rounded-full grid place-items-center shrink-0" style={{ background: on ? "#f0001c" : "transparent", border: on ? "0" : "1.5px solid rgba(255,255,255,.25)" }}>{on && <Check size={14} />}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function NewGroupSheet({ friends, onClose }: { friends: Lite[]; onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toggle = (id: string) => setPicked((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const ok = title.trim().length > 0 && picked.size >= 2;
  async function create() {
    if (!ok || busy) return;
    setBusy(true); setErr(null);
    const res = await fetch("/api/chats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "group", title: title.trim(), memberIds: [...picked] }) }).then(async (x) => ({ ok: x.ok, d: await x.json().catch(() => null) })).catch(() => null);
    if (res?.ok && res.d?.id) { window.dispatchEvent(new Event("drf:chat-refresh")); onClose(); router.push(`/messages/c/${res.d.id}`); return; }
    setBusy(false);
    setErr(res?.d?.error === "too_many" ? "30 personnes au maximum dans un groupe." : "Création impossible pour le moment. Réessaie.");
  }
  return (
    <Sheet title="Nouveau groupe" onClose={onClose}>
      <label className="block text-xs text-ink-faint mb-1" htmlFor="grp-title">Nom du groupe</label>
      <input id="grp-title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 40))} placeholder="Ex. La team du vendredi" style={{ background: "rgba(255,255,255,.06)", color: "var(--ink)" }} className="w-full h-12 rounded-2xl border border-white/10 px-4 text-[15px] outline-none focus:border-gold/60 mb-4" autoComplete="off" />
      <p className="text-xs text-ink-faint mb-1.5">Avec qui ? <span className="text-ink-muted">({picked.size} choisi{picked.size > 1 ? "s" : ""}, 2 minimum)</span></p>
      <FriendPicker friends={friends} picked={picked} onToggle={toggle} />
      {err && <p className="text-xs text-riseNeg mt-3">{err}</p>}
      <button type="button" onClick={() => void create()} disabled={!ok || busy} className="sticker w-full h-12 mt-4 disabled:opacity-40">{busy ? "Création…" : "Créer le groupe"}</button>
    </Sheet>
  );
}

/* ── Boîte de réception ─────────────────────────────────────────────────── */
export function Inbox({ shell = false }: { shell?: boolean } = {}) {
  const activeId = useContext(ActiveChat).id;
  const { user, loading } = useUser();
  const friends = useFriends(user?.id);
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [q, setQ] = useState("");
  const [newGroup, setNewGroup] = useState(false);
  const [pins] = usePins();

  useEffect(() => {
    if (!user) return;
    let alive = true;
    let pending: ReturnType<typeof setTimeout> | null = null;
    const refresh = async () => { const r = await fetchInbox(); if (alive && r) setItems(r.chats); };
    const soon = () => { if (pending) clearTimeout(pending); pending = setTimeout(() => void refresh(), 300); };
    void refresh();
    // Temps réel + relecture régulière : la liste ne dépend pas d'une connexion qui peut se couper.
    const supabase = createClient();
    const ch = supabase.channel(`chat-inbox:${user.id}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, soon)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_members" }, soon)
      .subscribe();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 15_000);
    const onVis = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("drf:chat-refresh", soon); window.addEventListener("drf:chat-read", soon);
    return () => { alive = false; if (pending) clearTimeout(pending); clearInterval(timer); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("drf:chat-refresh", soon); window.removeEventListener("drf:chat-read", soon); supabase.removeChannel(ch); };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="py-20 grid place-items-center"><BrandLoader size="md" /></div>;
  if (!user) return <div className="max-w-sm mx-auto ticket p-8 text-center"><p className="font-display text-xl font-bold mb-2">Connecte-toi</p><p className="text-sm text-ink-muted mb-5">La messagerie est réservée aux amis.</p><SignInCta /></div>;

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const othersOf = (c: InboxItem) => c.members.filter((m) => m.id !== user.id);
  const list = (items ?? []).filter((c) => !q || norm(`${chatName(c, othersOf(c))} ${othersOf(c).map((o) => `${o.display_name ?? ""} ${o.username ?? ""}`).join(" ")}`).includes(norm(q)));
  const withDm = new Set((items ?? []).filter((c) => c.kind === "dm").flatMap((c) => othersOf(c).map((o) => o.id)));
  const fresh = (friends ?? []).filter((f) => !withDm.has(f.id) && (!q || norm(`${f.display_name ?? ""} ${f.username ?? ""}`).includes(norm(q))));

  const row = (c: InboxItem) => {
    const others = othersOf(c);
    const pl = c.last ? parsePayload(c.last.body) : null;
    const mine = c.last?.from === user.id;
    const who = c.kind === "group" && c.last?.from && !mine && pl?.k !== "sys" ? `${(c.members.find((m) => m.id === c.last!.from)?.display_name ?? "Quelqu'un").split(" ")[0]} : ` : "";
    return (
      <Link key={c.id} href={c.kind === "dm" && others[0] ? `/messages/${others[0].username ?? others[0].id}` : `/messages/c/${c.id}`} className="dm-row" data-unread={c.unread > 0} data-active={c.id === activeId} aria-current={c.id === activeId ? "page" : undefined}>
        <ChatAvatar kind={c.kind} others={others} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 min-w-0"><span className="text-[15px] truncate font-bold">{chatName(c, others)}</span>{c.kind === "dm" && others[0]?.verified && <VerifiedBadge size={13} />}{c.kind === "group" && <span className="text-[11px] text-ink-faint shrink-0">· {c.members.length}</span>}</span>
            <span className={`text-[11px] shrink-0 ${c.unread > 0 ? "text-gold font-bold" : "text-ink-faint"}`}>{fmtWhen(c.at)}</span>
          </span>
          <span className={`flex items-center gap-1 text-[13px] ${c.unread > 0 ? "text-ink font-semibold" : "text-ink-muted"}`}>
            <span className="truncate flex-1">{!c.last ? "Nouveau groupe" : pl?.k === "react" ? `${pl.e} a réagi` : `${who}${previewOf(c.last.body)}`}</span>
            {c.unread > 0 ? <span className="dm-badge">{c.unread > 99 ? "99+" : c.unread}</span> : mine && pl?.k !== "sys" ? (c.last!.seen ? <CheckCheck size={15} className="text-gold shrink-0" /> : <Check size={15} className="text-ink-faint shrink-0" />) : null}
          </span>
        </span>
      </Link>
    );
  };
  const pinned = list.filter((c) => pins.has(c.id));
  const rest = list.filter((c) => !pins.has(c.id));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className={`font-display font-bold tracking-tight ${shell ? "text-3xl lg:text-2xl" : "text-2xl"}`}>Messages</h1>
        {(friends?.length ?? 0) >= 2 && (
          <button type="button" onClick={() => setNewGroup(true)} className="h-10 px-3.5 rounded-full bg-white/8 border border-white/10 text-sm font-bold inline-flex items-center gap-1.5 shrink-0 hover:bg-white/12" aria-label="Créer un groupe"><Users size={16} /> Nouveau groupe</button>
        )}
      </div>
      <label className="dm-search"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Rechercher une conversation" /></label>

      {friends && friends.length > 0 && !q && (
        <div className={`dm-friends-row ${shell ? "lg:hidden" : ""}`} aria-label="Écrire à">
          {friends.map((f) => (
            <Link key={f.id} href={`/messages/${f.username ?? f.id}`} className="dm-friend-chip">
              <span className="dm-friend-ring"><Avatar p={f} size={52} /></span>
              <span className="truncate">{(f.display_name ?? "Joueur").split(" ")[0]}</span>
            </Link>
          ))}
        </div>
      )}

      {items === null ? (
        <div className="py-10 grid place-items-center"><BrandLoader size="md" /></div>
      ) : list.length === 0 && fresh.length === 0 ? (
        <div className="ticket p-8 text-center">
          <span className="w-14 h-14 rounded-2xl bg-gold/15 text-gold grid place-items-center mx-auto mb-3"><MessageCircle size={24} /></span>
          <p className="font-display text-lg font-bold mb-1">{q ? "Rien à ce nom" : "Personne à qui écrire pour l'instant"}</p>
          {!q && <><p className="text-sm text-ink-muted">Ajoute des amis : la messagerie est entre amis seulement.</p><a href="/amis" className="sticker sticker-sm mt-4">Voir mes amis</a></>}
        </div>
      ) : (
        <>
          {pinned.length > 0 && (
            <div>
              <p className="dm-section"><Pin size={13} /> Épinglées</p>
              <div className="dm-list">{pinned.map(row)}</div>
            </div>
          )}
          {(rest.length > 0 || fresh.length > 0) && (
            <div>
              {pinned.length > 0 && rest.length > 0 && <p className="dm-section"><MessageCircle size={13} /> Toutes les conversations</p>}
              {rest.length > 0 && <div className="dm-list">{rest.map(row)}</div>}
              {fresh.length > 0 && <p className={`dm-section ${rest.length > 0 || pinned.length > 0 ? "mt-4" : ""}`}><Users size={13} /> Écrire à un ami</p>}
              <div className="dm-list">
                {fresh.map((f) => (
                  <Link key={f.id} href={`/messages/${f.username ?? f.id}`} className="dm-row">
                    <ChatAvatar kind="dm" others={[f]} />
                    <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold truncate">{f.display_name ?? "Joueur"}</span><span className="block text-[13px] text-ink-faint">Dis-lui bonjour</span></span>
                    <Send size={15} className="text-ink-faint" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <PrivacyNote />
      {newGroup && <NewGroupSheet friends={friends ?? []} onClose={() => setNewGroup(false)} />}
    </div>
  );
}

/* ── Coquille : liste à gauche, conversation au centre, infos à droite (grand écran) ──
   Placée dans le layout de /messages : elle reste montée quand on passe d'une conversation à
   l'autre, donc la liste ne se recharge pas et seule la conversation change. */
const ActiveChat = createContext<{ id: string | null; set: (id: string | null) => void }>({ id: null, set: () => {} });

export function ChatShell({ sideTop, children, root = "/messages" }: { sideTop?: ReactNode; children?: ReactNode; root?: string }) {
  const pathname = usePathname();
  const hasThread = pathname !== root;
  const [active, setActive] = useState<string | null>(null);
  const ctx = useMemo(() => ({ id: active, set: setActive }), [active]);
  const ref = useRef<HTMLDivElement>(null);
  // Sur téléphone, la liste n'est pas montée derrière une conversation ouverte (pas de requêtes inutiles).
  const [wide, setWide] = useState(false);
  // Grand écran : le bloc occupe exactement la hauteur restante sous l'en-tête (quelle que soit
  // sa hauteur : bandeau d'annonce, menu…), sans jamais passer dessous.
  useLayoutEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const fit = () => {
      setWide(mq.matches);
      const el = ref.current;
      if (!el) return;
      if (!mq.matches) { el.style.height = ""; return; }
      window.scrollTo(0, 0);
      el.style.height = `${Math.max(420, window.innerHeight - el.getBoundingClientRect().top - 16)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    window.addEventListener("resize", fit); mq.addEventListener("change", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); mq.removeEventListener("change", fit); };
  }, []);
  return (
    <ActiveChat.Provider value={ctx}>
      <div className="chat-shell" ref={ref} data-view={hasThread ? "thread" : "list"}>
        <aside className="chat-side">
          {sideTop}
          {(!hasThread || wide) && <Inbox shell />}
        </aside>
        <div className="chat-main">
          {hasThread ? children : (
            <div className="chat-empty">
              <span className="w-16 h-16 rounded-3xl bg-gold/15 text-gold grid place-items-center mb-4"><MessageCircle size={28} /></span>
              <p className="font-display text-xl font-bold">Tes messages</p>
              <p className="text-sm text-ink-muted mt-1 max-w-xs">Choisis une conversation à gauche, ou crée un groupe pour organiser la prochaine partie.</p>
            </div>
          )}
        </div>
      </div>
    </ActiveChat.Provider>
  );
}

/** Affiché pendant qu'une conversation se charge : la liste reste en place. */
export function ThreadLoading() {
  return <div className="dm-thread grid place-items-center"><BrandLoader size="md" /></div>;
}

/* ── Bulles ─────────────────────────────────────────────────────────────── */
const imgCache = new Map<string, Promise<string | null>>();
function useDecryptedImage(p: Extract<DMPayload, { k: "img" }>) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let pr = imgCache.get(p.path);
    if (!pr) {
      pr = (async () => {
        const url = createClient().storage.from("dm").getPublicUrl(p.path).data.publicUrl;
        const res = await fetch(url);
        if (!res.ok) return null;
        const blob = await decryptBlob(await res.arrayBuffer(), p.key, p.iv, p.mime ?? "image/jpeg");
        return blob ? URL.createObjectURL(blob) : null;
      })();
      imgCache.set(p.path, pr);
    }
    pr.then((u) => { if (alive) setSrc(u); });
    return () => { alive = false; };
  }, [p.path, p.key, p.iv, p.mime]);
  return src;
}

function ImgBubble({ p, onOpen }: { p: Extract<DMPayload, { k: "img" }>; onOpen: (src: string) => void }) {
  const src = useDecryptedImage(p);
  const ratio = p.w && p.h ? p.h / p.w : 1;
  return (
    <button type="button" onClick={() => src && onOpen(src)} className="dm-img" style={{ aspectRatio: `${p.w || 1} / ${p.h || 1}`, maxHeight: ratio > 1.4 ? 320 : undefined }} aria-label="Photo">
      {src ? <img src={src} alt="" /> : <span className="dm-img-loading">chargement…</span>}
    </button>
  );
}

function artistThemeFor(artist: string): string | null {
  const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
  const key = n(artist.split(/ feat\.?| ft\.?|,|&/i)[0]);
  return THEME_OPTIONS.find((t) => t.category === "Artistes" && n(t.label) === key)?.id ?? null;
}

function TrackBubble({ p }: { p: Extract<DMPayload, { k: "track" }> }) {
  const theme = p.artist ? artistThemeFor(p.artist) : null;
  return (
    <div className="dm-track">
      {p.cover ? <img src={p.cover} alt="" className="dm-track-cover" /> : <span className="dm-track-cover grid place-items-center text-ink-faint"><Music2 size={20} /></span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-bold truncate">{p.title}</span>
        <span className="block text-[12px] text-ink-muted truncate">{p.artist}</span>
        <span className="flex items-center gap-2 mt-1.5">
          {theme && <a href={`/jouer?mode=solo&theme=${theme}&autostart=1`} className="dm-track-cta"><Swords size={11} /> Blind test</a>}
          {p.url && <a href={p.url} target="_blank" rel="noopener" className="dm-track-link">{p.url.includes("spotify") ? "Spotify" : "Deezer"} ↗</a>}
        </span>
      </span>
      {p.preview ? <PreviewButton id={`dm-${p.id ?? p.url}`} src={p.preview} trackId={p.id} size={40} /> : null}
    </div>
  );
}

function ChallengeBubble({ p, from, mine }: { p: Extract<DMPayload, { k: "challenge" }>; from: string; mine: boolean }) {
  const href = `/jouer?mode=solo&theme=${encodeURIComponent(p.theme)}&autostart=1${p.score ? `&from=${encodeURIComponent(from)}&score=${p.score}` : ""}`;
  return (
    <div className="dm-challenge">
      <span className="dm-challenge-icon"><Swords size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] uppercase tracking-wider font-bold text-gold">Défi</span>
        <span className="block text-[15px] font-extrabold leading-tight">{p.label}</span>
        {p.score ? <span className="block text-[12px] text-ink-muted">{p.score} pts à battre</span> : <span className="block text-[12px] text-ink-muted">Fais ton score, on compare</span>}
      </span>
      {!mine && <a href={href} className="sticker sticker-sm shrink-0">Relever</a>}
      {mine && <a href={href} className="dm-track-link shrink-0">Rejouer</a>}
    </div>
  );
}

/* ── Fil de conversation (plein écran) ──────────────────────────────────── */
type Attach = null | "menu" | "track" | "challenge" | "gimmick" | "poll";

export function Thread({ chat: initial }: { chat: ChatInfo }) {
  const { user, loading } = useUser();
  const c = useChat(initial, user?.id ?? null);
  const { chat, msgs } = c;
  const supabase = useMemo(() => createClient(), []);
  const setActive = useContext(ActiveChat).set;
  useEffect(() => { setActive(initial.id); return () => setActive(null); }, [initial.id, setActive]);
  const isGroup = chat.kind === "group";
  const others = chat.members.filter((m) => m.id !== user?.id);
  const peer: Lite = isGroup ? { id: chat.id, username: null, display_name: chatName(chat, others), avatar_url: null } : (others[0] ?? { id: "", username: null, display_name: "Joueur", avatar_url: null });
  const memberById = useMemo(() => new Map(chat.members.map((m) => [m.id, m])), [chat.members]);
  const nameOf = (id: string) => memberById.get(id)?.display_name ?? memberById.get(id)?.username ?? "Un pote";
  const typing = !!c.typing;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [attach, setAttach] = useState<Attach>(null);
  const [reactFor, setReactFor] = useState<string | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [info, setInfo] = useState(false);
  const [pins, togglePin] = usePins();
  const pinned = pins.has(chat.id);
  const [myName, setMyName] = useState("Un pote");
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [rec, setRec] = useState<{ secs: number } | null>(null);
  const recRef = useRef<{ mr: MediaRecorder; chunks: Blob[]; start: number; timer: ReturnType<typeof setInterval>; stream: MediaStream } | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("display_name,username").eq("id", user.id).maybeSingle().then(({ data }) => { if (data) setMyName(data.display_name ?? data.username ?? "Un pote"); });
  }, [user, supabase]);

  // Un petit son quand un message arrive pendant qu'on regarde le fil.
  const lastSeenId = useRef(0);
  useEffect(() => {
    const last = msgs?.[msgs.length - 1];
    if (!last) return;
    if (lastSeenId.current && last.id > lastSeenId.current && !last.mine) sfx.click();
    lastSeenId.current = last.id;
  }, [msgs]);

  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs?.length, typing]);
  useEffect(() => { document.body.classList.add("dm-open"); return () => document.body.classList.remove("dm-open"); }, []);

  // iPhone : le clavier recouvre le bas de la fenêtre et Safari fait défiler la page dessous.
  // On cale le fil exactement sur la zone visible (visualViewport : hauteur + décalage), et un
  // fond opaque séparé couvre toute la fenêtre pour que rien du site n'apparaisse derrière.
  const threadRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let raf = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = threadRef.current;
        if (!el || window.innerWidth >= 1024) return;
        const full = Math.round(vv.height) >= Math.round(document.documentElement.clientHeight) - 2 && vv.offsetTop < 2;
        if (full) { el.style.top = ""; el.style.height = ""; el.dataset.kb = "0"; return; }
        el.style.top = `${Math.round(vv.offsetTop)}px`;
        el.style.height = `${Math.round(vv.height)}px`;
        el.dataset.kb = "1";
        const l = listRef.current; if (l) l.scrollTop = l.scrollHeight;
      });
    };
    fit();
    vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit);
    return () => { cancelAnimationFrame(raf); vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);

  const deliver = useCallback(async (body: string): Promise<boolean> => {
    const id = await c.send(body);
    if (id) { setErr(null); return true; }
    setErr("Envoi impossible pour le moment. Vérifie ta connexion et réessaie.");
    return false;
  }, [c]);

  async function submit() {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setErr(null);
    try {
      const link = musicLinkIn(t);
      if (link) {
        const card = await fetch(`/api/track/unfurl?url=${encodeURIComponent(link)}`).then((r) => r.json()).catch(() => null) as { title: string; artist: string; cover: string | null; preview: string | null; deezerId: number | null } | null;
        if (card?.title) {
          const rest = t.replace(link, "").trim();
          if (rest && !(await deliver(rest))) return;
          if (!(await deliver(JSON.stringify({ k: "track", id: card.deezerId, title: card.title, artist: card.artist, cover: card.cover, preview: card.preview, url: link } satisfies DMPayload)))) return;
          setText(""); sfx.click(); return;
        }
      }
      if (await deliver(t)) { setText(""); sfx.click(); }
    } finally { setBusy(false); }
  }

  async function sendPhoto(file: File) {
    if (!user) return;
    setBusy(true); setErr(null); setAttach(null);
    try {
      const { blob: jpeg, w, h } = await shrink(file);
      const up = await uploadEncrypted(await jpeg.arrayBuffer());
      if (!up) return;
      await deliver(JSON.stringify({ k: "img", ...up, w, h, mime: "image/jpeg" } satisfies DMPayload));
      sfx.click();
    } catch { setErr("Photo impossible à lire."); } finally { setBusy(false); }
  }

  async function sendTrack(t: { id: number | null; title: string; artist: string; cover: string | null; preview: string | null }) {
    setAttach(null); setBusy(true); setErr(null);
    await deliver(JSON.stringify({ k: "track", ...t } satisfies DMPayload));
    setBusy(false); sfx.click();
  }

  async function sendChallenge(theme: string, label: string, score: number | null) {
    setAttach(null); setBusy(true); setErr(null);
    await deliver(JSON.stringify({ k: "challenge", theme, label, score } satisfies DMPayload));
    setBusy(false); sfx.correct();
  }

  async function uploadEncrypted(data: ArrayBuffer): Promise<{ path: string; key: string; iv: string } | null> {
    if (!user) return null;
    const { blob, key, iv } = await encryptBlob(data);
    const path = `${user.id}/${crypto.randomUUID()}.bin`;
    const { error } = await supabase.storage.from("dm").upload(path, blob, { contentType: "application/octet-stream", cacheControl: "31536000" });
    if (error) { setErr("Envoi du fichier impossible pour le moment."); return null; }
    return { path, key, iv };
  }

  async function startVoice() {
    setAttach(null); setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      mr.start(250);
      const start = Date.now();
      const timer = setInterval(() => setRec({ secs: Math.floor((Date.now() - start) / 1000) }), 250);
      recRef.current = { mr, chunks, start, timer, stream };
      setRec({ secs: 0 });
      sfx.click();
    } catch { setErr("Micro refusé ou indisponible."); }
  }

  async function stopVoice(send: boolean) {
    const r = recRef.current; recRef.current = null;
    setRec(null);
    if (!r) return;
    clearInterval(r.timer);
    const done = new Promise<void>((res) => { r.mr.onstop = () => res(); });
    r.mr.stop(); r.stream.getTracks().forEach((t) => t.stop());
    await done;
    const secs = Math.max(1, Math.round((Date.now() - r.start) / 1000));
    if (!send || secs < 1 || r.chunks.length === 0) return;
    setBusy(true);
    try {
      const mime = r.mr.mimeType || "audio/mp4";
      const blob = new Blob(r.chunks, { type: mime });
      const up = await uploadEncrypted(await blob.arrayBuffer());
      if (up) { await deliver(JSON.stringify({ k: "voice", ...up, secs, mime } satisfies DMPayload)); sfx.click(); }
    } finally { setBusy(false); }
  }

  async function sendGimmick(id: string) {
    setAttach(null); setBusy(true); setErr(null);
    await deliver(JSON.stringify({ k: "gimmick", id } satisfies DMPayload));
    setBusy(false); sfx.click();
  }

  async function sendPoll(q: string, options: string[]) {
    setAttach(null); setBusy(true); setErr(null);
    await deliver(JSON.stringify({ k: "poll", q, options } satisfies DMPayload));
    setBusy(false); sfx.click();
  }

  async function vote(to: string, i: number) {
    await deliver(JSON.stringify({ k: "vote", to, i } satisfies DMPayload));
    sfx.click();
  }

  async function react(to: string, e: string) {
    setReactFor(null);
    await deliver(JSON.stringify({ k: "react", to, e } satisfies DMPayload));
  }

  if (loading) return <div className="dm-thread grid place-items-center"><BrandLoader size="md" /></div>;
  if (!user) return <div className="dm-thread grid place-items-center p-6"><div className="max-w-sm ticket p-8 text-center"><p className="font-display text-xl font-bold mb-2">Connecte-toi</p><SignInCta /></div></div>;
  if (c.gone) return <div className="dm-thread grid place-items-center p-6"><div className="max-w-sm ticket p-8 text-center"><p className="font-display text-xl font-bold mb-2">Conversation indisponible</p><p className="text-sm text-ink-muted mb-5">Tu ne fais plus partie de cette conversation.</p><a href="/messages" className="sticker sticker-sm">Retour aux messages</a></div></div>;

  // Réactions regroupées par message ; les messages « react » ne s'affichent pas en bulle.
  const reactions = new Map<string, { e: string; mine: boolean }[]>();
  const votes = new Map<string, Map<string, number>>(); // msgId → (voter → option)
  const visible: DM[] = [];
  for (const dm of msgs ?? []) {
    const p = parsePayload(dm.text);
    if (p?.k === "react") { const arr = reactions.get(p.to) ?? []; arr.push({ e: p.e, mine: dm.mine }); reactions.set(p.to, arr); }
    else if (p?.k === "vote") { const m = votes.get(p.to) ?? new Map<string, number>(); m.set(dm.from, p.i); votes.set(p.to, m); }
    else visible.push(dm);
  }
  const lastMineIdx = (() => { for (let i = visible.length - 1; i >= 0; i--) if (visible[i].mine) return i; return -1; })();

  return (
    <>
    <div className="dm-thread-bg" aria-hidden="true" />
    <div className="dm-thread" ref={threadRef}>
      <header className="dm-top">
        <Link href="/messages" className="dm-icon-btn" aria-label="Retour"><ChevronLeft size={22} /></Link>
        {isGroup ? (
          <button type="button" onClick={() => setInfo(true)} className="flex items-center gap-2.5 min-w-0 flex-1 text-left">
            <ChatAvatar kind="group" others={others} size={38} />
            <span className="min-w-0">
              <span className="block text-[15px] font-bold truncate">{peer.display_name}</span>
              <span className="block text-[11px] leading-tight truncate">{typing ? <span className="text-gold font-semibold italic">{c.typing} écrit…</span> : <span className="text-ink-faint">{chat.members.length} membres{others.some(isOnline) ? ` · ${others.filter(isOnline).length} en ligne` : ""}</span>}</span>
            </span>
          </button>
        ) : (
          <a href={peer.username ? `/profil/${peer.username}` : "#"} className="flex items-center gap-2.5 min-w-0 flex-1">
            <ChatAvatar kind="dm" others={[peer]} size={38} />
            <span className="min-w-0">
              <span className="flex items-center gap-1 text-[15px] font-bold truncate">{peer.display_name ?? "Joueur"}{peer.verified && <VerifiedBadge size={13} />}</span>
              <span className="block text-[11px] leading-tight">{typing ? <span className="text-gold font-semibold italic">écrit…</span> : isOnline(peer) ? <span className="text-[#6fe3a1]">en ligne</span> : <span className="text-ink-faint">conversation privée</span>}</span>
            </span>
          </a>
        )}
        <button type="button" onClick={() => togglePin(chat.id)} className={`dm-icon-btn ${pinned ? "text-gold" : ""}`} aria-label={pinned ? "Désépingler la conversation" : "Épingler la conversation"} aria-pressed={pinned}>{pinned ? <PinOff size={18} /> : <Pin size={18} />}</button>
        {isGroup
          ? <button type="button" onClick={() => setInfo(true)} className="dm-icon-btn xl:hidden" aria-label="Infos du groupe"><Users size={20} /></button>
          : <button type="button" onClick={() => { (document.activeElement as HTMLElement | null)?.blur?.(); setAttach("challenge"); }} className="dm-icon-btn text-gold" aria-label="Défier"><Swords size={20} /></button>}
      </header>

      <div ref={listRef} className="dm-scroll" data-lenis-prevent onClick={() => setReactFor(null)}>
        {msgs === null ? (
          <div className="py-10 grid place-items-center"><BrandLoader size="md" /></div>
        ) : visible.length === 0 ? (
          <div className="text-center py-12 px-8">
            <span className="inline-block">{isGroup ? <ChatAvatar kind="group" others={others} size={72} /> : <Avatar p={peer} size={72} />}</span>
            <p className="font-display text-lg font-bold mt-3">{peer.display_name ?? "Joueur"}</p>
            <p className="text-sm text-ink-muted mt-1">Un son, une photo, un défi : à toi.</p>
          </div>
        ) : (
          visible.map((dm, i) => {
            const prev = visible[i - 1];
            const newDay = !prev || new Date(prev.at).toDateString() !== new Date(dm.at).toDateString();
            const prevSys = prev ? parsePayload(prev.text)?.k === "sys" : false;
            const grouped = prev && !prevSys && prev.from === dm.from && !newDay && new Date(dm.at).getTime() - new Date(prev.at).getTime() < 120000;
            const p = parsePayload(dm.text);
            const rx = reactions.get(dm.msgId);
            const isRich = p && p.k !== "react";
            if (p?.k === "sys") return (
              <div key={dm.msgId} className="px-3">
                {newDay && <div className="dm-day"><span>{dayLabel(dm.at)}</span></div>}
                <p className="text-center text-[12px] text-ink-faint my-2 px-6">{p.t}</p>
              </div>
            );
            const seen = dm.mine ? c.seenBy(dm) : 0;
            const next = visible[i + 1];
            const lastOfRun = !next || next.from !== dm.from || new Date(next.at).toDateString() !== new Date(dm.at).toDateString() || parsePayload(next.text)?.k === "sys";
            const theirs = isGroup && !dm.mine;
            return (
              <div key={dm.msgId} className="px-3">
                {newDay && <div className="dm-day"><span>{dayLabel(dm.at)}</span></div>}
                {theirs && !grouped && isRich && <p className="text-[12px] font-bold ml-[46px] mt-2 mb-0.5" style={{ color: colorOf(dm.from) }}>{nameOf(dm.from)}</p>}
                <div className={`dm-line ${dm.mine ? "mine" : ""} ${grouped ? "grouped" : ""}`}>
                  {theirs && <span className="dm-ava">{lastOfRun && <Avatar p={memberById.get(dm.from)} size={30} />}</span>}
                  <div className="relative max-w-[82%]">
                    <div
                      className={`dm-bubble ${dm.mine ? "mine" : ""} ${isRich ? "rich" : ""}`}
                      onClick={(e) => { e.stopPropagation(); setReactFor((v) => (v === dm.msgId ? null : dm.msgId)); }}
                    >
                      {theirs && !grouped && !isRich && <span className="dm-from" style={{ color: colorOf(dm.from) }}>{nameOf(dm.from)}</span>}
                      {!p ? (
                        <span className="whitespace-pre-wrap break-words">{dm.text}</span>
                      ) : p.k === "img" ? (
                        <ImgBubble p={p} onOpen={setViewer} />
                      ) : p.k === "track" ? (
                        <TrackBubble p={p} />
                      ) : p.k === "challenge" ? (
                        <ChallengeBubble p={p} from={dm.mine ? myName : nameOf(dm.from)} mine={dm.mine} />
                      ) : p.k === "voice" ? (
                        <VoiceBubble p={p} mine={dm.mine} />
                      ) : p.k === "gimmick" ? (
                        <GimmickBubble p={p} />
                      ) : p.k === "invite" ? (
                        <InviteBubble p={p} mine={dm.mine} from={dm.mine ? myName : nameOf(dm.from)} />
                      ) : p.k === "poll" ? (
                        <PollBubble p={p} votes={votes.get(dm.msgId)} me={user.id} peerName={isGroup ? "Quelqu'un" : (peer.display_name ?? "Ton pote")} group={isGroup} onVote={(i) => void vote(dm.msgId, i)} />
                      ) : null}
                      <span className="dm-meta">
                        {fmtTime(dm.at)}
                        {dm.mine && (seen > 0 ? <CheckCheck size={13} className="text-gold" /> : <Check size={13} className="opacity-60" />)}
                      </span>
                    </div>
                    {rx && rx.length > 0 && (
                      <div className={`dm-rx ${dm.mine ? "mine" : ""}`}>{Object.entries(rx.reduce<Record<string, number>>((a, r) => { a[r.e] = (a[r.e] ?? 0) + 1; return a; }, {})).map(([e, n]) => <span key={e}>{e}{n > 1 ? ` ${n}` : ""}</span>)}</div>
                    )}
                    {reactFor === dm.msgId && (
                      <div className={`dm-rxbar ${dm.mine ? "mine" : ""}`} onClick={(e) => e.stopPropagation()}>
                        {REACTIONS.map((e) => <button key={e} type="button" onClick={() => void react(dm.msgId, e)}>{e}</button>)}
                      </div>
                    )}
                  </div>
                </div>
                {dm.mine && i === lastMineIdx && seen > 0 && <p className="text-right text-[10px] text-ink-faint mt-0.5 pr-1">{isGroup ? `Vu par ${seen}` : "Lu"}</p>}
              </div>
            );
          })
        )}
        {typing && <div className="px-3"><div className="dm-line"><div className="dm-bubble dm-typing"><span /><span /><span /></div></div></div>}
        <div className="h-3" />
      </div>

      <footer className="dm-composer">
        {err && <p className="text-xs text-riseNeg px-1 pb-1.5">{err}</p>}
        {rec ? (
          <div className="dm-rec">
            <button type="button" onClick={() => void stopVoice(false)} className="dm-icon-btn" aria-label="Annuler"><Trash2 size={18} /></button>
            <span className="dm-rec-dot" />
            <span className="dm-rec-wave" aria-hidden="true">{Array.from({ length: 18 }).map((_, i) => <i key={i} style={{ animationDelay: `${(i % 6) * 0.09}s` }} />)}</span>
            <span className="text-sm font-bold tabular-nums">{Math.floor(rec.secs / 60)}:{String(rec.secs % 60).padStart(2, "0")}</span>
            <button type="button" onClick={() => void stopVoice(true)} className="dm-send" aria-label="Envoyer le vocal"><Send size={18} /></button>
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <button type="button" onClick={() => { (document.activeElement as HTMLElement | null)?.blur?.(); setAttach(attach ? null : "menu"); }} className={`dm-plus ${attach ? "open" : ""}`} aria-label="Plus"><Plus size={22} /></button>
            <div className="dm-field">
              <ComposerField
                value={text}
                onChange={(v) => { setText(v.slice(0, 4000)); c.pingTyping(myName.split(" ")[0]); }}
                onEnter={() => void submit()}
                onFocus={() => setAttach(null)}
              />
              {!text.trim() && (
                <span className="dm-field-tools">
                  <button type="button" onClick={() => camRef.current?.click()} aria-label="Appareil photo"><Camera size={19} /></button>
                  <button type="button" onClick={() => fileRef.current?.click()} aria-label="Photos"><ImageIcon size={19} /></button>
                  <button type="button" onClick={() => setAttach(attach === "gimmick" ? null : "gimmick")} aria-label="Gimmick"><Music2 size={19} /></button>
                </span>
              )}
            </div>
            {text.trim() ? (
              <button type="button" onClick={() => void submit()} disabled={busy} className="dm-send" aria-label="Envoyer">{busy ? <BrandLoader size="sm" /> : <Send size={18} />}</button>
            ) : (
              <button type="button" onClick={() => void startVoice()} disabled={busy} className="dm-send" aria-label="Message vocal">{busy ? <BrandLoader size="sm" /> : <Mic size={19} />}</button>
            )}
          </div>
        )}
        {attach === "menu" && (
          <>
            <div className="dm-menu-backdrop" onClick={() => setAttach(null)} />
            <div className="dm-menu" role="menu">
              <button type="button" onClick={() => { setAttach(null); camRef.current?.click(); }}><span className="dm-menu-ic" style={{ background: "#2b2b30" }}><Camera size={20} /></span>Appareil photo</button>
              <button type="button" onClick={() => { setAttach(null); fileRef.current?.click(); }}><span className="dm-menu-ic" style={{ background: "#f5e8e8", color: "#0a0707" }}><ImageIcon size={20} /></span>Photos</button>
              <button type="button" onClick={() => setAttach("track")}><span className="dm-menu-ic" style={{ background: "linear-gradient(135deg,#f0001c,#8a0010)" }}><Music2 size={20} /></span>Son<small>Deezer · Spotify</small></button>
              <button type="button" onClick={() => setAttach("gimmick")}><span className="dm-menu-ic" style={{ background: "linear-gradient(135deg,#ff3b4e,#f0001c)" }}><Mic size={20} /></span>Gimmick<small>un ad-lib de rappeur</small></button>
              <button type="button" onClick={() => setAttach("challenge")}><span className="dm-menu-ic" style={{ background: "#f0001c", boxShadow: "0 0 16px rgba(240,0,28,.6)" }}><Swords size={20} /></span>Défi<small>score à battre</small></button>
              <button type="button" onClick={() => setAttach("poll")}><span className="dm-menu-ic" style={{ background: "linear-gradient(135deg,#8a0010,#3a0006)" }}><BarChart3 size={20} /></span>Sondage</button>
              <button type="button" onClick={() => void startVoice()}><span className="dm-menu-ic" style={{ background: "#2b2b30" }}><Mic size={20} /></span>Message vocal</button>
            </div>
          </>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void sendPhoto(f); }} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void sendPhoto(f); }} />
      </footer>

      {attach === "track" && <TrackPicker onPick={sendTrack} onClose={() => setAttach(null)} />}
      {attach === "challenge" && <ChallengePicker userId={user.id} onPick={sendChallenge} onClose={() => setAttach(null)} />}
      {attach === "gimmick" && <GimmickPicker onPick={sendGimmick} onClose={() => setAttach(null)} />}
      {attach === "poll" && <PollComposer onSend={sendPoll} onClose={() => setAttach(null)} />}
      {info && isGroup && <GroupInfoSheet chat={chat} me={user.id} onClose={() => setInfo(false)} onChanged={() => void c.refresh()} />}
      {viewer && <div className="dm-viewer" onClick={() => setViewer(null)}><img src={viewer} alt="" /><button type="button" className="dm-icon-btn absolute top-4 right-4" aria-label="Fermer"><X size={22} /></button></div>}
    </div>
    <aside className="chat-info" aria-label="Infos de la conversation">
      {isGroup ? (
        <GroupInfoSheet panel chat={chat} me={user.id} onClose={() => {}} onChanged={() => void c.refresh()} />
      ) : (
        <div className="text-center">
          <span className="inline-block"><ChatAvatar kind="dm" others={[peer]} size={84} /></span>
          <p className="font-display text-xl font-bold mt-3 flex items-center justify-center gap-1.5">{peer.display_name ?? "Joueur"}{peer.verified && <VerifiedBadge size={15} />}</p>
          {peer.username && <p className="text-sm text-ink-faint">@{peer.username}</p>}
          <p className="text-xs mt-1">{isOnline(peer) ? <span className="text-[#6fe3a1]">En ligne</span> : <span className="text-ink-faint">Hors ligne</span>}</p>
          <div className="grid gap-2 mt-5">
            {peer.username && <a href={`/profil/${peer.username}`} className="chat-info-btn">Voir le profil</a>}
            <button type="button" onClick={() => setAttach("challenge")} className="chat-info-btn"><Swords size={16} /> Défier au blind test</button>
            <button type="button" onClick={() => togglePin(chat.id)} className="chat-info-btn">{pinned ? <><PinOff size={16} /> Désépingler</> : <><Pin size={16} /> Épingler la conversation</>}</button>
          </div>
        </div>
      )}
      <div className="mt-6"><PrivacyNote /></div>
    </aside>
    </>
  );
}

/* ── Choisir un son ─────────────────────────────────────────────────────── */
type SearchTrack = { id: string; title: string; artistName: string; coverUrl: string | null; previewUrl: string };

function TrackPicker({ onPick, onClose }: { onPick: (t: { id: number | null; title: string; artist: string; cover: string | null; preview: string | null }) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<SearchTrack[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      const j = await fetch(`/api/blindtest/search?q=${encodeURIComponent(q.trim())}`).then((r) => r.json()).catch(() => ({ tracks: [] }));
      setRes((j.tracks ?? []) as SearchTrack[]); setLoading(false);
    }, 280);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <Sheet title="Envoyer un son" onClose={onClose}>
      <label className="dm-search mb-3"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Titre ou artiste" aria-label="Chercher un son" enterKeyHint="search" /></label>
      {loading && <div className="py-6 grid place-items-center"><BrandLoader size="sm" /></div>}
      <div className="divide-y divide-white/6">
        {res.map((t) => (
          <div key={t.id} className="flex items-center gap-3 py-2.5">
            {t.coverUrl ? <img src={t.coverUrl} alt="" className="w-12 h-12 rounded-lg object-cover" /> : <span className="w-12 h-12 rounded-lg bg-white/6" />}
            <button type="button" onClick={() => onPick({ id: Number(t.id) || null, title: t.title, artist: t.artistName, cover: t.coverUrl, preview: t.previewUrl })} className="min-w-0 flex-1 text-left">
              <span className="block text-sm font-bold truncate">{t.title}</span><span className="block text-xs text-ink-muted truncate">{t.artistName}</span>
            </button>
            <PreviewButton id={`pick-${t.id}`} src={t.previewUrl} trackId={t.id} size={36} />
            <button type="button" onClick={() => onPick({ id: Number(t.id) || null, title: t.title, artist: t.artistName, cover: t.coverUrl, preview: t.previewUrl })} className="dm-send" aria-label="Envoyer"><Send size={15} /></button>
          </div>
        ))}
      </div>
      {!loading && q.trim().length >= 2 && res.length === 0 && <p className="text-sm text-ink-faint text-center py-6">Rien trouvé.</p>}
    </Sheet>
  );
}

/* ── Lancer un défi ─────────────────────────────────────────────────────── */
function ChallengePicker({ userId, onPick, onClose }: { userId: string; onPick: (theme: string, label: string, score: number | null) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [best, setBest] = useState<Record<string, number>>({});
  useEffect(() => {
    createClient().from("blindtest_scores").select("theme,points").eq("user_id", userId).order("points", { ascending: false }).limit(300).then(({ data }) => {
      const b: Record<string, number> = {};
      for (const r of data ?? []) if (!(r.theme in b)) b[r.theme] = r.points;
      setBest(b);
    });
  }, [userId]);
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const list = THEME_OPTIONS.filter((t) => t.category !== "Gimmicks" && (!q || norm(`${t.label} ${t.keywords ?? ""}`).includes(norm(q))));
  const played = list.filter((t) => best[t.id] != null);
  const rest = list.filter((t) => best[t.id] == null);
  const Row = ({ t }: { t: (typeof THEME_OPTIONS)[number] }) => (
    <button type="button" onClick={() => onPick(t.id, t.label, best[t.id] ?? null)} className="flex items-center gap-3 w-full py-2.5 text-left">
      <span className="w-10 h-10 rounded-xl bg-white/6 grid place-items-center text-gold"><t.Icon size={18} /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-bold truncate">{t.label}</span><span className="block text-xs text-ink-muted truncate">{best[t.id] != null ? `Ton record : ${best[t.id]} pts` : t.text}</span></span>
      <Swords size={16} className="text-ink-faint" />
    </button>
  );
  return (
    <Sheet title="Lancer un défi" onClose={onClose}>
      <label className="dm-search mb-3"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Un artiste, une époque, une région…" aria-label="Chercher un thème" enterKeyHint="search" /></label>
      {played.length > 0 && <><p className="stage-kicker mb-1">Tes records</p><div className="divide-y divide-white/6 mb-4">{played.slice(0, 12).map((t) => <Row key={t.id} t={t} />)}</div></>}
      <div className="divide-y divide-white/6">{rest.slice(0, 40).map((t) => <Row key={t.id} t={t} />)}</div>
    </Sheet>
  );
}

/* ── Vocal chiffré ──────────────────────────────────────────────────────── */
const blobCache = new Map<string, Promise<string | null>>();
function useDecryptedUrl(path: string, key: string, iv: string, mime: string) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let pr = blobCache.get(path);
    if (!pr) {
      pr = (async () => {
        const url = createClient().storage.from("dm").getPublicUrl(path).data.publicUrl;
        const res = await fetch(url);
        if (!res.ok) return null;
        const blob = await decryptBlob(await res.arrayBuffer(), key, iv, mime);
        return blob ? URL.createObjectURL(blob) : null;
      })();
      blobCache.set(path, pr);
    }
    pr.then((u) => { if (alive) setSrc(u); });
    return () => { alive = false; };
  }, [path, key, iv, mime]);
  return src;
}

const BARS = [4, 9, 14, 7, 18, 11, 6, 16, 9, 13, 5, 17, 10, 7, 15, 8, 12, 6, 14, 9, 5, 11, 16, 7];
function VoiceBubble({ p, mine }: { p: Extract<DMPayload, { k: "voice" }>; mine: boolean }) {
  const src = useDecryptedUrl(p.path, p.key, p.iv, p.mime);
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [prog, setProg] = useState(0);
  function toggle() {
    const a = ref.current; if (!a) return;
    if (playing) { a.pause(); } else { void a.play(); }
  }
  return (
    <div className={`dm-voice ${mine ? "mine" : ""}`}>
      <button type="button" onClick={toggle} disabled={!src} className="dm-voice-btn" aria-label={playing ? "Pause" : "Écouter"}>{src ? (playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />) : <Clock size={13} />}</button>
      <span className="dm-voice-wave" aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ height: h, opacity: prog > i / BARS.length ? 1 : 0.4 }} />)}</span>
      <span className="text-[11px] font-bold tabular-nums">{Math.floor(p.secs / 60)}:{String(p.secs % 60).padStart(2, "0")}</span>
      {src && <audio ref={ref} src={src} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); }} onEnded={() => { setPlaying(false); setProg(0); }} onTimeUpdate={(e) => { const a = e.currentTarget; if (a.duration) setProg(a.currentTime / a.duration); }} />}
    </div>
  );
}

/* ── Gimmick (ad-lib de rappeur) ────────────────────────────────────────── */
function GimmickBubble({ p }: { p: Extract<DMPayload, { k: "gimmick" }> }) {
  const g = GIMMICKS.find((x) => x.id === p.id);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLAudioElement>(null);
  if (!g) return <span className="px-2 py-1 text-sm">🎤 Gimmick</span>;
  return (
    <button type="button" onClick={() => { const a = ref.current; if (!a) return; if (playing) a.pause(); else { a.currentTime = 0; void a.play(); } }} className="dm-gimmick">
      <span className="dm-gimmick-ic">{playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}</span>
      <span className="min-w-0 text-left"><span className="block text-[14px] font-extrabold truncate">« {g.label} »</span><span className="block text-[11px] text-ink-muted">{g.artist} · {g.seconds.toFixed(0)} s</span></span>
      <audio ref={ref} src={`/audio/gimmicks/${g.id}.mp3`} preload="none" onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); }} onEnded={() => { setPlaying(false); }} />
    </button>
  );
}

function GimmickPicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [q, setQ] = useState("");
  function preview(g: Gimmick) {
    if (playing === g.id) { audio.current?.pause(); setPlaying(null); return; }
    audio.current?.pause();
    const a = new Audio(`/audio/gimmicks/${g.id}.mp3`); audio.current = a;
    a.onended = () => setPlaying(null);
    setPlaying(g.id); void a.play();
  }
  useEffect(() => () => audio.current?.pause(), []);
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const list = GIMMICKS.filter((g) => !q || norm(`${g.artist} ${g.label}`).includes(norm(q)));
  const byArtist = new Map<string, Gimmick[]>();
  for (const g of list) byArtist.set(g.artist, [...(byArtist.get(g.artist) ?? []), g]);
  return (
    <Sheet title="Envoyer un gimmick" onClose={onClose}>
      <label className="dm-search mb-3"><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kaaris, Ninho, Koba…" aria-label="Chercher" enterKeyHint="search" /></label>
      {[...byArtist.entries()].map(([artist, gs]) => (
        <section key={artist} className="mb-3">
          <p className="stage-kicker mb-1">{artist}</p>
          <div className="divide-y divide-white/6">
            {gs.map((g) => (
              <div key={g.id} className="flex items-center gap-3 py-2">
                <button type="button" onClick={() => preview(g)} className="dm-gimmick-ic" aria-label="Écouter">{playing === g.id ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}</button>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold truncate">« {g.label} »</span><span className="block text-[11px] text-ink-faint">{g.seconds.toFixed(0)} s{g.kind === "meme" ? " · mème" : ""}</span></span>
                <button type="button" onClick={() => onPick(g.id)} className="dm-send" aria-label="Envoyer"><Send size={15} /></button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </Sheet>
  );
}

/* ── Invitation dans un salon ───────────────────────────────────────────── */
function InviteBubble({ p, mine, from }: { p: Extract<DMPayload, { k: "invite" }>; mine: boolean; from: string }) {
  const href = `/jouer?mode=online&room=${encodeURIComponent(p.code)}`;
  return (
    <div className="dm-challenge">
      <span className="dm-challenge-icon"><Swords size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] uppercase tracking-wider font-bold text-gold">Salon privé</span>
        <span className="block text-[15px] font-extrabold leading-tight">{p.label}</span>
        <span className="block text-[12px] text-ink-muted">{mine ? "Ton invitation · " : `${from} t'invite · `}code {p.code}{p.rounds ? ` · ${p.rounds} manches` : ""}</span>
      </span>
      <a href={href} className="sticker sticker-sm shrink-0">{mine ? "Ouvrir" : "Rejoindre"}</a>
    </div>
  );
}

/* ── Sondage ────────────────────────────────────────────────────────────── */
function PollBubble({ p, votes, me, peerName, group = false, onVote }: { p: Extract<DMPayload, { k: "poll" }>; votes: Map<string, number> | undefined; me: string; peerName: string; group?: boolean; onVote: (i: number) => void }) {
  const counts = p.options.map((_, i) => [...(votes?.values() ?? [])].filter((v) => v === i).length);
  const total = counts.reduce((a, b) => a + b, 0);
  const mine = votes?.get(me);
  return (
    <div className="dm-poll">
      <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-bold text-gold mb-1"><BarChart3 size={12} /> Sondage</span>
      <p className="text-[15px] font-extrabold leading-tight mb-2">{p.q}</p>
      <div className="space-y-1.5">
        {p.options.map((o, i) => {
          const pct = total ? Math.round((counts[i] / total) * 100) : 0;
          return (
            <button key={i} type="button" onClick={() => onVote(i)} className="dm-poll-opt" data-mine={mine === i}>
              <span className="dm-poll-fill" style={{ width: `${pct}%` }} />
              <span className="relative flex items-center justify-between gap-2"><span className="truncate">{mine === i ? "✓ " : ""}{o}</span><span className="text-[11px] font-bold shrink-0">{total ? `${pct}%` : ""}</span></span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-ink-faint mt-2">{total === 0 ? "Personne n'a encore voté" : group ? `${total} vote${total > 1 ? "s" : ""}` : total === 1 ? (mine != null ? "Toi seul as voté" : `${peerName} a voté`) : "Vous avez voté tous les deux"}</p>
    </div>
  );
}

function PollComposer({ onSend, onClose }: { onSend: (q: string, options: string[]) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const clean = opts.map((o) => o.trim()).filter(Boolean);
  const ok = q.trim().length > 1 && clean.length >= 2;
  return (
    <Sheet title="Sondage" onClose={onClose}>
      <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 120))} placeholder="Ta question (ex : meilleur album de Ninho ?)" className="dm-text mb-3" aria-label="Question" />
      <div className="space-y-2 mb-3">
        {opts.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value.slice(0, 60) : x)))} placeholder={`Option ${i + 1}`} className="dm-text flex-1" aria-label={`Option ${i + 1}`} />
            {opts.length > 2 && <button type="button" onClick={() => setOpts(opts.filter((_, j) => j !== i))} className="dm-icon-btn" aria-label="Retirer"><X size={16} /></button>}
          </div>
        ))}
        {opts.length < 5 && <button type="button" onClick={() => setOpts([...opts, ""])} className="text-sm text-gold font-bold px-1">+ Ajouter une option</button>}
      </div>
      <button type="button" disabled={!ok} onClick={() => onSend(q.trim(), clean)} className="sticker w-full justify-center disabled:opacity-40">Envoyer le sondage</button>
    </Sheet>
  );
}

function PanelWrap({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-3"><p className="font-display text-lg font-bold">{title}</p><button type="button" onClick={onClose} className="dm-icon-btn" aria-label="Retour"><X size={18} /></button></div>
      {children}
    </div>
  );
}

function GroupInfoSheet({ chat, me, onClose, onChanged, panel = false }: { chat: ChatInfo; me: string; onClose: () => void; onChanged: () => void; panel?: boolean }) {
  const W = panel ? PanelWrap : Sheet;
  const friends = useFriends(me);
  const router = useRouter();
  const amAdmin = chat.members.find((m) => m.id === me)?.role === "admin";
  const [mode, setMode] = useState<"view" | "add" | "rename">("view");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState(chat.title ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const inGroup = new Set(chat.members.map((m) => m.id));
  const addable = (friends ?? []).filter((f) => !inGroup.has(f.id));
  const run = async (action: string, extra: Record<string, unknown>, after?: () => void) => {
    setBusy(true); setErr(null);
    const r = await chatAction(chat.id, action, extra);
    setBusy(false);
    if (!r.ok) { setErr(r.data?.error === "too_many" ? "30 personnes au maximum dans un groupe." : "Action impossible pour le moment."); return; }
    onChanged(); after?.();
  };

  if (mode === "add") return (
    <W title="Ajouter des amis" onClose={() => setMode("view")}>
      <FriendPicker friends={addable} picked={picked} onToggle={(id) => setPicked((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; })} />
      {err && <p className="text-xs text-riseNeg mt-3">{err}</p>}
      <button type="button" disabled={!picked.size || busy} onClick={() => void run("add", { userIds: [...picked] }, () => { setPicked(new Set()); setMode("view"); })} className="sticker w-full h-12 mt-4 disabled:opacity-40">{busy ? "Ajout…" : `Ajouter${picked.size ? ` (${picked.size})` : ""}`}</button>
    </W>
  );
  if (mode === "rename") return (
    <W title="Renommer le groupe" onClose={() => setMode("view")}>
      <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 40))} aria-label="Nom du groupe" style={{ background: "rgba(255,255,255,.06)", color: "var(--ink)" }} className="w-full h-12 rounded-2xl border border-white/10 px-4 text-[15px] outline-none focus:border-gold/60" autoComplete="off" />
      {err && <p className="text-xs text-riseNeg mt-3">{err}</p>}
      <button type="button" disabled={!title.trim() || busy} onClick={() => void run("rename", { title: title.trim() }, () => setMode("view"))} className="sticker w-full h-12 mt-4 disabled:opacity-40">{busy ? "Enregistrement…" : "Enregistrer"}</button>
    </W>
  );
  const body = (
    <>
      <div className="flex gap-2 mb-4">
        <button type="button" onClick={() => setMode("add")} className="flex-1 h-11 rounded-2xl bg-white/8 border border-white/10 text-sm font-bold inline-flex items-center justify-center gap-1.5"><UserPlus size={16} /> Ajouter</button>
        {amAdmin && <button type="button" onClick={() => setMode("rename")} className="flex-1 h-11 rounded-2xl bg-white/8 border border-white/10 text-sm font-bold inline-flex items-center justify-center gap-1.5"><Pencil size={15} /> Renommer</button>}
      </div>
      <p className="text-xs text-ink-faint mb-1.5">{chat.members.length} membres</p>
      <ul className="space-y-1">
        {chat.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-1 py-1.5">
            <a href={m.username ? `/profil/${m.username}` : "#"} className="flex items-center gap-3 min-w-0 flex-1">
              <ChatAvatar kind="dm" others={[m]} size={40} />
              <span className="min-w-0"><span className="flex items-center gap-1 text-[15px] font-bold truncate">{m.id === me ? "Toi" : (m.display_name ?? "Joueur")}{m.verified && <VerifiedBadge size={13} />}</span><span className="block text-[11px]">{m.role === "admin" ? <span className="text-gold">Admin du groupe</span> : isOnline(m) ? <span className="text-[#6fe3a1]">En ligne</span> : <span className="text-ink-faint">Hors ligne</span>}</span></span>
            </a>
            {amAdmin && m.id !== me && <button type="button" disabled={busy} onClick={() => void run("remove", { userId: m.id })} className="text-xs text-ink-faint hover:text-riseNeg px-2 py-1">Retirer</button>}
          </li>
        ))}
      </ul>
      {err && <p className="text-xs text-riseNeg mt-3">{err}</p>}
      {confirmLeave ? (
        <div className="mt-5 rounded-2xl border border-white/10 p-3">
          <p className="text-sm mb-3">Quitter « {chat.title ?? "ce groupe"} » ? Tu ne verras plus ses messages.</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirmLeave(false)} className="flex-1 h-10 rounded-xl bg-white/8 text-sm font-bold">Annuler</button>
            <button type="button" disabled={busy} onClick={() => void run("leave", {}, () => { window.dispatchEvent(new Event("drf:chat-refresh")); router.push("/messages"); })} className="flex-1 h-10 rounded-xl bg-[#f0001c] text-sm font-bold">Quitter</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmLeave(true)} className="mt-5 w-full h-11 rounded-2xl border border-white/10 text-sm font-bold text-riseNeg inline-flex items-center justify-center gap-1.5"><LogOut size={15} /> Quitter le groupe</button>
      )}
    </>
  );
  return panel ? (
    <div>
      <div className="text-center mb-5">
        <span className="inline-block"><ChatAvatar kind="group" others={chat.members.filter((m) => m.id !== me)} size={84} /></span>
        <p className="font-display text-xl font-bold mt-3">{chat.title ?? "Groupe"}</p>
        <p className="text-sm text-ink-faint">Groupe · {chat.members.length} membres</p>
      </div>
      {body}
    </div>
  ) : <Sheet title={chat.title ?? "Groupe"} onClose={onClose}>{body}</Sheet>;
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <>
      <div className="dm-sheet-backdrop" onClick={onClose} />
      <div className="dm-sheet" role="dialog" aria-label={title}>
        <div className="flex items-center justify-between mb-3"><p className="font-display text-lg font-bold">{title}</p><button type="button" onClick={onClose} className="dm-icon-btn" aria-label="Fermer"><X size={20} /></button></div>
        <div className="overflow-y-auto min-h-0 flex-1 pb-2" data-lenis-prevent>{children}</div>
      </div>
    </>
  );
}

/* ── Réduire une photo avant chiffrement (max 1280 px, JPEG) ───────────── */
async function shrink(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return { blob: file, w: 0, h: 0 };
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.85));
  return { blob: blob ?? file, w, h };
}

/*
 * Le champ d'écriture : une zone éditable plutôt qu'un <textarea>. Sur iPhone, Safari affiche
 * au-dessus du clavier une barre « précédent / suivant / OK » pour les champs de formulaire ;
 * une zone éditable n'en est pas un, donc le clavier s'ouvre sans cette barre, comme dans une app.
 */
export function ComposerField({ value, onChange, onEnter, onFocus }: { value: string; onChange: (v: string) => void; onEnter: () => void; onFocus: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.innerText.replace(/\n$/, "") !== value) el.textContent = value;
  }, [value]);
  return (
    <div
      ref={ref}
      role="textbox"
      aria-multiline="true"
      aria-label="Message"
      data-placeholder="Message"
      contentEditable
      suppressContentEditableWarning
      tabIndex={0}
      enterKeyHint="send"
      autoCapitalize="sentences"
      spellCheck
      className="dm-input dm-input-ce"
      onInput={(e) => { const el = e.currentTarget; const v = el.innerText.replace(/\n$/, ""); if (!v) el.innerHTML = ""; onChange(v); }}
      onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
      onDrop={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) { e.preventDefault(); onEnter(); } }}
      onFocus={onFocus}
    />
  );
}
