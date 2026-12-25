import { ExternalLink } from "lucide-react";
import type { NewsItem } from "@/lib/news";

function ago(iso: string | null) {
  if (!iso) return "";
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hier" : `il y a ${d} j`;
}

/* Les articles : image, source, titre, heure — chaque carte ouvre l'article chez le média. */
export default function NewsList({ items, compact = false }: { items: NewsItem[]; compact?: boolean }) {
  if (!items.length) return <div className="ticket p-6 text-sm text-ink-muted">Pas d&apos;actu à afficher pour l&apos;instant — reviens dans quelques minutes.</div>;
  if (compact) {
    return (
      <div className="ticket divide-y divide-white/6">
        {items.map((n) => (
          <a key={n.link} href={n.link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3">
            {n.image && <img src={n.image} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" loading="lazy" />}
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold text-gold">{n.source} · {ago(n.date)}</span>
              <span className="block text-sm font-semibold leading-snug line-clamp-2">{n.title}</span>
            </span>
            <ExternalLink size={14} className="text-ink-faint shrink-0" />
          </a>
        ))}
      </div>
    );
  }
  // Mise en page magazine : une une en grand, deux sujets en vignettes, puis la suite en liste illustrée.
  // À la une et en vignettes : les trois titres les plus récents qui ont une photo ; le reste garde l'ordre.
  const top = items.filter((n) => n.image).slice(0, 3);
  const ordered = [...top, ...items.filter((n) => !top.includes(n))];
  const [lead, ...rest] = ordered;
  const duo = rest.slice(0, 2);
  const more = rest.slice(2);
  const cap = (s: string) => s.replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
  const meta = (n: NewsItem) => <span className="mag-meta">{n.source} · {ago(n.date)}</span>;
  const pic = (n: NewsItem, eager = false) =>
    n.image
      ? <img src={n.image} alt={n.artist ? `Photo de ${cap(n.artist)}` : ""} loading={eager ? "eager" : "lazy"} decoding="async" />
      : <span className="mag-nopic" aria-hidden>{n.source.slice(0, 1).toUpperCase()}</span>;
  return (
    <div className="mag">
      <a href={lead.link} target="_blank" rel="noopener noreferrer" className="mag-lead" data-pic={lead.image ? "1" : undefined}>
        <span className="mag-fig">{pic(lead, true)}</span>
        <span className="mag-lead-txt">
          {meta(lead)}
          <span className="mag-lead-title">{lead.title}</span>
          <span className="mag-read">Lire l&apos;article <ExternalLink size={13} /></span>
        </span>
      </a>
      {duo.length > 0 && (
        <div className="mag-duo">
          {duo.map((n) => (
            <a key={n.link} href={n.link} target="_blank" rel="noopener noreferrer" className="mag-card">
              <span className="mag-fig">{pic(n)}</span>
              <span className="mag-card-txt">{meta(n)}<span className="mag-card-title">{n.title}</span></span>
            </a>
          ))}
        </div>
      )}
      {more.length > 0 && (
        <div className="mag-list">
          {more.map((n) => (
            <a key={n.link} href={n.link} target="_blank" rel="noopener noreferrer" className="mag-row">
              <span className="mag-fig">{pic(n)}</span>
              <span className="min-w-0 flex-1">{meta(n)}<span className="mag-row-title">{n.title}</span></span>
            </a>
          ))}
        </div>
      )}
      {items.some((n) => n.image) && <p className="mag-credit">Photos d&apos;artistes : Deezer. Chaque titre ouvre l&apos;article chez le média cité.</p>}
    </div>
  );
}
