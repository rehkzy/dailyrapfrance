"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Icon } from "@iconify/react";
import { createClient } from "@/lib/supabase/client";
import { SOCIALS, cleanHandle, cleanArtists, type SocialId } from "@/lib/socials";

/* Le côté « réseau » du profil : ville, son du moment, top 3 artistes, liens vers ses réseaux. Tout est facultatif. */
export default function ProfileSocialForm({ userId, initial }: {
  userId: string;
  initial: { socials: Record<string, string>; city: string | null; now_playing: string | null; top_artists: string[] };
}) {
  const supabase = createClient();
  const [city, setCity] = useState(initial.city ?? "");
  const [track, setTrack] = useState(initial.now_playing ?? "");
  const [artists, setArtists] = useState<string[]>([0, 1, 2].map((i) => initial.top_artists[i] ?? ""));
  const [handles, setHandles] = useState<Record<string, string>>(initial.socials ?? {});
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const [bad, setBad] = useState<string[]>([]);

  async function save() {
    const socials: Record<string, string> = {};
    const invalid: string[] = [];
    for (const s of SOCIALS) {
      const raw = (handles[s.id] ?? "").trim();
      if (!raw) continue;
      const h = cleanHandle(s.id as SocialId, raw);
      if (h) socials[s.id] = h; else invalid.push(s.label);
    }
    setBad(invalid);
    if (invalid.length) { setState("idle"); return; }
    setState("busy");
    const { error } = await supabase.from("profiles").update({
      socials,
      city: city.trim().slice(0, 40) || null,
      now_playing: track.trim().slice(0, 80) || null,
      top_artists: cleanArtists(artists),
    }).eq("id", userId);
    if (error) { setState("error"); return; }
    setHandles(socials);
    setState("saved");
    setTimeout(() => setState((v) => (v === "saved" ? "idle" : v)), 2000);
  }

  return (
    <div id="profil-social" className="ticket p-5 space-y-5 scroll-mt-24">
      <div>
        <p className="font-display text-lg font-bold">Ta carte de visite</p>
        <p className="note mt-1">Facultatif. Ce que tu remplis est visible par tous sur ton profil.</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-ink-faint mb-2 block" htmlFor="ps-city">Tu représentes</label>
          <input id="ps-city" value={city} onChange={(e) => setCity(e.target.value.slice(0, 40))} placeholder="Marseille, le 93, Bruxelles…" className="answer-input !min-h-[48px] w-full" />
        </div>
        <div>
          <label className="text-xs font-semibold text-ink-faint mb-2 block" htmlFor="ps-track">Ton son du moment</label>
          <input id="ps-track" value={track} onChange={(e) => setTrack(e.target.value.slice(0, 80))} placeholder="Titre – Artiste" className="answer-input !min-h-[48px] w-full" />
        </div>
      </div>

      <fieldset>
        <legend className="text-xs font-semibold text-ink-faint mb-2">Ton top 3 artistes</legend>
        <div className="grid sm:grid-cols-3 gap-2">
          {artists.map((a, i) => (
            <input key={i} value={a} aria-label={`Artiste numéro ${i + 1}`} onChange={(e) => setArtists((prev) => prev.map((x, j) => (j === i ? e.target.value.slice(0, 30) : x)))} placeholder={`N° ${i + 1}`} className="answer-input !min-h-[48px] w-full" />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-semibold text-ink-faint mb-2">Tes réseaux</legend>
        <div className="grid sm:grid-cols-2 gap-2">
          {SOCIALS.map((s) => (
            <label key={s.id} className="ps-net" data-bad={bad.includes(s.label) || undefined}>
              <Icon icon={s.icon} width={16} height={16} aria-hidden />
              <span className="sr-only">{s.label}</span>
              <input value={handles[s.id] ?? ""} onChange={(e) => setHandles((p) => ({ ...p, [s.id]: e.target.value }))} placeholder={`${s.label} : ton pseudo`} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            </label>
          ))}
        </div>
        <p className="note mt-2">Ton pseudo ou le lien de ton profil, les deux marchent.</p>
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-riseNeg min-h-[20px]" role="alert">
          {bad.length > 0 ? `Pseudo non reconnu : ${bad.join(", ")}. Vérifie l'orthographe.` : state === "error" ? "Impossible d'enregistrer. Réessaie." : ""}
        </p>
        <button type="button" onClick={save} disabled={state === "busy"} className="sticker sticker-sm shrink-0">
          {state === "busy" ? <Loader2 size={14} className="animate-spin" /> : state === "saved" ? <><Check size={14} /> Enregistré</> : "Enregistrer"}
        </button>
      </div>
    </div>
  );
}
