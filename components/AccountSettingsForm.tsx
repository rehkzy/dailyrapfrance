"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Camera, Check, Loader2, Image as ImageIcon } from "lucide-react";
import { Icon } from "@iconify/react";
import { createClient } from "@/lib/supabase/client";
import { BANNER_PRESETS, bannerStyle, type Badge } from "@/lib/badges";
import { SOCIALS, cleanHandle, cleanArtists, type SocialId } from "@/lib/socials";

/*
 * Modifier le profil — une seule fiche, UN seul bouton « Enregistrer » (comme sur Instagram) :
 * photo, bannière, pseudo, bio, carte de visite (ville, son du moment, top 3), réseaux, badges.
 * Rien n'est envoyé tant qu'on n'a pas enregistré ; le bouton reste collé en bas de l'écran
 * dès qu'il y a une modification, avec « Annuler » pour tout remettre comme avant.
 */
type Social = { socials: Record<string, string>; city: string | null; now_playing: string | null; top_artists: string[] } | null;
type Values = {
  displayName: string; bio: string; avatarUrl: string | null; banner: string | null; showcase: string[];
  city: string; track: string; artists: string[]; handles: Record<string, string>;
};

export default function AccountSettingsForm({
  userId, username, initialDisplayName, initialAvatarUrl, initialBanner, initialBio, initialShowcase, badges, social,
}: {
  userId: string; username: string | null; initialDisplayName: string; initialAvatarUrl: string | null;
  initialBanner: string | null; initialBio: string | null; initialShowcase: string[]; badges: Badge[];
  /** null tant que la migration « profil social » n'est pas passée : la carte de visite est alors masquée. */
  social: Social;
}) {
  const supabase = createClient();
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  const start: Values = useMemo(() => ({
    displayName: initialDisplayName, bio: initialBio ?? "", avatarUrl: initialAvatarUrl, banner: initialBanner, showcase: initialShowcase,
    city: social?.city ?? "", track: social?.now_playing ?? "",
    artists: [0, 1, 2].map((i) => social?.top_artists[i] ?? ""),
    handles: Object.fromEntries(SOCIALS.map((s) => [s.id, social?.socials?.[s.id] ?? ""])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);
  const [saved, setSaved] = useState<Values>(start);
  const [v, setV] = useState<Values>(start);
  const set = <K extends keyof Values>(k: K, val: Values[K]) => { setV((p) => ({ ...p, [k]: val })); setDone(false); };

  const [uploading, setUploading] = useState<"avatar" | "banner" | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bad, setBad] = useState<string[]>([]);

  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const unlocked = badges.filter((b) => b.unlocked);

  // Quitter la page avec des modifications non enregistrées : le navigateur prévient.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function pick(e: ChangeEvent<HTMLInputElement>, kind: "avatar" | "banner") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) { setError("Choisis un fichier image (JPG, PNG, WebP…)."); return; }
    if (file.size > 6 * 1024 * 1024) { setError("L'image doit faire moins de 6 Mo."); return; }
    setUploading(kind);
    const path = `${userId}/${kind}-${Date.now()}.${file.name.split(".").pop() || "jpg"}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { cacheControl: "3600", upsert: true });
    setUploading(null);
    if (upErr) { setError("L'envoi de l'image a échoué. Réessaie."); return; }
    const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    set(kind === "avatar" ? "avatarUrl" : "banner", url);
  }

  async function save() {
    setError(null);
    if (!v.displayName.trim()) { setError("Le pseudo ne peut pas être vide."); return; }
    const socials: Record<string, string> = {};
    const invalid: string[] = [];
    for (const s of SOCIALS) {
      const raw = (v.handles[s.id] ?? "").trim();
      if (!raw) continue;
      const h = cleanHandle(s.id as SocialId, raw);
      if (h) socials[s.id] = h; else invalid.push(s.label);
    }
    setBad(invalid);
    if (invalid.length) { setError(`Pseudo non reconnu : ${invalid.join(", ")}. Vérifie l'orthographe.`); return; }
    setBusy(true);
    const fields: Record<string, unknown> = {
      display_name: v.displayName.trim(), bio: v.bio.trim() || null, avatar_url: v.avatarUrl, banner: v.banner, showcase: v.showcase,
      ...(social ? { socials, city: v.city.trim() || null, now_playing: v.track.trim() || null, top_artists: cleanArtists(v.artists) } : {}),
    };
    const { error: err } = await supabase.from("profiles").update(fields).eq("id", userId);
    setBusy(false);
    if (err) { setError("Impossible d'enregistrer. Rien n'a été modifié, réessaie."); return; }
    const clean: Values = { ...v, displayName: v.displayName.trim(), bio: v.bio.trim(), handles: Object.fromEntries(SOCIALS.map((s) => [s.id, socials[s.id] ?? ""])) };
    setV(clean); setSaved(clean); setDone(true);
  }

  const label = "text-xs font-semibold text-ink-faint mb-2 block";
  return (
    <form className="pe" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      {/* Photo + bannière */}
      <div className="ticket overflow-hidden">
        <div className="h-28 sm:h-36 relative" style={bannerStyle(v.banner)}>
          <button type="button" onClick={() => bannerInput.current?.click()} disabled={!!uploading} className="absolute right-3 bottom-3 h-9 px-3 rounded-full bg-black/55 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5">
            {uploading === "banner" ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />} Ma photo en bannière
          </button>
          <input ref={bannerInput} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e, "banner")} />
        </div>
        <div className="px-5 pb-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 -mt-9">
            <span className="pf-avatar pe-avatar" style={{ cursor: "default" }}>
              {v.avatarUrl
                ? <span className="pf-avatar-img" style={{ backgroundImage: `url("${v.avatarUrl.replace(/["\\\n\r]/g, "")}")` }} />
                : <span className="pf-avatar-img pf-avatar-empty" style={{ display: "grid" }}>{(v.displayName || "J").slice(0, 1).toUpperCase()}</span>}
            </span>
            <div className="min-w-0 flex-1 pt-9">
              <p className="font-display text-lg font-extrabold leading-tight truncate">{v.displayName || "Joueur"}</p>
              {username && <p className="text-xs text-ink-faint">@{username}</p>}
            </div>
            <button type="button" onClick={() => avatarInput.current?.click()} disabled={!!uploading} className="sticker sticker-ghost sticker-sm shrink-0 sm:mt-9">
              {uploading === "avatar" ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />} Modifier la photo
            </button>
            <input ref={avatarInput} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e, "avatar")} />
          </div>
          <p className={`${label} mt-5`}>Bannière</p>
          <div className="grid grid-cols-5 gap-2">
            {BANNER_PRESETS.map((b) => (
              <button key={b.id} type="button" onClick={() => set("banner", b.id)} aria-label={b.label} aria-pressed={v.banner === b.id} className={`h-10 rounded-xl border-2 transition-transform active:scale-95 ${v.banner === b.id ? "border-white" : "border-transparent"}`} style={{ background: b.css }} />
            ))}
          </div>
        </div>
      </div>

      {/* Identité */}
      <div className="ticket p-5 space-y-4">
        <div>
          <label className={label} htmlFor="pe-name">Pseudo</label>
          <input id="pe-name" value={v.displayName} onChange={(e) => set("displayName", e.target.value)} maxLength={40} className="answer-input !min-h-[48px] w-full" />
        </div>
        <div>
          <label className={`${label} flex justify-between`} htmlFor="pe-bio"><span>Bio</span><span>{v.bio.length} / 140</span></label>
          <textarea id="pe-bio" value={v.bio} onChange={(e) => set("bio", e.target.value.slice(0, 140))} rows={2} placeholder="Team 93, PNL jusqu'à la mort, imbattable sur les années 2010…" className="answer-input !min-h-[72px] w-full py-3 resize-none" />
        </div>
        {social && (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={label} htmlFor="pe-city">Tu représentes</label>
                <input id="pe-city" value={v.city} onChange={(e) => set("city", e.target.value.slice(0, 40))} placeholder="Marseille, le 93, Bruxelles…" className="answer-input !min-h-[48px] w-full" />
              </div>
              <div>
                <label className={label} htmlFor="pe-track">Ton son du moment</label>
                <input id="pe-track" value={v.track} onChange={(e) => set("track", e.target.value.slice(0, 80))} placeholder="Titre – Artiste" className="answer-input !min-h-[48px] w-full" />
              </div>
            </div>
            <fieldset>
              <legend className={label}>Ton top 3 artistes</legend>
              <div className="grid sm:grid-cols-3 gap-2">
                {v.artists.map((a, i) => (
                  <input key={i} value={a} aria-label={`Artiste numéro ${i + 1}`} onChange={(e) => set("artists", v.artists.map((x, j) => (j === i ? e.target.value.slice(0, 30) : x)))} placeholder={`N° ${i + 1}`} className="answer-input !min-h-[48px] w-full" />
                ))}
              </div>
            </fieldset>
          </>
        )}
      </div>

      {/* Réseaux */}
      {social && (
        <fieldset className="ticket p-5" id="profil-social">
          <legend className="sr-only">Tes réseaux</legend>
          <p className={label} aria-hidden>Tes réseaux</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {SOCIALS.map((s) => (
              <label key={s.id} className="ps-net" data-bad={bad.includes(s.label) || undefined}>
                <Icon icon={s.icon} width={16} height={16} aria-hidden />
                <span className="sr-only">{s.label}</span>
                <input value={v.handles[s.id] ?? ""} onChange={(e) => set("handles", { ...v.handles, [s.id]: e.target.value })} placeholder={`${s.label} : ton pseudo`} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              </label>
            ))}
          </div>
          <p className="text-xs text-ink-faint mt-3">Ton pseudo ou le lien de ton profil, les deux marchent. Visible par tous sur ton profil.</p>
        </fieldset>
      )}

      {/* Badges mis en avant */}
      <div className="ticket p-5">
        <p className={`${label} flex justify-between`}><span>Badges mis en avant</span><span>{v.showcase.length} / 3</span></p>
        {unlocked.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucun succès débloqué pour l&apos;instant. Joue une partie connectée et reviens.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unlocked.map((b) => {
              const on = v.showcase.includes(b.id);
              return (
                <button key={b.id} type="button" aria-pressed={on} disabled={!on && v.showcase.length >= 3}
                  onClick={() => set("showcase", on ? v.showcase.filter((x) => x !== b.id) : [...v.showcase, b.id])}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold border transition-colors disabled:opacity-40 ${on ? "bg-gold/20 border-gold text-white" : "bg-white/5 border-white/10 text-ink-muted"}`}>
                  <span>{b.emoji}</span> {b.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Le seul bouton */}
      <div className="pe-bar" data-dirty={dirty || undefined}>
        <p role="status" className={error ? "text-riseNeg" : ""}>
          {error ?? (done && !dirty ? "Profil enregistré." : dirty ? "Non enregistré" : "")}
        </p>
        {dirty && <button type="button" className="pe-cancel" onClick={() => { setV(saved); setError(null); setBad([]); }} disabled={busy}>Annuler</button>}
        <button type="submit" className="sticker h-11 !px-6" disabled={!dirty || busy || !!uploading}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : done && !dirty ? <><Check size={16} /> Enregistré</> : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
