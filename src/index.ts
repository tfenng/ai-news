import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import cron from "node-cron";
import { fetchNewsFromSource } from "./fetch.js";
import { buildOutputFileName, renderMarkdown } from "./markdown.js";
import { FEED_SOURCES } from "./sources.js";
import type { NewsItem } from "./types.js";

const OUTPUT_DIR = "output";
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const CRON_EXPRESSION = "0 8 * * *";
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

let isRunning = false;

async function runDailyJob(): Promise<void> {
  if (isRunning) {
    console.warn("[warn] Previous run is still in progress, skipping this schedule");
    return;
  }

  isRunning = true;

  try {
    await generateDailyReport();
  } finally {
    isRunning = false;
  }
}

async function generateDailyReport(): Promise<void> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - DAY_IN_MS);

  const results = await Promise.allSettled(
    FEED_SOURCES.map(async (source) => {
      const items = await fetchNewsFromSource(source);
      return { source: source.name, items };
    }),
  );

  const allItems: NewsItem[] = [];

  for (const [index, result] of results.entries()) {
    if (result.status === "fulfilled") {
      allItems.push(...result.value.items);
      console.log(`[ok] ${result.value.source}: ${result.value.items.length} items fetched`);
    } else {
      const source = FEED_SOURCES[index];
      const reason = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.warn(`[warn] ${source.name}: ${reason}`);
    }
  }

  const recentItems = filterRecentItems(allItems, cutoff);
  const sortedRecentItems = recentItems.sort(
    (left, right) => right.publishedAt.getTime() - left.publishedAt.getTime(),
  );
  const dedupedItems = dedupeByLink(sortedRecentItems);

  const markdown = renderMarkdown(dedupedItems, now);
  const outputFile = path.join(process.cwd(), OUTPUT_DIR, buildOutputFileName(now));

  await mkdir(path.dirname(outputFile), { recursive: true });
  await writeFile(outputFile, markdown, "utf8");

  console.log(`[done] ${dedupedItems.length} items written to ${outputFile}`);
}

function startCronMode(): void {
  cron.schedule(
    CRON_EXPRESSION,
    () => {
      void runDailyJob();
    },
    { timezone: TIMEZONE },
  );

  console.log(`[cron] Scheduled daily run at 08:00 ${TIMEZONE}`);
}

function filterRecentItems(items: NewsItem[], cutoff: Date): NewsItem[] {
  return items.filter((item) => item.publishedAt.getTime() >= cutoff.getTime());
}

function dedupeByLink(items: NewsItem[]): NewsItem[] {
  const seen = new Set<string>();
  const deduped: NewsItem[] = [];

  for (const item of items) {
    const normalizedLink = normalizeUrlForDedup(item.link);

    if (seen.has(normalizedLink)) {
      continue;
    }

    seen.add(normalizedLink);
    deduped.push(item);
  }

  return deduped;
}

function normalizeUrlForDedup(input: string): string {
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    const pathname = normalizePathname(url.pathname);
    const searchParams = new URLSearchParams(url.search);

    for (const key of Array.from(searchParams.keys())) {
      if (isTrackingParam(key)) {
        searchParams.delete(key);
      }
    }

    const sortedParams = Array.from(searchParams.entries()).sort(([leftKey, leftValue], [rightKey, rightValue]) => {
      if (leftKey === rightKey) {
        return leftValue.localeCompare(rightValue);
      }

      return leftKey.localeCompare(rightKey);
    });

    const query = sortedParams.length > 0
      ? `?${new URLSearchParams(sortedParams).toString()}`
      : "";

    return `${host}${pathname}${query}`;
  } catch {
    return input.trim();
  }
}

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") {
    return "/";
  }

  const normalized = pathname.replace(/\/+$/, "");
  return normalized || "/";
}

function isTrackingParam(key: string): boolean {
  const lowerKey = key.toLowerCase();

  return (
    lowerKey.startsWith("utm_") ||
    lowerKey === "fbclid" ||
    lowerKey === "gclid" ||
    lowerKey === "mc_cid" ||
    lowerKey === "mc_eid" ||
    lowerKey === "ref" ||
    lowerKey === "source"
  );
}

async function main(): Promise<void> {
  const isCronMode = process.argv.includes("--cron");

  if (isCronMode) {
    startCronMode();
    return;
  }

  await runDailyJob();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  console.error(`[error] ${message}`);
  process.exitCode = 1;
});
