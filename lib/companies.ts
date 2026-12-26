import DATA from "@/content/label-companies.json";

/*
 * Société derrière un label indépendant, d'après l'annuaire public des entreprises
 * (scripts/build-companies.mjs). Uniquement le nom, la forme, l'année de création et la commune :
 * ni adresse, ni dirigeants. Absente dès qu'il y a un doute sur la correspondance.
 */
export type Company = { name: string; form: string | null; year: number | null; city: string | null; siren: string };
const D = (DATA as unknown as { generatedAt: string; labels: Record<string, Company> });
export const companyOf = (label: string): Company | null => D.labels[label] ?? null;
export const COMPANIES_DATE = D.generatedAt;
