import { NextResponse } from "next/server";

/*
 * Horloge de référence du jeu. Les téléphones n'ont pas tous la même heure (1 à 3 s d'écart
 * n'est pas rare) : comparer round_started_at à Date.now() local donnait un son et un chrono
 * décalés d'un joueur à l'autre. Chaque client mesure son écart à cette horloge (lib/serverClock).
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ now: Date.now() }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
