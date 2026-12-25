import { ExternalLink } from "lucide-react";
import { XIcon } from "@/components/SocialIcons";
import { X_ACCOUNTS, xUrl } from "@/lib/xAccounts";

/* Les comptes X à suivre pour l'actu rap : chaque carte ouvre le compte sur X. */
export default function XAccounts({ compact = false, limit }: { compact?: boolean; limit?: number }) {
  const list = limit ? X_ACCOUNTS.slice(0, limit) : X_ACCOUNTS;
  if (compact) {
    return (
      <div className="ticket divide-y divide-white/6">
        {list.map((a) => (
          <a key={a.handle} href={xUrl(a.handle)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3">
            <span className={`x-ava ${a.own ? "own" : ""}`}><XIcon className="w-4 h-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold leading-tight">{a.name} <span className="text-ink-faint font-semibold">@{a.handle}</span></span>
              <span className="block text-xs text-ink-muted leading-snug line-clamp-1">{a.about}</span>
            </span>
            <ExternalLink size={14} className="text-ink-faint shrink-0" />
          </a>
        ))}
      </div>
    );
  }
  return (
    <div>
      <p className="text-sm text-ink-muted mb-4 max-w-2xl">L&apos;actu rap se joue sur X : c&apos;est là que les médias publient en premier, toute la journée. Ouvre un compte pour voir ses derniers posts.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {list.map((a) => (
          <a key={a.handle} href={xUrl(a.handle)} target="_blank" rel="noopener noreferrer" className={`x-card ticket ${a.own ? "own" : ""}`}>
            <span className={`x-ava lg ${a.own ? "own" : ""}`}><XIcon className="w-5 h-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-bold leading-tight">{a.name}</span>
              <span className="block text-xs text-gold font-semibold">@{a.handle}</span>
              <span className="block text-sm text-ink-muted leading-snug mt-1.5">{a.about}</span>
            </span>
            <span className="x-open">Voir sur X <ExternalLink size={13} /></span>
          </a>
        ))}
      </div>
    </div>
  );
}
