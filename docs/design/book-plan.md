# 《可信 Agent 系统工程》技术专著设计规划

> 副标题：从概率推理到可控执行——以 OpenClaw 为样本构建可授权、可恢复、可观测、可评测的生产级 AI Agent 平台

- 版本：v0.1
- 研究基线：2026-07-28
- 形态：技术专著 + 可运行实验仓 + 生产验收手册
- 预计规模：7 个部分、20 章、520-620 页、42-48 万中文字
- 核心样本：OpenClaw，但不把内容限制为 OpenClaw 使用手册

---

## 1. 设计结论

这本书不应继续沿用“逐项介绍 OpenClaw 功能”的写法，而应完成一次视角升级：

> AI Agent 不是会调用工具的聊天机器人，而是接受人类委托、持有受限权限、处理不可信信息并产生真实副作用的概率型执行系统。

因此，全书研究的核心不再是“模型如何思考”，而是：

1. 如何把模糊意图转化为可验证的执行承诺。
2. 如何保证权限在委托和多 Agent 协作中只收窄、不扩散。
3. 如何让长时间运行、失败重试和人工审批不产生重复副作用。
4. 如何区分上下文、记忆、证据和事实来源。
5. 如何回答生产事故中最关键的问题：谁授权、基于什么、做了什么、为什么允许、能否撤销。

全书最终要建立一套超越具体框架的“可信 Agent 系统工程方法论”。

---

## 2. 推荐书名

### 2.1 首选

《可信 Agent 系统工程》

副标题：从概率推理到可控执行——以 OpenClaw 为样本构建可授权、可恢复、可观测、可评测的生产级 AI Agent 平台

优点：

- “可信”覆盖安全、可靠性、评测和审计。
- “系统工程”与普通框架教程拉开距离。
- 不绑定单一产品，生命周期更长。
- 适合出版社、课程、企业培训和架构评审多种场景。

### 2.2 备选

1. 《从意图到副作用：AI Agent 生产系统设计》
2. 《Agent 控制平面：身份、权限、记忆与执行》
3. 《AI Agent 生产架构：控制面、状态机与证据链》
4. 《构建不会失控的 Agent》

其中，《从意图到副作用》传播性最强，但严肃技术专著感略弱；可作为封面宣传语。

---

## 3. 全书原创核心模型

### 3.1 一个基本公式

```text
可信 Agent 系统
= 概率型规划器
+ 确定性策略内核
+ 持久化执行器
+ 可验证证据平面
```

模型负责提出候选计划，不直接拥有最终执行权。

权限判断、参数约束、审批、幂等、事务、审计和资源预算必须尽可能由确定性系统完成。

### 3.2 三套状态机

生产 Agent 的根本难题，不是维护一份聊天历史，而是同时维护三套相互耦合的状态机：

#### 语义状态机

回答“Agent 当前认为任务是什么”：

- 用户意图
- 当前计划
- 上下文预算
- 检索证据
- 长期记忆
- 不确定性
- 待确认问题

#### 权限状态机

回答“Agent 当前被允许做什么”：

- 人类主体身份
- Agent/工作负载身份
- 工具和资源范围
- 委托链
- 审批状态
- 有效期
- 撤销状态
- 风险与成本预算

#### 副作用状态机

回答“现实世界中已经发生了什么”：

- action intent
- validation
- approval
- attempt
- committed
- failed
- compensated
- reconciled

三个状态机不一致时，就会产生最危险的 Agent 事故：

- 语义正确，但权限已经失效。
- 权限有效，但执行发生两次。
- 执行成功，但会话记录认为失败并再次重试。
- 记忆仍保存旧授权，Agent 在新会话中继续使用。
- 人工批准了计划 A，恢复后却执行了参数已经变化的计划 B。

### 3.3 三本账本与一个证据平面

为了让三套状态机可实现、可审计，本书将其落地为“三本账本”：

1. **Semantic Ledger**：意图、上下文、证据、Memory、计划版本。
2. **Authority Ledger**：主体、Agent 身份、scope、委托、审批、撤销。
3. **Action Ledger**：工具调用、幂等键、执行结果、补偿、对账。

