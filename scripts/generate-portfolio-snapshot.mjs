import { Buffer } from "node:buffer";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { setTimeout, clearTimeout } from "node:timers";

import { buildPortfolioSnapshot, parsePortfolioContent } from "../lib/portfolio-snapshot.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Fetches the public portfolio content and writes `dist/portfolio-snapshot.json`.
 * Fail-soft by design: the snapshot only speeds up the first paint, so a missing API or an invalid payload
 * removes any stale file and returns `null` instead of failing the build.
 */
export async function generatePortfolioSnapshot({
  apiBase,
  outFile,
  fetchImpl = globalThis.fetch,
  now = () => new Date().toISOString(),
  timeoutMs = 20_000,
}) {
  fs.rmSync(outFile, { force: true });
  const base = apiBase?.trim();
  if (!base) return { written: false, reason: "VITE_API_URL is not set" };

  const controller = new globalThis.AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${base.replace(/\/+$/, "")}/client/portfolio`, { signal: controller.signal });
    if (!response.ok) return { written: false, reason: `portfolio endpoint returned HTTP ${response.status}` };
    const payload = await response.json();
    const content = parsePortfolioContent(payload?.data ?? payload);
    if (!content) return { written: false, reason: "portfolio endpoint returned an unexpected payload" };
    const json = JSON.stringify(buildPortfolioSnapshot(content, now()));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, json);
    return { written: true, bytes: Buffer.byteLength(json) };
  } catch (error) {
    return { written: false, reason: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timeout);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outFile = path.join(root, "dist", "portfolio-snapshot.json");
  const result = await generatePortfolioSnapshot({ apiBase: process.env.VITE_API_URL, outFile });
  console.log(
    result.written
      ? `Wrote dist/portfolio-snapshot.json (${result.bytes} bytes).`
      : `Skipped portfolio snapshot: ${result.reason}.`,
  );
}
