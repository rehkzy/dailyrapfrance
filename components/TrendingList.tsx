import { Sparkles } from "lucide-react";
import PreviewButton from "@/components/PreviewPlayer";
import type { TrendTrack } from "@/lib/trending";
import type { ChartMove } from "@/lib/charts";

type Row = TrendTrack & { key?: string; on?: string[]; move?: ChartMove | null };

/* La progression depuis le relevé de la veille : hausse, baisse, stable ou entrée. */
function Move({ m }: { m: ChartMove }) {
  if (m.isNew) return <span className="chart-move" data-m="new" title="Nouvelle entrée dans le top">Entrée</span>;
  if (!m.delta) return <span className="chart-move" data-m="same" title="Même rang qu'hier" aria-label="Stable">=</span>;
  return m.delta > 0
    ? <span className="chart-move" data-m="up" title={`${m.delta} place${m.delta > 1 ? "s" : ""} gagnée${m.delta > 1 ? "s" : ""} depuis hier`}><i aria-hidden>▲</i>{m.delta}<span className="sr-only"> en hausse</span></span>
    : <span className="chart-move" data-m="down" title={`${-m.delta} place${m.delta < -1 ? "s" : ""} perdue${m.delta < -1 ? "s" : ""} depuis hier`}><i aria-hidden>▼</i>{-m.delta}<span className="sr-only"> en baisse</span></span>;
}

/* Classement des titres du moment : rang, pochette + lecture, titre/artiste, et « Blind test »
   qui ouvre le constructeur pré-rempli avec cet artiste. */
export default function TrendingList({ tracks, numbered = true }: { tracks: Row[]; numbered?: boolean }) {
  if (!tracks.length) return <div className="ticket p-6 text-sm text-ink-muted">Les tendances sont indisponibles pour l&apos;instant — reviens dans quelques minutes.</div>;
  return (
    <ol className="ticket divide-y divide-white/6">
      {tracks.map((t) => (
        <li key={t.key ?? t.id} className="flex items-center gap-3 px-4 sm:px-5 py-3">
          {numbered && <span className="chart-rank"><b className={t.rank <= 3 ? "text-gold" : "text-ink-faint"}>{t.rank}</b>{t.move && <Move m={t.move} />}</span>}
          <span className="relative w-12 h-12 shrink-0">
            {t.cover ? <img src={t.cover} alt="" className="w-12 h-12 rounded-lg object-cover" loading="lazy" /> : <span className="block w-12 h-12 rounded-lg bg-white/6" />}
            {t.id > 0 && <PreviewButton id={`t${t.id}`} src={t.preview} trackId={t.id} size={30} className="absolute inset-0 m-auto" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold truncate">{t.title}</span>
            <span className="block text-xs text-ink-faint truncate">{t.artist}{t.on?.length ? <span className="chart-on"> · {t.on.join(" + ")}</span> : null}{t.move && t.move.days > 1 ? <span className="chart-on"> · {t.move.days} j dans le top, meilleur rang {t.move.best}</span> : null}</span>
          </span>
          <a href={`/creer?q=${encodeURIComponent(t.artist)}`} className="sticker sticker-ghost sticker-sm shrink-0 !h-9 !px-2.5 text-xs whitespace-nowrap" aria-label={`Créer un blind test ${t.artist}`}>
            <Sparkles size={12} /> Blind test
          </a>
        </li>
      ))}
    </ol>
  );
}
