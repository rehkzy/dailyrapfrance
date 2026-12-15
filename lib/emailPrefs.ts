import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/*
 * Désinscription des e-mails — un clic, sans connexion.
 *
 * Chaque mail porte un lien signé (HMAC du user_id) vers /api/email/unsubscribe. La
 * désinscription est une ligne email_log de kind "optout" (table existante, aucune
 * migration) ; tous les envois automatiques et les campagnes l'excluent.
 */
export const OPTOUT_KIND = "optout";
const SITE = "https://dailyrapfrance.best";

function key(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CRON_SECRET || "";
}

export function unsubToken(userId: string): string {
  return createHmac("sha256", key()).update(`unsub:${userId}`).digest("hex").slice(0, 32);
}

export function verifyUnsubToken(userId: string, token: string): boolean {
  if (!key() || !userId || !token) return false;
  const a = Buffer.from(unsubToken(userId));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function unsubUrl(userId: string): string {
  return `${SITE}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubToken(userId)}`;
}

/** Les comptes qui ne veulent plus de mails. */
export async function optedOutIds(db: SupabaseClient): Promise<Set<string>> {
  const { data } = await db.from("email_log").select("user_id").eq("kind", OPTOUT_KIND);
  return new Set((data ?? []).map((r) => r.user_id as string));
}
