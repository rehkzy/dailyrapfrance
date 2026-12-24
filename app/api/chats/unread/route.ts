import { NextResponse } from "next/server";
import { adminClient } from "@/lib/adminAuth";
import { chatsReady, currentUserId } from "@/lib/chatServer";

export const dynamic = "force-dynamic";

/** GET /api/chats/unread — nombre de conversations avec du nouveau (pastille de l'icône messages). */
export async function GET() {
  const me = await currentUserId();
  if (!me) return NextResponse.json({ n: 0 });
  if (!(await chatsReady())) return NextResponse.json({ n: 0, setup: true });
  const db = adminClient();
  const { data: mine } = await db.from("chat_members").select("chat_id,last_read_at").eq("user_id", me).limit(300);
  if (!mine?.length) return NextResponse.json({ n: 0 });
  const { data: chats } = await db.from("chats").select("id,last_message_at,last_sender,last_message").in("id", mine.map((m) => m.chat_id as string));
  const readAt = new Map(mine.map((m) => [m.chat_id as string, m.last_read_at as string]));
  const n = (chats ?? []).filter((c) => c.last_message && c.last_sender !== me && new Date(c.last_message_at).getTime() > new Date(readAt.get(c.id) ?? 0).getTime()).length;
  return NextResponse.json({ n });
}