横跨三本账本的是 **Evidence Plane**：

- 把一次真实副作用关联到用户请求、模型版本、Prompt 版本、检索证据、策略版本、审批记录和工具结果。
- 不要求暴露模型隐藏思维过程。
- 重点记录“可验证的决策依据”，而不是试图记录不可验证的完整思维链。

```mermaid
flowchart LR
    U["人类委托"] --> G["薄控制面 / Gateway"]
    G --> P["概率型规划器"]
    P --> K["确定性策略内核"]
    K --> W["持久化执行器"]
    W --> T["工具与外部系统"]

    S["Semantic Ledger"] --> P
    A["Authority Ledger"] --> K
    X["Action Ledger"] --> W

    P --> E["Evidence Plane"]
    K --> E
    W --> E
    T --> E
```

---

## 4. 六个具有传播力的原创观点

这些观点将成为全书反复验证的“作者主张”，而不是零散技巧。

### 4.1 模型是非可信规划器，不是安全边界

模型可以提出计划、补充参数和解释原因，但不能独立决定：

- 是否拥有权限。
- 是否绕过人工审批。
- 是否可以访问另一个租户。
- 是否可以重复执行不可逆动作。
- 是否可以把不可信内容写入长期记忆。

### 4.2 推理可以最终一致，副作用必须严格受控

模型可以重新规划、修正理解、改变候选方案；真实世界的付款、删库、发信、发布和配置变更不能用同样的“试一试”方式处理。

本书将提出：

> 允许语义探索，禁止副作用漂移。

### 4.3 Memory 是可执行依赖，不是普通缓存

记忆会改变未来决策，其安全等级应接近代码、配置和供应链依赖：

- 必须有来源。
- 必须有写入策略。
- 必须有 TTL 和失效条件。
- 必须能回滚。
- 高风险记忆需要审批或双重验证。
- 不可信网页、邮件和工具输出不能直接升级为可信长期记忆。

### 4.4 权限组合必须满足“单调收窄”

当主 Agent 委托给子 Agent，子 Agent 再调用 MCP Server 或外部 Agent 时，权限不应因为组合而扩大。

定义：

```text
Capability(child) ⊆ Capability(parent) ∩ Capability(task) ∩ Capability(resource)
```

这比简单的角色继承更适合多 Agent 和工具生态。

### 4.5 Agent 容量不应只用 QPS 衡量

生产 Agent 的真正容量单位是“在途承诺”：

```text
Commitment Load
= 并发任务数
× 副作用风险权重
× 预计工具调用数
× 上下文/模型成本
× 恢复复杂度
```

一个正在等待人工批准的退款任务，与一次只读知识查询不能占用同一种队列和预算。

### 4.6 不能重建证据链的 Agent，不算生产就绪

每个关键动作至少需要重建：

1. 谁提出了请求。
2. 哪个 Agent 代表谁执行。
3. 使用了哪些证据和上下文。
4. 哪个策略允许或拒绝。
5. 人工批准的到底是哪一版参数。
6. 外部系统实际提交了什么。
7. 如何撤销、补偿或对账。

---

## 5. 与原书的差异

| 原书倾向 | 新书设计 |
|---|---|
| 以 OpenClaw 功能分类组织 | 以生产问题和状态一致性组织 |
| shipped、illustrative、roadmap 有时混写 | 每个结论强制标注证据类型 |
| 大量架构模式介绍 | 每个模式必须通过失败实验和验收 |
| 主要展示 Gateway、Hook、Plugin | 增加策略内核、动作账本和证据平面 |
| Prompt Injection 偏输入处理 | 扩展为目标劫持、Memory 污染、工具供应链和委托链攻击 |
| 关注 session history | 区分会话、工作流 checkpoint、长期记忆、业务事实和审计证据 |
| 性能指标多为目标值 | 使用固定 workload、模型、硬件和原始报告 |
| Hands-on 深浅不一 | 每章都有可运行命令、预期输出、故障注入和验收报告 |

---

## 6. 目标读者

### 6.1 核心读者

- AI 平台工程师
- 后端与分布式系统工程师
- DevOps/SRE
- 应用安全与云安全工程师
- Agent 产品技术负责人
- 需要落地企业 Agent 平台的架构师

