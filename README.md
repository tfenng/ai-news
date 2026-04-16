# AI News CLI

一个用 TypeScript 编写的 AI 新闻聚合 CLI，会抓取多个 RSS 源，筛选最近 24 小时的文章，并生成 Markdown 日报到 `output/` 目录。

## 数据源

- TechCrunch AI
- The Verge AI
- Hacker News `AI` 相关最新 30 条

## 功能

- 抓取文章标题、链接、发布时间、来源
- 从文章 `description` 中提取一句话摘要，截取前 100 个字符
- 过滤最近 24 小时内容
- 按发布时间倒序输出 Markdown 日报
- 支持立即运行和定时运行两种模式

## 安装

```bash
npm install
```

## 用法

立即执行一次：

```bash
npx tsx src/index.ts
```

启动定时模式，每天早上 8 点自动执行一次：

```bash
npx tsx src/index.ts --cron
```

`--cron` 模式会以前台常驻进程方式运行，使用本机当前时区进行调度。当前实现会在每天 `08:00` 执行一次日报生成任务。

如果想用 `package.json` 脚本立即运行：

```bash
npm run daily
```

## 输出

生成的日报会写入 `output/` 目录，文件名格式如下：

```text
output/ai-news-YYYY-MM-DD.md
```

日报内容包含：

- 生成时间
- 最近 24 小时统计
- 共收录 `X` 篇，来自 `Y` 个源
- 每篇文章的标题、链接、发布时间、来源、摘要

## 说明

- 如果某个 RSS 源临时不可用，程序会输出 warning，但仍会继续生成日报
- Hacker News 的部分条目可能没有可用摘要，这种情况下会显示 `暂无摘要`
