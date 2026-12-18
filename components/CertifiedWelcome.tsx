"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Share2, Check, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/useUser";
import VerifiedBadge from "@/components/VerifiedBadge";
import { referralLink, REFERRAL_CONTEST } from "@/lib/referral";

/*
 * « Tu es certifié » — affiché UNE fois, à la première visite après que l'admin a certifié
 * le compte. Le serveur pose une notification (dedupe "certified") au moment de la
 * certification ; tant qu'elle n'est pas lue, cette fenêtre s'ouvre (jamais pendant une
 * partie). Elle remercie le joueur et lui tend son lien d'invitation : un joueur certifié
 * est le meilleur ambassadeur du jeu.
 */
const DEDUPE = "certified";

export default function CertifiedWelcome() {
  const { user } = useUser();
  const pathname = usePathname();
  const [notifId, setNotifId] = useState<number | null>(null);
  const [link, setLink] = useState<string>("https://dailyrapfrance.best");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user || user.is_anonymous || notifId) return;
    if (/^\/(jouer|ecran|admin|b\/|rejoindre)/.test(pathname ?? "")) return;
    let cancelled = false;
    const supabase = createClient();
    supabase.from("notifications").select("id").eq("user_id", user.id).eq("dedupe", DEDUPE).is("read_at", null).limit(1).maybeSingle().then(({ data }) => {
      if (cancelled || !data) return;
      setNotifId(data.id as number);
      fetch("/api/referral/me").then((r) => r.json()).then((d) => { if (!cancelled && d?.code) setLink(referralLink(d.code)); }).catch(() => {});
    });
    return () => { cancelled = true; };
  }, [user, pathname, notifId]);

  if (!notifId || !user) return null;

  function close() {
    const id = notifId;
    setNotifId(null);
    if (id) void createClient().from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  }
  async function share() {
    const text = "Je suis certifié sur DailyRapFrance, le blind test rap français. Viens me défier :";
    try {
      if (navigator.share) {
        await navigator.share({ title: "DailyRapFrance — Blind test rap français", text, url: link });
      } else {
        await navigator.clipboard.writeText(`${text} ${link}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
      void fetch("/api/referral/share", { method: "POST", keepalive: true }).catch(() => {});
    } catch {
      /* partage annulé : on laisse la fenêtre ouverte */
    }
  }

  return (
    <div className="fixed inset-0 z-[300] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="cert-title">
      <div className="ticket p-6 w-full max-w-sm solved-pop text-center relative">
        <button type="button" onClick={close} aria-label="Fermer" className="absolute right-3 top-3 w-9 h-9 rounded-full bg-white/6 border border-white/10 grid place-items-center text-ink-muted hover:text-ink">
          <X size={16} />
        </button>
        <span className="inline-grid place-items-center w-16 h-16 rounded-full bg-white/8 mb-4"><VerifiedBadge size={38} /></span>
        <h2 id="cert-title" className="font-display text-3xl font-extrabold leading-[0.95] tracking-tight">Tu es certifié.</h2>
        <p className="text-sm text-ink-muted mt-3">
          Merci. Tu fais partie des joueurs les plus actifs du blind test, et ça se voit maintenant : le badge s&apos;affiche à côté de ton nom, sur ton profil, dans les salons et au classement.
        </p>
        <p className="text-sm text-ink mt-4 font-semibold">Fais découvrir le jeu à tes potes.</p>
        <p className="text-xs text-ink-faint mt-1">Chaque ami inscrit avec ton lien = 1 chance au tirage : {REFERRAL_CONTEST.short}.</p>
        <button type="button" onClick={share} className="sticker w-full h-14 mt-4">
          {copied ? <><Check size={18} /> Lien copié</> : <><Share2 size={18} /> Partager mon lien</>}
        </button>
        <button type="button" onClick={close} className="mt-3 text-sm text-ink-faint hover:text-ink">Plus tard</button>
      </div>
    </div>
  );
}
