import { Calendar, MapPin, Settings, MessageCircle, Headphones, Mic2, Share2, Pencil } from "lucide-react";
import { Icon } from "@iconify/react";
import AvatarZoom from "@/components/AvatarZoom";
import AddFriendButton from "@/components/AddFriendButton";
import FriendPlayButtons from "@/components/FriendPlayButtons";
import VerifiedBadge from "@/components/VerifiedBadge";
import { bannerStyle } from "@/lib/badges";
import { socialLinks, cleanArtists } from "@/lib/socials";
import { THEME_OPTIONS } from "@/lib/themes";

/*
 * Tête de profil, façon réseau social : bannière, photo qui s'ouvre en grand, compteurs,
 * ville représentée, bio, son du moment, top artistes, liens vers ses réseaux, puis les
 * actions (ajouter, écrire, défier). Tout ce qui est facultatif disparaît quand c'est vide.
 */
export type IdentityProfile = {
  id: string; username: string | null; display_name: string | null; avatar_url: string | null; created_at: string;
  banner: string | null; bio: string | null; verified: boolean | null;
  socials?: unknown; city?: string | null; now_playing?: string | null; top_artists?: unknown;
};
type Counter = { v: number; l: string; href?: string };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
function artistTheme(name: string): string | null {
  const n = norm(name);
  const t = THEME_OPTIONS.find((o) => norm(o.label) === n || norm(o.id) === n);
  return t ? t.id : null;
}

export default function ProfileIdentity({ profile, isMe, counters, crown, showcase }: {
  profile: IdentityProfile; isMe: boolean; counters: Counter[]; crown: string[];
  showcase: { id: string; emoji: string; label: string }[];
}) {
  const name = profile.display_name ?? "Joueur";
  const links = socialLinks(profile.socials);
  const artists = cleanArtists(profile.top_artists);
  const memberSince = new Date(profile.created_at).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const city = profile.city?.trim();
  const track = profile.now_playing?.trim();
  const empty = isMe && !profile.bio && !city && !track && links.length === 0 && artists.length === 0;

  return (
    <div className="ticket pf-card overflow-hidden mb-4">
      <div className="pf-banner" style={bannerStyle(profile.banner)}>
        {crown.length > 0 && <span className="pf-crown">👑 Meilleur fan de {crown.slice(0, 2).join(" et ")}</span>}
        {isMe && <a href="/parametres" aria-label="Réglages du profil" className="pf-gear"><Settings size={18} /></a>}
      </div>
      <div className="pf-body">
        <div className="pf-top">
          <AvatarZoom src={profile.avatar_url} name={name} ring={!!profile.verified} />
          <div className="pf-counters" style={{ gridTemplateColumns: `repeat(${counters.length}, minmax(0, 1fr))` }}>
            {counters.map((c) => {
              const inner = <><b>{c.v}</b><span>{c.l}</span></>;
              return c.href ? <a key={c.l} href={c.href}>{inner}</a> : <span key={c.l}>{inner}</span>;
            })}
          </div>
        </div>

        <h1 className="pf-name"><span className="truncate">{name}</span>{profile.verified && <VerifiedBadge size={20} />}</h1>
        <p className="pf-meta">
          {profile.username && <span>@{profile.username}</span>}
          {city && <span><MapPin size={12} /> {city}</span>}
          <span><Calendar size={12} /> depuis {memberSince}</span>
        </p>

        {profile.bio && <p className="pf-bio">{profile.bio}</p>}
        {track && <p className="pf-track"><Headphones size={14} /> <span className="pf-track-k">En boucle</span> <span className="truncate">{track}</span></p>}

        {artists.length > 0 && (
          <div className="pf-artists">
            <span className="pf-artists-k"><Mic2 size={12} /> Top {artists.length}</span>
            {artists.map((a, i) => {
              const theme = artistTheme(a);
              const inner = <><i>{i + 1}</i>{a}</>;
              return theme
                ? <a key={a + i} href={`/jouer?mode=solo&theme=${encodeURIComponent(theme)}`} title={`Jouer le blind test ${a}`}>{inner}</a>
                : <span key={a + i}>{inner}</span>;
            })}
          </div>
        )}

        {showcase.length > 0 && (
          <div className="flex gap-1.5 mt-3 flex-wrap">
            {showcase.map((b) => <span key={b.id} className="inline-flex items-center gap-1 rounded-full bg-gold/15 border border-gold/40 px-2.5 py-1 text-xs font-semibold">{b.emoji} {b.label}</span>)}
          </div>
        )}

        {links.length > 0 && (
          <ul className="pf-socials" aria-label={`Réseaux de ${name}`}>
            {links.map((l) => (
              <li key={l.id}>
                <a href={l.href} target="_blank" rel="noopener noreferrer nofollow ugc" data-net={l.id} aria-label={`${l.label} : ${l.handle}`} title={`${l.label} · ${l.handle}`}>
                  <Icon icon={l.icon} width={18} height={18} aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}

        {empty && (
          <a href="/parametres#profil-social" className="pf-nudge">
            <b>Ton profil est encore vide.</b> Ajoute ta ville, ton son du moment, tes artistes et tes réseaux.
          </a>
        )}

        {isMe ? (
          <div className="pf-actions">
            <a href="/parametres" className="sticker sticker-ghost h-11 text-[13px] whitespace-nowrap !px-3"><Pencil size={14} /> Modifier le profil</a>
            <a href="#partager" className="sticker sticker-ghost h-11 text-[13px] whitespace-nowrap !px-3"><Share2 size={14} /> Partager</a>
          </div>
        ) : (
          <div className="pf-actions pf-actions-other">
            <a href={`/messages/${profile.username ?? profile.id}`} className="tap-press inline-flex items-center gap-1.5 h-9 text-sm px-4 rounded-full bg-gold hover:bg-glow text-white font-semibold"><MessageCircle size={14} /> Message</a>
            <span className="pf-friend"><AddFriendButton targetId={profile.id} /></span>
            <FriendPlayButtons friendName={name} />
          </div>
        )}
      </div>
    </div>
  );
}
