import { queryOptions } from "@tanstack/react-query";

import type { TPortfolioContent, TPublicSiteContent } from "../types/portfolio";
import { orderPublicProjects } from "./project-order.ts";

/**
 * Build-time snapshot of the public portfolio content (PF-2).
 *
 * `scripts/generate-portfolio-snapshot.mjs` writes it into `dist/` so Firebase Hosting serves it from the CDN.
 * The home page renders it as `placeholderData` while the real API request (which may hit a Cloud Run cold start)
 * is in flight. The snapshot only holds what the home page renders; the API response stays the source of truth.
 */
export const PORTFOLIO_SNAPSHOT_URL = "/portfolio-snapshot.json";
export const PORTFOLIO_SNAPSHOT_SCHEMA_VERSION = 1;
export const HOME_PROJECT_COUNT = 3;

export const portfolioQueryKey = ["portfolio", "public"] as const;
export const siteContentQueryKey = ["portfolio", "site-content"] as const;
export const portfolioSnapshotQueryKey = ["portfolio", "snapshot"] as const;

export type PortfolioSnapshotFile = {
  schemaVersion: number;
  generatedAt: string;
  data: TPortfolioContent;
};

export function toSiteContent(content: Pick<TPortfolioContent, "profile" | "settings">): TPublicSiteContent {
  return { profile: content.profile, settings: content.settings };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Returns the content when it has the shape the home page needs, otherwise `null`. */
export function parsePortfolioContent(value: unknown): TPortfolioContent | null {
  if (!isRecord(value)) return null;
  const { profile, settings, skills, projects, experiences } = value;
  if (!isRecord(profile) || typeof profile.name !== "string") return null;
  if (!isRecord(settings)) return null;
  if (!Array.isArray(skills) || !Array.isArray(projects) || !Array.isArray(experiences)) return null;
  return value as unknown as TPortfolioContent;
}

/** Reduces the API payload to what the home page renders: profile, settings, skills, experiences, first projects. */
export function buildPortfolioSnapshot(content: TPortfolioContent, generatedAt: string): PortfolioSnapshotFile {
  return {
    schemaVersion: PORTFOLIO_SNAPSHOT_SCHEMA_VERSION,
    generatedAt,
    data: {
      profile: content.profile,
      settings: content.settings,
      skills: content.skills,
      experiences: content.experiences,
      projects: orderPublicProjects(content.projects).slice(0, HOME_PROJECT_COUNT),
    },
  };
}

export function parsePortfolioSnapshot(value: unknown): TPortfolioContent | null {
  if (!isRecord(value) || value.schemaVersion !== PORTFOLIO_SNAPSHOT_SCHEMA_VERSION) return null;
  return parsePortfolioContent(value.data);
}

/** Never throws: a missing or invalid snapshot simply means there is no placeholder. */
export async function loadPortfolioSnapshot(
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<TPortfolioContent | null> {
  try {
    const response = await fetchImpl(PORTFOLIO_SNAPSHOT_URL, { headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    return parsePortfolioSnapshot(await response.json());
  } catch {
    return null;
  }
}

export const portfolioSnapshotQuery = queryOptions({
  queryKey: portfolioSnapshotQueryKey,
  queryFn: () => loadPortfolioSnapshot(),
  staleTime: Infinity,
  gcTime: Infinity,
  retry: false,
});
