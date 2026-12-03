/*
 * Horloge commune à tous les joueurs d'un salon.
 *
 * round_started_at est un instant absolu ; chaque appareil le comparait à SA propre heure.
 * Deux téléphones décalés de 2 s entendaient donc le son à 2 s d'écart, avec des chronos
 * différents — celui qui est en avance répond avant. On mesure ici l'écart entre l'appareil
 * et le serveur (3 allers-retours, on garde le plus rapide, correction de la moitié du
 * trajet) et tout le jeu raisonne en « heure serveur » : serverNow().
 */
let offsetMs = 0;
let pending: Promise<void> | null = null;
let lastSync = 0;

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function serverIso(msAgo = 0): string {
  return new Date(serverNow() - msAgo).toISOString();
}

export function syncServerClock(force = false): Promise<void> {
  if (pending && !force) return pending;
  if (!force && lastSync && Date.now() - lastSync < 5 * 60_000) return Promise.resolve();
  pending = (async () => {
    let best = Infinity;
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now();
      try {
        const r = await fetch("/api/time", { cache: "no-store" });
        const { now } = (await r.json()) as { now: number };
        const t1 = Date.now();
        const rtt = t1 - t0;
        if (typeof now === "number" && rtt < best) {
          best = rtt;
          offsetMs = now + rtt / 2 - t1;
        }
      } catch {
        /* réseau : on garde l'écart précédent (0 au pire = comportement d'avant) */
      }
    }
    if (best < Infinity) lastSync = Date.now();
    pending = null;
  })();
  return pending;
}
