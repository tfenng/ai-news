export type SourceName = "TechCrunch AI" | "The Verge AI" | "Hacker News";

export type NewsItem = {
  title: string;
  link: string;
  publishedAt: Date;
  source: SourceName;
  summary: string;
};

export type FeedSource = {
  name: SourceName;
  url: string;
};
