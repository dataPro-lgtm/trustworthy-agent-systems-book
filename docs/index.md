---
layout: home

hero:
  name: "可信 Agent 系统工程"
  text: "从概率推理到可控执行"
  tagline: 把不可预测的模型能力，装进可预测、可约束、可恢复、可验证的工程系统。
  actions:
    - theme: brand
      text: 开始阅读
      link: /about/book-charter
    - theme: alt
      text: 阅读样章
      link: /chapters/02-three-state-machines
    - theme: alt
      text: 运行实验
      link: https://github.com/dataPro-lgtm/trustworthy-agent-systems-labs

features:
  - title: 三套状态机
    details: 同时管理语义、权限与副作用，避免“理解正确、授权失效、动作重复”的生产事故。
  - title: 三本账本
    details: 用 Semantic、Authority、Action Ledger 把会话、授权与现实动作拆成可验证记录。
  - title: 一个证据平面
    details: 不依赖隐藏思维链，也能重建谁授权、依据什么、执行了什么以及如何补偿。
  - title: 每章可运行
    details: 章节与独立实验仓对应，提供 Docker 命令、预期输出、故障注入和机器可读验收报告。
---

## 这不是一本框架 API 手册

本书把 AI Agent 定义为：接受人类委托、持有受限权限、处理不可信信息并产生真实副作用的概率型执行系统。

核心工程公式：

```text
可信 Agent 系统
= 概率型规划器
+ 确定性策略内核
+ 持久化执行器
+ 可验证证据平面
```

当前开放内容包括全书设计、证据清单、架构决策记录和第 2 章完整样章。代码、测试与验收报告位于独立的[随书实验仓](https://github.com/dataPro-lgtm/trustworthy-agent-systems-labs)。
