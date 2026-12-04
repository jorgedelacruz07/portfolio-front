import { type ComponentType, type LazyExoticComponent, Suspense, lazy, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Outlet, ScrollRestoration, createBrowserRouter, useLocation } from "react-router-dom";

import { Layout } from "@/components/Layout";
import { PageLoader } from "@/components/LoadingSpinner";
import { sanitizeAnalyticsLocation, syncAnalyticsCollection, trackEvent } from "@/lib/analytics-privacy";

type LazyRouteComponent = LazyExoticComponent<ComponentType>;

import HomePage from "./routes/HomePage";

const ProjectsPage = lazy(() => import("./routes/ProjectsPage"));
const ExperiencesPage = lazy(() => import("./routes/ExperiencesPage"));
const ResumePage = lazy(() => import("./routes/ResumePage"));
const ArticlesPage = lazy(() => import("./routes/ArticlesPage"));
const ArticleDetailPage = lazy(() => import("./routes/ArticleDetailPage"));
const AdminPage = lazy(() => import("./routes/AdminPage"));
const SocialOAuthCallbackPage = lazy(() => import("./routes/SocialOAuthCallbackPage"));
const NotFoundPage = lazy(() => import("./routes/NotFoundPage"));

function renderLazyRoute(Page: LazyRouteComponent) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Page />
    </Suspense>
  );
}

function RouteChangeTracker() {
  const location = useLocation();

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    // Admin routes are never measured; query string and hash never leave the browser.
    syncAnalyticsCollection();
    const sanitized = sanitizeAnalyticsLocation(window.location);
    if (!sanitized || !window.gtag || !window.__gaMeasurementId) {
      return;
    }

    // Persist the sanitized location so automatic GA4 events do not fall back to the full URL.
    window.gtag("set", sanitized);
    trackEvent("page_view", {
      ...sanitized,
      page_title: document.title,
      transport_type: "beacon",
    });
  }, [location.pathname]);

  return null;
}

function PublicLayout() {
  return (
    <>
      <Helmet>
        <html lang="en" />
      </Helmet>
      <RouteChangeTracker />
      <ScrollRestoration />
      <Layout>
        <Outlet />
      </Layout>
    </>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicLayout />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: "projects",
        element: renderLazyRoute(ProjectsPage),
      },
      {
        path: "experiences",
        element: renderLazyRoute(ExperiencesPage),
      },
      {
        path: "resume",
        element: renderLazyRoute(ResumePage),
      },
      {
        path: "articles",
        element: renderLazyRoute(ArticlesPage),
      },
      {
        path: "articles/:slug",
        element: renderLazyRoute(ArticleDetailPage),
      },
      {
        path: "admin",
        element: renderLazyRoute(AdminPage),
      },
      {
        path: "admin/oauth/:provider/callback",
        element: renderLazyRoute(SocialOAuthCallbackPage),
      },
      {
        path: "*",
        element: renderLazyRoute(NotFoundPage),
      },
    ],
  },
]);
