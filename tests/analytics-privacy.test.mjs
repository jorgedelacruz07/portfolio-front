import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  isAnalyticsExcludedPath,
  redactAnalyticsText,
  sanitizeAnalyticsLocation,
  sanitizeAnalyticsPath,
  syncAnalyticsCollection,
  trackEvent,
} from "../lib/analytics-privacy.ts";

function fakeWindow(pathname) {
  const calls = [];
  return {
    calls,
    gtag: (...args) => calls.push(args),
    __gaMeasurementId: "G-TEST123",
    location: { origin: "https://example.test", pathname },
  };
}

test("admin paths are excluded, public paths are not", () => {
  for (const path of ["/admin", "/admin/", "/Admin", "/admin/oauth/x/callback", "/ADMIN/anything"]) {
    assert.equal(isAnalyticsExcludedPath(path), true, path);
    assert.equal(sanitizeAnalyticsPath(path), null, path);
  }
  for (const path of ["/", "/projects", "/articles/admin-guide", "/administrator", "/articles/a/admin"]) {
    assert.equal(isAnalyticsExcludedPath(path), false, path);
  }
});

test("sanitized location keeps only origin and pathname", () => {
  assert.deepEqual(
    sanitizeAnalyticsLocation({
      origin: "https://example.test",
      pathname: "/articles/hello",
    }),
    {
      page_path: "/articles/hello",
      page_location: "https://example.test/articles/hello",
    },
  );
  // A pathname that somehow carries a query or hash is still cut.
  assert.equal(sanitizeAnalyticsPath("/projects?code=abc#frag"), "/projects");
  assert.equal(
    sanitizeAnalyticsLocation({
      origin: "https://example.test",
      pathname: "/admin",
    }),
    null,
  );
});

test("trackEvent never reports the query string, hash or admin pages", () => {
  const publicWindow = fakeWindow("/projects");
  publicWindow.location.search = "?code=SECRET&email=person@example.test";
  publicWindow.location.hash = "#access_token=SECRET";
  publicWindow.location.href = "https://example.test/projects?code=SECRET#access_token=SECRET";
  assert.equal(trackEvent("page_view", { page_title: "Projects" }, publicWindow), true);
  const [command, name, params] = publicWindow.calls[0];
  assert.equal(command, "event");
  assert.equal(name, "page_view");
  assert.equal(params.page_location, "https://example.test/projects");
  assert.equal(params.page_path, "/projects");
  assert.equal(JSON.stringify(params).includes("SECRET"), false);
  assert.equal(JSON.stringify(params).includes("person@example.test"), false);

  const adminWindow = fakeWindow("/admin/oauth/x/callback");
  assert.equal(trackEvent("page_view", {}, adminWindow), false);
  assert.equal(adminWindow.calls.length, 0);
});

test("trackEvent is a no-op when analytics is not loaded", () => {
  assert.equal(trackEvent("download", {}, undefined), false);
  assert.equal(trackEvent("download", {}, { location: { origin: "https://example.test", pathname: "/" } }), false);
});

test("collection switch follows the current route", () => {
  const target = fakeWindow("/admin");
  syncAnalyticsCollection(target);
  assert.equal(target["ga-disable-G-TEST123"], true);
  target.location.pathname = "/projects";
  syncAnalyticsCollection(target);
  assert.equal(target["ga-disable-G-TEST123"], false);
});

test("free text is redacted before it reaches analytics", () => {
  const redacted = redactAnalyticsText(
    "Failed for person@example.test at /admin/oauth/x/callback?code=ABC123&state=XYZ with Bearer abc.def-ghi and eyJhbGciOi.eyJzdWIiOi.sig",
  );
  for (const leak of ["person@example.test", "ABC123", "XYZ", "abc.def-ghi", "eyJhbGciOi"]) {
    assert.equal(redacted.includes(leak), false, leak);
  }
  assert.equal(redactAnalyticsText(undefined), "");
  assert.equal(redactAnalyticsText("x".repeat(500)).length, 150);
});

test("index.html bootstrap excludes admin and sends only origin + pathname", () => {
  const html = readFileSync(join(import.meta.dirname, "..", "index.html"), "utf8");
  assert.match(html, /startsWith\("\/admin\/"\)/);
  assert.match(html, /"ga-disable-" \+ GA_ID/);
  assert.match(html, /page_location: window\.location\.origin \+ window\.location\.pathname/);
  assert.doesNotMatch(html, /page_location: window\.location\.href/);
});

test("CV download analytics uses a generic static action label without personal names", () => {
  const source = readFileSync(join(import.meta.dirname, "..", "components/pages/home/HomeProfile.tsx"), "utf8");
  assert.match(source, /trackEvent\("download",[\s\S]*?event_category:\s*"CV",[\s\S]*?event_label:\s*"cv_download",/);

  const publicWindow = fakeWindow("/");
  assert.equal(trackEvent("download", { event_category: "CV", event_label: "cv_download" }, publicWindow), true);
  const [command, name, params] = publicWindow.calls[0];
  assert.equal(command, "event");
  assert.equal(name, "download");
  assert.equal(params.event_category, "CV");
  assert.equal(params.event_label, "cv_download");
});
