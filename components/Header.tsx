"use client";

import { EXPLORE_LINKS, SPACE_LINKS, MEDIA_LINKS, type NavLink } from "@/lib/sitemapNav";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Menu as MenuIcon, X as CloseIcon, Play, Trophy, Users, Home, Sparkles, Gift, Newspaper, KeyRound } from "lucide-react";
import { InstagramIcon, TikTokIcon, XIcon } from "./SocialIcons";
import AuthButton from "./AuthButton";
import DailyCard from "@/components/DailyCard";
import BrandMark, { BrandTile } from "@/components/BrandMark";
import NotifBell from "@/components/NotifBell";
import MsgIcon from "@/components/MsgIcon";
import { lockScroll, unlockScroll } from "@/lib/scrollLock";

/*
 * En-tête v2 — un seul objectif : amener au jeu en un tap.
 *  - Desktop : logo, 4 liens, et un bouton rouge "Jouer" toujours visible.
 *  - Mobile : logo + bouton "Jouer" + menu. Le tiroir contient le défi de la semaine (compact),
 *    puis un bouton Jouer, le défi, « Créer mon blind test », et les pages.
 */

const NAV = [
  { href: "/", label: "Accueil", Icon: Home },
  { href: "/jouer", label: "Jouer", Icon: Play },
  { href: "/actu", label: "Actu", Icon: Newspaper },
  { href: "/creer", label: "Créer", Icon: Sparkles },
  { href: "/blindtest/classement", label: "Classement", Icon: Trophy },
  { href: "/amis", label: "Amis", Icon: Users },
  { href: "/parrainage", label: "Parrainage", Icon: Gift },
];

const DRAWER_GROUPS: { title: string; links: NavLink[] }[] = [
  { title: "Autour du jeu", links: EXPLORE_LINKS.filter((l) => l.href !== "/blindtest/defi") },
  { title: "Mon espace", links: SPACE_LINKS },
  { title: "Le média", links: MEDIA_LINKS },
];

const socials = [
  { label: "Instagram", href: "https://www.instagram.com/dailyrapfrance/", Icon: InstagramIcon },
  { label: "TikTok", href: "https://www.tiktok.com/@dailyrapfrance", Icon: TikTokIcon },
  { label: "X", href: "https://x.com/DailyRapFrance", Icon: XIcon },
];

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

