import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { adminClient } from "@/lib/adminAuth";
import { ChatShell, Thread } from "@/components/Messenger";
import { chatInfo, chatsReady, currentUserId, membership } from "@/lib/chatServer";

export const metadata: Metadata = { title: "Messages", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Une conversation par son identifiant : groupes, et lien des notifications. */
export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id) || !(await chatsReady())) notFound();
  const me = await currentUserId();
  if (!me) redirect("/messages");
  const db = adminClient();
  if (!(await membership(db, id, me))) redirect("/messages");
  const chat = await chatInfo(db, id);
  if (!chat) notFound();
  return <ChatShell activeId={chat.id}><Thread chat={chat} /></ChatShell>;
}
