import { useQuery, useQueryClient } from "@tanstack/react-query";

import { api, handleApiError } from "@/lib/api";
import {
  portfolioQueryKey,
  portfolioSnapshotQuery,
  siteContentQueryKey,
  toSiteContent,
} from "@/lib/portfolio-snapshot";
import { withSiteCopyDefaults } from "@/lib/site-copy";
import { portfolioQuery } from "./useHomePageData";

export function useSiteContent() {
  const queryClient = useQueryClient();
  const { data: snapshot } = useQuery(portfolioSnapshotQuery);
  const { data } = useQuery({
    queryKey: siteContentQueryKey,
    queryFn: async () => {
      try {
        // On the home route the full portfolio request is already in flight: reuse it instead of
        // sending a second request for the same profile and settings.
        if (queryClient.getQueryState(portfolioQueryKey)?.fetchStatus === "fetching") {
          return toSiteContent(await queryClient.fetchQuery(portfolioQuery(queryClient)));
        }
        return await api.getSiteContent();
      } catch (error) {
        throw handleApiError(error);
      }
    },
    placeholderData: snapshot ? toSiteContent(snapshot) : undefined,
  });
  return {
    copy: withSiteCopyDefaults(data?.settings?.siteCopy),
    settings: data?.settings,
    profile: data?.profile,
  };
}
