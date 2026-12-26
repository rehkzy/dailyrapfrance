/** @type {import('next').NextConfig} */
const securityHeaders = [
  // Personne ne peut encadrer le site dans une iframe (clickjacking) — sauf lui-même (écran TV).
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig = {
  poweredByHeader: false,
  // Anciennes adresses courtes des blind tests d'artistes → adresse au nom complet (lib/seo.ts, ARTIST_URL).
  async redirects() {
    const moved = { aya: "aya-nakamura", freeze: "freeze-corleone", rvfleuze: "la-rvfleuze", didine: "didine-canon-16", algerino: "l-algerino" };
    return Object.entries(moved).flatMap(([from, to]) => [
      { source: `/blindtest/${from}`, destination: `/blindtest/${to}`, permanent: true },
      { source: `/blindtest/${from}/opengraph-image`, destination: `/blindtest/${to}/opengraph-image`, permanent: true },
    ]);
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
