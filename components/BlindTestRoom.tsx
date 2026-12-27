"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Users, Copy, Check, ArrowLeft, SkipForward, Share2, VolumeX, Volume2, RotateCcw, LogOut, Tv, ChevronRight, MessageCircle, Headphones } from "lucide-react";
import { THEME_OPTIONS } from "@/lib/themes";
import { fieldsFor, fieldPrompt, guessableFeats } from "@/lib/fields";
import { enablePush, pushEnabled, pushSupport } from "@/lib/pushClient";
import { Icon } from "@iconify/react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { serverNow, serverIso, syncServerClock } from "@/lib/serverClock";
import { createClient } from "@/lib/supabase/client";
import { generateRoomCode } from "@/lib/roomCode";
import { checkGuess } from "@/lib/blindtest-match";
import { sfx, duckMusic, softRepeat } from "@/lib/sfx";
import { isSoundbiteTheme } from "@/lib/gimmicks";
import { randomGage } from "@/lib/gages";
import { speedBonus } from "@/lib/scoring";
import { onPresenceCount } from "@/lib/presenceStore";
import { trackEvent, track as trackEv } from "@/lib/track";
import { qcmStageOrder, qcmStageOptions, qcmIsCorrect, type QcmField } from "@/lib/qcmStages";
import ThemePicker from "@/components/ThemePicker";
import BrandLoader from "@/components/BrandLoader";
import RoomFriendInvites from "@/components/RoomFriendInvites";
import SoundCheck from "@/components/SoundCheck";
import { LobbyChat, LiveChat } from "@/components/RoomChat";
import ResultTicket from "@/components/ResultTicket";
import AfterGameFriends from "@/components/AfterGameFriends";
import { DEFAULT_CONFIG, ROUND_OPTIONS, SECONDS_OPTIONS, type GameConfig } from "@/lib/presets";
import type { RoundOutcome } from "@/lib/share";
import { DRMark3D } from "@/components/BlindTestLogo";
import type { User } from "@supabase/supabase-js";

type Track = { id: string; title: string; artistName: string; previewUrl: string; coverUrl: string | null; feats: string[] };
type FieldKey = "title" | "artist" | "feat";

function applicableFieldsFor(theme: string | undefined, track: { artistName: string; feats: string[] }): FieldKey[] {
  return fieldsFor(theme, track);
}
const ROUND_SECONDS = 25;
// Durée d'affichage du résultat avant que la manche suivante démarre — alignée avec le
// même correctif fait sur BlindTest.tsx (3.2s → 3.8s, jugé trop court par l'audit).
const REVEAL_SECONDS = 3.8;
// Petit sas de "Prépare-toi" avant que le décompte visible ne démarre. Le VRAI chrono
// serveur (round_started_at) ne bouge pas — indispensable pour que le bonus de rapidité
// reste juste et identique pour tout le monde — seule la couche d'affichage patiente un
// instant, pour adoucir l'effet "le compteur tourne déjà, ça met la pression" remonté à
// l'audit. Assez court pour ne pas donner l'impression d'un round plus long.
const PRE_ROUND_GRACE_SECONDS = 1.5;
const POINTS: Record<FieldKey, number> = { title: 1, artist: 1, feat: 2 };

type RoomRow = {
  id: string;
  code: string;
  host_id: string;
  theme: string;
  rounds: number;
  tracks: Track[];
  status: "lobby" | "playing" | "finished";
  current_round: number;
  round_started_at: string | null;
  answer_mode: "text" | "qcm";
  gages_enabled: boolean;
  gages_intensity: "soft" | "hard";
  round_seconds?: number | null;
  is_public?: boolean;
  is_party?: boolean;
  starts_at?: string | null;
  created_at?: string;
  custom_ids?: number[] | null;
  custom_title?: string | null;
  format?: MatchFormat | null;
};
type PlayerRow = { room_id: string; user_id: string; display_name: string; ready?: boolean; done_round?: number | null; team?: number | null; spectator?: boolean | null };
export type MatchFormat = "1v1" | "2v2" | "royale";
const FORMAT_CAPACITY: Record<MatchFormat, number> = { "1v1": 2, "2v2": 4, royale: 8 };
const FORMAT_LABEL: Record<MatchFormat, string> = { "1v1": "Duel 1 contre 1", "2v2": "2 contre 2", royale: "Battle royale" };
type SolveRow = { room_id: string; round_index: number; field: FieldKey; user_id: string; bonus?: number | null };

/** Identifie une partie précise d'un salon (les extraits changent à chaque partie). */
function seatKey(r: { id: string; tracks?: { id?: string | number }[] | null }): string {
  return `${r.id}:${r.tracks?.[0]?.id ?? ""}:${r.tracks?.length ?? 0}`;
}

export type RoomCustom = { title: string; ids: number[]; secs?: number; answer?: "qcm" | "text" };
export default function BlindTestRoomWrapper(props: {
  user: User;
  onExit?: () => void;
  initialCode?: string;
  party?: boolean;
  custom?: RoomCustom | null;
  autoQuickMatch?: boolean;
  matchFormat?: MatchFormat;
  /** Thème choisi d'avance (lien d'une page thème ou guide, ex. Noël) : écran des réglages direct */
  initialTheme?: string | null;
}) {
  return <BlindTestRoom {...props} />;
}