// Tiroir mobile — portail directement dans <body> (le header est sticky et le verrou de
// scroll met <body> en position: fixed ; imbriqué, le tiroir se positionnait mal).
function MobileMenu({ open, onClose, pathname }: { open: boolean; onClose: () => void; pathname: string | null }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Touche Échap = fermer (clavier, iPad avec clavier, ordinateur en fenêtre étroite)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={`lg:hidden fixed inset-0 z-[200] transition-opacity duration-300 ${
        open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      aria-hidden={!open}
      // Menu fermé : hors d'atteinte au clavier aussi (Tab ne doit pas tomber sur ses liens)
      inert={!open}
    >
      <button type="button" aria-label="Fermer le menu" onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      {/*
        Hauteur en dvh/svh (pas en vh) : sur iPhone, 100vh = l'écran SANS les barres de Safari,
        donc un tiroir de 88vh dépassait par le haut quand les barres étaient affichées et la
        croix de fermeture devenait inaccessible. L'en-tête du tiroir (poignée + croix) est
        maintenant HORS de la zone qui défile : il reste toujours visible.
      */}
      <div
        className={`drawer-sheet absolute left-0 right-0 bottom-0 mx-auto w-full sm:max-w-lg flex flex-col rounded-t-3xl bg-[#120b0c] border-t border-x-0 sm:border-x border-white/10 overflow-hidden transition-transform duration-[350ms] ease-out ${
          open ? "translate-y-0" : "translate-y-full"
        }`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
      >
        <div className="shrink-0 px-5 pt-3 pb-3 border-b border-white/[0.06]">
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandTile size={30} />
              <span className="font-display text-lg font-semibold">DailyRapFrance</span>
            </div>
            <button type="button" onClick={onClose} aria-label="Fermer le menu" className="w-11 h-11 -mr-1 flex items-center justify-center rounded-full glass text-ink hover:text-ink">
              <CloseIcon size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 px-5 pt-4 pb-8 overflow-y-auto overscroll-contain" data-lenis-prevent>
          {/* Hiérarchie : 1 action (jouer), 1 rendez-vous (le défi), 1 nouveauté (créer), puis les
              pages. Les modes de jeu se choisissent dans /jouer, pas dans un menu. */}
          <a href="/jouer" className="sticker w-full h-14 mb-2"><Play size={18} fill="currentColor" /> Jouer</a>
          <a href="/rejoindre" className="sticker sticker-ghost w-full h-12 mb-3 !text-sm"><KeyRound size={16} /> J&apos;ai un code de salon</a>
          <div className="mb-3">
            <DailyCard variant="compact" />
          </div>
          <a href="/creer" className="action-row mb-5">
            <span className="w-11 h-11 rounded-xl grid place-items-center shrink-0 bg-gold/15 text-gold"><Sparkles size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Créer mon blind test <span className="ml-1 text-[10px] font-bold uppercase tracking-wider text-gold">Nouveau</span></span>
              <span className="block text-xs text-ink-faint">Mes morceaux, mon lien à envoyer</span>
            </span>
          </a>

          {/* Plan du site en grille d'icônes (façon écran d'accueil iOS) : tout est visible d'un
              coup d'œil, plus besoin de faire défiler une longue liste pour trouver une page. */}
          <nav className="space-y-5 mb-6" aria-label="Plan du site">
            {DRAWER_GROUPS.map((g) => (
              <div key={g.title}>
                <p className="stage-kicker mb-2.5">{g.title}</p>
                <div className="drawer-grid">
                  {g.links.map((item) => {
                    const active = isActive(pathname, item.href.split("#")[0]);
                    return (
                      <a key={item.href} href={item.href} className="drawer-tile" data-active={active || undefined} aria-current={active ? "page" : undefined}>
                        <span className="drawer-tile-ic"><item.Icon size={22} /></span>
                        <span className="drawer-tile-label">{item.short ?? item.label}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="flex flex-col gap-4 pt-4 border-t border-white/8">
            <AuthButton variant="mobile" />
            <div className="flex items-center gap-2">
              {socials.map(({ label, href, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="glass w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:text-gold transition-colors">
                  <Icon />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(true);
  const pathname = usePathname();

  // Effet de bord de défilement (Liquid Glass) : transparent tout en haut, barre de verre
  // uniforme dès que le contenu passe dessous.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (open) {
      lockScroll();
      return () => unlockScroll();
    }
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const onGame = isActive(pathname, "/jouer") || isActive(pathname, "/blindtest");
  // Le studio (/admin) a sa propre coquille : pas de header du site.
  if (pathname?.startsWith("/admin")) return null;

  // En mode app (écran d'accueil iOS, barre de statut translucide), le header passait sous
  // l'heure et la batterie dès qu'on scrollait : on réserve la zone sûre en haut.
  return (
    <header className="nav-panel sticky top-0 z-50 rounded-none border-x-0 border-t-0" data-scrolled={scrolled || open} style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="max-w-7xl mx-auto px-5 sm:px-6 h-16 flex items-center gap-3">
        <a href="/" className="flex items-center shrink-0 group/logo" aria-label="DailyRapFrance — accueil">
          <img
            src="/logo.svg"
            alt="DailyRapFrance"
            className="h-7 sm:h-8 w-auto transition-[filter] duration-300 group-hover/logo:drop-shadow-[0_0_14px_rgba(240,0,28,0.55)]"
          />
        </a>

        <nav className="hidden lg:flex items-center gap-0.5 ml-4 min-w-0" aria-label="Navigation principale">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <a key={item.href} href={item.href} aria-current={active ? "page" : undefined} className="nav-item" title={item.label} data-active={active}>
                <span className="nav-item-icon"><item.Icon size={15} strokeWidth={active ? 2.5 : 2} /></span>
                <span className="nav-label">{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Rejoindre avec un code : visible sur TOUTES les pages (retour joueurs : introuvable
              quand il était sous les cinq cartes de /jouer). Sur téléphone il remplace le bouton
              Jouer, déjà présent en gros dans le dock. */}
          <a href="/rejoindre" className="sticker sticker-ghost !rounded-full !min-h-0 inline-flex items-center gap-1.5 h-9 !px-3.5 whitespace-nowrap shrink-0 !text-[13px] font-bold" aria-label="Rejoindre un salon avec un code">
            <KeyRound size={15} /> <span>Code</span><span className="hidden lg:inline">&nbsp;de salon</span>
          </a>
          {!onGame && (
            <a
              href="/jouer"
              className="sticker !rounded-full !min-h-0 !hidden lg:!inline-flex items-center gap-2 h-10 pl-3 pr-5 whitespace-nowrap shrink-0 text-white !text-sm font-bold"
            >
              <BrandMark size={18} className="text-white" />
              Jouer
            </a>
          )}
          <MsgIcon />
          <NotifBell />
          <div className="hidden lg:block">
            <AuthButton />
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="lg:hidden w-10 h-10 -mr-2 grid place-items-center text-ink active:scale-90 transition-transform"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
          >
            {open ? <CloseIcon size={22} /> : <MenuIcon size={22} />}
          </button>
        </div>
      </div>

      <MobileMenu open={open} onClose={() => setOpen(false)} pathname={pathname} />
    </header>
  );
}
