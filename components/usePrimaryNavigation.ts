import { useGetArticles, useSiteContent } from "@/hooks";

export type PrimaryNavKey = "home" | "projects" | "experiences" | "articles" | "resume";

/** Shared by the top navbar and the mobile dock so both always list the same sections. */
export function usePrimaryNavigation() {
  const { data: articles } = useGetArticles();
  const { copy, profile } = useSiteContent();
  const articlesAvailable = (articles?.length ?? 0) > 0;
  const items: Array<{ key: PrimaryNavKey; label: string; href: string }> = [
    { key: "home", label: copy["nav.home"], href: "/" },
    { key: "projects", label: copy["nav.projects"], href: "/projects" },
    { key: "experiences", label: copy["nav.experiences"], href: "/experiences" },
    ...(articlesAvailable ? [{ key: "articles" as const, label: copy["nav.articles"], href: "/articles" }] : []),
    { key: "resume", label: copy["nav.resume"], href: "/resume" },
  ];

  return { items, copy, profile };
}
