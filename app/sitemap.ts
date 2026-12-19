import type { MetadataRoute } from "next";
import { MODE_LANDINGS, THEME_LANDINGS, GUIDE_LANDINGS, SITE } from "@/lib/seo";
import { ARTISTS } from "@/lib/artists";
import { ARTICLES } from "@/lib/articles";
import { createClient } from "@/lib/supabase/server";

/*
 * Sitemap — toutes les URL canoniques : accueil, hub blind test, les 4 façons de jouer, une
 * page par thème (80+), le média (/actu et ses rubriques), le constructeur, la communauté,
 * et chaque blind test public créé par un joueur (/b/<slug>), plus les profils publics.
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const base: MetadataRoute.Sitemap = [
    { url: SITE, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/blindtest`, lastModified: now, changeFrequency: "daily", priority: 1 },
    ...MODE_LANDINGS.map((l) => ({ url: `${SITE}/blindtest/${l.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.9 })),
    ...THEME_LANDINGS.map((l) => ({ url: `${SITE}/blindtest/${l.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...GUIDE_LANDINGS.map((l) => ({ url: `${SITE}/blindtest/${l.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE}/artistes`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    ...ARTISTS.map((a) => ({ url: `${SITE}/artistes/${a.slug}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 })),
    { url: `${SITE}/blindtest/creer`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE}/guides`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    ...ARTICLES.map((a) => ({ url: `${SITE}/guides/${a.slug}`, lastModified: new Date(a.date), changeFrequency: "monthly" as const, priority: 0.8 })),
    { url: `${SITE}/contact`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/actu`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE}/actu?onglet=sorties`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE}/actu?onglet=actu`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${SITE}/actu?onglet=dailyrap`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE}/blindtests`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE}/blindtest/classement`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE}/blindtest/defi`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE}/son-du-jour`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE}/a-propos`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE}/confidentialite`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/conditions`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
  try {
    const supabase = await createClient();
    // Les profils de joueurs ne sont plus listés : ce sont des pages personnelles, pas du contenu éditorial.
    const { data: customs } = await supabase.from("custom_blindtests").select("slug, updated_at, created_at").eq("is_public", true).order("plays", { ascending: false }).limit(2000);
    for (const c of customs ?? []) base.push({ url: `${SITE}/b/${c.slug}`, lastModified: new Date(c.updated_at ?? c.created_at), changeFrequency: "weekly", priority: 0.6 });
  } catch {}
  return base;
}