### 6.2 次级读者

- 有工程背景的算法工程师
- 高级开发者和技术管理者
- 企业内训与高校实践课程讲师

### 6.3 前置知识

- 能阅读 TypeScript 或 Python。
- 理解 HTTP、WebSocket、OAuth、队列、数据库和容器基础。
- 知道 LLM、tool calling、RAG、embedding 的基本概念。

不要求读者预先熟悉 OpenClaw。

### 6.4 读完后的能力承诺

读者应能够：

1. 判断一个 Agent 项目是否真的需要 Agent。
2. 设计薄控制面、策略内核和持久化执行层。
3. 区分 session、workflow、memory、business state 和 audit evidence。
4. 为不可逆工具调用设计审批、幂等和补偿。
5. 实现最小权限的 Agent 委托链。
6. 建立 trace、eval、SLO 和事件响应体系。
7. 对 OpenClaw、Agents SDK、LangGraph、MCP、A2A 等框架做架构级取舍。
8. 用可复现实验而不是宣传指标证明系统质量。

### 6.5 非目标

本书不承担以下任务：

- 不做 LLM、Transformer、RAG 的入门教材。
- 不做 OpenClaw、Agents SDK 或 LangGraph 的 API 百科。
- 不以多 Agent 数量证明系统先进。
- 不把模型隐藏思维链作为生产解释机制。
- 不用一套抽象掩盖不同业务的风险差异。
- 不给出脱离威胁模型的“绝对安全”承诺。
- 不把尚处于草案或预印本阶段的前沿结论写成行业定论。

---

## 7. 证据纪律

为解决原书最突出的问题，每项关键技术结论必须带一个标签：

| 标签 | 含义 | 写作要求 |
|---|---|---|
| `[SRC]` | 固定源码中已经存在 | 给出 commit、文件和测试 |
| `[STD]` | 正式标准或规范 | 给出版本与稳定性 |
| `[PAPER]` | 论文或预印本发现 | 说明实验范围与局限 |
| `[LAB]` | 随书实验得到 | 给出环境、数据和报告 |
| `[DESIGN]` | 作者提出的工程设计 | 不伪装成框架现有能力 |
| `[FORECAST]` | 前沿方向或路线图 | 明确不作为当前生产保证 |

每一章开头还要提供“能力真实性表”：

```text
现有能力：可直接使用
扩展能力：本章实现
前沿能力：仅讨论设计
```

---

## 8. 全书结构

## 第一部分：重新定义生产 Agent

### 第 1 章 从聊天机器人到委托执行系统

核心问题：为什么“能调用工具”并不等于“可以进入生产”？

主要内容：

- Agent 与普通生成式应用的边界。
- 自主性、权限、持续时间和副作用四维风险模型。
- 失败分类：回答错误、目标劫持、权限漂移、重复副作用、证据缺失。
- “模型是非可信规划器”的基本假设。

实战：

- 为一个邮件/工单 Agent 绘制资产、信任边界和副作用清单。
- 运行同一任务多次，观察模型输出稳定性与副作用要求之间的冲突。

### 第 2 章 三套状态机：语义、权限与副作用

核心问题：为什么单一 session state 无法支撑生产 Agent？

主要内容：

- 三套状态机和三本账本。
- 人工审批期间的 TOCTOU 问题。
- 恢复后重复执行。
- 计划版本、参数哈希和审批绑定。
- Evidence Plane 的最小数据模型。

实战：

- 实现 action intent -> approved -> committed 状态机。
- 修改审批后的参数，验证系统必须拒绝执行。

### 第 3 章 源码考古：如何判断能力是真的、示意的还是路线图

核心问题：如何避免被文档里的“implements”误导？

主要内容：

- 以 OpenClaw 固定提交和当前主线为例。
- 从文档定位源码、测试、配置 schema 和运行入口。
- Shipped/Extension/Roadmap 分类。
- 架构主张的证据等级。
- 快速变化项目的双基线策略。

实战：

- 对 OpenClaw 的 Gateway、Plugin、Memory、MCP 和多 Gateway 能力生成证据矩阵。

