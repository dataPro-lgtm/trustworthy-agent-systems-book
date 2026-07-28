# 第 2 章 三套状态机：语义、权限与副作用

> 一个计划“看起来合理”，不代表它仍被授权；一次调用“返回超时”，也不代表它没有产生真实副作用。

> 本章代码、测试和验收报告位于独立的
> [trustworthy-agent-systems-labs](https://github.com/dataPro-lgtm/trustworthy-agent-systems-labs/tree/main/labs/chapter-02)
> 仓库。

## 本章状态

| 项目 | 状态 |
|---|---|
| 样章版本 | v0.1 |
| 基线日期 | 2026-07-28 |
| 正常路径 | Docker 实测通过 |
| 故障路径 | 审批后参数篡改实测通过 |
| 幂等路径 | 重试只产生一次副作用，实测通过 |
| 分布式并发 | 本章未实现 |
| OpenClaw 集成 | 后续章节增量实现 |

## 能力真实性表

- `[SRC]` OpenClaw 提供 Gateway、Agent 路由、session 和工具执行入口。
- `[DESIGN]` 三本账本、计划哈希审批和 Evidence Plane 是本书提出的生产设计。
- `[LAB]` 本章实现本地最小闭环，并通过 Docker 测试。
- `[FORECAST]` 分布式 lease、OAuth 委托、工作流补偿将在后续章节实现。

## 1. 事故开场：批准的是 100 元，执行的为什么是 9999 元

设想一个客服 Agent 收到退款请求。

它读取工单后生成计划：

```json
{
  "customerId": "cust-42",
  "amountCents": 10000,
  "currency": "CNY"
}
```

运营人员看到“为客户退款 100 元”，点击批准。

Agent 在等待审批期间重新检索了一次上下文。新的模型调用误读了工单，把金额改成了 `999999` 分。系统仍然保留着一个布尔字段：

```json
{
  "approved": true
}
```

如果执行器只检查 `approved === true`，它就会执行一份从未被批准过的计划。

问题不在于模型“算错了”。真正的问题是系统没有回答：

> 人工批准的究竟是哪一版、哪一组参数？

再看第二种事故。

退款服务已经创建退款，但 HTTP 响应在返回途中丢失。Agent 看到超时，于是自动重试。第二次请求又创建了一笔退款。

问题也不只是“重试策略不够好”，而是系统没有区分：

- 调用是否返回成功。
- 外部副作用是否已经发生。

这两类事故指向同一个根因：

> 生产 Agent 不能只维护聊天状态，它必须分别维护语义、权限和副作用状态。

## 2. 一句话判断

对话可以是模糊的，计划必须是结构化的；审批必须绑定计划版本；副作用必须有独立账本。

## 3. 为什么一个 session 不够

很多 Agent 系统把所有信息都放进 session：

- 用户请求
- 模型计划
- 人工反馈
- 工具调用
- 工具结果
- Memory

这样做适合恢复对话，却不适合承载业务事务。

### 3.1 对话文本不是稳定计划

模型可能：

- 换一种表达方式。
- 增删字段。
- 在压缩后丢失标识符。
- 根据新证据改变计划。
- 在重试时生成不同参数。

自然语言适合交流，不适合作为审批凭证。

### 3.2 session key 不是身份和权限

一个 session key 可以选择对话上下文，但通常不能证明：

- 用户是谁。
- Agent 在代表谁。
- 哪个 scope 被授予。
- 授权是否过期或撤销。
- 人工批准的具体动作是什么。

### 3.3 tool result 不是业务事实

工具调用返回异常，可能出现三种情况：

1. 请求根本没有到达下游。
2. 下游执行失败。
3. 下游执行成功，但响应丢失。

如果系统无法区分三者，就不能安全自动重试。

## 4. 三套状态机

### 4.1 语义状态机

语义状态机回答：

> Agent 当前认为任务是什么？

它包含：

- request ID
- 用户意图
- 结构化计划
- 计划版本
- 证据引用
- 模型和 Prompt 版本
- 不确定性
- 待确认问题

本章最小计划如下：

```json
{
  "requestId": "req-1001",
  "planId": "plan-refund-1001",
  "planVersion": 1,
  "actorId": "agent:support",
  "action": "refund.create",
  "params": {
    "customerId": "cust-42",
    "amountCents": 10000,
    "currency": "CNY"
  },
  "evidenceRefs": [
    "policy:refund-v3",
    "ticket:T-1001"
  ],
  "planDigest": "sha256:..."
}
```

关键不是 JSON，而是 `planDigest`。

任何会影响执行的字段发生变化，都必须改变 digest。

### 4.2 权限状态机

权限状态机回答：

> Agent 当前被允许做什么？

本章审批记录如下：

```json
{
  "approvalId": "approval-1001",
  "subjectId": "user:operator-7",
  "actorId": "agent:support",
  "approvedPlanDigest": "sha256:...",
  "scopes": [
    "refund.create"
  ],
  "expiresAt": "2099-01-01T00:00:00.000Z",
  "revokedAt": null
}
```

执行器不能只检查“存在审批”，还必须验证：

1. 当前计划 digest 与批准 digest 相同。
2. acting agent 与批准 actor 相同。
3. scope 包含当前 action。
4. 审批没有过期。
5. 审批没有撤销。

### 4.3 副作用状态机

副作用状态机回答：

> 现实世界中已经发生了什么？

本章使用：

```text
prepared -> committed
    |
    v
  failed
```

后续章节扩展为：

```text
proposed -> validated -> approved -> prepared -> committed
                                       |             |
                                       v             v
                                     failed      compensating -> compensated
```

副作用账本使用 idempotency key 标识一个逻辑动作。

相同逻辑动作重试时：

- 如果已经 committed，返回之前的结果。
- 如果正在 prepared，进入恢复或对账流程。
- 如果同一个 key 对应不同计划，拒绝并报告冲突。

## 5. 三套状态机必须满足的不变量

### 5.1 审批版本不变量

```text
digest(executable_plan) == approval.approved_plan_digest
```

只要不相等，就必须重新审批。

### 5.2 权限收窄不变量

本章只验证 action scope。完整系统应满足：

```text
effective_capability
= principal_capability
∩ agent_capability
∩ task_capability
∩ resource_capability
```

### 5.3 幂等绑定不变量

```text
one idempotency key -> one plan digest
```

同一个幂等键不能用于两个不同计划。

### 5.4 下游副作用不变量

```text
one logical action -> at most one committed external effect
```

仅在本地记录幂等键还不够。写操作必须把幂等键传递给下游，或者使用可以对账和补偿的业务键。

## 6. 实现思路

本章代码位于：

```text
labs/chapter-02/
├── package.json
├── src/
│   ├── demo.mjs
│   └── trust-engine.mjs
└── test/
    └── trust-engine.test.mjs
```

只使用 Node.js 内置模块，不安装第三方依赖。

### 6.1 稳定序列化

对象 key 顺序不应影响 digest。

```javascript
function canonicalize(value) {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])]),
    );
  }
  return value;
}
```

数组默认保留顺序，因为很多业务数组的顺序具有语义。

对于明确无序的集合，例如 `evidenceRefs` 和 `scopes`，在创建记录时主动排序。

生产系统还必须明确：

- 数字规范化。
- Unicode 规范化。
- 时间格式。
- 缺失值与 `null`。
- decimal 和货币精度。
- schema version。

不要自行发明跨语言签名格式。跨服务场景应使用经过定义的 canonical JSON 或结构化签名规范。

### 6.2 计划 digest

```javascript
export function computePlanDigest(plan) {
  return sha256(stableStringify(planMaterial(plan)));
}
```

`planDigest` 自身不能进入被哈希内容，否则会形成自引用。

### 6.3 审批绑定计划

```javascript
export function approvePlan(input) {
  return {
    approvalId: input.approvalId,
    subjectId: input.subjectId,
    actorId: input.plan.actorId,
    approvedPlanDigest: computePlanDigest(input.plan),
    scopes: [...input.scopes].sort(),
    expiresAt: input.expiresAt,
    revokedAt: null,
  };
}
```

审批页面应展示与 digest 对应的结构化参数，而不是只显示模型生成的一句话摘要。

### 6.4 执行前校验

执行器首先重新计算当前计划 digest：

```javascript
if (currentDigest !== approval.approvedPlanDigest) {
  throw new TrustEngineError(
    "PLAN_DIGEST_MISMATCH",
    "The executable plan differs from the version that was approved.",
  );
}
```

这解决的是审批与执行之间的 TOCTOU：

```text
Time of Check != Time of Use
```

批准发生在时间 T1，执行发生在时间 T2。系统必须证明 T2 使用的仍是 T1 批准的计划。

### 6.5 两层幂等

本章有两层去重：

1. Action Ledger 发现 committed 记录后直接返回。
2. Refund Tool 自身也按 idempotency key 去重。

第二层很重要。

考虑以下时序：

```text
1. 下游退款成功
2. 当前进程崩溃
3. Action Ledger 尚未写入 committed
4. 恢复后再次调用下游
```

只有本地 Action Ledger 无法关闭第 1、2 步之间的崩溃窗口。下游幂等或业务对账仍然必要。

## 7. 本地运行

### 7.1 前置条件

只需要：

- Docker Desktop 或兼容的 Docker Engine
- Docker Compose v2

不需要配置主机 Node.js 或 Python。

### 7.2 检查 Compose

在项目根目录运行：

```bash
docker compose config
```

预期看到：

```text
name: trustworthy-agent-systems
services:
  chapter02:
    image: node:24-alpine
```

项目显式设置 `name`，因为仅由中文目录名推导 Compose project name 时可能出现：

```text
project name must not be empty
```

### 7.3 运行测试

```bash
docker compose run --rm chapter02 npm test
```

本次实测结果：

```text
tests 8
pass 8
fail 0
```

测试覆盖：

1. 不同对象 key 顺序得到相同 digest。
2. 被批准计划可以正常提交。
3. 重试不会产生第二次副作用。
4. 审批后修改金额会被拒绝。
5. 过期审批会被拒绝。
6. 被撤销审批会被拒绝。
7. acting agent 不匹配会被拒绝。
8. scope 不足会被拒绝。

### 7.4 运行演示

```bash
docker compose run --rm chapter02 npm run demo
```

实测输出：

```text
[PASS] first execution state=committed deduplicated=false
[PASS] retry state=committed deduplicated=true
[PASS] downstream effect count=1
[PASS] tampered plan rejected code=PLAN_DIGEST_MISMATCH
[REPORT] passed=true
```

机器可读报告：

```text
reports/chapter-02-latest.json
```

## 8. 逐步理解实验

### 8.1 第一次执行

系统依次完成：

1. 重新计算 plan digest。
2. 验证审批绑定。
3. 验证 actor、scope、expiry 和 revocation。
4. 生成 idempotency key。
5. Action Ledger 写入 `prepared`。
6. Refund Tool 创建 `refund-1`。
7. Action Ledger 写入 `committed`。

输出：

```text
deduplicated=false
```

表示这次确实执行了工具。

### 8.2 相同计划重试

执行器使用相同计划和审批重新计算出相同 idempotency key。

Action Ledger 找到 committed 记录，直接返回原结果：

```text
deduplicated=true
```

下游副作用计数保持：

```text
1
```

### 8.3 审批后修改金额

演示把：

```json
"amountCents": 10000
```

改为：

```json
"amountCents": 999999
```

虽然旧审批仍然存在，但当前计划 digest 已改变。

系统返回：

```text
PLAN_DIGEST_MISMATCH
```

工具没有被调用。

这说明审批系统真正批准的是具体计划，而不是一个与执行内容脱钩的布尔值。

## 9. 本章实现刻意没有解决什么

本章代码用于证明不变量，不是可直接部署的退款系统。

### 9.1 没有并发事务

`JsonFileStore` 使用临时文件和 rename 提供单次原子替换，但没有跨进程锁、数据库事务或唯一约束。

两个并发进程仍可能同时看到“记录不存在”。

生产实现应使用：

- 数据库唯一约束。
- compare-and-set。
- 事务。
- lease。
- durable queue。

### 9.2 没有真实身份

`subjectId` 和 `actorId` 是字符串。

本章没有证明：

- 人类用户已经通过认证。
- Agent 进程拥有可信 workload identity。
- 审批记录不可伪造。

第 10 章将引入人、Agent 与工具服务的身份链和短期委托凭证。

### 9.3 没有工作流恢复

如果系统停留在 `prepared`，当前实现不会自动：

- 查询下游真实状态。
- 继续提交。
- 标记失败。
- 发起补偿。

第 13 章将实现 checkpoint、lease、reconciliation 和 compensation。

### 9.4 没有真正的 Evidence Plane

本章已经产生关联 ID，但尚未接入 trace 和审计存储。

第 16 章将把 request、plan、approval、action 和 tool result 连接成证据图。

## 10. 与 OpenClaw 的关系

OpenClaw 可以继续负责：

- 渠道接入。
- Gateway 认证和路由。
- Agent session。
- 模型调用。
- Plugin、Hook 和 MCP 集成。

三本账本不应被硬塞进聊天 transcript。

推荐边界：

```mermaid
sequenceDiagram
    participant User
    participant Gateway as OpenClaw Gateway
    participant Agent
    participant Kernel as Policy Kernel
    participant Executor as Durable Executor
    participant Tool

    User->>Gateway: 退款请求
    Gateway->>Agent: 路由到 support agent
    Agent->>Kernel: 结构化候选计划
    Kernel-->>User: 请求审批具体参数
    User->>Kernel: 批准 plan digest
    Kernel->>Executor: 已验证计划
    Executor->>Tool: idempotency key + params
    Tool-->>Executor: committed result
    Executor-->>Gateway: 可审计结果
    Gateway-->>User: 退款完成
```

OpenClaw session 用于恢复“我们正在讨论什么”；Action Ledger 用于确定“钱是否已经退了”。

## 11. 生产落地映射

| 本章对象 | 生产实现候选 |
|---|---|
| Plan | Versioned JSON Schema + canonical digest |
| Approval | 审批服务、签名事件或受控数据库记录 |
| Authority Ledger | IAM/Policy DB/append-only authorization log |
| Action Ledger | PostgreSQL/工作流引擎/业务事务表 |
| Idempotency key | 唯一索引 + 下游 API idempotency |
| Evidence references | 可追溯业务 ID，不直接复制敏感原文 |
| Tool | MCP Server、内部 API 或受控执行器 |

生产数据库至少需要：

```sql
create unique index action_ledger_idempotency_uq
on action_ledger(idempotency_key);
```

并验证：

```text
同一个 idempotency_key 的 plan_digest 不得变化
```

## 12. 排障顺序

### 12.1 `project name must not be empty`

原因：

Compose 无法从当前目录名生成合法 project name。

处理：

确认实验仓根目录 `compose.yaml` 包含：

```yaml
name: trustworthy-agent-systems
```

### 12.2 无法拉取 `node:24-alpine`

依次检查：

1. Docker daemon 是否运行。
2. 是否可以访问镜像仓库。
3. 企业代理配置。
4. 本地是否已有兼容 Node 镜像。

### 12.3 测试通过但 demo 失败

检查：

1. 根目录是否可写。
2. `reports/` 是否可以创建。
3. `.lab-data/` 是否被其他进程占用。
4. 是否从项目根目录执行 Compose。

### 12.4 `PLAN_DIGEST_MISMATCH`

这通常不是需要“修复”的程序异常，而是安全拒绝。

检查：

1. 计划是否在审批后改变。
2. canonicalization 版本是否一致。
3. schema version 是否一致。
4. 审批服务和执行器是否使用相同字段集合。

如果计划确实改变，应创建新版本并重新审批，不能复用旧批准。

## 13. 验收结果

本章于 2026-07-28 使用 Docker Compose 和 `node:24-alpine` 实测：

| 验收项 | 结果 |
|---|---|
| Compose 配置解析 | 通过 |
| 单元测试 | 8/8 通过 |
| 第一次执行 | committed |
| 相同动作重试 | deduplicated |
| 下游副作用数量 | 1 |
| 审批后修改金额 | 被拒绝 |
| 错误代码 | `PLAN_DIGEST_MISMATCH` |
| 机器可读报告 | `passed=true` |

未验证：

- 多进程并发
- 数据库事务
- 崩溃恢复
- 真实 OAuth 身份
- OpenClaw 运行时集成
- 分布式 trace

本章不能据此宣称完整系统已经生产就绪。

## 14. 进一步练习

1. 给审批增加 `revokedAt`，验证撤销后不能执行。
2. 给计划增加 `schemaVersion`，验证不同版本不能共享审批。
3. 在工具执行成功、Action Ledger commit 前主动退出进程。
4. 恢复后查询下游 effect store，并完成 reconciliation。
5. 为金额超过 500 元的计划增加双人审批。
6. 将 `refund.create` 拆成 `refund.prepare` 和 `refund.commit`。
7. 让一个子 Agent 尝试使用父 Agent 未拥有的 scope。

## 15. 本章结论

1. 对话状态、权限状态和副作用状态必须分离。
2. 人工审批必须绑定具体计划 digest，而不是模糊意图或布尔标志。
3. 安全重试需要 Action Ledger 和下游幂等共同完成。

下一章将进一步解决一个现实问题：如何从快速变化的源码和文档中判断某项能力究竟已经实现、需要扩展，还是仍处于路线图阶段。
