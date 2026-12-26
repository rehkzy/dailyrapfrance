import { NextResponse } from "next/server";
import { getChart } from "@/lib/charts";

/* Le Top DailyRap du moment, en clair : sert au relevé quotidien (scripts/snapshot-chart.mjs). */
export const revalidate = 1800;
export async function GET() {
  const [rap, tout] = await Promise.all([getChart("rap", 50), getChart("tout", 50)]);
  const slim = (l: Awaited<ReturnType<typeof getChart>>) => l.map((t) => ({ rank: t.rank, key: t.key, title: t.title, artist: t.artist, on: t.on }));
  return NextResponse.json({ rap: slim(rap), tout: slim(tout) });
}
