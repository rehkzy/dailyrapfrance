import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/adminAuth";
import { ChatShell, Thread } from "@/components/Messenger";
import { Thread as LegacyThread } from "@/components/MessengerLegacy";
import { chatInfo, chatsReady, currentUserId, ensureDm } from "@/lib/chatServer";
import SignInCta from "@/components/SignInCta";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };
export const dynamic = "force-dynamic";

function Notice({ title, text, href, cta }: { title: string; text: string; href?: string; cta?: string }) {
  return (
    <section className="max-w-sm mx-auto px-6 pt-24 pb-32 text-center">
      <div className="ticket p-8">
        <p className="font-display text-xl font-bold mb-2">{title}</p>
        <p className="text-sm text-ink-muted mb-5">{text}</p>
        {href ? <a href={href} className="sticker sticker-sm">{cta}</a> : <SignInCta />}
      </div>
    </section>
  );
}

export default async function ThreadPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const db = adminClient();
  const isId = /^[0-9a-f-]{36}$/.test(username);
  const peer = await Promise.resolve(db.from("profiles").select("id,username,display_name,avatar_url,verified").eq(isId ? "id" : "username", username).maybeSingle()).then((r) => r.data).catch(() => null);
  if (!peer) notFound();
  if (!(await chatsReady())) return <LegacyThread peer={peer} />;

  const me = await currentUserId();
  if (!me) return <Notice title="Connecte-toi" text="La messagerie est réservée aux amis." />;
  const dm = await ensureDm(db, me, peer.id);
  if ("error" in dm) {
    if (dm.error === "not_friends") return <Notice title="Pas encore amis" text={`Ajoute ${peer.display_name ?? "ce joueur"} en ami pour lui écrire.`} href={peer.username ? `/profil/${peer.username}` : "/amis"} cta="Voir son profil" />;
    return <Notice title="Conversation indisponible" text="Impossible d'ouvrir cette conversation pour le moment." href="/messages" cta="Retour aux messages" />;
  }
  const chat = await chatInfo(db, dm.id);
  if (!chat) notFound();
  return <ChatShell activeId={chat.id}><Thread chat={chat} /></ChatShell>;
}
