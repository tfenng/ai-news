import type { NewsItem } from "./types.js";

export function renderMarkdown(items: NewsItem[], generatedAt: Date): string {
  const uniqueSources = new Set(items.map((item) => item.source));
  const lines = [
    "# AI 新闻日报",
    `生成时间：${formatDateTime(generatedAt)}`,
    "统计范围：最近 24 小时",
    "",
    `共收录 ${items.length} 篇，来自 ${uniqueSources.size} 个源`,
    "",
    "## 文章列表",
    "",
  ];

  if (items.length === 0) {
    lines.push("最近 24 小时内没有符合条件的文章。");
    return lines.join("\n");
  }

  for (const item of items) {
    lines.push(`- ${formatDateTime(item.publishedAt)} | ${item.source} | [${escapeMarkdown(item.title)}](${item.link})`);
    lines.push(`  摘要：${escapeMarkdown(item.summary)}`);
    lines.push("");
  }

  return lines.join("\n");
}

export function buildOutputFileName(now: Date): string {
  return `ai-news-${formatDate(now)}.md`;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZoneName: "short",
  }).format(date);
}

function escapeMarkdown(input: string): string {
  return input.replace(/\[/g, "\\[").replace(/\]/g, "\\]");
}
