import Parser from "rss-parser";
import type { FeedSource, NewsItem } from "./types.js";

type ParserItem = {
  title?: string;
  link?: string;
  pubDate?: string;
  isoDate?: string;
  content?: string;
  contentSnippet?: string;
  summary?: string;
  description?: string;
  "content:encoded"?: string;
};

const parser = new Parser<Record<string, never>, ParserItem>();
const SUMMARY_LIMIT = 100;
const REQUEST_TIMEOUT_MS = 15_000;
const FALLBACK_SUMMARY = "暂无摘要";

export async function fetchNewsFromSource(source: FeedSource): Promise<NewsItem[]> {
  const response = await fetch(source.url, {
    headers: {
      "user-agent": "ai-news-cli/1.0",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }

  const xml = await response.text();
  const feed = await parser.parseString(xml);

  return (feed.items ?? [])
    .map((item) => mapItem(source, item))
    .filter((item): item is NewsItem => item !== null);
}

function mapItem(source: FeedSource, item: ParserItem): NewsItem | null {
  const title = normalizeText(item.title);
  const link = normalizeText(item.link);
  const publishedAt = parsePublishedAt(item);

  if (!title || !link || !publishedAt) {
    return null;
  }

  return {
    title,
    link,
    publishedAt,
    source: source.name,
    summary: buildSummary(item),
  };
}

function parsePublishedAt(item: ParserItem): Date | null {
  const value = item.isoDate ?? item.pubDate;
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildSummary(item: ParserItem): string {
  const raw =
    item.description ??
    item["content:encoded"] ??
    item.contentSnippet ??
    item.summary ??
    item.content ??
    "";

  const cleaned = normalizeText(cleanFeedBoilerplate(stripHtml(raw)));
  if (!cleaned) {
    return FALLBACK_SUMMARY;
  }

  const chars = Array.from(cleaned);
  if (chars.length <= SUMMARY_LIMIT) {
    return cleaned;
  }

  return `${chars.slice(0, SUMMARY_LIMIT).join("")}...`;
}

function stripHtml(input: string): string {
  const withoutTags = input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  return decodeHtmlEntities(withoutTags);
}

function cleanFeedBoilerplate(input: string): string {
  return input
    .replace(/Article URL:\s*\S+/gi, " ")
    .replace(/Comments URL:\s*\S+/gi, " ")
    .replace(/Points:\s*\d+/gi, " ")
    .replace(/# Comments:\s*\d+/gi, " ");
}

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      return safeCodePoint(codePoint, match);
    }

    if (entity.startsWith("#")) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      return safeCodePoint(codePoint, match);
    }

    const namedEntities: Record<string, string> = {
      amp: "&",
      apos: "'",
      gt: ">",
      lt: "<",
      nbsp: " ",
      quot: '"',
    };

    return namedEntities[entity] ?? match;
  });
}

function safeCodePoint(codePoint: number, fallback: string): string {
  if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    return fallback;
  }

  try {
    return String.fromCodePoint(codePoint);
  } catch {
    return fallback;
  }
}

function normalizeText(input?: string): string {
  return input?.replace(/\s+/g, " ").trim() ?? "";
}
