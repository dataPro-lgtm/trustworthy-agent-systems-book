# 《可信 Agent 系统工程》

一本面向生产实践的开源 AI Agent 系统工程专著。

> 从概率推理到可控执行：构建可授权、可恢复、可观测、可评测的生产级 AI Agent 平台。

## 当前内容

- Book Charter
- 20 章总体设计与写作计划
- 外部证据基线 Source Manifest
- ADR-001：三套状态机、三本账本与一个证据平面
- 第 2 章完整样章
- 可部署的 VitePress 中文书站

随书代码、故障实验和验收报告位于独立仓库：

- [trustworthy-agent-systems-labs](https://github.com/dataPro-lgtm/trustworthy-agent-systems-labs)

## Docker 构建

前置条件：Docker 及 Docker Compose v2。

```bash
docker compose run --rm book
```

成功时应出现：

```text
build complete
```

本地预览：

```bash
docker compose run --rm --service-ports book \
  sh -lc "npm ci && npm run docs:dev -- --host 0.0.0.0"
```

然后访问 `http://localhost:5173`。

## 内容地图

```text
docs/
├── about/          # 写作契约与读者承诺
├── chapters/       # 正文章节
├── decisions/      # 架构决策记录
├── design/         # 全书设计与出版规划
└── references/     # 固定源码、标准、论文和实验基线
```

## 贡献

请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。技术性主张需标注证据类型，并能由固定源码、标准、论文或可复现实验支持。

## 许可

除另有说明外，书籍正文采用 [Creative Commons Attribution-ShareAlike 4.0 International](LICENSE.md) 许可。
