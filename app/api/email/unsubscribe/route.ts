import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/adminAuth";
import { OPTOUT_KIND, verifyUnsubToken } from "@/lib/emailPrefs";

export const dynamic = "force-dynamic";

/*
 * /api/email/unsubscribe?u=<user>&t=<signature>
 *  GET  → page de confirmation avec un bouton (un robot de messagerie qui pré-ouvre les
 *         liens ne désinscrit donc personne par accident).
 *  POST → désinscrit. C'est aussi l'appel « List-Unsubscribe-Post » que font Gmail et
 *         Apple Mail quand on clique sur « Se désabonner » dans leur interface.
 */
function page(title: string, text: string, form = ""): NextResponse {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="robots" content="noindex"/><title>${title} — DailyRapFrance</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0707;color:#f7efe6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
<main style="max-width:420px;padding:32px 24px;text-align:center;">
<h1 style="font-size:28px;line-height:1.1;margin:0 0 12px;">${title}</h1>
<p style="color:rgba(247,239,230,.7);line-height:1.6;margin:0 0 24px;">${text}</p>
${form}
<p style="margin:28px 0 0;"><a href="https://dailyrapfrance.best" style="color:#ff3b4e;font-weight:600;text-decoration:none;">Retour au blind test</a></p>
</main></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

function read(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u") ?? "";
  const t = req.nextUrl.searchParams.get("t") ?? "";
  return { u, ok: verifyUnsubToken(u, t) };
}

export async function GET(req: NextRequest) {
  const { ok } = read(req);
  if (!ok) return page("Lien invalide", "Ce lien de désinscription n'est pas valide. Réponds « stop » à n'importe lequel de nos mails et on s'en occupe.");
  return page(
    "Ne plus recevoir nos mails ?",
    "Tu ne recevras plus de mails de DailyRapFrance (défi de la semaine, relances). Ton compte et tes scores ne changent pas.",
    `<form method="post"><button type="submit" style="height:52px;padding:0 28px;border:0;border-radius:16px;background:#f0001c;color:#fff;font-weight:700;font-size:16px;cursor:pointer;">Me désinscrire</button></form>`
  );
}

export async function POST(req: NextRequest) {
  const { u, ok } = read(req);
  if (!ok) return page("Lien invalide", "Ce lien de désinscription n'est pas valide. Réponds « stop » à n'importe lequel de nos mails et on s'en occupe.");
  const { error } = await adminClient().from("email_log").upsert({ user_id: u, kind: OPTOUT_KIND }, { onConflict: "user_id,kind", ignoreDuplicates: true });
  if (error) return page("Ça n'a pas marché", "La désinscription n'a pas pu être enregistrée. Réessaie dans un instant, ou réponds « stop » à l'un de nos mails.");
  return page("C'est fait", "Tu ne recevras plus de mails de notre part. Tu peux continuer à jouer normalement.");
}
