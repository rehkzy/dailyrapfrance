import type { Metadata } from "next";
import BackToGame from "@/components/BackToGame";
import { ChatShell } from "@/components/Messenger";
import { Inbox as LegacyInbox } from "@/components/MessengerLegacy";
import { chatsReady } from "@/lib/chatServer";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  // Tant que les tables de la nouvelle messagerie n'existent pas, l'ancienne reste en place.
  if (await chatsReady()) return <ChatShell sideTop={<BackToGame />} />;
  return (
    <section className="max-w-2xl mx-auto px-6 pt-16 pb-32">
      <BackToGame />
      <p className="stage-kicker mb-2">Entre amis</p>
      <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight mb-6">Messages</h1>
      <LegacyInbox />
    </section>
  );
}
