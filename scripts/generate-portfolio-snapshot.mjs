import { Buffer } from "node:buffer";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { setTimeout, clearTimeout } from "node:timers";

import { buildPortfolioSnapshot, parsePortfolioContent } from "../lib/portfolio-snapshot.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function isSnapshotRequired(env = process.env, argv = process.argv.slice(2)) {
  return argv.includes("--require") || env.VITE_VERIFY_PROD_URL === "true" || env.PORTFOLIO_REQUIRE_SNAPSHOT === "1";
}

/**
 * Fetches the public portfolio content and writes `dist/portfolio-snapshot.json`.
 * When `required` is true (`--require`, `VITE_VERIFY_PROD_URL=true`, or `PORTFOLIO_REQUIRE_SNAPSHOT=1`),
 * any missing `VITE_API_URL`, HTTP failure, or invalid payload throws instead of silently skipping.
 */
export async function generatePortfolioSnapshot({
  apiBase,
  outFile,
  fetchImpl = globalThis.fetch,
  now = () => new Date().toISOString(),
  timeoutMs = 20_000,
  required = false,
}) {
  fs.rmSync(outFile, { force: true });
  const fail = (reason) => {
    if (required) {
      throw new Error(`Portfolio snapshot required but not written: ${reason}`);
    }
    return { written: false, reason };
  };

  const base = apiBase?.trim();
  if (!base) return fail("VITE_API_URL is not set");

  const controller = new globalThis.AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${base.replace(/\/+$/, "")}/client/portfolio`, { signal: controller.signal });
    if (!response.ok) return fail(`portfolio endpoint returned HTTP ${response.status}`);
    const payload = await response.json();
    const content = parsePortfolioContent(payload?.data ?? payload);
    if (!content) return fail("portfolio endpoint returned an unexpected payload");
    const json = JSON.stringify(buildPortfolioSnapshot(content, now()));
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, json);
    return { written: true, bytes: Buffer.byteLength(json) };
  } catch (error) {
    if (required && error instanceof Error && error.message.startsWith("Portfolio snapshot required")) {
      throw error;
    }
    return fail(error instanceof Error ? error.message : String(error));
  } finally {
    clearTimeout(timeout);
  }
}

export async function runPortfolioSnapshotCli({
  env = process.env,
  argv = process.argv.slice(2),
  outFile = path.join(root, "dist", "portfolio-snapshot.json"),
  fetchImpl = globalThis.fetch,
  now,
} = {}) {
  const required = isSnapshotRequired(env, argv);
  const result = await generatePortfolioSnapshot({
    apiBase: env.VITE_API_URL,
    outFile,
    fetchImpl,
    now,
    required,
  });
  console.log(
    result.written
      ? `Wrote dist/portfolio-snapshot.json (${result.bytes} bytes).`
      : `Skipped portfolio snapshot: ${result.reason}.`,
  );
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await runPortfolioSnapshotCli();
  } catch (error) {
    console.error(`[FAIL] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
