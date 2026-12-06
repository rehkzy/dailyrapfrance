"use client";

import { useEffect, useRef, useState } from "react";
import { KeyRound, ArrowRight, ClipboardPaste } from "lucide-react";

/*
 * Rejoindre un salon avec un code — l'écran le plus direct possible.
 * 5 cases comme un code SMS : on tape (ou on colle le code, ou tout le lien d'invitation),
 * et dès que les 5 caractères sont là, on part dans le salon. Aucun autre choix à faire.
 * Alphabet des codes : sans 0/O ni 1/I (lib/roomCode) ; tout autre caractère est ignoré.
 */
const LEN = 5;
const ALLOWED = /[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/;

function normalize(raw: string): string {
  // Lien d'invitation collé : on prend ?room=XXXXX ; sinon le texte tapé.
  const m = raw.match(/[?&]room=([A-Za-z0-9]+)/);
  return (m ? m[1] : raw)
    .toUpperCase()
    .split("")
    .filter((c) => ALLOWED.test(c))
    .join("")
    .slice(0, LEN);
}

export default function JoinByCode({ compact = false }: { compact?: boolean }) {
  const [code, setCode] = useState("");
  const [going, setGoing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!compact) inputRef.current?.focus();
  }, [compact]);

  function go(c: string) {
    if (c.length !== LEN || going) return;
    setGoing(true);
    window.location.href = `/jouer?mode=online&room=${encodeURIComponent(c)}`;
  }
  function onChange(v: string) {
    const c = normalize(v);
    setCode(c);
    if (c.length === LEN) go(c);
  }
  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      onChange(t);
    } catch {
      inputRef.current?.focus();
    }
  }

  return (
    <div className={compact ? "" : "text-center"}>
      {!compact && (
        <>
          <span className="join-ic mx-auto mb-5"><KeyRound size={26} /></span>
          <h1 className="font-display text-4xl font-extrabold tracking-tight leading-[0.95]">Rejoindre<br />un salon</h1>
          <p className="text-ink-muted mt-3 mb-7">Tape le code que ton pote voit sur son écran.</p>
        </>
      )}
      <label className="join-boxes" onClick={() => inputRef.current?.focus()}>
        <span className="sr-only">Code du salon (5 caractères)</span>
        <input
          ref={inputRef}
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") go(code); }}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="one-time-code"
          autoCorrect="off"
          spellCheck={false}
          maxLength={64}
          className="join-input"
          aria-label="Code du salon"
        />
        {Array.from({ length: LEN }, (_, i) => (
          <span key={i} className="join-box" data-filled={i < code.length || undefined} data-caret={i === Math.min(code.length, LEN - 1) || undefined} aria-hidden="true">
            {code[i] ?? ""}
          </span>
        ))}
      </label>
      <div className={`flex gap-2 mt-4 ${compact ? "" : "justify-center"}`}>
        <button type="button" onClick={() => go(code)} disabled={code.length !== LEN || going} className="sticker h-12 flex-1 max-w-[260px] disabled:opacity-40">
          {going ? "Connexion…" : <>Rejoindre <ArrowRight size={18} /></>}
        </button>
        <button type="button" onClick={paste} className="sticker sticker-ghost h-12 !px-4" aria-label="Coller le code">
          <ClipboardPaste size={18} />
        </button>
      </div>
      {!compact && (
        <p className="text-xs text-ink-faint mt-8">
          Pas de code ? <a href="/jouer?mode=online" className="text-glow font-semibold">Crée ton propre salon</a> et envoie le lien à tes potes.
        </p>
      )}
    </div>
  );
}