function BlindTestRoom({
  user,
  onExit,
  initialCode,
  party: partyInitial = false,
  custom = null,
  autoQuickMatch = false,
  matchFormat = "royale",
  initialTheme = null,
}: {
  user: User;
  onExit?: () => void;
  initialCode?: string;
  party?: boolean;
  custom?: RoomCustom | null;
  autoQuickMatch?: boolean;
  matchFormat?: MatchFormat;
  initialTheme?: string | null;
}) {
  // Mode soirée (la TV affiche, les téléphones servent de manette) : une OPTION du salon entre
  // amis, activable dans les réglages — plus un mode à part. Un lien ?mode=party l'active d'office.
  const [party, setParty] = useState(partyInitial);
  const supabase = createClient();
  const [screen, setScreen] = useState<"menu" | "lobby" | "playing" | "final">("menu");
  const [joinCode, setJoinCode] = useState(initialCode ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  const [closedMessage, setClosedMessage] = useState<string | null>(null);
  const [confirmingQuit, setConfirmingQuit] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [reactions, setReactions] = useState<{ id: number; emoji: string; from: string }[]>([]);
  const reactionIdRef = useRef(0);
  const roomChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  // Petites notifications "X a rejoint / a quitté le salon" — éphémères, comme les
  // réactions emoji, mais dans leur propre pile en haut de l'écran.
  const [notices, setNotices] = useState<{ id: number; text: string }[]>([]);
  const noticeIdRef = useRef(0);
  const pushNotice = useCallback((text: string) => {
    const id = noticeIdRef.current++;
    setNotices((prev) => [...prev, { id, text }]);
    setTimeout(() => setNotices((prev) => prev.filter((n) => n.id !== id)), 3200);
  }, []);
  const [replaying, setReplaying] = useState(false);
  const [room, setRoom] = useState<RoomRow | null>(null);
  // Toutes les lignes du salon ; `players` = ceux qui jouent, `spectators` = ceux qui
  // regardent (arrivés en cours de partie). Tout le reste du composant raisonne sur `players`.
  const [allRows, setPlayers] = useState<PlayerRow[]>([]);
  const allRowsRef = useRef<PlayerRow[]>([]);
  allRowsRef.current = allRows;
  const players = useMemo(() => allRows.filter((p) => !p.spectator), [allRows]);
  const spectators = useMemo(() => allRows.filter((p) => !!p.spectator), [allRows]);
  const isSpectator = !!allRows.find((p) => p.user_id === user.id)?.spectator;
  // Tant qu'on joue (pas en spectateur), on note sa place pour la retrouver après un rechargement.
  useEffect(() => {
    if (!room || room.status !== "playing") return;
    const mine = allRows.find((p) => p.user_id === user.id);
    if (!mine || mine.spectator) return;
    try { localStorage.setItem("drf-seat", JSON.stringify({ k: seatKey(room), team: mine.team ?? null })); } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id, room?.status, room?.current_round, allRows.length]);
  // Comptes certifiés parmi les joueurs (badge à côté du pseudo, comme partout ailleurs)
  const [verifiedIds, setVerifiedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const ids = players.map((p) => p.user_id).filter((id) => !verifiedIds.has(id));
    if (!ids.length) return;
    supabase.from("profiles").select("id").eq("verified", true).in("id", ids).then(({ data }) => {
      if (data?.length) setVerifiedIds((prev) => new Set([...prev, ...data.map((d) => d.id as string)]));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players]);
  // IA du matchmaking : badge ⚡ discret à côté du nom (jamais cachées, jamais mises en avant)
  const [botIdSet, setBotIdSet] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!room?.is_public || botIdSet.size) return;
    fetch("/api/rooms/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bot-ids" }) }).then((r) => r.json()).then((d: { ids?: string[] }) => { if (d.ids?.length) setBotIdSet(new Set(d.ids)); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.is_public]);
  const BotBadge = ({ id }: { id: string }) => (botIdSet.has(id) ? <span className="bot-badge" title="Joueur automatique" aria-label="Joueur automatique">⚡</span> : null);
  const [solves, setSolves] = useState<SolveRow[]>([]);

  const [started, setStarted] = useState(false);
  // Soirée : la TV joue le son, les téléphones sont muets (sauf casque : bascule dans le HUD).
  const isParty = !!(room?.is_party || party);
  const [phoneAudio, setPhoneAudio] = useState<boolean>(() => { try { return localStorage.getItem("drf-party-phone-audio") === "on"; } catch { return false; } });
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.muted = isParty && !phoneAudio;
  }, [isParty, phoneAudio, screen, room?.current_round]);

  const roundSecs = room?.round_seconds && room.round_seconds >= 10 ? room.round_seconds : ROUND_SECONDS;
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [revealed, setRevealed] = useState(false);
  const revealedRef = useRef(false);
  const [showIntro, setShowIntro] = useState(true);
  const [guess, setGuess] = useState({ title: "", artist: "", feat: "" });
  const [flash, setFlash] = useState<"ok" | "taken" | null>(null);
  const [qcmChoiceLocked, setQcmChoiceLocked] = useState(false);
  // « X a quitté » pendant la partie : continuer (tous les points sont pour toi) ou arrêter
  const [leftPrompt, setLeftPrompt] = useState<string | null>(null);
  const [qcmWrongId, setQcmWrongId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState(false);

  // UN SEUL élément audio, créé hors de l'arbre React et attaché au <body> : il survit aux
  // changements d'écran (menu → lobby → partie → final → rejouer). Rendu dans le JSX, il
  // était remonté à chaque écran et perdait le « droit de lecture » gagné au premier tap —
  // c'était le « parfois ça se lance, parfois il faut cliquer » en salon.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  if (typeof window !== "undefined" && !audioRef.current) {
    const a = document.createElement("audio");
    a.preload = "auto";
    a.setAttribute("playsinline", "");
    audioRef.current = a;
  }
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    document.body.appendChild(a);
    return () => { try { a.pause(); a.remove(); } catch {} };
  }, []);
  const repeatCountRef = useRef(0);
  const roomRef = useRef<RoomRow | null>(null);
  roomRef.current = room;
  // Heure du dernier événement temps réel reçu sur le salon (voir le filet de sécurité du tick)
  const roomEventAtRef = useRef(0);
  const rejoinAtRef = useRef(0);

  const displayName = user.user_metadata?.full_name || user.user_metadata?.name || "Joueur";
  const avatarUrl = (user.user_metadata?.avatar_url as string | undefined) ?? null;
  const isHost = room?.host_id === user.id;
  const track: Track | undefined = room?.tracks?.[room.current_round];

  useEffect(() => {
    if (!room?.id) return;

    const channel = supabase
      .channel(`room:${room.id}`)
      .on("broadcast", { event: "reaction" }, ({ payload }) => {
        const id = reactionIdRef.current++;
        setReactions((prev) => [...prev, { id, emoji: payload.emoji, from: payload.from }]);
        setTimeout(() => setReactions((prev) => prev.filter((r) => r.id !== id)), 2000);
      })
      .on("broadcast", { event: "rematch" }, ({ payload }) => {
        pushNotice(`${payload.from} veut une revanche`);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` }, () => {
        supabase
          .from("rooms")
          .select("*")
          .eq("id", room.id)
          .single()
          .then(({ data }) => {
            if (!data) return;
            const prevHost = roomRef.current?.host_id;
            if (prevHost && prevHost !== (data as RoomRow).host_id && (data as RoomRow).host_id === user.id) pushNotice("L'hôte est parti — c'est toi qui mènes la partie maintenant");
            roomEventAtRef.current = Date.now();
            setRoom(data as RoomRow);
          });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_players", filter: `room_id=eq.${room.id}` }, (payload) => {
        const joined = payload.new as PlayerRow;
        setPlayers((prev) => (prev.some((p) => p.user_id === joined.user_id) ? prev.map((p) => (p.user_id === joined.user_id ? joined : p)) : [...prev, joined]));
        if (joined.user_id !== user.id) pushNotice(joined.spectator ? `${joined.display_name} regarde la partie` : `${joined.display_name} a rejoint le salon`);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "room_players", filter: `room_id=eq.${room.id}` }, () => {
        // On ne fait pas confiance au contenu du payload de suppression (souvent limité à
        // la clé primaire selon la configuration de la table côté Supabase) — on relit la
        // liste à jour et on compare avec l'état local pour savoir précisément qui est
        // parti, plutôt que de deviner depuis un payload potentiellement incomplet.
        supabase
          .from("room_players")
          .select("*")
          .eq("room_id", room.id)
          .then(({ data }) => {
            if (!data) return;
            setPlayers((prev) => {
              const stillHere = new Set((data as PlayerRow[]).map((p) => p.user_id));
              const gone = prev.filter((p) => !stillHere.has(p.user_id));
              gone.forEach((p) => pushNotice(`${p.display_name} a quitté le salon`));
              // En pleine partie : on le dit clairement et on laisse le choix au joueur resté.
              if (gone.length && roomRef.current?.status === "playing") setLeftPrompt(gone.map((p) => p.display_name).join(", "));
              return data as PlayerRow[];
            });
          });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "room_players", filter: `room_id=eq.${room.id}` }, (payload) => {
        const row = payload.new as PlayerRow;
        setPlayers((prev) => prev.map((p) => (p.user_id === row.user_id ? { ...p, ...row } : p)));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_round_solves", filter: `room_id=eq.${room.id}` }, (payload) => {
        setSolves((prev) => [...prev, payload.new as SolveRow]);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` }, () => {
        // Salon fermé — sauf si on vient d'en changer (fusion matchmaking) : l'événement
        // concerne l'ancien salon, pas le nouveau.
        if (roomRef.current && roomRef.current.id !== room.id) return;
        setClosedMessage("Le salon a été fermé.");
        setRoom(null);
        setPlayers([]);
        setSolves([]);
        setScreen("menu");
      })
      .subscribe();
    roomChannelRef.current = channel;

    return () => {
      roomChannelRef.current = null;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id]);

  // À l'entrée (ou au rechargement de la page) : on recharge toutes les réponses du salon,
  // sinon les scores repartent de zéro et le « vainqueur » est tiré au hasard des égalités.
  useEffect(() => {
    if (!room?.id) return;
    supabase
      .from("room_round_solves")
      .select("*")
      .eq("room_id", room.id)
      .then(({ data }) => {
        if (data) setSolves(data as SolveRow[]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id]);

  useEffect(() => {
    if (!room?.id || screen !== "lobby") return;
    const poll = setInterval(() => {
      supabase
        .from("room_players")
        .select("*")
        .eq("room_id", room.id)
        .then(({ data }) => {
          if (data) setPlayers(data as PlayerRow[]);
        });
    }, 3000);
    return () => clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id, screen]);

  useEffect(() => {
    if (!room) return;
    if (room.status === "playing") {
      setScreen("playing");
      // "started" ne concerne plus QUE la lecture audio locale (elle a besoin d'un vrai
      // clic pour démarrer — c'est une contrainte des navigateurs, surtout Safari iOS, pas
      // un choix arbitraire). La zone de réponse, elle, s'affiche pour tout le monde dès le
      // début de la manche indépendamment de ce clic (voir le rendu plus bas) — donc
      // personne n'est avantagé ou désavantagé selon la rapidité avec laquelle il clique
      // pour lancer le son.
      setStarted(false);
      setGuess({ title: "", artist: "", feat: "" });
      setFlash(null);
      setRevealed(false);
      revealedRef.current = false;
      repeatCountRef.current = 0;
      setShowIntro(true);
      setAudioError(false);
      setQcmChoiceLocked(false);
      setQcmWrongId(null);
      // Une manche 0 signifie toujours le DÉBUT d'une partie (lancement initial ou "Rejouer
      // — même salon" par l'hôte), jamais un simple passage de manche en cours de jeu. On y
      // efface donc le tableau des réponses : sans ça, les scores et champs "déjà trouvés"
      // de la partie précédente restaient affichés chez les AUTRES joueurs — l'hôte, lui,
      // les efface bien dans relaunchRoom(), mais uniquement dans son propre état local ;
      // les autres ne recevaient jamais cette information (la suppression des lignes solves
      // en base ne déclenche pas d'événement temps réel écouté ici, seul l'INSERT l'est).
      // Résultat pour eux : la manche 0 semblait déjà entièrement résolue par les réponses
      // de l'ancienne partie, donc plus aucun champ ni bouton QCM ne s'affichait — juste le
      // décompte qui tournait dans le vide.
      if (room.current_round === 0) { setSolves([]); sfx.newGame(); }
      // Parcours du joueur (back-office) : une partie en salon démarre, avec qui.
      if (room.current_round === 0) trackEv("game_start", { mode: room.is_party ? "party" : "online", theme: room.theme, room: room.code, rounds: room.rounds, players: players.filter((p) => !p.spectator).map((p) => p.display_name).slice(0, 12) });
      sfx.nextRound();
    } else if (room.status === "finished") {
      sfx.tag();
      // Mémoire de la partie (rivaux, duos) : le serveur recalcule depuis la base.
      void fetch("/api/rooms/result", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ roomId: room.id }) }).catch(() => {});
      trackEv("game_end", { mode: room.is_party ? "party" : "online", theme: room.theme, room: room.code, rounds: room.rounds, players: players.filter((p) => !p.spectator).map((p) => p.display_name).slice(0, 12) });
      // Score final relu en base : tous les téléphones affichent le même classement, même si
      // l'un d'eux a raté une réponse en temps réel.
      supabase.from("room_round_solves").select("*").eq("room_id", room.id).then(({ data }) => { if (data) setSolves(data as SolveRow[]); });
      setScreen("final");
    } else if (room.status === "lobby") {
      setScreen("lobby");
      setSolves([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status, room?.current_round]);

  // Horloge commune : tout le salon raisonne en heure serveur (lib/serverClock).
  useEffect(() => { void syncServerClock(); }, []);
  useEffect(() => {
    if (screen !== "playing" || !room?.round_started_at) return;
    const startedAt = new Date(room.round_started_at).getTime();
    let lastSec = -1;

    function check() {
      const elapsed = (serverNow() - startedAt) / 1000;
      // Sas "Prépare-toi" — purement visuel, le vrai chrono (ci-dessous) tourne déjà
      // pareil pour tout le monde en arrière-plan, donc le bonus de rapidité reste juste.
      setShowIntro(elapsed < PRE_ROUND_GRACE_SECONDS);
      if (elapsed < roundSecs) {
        const left = Math.max(0, Math.round(roundSecs - elapsed));
        setTimeLeft(left);
        if (left <= 6 && left !== lastSec) sfx.tick();
        lastSec = left;
      } else if (elapsed < roundSecs + REVEAL_SECONDS) {
        setTimeLeft(0);
        if (!revealedRef.current) {
          revealedRef.current = true;
          setRevealed(true);
          sfx.reveal();
          audioRef.current?.pause();
        }
      } else if (isHost) {
        advanceRound();
      }
    }
    check();
    // Fin du sas pile au même instant chez tout le monde (avant : au tic suivant d'un
    // intervalle d'1 s propre à chaque téléphone → jusqu'à 1 s d'écart sur le départ du son).
    const introLeftMs = startedAt + PRE_ROUND_GRACE_SECONDS * 1000 - serverNow();
    const introT = introLeftMs > 0 ? setTimeout(check, introLeftMs + 5) : null;
    const id = setInterval(check, 250);
    return () => { clearInterval(id); if (introT) clearTimeout(introT); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, room?.round_started_at, room?.current_round]);

  // « Je suis prêt » (lobby) et « J'ai fini / Passer » (manche) — chacun sur sa ligne room_players.
  const me = players.find((p) => p.user_id === user.id);
  async function toggleReady() {
    unlockAudio();
    const r = roomRef.current;
    if (!r) return;
    const next = !me?.ready;
    setPlayers((prev) => prev.map((p) => (p.user_id === user.id ? { ...p, ready: next } : p)));
    sfx.click();
    await supabase.from("room_players").update({ ready: next }).eq("room_id", r.id).eq("user_id", user.id);
  }
  async function markDone() {
    const r = roomRef.current;
    if (!r) return;
    const round = r.current_round;
    setPlayers((prev) => prev.map((p) => (p.user_id === user.id ? { ...p, done_round: round } : p)));
    sfx.click();
    await supabase.from("room_players").update({ done_round: round }).eq("room_id", r.id).eq("user_id", user.id);
  }
  // Ménage opportuniste : à l'ouverture du menu, on demande au serveur de supprimer les salons
  // vides ou abandonnés (il ne le fait qu'une fois toutes les 10 min).
  useEffect(() => {
    if (screen !== "menu") return;
    fetch("/api/cron/cleanup-rooms", { method: "POST", keepalive: true }).catch(() => {});
  }, [screen]);
  const autoMatchRef = useRef(false);
  useEffect(() => {
    if (!autoQuickMatch || autoMatchRef.current || screen !== "menu") return;
    autoMatchRef.current = true;
    void quickMatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoQuickMatch]);
  // L'hôte n'a pas à se déclarer prêt : c'est lui qui lance. On compte donc les autres joueurs.
  const others = players.filter((p) => p.user_id !== room?.host_id);
  const waiting = others.filter((p) => !p.ready);
  const readyCount = others.length - waiting.length;
  const allReady = players.length > 0 && waiting.length === 0;
  // Si quelqu'un n'est pas prêt, le premier appui sur « Démarrer » prévient l'hôte ; le second lance quand même.
  // (Un joueur qui n'a touché à rien démarre sans le son : le navigateur exige un premier geste.)
  const [confirmStart, setConfirmStart] = useState(false);
  useEffect(() => { if (waiting.length === 0) setConfirmStart(false); }, [waiting.length]);
  function onStart() {
    if (!room?.is_party && waiting.length > 0 && !confirmStart) { unlockAudio(); sfx.click(); setConfirmStart(true); return; }
    setConfirmStart(false);
    void startGame();
  }
  const waitingNames = waiting.map((p) => p.display_name).slice(0, 3).join(", ") + (waiting.length > 3 ? "…" : "");

  /*
   * Matchmaking — compte à rebours partagé. L'hôte pose `starts_at` dans le salon dès qu'il
   * y a 2 joueurs (20 s ; une arrivée tardive garantit au moins 8 s), l'enlève s'il
   * redevient seul, et lance la partie quand le compte arrive à zéro. Tout le monde lit la
   * même horloge (la ligne du salon est synchronisée en temps réel).
   */
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [onlineNow, setOnlineNow] = useState(0);
  useEffect(() => onPresenceCount(setOnlineNow), []);
  useEffect(() => { setPushOn(pushEnabled()); }, [screen]);
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (screen !== "lobby" || !room?.is_public) return;
    const id = setInterval(() => setNow(serverNow()), 500);
    return () => clearInterval(id);
  }, [screen, room?.is_public]);
  const startsIn = room?.starts_at ? Math.max(0, Math.ceil((new Date(room.starts_at).getTime() - now) / 1000)) : null;

  // Présence + arbitre serveur, dans tous les salons (en attente comme en partie) : toutes
  // les 2 s en matchmaking, toutes les 8 s sinon. Un joueur qui disparaît sans prévenir est
  // retiré après 90 s, les autres sont prévenus et choisissent de continuer ou d'arrêter.
  useEffect(() => {
    if ((screen !== "lobby" && screen !== "playing") || !room || room.status === "finished") return;
    const fast = room.is_public && room.status === "lobby";
    let stopped = false;
    const tick = async () => {
      const askedAt = Date.now();
      try {
        const res = await fetch("/api/rooms/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "tick", roomId: room.id }) });
        const data = await res.json();
        if (stopped) return;
        if (data.gone) { setClosedMessage("Le salon a été fermé."); setRoom(null); setPlayers([]); setScreen("menu"); return; }
        // Téléphone verrouillé plus de 90 s : le serveur nous a retirés du salon. On reprend
        // notre place tout seul (avant : on restait devant la partie sans plus pouvoir marquer).
        if (res.status === 403 && data.error === "not_member") {
          const wasSpectator = !!allRowsRef.current.find((p) => p.user_id === user.id)?.spectator;
          if (!wasSpectator && Date.now() - rejoinAtRef.current > 10_000) {
            rejoinAtRef.current = Date.now();
            const { error: upErr } = await supabase.from("room_players").upsert({ room_id: room.id, user_id: user.id, display_name: displayName });
            if (!upErr && !stopped) {
              pushNotice("Tu es de retour dans la partie");
              supabase.from("room_players").select("*").eq("room_id", room.id).then(({ data: pl }) => { if (pl && !stopped) setPlayers(pl as PlayerRow[]); });
            }
          }
          return;
        }
        if (fast) {
          if (data.room) setRoom(data.room as RoomRow);
          if (data.players) setPlayers(data.players as PlayerRow[]);
          return;
        }
        /*
         * Filet de sécurité (tous les salons) : le temps réel peut rater un événement —
         * réseau mobile qui saute, téléphone verrouillé une minute, onglet en arrière-plan.
         * Sans ça, un joueur restait bloqué dans le salon d'attente alors que la partie
         * avait démarré, ou sur une manche déjà finie pour les autres. Le tick rapporte
         * l'état du salon vu par le serveur : s'il diffère du nôtre, on se recale.
         * (Ignoré si un événement temps réel est arrivé pendant la requête : il est plus frais.)
         */
        const sr = data.room as RoomRow | undefined;
        const cur = roomRef.current;
        if (sr && cur && sr.id === cur.id && roomEventAtRef.current < askedAt &&
          (sr.status !== cur.status || sr.current_round !== cur.current_round || sr.round_started_at !== cur.round_started_at || sr.host_id !== cur.host_id)) {
          const missedRound = sr.status !== cur.status || sr.current_round !== cur.current_round;
          setRoom(sr);
          // Une manche ratée = des réponses ratées aussi : on relit le tableau des scores.
          if (missedRound && !(sr.status === "playing" && sr.current_round === 0)) {
            supabase.from("room_round_solves").select("*").eq("room_id", sr.id).then(({ data: sv }) => { if (sv && !stopped) setSolves(sv as SolveRow[]); });
          }
        }
        // Joueurs : si la liste du serveur n'est pas la nôtre (arrivée ou départ raté), on relit tout.
        const sp = data.players as { user_id: string }[] | undefined;
        if (sp) {
          const mine = new Set(allRowsRef.current.map((p) => p.user_id));
          if (sp.length !== mine.size || sp.some((p) => !mine.has(p.user_id))) {
            supabase.from("room_players").select("*").eq("room_id", room.id).then(({ data: pl }) => { if (pl && !stopped) setPlayers(pl as PlayerRow[]); });
          }
        }
      } catch {}
    };
    void tick();
    // 2 s en matchmaking, 4 s ailleurs (assez court pour se recaler dans la manche en cours)
    const id = setInterval(tick, fast ? 2000 : 4000);
    // Retour sur l'onglet / réseau revenu : on se recale tout de suite, sans attendre le tick.
    const onBack = () => { if (document.visibilityState === "visible") void tick(); };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("online", onBack);
    // Fermeture de l'onglet : on prévient (le serveur libère la place tout de suite)
    const onHide = () => { try { navigator.sendBeacon("/api/rooms/public", new Blob([JSON.stringify({ action: "leave", roomId: room.id })], { type: "application/json" })); } catch {} };
    window.addEventListener("pagehide", onHide);
    return () => { stopped = true; clearInterval(id); window.removeEventListener("pagehide", onHide); document.removeEventListener("visibilitychange", onBack); window.removeEventListener("online", onBack); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, room?.id, room?.is_public, room?.status]);

  // Écran de fin : on surveille la relance par l'hôte (revanche) même si l'événement temps
  // réel se perd — sinon un joueur restait sur le score final pendant que les autres rejouaient.
  useEffect(() => {
    if (screen !== "final" || !room?.id) return;
    const roomId = room.id;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      supabase.from("rooms").select("*").eq("id", roomId).maybeSingle().then(({ data }) => {
        const cur = roomRef.current;
        if (data && cur && cur.id === roomId && (data as RoomRow).status !== cur.status) setRoom(data as RoomRow);
      });
    }, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, room?.id]);

  // IA (matchmaking) : l'hôte déclenche leurs actions aux instants prévus par le serveur.
  // La partition est déterministe et revérifiée côté serveur, donc un changement d'hôte en
  // cours de manche ne fait ni doublon ni trou.
  useEffect(() => {
    if (!isHost || !room?.is_public || screen !== "playing" || room.status !== "playing" || !room.round_started_at) return;
    const round = room.current_round;
    const roomId = room.id;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/rooms/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bot-plan", roomId, round }) }).catch(() => null);
      const data = res && res.ok ? await res.json().catch(() => null) as { startedAt: string | null; plans: { botId: string; steps: { i: number; atMs: number }[] }[] } | null : null;
      if (!data || cancelled || !data.plans?.length) return;
      const startedAt = data.startedAt ? new Date(data.startedAt).getTime() : serverNow();
      for (const pl of data.plans) for (const st of pl.steps) {
        const delay = Math.max(0, startedAt + st.atMs - serverNow());
        timers.push(setTimeout(async () => {
          const r = await fetch("/api/rooms/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bot-act", roomId, round, botId: pl.botId, i: st.i }) }).then((x) => x.json()).catch(() => null) as { react?: { emoji: string; from: string } } | null;
          if (r?.react) roomChannelRef.current?.send({ type: "broadcast", event: "reaction", payload: r.react });
        }, delay));
      }
    })();
    return () => { cancelled = true; timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, room?.is_public, room?.status, room?.current_round, room?.round_started_at, screen]);

  // Fin de partie, joueur non hôte : « Rejouer » le faisait SORTIR du salon (retour au menu),
  // donc le groupe se séparait après une seule partie. Il demande maintenant la revanche à
  // l'hôte et reste dans le salon : quand l'hôte relance, ça repart pour tout le monde.
  const rematchAtRef = useRef(0);
  function askRematch() {
    if (Date.now() - rematchAtRef.current < 8000) { pushNotice("Demande déjà envoyée — l'hôte relance quand il veut"); return; }
    rematchAtRef.current = Date.now();
    sfx.click();
    void roomChannelRef.current?.send({ type: "broadcast", event: "rematch", payload: { from: allRowsRef.current.find((p) => p.user_id === user.id)?.display_name ?? displayName } });
    pushNotice("Revanche demandée à l'hôte — reste ici, ça repart tout seul");
  }

  const endRoundEarly = useCallback(async () => {
    const r = roomRef.current;
    if (!r) return;
    const past = serverIso(roundSecs * 1000);
    await supabase.from("rooms").update({ round_started_at: past }).eq("id", r.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Quand TOUS les joueurs ont fini la manche (tout trouvé, ou « Passer »), l'hôte l'écourte
  // automatiquement : on ne fait plus attendre la fin du chrono pour rien.
  const doneAllRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isHost || !room || screen !== "playing" || revealed || showIntro || players.length === 0) return;
    const t = room.tracks[room.current_round];
    if (!t) return;
    const fields = applicableFieldsFor(room.theme, t);
    const rs = solves.filter((sv) => sv.round_index === room.current_round);
    const everyoneDone = players.every((p) => p.done_round === room.current_round || fields.every((f) => rs.some((sv) => sv.field === f && sv.user_id === p.user_id)));
    const key = `${room.id}:${room.current_round}`;
    if (everyoneDone && doneAllRef.current !== key) {
      doneAllRef.current = key;
      const id = setTimeout(() => void endRoundEarly(), 700);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, solves, room?.current_round, screen, revealed, showIntro, isHost]);

  // (Volontairement pas d'arrêt automatique de la manche dès que tous les champs sont
  // trouvés.) Avant, dès qu'UN joueur trouvait tout, la manche s'arrêtait pour TOUT LE
  // MONDE — les autres joueurs, encore en train de réfléchir ou de taper leur réponse,
  // se faisaient couper avant même d'avoir eu leur chance. La manche va maintenant
  // toujours jusqu'au bout de son temps (ROUND_SECONDS), pour laisser à chacun une vraie
  // fenêtre pour répondre. Seul l'hôte peut encore écourter une manche manuellement, via
  // le bouton "Personne ne trouve — passer" (endRoundEarly, toujours utilisé plus bas).

  const advanceRound = useCallback(async () => {
    const r = roomRef.current;
    if (!r) return;
    const next = r.current_round + 1;
    // Condition sur current_round : si l'écran TV (tenu par l'hôte) a déjà avancé, on ne
    // repart pas une deuxième fois le chrono de la même manche.
    if (next >= r.tracks.length) {
      await supabase.from("rooms").update({ status: "finished" }).eq("id", r.id).eq("current_round", r.current_round);
    } else {
      await supabase.from("rooms").update({ current_round: next, round_started_at: serverIso() }).eq("id", r.id).eq("current_round", r.current_round);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createRoom(
    theme: string,
    rounds: number,
    answerMode: "text" | "qcm",
    gagesEnabled: boolean,
    gagesIntensity: "soft" | "hard",
    isPublic = false,
    format: MatchFormat | null = null,
    roundSeconds = ROUND_SECONDS
  ) {
    unlockAudio();
    setBusy(true);
    setError(null);
    try {
      const { data: maint } = await supabase.from("site_settings").select("value").eq("key", "maintenance").maybeSingle();
      const v = maint?.value as { enabled?: boolean; message?: string } | undefined;
      if (v?.enabled) {
        setError(`🔧 ${v.message?.trim() || "Le blind test revient dans quelques minutes."}`);
        setBusy(false);
        return;
      }
    } catch {
      // en cas de doute, on laisse jouer
    }
    // Interrupteurs de fonctionnalités pilotés depuis le back-office (Pilotage) — plus
    // ciblés que le mode maintenance global : coupent juste les salons, ou juste le mode
    // Soirée, sans bloquer le reste du site.
    try {
      const { data: rooms } = await supabase.from("site_settings").select("value").eq("key", "online_rooms").maybeSingle();
      const roomsValue = rooms?.value as { enabled?: boolean } | undefined;
      if (roomsValue && roomsValue.enabled === false) {
        setError("Les salons en ligne sont temporairement désactivés.");
        setBusy(false);
        return;
      }
    } catch {
      // en cas de doute, on laisse créer
    }
    if (party) {
      try {
        const { data: pm } = await supabase.from("site_settings").select("value").eq("key", "party_mode").maybeSingle();
        const partyValue = pm?.value as { enabled?: boolean } | undefined;
        if (partyValue && partyValue.enabled === false) {
          setError("🎉 Le mode Soirée est temporairement désactivé.");
          setBusy(false);
          return;
        }
      } catch {
        // en cas de doute, on laisse créer
      }
    }
    const code = generateRoomCode();
    const { data, error: err } = await supabase
      .from("rooms")
      .insert({
        code,
        host_id: user.id,
        theme,
        rounds,
        answer_mode: answerMode,
        gages_enabled: gagesEnabled,
        gages_intensity: gagesIntensity,
        ...(roundSeconds !== ROUND_SECONDS ? { round_seconds: roundSeconds } : {}),
        is_public: isPublic,
        format,
        ...(party ? { is_party: true } : {}),
        ...(custom ? { custom_ids: custom.ids, custom_title: custom.title } : {}),
      })
      .select()
      .single();
    // Colonne is_party absente (migration pas encore passée) : on crée sans.
    const retried = err && party && /is_party/.test(err.message ?? "")
      ? await supabase.from("rooms").insert({ code, host_id: user.id, theme, rounds, answer_mode: answerMode, gages_enabled: gagesEnabled, gages_intensity: gagesIntensity, ...(roundSeconds !== ROUND_SECONDS ? { round_seconds: roundSeconds } : {}), is_public: isPublic, format, ...(custom ? { custom_ids: custom.ids, custom_title: custom.title } : {}) }).select().single()
      : null;
    const data2 = retried?.data ?? data;
    const err2 = retried ? retried.error : err;
    const created = data2 as NonNullable<typeof data>;
    if (err2 || !data2) {
      console.error("[createRoom]", err2);
      setError(
        err2?.message
          ? `Impossible de créer le salon (${err2.message}). Vérifie que les tables "rooms" existent bien dans Supabase.`
          : "Impossible de créer le salon. Réessaie."
      );
      setBusy(false);
      return;
    }
    const { error: joinErr } = await supabase
      .from("room_players")
      .insert({ room_id: created.id, user_id: user.id, display_name: displayName, team: format === "2v2" ? 1 : null });
    if (joinErr) {
      console.error("[createRoom:joinSelf]", joinErr);
      setError(`Salon créé mais impossible de te rejoindre (${joinErr.message}).`);
      setBusy(false);
      return;
    }
    setRoom(created as RoomRow);
    setPlayers([{ room_id: created.id, user_id: user.id, display_name: displayName, team: format === "2v2" ? 1 : null }]);
    setScreen("lobby");
    setBusy(false);
  }

  /*
   * Matchmaking — « Trouver des joueurs » : on cherche un salon PUBLIC en attente (créé il y a
   * moins de 15 min, moins de 8 joueurs, le plus ancien d'abord pour remplir les files) et on
   * le rejoint ; sinon on en ouvre un, thème au hasard, 10 manches, QCM. Le salon démarre tout
   * seul : dès 2 joueurs, un compte à rebours de 20 s (prolongé à chaque arrivée, 8 max).
   */
  /*
   * Matchmaking — tout se passe côté serveur (/api/rooms/public) : il cherche un salon
   * public ouvert du format demandé (Duel 1v1 : 2, 2v2 : 4, Battle royale : 2 à 8), sinon il
   * en crée un ; puis chaque joueur « tique » toutes les 2 s (présence, ménage des fantômes,
   * compte à rebours, départ). Rien ne dépend de l'hôte.
   */
  async function quickMatch(format: MatchFormat = matchFormat) {
    unlockAudio();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms/public", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "find", format, custom: custom ? { title: custom.title, ids: custom.ids, answer: custom.answer } : undefined }),
      });
      const data = await res.json();
      if (!res.ok || !data.room) {
        setError(data.error === "not_authenticated" ? "Connecte-toi pour jouer en ligne." : `Matchmaking indisponible (${data.error ?? res.status}).`);
        return;
      }
      setRoom(data.room as RoomRow);
      setPlayers((data.players ?? []) as PlayerRow[]);
      setScreen("lobby");
    } catch {
      setError("Matchmaking indisponible — réessaie.");
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom() {
    unlockAudio();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    setBusy(true);
    setError(null);
    const { data: r, error: err } = await supabase.from("rooms").select("*").eq("code", code).single();
    if (err || !r) {
      setError("Aucun salon avec ce code.");
      setBusy(false);
      return;
    }
    const { data: existingPlayers } = await supabase.from("room_players").select("*").eq("room_id", r.id);
    const already = (existingPlayers ?? []).find((p) => p.user_id === user.id);
    // Partie déjà lancée : on entre en spectateur (classement en direct, chat, réactions),
    // et on joue à la partie suivante. Si on y était déjà joueur, on reprend sa place.
    // Sa place dans CETTE partie, mémorisée sur l'appareil : un rechargement de page (ou un onglet rouvert
    // par le téléphone) retirait le joueur du salon, et il revenait en simple spectateur, points perdus.
    let seat: { k?: string; team?: number | null } | null = null;
    try { seat = JSON.parse(localStorage.getItem("drf-seat") || "null"); } catch {}
    const hadSeat = !!seat && seat.k === seatKey(r as RoomRow);
    const spectator = r.status !== "lobby" && !(already && !already.spectator) && !hadSeat;
    // La colonne `spectator` n'est envoyée que pour un spectateur : si la migration n'est
    // pas passée, les entrées normales (lobby) continuent de marcher.
    const { error: upErr } = await supabase
      .from("room_players")
      .upsert(spectator ? { room_id: r.id, user_id: user.id, display_name: displayName, spectator: true }
        : hadSeat && !already && seat?.team ? { room_id: r.id, user_id: user.id, display_name: displayName, team: seat.team }
        : { room_id: r.id, user_id: user.id, display_name: displayName });
    if (upErr) {
      setError(spectator ? "Cette partie a déjà commencé." : "Impossible d'entrer dans le salon — réessaie.");
      setBusy(false);
      return;
    }
    setRoom(r as RoomRow);
    setPlayers([...(existingPlayers ?? []).filter((p) => p.user_id !== user.id), { room_id: r.id, user_id: user.id, display_name: displayName, spectator }]);
    // Entrer chez un pote = devenir amis (salon privé seulement).
    if (!r.is_public) void fetch("/api/rooms/befriend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => {});
    setScreen(r.status === "lobby" ? "lobby" : r.status === "finished" ? "final" : "playing");
    setBusy(false);
  }

  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (!initialCode || autoJoinedRef.current) return;
    autoJoinedRef.current = true;
    joinRoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  async function relaunchRoom(theme: string, rounds: number, answerMode: "text" | "qcm") {
    const r = roomRef.current;
    if (!r) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/blindtest/pool?theme=${theme}&count=${rounds}`);
      const data = await res.json();
      const tracks: Track[] = data.tracks ?? [];
      if (tracks.length < 3) {
        setError("Pas assez de titres Deezer pour ce thème.");
        setBusy(false);
        return;
      }
      await supabase.from("room_round_solves").delete().eq("room_id", r.id);
      await supabase
        .from("rooms")
        .update({
          theme,
          rounds,
          tracks,
          answer_mode: answerMode,
          status: "playing",
          current_round: 0,
          round_started_at: serverIso(),
        })
        .eq("id", r.id);
      setSolves([]);
      setReplaying(false);
    } finally {
      setBusy(false);
    }
  }

  async function startGame() {
    unlockAudio();
    if (roomRef.current) {
      void supabase.from("room_players").update({ ready: false, done_round: null }).eq("room_id", roomRef.current.id);
      // Les spectateurs jouent la partie suivante (colonne optionnelle tant que la migration n'est pas passée).
      void supabase.from("room_players").update({ spectator: false }).eq("room_id", roomRef.current.id).eq("spectator", true).then(() => {});
    }
    if (!room) return;
    setBusy(true);
    try {
      const res = await fetch(room.custom_ids?.length ? `/api/blindtest/pool?ids=${room.custom_ids.join(",")}&count=${room.custom_ids.length}` : `/api/blindtest/pool?theme=${room.theme}&count=${room.rounds}`);
      const data = await res.json();
      const tracks: Track[] = data.tracks ?? [];
      if (tracks.length < 3) {
        setError("Pas assez de titres Deezer pour ce thème.");
        setBusy(false);
        return;
      }
      await supabase
        .from("rooms")
        .update({ tracks, status: "playing", current_round: 0, round_started_at: serverIso() })
        .eq("id", room.id);
    } finally {
      setBusy(false);
    }
  }

  // Lecture automatique : le navigateur exige UN geste pour autoriser le son. On le prend
  // sur les clics qui existent déjà (Créer / Rejoindre / Démarrer) en jouant un silence ;
  // ensuite chaque manche démarre toute seule, sans bouton. Si malgré tout le navigateur
  // refuse (page rechargée en pleine partie…), le bouton « Lancer le son » réapparaît.
  const audioUnlockedRef = useRef(false);
  const [needsTap, setNeedsTap] = useState(false);
  const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  // Extrait de la manche en cours (renseigné plus bas) et état du sas, lus par les gestes.
  const previewUrlRef = useRef<string | null>(null);
  const showIntroRef = useRef(true);
  showIntroRef.current = showIntro;
  function ensureSource(a: HTMLAudioElement) {
    const want = previewUrlRef.current;
    if (want && a.src !== want) { a.src = want; a.load(); }
  }
  // Position où en est la manche pour tout le salon (heure serveur), pour qu'un joueur qui
  // touche l'écran en retard entende la même chose que les autres au même moment — et pas
  // l'extrait depuis le début, décalé.
  function syncedOffset(): number {
    const r = roomRef.current;
    if (!r?.round_started_at || isSoundbiteTheme(r.theme)) return 0;
    const pos = (serverNow() - new Date(r.round_started_at).getTime()) / 1000 - PRE_ROUND_GRACE_SECONDS;
    return pos > 0.6 ? pos : 0;
  }
  function seekTo(a: HTMLAudioElement, pos: number) {
    if (pos <= 0) return;
    const set = () => { try { const d = a.duration; a.currentTime = Number.isFinite(d) && d > 0 ? pos % d : pos; } catch {} };
    if (a.readyState >= 1) set(); else a.addEventListener("loadedmetadata", set, { once: true });
  }
  function unlockAudio() {
    const a = unlockRef.current;
    if (!a || audioUnlockedRef.current) return;
    // En pleine manche, le geste sert directement à lancer le VRAI extrait, calé sur les
    // autres. Avant, il remplaçait la source par un silence juste avant que le bouton
    // « Touche pour lancer le son » appelle play() : le joueur entendait… du silence.
    if (screenRef.current === "playing" && !showIntroRef.current && !revealedRef.current) {
      launchExtract();
      return;
    }
    // Ailleurs (lobby, sas) : un silence joué dans le geste débloque l'élément, puis on
    // remet aussitôt l'extrait de la manche — il n'est plus jamais écrasé.
    try {
      a.src = SILENT_WAV;
      a.play()
        .then(() => { a.pause(); audioUnlockedRef.current = true; ensureSource(a); })
        .catch(() => ensureSource(a));
    } catch {
      ensureSource(a);
    }
  }
  // UN SEUL élément audio pour toute la vie du salon : débloqué par le premier geste
  // (Créer / Rejoindre / Démarrer), il garde ce droit de lecture ; on ne change ensuite que
  // sa source à chaque manche. Avant, un nouvel élément <audio> était créé à chaque manche
  // — et iOS refuse parfois la lecture automatique sur un élément jamais touché : c'était
  // le « parfois ça se lance, parfois il faut cliquer ».
  const unlockRef = audioRef;
  const sharedAudio = null;
  // N'importe quel premier geste dans le salon (scroll, emoji, chat…) arme le lecteur : un ami
  // arrivé par un lien d'invitation n'a parfois touché à rien avant la première manche.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const arm = () => { unlockAudio(); setArmed(true); };
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    document.addEventListener("touchend", arm, opts);
    document.addEventListener("click", arm, opts);
    document.addEventListener("keydown", arm, opts);
    return () => { document.removeEventListener("touchend", arm, opts); document.removeEventListener("click", arm, opts); document.removeEventListener("keydown", arm, opts); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Comportement de l'élément suivant l'état courant (boucle, fin, erreur), sans le remonter.
  const screenRef = useRef(screen); screenRef.current = screen;
  const startedRef = useRef(started); startedRef.current = started;
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.loop = !isSoundbiteTheme(room?.theme);
  }, [room?.theme]);
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onEnded = () => {
      // Gimmicks / mèmes : rejoué 3 fois au plus avec du silence entre deux, pas en boucle.
      if (!isSoundbiteTheme(roomRef.current?.theme) || revealedRef.current) return;
      repeatCountRef.current += 1;
      if (repeatCountRef.current >= 3) return;
      setTimeout(() => { if (!revealedRef.current) { try { a.currentTime = 0; void a.play().catch(() => {}); } catch {} } }, 2500);
    };
    const onError = () => {
      if (screenRef.current !== "playing") return;
      if (startedRef.current && !revealedRef.current) void recoverAudioRef.current?.(true);
      else setAudioError(true);
    };
    a.addEventListener("ended", onEnded);
    a.addEventListener("error", onError);
    return () => { a.removeEventListener("ended", onEnded); a.removeEventListener("error", onError); };
  }, []);
  const recoverAudioRef = useRef<((auto: boolean) => Promise<void>) | null>(null);

  function launchExtract(auto = false, attempt = 0) {
    if (revealedRef.current) return;
    setStarted(true);
    setAudioError(false);
    setNeedsTap(false);
    const a = audioRef.current;
    if (!a) return;
    if (!a.paused && a.src === previewUrlRef.current) return; // déjà en lecture (double geste)
    ensureSource(a);
    seekTo(a, syncedOffset());
    a.play()
      .then(() => { audioUnlockedRef.current = true; })
      .catch((err: unknown) => {
        const name = (err as { name?: string })?.name ?? "";
        if (auto) {
          // Pas une interdiction du navigateur (NotAllowed) mais un « pas encore chargé » /
          // « interrompu par un nouveau chargement » : on réessaie dès que le fichier est prêt,
          // sans jamais redemander un tap — c'était ça, le « parfois il faut cliquer ».
          if (name !== "NotAllowedError" && attempt < 4) {
            const retry = () => { a.removeEventListener("canplay", retry); launchExtract(true, attempt + 1); };
            a.addEventListener("canplay", retry, { once: true });
            setTimeout(() => { a.removeEventListener("canplay", retry); if (!revealedRef.current && a.paused) launchExtract(true, attempt + 1); }, 500);
            return;
          }
          setStarted(false);
          setNeedsTap(true); // lecture auto refusée par le navigateur : on redemande un tap
        } else void recoverAudio(true);
      });
  }
  const [previewOverride, setPreviewOverride] = useState<Record<string, string>>({});
  // Les URL d'extrait Deezer expirent ~15 min après leur obtention et les titres du salon
  // sont figés à sa création : au-delà de 6 min, on re-signe l'URL du titre courant et du
  // suivant avant qu'on en ait besoin — c'était le « parfois il faut cliquer ».
  const refreshingRef = useRef<Set<string>>(new Set());
  const refreshPreview = useCallback(async (id: string | undefined) => {
    if (!id || !/^\d+$/.test(id) || refreshingRef.current.has(id)) return;
    refreshingRef.current.add(id);
    try {
      const r = await fetch(`/api/blindtest/preview?id=${id}`, { cache: "no-store" });
      if (r.ok) { const d = (await r.json()) as { previewUrl?: string }; if (d.previewUrl) setPreviewOverride((prev) => ({ ...prev, [id]: d.previewUrl! })); }
    } catch {}
  }, []);
  useEffect(() => {
    if (!room || screen !== "playing") return;
    const ageMs = room.created_at ? Date.now() - new Date(room.created_at).getTime() : Infinity;
    if (ageMs < 6 * 60_000) return;
    void refreshPreview(room.tracks?.[room.current_round]?.id);
    void refreshPreview(room.tracks?.[room.current_round + 1]?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.current_round, screen]);
  // La source de l'extrait suit la manche (même élément, nouvelle URL)
  const previewUrlNow = track ? (previewOverride[track.id] ?? track.previewUrl) : null;
  previewUrlRef.current = previewUrlNow;
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !previewUrlNow) return;
    if (a.src !== previewUrlNow) {
      a.src = previewUrlNow;
      a.load();
    }
  }, [previewUrlNow]);
  // Fin du sas « Prépare-toi » → le son part tout seul
  useEffect(() => {
    if (screen !== "playing" || showIntro || revealed || started) return;
    const t = setTimeout(() => launchExtract(true), 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, showIntro, room?.current_round]);

  const autoRecoveredRef = useRef<Set<string>>(new Set());
  const trackIdRef = useRef<string | null>(null);
  trackIdRef.current = track?.id ?? null;

  const recoverAudio = useCallback(async (auto: boolean) => {
    const id = trackIdRef.current;
    if (!id) {
      setAudioError(true);
      return;
    }
    if (auto) {
      if (autoRecoveredRef.current.has(id)) {
        setAudioError(true);
        return;
      }
      autoRecoveredRef.current.add(id);
    }
    try {
      const res = await fetch(`/api/blindtest/preview?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!res.ok) throw new Error("preview refresh failed");
      const data = (await res.json()) as { previewUrl?: string };
      if (data.previewUrl) {
        setPreviewOverride((prev) => ({ ...prev, [id]: data.previewUrl! }));
      }
    } catch {
      // On tente quand même une relecture de la source actuelle.
    }
    setTimeout(() => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.load();
      seekTo(audio, syncedOffset());
      audio
        .play()
        .then(() => setAudioError(false))
        .catch(() => setAudioError(true));
    }, 60);
  }, []);

  recoverAudioRef.current = recoverAudio;

  function retryAudio() {
    setAudioError(false);
    void recoverAudio(false);
  }

  const roomApplicable: FieldKey[] = track && room ? applicableFieldsFor(room.theme, track) : [];
  const roomQcmStages = useMemo(
    () => (track && room?.answer_mode === "qcm" ? qcmStageOrder(roomApplicable as QcmField[]) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [track?.id, room?.answer_mode, roomApplicable.join(",")]
  );
  // Progression PROPRE À CE JOUEUR — avant, l'étape courante du QCM (et l'affichage
  // "trouvé" en mode texte) se basait sur les réponses de TOUT LE SALON : dès que l'hôte
  // (ou n'importe qui) trouvait un champ, l'étape suivante s'affichait instantanément chez
  // tous les autres joueurs, sans même leur laisser le temps de cliquer sur l'étape en
  // cours — "les autres joueurs ne peuvent plus répondre". Chaque joueur avance maintenant
  // à son propre rythme, sur ses propres bonnes réponses uniquement. Depuis la migration
  // "solves par joueur", CHAQUE joueur qui trouve un champ marque ses points (la clé en
  // base est par joueur) — trouver après quelqu'un d'autre rapporte autant, seul le bonus
  // de rapidité récompense les plus vifs.
  const [myCorrectFields, setMyCorrectFields] = useState<Set<FieldKey>>(new Set());
  useEffect(() => {
    setMyCorrectFields(new Set());
  }, [room?.current_round, track?.id]);
  const currentQcmField = roomQcmStages.find((f) => !myCorrectFields.has(f)) ?? null;
  const qcmOptions = useMemo(() => {
    if (!track || room?.answer_mode !== "qcm" || !currentQcmField) return [];
    return qcmStageOptions(currentQcmField, currentQcmField === "feat" ? { ...track, feats: guessableFeats(room?.theme, track) } : track, (room?.tracks ?? []).filter((t) => t.id !== track.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, room?.answer_mode, currentQcmField]);

  async function insertSolve(field: FieldKey) {
    if (!room) return { error: new Error("no room") };
    const startedAt = room.round_started_at ? new Date(room.round_started_at).getTime() : null;
    const elapsed = startedAt ? (serverNow() - startedAt) / 1000 : Infinity;
    const bonus = speedBonus(elapsed);
    const base = { room_id: room.id, round_index: room.current_round, field, user_id: user.id };
    const { error } = await supabase.from("room_round_solves").insert({ ...base, bonus });
    if (error && /bonus/i.test(error.message ?? "")) {
      return await supabase.from("room_round_solves").insert(base);
    }
    return { error };
  }

  async function submitRoomQcmChoice(chosenLabel: string) {
    if (!room || !track || revealed || qcmChoiceLocked || !currentQcmField) return;
    if (!qcmIsCorrect(currentQcmField, { ...track, feats: guessableFeats(room.theme, track) }, chosenLabel)) {
      sfx.wrong();
      if (!isSoundbiteTheme(room.theme)) duckMusic({ el: audioRef.current }, sfx.artistReact(track.artistName, "miss"));
      setQcmWrongId(chosenLabel);
      setTimeout(() => setQcmWrongId(null), 450);
      setQcmChoiceLocked(true);
      return;
    }
    // Bonne réponse : on avance TOUJOURS ce joueur à l'étape suivante, même si le champ a
    // déjà été réclamé par quelqu'un d'autre entre-temps (l'insert échoue alors seul —
    // contrainte d'unicité — mais ce joueur a bien répondu juste, il doit continuer).
    sfx.correct();
    if (!isSoundbiteTheme(room.theme)) duckMusic({ el: audioRef.current }, sfx.artistReact(track.artistName, "hit"));
    setFlash("ok");
    setTimeout(() => setFlash(null), 700);
    setMyCorrectFields((prev) => new Set(prev).add(currentQcmField));
    await insertSolve(currentQcmField);
  }

  async function submitGuess() {
    if (!room || !track || revealed) return;
    const applicable: FieldKey[] = applicableFieldsFor(room.theme, track);
    let anyOk = false;

    for (const field of applicable) {
      // On ignore seulement les champs QUE CE JOUEUR a déjà trouvés — pas ceux trouvés par
      // quelqu'un d'autre : sinon un champ pris par l'hôte devenait immédiatement impossible
      // à retenter pour tous les autres, qui perdaient leur chance sans même avoir essayé.
      if (myCorrectFields.has(field)) continue;
      const value = guess[field];
      if (!value.trim()) continue;
      const match =
        field === "feat"
          ? guessableFeats(room.theme, track).some((f) => checkGuess(value, f, ""))
          : field === "title"
          ? checkGuess(value, "", track.title)
          : checkGuess(value, track.artistName, "");
      if (!match) continue;

      // Réponse juste : ce joueur a trouvé, qu'il touche le point ou non (si quelqu'un
      // d'autre l'a déjà réclamé, insertSolve échoue silencieusement côté base — la
      // contrainte d'unicité protège juste l'attribution des points, pas le droit d'essayer).
      anyOk = true;
      setMyCorrectFields((prev) => new Set(prev).add(field));
      if (field === "feat") sfx.bonus();
      else sfx.correct();
      await insertSolve(field);
    }

    if (anyOk) {
      setFlash("ok");
      if (!isSoundbiteTheme(room?.theme)) duckMusic({ el: audioRef.current }, sfx.artistReact(track?.artistName, "hit"));
      setGuess({ title: "", artist: "", feat: "" });
    } else {
      setFlash("taken");
      sfx.wrong();
      if (!isSoundbiteTheme(room?.theme)) duckMusic({ el: audioRef.current }, sfx.artistReact(track?.artistName, "miss"));
    }
    setTimeout(() => setFlash(null), 700);
  }

  function sendReaction(emoji: string) {
    roomChannelRef.current?.send({
      type: "broadcast",
      event: "reaction",
      payload: { emoji, from: displayName },
    });
  }

  const gageText = useMemo(() => {
    if (!room?.gages_enabled) return "";
    return randomGage(room.gages_intensity, `${room.id}:${room.tracks?.[0]?.id ?? ""}:${room.tracks?.length ?? 0}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.status]);

  function scoreFor(userId: string) {
    return solves.filter((s) => s.user_id === userId).reduce((sum, s) => sum + POINTS[s.field] + (s.bonus ?? 0), 0);
  }

  function copyCode() {
    if (!room) return;
    navigator.clipboard.writeText(room.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  async function shareRoom() {
    if (!room) return;
    const url = `${window.location.origin}/jouer?room=${room.code}`;
    const text = `Rejoins ma partie de Blind Test DailyRapFrance ! Code : ${room.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Blind Test DailyRapFrance", text, url });
        trackEvent("share_room", { method: "native_share" });
      } catch {
        // l'utilisateur a annulé le partage
      }
    } else {
      await navigator.clipboard.writeText(url);
      trackEvent("share_room", { method: "clipboard" });
      setShared(true);
      setTimeout(() => setShared(false), 1500);
    }
  }

  function leaveToMenu() {
    setRoom(null);
    setPlayers([]);
    setSolves([]);
    setScreen("menu");
    setError(null);
  }

  // Quitter — hôte ou non, même mécanique : le serveur retire ma ligne, passe la main si
  // j'étais l'hôte, ferme le salon s'il est vide. Les autres reçoivent la suppression en
  // temps réel (« X a quitté ») et la partie continue pour eux.
  async function leaveRoom() {
    const r = roomRef.current;
    if (!r) {
      leaveToMenu();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/rooms/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "leave", roomId: r.id }) });
      if (!res.ok) {
        // Repli : suppression directe (droits RLS), puis fermeture si on est seul
        await supabase.from("room_players").delete().eq("room_id", r.id).eq("user_id", user.id);
        if (players.length <= 1) await supabase.from("rooms").delete().eq("id", r.id);
      }
    } catch {
      await supabase.from("room_players").delete().eq("room_id", r.id).eq("user_id", user.id).then(() => {});
    } finally {
      setBusy(false);
      leaveToMenu();
    }
  }
  const leaveIndividually = leaveRoom;

  if (screen === "menu") {
    return (
      <>
        {sharedAudio}
        <RoomMenu busy={busy} error={error} joinCode={joinCode} setJoinCode={setJoinCode} onCreate={createRoom} onJoin={joinRoom} onQuickMatch={party ? undefined : quickMatch} onExit={onExit} party={party} onPartyChange={setParty} custom={custom} initialTheme={initialTheme} />
      </>
    );
  }

  if (screen === "lobby" && room) {
    return (
      <div className="max-w-lg mx-auto">
        {sharedAudio}
        <div className="fixed top-4 inset-x-0 z-40 pointer-events-none flex flex-col items-center gap-2">
          {notices.map((n) => (
            <span key={n.id} className="solved-pop ticket rounded-full px-4 py-2 text-xs font-medium text-ink-muted shadow-lg">
              {n.text}
            </span>
          ))}
        </div>
        {confirmingQuit ? (
          <div className="flex items-center gap-2 mb-6 text-sm">
            <span className="text-ink-muted">{players.length > 1 ? "Quitter le salon ? Les autres continuent sans toi." : "Quitter le salon ?"}</span>
            <button onClick={() => (isHost ? leaveRoom() : leaveIndividually())} disabled={busy} className="sticker sticker-sm">Confirmer</button>
            <button onClick={() => setConfirmingQuit(false)} className="sticker sticker-ghost sticker-sm">Annuler</button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmingQuit(true)}
            className="back-link mb-6"
          >
            <ArrowLeft size={16} /> Quitter le salon
          </button>
        )}
        {room.is_public && (
          <div className="ticket p-5 mb-4 text-center" aria-live="polite">
            <p className="stage-kicker mb-1 inline-flex items-center gap-1.5"><Icon icon="game-icons:crossed-swords" width={13} /> Matchmaking · {FORMAT_LABEL[room.format ?? "royale"]}</p>
            {players.length < (room.format === "royale" || !room.format ? 2 : FORMAT_CAPACITY[room.format]) && !(startsIn !== null && startsIn > 0) ? (
              <>
                <p className="font-display text-2xl font-extrabold leading-tight">{room.format === "1v1" ? "Recherche d'un adversaire…" : room.format === "2v2" ? `Recherche de joueurs… ${players.length} / 4` : "Recherche de joueurs…"}</p>
                <p className="text-sm text-ink-muted mt-1">{room.format === "1v1" ? "Dès qu'un adversaire est trouvé, ça démarre." : room.format === "2v2" ? "Deux équipes de deux. Dès que les 4 sont là, ça démarre." : "Dès qu'un joueur arrive, le compte à rebours démarre (jusqu'à 8 joueurs)."} Tu peux aussi partager le code à un pote.</p>
                <div className="flex justify-center gap-1.5 mt-3" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className="w-2 h-2 rounded-full bg-gold animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />)}</div>
                {onlineNow > 1 && <p className="text-[11px] text-ink-faint mt-2">{onlineNow} personnes sur DailyRap en ce moment</p>}
                {(() => {
                  const sup = pushSupport();
                  if (pushOn) return <p className="text-xs text-gold font-semibold mt-3 inline-flex items-center gap-1.5"><Icon icon="game-icons:bell-shield" width={14} /> On te prévient dès qu'un joueur est trouvé, même téléphone verrouillé.</p>;
                  if (sup === "ok") return <button type="button" disabled={pushBusy} onClick={async () => { setPushBusy(true); const ok = await enablePush(); setPushOn(ok); setPushBusy(false); if (!ok) setError("Notifications refusées par le navigateur."); }} className="sticker sticker-ghost sticker-sm mt-3"><Icon icon="game-icons:bell-shield" width={14} /> Préviens-moi quand un joueur est trouvé</button>;
                  if (sup === "ios-needs-install") return <p className="text-[11px] text-ink-faint mt-3">Pour être prévenu téléphone verrouillé : ajoute le site à ton écran d'accueil (Partager → Sur l'écran d'accueil).</p>;
                  return null;
                })()}
              </>
            ) : (
              <>
                <p className="font-display text-2xl font-extrabold leading-tight">{startsIn !== null && startsIn > 0 ? `Départ dans ${startsIn} s` : "C'est parti !"}</p>
                <p className="text-sm text-ink-muted mt-1">{players.length} / {FORMAT_CAPACITY[room.format ?? "royale"]} joueurs · {room.custom_title ?? THEME_OPTIONS.find((t) => t.id === room.theme)?.label.replace(/^Blind Test /i, "") ?? room.theme} · {room.rounds} manches · {room.answer_mode === "qcm" ? "Facile" : "Difficile"}</p>
              </>
            )}
          </div>
        )}
        <div className="ticket p-6 md:p-8 text-center">
          {!room.is_public && <p className="stage-kicker mb-3 inline-flex items-center gap-1.5"><Users size={13} /> Salon privé · entre amis</p>}
          <p className="text-sm font-semibold text-ink-muted mb-2">Code du salon — touche pour copier</p>
          <button onClick={copyCode} className="inline-flex items-center gap-3 mb-4 group" aria-label={`Copier le code ${room.code}`}>
            <span className="room-code text-ink">{room.code}</span>
            {copied ? <Check size={20} className="text-gold" /> : <Copy size={18} className="text-ink-faint group-hover:text-ink" />}
          </button>

          {(!party || isHost) && (
            <div className="mb-6">
              <button onClick={shareRoom} className="sticker h-12 px-6">
                <Share2 size={15} />
                {shared ? "Lien envoyé !" : "Partager l'invitation"}
              </button>
            </div>
          )}

          {party && !isHost ? (
            <div className="party-steps mb-6">
              <div className="party-step">
                <span className="party-step-n"><Tv size={18} /></span>
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-extrabold">Le son sort de la TV</span><span className="block text-xs text-ink-muted">Ton téléphone reste muet. Casque ? Bascule « Casque » en haut pendant la partie.</span></span>
              </div>
              <div className="party-step">
                <span className="party-step-n"><Icon icon="game-icons:thumb-up" width={18} /></span>
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-extrabold">Appuie sur « Je suis prêt »</span><span className="block text-xs text-ink-muted">L&apos;hôte lance quand tout le monde y est. Tu réponds ici, à chaque manche.</span></span>
              </div>
            </div>
          ) : party ? (
            <div className="party-steps mb-6">
              <a href={`/ecran?code=${room.code}`} target="_blank" rel="noopener noreferrer" className="party-step party-step-main">
                <span className="party-step-n"><Tv size={18} /></span>
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-extrabold">1 · Ouvre l&apos;écran sur la TV</span><span className="block text-xs text-ink-muted">Ce lien, dans le navigateur de la TV ou d&apos;un ordi branché. Le son sort de là.</span></span>
                <ChevronRight size={18} className="text-ink-faint shrink-0" />
              </a>
              <div className="party-step">
                <span className="party-step-n">2</span>
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-extrabold">Tes invités scannent le QR</span><span className="block text-xs text-ink-muted">Un pseudo, pas de compte. Ou le code <b className="text-ink">{room.code}</b> sur dailyrapfrance.best/jouer.</span></span>
                <button type="button" onClick={shareRoom} className="sticker sticker-ghost sticker-sm shrink-0"><Share2 size={14} /> Lien</button>
              </div>
              <div className="party-step">
                <span className="party-step-n">3</span>
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-extrabold">Tu lances, les téléphones répondent</span><span className="block text-xs text-ink-muted">Ton téléphone est la télécommande : démarrer, passer, relancer.</span></span>
              </div>
            </div>
          ) : isHost ? (
            <a
              href={`/ecran?code=${room.code}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink mb-6"
            >
              <Tv size={13} /> Ouvrir l&apos;écran salon (TV / laptop)
            </a>
          ) : null}

          {!room.is_public && <RoomFriendInvites userId={user.id} roomCode={room.code} roomLabel={room.custom_title ?? THEME_OPTIONS.find((t) => t.id === room.theme)?.label.replace(/^Blind Test /i, "") ?? room.theme} rounds={room.rounds} inRoomIds={players.map((p) => p.user_id)} />}

          <div className="ticket p-4 mb-6">
            <p className="text-xs font-semibold text-ink-faint mb-3 flex items-center justify-center gap-1.5">
              <Users size={13} /> {players.length} joueur{players.length > 1 ? "s" : ""}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {players.map((p) => (
                <span key={p.user_id} className={`rounded-full px-3 py-1.5 text-sm flex items-center gap-1.5 border ${p.ready ? "bg-gold/15 border-gold/50 text-ink" : "bg-white/6 border-white/10 text-ink-muted"}`}>
                  {room.format === "2v2" && <span className={`text-[10px] font-extrabold rounded px-1 ${p.team === 2 ? "bg-sky-500/30 text-sky-200" : "bg-gold/30 text-gold"}`}>{p.team === 2 ? "B" : "A"}</span>}
                  {p.user_id === room.host_id && <Icon icon="game-icons:crown" width={12} className="text-gold" />}
                  {p.display_name}
                  {verifiedIds.has(p.user_id) && <VerifiedBadge size={13} />}
                  <BotBadge id={p.user_id} />
                  {p.ready ? <Check size={13} strokeWidth={3} className="text-gold" /> : <span className="w-2 h-2 rounded-full bg-white/20" aria-label="pas encore prêt" />}
                </span>
              ))}
            </div>
            <p className="text-xs text-ink-faint mt-3">{others.length === 0 ? "En attente des autres joueurs" : `${readyCount} / ${others.length} prêt${readyCount > 1 ? "s" : ""}`}</p>
          </div>

          <div id="lobby-chat"><LobbyChat roomId={room.id} userId={user.id} name={me?.display_name ?? displayName} avatarUrl={avatarUrl} /></div>

          {/* Un téléphone qui n'a reçu aucun geste refuse de lancer le son tout seul à la
              1re manche (règle des navigateurs). Matchmaking et liens d'invitation n'ont pas
              toujours de bouton à toucher avant le départ : on le demande ici, une fois. */}
          {!armed && (!party || phoneAudio) && (
            <button type="button" onClick={() => { unlockAudio(); setArmed(true); sfx.click(); }} className="sticker w-full h-14 mb-3">
              <Volume2 size={18} /> Activer le son
            </button>
          )}
          {(!party || phoneAudio) && <SoundCheck className="mb-3 text-left" />}

          {!room.is_public && (
            <button type="button" onClick={toggleReady} aria-pressed={!!me?.ready} className={`w-full h-14 mb-3 ${me?.ready ? "sticker sticker-ghost" : "sticker"}`}>
              {me?.ready ? <><Check size={18} strokeWidth={3} /> Prêt — en attente des autres</> : <><Icon icon="game-icons:thumb-up" width={18} /> Je suis prêt</>}
            </button>
          )}

          {error && <p className="text-sm text-riseNeg mb-4">{error}</p>}

          {room.is_public ? (
            <div className="flex items-center justify-center gap-3 py-1">
              <BrandLoader size="sm" />
              <p className="text-sm text-ink-faint">{players.length < (room.format === "royale" || !room.format ? 2 : FORMAT_CAPACITY[room.format]) ? "La partie démarre toute seule dès que les joueurs sont trouvés." : "Ça démarre…"}</p>
            </div>
          ) : isHost ? (
            <>
              <button type="button" onClick={onStart} disabled={busy || players.length < 1} className={`sticker w-full h-16 text-lg disabled:opacity-50 ${allReady ? "cta-glow" : ""}`}>
                <Icon icon="game-icons:play-button" width={20} /> {busy ? "Chargement…" : others.length === 0 ? "Démarrer" : allReady ? "Tout le monde est prêt — Démarrer" : confirmStart ? "Lancer sans attendre" : `Démarrer (${readyCount}/${others.length} prêts)`}
              </button>
              {confirmStart && waiting.length > 0 && (
                <p className="text-xs text-ink-muted mt-2 text-center">
                  {waitingNames} {waiting.length > 1 ? "n'ont" : "n'a"} pas encore appuyé sur « Je suis prêt » et démarrera sans le son. Appuie encore pour lancer quand même.
                </p>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center gap-3 py-1">
              <BrandLoader size="sm" />
              <p className="text-sm text-ink-faint">{allReady ? "Tout le monde est prêt — l'hôte lance la partie." : "L'hôte lance la partie quand tout le monde est prêt."}</p>
            </div>
          )}
        </div>

        {/* Barre d'action collante (mobile) : code, chat, prêt / démarrer — sans scroller */}
        <div className="lobby-bar lg:hidden">
          <button type="button" onClick={copyCode} className="lobby-bar-code" aria-label={`Copier le code ${room.code}`}>
            <span className="room-code !text-base">{room.code}</span>
            {copied ? <Check size={14} className="text-gold" /> : <Copy size={13} className="text-ink-faint" />}
          </button>
          <button type="button" onClick={() => document.getElementById("lobby-chat")?.scrollIntoView({ behavior: "smooth", block: "center" })} className="lobby-bar-btn" aria-label="Chat du salon">
            <MessageCircle size={18} />
          </button>
          {room.is_public ? (
            <span className="lobby-bar-status"><BrandLoader size="sm" /> Recherche…</span>
          ) : isHost ? (
            <button type="button" onClick={onStart} disabled={busy || players.length < 1} className={`sticker h-12 flex-1 text-sm disabled:opacity-50 ${allReady ? "cta-glow" : ""}`}>
              <Icon icon="game-icons:play-button" width={16} /> {busy ? "…" : others.length === 0 ? "Démarrer" : confirmStart ? "Lancer quand même" : `Démarrer ${readyCount}/${others.length}`}
            </button>
          ) : (
            <button type="button" onClick={toggleReady} aria-pressed={!!me?.ready} className={`h-12 flex-1 text-sm ${me?.ready ? "sticker sticker-ghost" : "sticker"}`}>
              {me?.ready ? <><Check size={16} strokeWidth={3} /> Prêt</> : <><Icon icon="game-icons:thumb-up" width={16} /> Je suis prêt</>}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (screen === "final" && room) {
    if (replaying) {
      return (
        <ReplayPanel
          initialTheme={room.theme}
          initialRounds={room.rounds}
          initialAnswerMode={room.answer_mode}
          busy={busy}
          error={error}
          onCancel={() => setReplaying(false)}
          onConfirm={(theme, rounds, answerMode) => relaunchRoom(theme, rounds, answerMode)}
        />
      );
    }
    // À score égal, on classe par pseudo : tous les téléphones affichent le même ordre.
    const ranked = [...players].sort((a, b) => scoreFor(b.user_id) - scoreFor(a.user_id) || a.display_name.localeCompare(b.display_name));
    // Égalité en tête : personne ne « gagne » (avant, chaque téléphone annonçait un vainqueur différent).
    const tieTop = ranked.length > 1 && scoreFor(ranked[0].user_id) === scoreFor(ranked[1].user_id);
    const lastPlace = ranked.length > 1 ? ranked[ranked.length - 1] : null;
    const teamA = players.filter((p) => p.team !== 2).reduce((s, p) => s + scoreFor(p.user_id), 0);
    const teamB = players.filter((p) => p.team === 2).reduce((s, p) => s + scoreFor(p.user_id), 0);
    const myTeam = me?.team === 2 ? 2 : 1;
    const myScore = scoreFor(user.id);
    const iWon = !tieTop && ranked[0]?.user_id === user.id;
    const won2v2 = room.format === "2v2" && teamA !== teamB && (teamA > teamB ? 1 : 2) === myTeam;
    const headlineTitle =
      room.format !== "2v2" && tieTop ? "Égalité."
      : room.format === "1v1" && ranked[0] ? (iWon ? "Tu as gagné le duel." : `${ranked[0].display_name} remporte le duel.`)
      : room.format === "2v2" ? (teamA === teamB ? "Égalité." : won2v2 ? "Ton équipe a gagné." : "L'autre équipe l'emporte.")
      : iWon ? "Tu gagnes." : `${ranked[0]?.display_name ?? "Quelqu'un"} gagne.`;
    const outcomes: RoundOutcome[] = room.tracks.map((t, i) => {
      const fields = applicableFieldsFor(room.theme, t);
      const mine = solves.filter((sv) => sv.round_index === i && sv.user_id === user.id);
      return { found: new Set(mine.map((sv) => sv.field)).size, total: fields.length, fast: mine.some((sv) => (sv.bonus ?? 0) > 0) };
    });
    const resultConfig: GameConfig = { ...DEFAULT_CONFIG, mode: "online", theme: room.theme, rounds: room.rounds, answerMode: room.answer_mode === "text" ? "text" : "qcm" };
    const chips: { label: string; strong?: boolean }[] = [];
    if (isSpectator) chips.push({ label: "👀 Tu as regardé — tu joues à la prochaine", strong: true });
    else chips.push({ label: `${ranked.findIndex((p) => p.user_id === user.id) + 1}e sur ${ranked.length}`, strong: iWon });
    if (ranked[1] && iWon) chips.push({ label: `${myScore - scoreFor(ranked[1].user_id)} pts d'avance sur ${ranked[1].display_name}` });
    if (!iWon && ranked[0] && !(tieTop && myScore === scoreFor(ranked[0].user_id))) chips.push({ label: `${scoreFor(ranked[0].user_id) - myScore} pts derrière ${ranked[0].display_name}` });
    const themeLabelFinal = THEME_OPTIONS.find((t) => t.id === room.theme)?.label.replace(/^Blind Test /i, "") ?? room.theme;
    return (
      <div className="max-w-lg mx-auto">
        <p className="stage-kicker mb-2">Terminé{room.format ? ` · ${FORMAT_LABEL[room.format]}` : ""}</p>
        <h2 className="stage-title mb-5">{headlineTitle}</h2>

        {room.format === "2v2" && (
          <div className="grid grid-cols-2 gap-3 mb-5">
            {[{ n: "Équipe A", v: teamA, t: 1 }, { n: "Équipe B", v: teamB, t: 2 }].map((tm) => (
              <div key={tm.n} className={`ticket p-4 ${tm.v >= Math.max(teamA, teamB) ? "!border-gold" : ""}`}>
                <p className="text-xs font-semibold text-ink-faint">{tm.n}{tm.t === myTeam ? " · toi" : ""}</p>
                <p className="font-display text-3xl font-extrabold">{tm.v}</p>
                <p className="text-[11px] text-ink-faint truncate">{players.filter((p) => (p.team === 2 ? 2 : 1) === tm.t).map((p) => p.display_name).join(" + ")}</p>
              </div>
            ))}
          </div>
        )}

        {room.gages_enabled && lastPlace && (
          <div className="rounded-2xl p-5 mb-5 border border-gold/40 bg-gold/10">
            <p className="stage-kicker mb-2">🎉 Gage pour {lastPlace.display_name}</p>
            <p className="text-sm font-medium">{gageText}</p>
          </div>
        )}

        {!isHost && !room.is_public && (
          <div className="ticket p-4 mb-4 flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-gold animate-pulse shrink-0" aria-hidden="true" />
            <p className="text-sm text-ink-muted min-w-0 flex-1">
              <span className="text-ink font-semibold">Reste ici pour la revanche.</span> Quand {players.find((p) => p.user_id === room.host_id)?.display_name ?? "l'hôte"} relance, la partie repart toute seule.
            </p>
            <button type="button" onClick={askRematch} className="sticker sticker-sm shrink-0">Revanche</button>
          </div>
        )}

        {!isSpectator && <AfterGameFriends userId={user.id} excludeIds={botIdSet} players={players.map((p) => ({ user_id: p.user_id, display_name: p.display_name }))} />}

        <ResultTicket
          points={myScore}
          rounds={outcomes}
          themeLabel={themeLabelFinal}
          config={resultConfig}
          daily={null}
          playerName={me?.display_name ?? displayName}
          chips={chips}
          headline={`Salon en ligne · ${themeLabelFinal}`}
          subline={`${ranked.length} joueurs · ${room.tracks.length} extraits`}
          onReplay={() => (isHost ? setReplaying(true) : room.is_public ? window.location.assign(`/jouer?mode=online&match=${room.format ?? "royale"}`) : askRematch())}
          onReplaySame={isHost ? () => setReplaying(true) : undefined}
          podium={ranked.map((p) => ({ name: p.display_name, score: scoreFor(p.user_id) }))}
          nextUp={{ href: "/jouer?mode=online&match=1v1", title: "Un duel contre un inconnu ?", sub: "Matchmaking : ça démarre dès qu'un adversaire est trouvé.", icon: "arrow" }}
        />

        <p className="stage-kicker mt-8 mb-3">Récap de la partie</p>
        <div data-lenis-prevent className="ticket divide-y divide-white/8 overflow-x-hidden overflow-y-auto overscroll-contain mb-6 max-h-96">
          {room.tracks.map((t, i) => {
            const rSolves = solves.filter((sv) => sv.round_index === i);
            return (
              <div key={t.id} className="flex items-center gap-3 py-3 px-4">
                {t.coverUrl ? <img src={t.coverUrl} alt="" className="w-11 h-11 rounded-lg object-cover shrink-0" /> : <div className="w-11 h-11 rounded-lg bg-white/5 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{t.title}</p>
                  <p className="text-xs text-ink-faint truncate">{t.artistName}</p>
                </div>
                <div className="flex flex-col items-end gap-0.5 shrink-0">
                  {rSolves.length === 0 ? (
                    <span className="text-[11px] text-ink-faint">personne</span>
                  ) : (
                    [...new Set(rSolves.map((sv) => sv.user_id))].map((uid) => (
                      <span key={uid} className={`text-[11px] font-semibold ${uid === user.id ? "text-gold" : "text-ink-muted"}`}>{players.find((p) => p.user_id === uid)?.display_name}</span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {closedMessage && <p className="text-sm text-riseNeg mb-4">{closedMessage}</p>}
        <div className="flex items-center justify-center gap-3 flex-wrap">
          {confirmingQuit ? (
            <span className="inline-flex items-center gap-2 text-sm">
              <span className="text-ink-muted">{players.length > 1 ? "Quitter ? Les autres continuent." : "Quitter le salon ?"}</span>
              <button onClick={() => (isHost ? leaveRoom() : leaveIndividually())} className="sticker sticker-sm">Confirmer</button>
              <button onClick={() => setConfirmingQuit(false)} className="sticker sticker-ghost sticker-sm">Annuler</button>
            </span>
          ) : (
            <button onClick={() => setConfirmingQuit(true)} className="sticker sticker-ghost h-12 px-6"><LogOut size={16} /> Quitter le salon</button>
          )}
        </div>
        {!isHost && <p className="text-xs text-ink-faint mt-4 text-center">Seul l&apos;hôte peut relancer une partie dans ce salon.</p>}
      </div>
    );
  }

  if (!room) return null;
  if (!track) {
    return (
      <div className="max-w-lg mx-auto text-center">
        <div className="ticket p-8">
          <p className="text-sm text-ink-muted mb-4">Reconnexion à la partie...</p>
          <button
            onClick={() => {
              supabase
                .from("rooms")
                .select("*")
                .eq("id", room.id)
                .single()
                .then(({ data }) => {
                  if (data) setRoom(data as RoomRow);
                });
            }}
            className="sticker sticker-ghost sticker-sm"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }
  const applicable: FieldKey[] = applicableFieldsFor(room.theme, track);
  const roundSolves = solves.filter((s) => s.round_index === room.current_round);
  const isSolved = (f: FieldKey) => roundSolves.some((s) => s.field === f);
  // Plusieurs joueurs peuvent désormais avoir trouvé le même champ (chacun avec son propre
  // bonus de rapidité) — on liste tout le monde, pas juste le premier trouvé en base.
  const finders = (f: FieldKey) =>
    roundSolves
      .filter((s) => s.field === f)
      .map((s) => players.find((p) => p.user_id === s.user_id)?.display_name)
      .filter((n): n is string => !!n);
  const otherFinders = (f: FieldKey) =>
    roundSolves
      .filter((s) => s.field === f && s.user_id !== user.id)
      .map((s) => players.find((p) => p.user_id === s.user_id)?.display_name)
      .filter((n): n is string => !!n);

  return (
    <div className="feed" data-lenis-prevent>
      {sharedAudio}
      {leftPrompt && (
        <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="left-title">
          <div className="ticket p-5 w-full max-w-md solved-pop">
            <p className="stage-kicker mb-1">Abandon</p>
            <p id="left-title" className="font-display text-2xl font-extrabold leading-tight">{leftPrompt} a quitté la partie.</p>
            <p className="text-sm text-ink-muted mt-2">
              {players.length <= 1
                ? "Tu es seul : tu peux finir le blind test pour prendre tous les points, ou t'arrêter maintenant — les scores restent."
                : `Il reste ${players.length} joueur${players.length > 1 ? "s" : ""}. La partie continue si tu veux — à toi de voir.`}
            </p>
            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <button type="button" onClick={() => { sfx.click(); setLeftPrompt(null); }} className="sticker h-12 text-sm"><Icon icon="game-icons:play-button" width={16} /> Continuer</button>
              {isHost ? (
                <button type="button" onClick={async () => { sfx.click(); setLeftPrompt(null); await supabase.from("rooms").update({ status: "finished" }).eq("id", room.id); }} className="sticker sticker-ghost h-12 text-sm"><Icon icon="game-icons:flag-objective" width={16} /> Arrêter — résultats</button>
              ) : (
                <button type="button" onClick={() => { sfx.click(); setLeftPrompt(null); void leaveIndividually(); }} className="sticker sticker-ghost h-12 text-sm"><LogOut size={16} /> Quitter</button>
              )}
            </div>
          </div>
        </div>
      )}
      {track.coverUrl && <div className="round-bg feed-bg" data-revealed={revealed} data-playing={started && !revealed} style={{ backgroundImage: `url(${track.coverUrl})` }} aria-hidden="true" />}
      <div className="reel-shade" aria-hidden="true" />

      {/* Notifications (arrivées, départs…) et réactions des autres */}
      <div className="fixed top-[calc(env(safe-area-inset-top)+64px)] inset-x-0 z-40 pointer-events-none flex flex-col items-center gap-2">
        {notices.map((n) => (
          <span key={n.id} className="solved-pop rounded-full bg-black/60 border border-white/10 backdrop-blur px-4 py-2 text-xs font-medium text-ink">{n.text}</span>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-[40%] z-40 pointer-events-none flex justify-center">
        <div className="relative w-full max-w-lg h-0">
          {reactions.map((r) => (
            <span key={r.id} className="reaction-float absolute left-1/2 bottom-0 -translate-x-1/2 text-4xl" title={r.from}>{r.emoji}</span>
          ))}
        </div>
      </div>

      <div key={room.current_round} className="feed-slide">
        {/* Haut : quitter · progression · code du salon */}
        <div className="feed-top">
          {confirmingQuit ? (
            <div className="flex items-center gap-1 text-xs font-semibold shrink-0">
              <span className="text-ink-muted">{players.length > 1 ? "Quitter ? Les autres continuent." : "Quitter ?"}</span>
              <button onClick={leaveRoom} className="text-riseNeg px-2 py-1 min-h-[36px]">Oui</button>
              <button onClick={() => setConfirmingQuit(false)} className="text-ink-faint px-2 py-1 min-h-[36px]">Non</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmingQuit(true)} aria-label={isHost && players.length > 1 ? "Quitter le salon (un autre joueur devient hôte)" : "Quitter le salon"} className="feed-icon"><LogOut size={15} /></button>
          )}
          <div className="flex-1 min-w-0">
            <div className="seg-progress" aria-hidden="true">
              {room.tracks.map((_, i) => (
                <span key={i} className="seg" data-state={i < room.current_round ? "done" : i === room.current_round ? "current" : undefined} />
              ))}
            </div>
            <p className="text-[11px] font-semibold text-ink-muted mt-1.5 truncate">Manche {room.current_round + 1} / {room.tracks.length} · {players.length} joueur{players.length > 1 ? "s" : ""}</p>
          </div>
          <button type="button" onClick={copyCode} aria-label="Copier le code du salon" className="h-10 px-3 rounded-full bg-black/45 border border-white/12 backdrop-blur font-mono text-xs font-bold tracking-[0.15em] text-glow inline-flex items-center gap-1.5 shrink-0">
            {room.code} {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
        </div>

        {/* Joueurs et scores */}
        <div className="feed-players">
          {[...players].sort((a, b) => scoreFor(b.user_id) - scoreFor(a.user_id)).map((p) => (
            <span key={p.user_id} className="player-chip" data-buzzed={p.user_id === user.id}>
              <span className="avatar">{(p.display_name ?? "?").slice(0, 2).toUpperCase()}</span>
              {p.display_name}
              {verifiedIds.has(p.user_id) && <VerifiedBadge size={12} />}
              <BotBadge id={p.user_id} />
              <b>{scoreFor(p.user_id)}</b>
            </span>
          ))}
        </div>

        {/* Scène */}
        <div className="feed-scene">
          {revealed ? (
            <div className="feed-reveal solved-pop">
              {track.coverUrl && <img src={track.coverUrl} alt="" className="w-36 h-36 rounded-2xl object-cover mx-auto mb-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)]" />}
              <p className="font-display text-3xl font-extrabold tracking-tight leading-tight">{track.title}</p>
              <p className="text-ink-muted text-lg mt-1 line-clamp-2">{track.artistName}</p>
              {track.feats.length > 0 && <p className="text-sm text-ink-faint mt-1 line-clamp-2">feat. {track.feats.slice(0, 3).join(", ")}</p>}
              <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
                {applicable.map((f) => (
                  <span key={f} className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${isSolved(f) ? "bg-gold text-white" : "bg-white/8 text-ink-faint line-through"}`}>
                    {isSolved(f) && <Check size={11} strokeWidth={3} />}
                    {f === "title" ? "Titre" : f === "artist" ? "Artiste" : "Feat"}
                    {isSolved(f) && ` · ${finders(f).join(", ")}`}
                  </span>
                ))}
              </div>
              {roundSolves.length === 0 && <p className="mt-4 text-sm text-ink-faint">Personne ne l&apos;a reconnu — il était dur celui-là.</p>}
              <p className="mt-4 text-xs text-ink-faint">Manche suivante dans un instant…</p>
            </div>
          ) : showIntro ? (
            armed || audioUnlockedRef.current ? (
              <div className="text-center">
                <span className="feed-launch-ring mx-auto" style={{ animation: "none" }}><Icon icon="game-icons:headphones" width={34} /></span>
                <p className="stage-kicker mt-5">Manche {room.current_round + 1}</p>
                <p className="font-display text-2xl font-extrabold tracking-tight animate-pulse">Prépare-toi…</p>
              </div>
            ) : (
              <button type="button" onClick={() => { unlockAudio(); setArmed(true); }} className="feed-launch">
                <span className="feed-launch-ring"><Icon icon="game-icons:headphones" width={34} /></span>
                <span className="stage-kicker mt-5">Manche {room.current_round + 1}</span>
                <span className="font-display text-2xl font-extrabold tracking-tight">Touche l&apos;écran, casque prêt</span>
                <span className="text-xs text-ink-faint mt-1">Le son partira tout seul ensuite.</span>
              </button>
            )
          ) : !started && needsTap ? (
            <button type="button" onClick={() => launchExtract()} className="feed-launch">
              <span className="feed-launch-ring"><Icon icon="game-icons:play-button" width={34} /></span>
              <span className="stage-kicker mt-5">Manche {room.current_round + 1}</span>
              <span className="font-display text-2xl font-extrabold tracking-tight">Touche pour lancer le son</span>
              <span className="text-xs text-ink-faint mt-1">Le chrono tourne pour tout le monde : {timeLeft} s</span>
            </button>
          ) : (
            <>
              {audioError && (
                <div className="solved-pop mb-4 flex items-center gap-2.5 bg-riseNeg/15 border border-riseNeg/40 rounded-xl px-3.5 py-2.5 text-left">
                  <VolumeX size={16} className="text-riseNeg shrink-0" />
                  <p className="text-xs flex-1">Le son n&apos;a pas pu se charger.</p>
                  <button type="button" onClick={retryAudio} className="text-xs font-semibold text-riseNeg inline-flex items-center gap-1"><RotateCcw size={12} /> Réessayer</button>
                </div>
              )}
              <div className="feed-disc" aria-hidden="true">
                <div className="feed-disc-inner vinyl-spin"><DRMark3D size="46%" /></div>
              </div>
              <div className="big-timer feed-timer" data-urgent={timeLeft <= 5} style={{ "--pct": Math.max(0, Math.min(100, (timeLeft / roundSecs) * 100)) } as CSSProperties} role="timer" aria-label={`${timeLeft} secondes restantes`}>
                <span className={`score-num text-5xl ${timeLeft <= 5 ? "text-[#ffd166] urgent-pulse" : "text-ink"}`}>{timeLeft}</span>
              </div>
            </>
          )}
        </div>

        {/* Chat façon TikTok Live : fil discret + feuille de saisie */}
        {!showIntro && <LiveChat roomId={room.id} userId={user.id} name={me?.display_name ?? displayName} avatarUrl={avatarUrl} open={chatOpen && !revealed} onOpenChange={setChatOpen} hidden={revealed} />}

        {/* Rail : chat + réactions + passer (hôte) */}
        {!revealed && !showIntro && (
          <div className="feed-rail">
            <button type="button" onClick={() => setChatOpen((o) => !o)} aria-label="Chat du salon" aria-pressed={chatOpen} className="feed-rail-btn">
              <span className="feed-rail-icon"><MessageCircle size={20} /></span>
              <span>Chat</span>
            </button>
            {["🔥", "😭", "💀", "🎯", "👀"].map((e) => (
              <button key={e} type="button" onClick={() => sendReaction(e)} aria-label={`Réagir ${e}`} className="feed-rail-btn">
                <span className="feed-rail-icon text-xl">{e}</span>
              </button>
            ))}
            {isParty && (
              <button type="button" onClick={() => { const v = !phoneAudio; setPhoneAudio(v); try { localStorage.setItem("drf-party-phone-audio", v ? "on" : "off"); } catch {} sfx.click(); }} aria-pressed={phoneAudio} className="feed-rail-btn" aria-label={phoneAudio ? "Son sur mon téléphone (activé)" : "Son sur la TV"}>
                <span className="feed-rail-icon">{phoneAudio ? <Headphones size={20} /> : <Tv size={20} />}</span>
                <span>{phoneAudio ? "Casque" : "Son TV"}</span>
              </button>
            )}
            {isHost && (
              <button type="button" onClick={endRoundEarly} className="feed-rail-btn">
                <span className="feed-rail-icon"><SkipForward size={20} /></span>
                <span>Passer</span>
              </button>
            )}
          </div>
        )}

        {/* Bas : réponses — dès le début de la manche, clic ou pas */}
        <div className="feed-bottom">
          {isSpectator && !showIntro && (
            <div className="spectator-bar">
              <span className="spectator-dot" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">Tu regardes la partie</span>
                <span className="block text-[11px] text-ink-faint truncate">
                  {[...players].sort((a, b) => scoreFor(b.user_id) - scoreFor(a.user_id)).slice(0, 3).map((p) => `${p.display_name} ${scoreFor(p.user_id)}`).join(" · ")}
                  {spectators.length > 1 ? ` · ${spectators.length} spectateurs` : ""}
                </span>
              </span>
              <span className="text-[11px] font-semibold text-gold shrink-0">Tu joues à la prochaine</span>
            </div>
          )}
          {!isSpectator && !revealed && !showIntro && (() => {
            const rsNow = solves.filter((sv) => sv.round_index === room.current_round);
            const isDone = (p: PlayerRow) => p.done_round === room.current_round || applicable.every((f) => rsNow.some((sv) => sv.field === f && sv.user_id === p.user_id));
            const doneCount = players.filter(isDone).length;
            const meDone = me ? isDone(me) : false;
            return (
              <div className="flex items-center justify-between gap-3 mb-2 px-1">
                <span className="text-[11px] text-ink-faint">{doneCount} / {players.length} ont fini{doneCount === players.length && players.length > 0 ? " — on passe" : ""}</span>
                {!meDone ? (
                  <button type="button" onClick={markDone} className="text-xs font-semibold text-ink-muted hover:text-ink inline-flex items-center gap-1 min-h-[36px] px-2"><SkipForward size={13} /> J&apos;ai fini / Passer</button>
                ) : (
                  <span className="text-xs font-semibold text-gold inline-flex items-center gap-1"><Check size={13} strokeWidth={3} /> Fini — on attend les autres</span>
                )}
              </div>
            );
          })()}
          {!revealed && !showIntro && (
            room.answer_mode === "qcm" ? (
              <QcmChoicesRoom
                options={qcmOptions}
                onPick={(label) => void submitRoomQcmChoice(label)}
                disabled={qcmChoiceLocked}
                lockedNote={qcmChoiceLocked ? "Raté pour cette manche — la réponse arrive à la fin du chrono." : null}
                wrongId={qcmWrongId}
                prompt={currentQcmField ? fieldPrompt(currentQcmField, room.theme, track) : ""}
                stageIndex={currentQcmField ? roomQcmStages.indexOf(currentQcmField) : 0}
                stageCount={roomQcmStages.length}
              />
            ) : (
              <form
                onSubmit={(e) => { e.preventDefault(); void submitGuess(); }}
                className={`space-y-2 ${flash === "taken" ? "shake-wrong" : ""}`}
              >
                {applicable.map((f) =>
                  myCorrectFields.has(f) ? (
                    <div key={f} className="solved-pop answer !min-h-[52px] !bg-gold/15 !border-gold/40 text-glow text-sm">
                      <Check size={16} strokeWidth={3} />
                      {f === "title" ? "Titre" : f === "artist" ? "Artiste" : "Featuring"} trouvé
                      <span className="ml-auto text-xs text-ink-faint">toi{otherFinders(f).length > 0 ? ` + ${otherFinders(f).join(", ")}` : ""}</span>
                    </div>
                  ) : (
                    <div key={f}>
                      <input
                        value={guess[f]}
                        onChange={(e) => setGuess((g) => ({ ...g, [f]: e.target.value }))}
                        placeholder={fieldPrompt(f, room.theme, track, "placeholder")}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        className="answer-input"
                        style={f === "feat" ? { borderColor: "rgba(240,0,28,0.45)" } : undefined}
                      />
                      {isSolved(f) && <p className="note mt-1">Déjà trouvé par {otherFinders(f).join(", ")}</p>}
                    </div>
                  )
                )}
                <button type="submit" className="sticker w-full h-14"><Check size={18} strokeWidth={3} /> Valider</button>
              </form>
            )
          )}
        </div>
      </div>
    </div>
  );
}

function ReplayPanel({
  initialTheme,
  initialRounds,
  initialAnswerMode,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  initialTheme: string;
  initialRounds: number;
  initialAnswerMode: "text" | "qcm";
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (theme: string, rounds: number, answerMode: "text" | "qcm") => void;
}) {
  const [theme, setTheme] = useState(initialTheme);
  const [rounds, setRounds] = useState(initialRounds);
  const [answerMode, setAnswerMode] = useState<"text" | "qcm">(initialAnswerMode);

  return (
    <div className="max-w-lg mx-auto space-y-4 pb-32">
      <button onClick={onCancel} className="back-link">
        <ArrowLeft size={16} /> Annuler
      </button>
      <div className="px-0.5">
        <p className="stage-kicker mb-1">Rejouer — même salon</p>

        <div className="mb-6 -mx-1 px-1">
          <ThemePicker themeId={theme} onSelect={(id) => { sfx.click(); setTheme(id); }} />
        </div>

        <p className="text-xs font-semibold text-ink-faint mb-2">Nombre de manches</p>
        <div className="segmented mb-6">
          {[10, 15, 20].map((n) => (
            <button key={n} type="button" aria-pressed={rounds === n} onClick={() => { sfx.click(); setRounds(n); }}>{n}</button>
          ))}
        </div>

        <p className="text-xs font-semibold text-ink-faint mb-2 flex items-center gap-2">
          Mode de réponse
          {!answerMode && (
            <span className="inline-flex items-center rounded-full bg-gold/15 text-gold px-2 py-0.5 text-[10px] font-bold">
              À choisir
            </span>
          )}
        </p>
        <div className="segmented">
          {([
            { id: "qcm" as const, label: "Facile (QCM)" },
            { id: "text" as const, label: "Difficile (écrire)" },
          ]).map((o) => (
            <button key={o.id} type="button" aria-pressed={answerMode === o.id} onClick={() => { sfx.click(); setAnswerMode(o.id); }}>{o.label}</button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-riseNeg text-center">{error}</p>}

      <button type="button" onClick={() => onConfirm(theme, rounds, answerMode)} disabled={busy} className="sticker w-full h-16 text-lg disabled:opacity-50">
        <Icon icon="game-icons:play-button" width={20} /> {busy ? "Lancement…" : "Relancer la partie"}
      </button>
    </div>
  );
}

function RoomMenu({
  busy,
  error,
  joinCode,
  setJoinCode,
  onCreate,
  onJoin,
  onExit,
  party = false,
  onPartyChange,
  custom = null,
  initialTheme = null,
}: {
  busy: boolean;
  error: string | null;
  joinCode: string;
  setJoinCode: (v: string) => void;
  onCreate: (theme: string, rounds: number, answerMode: "text" | "qcm", gagesEnabled: boolean, gagesIntensity: "soft" | "hard", isPublic?: boolean, format?: MatchFormat | null, roundSeconds?: number) => void;
  onJoin: () => void;
  onQuickMatch?: (format: MatchFormat) => void;
  onExit?: () => void;
  party?: boolean;
  onPartyChange?: (on: boolean) => void;
  custom?: RoomCustom | null;
  initialTheme?: string | null;
}) {
  /*
   * Deux écrans, comme en solo : 1) le thème (ou l'artiste), 2) les réglages — manches,
   * durée des extraits, mode de réponse, gages — puis « Créer le salon ». Un blind test
   * perso saute l'écran du thème. Le code d'un pote se rejoint depuis l'écran 1.
   */
  const presetTheme = !custom && initialTheme && THEME_OPTIONS.some((t) => t.id === initialTheme) ? initialTheme : null;
  const [step, setStep] = useState<"theme" | "settings">(custom || presetTheme ? "settings" : "theme");
  const [rounds, setRounds] = useState(custom ? custom.ids.length : 10);
  const [seconds, setSeconds] = useState(custom?.secs ?? ROUND_SECONDS);
  const [theme, setTheme] = useState(custom ? "custom" : presetTheme ?? "mix");
  const [surprise, setSurprise] = useState<string | null>(null);
  const [answerMode, setAnswerMode] = useState<"text" | "qcm" | null>(custom?.answer ?? null);
  const [gagesEnabled, setGagesEnabled] = useState(party);
  const [gagesIntensity, setGagesIntensity] = useState<"soft" | "hard">("soft");
  const [needAnswerMode, setNeedAnswerMode] = useState(false);
  const answerModeRef = useRef<HTMLDivElement>(null);

  function randomTheme() {
    const pool = THEME_OPTIONS.filter((t) => t.id !== "mix" && t.id !== "custom" && t.id !== theme);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function chooseTheme(id: string, label?: string) {
    sfx.click();
    setTheme(id);
    setSurprise(label ?? null);
    setStep("settings");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function pickRandomTheme() {
    const t = randomTheme();
    chooseTheme(t.id, `🎲 ${t.label.replace(/^Blind Test /i, "")}`);
  }
  function pickRandomAll() {
    const t = randomTheme();
    const r = [10, 15, 20][Math.floor(Math.random() * 3)];
    const a = Math.random() < 0.6 ? "qcm" : "text";
    setRounds(r); setAnswerMode(a); setNeedAnswerMode(false);
    chooseTheme(t.id, `🎲 ${t.label.replace(/^Blind Test /i, "")} · ${r} manches · ${a === "qcm" ? "Facile" : "Difficile"}`);
  }
  function handleCreate() {
    if (!answerMode) {
      setNeedAnswerMode(true);
      answerModeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    onCreate(theme, rounds, answerMode, gagesEnabled, gagesIntensity, false, null, seconds);
  }
  const themeLabel = custom ? custom.title : THEME_OPTIONS.find((t) => t.id === theme)?.label.replace(/^Blind Test /i, "") ?? theme;

  // ── Écran 1 : le thème ────────────────────────────────────────────────────
  if (step === "theme") {
    return (
      <div className="pb-24">
        {onExit && <button onClick={onExit} className="back-link mt-3"><ArrowLeft size={16} /> Retour</button>}
        <p className="stage-kicker mt-4 mb-2 flex items-center gap-1.5">{party ? <><Tv size={13} /> Inviter mes amis · mode soirée</> : <><Users size={13} /> Inviter mes amis en ligne</>}</p>
        <h2 className="stage-title mb-4">Choisis<br />ton thème.</h2>
        <div className="flex items-center gap-2 mb-4">
          <button type="button" onClick={pickRandomTheme} className="sticker sticker-ghost sticker-sm"><Icon icon="game-icons:perspective-dice-six-faces-random" width={16} /> Thème au hasard</button>
          <button type="button" onClick={pickRandomAll} className="sticker sticker-ghost sticker-sm"><Icon icon="game-icons:rolling-dices" width={16} /> Tout au hasard</button>
        </div>
        <div className="-mx-1 px-1">
          <ThemePicker themeId={theme} onSelect={(id) => chooseTheme(id)} />
        </div>
      </div>
    );
  }

  // ── Écran 2 : les réglages ────────────────────────────────────────────────
  return (
    <div className="max-w-lg mx-auto space-y-4 pb-40">
      <button type="button" onClick={() => (custom && onExit ? onExit() : setStep("theme"))} className="back-link mt-3"><ArrowLeft size={16} /> {custom ? "Retour" : "Thèmes"}</button>
      <div className="px-0.5">
        <p className="stage-kicker mb-2 inline-flex items-center gap-1.5">{party ? <><Tv size={13} /> Inviter mes amis · mode soirée</> : <><Users size={13} /> Inviter mes amis en ligne</>}</p>
        <h2 className="stage-title mb-5">Dernier<br />réglage.</h2>

        <div className="ticket mb-5 p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-gold/15 text-gold grid place-items-center shrink-0"><Icon icon={custom ? "game-icons:music-spell" : "game-icons:vinyl-record"} width={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-ink-faint">{custom ? `Blind test perso · ${custom.ids.length} titres` : "Thème"}</span>
            <span className="block font-display text-lg font-extrabold leading-tight truncate">{themeLabel}</span>
            {surprise && <span className="block text-[11px] font-semibold text-gold mt-0.5">{surprise}</span>}
          </span>
          {!custom && <button type="button" onClick={() => setStep("theme")} className="text-xs font-semibold text-glow shrink-0">Changer</button>}
        </div>

        {!custom && (
          <>
            <p className="text-xs font-semibold text-ink-faint mb-2">Nombre de manches</p>
            <div className="segmented mb-4">
              {ROUND_OPTIONS.map((n) => (
                <button key={n} type="button" aria-pressed={rounds === n} onClick={() => { sfx.click(); setRounds(n); }}>{n}</button>
              ))}
            </div>
          </>
        )}

        <p className="text-xs font-semibold text-ink-faint mb-2">Durée de chaque extrait</p>
        <div className="segmented mb-4">
          {SECONDS_OPTIONS.map((n) => (
            <button key={n} type="button" aria-pressed={seconds === n} onClick={() => { sfx.click(); setSeconds(n); }}>{n} s</button>
          ))}
        </div>

        <div ref={answerModeRef} className={`rounded-2xl p-3 -mx-3 transition-shadow ${needAnswerMode && !answerMode ? "ring-2 ring-riseNeg/60 shake-wrong" : ""}`}>
          <p className="text-xs font-semibold text-ink-faint mb-2.5 flex items-center gap-2">
            Mode de réponse
            {!answerMode && <span className="inline-flex items-center rounded-full bg-gold/15 text-gold px-2.5 py-0.5 text-[10px] font-bold">À choisir</span>}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {([
              { id: "qcm" as const, label: "Facile", sub: "QCM — 3 choix", emoji: "🎯" },
              { id: "text" as const, label: "Difficile", sub: "Écrire la réponse", emoji: "✍️" },
            ]).map((o) => {
              const active = answerMode === o.id;
              return (
                <button key={o.id} onClick={() => { sfx.click(); setAnswerMode(o.id); setNeedAnswerMode(false); }} className={`tap-press ticket !rounded-2xl px-3 py-3.5 text-left transition-[border-color,box-shadow,background-color] ${active ? "!border-gold shadow-[0_0_0_1px_rgba(240,0,28,0.35)]" : "hover:!border-white/25"}`}>
                  <span className="flex items-center justify-between">
                    <span className="text-lg leading-none">{o.emoji}</span>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${active ? "bg-gold text-white" : "bg-white/5 text-transparent"}`}><Check size={11} strokeWidth={3} /></span>
                  </span>
                  <span className="block text-sm font-semibold mt-2">{o.label}</span>
                  <span className="block text-[11px] text-ink-faint mt-0.5">{o.sub}</span>
                </button>
              );
            })}
          </div>
          {needAnswerMode && !answerMode && <p className="text-xs text-riseNeg mt-2.5">Choisis Facile ou Difficile pour créer la partie.</p>}
        </div>

        {onPartyChange && (
          <div className={`mt-5 rounded-2xl border p-4 transition-[border-color,background-color] ${party ? "border-gold/40 bg-gold/[0.06]" : "border-white/10 glass"}`}>
            <button type="button" role="switch" aria-checked={party} onClick={() => { sfx.click(); const on = !party; onPartyChange(on); if (on) setGagesEnabled(true); }} className="w-full flex items-center gap-3.5 text-left">
              <span className={`icon-tile w-11 h-11 shrink-0 flex items-center justify-center rounded-xl transition-colors ${party ? "bg-gradient-to-br from-[#8a1216] to-[#FF3B4E] text-white" : "bg-white/5"}`}><Tv size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="text-sm font-semibold flex items-center gap-2">Mode soirée{party && <span className="inline-flex items-center rounded-full bg-gold text-white px-2 py-0.5 text-[10px] font-bold">Activé</span>}</span>
                <span className="block text-xs text-ink-muted mt-0.5">Vous êtes dans la même pièce : la TV affiche le jeu, chacun répond sur son téléphone.</span>
              </span>
              <span className={`shrink-0 w-12 h-7 rounded-full transition-colors relative ${party ? "bg-gold" : "bg-white/10"}`}>
                <span className="absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200" style={{ transform: party ? "translateX(20px)" : "translateX(0px)" }} />
              </span>
            </button>
          </div>
        )}
        <div className={`mt-5 rounded-2xl border p-4 transition-[border-color,background-color] ${gagesEnabled ? "border-gold/40 bg-gold/[0.06]" : "border-white/10 glass"}`}>
          <button type="button" role="switch" aria-checked={gagesEnabled} onClick={() => { sfx.click(); setGagesEnabled((v) => !v); }} className="w-full flex items-center gap-3.5 text-left">
            <span className={`icon-tile w-11 h-11 shrink-0 flex items-center justify-center rounded-xl text-xl transition-colors ${gagesEnabled ? "bg-gradient-to-br from-[#8a1216] to-[#FF3B4E] text-white" : "bg-white/5"}`}>🎉</span>
            <span className="min-w-0 flex-1">
              <span className="text-sm font-semibold flex items-center gap-2">Mode gages{gagesEnabled && <span className="inline-flex items-center rounded-full bg-gold text-white px-2 py-0.5 text-[10px] font-bold">Activé</span>}</span>
              <span className="block text-xs text-ink-faint mt-0.5 leading-snug">Un gage pour le dernier du classement, révélé en fin de partie.</span>
            </span>
            <span className={`shrink-0 w-12 h-7 rounded-full transition-colors relative ${gagesEnabled ? "bg-gold" : "bg-white/10"}`}>
              <span className="absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200" style={{ transform: gagesEnabled ? "translateX(20px)" : "translateX(0px)" }} />
            </span>
          </button>
          {gagesEnabled && (
            <div className="mt-3.5 pt-3.5 border-t border-white/8 animate-[solved-pop_0.35s_cubic-bezier(0.34,1.56,0.64,1)]">
              <div className="grid grid-cols-2 gap-2">
                {([{ id: "soft" as const, label: "Soft", sub: "Défis rap tout public" }, { id: "hard" as const, label: "Corsé", sub: "Plus embarrassant" }]).map((o) => {
                  const active = gagesIntensity === o.id;
                  return (
                    <button key={o.id} onClick={() => { sfx.click(); setGagesIntensity(o.id); }} className={`tap-press rounded-xl border px-3 py-2.5 text-left transition-[border-color,background-color] ${active ? "border-gold bg-gold/10" : "border-white/10 hover:border-white/25"}`}>
                      <span className={`block text-xs font-semibold ${active ? "text-gold" : ""}`}>{o.label}</span>
                      <span className="block text-[10px] text-ink-faint mt-0.5">{o.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-riseNeg text-center">{error}</p>}

      <div className="stage-fixed bottom-0 inset-x-0 px-4 pt-4 pointer-events-none" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)" }}>
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/90 to-transparent -z-10" aria-hidden="true" />
        <div className="max-w-lg mx-auto pointer-events-auto">
          <button type="button" onClick={handleCreate} disabled={busy} className="sticker w-full h-16 text-lg cta-glow disabled:opacity-50">
            <Icon icon="game-icons:play-button" width={20} /> {party ? "Lancer la soirée" : "Créer le salon"}
          </button>
        </div>
      </div>
    </div>
  );
}

function QcmChoicesRoom({
  options,
  onPick,
  disabled,
  wrongId,
  prompt,
  stageIndex,
  stageCount,
  lockedNote,
}: {
  options: string[];
  onPick: (label: string) => void;
  disabled: boolean;
  wrongId: string | null;
  prompt: string;
  stageIndex: number;
  stageCount: number;
  lockedNote?: string | null;
}) {
  const keys = ["A", "B", "C", "D"];
  return (
    <div>
      <div className="flex items-center justify-between mb-2.5 px-1">
        <p className="text-sm font-bold">{prompt}</p>
        {stageCount > 1 && (
          <span className="flex items-center gap-1" aria-label={`Étape ${stageIndex + 1} sur ${stageCount}`}>
            {Array.from({ length: stageCount }).map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i < stageIndex ? "w-1.5 bg-gold" : i === stageIndex ? "w-5 bg-gold" : "w-1.5 bg-white/20"}`} />
            ))}
          </span>
        )}
      </div>
      {lockedNote && <p className="text-xs font-semibold text-riseNeg mb-2 px-1 solved-pop">{lockedNote}</p>}
      <div className="feed-answers" key={prompt}>
        {options.map((label, i) => (
          <button key={label} type="button" onClick={() => onPick(label)} disabled={disabled} className="answer solved-pop" data-wrong={wrongId === label} style={disabled && lockedNote ? { opacity: 0.45 } : undefined}>
            <span className="answer-key">{keys[i]}</span>
            <span className="flex-1 truncate">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
