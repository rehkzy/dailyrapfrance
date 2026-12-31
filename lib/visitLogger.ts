import "server-only";
import { geolocation, ipAddress } from "@vercel/functions/headers";
import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { utmOf } from "@/lib/trafficSource";

export async function logVisit(req: NextRequest): Promise<void> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return;

    const { pathname } = req.nextUrl;
    if (
      pathname.startsWith("/_next") ||
      pathname.startsWith("/api") ||
      pathname.startsWith("/admin") ||
      /\.(png|jpg|jpeg|svg|ico|webp|css|js|map|txt|xml)$/.test(pathname)
    ) {
      return;
    }

    // Préchargement d'une page par le site lui-même (survol d'un lien) : personne ne l'a ouverte.
    if (req.headers.get("next-router-prefetch") || req.headers.get("purpose") === "prefetch") return;

    // Provenance : le site d'origine s'il est externe, sinon le marqueur du lien (?utm_source=…).
    const header = req.headers.get("referer");
    let external = false;
    try { external = !!header && !new URL(header).hostname.includes("dailyrapfrance"); } catch { external = false; }
    const referer = external ? header : utmOf(req.nextUrl.searchParams) ?? header;

    const geo = geolocation(req);
    const ip = ipAddress(req);

    const db = createClient(url, key, { auth: { persistSession: false } });
    await db.from("visit_logs").insert({
      ip: ip ?? null,
      country: geo.country ?? null,
      city: geo.city ?? null,
      region: geo.region ?? null,
      path: pathname,
      referer,
      user_agent: req.headers.get("user-agent"),
    });
  } catch {
    // Le log de visite ne doit jamais faire planter une page.
  }
}
