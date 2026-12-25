import { ExternalLink } from "lucide-react";
import type { Brief } from "@/lib/briefs";

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hier" : `il y a ${d} j`;
}

/* Les brèves DailyRap : l'info en deux phrases, la source toujours citée et cliquable. */
export default function BriefList({ items, compact = false }: { items: (Brief & { image?: string | null; artist?: string | null })[]; compact?: boolean }) {
  if (!items.length) return null;
  return (
    <div className={compact ? "ticket divide-y divide-white/6" : "brief-list"}>
      {items.map((b) => (
        <article key={b.id} className={compact ? "px-4 py-3" : "brief ticket"} data-pic={b.image ? "1" : undefined}>
          {b.image && <img src={b.image} alt="" className="brief-pic" loading="lazy" decoding="async" />}
          <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-ink-faint">{ago(b.date)}</p>
          <h3 className={`font-display font-bold leading-snug mt-0.5 ${compact ? "text-[15px]" : "text-lg"}`}>{b.title}</h3>
          {!compact && <p className="text-sm text-ink-muted leading-relaxed mt-1.5">{b.text}</p>}
          <a href={b.url} target="_blank" rel="noopener noreferrer nofollow" className="brief-src">Source : {b.source} <ExternalLink size={12} /></a>
          </div>
        </article>
      ))}
    </div>
  );
}
