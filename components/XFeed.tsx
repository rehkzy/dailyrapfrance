import { Heart, Repeat2, Play } from "lucide-react";
import { XIcon } from "@/components/SocialIcons";
import type { XPost } from "@/lib/xFeed";

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hier" : `${d} j`;
}
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",")} k` : String(n));

/* Les posts des médias rap, lus sur X : chaque carte ouvre le post d'origine. */
export default function XFeed({ posts, compact = false }: { posts: XPost[]; compact?: boolean }) {
  if (compact) {
    return (
      <div className="ticket divide-y divide-white/6">
        {posts.map((p) => (
          <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 px-4 py-3">
            {p.avatar ? <img src={p.avatar} alt="" className="w-10 h-10 rounded-full shrink-0" loading="lazy" /> : <span className="x-ava"><XIcon className="w-4 h-4" /></span>}
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-semibold text-gold">{p.name} · {ago(p.date)}</span>
              <span className="block text-sm leading-snug line-clamp-2">{p.text}</span>
            </span>
            {p.image && <img src={p.image} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" loading="lazy" />}
          </a>
        ))}
      </div>
    );
  }
  return (
    <div className="x-feed">
      {posts.map((p) => (
        <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="x-post ticket">
          <span className="flex items-center gap-2.5">
            {p.avatar ? <img src={p.avatar} alt="" className="w-10 h-10 rounded-full shrink-0" loading="lazy" /> : <span className="x-ava"><XIcon className="w-4 h-4" /></span>}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold leading-tight truncate">{p.name}</span>
              <span className="block text-xs text-ink-faint truncate">@{p.handle} · {ago(p.date)}</span>
            </span>
            <XIcon className="w-4 h-4 text-ink-faint shrink-0" />
          </span>
          {p.text && <span className="block text-[15px] leading-relaxed whitespace-pre-line mt-3">{p.text}</span>}
          {p.image && (
            <span className="x-post-media">
              <img src={p.image} alt="" loading="lazy" />
              {p.video && <span className="x-post-play"><Play size={20} fill="currentColor" /></span>}
            </span>
          )}
          <span className="flex items-center gap-4 text-xs text-ink-faint mt-3">
            <span className="inline-flex items-center gap-1"><Heart size={13} /> {short(p.likes)}</span>
            <span className="inline-flex items-center gap-1"><Repeat2 size={14} /> {short(p.reposts)}</span>
            <span className="ml-auto font-semibold text-ink-muted">Voir sur X</span>
          </span>
        </a>
      ))}
    </div>
  );
}
