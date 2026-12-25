"use client";

import { usePathname } from "next/navigation";
import { Home, Newspaper, Sparkles, User, MessageCircle } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import { useUser } from "@/lib/useUser";
import { useUnreadMessages } from "@/lib/useUnreadMessages";
import { useUnreadNotifications } from "@/lib/useNotifications";

/*
 * LE menu du site sur téléphone — le même partout, toujours au même endroit : une barre
 * flottante en bas, avec au centre le bouton Jouer, un disque rouge qui porte la flèche de
 * la marque et déborde de la barre (c'est l'élément signature). Quatre destinations autour :
 * Accueil, Actu (le média), Messages (Créer tant qu'on n'est pas connecté), Profil. Le classement vit dans Accueil, Jouer et Profil.
 * Sur ordinateur, c'est le header qui joue ce rôle.
 * Il s'efface de lui-même pendant une partie (feed) et dans le Swipe plein écran (CSS).
 */
const LEFT = [
  { href: "/", label: "Accueil", Icon: Home, match: (p: string) => p === "/" },
  { href: "/actu", label: "Actu", Icon: Newspaper, match: (p: string) => p.startsWith("/actu") },
];
const MESSAGES = { href: "/messages", label: "Messages", Icon: MessageCircle, match: (p: string) => p.startsWith("/messages") };
const RIGHT = [
  { href: "/creer", label: "Créer", Icon: Sparkles, match: (p: string) => p.startsWith("/creer") || p.startsWith("/blindtests") },
  { href: "/profil", label: "Profil", Icon: User, match: (p: string) => p.startsWith("/profil") || p.startsWith("/parametres") || p.startsWith("/amis") || p.startsWith("/parrainage") },
];

export default function BottomDock() {
  const pathname = usePathname() ?? "/";
  const { user } = useUser();
  const unreadMsg = useUnreadMessages(user?.id);
  const unreadNotif = useUnreadNotifications(user?.id);
  // Connecté : la messagerie prend la place de « Créer » (qui reste dans Accueil, Jouer et le menu du haut).
  const right = user ? [MESSAGES, RIGHT[1]] : RIGHT;
  if (pathname.startsWith("/admin") || pathname.startsWith("/ecran")) return null;
  const onPlay = pathname.startsWith("/jouer") || pathname === "/blindtest" || pathname.startsWith("/b/");
  const Item = ({ href, label, Icon, match }: (typeof LEFT)[number]) => {
    const active = match(pathname);
    const unread = href === "/messages" ? unreadMsg : href === "/profil" ? unreadNotif : 0;
    const dot = unread > 0;
    return (
      <a href={href} aria-current={active ? "page" : undefined} className="brand-dock-item" data-active={active}>
        <span className="relative inline-flex"><Icon size={20} strokeWidth={active ? 2.6 : 2} />{dot && <span className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-gold text-white text-[9px] font-bold grid place-items-center ring-2 ring-[#0A0707]">{unread > 9 ? "9+" : unread}</span>}</span>
        <span className="brand-dock-label">{label}</span>
      </a>
    );
  };
  // Indicateur « goutte » : position de l'onglet actif (0,1 à gauche du disque ; 2,3 à droite)
  const all = [...LEFT, ...right];
  const activeIdx = all.findIndex((i) => i.match(pathname));
  const indStyle = { "--i": activeIdx < 0 ? 0 : activeIdx, "--skip": activeIdx >= 2 ? 1 : 0 } as React.CSSProperties;
  return (
    <nav className="brand-dock-wrap lg:hidden" aria-label="Menu principal">
      <div className="brand-dock">
        <span className="brand-dock-ind" style={indStyle} data-hidden={activeIdx < 0} aria-hidden="true" />
        {LEFT.map((i) => <Item key={i.href} {...i} />)}
        <a href="/jouer" aria-label="Jouer" aria-current={onPlay ? "page" : undefined} className="brand-dock-play" data-active={onPlay}>
          <BrandMark size={24} className="text-white" />
          <span>Jouer</span>
        </a>
        {right.map((i) => <Item key={i.href} {...i} />)}
      </div>
    </nav>
  );
}
