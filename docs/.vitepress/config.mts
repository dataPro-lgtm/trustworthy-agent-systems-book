import { defineConfig } from "vitepress";

const repository = "trustworthy-agent-systems-book";
const owner = "dataPro-lgtm";

export default defineConfig({
  lang: "zh-CN",
  title: "可信 Agent 系统工程",
  description:
    "从概率推理到可控执行：构建可授权、可恢复、可观测、可评测的生产级 AI Agent 平台。",
  base: process.env.VITEPRESS_BASE ?? "/",
  cleanUrls: true,
  lastUpdated: false,
  head: [
    ["meta", { name: "theme-color", content: "#0f766e" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:locale", content: "zh_CN" }]
  ],
  themeConfig: {
    nav: [
      { text: "开始阅读", link: "/about/book-charter" },
      { text: "全书规划", link: "/design/book-plan" },
      {
        text: "随书实验",
        link: "https://github.com/dataPro-lgtm/trustworthy-agent-systems-labs"
      }
    ],
    sidebar: [
      {
        text: "关于本书",
        items: [
          { text: "Book Charter", link: "/about/book-charter" },
          { text: "章节交付标准", link: "/about/chapter-quality-standard" },
          { text: "全书设计规划", link: "/design/book-plan" }
        ]
      },
      {
        text: "正文",
        items: [
          {
            text: "第 2 章：三套状态机",
            link: "/chapters/02-three-state-machines"
          }
        ]
      },
      {
        text: "研究与决策",
        items: [
          { text: "Source Manifest", link: "/references/source-manifest" },
          {
            text: "ADR-001：三本账本",
            link: "/decisions/001-three-ledgers-capstone"
          }
        ]
      }
    ],
    outline: {
      level: [2, 3],
      label: "本页目录"
    },
    search: {
      provider: "local"
    },
    editLink: {
      pattern: `https://github.com/${owner}/${repository}/edit/main/docs/:path`,
      text: "在 GitHub 上编辑此页"
    },
    docFooter: {
      prev: "上一页",
      next: "下一页"
    },
    socialLinks: [
      { icon: "github", link: `https://github.com/${owner}/${repository}` }
    ],
    footer: {
      message: "正文采用 CC BY-SA 4.0 许可开放",
      copyright: "Copyright © 2026 zengdan and contributors"
    }
  }
});
