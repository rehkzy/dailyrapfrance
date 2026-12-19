import { ArrowRight, Clock } from "lucide-react";
import { ARTICLES, formatArticleDate } from "@/lib/articles";
import { GUIDE_LANDINGS } from "@/lib/seo";

export const metadata = {
  title: "Guides : règles du blind test, culture et histoire du rap français — DailyRapFrance",
  description: "Les guides de la rédaction DailyRapFrance : règles et barème du blind test, lexique du rap français, courants musicaux, repères par décennie, conseils pour organiser une soirée et progresser.",
  alternates: { canonical: "https://dailyrapfrance.best/guides" },
};

export default function GuidesPage() {
  return (
    <section className="max-w-3xl mx-auto px-5 sm:px-6 pt-10 sm:pt-16 pb-32">
      <p className="stage-kicker mb-2">Guides</p>
      <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight leading-[0.95] mb-4">Comprendre le rap français, et mieux y jouer.</h1>
      <p className="text-ink-muted leading-relaxed max-w-2xl">
        DailyRapFrance est un média consacré au rap français depuis 2020. Ces guides sont écrits par la rédaction : les règles du blind test expliquées en détail, le vocabulaire et les courants du rap, des repères historiques, et des conseils concrets pour organiser une partie ou progresser.
      </p>

      <ul className="mt-10 space-y-3">
        {ARTICLES.map((a) => (
          <li key={a.slug}>
            <a href={`/guides/${a.slug}`} className="card block p-5 hover:border-gold/40 transition-colors">
              <span className="text-[11px] uppercase tracking-wider text-gold font-semibold">{a.kicker}</span>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-tight mt-1">{a.title}</h2>
              <p className="text-sm text-ink-muted leading-relaxed mt-2">{a.description}</p>
              <span className="mt-3 flex items-center gap-3 text-xs text-ink-faint">
                <span className="inline-flex items-center gap-1"><Clock size={12} /> {a.minutes} min de lecture</span>
                <span>{formatArticleDate(a.date)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>

      <h2 className="font-display text-2xl font-bold tracking-tight mt-14 mb-1">Guides pratiques et comparatifs</h2>
      <p className="text-sm text-ink-muted mb-4">Des réponses courtes à des questions précises : jouer à distance, animer un anniversaire, choisir un blind test.</p>
      <ul className="grid sm:grid-cols-2 gap-2">
        {GUIDE_LANDINGS.map((g) => (
          <li key={g.slug}>
            <a href={`/blindtest/${g.slug}`} className="card p-3.5 flex items-center justify-between gap-3 text-sm hover:border-gold/40 transition-colors">
              <span>{g.title}</span><ArrowRight size={14} className="text-ink-faint shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