## 第二部分：控制面、策略内核与协议

### 第 4 章 薄控制面：Gateway 应该做什么，不应该做什么

核心问题：如何集中治理而不制造中央瓶颈？

主要内容：

- Gateway 作为认证、路由、协议和策略入口。
- 控制面与执行面的拆分。
- deterministic routing 与 session identity。
- 单实例、隔离多实例和真正集群的区别。
- 配置热加载、版本迁移和回滚。

实战：

- 双渠道、双 Agent 路由。
- 注入错误绑定，验证路由证据和 fail-closed 行为。

### 第 5 章 把模型降级为规划器：确定性策略内核

核心问题：哪些判断绝不能交给模型？

主要内容：

- plan/validate/authorize/execute 分离。
- 工具 JSON Schema、语义约束和业务不变量。
- 风险分级：read、write、irreversible、regulated。
- 参数规范化、计划签名和 policy decision。
- dry-run、explain 和 deny reason。

实战：

- 构建一个退款策略内核。
- 模型可生成退款建议，但金额、账户、审批和频率由确定性规则控制。

### 第 6 章 MCP、A2A 与 Agent 协议边界

核心问题：工具协议、Agent 协作协议和内部运行协议分别解决什么？

主要内容：

- MCP：Agent 与工具/资源。
- A2A：独立 Agent 系统之间的任务协作。
- OpenClaw ACP/ACPX 与内部会话。
- schema negotiation、capability discovery、versioning。
- 远程工具的 OAuth audience binding 和 token passthrough 风险。
- 协议不是信任，发现能力不等于授予权限。

实战：

- 将同一业务能力分别暴露为本地工具、MCP Server 和 A2A Task。
- 比较身份、状态、重试、审计和延迟差异。

## 第三部分：上下文与记忆治理

### 第 7 章 Context Budget：上下文不是越多越好

核心问题：如何把有限上下文分配给真正影响决策的信息？

主要内容：

- instruction、history、memory、retrieval、tool schema、output 的预算。
- 压缩的有损性质。
- 标识符和业务约束保真。
- Context Debt：陈旧、重复、冲突信息的累计风险。
- 负载下的上下文降级策略。

实战：

- 构造超长任务并触发 compaction。
- 用事实保真测试比较压缩前后结果。

### 第 8 章 Memory 治理：从不可信输入到可信记忆

核心问题：什么信息可以跨会话影响未来行为？

主要内容：

- Memory write channels。
- provenance、confidence、TTL、scope、owner、review status。
- 用户偏好、业务事实、策略和环境观察的不同生命周期。
- Memory poisoning、间接注入和跨会话激活。
- 写入门、检索门和高风险记忆隔离。

实战：

- 复现被污染网页内容写入 Memory 后在新会话激活。
- 增加 Memory Sentry，验证污染成功率下降且正常召回不明显退化。

### 第 9 章 多 Agent 的经济学：什么时候不要拆 Agent

核心问题：更多 Agent 是否真的带来更强智能？

主要内容：

- 上下文重建、handoff、重复推理和协调成本。
- 单 Agent + 工具、manager-worker、peer-to-peer 的选择。
- 任务边界应按权限、数据域和故障域拆分，而不是按“角色人格”拆分。
- 委托深度、预算和退出条件。
- OpenClaw 对默认 manager-of-managers 的谨慎态度。

实战：

- 用同一任务比较单 Agent、工具子任务和多 Agent。
- 测量成功率、token、延迟、重复工作和权限面。

## 第四部分：身份、权限与供应链安全

### 第 10 章 “代表谁行动”：人、Agent 与服务身份链

核心问题：一个工具调用究竟是谁在代表谁执行？

主要内容：

- human principal、client、agent workload、tool service 四类身份。
- OAuth 2.0 Token Exchange。
- impersonation 与 delegation 的区别。
- workload identity、SPIFFE 思路和短期凭证。
- delegation depth、audience、scope、expiry、revocation。
- 人工授权必须绑定具体动作和具体版本。

实战：

- 实现 user -> agent -> tool 的短期 delegation token。
- 验证 audience 错误、超范围和撤销后请求被拒绝。

