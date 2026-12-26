import { notFound } from "next/navigation";
import { ArrowRight, Clock, Play } from "lucide-react";
import { ARTICLES, findArticle, formatArticleDate, articleWords } from "@/lib/articles";
import AdSlot from "@/components/AdSlot";

const SITE = "https://dailyrapfrance.best";

export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = findArticle(slug);
  if (!a) return {};
  return {
    title: `${a.title} — DailyRapFrance`,
    description: a.description,
    alternates: { canonical: `${SITE}/guides/${a.slug}` },
    openGraph: { type: "article", title: a.title, description: a.description, url: `${SITE}/guides/${a.slug}`, publishedTime: a.date },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = findArticle(slug);
  if (!a) notFound();
  // « À lire aussi » reste dans la même famille : industrie avec industrie, jeu et culture ensemble.
  const isIndustrie = a.kicker === "Industrie";
  const others = ARTICLES.filter((x) => x.slug !== a.slug && (x.kicker === "Industrie") === isIndustrie);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: a.description,
    datePublished: a.date,
    dateModified: a.date,
    inLanguage: "fr",
    wordCount: articleWords(a),
    mainEntityOfPage: `${SITE}/guides/${a.slug}`,
    author: { "@type": "Organization", name: "DailyRapFrance", url: `${SITE}/a-propos` },
    publisher: { "@type": "Organization", name: "DailyRapFrance", url: SITE },
  };
  const half = Math.ceil(a.blocks.length / 2);

  return (
    <article className="max-w-2xl mx-auto px-5 sm:px-6 pt-8 sm:pt-14 pb-32">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="Fil d'Ariane" className="text-xs text-ink-faint mb-6">
        <a href="/" className="hover:text-ink">Accueil</a> <span aria-hidden>/</span> <a href="/guides" className="hover:text-ink">Guides</a>
      </nav>
      <p className="stage-kicker mb-2">{a.kicker}</p>
      <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1]">{a.title}</h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-faint">
        <span>Par la rédaction DailyRapFrance</span>
        <time dateTime={a.date}>{formatArticleDate(a.date)}</time>
        <span className="inline-flex items-center gap-1"><Clock size={12} /> {a.minutes} min</span>
      </p>
      <p className="text-lg text-ink leading-relaxed mt-6">{a.intro}</p>
      {a.note && <p className="guide-note mt-5">{a.note}</p>}

      <div className="mt-8 space-y-9 text-[15px] leading-[1.75] text-ink-muted">
        {a.blocks.map((b, i) => (
          <section key={i}>
            {b.h2 && <h2 className="font-display text-2xl font-bold tracking-tight text-ink mb-3">{b.h2}</h2>}
            {b.p?.map((p, j) => <p key={j} className="mb-4 last:mb-0">{p}</p>)}
            {b.ul && (
              <ul className="list-disc pl-5 space-y-2 marker:text-gold">
                {b.ul.map((li, j) => <li key={j}>{li}</li>)}
              </ul>
            )}
            {i === half - 1 && <AdSlot slot="landing" className="mt-9" />}
          </section>
        ))}
      </div>

      {a.sources && a.sources.length > 0 && (
        <section className="guide-sources mt-12" aria-labelledby="src-title">
          <h2 id="src-title">Sources</h2>
          <ul>
            {a.sources.map((src) => (
              <li key={src.url}><a href={src.url} target="_blank" rel="noopener noreferrer nofollow">{src.label}</a></li>
            ))}
          </ul>
        </section>
      )}

      <div className="card p-5 mt-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-ink-muted">{isIndustrie ? "Label actuel, labels précédents, certifications : chaque fiche artiste applique ce que tu viens de lire." : "Le plus simple pour retenir tout ça : jouer. C'est gratuit et ça se lance en quelques secondes."}</p>
        <a href={a.cta.href} className="sticker h-12 px-6 text-sm shrink-0">{isIndustrie ? <ArrowRight size={16} /> : <Play size={16} fill="currentColor" />} {a.cta.label}</a>
      </div>

      <h2 className="font-display text-xl font-bold tracking-tight mt-14 mb-3">À lire aussi</h2>
      <ul className="space-y-2">
        {others.map((o) => (
          <li key={o.slug}>
            <a href={`/guides/${o.slug}`} className="card p-3.5 flex items-center justify-between gap-3 text-sm hover:border-gold/40 transition-colors">
              <span><span className="block text-[11px] uppercase tracking-wider text-gold font-semibold">{o.kicker}</span>{o.title}</span>
              <ArrowRight size={14} className="text-ink-faint shrink-0" />
            </a>
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-faint mt-10">Une erreur, une précision à apporter ? Écris-nous via la <a href="/contact" className="underline hover:text-ink">page contact</a> : nous corrigeons les articles quand un lecteur nous signale un point.</p>
    </article>
  );
}
