import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useLocation } from "react-router-dom";

import { SafeMarkdown } from "@/components/articles/SafeMarkdown";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/ui/page";
import { useSiteContent } from "@/hooks";
import { trackEvent } from "@/lib/analytics-privacy";
import { profileFallback } from "@/lib/profile-fallback";
import { loadResumeContent } from "@/lib/resume-content";
import { safeHref } from "@/lib/safe-href";

export default function ResumePage() {
  const { hash } = useLocation();
  const { profile, copy } = useSiteContent();
  const name = profile?.name || profileFallback.name;
  const pdf = safeHref(profile?.resumeUrl, { sameOriginPath: true }) || profileFallback.resumeUrl;
  const title = `${copy["nav.resume"]} | ${name}`;
  const description = `Read the professional resume of ${name} or download the PDF.`;
  const resume = useQuery({
    queryKey: ["resume", "public"],
    queryFn: ({ signal }) => loadResumeContent(signal),
    staleTime: 5 * 60_000,
    retry: false,
  });

  useEffect(() => {
    if (resume.data && hash.startsWith("#resume-")) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }
  }, [hash, resume.data]);

  return (
    <PageContainer className="max-w-3xl space-y-7 sm:space-y-10">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
      </Helmet>

      <PageHeader
        eyebrow={copy["nav.resume"]}
        title={name}
        description={profile?.headline || profileFallback.headline}
      />
      <Button asChild>
        <a
          href={pdf}
          download
          target={pdf.startsWith("/") ? undefined : "_blank"}
          rel="noopener noreferrer"
          onClick={() => trackEvent("download", { event_category: "CV", event_label: "cv_download" })}
        >
          <Download className="mr-2 h-4 w-4" aria-hidden="true" />
          {copy["footer.resume"]}
        </a>
      </Button>

      {resume.isPending ? (
        <p role="status" className="text-muted-foreground">
          Loading resume…
        </p>
      ) : null}
      {resume.isError ? (
        <div className="space-y-3">
          <p role="status" className="text-muted-foreground">
            The web resume is temporarily unavailable. You can still download the PDF.
          </p>
          <Button variant="outline" onClick={() => void resume.refetch()} disabled={resume.isFetching}>
            Try again
          </Button>
        </div>
      ) : null}
      {resume.data ? (
        <>
          <nav aria-label="Resume sections">
            <ul className="flex flex-wrap gap-2">
              {resume.data.map(({ id, title: sectionTitle }) => (
                <li key={id}>
                  <Link
                    to={`#resume-${id}`}
                    className="flex min-h-11 items-center rounded-full border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {sectionTitle}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {resume.data.map(({ id, title: sectionTitle, content }) => (
            <section
              key={id}
              id={`resume-${id}`}
              aria-labelledby={`resume-${id}-title`}
              className="scroll-mt-[calc(5rem+env(safe-area-inset-top,0px))] space-y-4 border-t border-border/80 pt-6"
            >
              <h2 id={`resume-${id}-title`} className="text-2xl font-semibold tracking-tight">
                {sectionTitle}
              </h2>
              <SafeMarkdown content={content} className="break-words [&>*:first-child]:mt-0" />
            </section>
          ))}
        </>
      ) : null}
    </PageContainer>
  );
}