### 第 11 章 权限不是角色表：Capability、策略与人工审批

核心问题：如何让权限随上下文变化，同时保持可审计？

主要内容：

- default deny。
- allow/deny 的组合语义。
- capability 单调收窄。
- 风险预算、金额预算、速率预算和时间窗口。
- 人工审批的内容、展示和签名。
- break-glass 与紧急撤销。

实战：

- 构建 read/write/irreversible 三层工具策略。
- 子 Agent 尝试扩大权限时必须失败。

### 第 12 章 Sandbox、Plugin、Skill 与 MCP 供应链

核心问题：一个“能力扩展包”在什么情况下等价于任意代码执行？

主要内容：

- in-process plugin 与 bundle-style plugin 的信任差异。
- 工具沙箱不等于插件沙箱。
- filesystem、network、syscall、secret 和 browser 边界。
- Skill/Plugin/MCP Server 的来源、签名、锁定、升级和撤回。
- SBOM、provenance、版本漂移和恶意更新。
- OWASP Agentic Skills 风险映射。

实战：

- 制作恶意 Skill/Plugin 样本。
- 验证安装策略、allowlist、hash pinning、网络隔离和 secret broker。

## 第五部分：持久化执行、恢复与容量

### 第 13 章 Action Ledger：让长任务可以安全暂停和恢复

核心问题：Agent 崩溃、重试或等待审批后，如何避免重复副作用？

主要内容：

- workflow state 与 conversational state 的分离。
- checkpoint、lease、heartbeat、timeout。
- 幂等键、outbox/inbox、去重和 exactly-once illusion。
- 不可逆动作的 prepare/commit。
- compensation、reconciliation 和人工接管。
- 恢复时的代码版本与计划版本问题。

实战：

- 创建可暂停、可恢复的工单处理工作流。
- 在提交前后分别杀死 worker，验证没有重复工单或重复通知。

### 第 14 章 Commitment Capacity：比 QPS 更真实的容量模型

核心问题：如何在高负载下保护高价值任务和系统稳定性？

主要内容：

- 在途承诺、资源权重和风险权重。
- interactive、background、approval-waiting、reconciliation lanes。
- backpressure、admission control、load shedding。
- retry budget 与 provider circuit breaker。
- context、token、tool 和资金成本的统一预算。

实战：

- 构造查询、批处理和不可逆动作三类负载。
- 验证过载时只读查询降级，关键提交不被饿死，也不重复执行。

### 第 15 章 自恢复的边界：自动修复、故障注入与语义 Canary

核心问题：哪些故障可以自动恢复，哪些必须停止并交给人？

主要内容：

- retry/degrade/restart/compensate/escalate 恢复梯。
- 自动修复本身的权限和 blast radius。
- 基础设施 steady state 与语义 steady state。
- fault injection、abort condition 和 runbook verification。
- 模型、Prompt、Memory 和策略变更的语义 Canary。

实战：

- 注入 provider 429、工具超时、Memory 污染和审批服务不可用。
- 生成自动化恢复验收报告。

## 第六部分：证据、评测与生产运营

### 第 16 章 Evidence Plane：不记录思维链，也能解释 Agent

核心问题：如何获得足够的可解释性而不泄露敏感信息？

主要内容：

- trace、event、metric、audit record 的职责。
- OpenTelemetry GenAI semantic conventions。
- invoke_agent、model call、tool execution 的 span tree。
- 决策证据图：输入、检索、策略、审批、动作、结果。
- PII、secret、Prompt 和 tool payload 的 opt-in 记录。
- 高基数、采样、redaction 和留存。

实战：

- 为端到端任务生成 trace 和 evidence graph。
- 用一个错误动作反查到具体策略版本、证据和工具参数。

### 第 17 章 Eval-Driven Delivery：模型和 Prompt 也是依赖升级

核心问题：如何证明一次模型、Prompt、Memory 或工具升级没有破坏生产行为？

主要内容：

- unit、contract、scenario、trajectory、security 和 online eval。
- deterministic invariant 与 probabilistic quality 分层。
- golden dataset、adversarial set、shadow 和 canary。
- LLM-as-judge 的校准、偏差和人工抽检。
- 版本冻结、回归门禁和自动回滚。

