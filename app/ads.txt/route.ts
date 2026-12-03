/* ads.txt requis par AdSense : généré depuis NEXT_PUBLIC_ADSENSE_CLIENT (ca-pub-XXXX). */
import { adsensePublisherId } from "@/lib/adsense";

export function GET() {
  const body = `google.com, ${adsensePublisherId()}, DIRECT, f08c47fec0942fa0\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
