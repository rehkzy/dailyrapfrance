import { InstagramIcon, TikTokIcon, XIcon } from "./SocialIcons";
import { BrandTile } from "@/components/BrandMark";

const columns = [
  {
    title: "Jouer",
    links: [
      { href: "/jouer?mode=solo", label: "Solo" },
      { href: "/jouer?mode=local", label: "Entre potes" },
      { href: "/jouer?mode=online", label: "Inviter mes amis en ligne" },
      { href: "/jouer?mode=online&match=1v1", label: "Matchmaking" },
      { href: "/jouer?mode=party", label: "Soirée TV" },
      { href: "/jouer?mode=clips", label: "Devine le clip" },
      { href: "/creer", label: "Créer mon blind test" },
    ],
  },
  {
    title: "Communauté",
    links: [
      { href: "/son-du-jour", label: "Le son du jour" },
      { href: "/blindtest/defi", label: "Défi de la semaine" },
      { href: "/blindtest/classement", label: "Classement" },
      { href: "/amis", label: "Amis" },
      { href: "/parametres", label: "Mon compte" },
      { href: "/parrainage", label: "Parrainage · 2 places Kaaris" },
      { href: "/blindtests", label: "Blind tests des joueurs" },
      { href: "/artistes", label: "Top sons par artiste" },
    ],
  },
  {
    title: "DailyRapFrance",
    links: [
      { href: "/actu", label: "Actu & tendances" },
      { href: "/guides", label: "Guides & culture rap" },
      { href: "/a-propos", label: "Notre histoire" },
      { href: "/contact", label: "Contact" },
      { href: "/blindtest", label: "Le blind test" },
      { href: "/blindtest/soiree", label: "Blind test en soirée" },
      { href: "/confidentialite", label: "Confidentialité" },
      { href: "/conditions", label: "Conditions d'utilisation" },
    ],
  },
];

const socials = [
  { label: "Instagram", href: "https://www.instagram.com/dailyrapfrance/", Icon: InstagramIcon },
  { label: "TikTok", href: "https://www.tiktok.com/@dailyrapfrance", Icon: TikTokIcon },
  { label: "X", href: "https://x.com/DailyRapFrance", Icon: XIcon },
];

export default function Footer() {
  return (
    <footer className="relative mt-16 md:mt-24 border-t border-white/8">
      <div className="glow-line" />
      <div className="max-w-6xl mx-auto px-6 py-10 md:py-14 grid gap-8 md:gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <img src="/logo.svg" alt="DailyRapFrance" className="h-7 w-auto mb-4" />
          <p className="text-sm text-ink-muted max-w-xs leading-relaxed">
            Le média du rap français depuis 2020 — et son blind test.
          </p>
          <div className="flex items-center gap-2.5 mt-5 mb-4 md:mb-0">
            {socials.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="glass w-10 h-10 rounded-full flex items-center justify-center text-ink-muted hover:text-gold hover:border-gold/40 transition-colors"
              >
                <Icon />
              </a>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 md:contents">
          {columns.map((c) => (
            <div key={c.title}>
              <p className="text-xs md:text-sm font-semibold mb-2.5 md:mb-3">{c.title}</p>
              <ul className="space-y-1.5 md:space-y-2">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <a href={l.href} className="text-xs md:text-sm text-ink-muted hover:text-ink transition-colors">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 pb-10 flex items-center justify-between gap-6 text-xs text-ink-faint">
        <span className="inline-flex items-center gap-2">
          <BrandTile size={18} />
          DailyRapFrance — depuis 2020, Paris.
        </span>
        <span>Gratuit — compte en 10 secondes.</span>
      </div>
    </footer>
  );
}