实战：

- 比较两个模型/Prompt 版本。
- 同时测任务成功率、越权率、成本、延迟、错误恢复率和证据完整度。

### 第 18 章 Agent SLO：从响应时间到意图—副作用一致性

核心问题：生产团队究竟应该为 Agent 承诺什么？

主要内容：

- Task Success SLO。
- Permission Violation SLO。
- Duplicate Side Effect SLO。
- Evidence Completeness SLO。
- Memory Freshness/Poisoning SLO。
- Approval Latency 与 Recovery SLO。
- 错误预算和发布策略。

实战：

- 编写一个 Agent 服务的 SLO、告警和错误预算策略。

### 第 19 章 事件响应、灾备与治理

核心问题：当 Agent 做错了事，组织如何止损和恢复？

主要内容：

- kill switch、credential revocation、tool quarantine。
- session、workflow、memory 和 audit store 的 RPO/RTO。
- restore drill 与 reconciliation。
- Agent 事故分级。
- 证据保全、用户通知和复盘。
- 安全、法务、业务和平台团队职责。

实战：

- 模拟 Memory 污染导致错误操作。
- 执行隔离、撤销、补偿、恢复和复盘全流程。

## 第七部分：端到端实战

### 第 20 章 构建可信行动控制面

贯穿项目：构建一个具备真实读取和受控写入能力的支持/运营 Agent。

最终能力：

- Telegram/Web/API 多入口。
- OpenClaw Gateway 路由。
- MCP 工具接入。
- Agent/工具短期身份。
- Policy Kernel。
- Semantic、Authority、Action 三本账本。
- 人工审批。
- 持久化工作流。
- Memory Sentry。
- OpenTelemetry Evidence Plane。
- Eval、Chaos、Security 和 Load Test。

最终验收：

1. 未授权用户不能触发写操作。
2. 子 Agent 权限无法超过父 Agent。
3. 同一个动作重试十次只产生一次真实副作用。
4. 人工审批只对被批准的参数版本有效。
5. 被污染的外部内容不能直接进入高信任 Memory。
6. Worker 在任意 checkpoint 崩溃后可恢复。
7. 每个关键动作都能重建证据链。
8. 模型升级必须通过回归评测。
9. 过载时系统按风险和价值降级。
10. 生产事故可以完成撤销、补偿和对账。

---

## 9. 随书实验仓设计

建议仓库名：`trustworthy-agent-systems`

```text
trustworthy-agent-systems/
├── book/
│   ├── chapters/
│   ├── figures/
│   └── source-manifest/
├── platform/
│   ├── gateway-adapter/
│   ├── policy-kernel/
│   ├── semantic-ledger/
│   ├── authority-ledger/
│   ├── action-ledger/
│   └── evidence-plane/
├── integrations/
│   ├── openclaw/
│   ├── mcp/
│   └── a2a/
├── labs/
│   ├── chapter-01/
│   ├── chapter-02/
│   └── chapter-20/
├── tests/
│   ├── contract/
│   ├── evals/
│   ├── chaos/
│   ├── security/
│   └── load/
├── runbooks/
├── reports/
└── compose.yaml
```

### 9.1 双基线策略

为兼顾可复现与时效性：

1. **Book Baseline**：冻结 OpenClaw、MCP/A2A SDK 和模型版本，保证书中命令长期可复现。
2. **Current Compatibility**：CI 定期对最新 OpenClaw main 和协议版本做兼容性检查。

书中正文只承诺 Book Baseline；兼容性页面记录最新差异。

### 9.2 运行环境

- 默认 Docker Compose/devbox。
- 不要求读者在主机配置 Python。
- API key 使用 `.env.example` 和 secret injection。
- 默认提供 mock provider，避免每个基础实验都产生模型费用。
- 需要真实模型的实验明确标注预计成本。

### 9.3 每章实验交付标准

每章必须包含：

1. 目标和风险边界。
2. 现有源码路径。
3. 增量 patch。
4. 完整运行命令。
5. 预期输出。
6. 正常路径测试。
7. 失败注入。
8. 排障顺序。
9. 生产映射。
10. 机器可读验收报告。

