import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  generatePortfolioSnapshot,
  isSnapshotRequired,
  runPortfolioSnapshotCli,
} from "../scripts/generate-portfolio-snapshot.mjs";
import {
  buildPortfolioSnapshot,
  loadPortfolioSnapshot,
  parsePortfolioContent,
  parsePortfolioSnapshot,
  toSiteContent,
} from "../lib/portfolio-snapshot.ts";

const project = (slug, displayOrder, featured = false) => ({ id: slug, slug, name: slug, displayOrder, featured });

function content() {
  return {
    profile: { name: "Synthetic Person", headline: "Engineer" },
    settings: { seoTitle: "Synthetic", siteCopy: { "home.title": "Hello" } },
    skills: [{ name: "TypeScript" }],
    experiences: [{ id: "e1" }, { id: "e2" }],
    projects: [project("p5", 5), project("p1", 1), project("p9", 9, true), project("p3", 3), project("p2", 2)],
  };
}

test("snapshot keeps the home subset: ordered first three projects, everything else the home page renders", () => {
  const snapshot = buildPortfolioSnapshot(content(), "2026-01-01T00:00:00.000Z");
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.generatedAt, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(
    snapshot.data.projects.map((p) => p.slug),
    ["p9", "p1", "p2"],
  );
  assert.equal(snapshot.data.experiences.length, 2);
  assert.deepEqual(Object.keys(snapshot.data).sort(), ["experiences", "profile", "projects", "settings", "skills"]);
});

test("parsers reject malformed payloads and wrong schema versions", () => {
  for (const bad of [null, [], "x", {}, { profile: {}, settings: {}, skills: [], projects: [], experiences: [] }]) {
    assert.equal(parsePortfolioContent(bad), null);
  }
  assert.equal(parsePortfolioContent({ ...content(), projects: "nope" }), null);
  assert.equal(parsePortfolioSnapshot({ schemaVersion: 2, data: content() }), null);
  assert.ok(parsePortfolioSnapshot(buildPortfolioSnapshot(content(), "now")));
});

test("site content is derived from the portfolio payload", () => {
  assert.deepEqual(toSiteContent(content()), { profile: content().profile, settings: content().settings });
});

test("loadPortfolioSnapshot never throws and returns null when the file is missing or invalid", async () => {
  assert.equal(await loadPortfolioSnapshot(async () => ({ ok: false })), null);
  assert.equal(await loadPortfolioSnapshot(async () => Promise.reject(new Error("offline"))), null);
  assert.equal(await loadPortfolioSnapshot(async () => ({ ok: true, json: async () => ({ nope: true }) })), null);
  const snapshot = buildPortfolioSnapshot(content(), "now");
  const loaded = await loadPortfolioSnapshot(async () => ({ ok: true, json: async () => snapshot }));
  assert.equal(loaded?.profile.name, "Synthetic Person");
});

test("generator writes the snapshot, and is fail-soft (removes stale file) otherwise", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-snapshot-"));
  const outFile = path.join(dir, "dist", "portfolio-snapshot.json");
  try {
    const okFetch = async () => ({ ok: true, json: async () => ({ data: content() }) });
    const written = await generatePortfolioSnapshot({
      apiBase: "https://api.example.test/",
      outFile,
      fetchImpl: okFetch,
      now: () => "t",
    });
    assert.equal(written.written, true);
    const file = JSON.parse(fs.readFileSync(outFile, "utf8"));
    assert.equal(file.generatedAt, "t");
    assert.equal(file.data.projects.length, 3);

    const calls = [];
    await generatePortfolioSnapshot({
      apiBase: "https://api.example.test/",
      outFile,
      fetchImpl: async (url) => (calls.push(url), { ok: false, status: 503 }),
    });
    assert.deepEqual(calls, ["https://api.example.test/client/portfolio"]);
    assert.equal(fs.existsSync(outFile), false, "stale snapshot must be removed on failure");

    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, "stale");
    const noBase = await generatePortfolioSnapshot({ apiBase: "  ", outFile, fetchImpl: okFetch });
    assert.equal(noBase.written, false);
    assert.equal(fs.existsSync(outFile), false);

    const bad = await generatePortfolioSnapshot({
      apiBase: "https://api.example.test",
      outFile,
      fetchImpl: async () => ({ ok: true, json: async () => ({ unexpected: true }) }),
    });
    assert.equal(bad.written, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("required snapshot mode fails closed when VITE_API_URL is absent, endpoint fails, or payload is invalid", async () => {
  assert.equal(isSnapshotRequired({}, []), false);
  assert.equal(isSnapshotRequired({}, ["--require"]), true);
  assert.equal(isSnapshotRequired({ VITE_VERIFY_PROD_URL: "true" }, []), true);
  assert.equal(isSnapshotRequired({ PORTFOLIO_REQUIRE_SNAPSHOT: "1" }, []), true);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-snapshot-req-"));
  const outFile = path.join(dir, "dist", "portfolio-snapshot.json");
  try {
    const okFetch = async () => ({ ok: true, json: async () => ({ data: content() }) });
    await assert.rejects(
      () => runPortfolioSnapshotCli({ env: {}, argv: ["--require"], outFile, fetchImpl: okFetch }),
      /Portfolio snapshot required but not written: VITE_API_URL is not set/,
    );
    await assert.rejects(
      () =>
        runPortfolioSnapshotCli({
          env: { VITE_VERIFY_PROD_URL: "true" },
          argv: [],
          outFile,
          fetchImpl: okFetch,
        }),
      /Portfolio snapshot required but not written: VITE_API_URL is not set/,
    );
    await assert.rejects(
      () =>
        generatePortfolioSnapshot({
          apiBase: "https://api.example.test",
          outFile,
          required: true,
          fetchImpl: async () => ({ ok: false, status: 503 }),
        }),
      /Portfolio snapshot required but not written: portfolio endpoint returned HTTP 503/,
    );
    await assert.rejects(
      () =>
        generatePortfolioSnapshot({
          apiBase: "https://api.example.test",
          outFile,
          required: true,
          fetchImpl: async () => ({ ok: true, json: async () => ({ bad: true }) }),
        }),
      /Portfolio snapshot required but not written: portfolio endpoint returned an unexpected payload/,
    );

    const written = await runPortfolioSnapshotCli({
      env: { VITE_API_URL: "https://api.example.test" },
      argv: ["--require"],
      outFile,
      fetchImpl: okFetch,
      now: () => "2026-11-21T00:00:00.000Z",
    });
    assert.equal(written.written, true);
    assert.equal(fs.existsSync(outFile), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
