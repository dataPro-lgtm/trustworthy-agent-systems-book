# Source Manifest

> 本文件冻结《可信 Agent 系统工程》的外部证据基线。正文中的关键主张必须能够追溯到这里列出的源码、标准、论文或实验。

- Manifest 版本：v0.1
- 核对日期：2026-07-28
- 冻结策略：Book Baseline + Current Compatibility

## 1. 证据等级

| 等级 | 说明 | 可以支持的表述 |
|---|---|---|
| A | 正式标准、固定源码和通过的可复现实验 | “已经实现”“规范要求”“实验表明” |
| B | 官方文档、正式项目说明、同行评议研究 | “官方定义”“研究发现” |
| C | RC、Internet-Draft、预印本 | “前沿方向”“初步证据”“候选设计” |
| D | Issue、路线图、博客观点 | “社区讨论”“可能方向” |

等级 C、D 不得单独支持“生产保证”。

## 2. OpenClaw 双基线

| 项目 | 版本/提交 | 等级 | 用途 | 状态 |
|---|---|---:|---|---|
| 原书固定提交 | [`e525957b4f99acfb9f57317f62f333760c48a92b`](https://github.com/openclaw/openclaw/commit/e525957b4f99acfb9f57317f62f333760c48a92b) | A | 复核原书源码引用 | 已核对 |
| 当前主线 | [`1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5`](https://github.com/openclaw/openclaw/commit/1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5) | A | 2026-07-28 兼容性基线 | 已核对 |
| Gateway Architecture | [官方文档](https://docs.openclaw.ai/concepts/architecture) | B | 控制面、协议和运行模型 | 已核对 |
| Gateway Security | [官方文档](https://docs.openclaw.ai/gateway/security) | B | 单可信操作者边界和安全假设 | 已核对 |
| Multiple Gateways | [官方文档](https://docs.openclaw.ai/gateway/multiple-gateways) | B | 多 Gateway 的隔离要求 | 已核对 |
| Plugin Architecture | [官方文档](https://docs.openclaw.ai/plugins/architecture) | B | in-process plugin 信任边界 | 已核对 |
| VISION.md | [main](https://github.com/openclaw/openclaw/blob/main/VISION.md) | B | 项目方向、MCP 和多 Agent 取舍 | 已核对 |

### 2.1 正文使用规则

- Book Baseline 中的源码路径可以出现在正文和实验中。
- Current Compatibility 只说明最新差异，不改变书中固定命令。
- 每次出版冻结前重新记录 `main` SHA。
- 源码文件存在，不等于完整架构能力已经生产验证。

## 3. 协议与身份标准

| 来源 | 版本 | 等级 | 本书用途 | 稳定性说明 |
|---|---|---:|---|---|
| MCP Authorization | [2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) | A/B | OAuth、resource metadata、audience binding、禁止 token passthrough | 已发布规范 |
| MCP Release Candidate | [2026-07-28 RC](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/) | C | stateless core、Extensions、Tasks、MCP Apps | 冻结前复核最终版 |
| A2A Protocol | [1.0](https://a2a-protocol.org/latest/specification) | A/B | Agent discovery、task、artifact 和互操作 | 已发布版本 |
| OAuth Token Exchange | [RFC 8693](https://www.ietf.org/rfc/rfc8693.html) | A | impersonation、delegation、actor token | 正式 RFC |
| OAuth for AI Agents | [Internet-Draft](https://www.ietf.org/archive/id/draft-oauth-ai-agents-on-behalf-of-user-00.html) | C | 显式 Agent 委托讨论 | 已过期草案，只作研究 |
| NIST Agent Identity | [Concept Paper](https://www.nist.gov/news-events/news/2026/02/new-concept-paper-identity-and-authority-software-agents) | C | Agent 身份和授权问题框架 | 概念阶段 |

### 3.1 正文使用规则

- MCP、A2A 解决互操作问题，不自动建立信任。
- Internet-Draft 不得写成 IETF 正式标准。
- 授权示例优先建立在 OAuth 2.0/OIDC、RFC 8693 和短期凭证上。
- 委托链必须显式保留 human principal 与 acting agent 的区别。

## 4. 安全基线

| 来源 | 日期/版本 | 等级 | 本书用途 |
|---|---|---:|---|
| OWASP Top 10 for Agentic Applications | [2026](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/) | B | Agentic threat taxonomy |
| OWASP Agentic Skills Top 10 | [项目页](https://owasp.org/www-project-agentic-skills-top-10/) | B/C | Skill、Plugin 和供应链风险 |
| NIST AI Agent Standards Initiative | [2026](https://www.nist.gov/artificial-intelligence/ai-agent-standards-initiative) | B/C | Agent 安全、身份和互操作前沿 |
| NIST Agent Security RFI Summary | [2026-05-18](https://www.nist.gov/publications/summary-analysis-responses-request-information-regarding-security-considerations-ai) | B | 行业安全问题和标准缺口 |
| NIST Agent Red Teaming | [2026-03-23](https://www.nist.gov/blogs/caisi-research-blog/insights-ai-agent-security-large-scale-red-teaming-competition) | B | 间接 Prompt Injection 和 Agent hijacking |

## 5. Memory 安全研究

| 论文 | 日期 | 等级 | 可支持的结论 | 限制 |
|---|---|---:|---|---|
| [Bad Memory](https://arxiv.org/abs/2607.14611) | 2026-07 | C | 持久 Memory 会形成跨会话 Prompt Injection 攻击面 | 新近预印本 |
| [When Agents Remember Too Much](https://arxiv.org/abs/2607.06595) | 2026-07 | C | Memory write/retrieval 需要安全治理 | 新近预印本 |
| [From Untrusted Input to Trusted Memory](https://arxiv.org/abs/2606.04329) | 2026-06 | C | 现有 Prompt Injection 防御不覆盖全部 Memory Poisoning | 新近预印本 |
| [Poison Once, Exploit Forever](https://arxiv.org/abs/2604.02623) | 2026-04 | C | 环境观察可能污染未来 Memory | Web Agent 场景 |

### 5.1 正文使用规则

- 论文中的攻击成功率只能在原实验条件下引用。
- 本书实验必须重新记录模型、系统、攻击 payload 和样本量。
- 论文用于产生可检验设计，不直接产生生产保证。

## 6. 可观测性与评测

| 来源 | 版本/日期 | 等级 | 本书用途 |
|---|---|---:|---|
| OpenTelemetry Semantic Conventions | [1.43.0 页面](https://opentelemetry.io/docs/specs/semconv/) | A/B | Trace、metric、event 命名和通用约定 |
| OpenTelemetry GenAI Observability | [2026-05-14](https://opentelemetry.io/blog/2026/genai-observability/) | B | invoke_agent、model、tool span 结构 |
| OpenAI Evals API | [官方文档](https://platform.openai.com/docs/api-reference/evals) | B | 平台化 Eval 案例 |
| OpenAI Agents SDK | [2026-04-15](https://openai.com/index/the-next-evolution-of-the-agents-sdk/) | B | harness 与 sandbox 分离案例 |
| LangGraph | [官方文档](https://langchain-ai.github.io/langgraph/index.html) | B | durable execution、checkpoint、interrupt |
| LangGraph Idempotency | [官方文档](https://langchain-ai.github.io/langgraph/how-tos/state-reducers/) | B | resume、re-execution 和幂等案例 |

### 6.1 正文使用规则

- 不把完整隐藏思维链作为 observability 要求。
- Prompt、completion、tool payload 默认属于敏感 opt-in 数据。
- 对厂商能力只作为实现案例，不替代框架无关的系统原理。

## 7. 随书实验

| 实验 | 证据标签 | 当前状态 |
|---|---|---|
| Chapter 2：计划哈希绑定审批 | `[LAB]` | Docker 实测通过 |
| Chapter 2：幂等重试只产生一次副作用 | `[LAB]` | Docker 实测通过 |
| Chapter 2：审批后参数篡改被拒绝 | `[LAB]` | Docker 实测通过 |
| Chapter 2：authority epoch 改变后提交被拒绝 | `[LAB]` | Docker 实测通过 |
| Chapter 2：缺少提交时权限上下文时 fail closed | `[LAB]` | Docker 实测通过 |
| Chapter 2：下游成功、本地提交前崩溃后安全恢复 | `[LAB]` | Docker 故障注入通过 |
| Chapter 2：同 operation ID 异参冲突 | `[LAB]` | Docker 实测通过 |

实验运行后必须记录：

- commit
- 环境
- 命令
- 输出
- 通过/失败
- 未验证项

## 8. 第 2 章专项证据

| 来源 | 等级 | 支持的结论 | 限制 |
|---|---:|---|---|
| [RFC 8785 JSON Canonicalization](https://www.rfc-editor.org/rfc/rfc8785.html) | A | 跨实现 JSON 规范化 | 实验只实现简化递归排序 |
| [RFC 9110 HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html) | A | HTTP 方法的幂等语义 | 不提供业务级 exactly-once |
| [Idempotency-Key draft-07](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/07/) | C | 幂等请求头设计参考 | 截至基线日已过期归档，不是正式标准 |
| [AWS safe retries](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/) | B | caller request ID、迟到请求、同键异参 | 厂商工程实践 |
| [AWS Transactional Outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) | B | 本地事务与消息发布双写 | 消费者仍需幂等 |
| [Temporal Architecture](https://github.com/temporalio/temporal/blob/main/docs/architecture/README.md) | B | 持久化执行与 Activity 重试边界 | 不是业务 exactly-once 保证 |
| [OPA Decision Logs](https://www.openpolicyagent.org/docs/management-decision-logs) | B | 决策 ID、策略版本和输入输出证据 | 需自行设计保留与脱敏 |
| [Zanzibar](https://www.usenix.org/conference/atc19/presentation/pang) | B | 授权变化的因果顺序和外部一致性 | 大规模关系授权场景 |
| [Temporary Authority, Permanent Effects](https://arxiv.org/abs/2607.10487) | C | commit-time authorization 失效模式 | 新近预印本和受控压力测试，不代表行业发生率 |

## 9. 刷新节奏

- 每章开写前：复核相关标准和源码。
- 每四周：刷新 Current Compatibility SHA。
- 技术审稿前：全量链接和版本检查。
- 出版冻结前：冻结正式 Book Baseline。
- 出版后：兼容性网站记录 drift，不静默修改书中结论。

## 10. 已知待决问题

1. MCP 2026-07-28 RC 的最终版状态。
2. OpenClaw 书稿固定提交的最终选择。
3. A2A 1.0 在实验仓中选用的 SDK。
4. 真实模型基准的供应商和预算。
5. OpenTelemetry GenAI 独立仓库与稳定字段的冻结版本。