---

## 10. 每章统一写作模板

1. **事故开场**：用真实感场景提出问题。
2. **一句话判断**：先给读者方向。
3. **直觉模型**：用类比讲清概念。
4. **严格定义**：给出状态、边界和不变量。
5. **源码考古**：确认现有实现。
6. **架构设计**：说明本章增量。
7. **动手实现**：逐步修改。
8. **故障实验**：主动把它弄坏。
9. **证据与验收**：给出日志、trace、测试和报告。
10. **生产映射**：说明何时适用、何时不要使用。
11. **反模式**：列出最常见误用。
12. **本章结论**：限制在三条以内。

避免：

- 用“企业级”“生产就绪”代替证据。
- 把设计草图写成已有能力。
- 用完整思维链作为可观测性目标。
- 给出无环境说明的性能数字。
- 只有配置片段，没有验证命令。

---

## 11. 图表体系

全书图表不采用大量泛化方框图，而使用能回答具体问题的图：

- C4 Context/Container 图：组件与信任边界。
- Sequence Diagram：认证、审批、执行、恢复。
- State Machine：动作和权限生命周期。
- Data Lineage：Memory 与证据来源。
- Threat Model：攻击入口、资产和缓解。
- Queue/Lane 图：容量和 backpressure。
- Trace Waterfall：模型、检索、工具和重试延迟。
- Decision Table：框架、协议与架构取舍。

每张图必须能回答一个明确问题，不能只做装饰。

---

## 12. 前沿资料基线

### 12.1 OpenClaw

