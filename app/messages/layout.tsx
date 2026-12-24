import type { ReactNode } from "react";
import BackToGame from "@/components/BackToGame";
import { ChatShell } from "@/components/Messenger";
import { chatsReady } from "@/lib/chatServer";

/* La coquille (liste des conversations) vit ici : elle reste en place quand on change de
   conversation, seul le panneau central est remplacé — pas de rechargement de page. */
export default async function MessagesLayout({ children }: { children: ReactNode }) {
  if (!(await chatsReady())) return <>{children}</>; // ancienne messagerie tant que la migration n'est pas passée
  return <ChatShell sideTop={<BackToGame />}>{children}</ChatShell>;
}
