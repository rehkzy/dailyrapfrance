import { Icon } from "@iconify/react";
import InstagramProfile from "@/components/InstagramProfile";

/* Mur Instagram : une carte par artiste (sa tête, son nom, son compte, puis ses dernières publications). */
/** Les stories ne peuvent pas s'afficher sur le site (Instagram et les visionneuses interdisent l'intégration) :
    on ouvre une visionneuse publique, pseudo déjà rempli, qui marche sans compte Instagram. */
export const storyUrl = (handle: string) => `https://mollygram.com/?url=${encodeURIComponent(handle)}`;

export type IgArtist = { slug: string; name: string; handle: string; photo: string | null };

export default function InstagramWall({ artists }: { artists: IgArtist[] }) {
  return (
    <ul className="igw">
      {artists.map((a) => (
        <li key={a.slug} id={`ig-${a.slug}`} className="igw-card">
          <div className="igw-head">
            <IgFace a={a} size={44} />
            <span className="min-w-0 flex-1">
              <a href={`/artistes/${a.slug}`} className="igw-name">{a.name}</a>
              <span className="igw-handle">@{a.handle}</span>
            </span>
            <a href={storyUrl(a.handle)} target="_blank" rel="noopener noreferrer nofollow" className="igw-story" aria-label={`Voir les stories de ${a.name} (ouvre Mollygram dans un nouvel onglet)`}>Stories</a>
            <a href={`https://www.instagram.com/${a.handle}/`} target="_blank" rel="noopener noreferrer nofollow" className="igw-follow" aria-label={`Ouvrir le compte Instagram de ${a.name}`}>
              <Icon icon="simple-icons:instagram" width={14} height={14} aria-hidden /> Suivre
            </a>
          </div>
          <InstagramProfile handle={a.handle} name={a.name} />
        </li>
      ))}
    </ul>
  );
}

export function IgFace({ a, size }: { a: { name: string; photo: string | null }; size: number }) {
  return (
    <span className="ig-ring" style={{ width: size, height: size }}>
      {a.photo ? <img src={a.photo} alt="" width={size} height={size} loading="lazy" /> : <i>{a.name.slice(0, 1)}</i>}
    </span>
  );
}

/* Rangée façon « stories » : les têtes des artistes du moment, un tap mène à leurs publications. */
export function InstagramStories({ artists, hrefFor }: { artists: IgArtist[]; hrefFor: (a: IgArtist) => string }) {
  return (
    <ul className="igs" aria-label="Artistes sur Instagram">
      {artists.map((a) => (
        <li key={a.slug}>
          <a href={hrefFor(a)}>
            <IgFace a={a} size={68} />
            <span>{a.name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