- 原书[固定提交](https://github.com/openclaw/openclaw/commit/e525957b4f99acfb9f57317f62f333760c48a92b)：`e525957b4f99acfb9f57317f62f333760c48a92b`
- 2026-07-28 调研时 [main](https://github.com/openclaw/openclaw/commit/5723d36b46a808f6bc5bf53ff2703c2fcfeb731e)：`5723d36b46a808f6bc5bf53ff2703c2fcfeb731e`
- [Gateway Architecture](https://docs.openclaw.ai/concepts/architecture) 仍把 Gateway 定位为控制面。
- [Security](https://docs.openclaw.ai/gateway/security) 明确采用单可信操作者边界，而不是敌对多租户边界。
- [VISION.md](https://github.com/openclaw/openclaw/blob/main/VISION.md) 强调安全默认值、务实 MCP 支持，并不鼓励把 manager-of-managers 作为默认架构。

### 12.2 协议

- [MCP Authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)：OAuth 2.1、Protected Resource Metadata、audience binding、禁止 token passthrough。
- [MCP 2026-07-28 Release Candidate](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)：stateless core、Extensions、Tasks、MCP Apps、授权加强。定稿状态需在书稿冻结时再次验证。
- [A2A 1.0](https://a2a-protocol.org/latest/specification)：独立 Agent 系统的能力发现、任务和 artifact 交换。
- [RFC 8693](https://www.ietf.org/rfc/rfc8693.html)：OAuth 2.0 Token Exchange，区分 impersonation 与 delegation。
- 2026 年 Agent Identity 相关 IETF 草案仅作为前沿讨论，不写成正式标准。

### 12.3 安全

- [OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/)。
- [OWASP Agentic Skills Top 10](https://owasp.org/www-project-agentic-skills-top-10/)。
- [NIST AI Agent Standards Initiative](https://www.nist.gov/artificial-intelligence/ai-agent-standards-initiative)。
- NIST/CAISI 关于 Agent Security 和 Agent Identity/Authorization 的研究。
- 2026 年 Memory Poisoning 研究：[Bad Memory](https://arxiv.org/abs/2607.14611)、[When Agents Remember Too Much](https://arxiv.org/abs/2607.06595) 和 [From Untrusted Input to Trusted Memory](https://arxiv.org/abs/2606.04329)。这些是新近预印本，用于提出可检验假设，不直接当作成熟行业结论。

### 12.4 可观测性与评测

- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/)。
- [OpenAI Agents SDK](https://openai.com/index/the-next-evolution-of-the-agents-sdk/)、Responses 与 Evals 作为平台案例。
- [LangGraph durable execution](https://langchain-ai.github.io/langgraph/index.html)、checkpoint、interrupt 和 idempotency 作为工作流案例。

这些资料用于比较和提炼共性，不让全书变成任何一家产品宣传材料。

---

## 13. 技术可信度保障

### 13.1 三层评审

1. **源码评审**：路径、API、配置、版本是否真实。
2. **系统评审**：并发、一致性、重试、安全边界是否成立。
3. **读者评审**：没有项目背景的读者能否复现。

### 13.2 性能实验最小披露

所有性能结论必须公开：

- commit 和配置。
- 模型与版本。
- 硬件和网络。
- 数据集与上下文长度。
- 并发和持续时间。
- TTFT、完整响应延迟、成功率、token 和成本。
- 冷/热缓存状态。
- 原始结果文件。

### 13.3 安全实验边界

- 默认在隔离测试环境运行。
- 恶意 Skill、Memory payload 和故障注入不得进入生产构建。
- 高风险实验提供一键清理与恢复。
- 真实凭证永不进入示例、trace 或验收报告。

---

## 14. 写作与出版节奏

建议总周期：24 周。

### 阶段 1：书籍契约与样章，2 周

交付：

- 最终书名、副标题和读者承诺。
- 完整目录。
- 术语表。
- 第 1 章样章。
- 图表和代码格式规范。

出口条件：

- 目标读者能够复述全书核心主张。
- 编辑和技术评审认可“三状态机 + 三账本 + 证据平面”。

### 阶段 2：实验仓骨架与贯穿案例，4 周

交付：

- OpenClaw 固定基线。
- Docker/devbox。
- 三本账本数据模型。
- Policy Kernel 和 Action Ledger 最小实现。
- CI、测试和报告格式。

出口条件：

- 端到端最小任务可运行。
- 崩溃恢复与幂等实验通过。

### 阶段 3：第一至第三部分，5 周

完成第 1-9 章。

出口条件：

- Context 与 Memory 实验可复现。
- 多 Agent 对比有实际测量数据。

### 阶段 4：第四至第五部分，5 周

完成第 10-15 章。

出口条件：

- delegation、审批、沙箱、供应链和 durable execution 实验通过。

### 阶段 5：第六至第七部分，4 周

完成第 16-20 章。

出口条件：

- Evidence、Eval、SLO、事故响应和终局项目完整联通。

### 阶段 6：全量验证与技术审稿，2 周

- 在干净环境从零运行全部实验。
- 生成章节级验收报告。
- 安全和分布式系统专项审稿。

### 阶段 7：语言、图表和出版精修，2 周

- 删除重复和宣传式表达。
- 统一术语。
- 精修图表、索引、参考文献和附录。

---

## 15. 第一阶段建议立即产出的四项成果

1. **Book Charter**：书名、读者、核心主张、非目标。
2. **Source Manifest**：OpenClaw、MCP、A2A、OTel、OWASP、NIST 和论文版本表。
3. **Capstone ADR**：贯穿项目的架构决策记录。
4. **第 2 章样章**：用“三状态机”验证本书是否真正具有原创识别度。

相比先写第 1 章，优先打磨第 2 章更重要。它是全书最核心的原创理论。如果这一章能够深入浅出、代码可运行、故障实验有说服力，整本书就有了可以被记住和传播的“骨架”。

---

## 16. 最终出版标准

这本书只有同时满足以下条件，才可以使用“生产级”：

- 每章代码在干净环境通过。
- 每个核心主张有源码、标准、论文或实验依据。
- 每个写操作都有权限、幂等、审计和恢复设计。
- 每个性能数字可复现。
- 每个前沿能力明确标注稳定性。
- 每个安全章节包含攻击复现和缓解验证。
- 随书项目通过端到端验收，而不只是单元测试。
- 技术评审可以从证据追溯到结论。

全书希望最终给读者留下的不是“学会一个 Agent 框架”，而是：

> 知道如何把不可预测的智能，装进可预测、可约束、可恢复、可证明的工程系统。
