import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, handleApiError } from "@/lib/api";
import { orderPublicProjects } from "@/lib/project-order";
import {
  portfolioQueryKey,
  portfolioSnapshotQuery,
  siteContentQueryKey,
  toSiteContent,
} from "@/lib/portfolio-snapshot";
import { projectKeys } from "./queries/useProjects";
import { experienceKeys } from "./queries/useExperiences";

/**
 * Single request for the whole public site. It also seeds the per-collection caches so the
 * /projects and /experiences pages open without another network round trip.
 */
export const portfolioQuery = (queryClient: QueryClient) =>
  queryOptions({
    queryKey: portfolioQueryKey,
    queryFn: async () => {
      try {
        const result = await api.getPortfolio();

        if (result?.projects) {
          queryClient.setQueryData(projectKeys.lists(), result.projects);
        }
        if (result?.experiences) {
          queryClient.setQueryData(experienceKeys.lists(), result.experiences);
        }

        // The home payload already carries profile and settings: seed the site-content query so it
        // does not need its own request.
        if (result?.profile && result?.settings) {
          queryClient.setQueryData(siteContentQueryKey, toSiteContent(result));
        }

        return result;
      } catch (error) {
        throw handleApiError(error);
      }
    },
  });

/** Data for the home page: profile, skills, the full experience list, and the first three projects. */
export const useHomePageData = () => {
  const queryClient = useQueryClient();
  // Build-time snapshot served by the CDN: rendered while the API request (possibly a cold start) is in flight.
  const { data: snapshot } = useQuery(portfolioSnapshotQuery);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    ...portfolioQuery(queryClient),
    placeholderData: snapshot ?? undefined,
  });

  return {
    profile: data?.profile,
    settings: data?.settings,
    skills: data?.skills ?? [],
    experiences: data?.experiences ?? [],
    projects: orderPublicProjects(data?.projects ?? []).slice(0, 3),
    isLoading,
    error,
    isFetching,
    refetch,
  };
};
