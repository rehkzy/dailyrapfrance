import { LogIn, User as UserIcon, ChevronLeft } from "lucide-react";
import BackToGame from "@/components/BackToGame";
import { createClient } from "@/lib/supabase/server";
import AccountSettingsForm from "@/components/AccountSettingsForm";
import VerificationRequest from "@/components/VerificationRequest";
import PushToggle from "@/components/PushToggle";
import DeleteAccount from "@/components/DeleteAccount";
import AccountSecurity from "@/components/AccountSecurity";
import HelpLinks from "@/components/HelpLinks";
import SoundSettings from "@/components/SoundSettings";
import ProfileViewsToggle from "@/components/ProfileViewsToggle";
import GlassSetting from "@/components/GlassSetting";
import SignInCta from "@/components/SignInCta";
import ShareProfileCard from "@/components/ShareProfileCard";
import ProfileSocialForm from "@/components/ProfileSocialForm";
import { cleanArtists } from "@/lib/socials";
import { loadProfileBundle } from "@/lib/profileData";

export const metadata = { title: "Mon compte — DailyRapFrance" };

/*
 * Mon compte = personnaliser son profil (bannière, photo, pseudo, bio, badges mis en avant)
 * et suivre ses succès. Les statistiques et la vitrine, c'est la page profil.
 */
export default async function ParametresPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return (
      <section className="max-w-2xl mx-auto px-6 pt-16 pb-24">
        <BackToGame fallback="/profil" />
        <div className="max-w-sm mx-auto ticket p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-gold/15 text-gold flex items-center justify-center mx-auto mb-4"><LogIn size={20} /></div>
          <p className="font-display text-xl font-bold mb-2">Connecte-toi</p>
          <p className="text-sm text-ink-muted mb-6">Ton profil, tes scores, tes blind tests.</p>
          <SignInCta />
        </div>
      </section>
    );
  }

  const [profRes, bundle] = await Promise.all([
    supabase.from("profiles").select("id,username,display_name,avatar_url,banner,bio,showcase,verified,verification_requested_at,profile_views_on").eq("id", user.id).maybeSingle(),
    loadProfileBundle(supabase, user.id),
  ]);
  // Migration « vues de profil » pas encore passée : on relit sans la colonne.
  const profile = profRes.error
    ? ((await supabase.from("profiles").select("id,username,display_name,avatar_url,banner,bio,showcase,verified,verification_requested_at").eq("id", user.id).maybeSingle()).data as (typeof profRes.data & { profile_views_on?: boolean }) | null)
    : profRes.data;
  // Carte de visite (réseaux, ville…) : absente tant que la migration « profil social » n'est pas passée.
  const socialRes = await supabase.from("profiles").select("socials,city,now_playing,top_artists").eq("id", user.id).maybeSingle();
  const social = socialRes.error ? null : socialRes.data;
  const displayName = profile?.display_name ?? user.user_metadata?.full_name ?? user.user_metadata?.name ?? "Joueur";
  const allBadges = [...bundle.badges.game, ...bundle.badges.fans];

  return (
    <section className="max-w-2xl mx-auto px-5 sm:px-6 pt-10 sm:pt-16 pb-32">
      <div className="flex items-center justify-between mb-5">
        <a href={profile?.username ? `/profil/${profile.username}` : "/profil"} className="back-link">
          <ChevronLeft size={16} /> Mon profil
        </a>
        {profile?.username && (
          <a href={`/profil/${profile.username}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink min-h-[40px]">
            <UserIcon size={14} /> Voir comme les autres
          </a>
        )}
      </div>
      <p className="stage-kicker mb-2">Réglages</p>
      <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight mb-2">Ton compte, de A à Z.</h1>
      <p className="text-ink-muted mb-8">Profil, connexion, notifications, aide. Chaque bloc s&apos;enregistre seul.</p>

      <h2 className="stage-kicker mb-2.5">Profil</h2>
      <AccountSettingsForm
        userId={user.id}
        username={profile?.username ?? null}
        initialDisplayName={displayName}
        initialAvatarUrl={profile?.avatar_url ?? null}
        initialBanner={profile?.banner ?? null}
        initialBio={profile?.bio ?? null}
        initialShowcase={profile?.showcase ?? []}
        badges={allBadges}
      />
      {social && (
        <div className="mt-4">
          <ProfileSocialForm
            userId={user.id}
            initial={{
              socials: (social.socials && typeof social.socials === "object" ? social.socials : {}) as Record<string, string>,
              city: social.city ?? null,
              now_playing: social.now_playing ?? null,
              top_artists: cleanArtists(social.top_artists),
            }}
          />
        </div>
      )}
      {profile?.username && <div className="mt-4"><ShareProfileCard username={profile.username} /></div>}
      <div className="mt-4">
        <VerificationRequest userId={user.id} verified={!!profile?.verified} requestedAt={profile?.verification_requested_at ?? null} />
      </div>

      <h2 className="stage-kicker mt-10 mb-2.5">Compte et connexion</h2>
      <AccountSecurity email={user.email ?? null} providers={(user.app_metadata?.providers as string[] | undefined) ?? [user.app_metadata?.provider ?? "email"]} />

      <h2 className="stage-kicker mt-10 mb-2.5">Confidentialité</h2>
      <ProfileViewsToggle userId={user.id} initialOn={profile?.profile_views_on !== false} />

      <h2 className="stage-kicker mt-10 mb-2.5">Apparence</h2>
      <GlassSetting />

      <h2 className="stage-kicker mt-10 mb-2.5">Son et notifications</h2>
      <SoundSettings />
      <div className="mt-4"><PushToggle /></div>

      <h2 className="stage-kicker mt-10 mb-2.5">Aide et contact</h2>
      <HelpLinks username={profile?.username ?? null} />

      <h2 className="stage-kicker mt-10 mb-2.5">Zone sensible</h2>
      <DeleteAccount />
    </section>
  );
}
