"use client";

import { useEffect, useMemo, useState } from "react";
import { Play, Check, Share2, Flame, Trophy } from "lucide-react";
import { getDailyTheme } from "@/lib/themes";
import { weeklyNumber, formatCountdownLong, msUntilNextWeekly, playedThisWeek, getStreak } from "@/lib/dailyStreak";
import { configToSearch, DEFAULT_CONFIG } from "@/lib/presets";
import { shareOrCopy } from "@/lib/share";
import BrandMark from "@/components/BrandMark";
import StreakStrip from "@/components/StreakStrip";

/*
 * Le défi de la semaine — le bloc le plus important de l'accueil. Une seule action primaire :
 * jouer. Le thème est imposé et identique pour tout le monde, il change chaque lundi à minuit
 * (Paris) ; le classement du défi est la raison de rejouer dans la semaine.
 */
export default function DailyCard({ variant = "hero" }: { variant?: "hero" | "compact" | "band" }) {
  const theme = useMemo(() => getDailyTheme(), []);
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [streak, setStreak] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => setLeft(msUntilNextWeekly());
    tick();
    const id = setInterval(tick, 1000);
    const refresh = () => {
      setDone(playedThisWeek());
      setStreak(getStreak());
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const number = weeklyNumber();
  const href = `/jouer?${configToSearch({ ...DEFAULT_CONFIG, theme: theme.id }, { daily: "1", autostart: "1" })}`;

  async function invite() {
    const res = await shareOrCopy({
      title: "Défi de la semaine — Blind Test Rap FR",
      text: `Défi DailyRap #${number} : ${theme.label}. Tu fais mieux que moi ? 🎤\nhttps://dailyrapfrance.best${href}`,
    });
    if (res === "copied") {
      setToast("Lien copié — colle-le dans le groupe");
      setTimeout(() => setToast(null), 2200);
    }
  }

  if (variant === "compact") {
    return (
      <a href={href} className="action-row" data-primary={!done}>
        <span className={`w-11 h-11 rounded-xl grid place-items-center shrink-0 ${done ? "bg-gold/15 text-gold" : "bg-white/15 text-white"}`}>
          {done ? <Check size={20} strokeWidth={3} /> : <Flame size={20} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-[11px] font-bold uppercase tracking-wider ${done ? "text-gold" : "text-white/80"}`}>Défi de la semaine</span>
          <span className="block font-display text-base font-extrabold leading-tight truncate">{theme.label.replace(/^Blind Test /i, "")}</span>
        </span>
        <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${done ? "bg-gold/15 text-gold" : "bg-white/15 text-white"}`}>
          {done ? <><Check size={11} strokeWidth={3} /> Joué</> : "Jusqu'à dim."}
        </span>
      </a>
    );
  }

  const subject = theme.label.replace(/^Blind Test /i, "");

  // « band » : la version de l'accueil — pas de carte, juste la typo de la marque, comme le haut de page.
  if (variant === "band") {
    const m = subject.match(/^(.*?\s(?:de|du|des|d'))\s*(.+)$/i);
    return (
      <section className="h3-band-txt" aria-labelledby="daily-title">
        <p className="h3-band-k"><span className="h3-dot" aria-hidden="true" /> Défi de la semaine #{number}<span className="h3-band-state">{done ? <><Check size={12} strokeWidth={3} /> Joué</> : "Jusqu'à dimanche"}</span></p>
        <h2 id="daily-title" className="h3-title h3-band-title">{m ? <>{m[1]} <em>{m[2]}</em></> : subject}</h2>
        <p className="h3-sub max-w-md">
          {theme.id.startsWith("artist-") ? `Que des sons ${/^[aeiouyéèêhAEIOUYÉ]/.test(subject) ? "d'" : "de "}${subject}.` : `${theme.text}.`} 10 extraits, le même thème pour tout le monde. Ton meilleur score compte au classement.
        </p>
        <div className="h3-band-cta">
          <a href={href} className="sticker h-14 px-8 text-base"><Play size={18} fill="currentColor" /> {done ? "Rejouer le défi" : "Jouer le défi"}</a>
          <button type="button" onClick={invite} className="sticker sticker-ghost h-14 px-6 text-sm"><Share2 size={16} /> Défier un pote</button>
          <a href="/blindtest/defi" className="h3-band-link"><Trophy size={15} /> Classement</a>
        </div>
        {streak > 0 && <div className="mt-6"><StreakStrip /></div>}
        {toast && <div className="toast" role="status">{toast}</div>}
      </section>
    );
  }

  return (
    <section className="daily-card p-6 sm:p-8" aria-labelledby="daily-title">
      <BrandMark className="mark-watermark text-white" size="58%" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3 mb-5">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-white/85">
            <span className="w-2 h-2 rounded-full bg-glow animate-pulse" aria-hidden="true" />
            Défi de la semaine
          </span>
          {done ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white"><Check size={12} strokeWidth={3} /> Joué cette semaine</span>
          ) : (
            <span className="rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white/85">Jusqu'à dimanche</span>
          )}
        </div>

        <h2 id="daily-title" className="poster-title text-4xl sm:text-5xl md:text-6xl text-white max-w-xl">
          {theme.label}
        </h2>
        <p className="mt-3 text-sm sm:text-base text-white/80 max-w-md">
          {theme.id.startsWith("artist-") ? `Que des sons ${/^[aeiouyéèêhAEIOUYÉ]/.test(subject) ? "d'" : "de "}${subject}.` : `${theme.text}.`} 10 extraits, le même thème pour tout le monde. Ton meilleur score compte au classement.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <a href={href} className="game-btn game-btn-primary h-14 px-7 text-base gap-2.5 w-full">
            <Play size={20} fill="currentColor" />
            {done ? "Rejouer pour battre mon score" : "Jouer le défi"}
          </a>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={invite} className="inline-flex items-center justify-center gap-2 h-12 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-medium text-white transition-colors">
              <Share2 size={16} /> Défier un pote
            </button>
            <a href="/blindtest/defi" className="inline-flex items-center justify-center gap-2 h-12 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-medium text-white transition-colors">
              <Trophy size={16} /> Classement
            </a>
          </div>
        </div>

        {streak > 0 && (
          <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-between gap-4 flex-wrap">
            <StreakStrip />
            {streak >= 7 && <span className="text-xs text-white/70">Série protégée : un jour manqué est pardonné.</span>}
          </div>
        )}
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </section>
  );
}
