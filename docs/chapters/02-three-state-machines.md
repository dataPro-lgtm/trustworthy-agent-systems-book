# 第 2 章 三套状态机：把“想做、能做、做过”分开

> Agent 真正危险的时刻，不是它答错一句话，而是它拿着昨天的授权，执行了今天的计划；或者外部动作已经成功，它却因为没收到回包又做了一遍。

本章配套代码位于独立的
[Chapter 02 实验目录](https://github.com/dataPro-lgtm/trustworthy-agent-systems-labs/tree/main/labs/chapter-02)。
正文中的 `[SRC]`、`[DESIGN]`、`[LAB]` 分别表示已经核对的源码事实、本书提出的工程设计和已经运行的随书实验。三者故意分开，避免把“应该有”写成“已经有”。

## 2.1 先看事故：批准 100 元，为什么可能退了 9999.99 元

假设客服 Agent 接到一张退款工单。模型读完工单，给出候选计划：

| 字段 | 值 |
|---|---|
| 业务操作 | 为订单 `O-2026-042` 创建退款 |
| 客户 | `cust-42` |
| 金额 | `10000` 分，即 100 元 |
| 币种 | `CNY` |
| 执行者 | `agent:support` |

运营人员看到这几项，点了“批准”。审批完成后，Agent 又检索了一次上下文。新召回的文档里有一笔 9999.99 元的历史订单，模型把它错当成当前退款金额，重新生成了计划。

如果系统只保存一个 `approved=true`，麻烦就来了。布尔值只能证明“有人点过批准”，证明不了他批准的是哪一版计划。计划已经换了，授权却还黏在会话上。执行器看见 `true`，照样把钱退了出去。

这不是一句“模型幻觉”就能糊弄过去的事故。真正的工程缺陷是：

> 系统把“计划是什么”和“这个计划是否获准”揉成了一团，却没有保存二者之间可验证的绑定关系。

再看同一笔退款的另一种故障。退款服务已经扣账成功，但 HTTP 响应在返回途中丢了。Agent 只看见超时，于是自动重试。如果下游没有幂等保护，客户会收到两笔退款。

这一次模型甚至什么都没做错。故障来自系统把两件事混为一谈：

- 我有没有收到成功响应；
- 现实世界里的退款有没有发生。

老系统最爱在这种地方“凭经验补一刀”：超时就重试，报错就回滚，日志里有 `200` 就算成功。单机小程序可能撑得住，到了跨服务、跨网络、带人工审批的 Agent 系统，这些经验大多不够用。网络会丢包，进程会在任意一行代码后崩溃，策略会在等待审批期间升级，用户也会撤销授权。你若只保留一份 session，迟早会把“想做”“能做”和“做过”搅成一锅粥。

## 2.2 不要先怪模型：这是一个状态所有权问题

对话式应用通常从 session 起步。用户消息、模型回复、工具结果和少量 Memory 全塞进去，开发快，演示也顺。但 session 适合恢复谈话，不适合充当交易系统。

原因并不玄乎：不同状态回答的是不同问题，变化速度和责任主体也不同。

| 状态 | 它回答什么 | 谁可以改变 | 典型持久化位置 |
|---|---|---|---|
| 对话状态 | 双方说过什么 | 用户、模型、系统 | session / transcript |
| 语义状态 | 系统当前打算做什么 | 规划器提出，校验器确认 | Semantic Ledger |
| 权限状态 | 现在允许谁对什么做什么 | IAM、策略、审批人 | Authority Ledger |
| 副作用状态 | 真实动作进行到哪一步 | 确定性执行器、下游系统 | Action Ledger |
| 业务状态 | 订单、余额、工单现在是什么 | 业务系统 | 业务数据库 |
| 证据状态 | 结论和动作依据什么 | 各控制点追加 | Evidence Plane |

把它们分开，不是为了多建几张表，而是为了明确所有权。模型可以提出候选退款计划，但不能自己宣布“计划已获授权”；审批系统可以签发授权，但不能假装退款已经完成；HTTP 客户端可以报告超时，却无权断言业务动作失败。

这一章先抓住最要命的三类状态：

1. **语义状态机**：Agent 当前认为应该做什么。
2. **权限状态机**：Agent 此刻被允许做什么。
3. **副作用状态机**：现实世界中已经发生了什么。

本书把三套状态机的持久记录分别称为 Semantic Ledger、Authority Ledger 和 Action Ledger。这里的 Ledger 不一定是区块链，也不要求只能追加；它首先是一份有明确主键、版本、转换规则和证据引用的权威记录。

![图 2-1 三套状态机在提交守卫处汇合](/diagrams/chapter-02/three-state-machines.svg)

*图 2-1　三套状态机各管一摊，只有提交守卫同时验证三者，真实副作用才允许发生。*

## 2.3 第一套状态机：系统到底想做什么

模型输出的自然语言不能直接成为可执行计划。“帮客户退一下款”对人足够，对机器远远不够。至少还缺金额、币种、订单、收款对象、原因、证据和策略版本。

一个可执行候选计划可以写成：

```json
{
  "operationId": "refund:order-O-2026-042",
  "planId": "plan-refund-1001",
  "planVersion": 7,
  "actorId": "agent:support",
  "action": "refund.create",
  "params": {
    "customerId": "cust-42",
    "amountCents": 10000,
    "currency": "CNY"
  },
  "evidenceRefs": ["ticket:T-1001", "policy:refund-v3"]
}
```

这里有三个容易被忽略的细节。

第一，`operationId` 表示稳定的业务意图——“为订单 O-2026-042 办理这次退款”。模型重试、服务重启、计划版本升级，都不应该悄悄生成新的业务意图。

第二，`planVersion` 表示计划的演化。版本 7 和版本 8 可以属于同一业务操作，但参数不同就是两份不同的候选计划。

第三，金额使用最小货币单位 `amountCents`，不用浮点数表示 100.00。钱、比例、时间和时区都应该在进入执行面之前消除歧义。

语义状态机至少要区分：

```text
intent_captured
      |
      v
plan_proposed -> plan_validated -> ready_for_commit
      |                |
      +-----------> superseded
```

`plan_proposed` 只是模型意见。进入 `plan_validated`，意味着确定性校验已经检查 schema、类型、金额边界、资源存在性和业务前置条件。计划被修改后，旧版本进入 `superseded`，不能继续借用原来的审批。

### 2.3.1 计划摘要不是随手做个 JSON 哈希

为了把审批绑定到精确计划，我们需要计算 `planDigest`：

```text
planDigest = SHA-256(canonicalize(executablePlan))
```

难点在 `canonicalize`，不在 SHA-256。普通 JSON 对象的键顺序没有业务含义，数组顺序却可能有；`1`、`1.0`、`1e0` 在某些领域等价，在另一些签名协议里不等价；Unicode 也可能出现视觉相同、编码不同的字符串。

[RFC 8785 JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785.html) 给出了可互操作的 JSON 规范化方法，包括属性排序、数值序列化和字符串处理。[DESIGN] 生产系统不要自己写一个“差不多能用”的排序器然后拿去做跨语言签名。要么采用经过测试的 JCS 实现，要么定义自己的严格编码协议并冻结测试向量。

本章实验为了让核心逻辑看得见，只递归排序对象键；它不是完整 RFC 8785 实现。[LAB] 这个边界必须写在代码旁边，否则演示代码很容易被复制进生产。

还有一条更实用的规矩：只把**真正影响执行**的字段放进摘要材料。模型温度、界面文案、展示顺序一般不该改变授权；金额、收款人、目标资源、动作类型、约束条件和执行主体必须改变摘要。否则一次无关的 UI 修改会逼用户重新审批，或者更糟——真正关键的参数变化却不触发重审。

## 2.4 第二套状态机：系统此刻允许做什么

权限状态不是 session 属性，也不是一张永不过期的“用户同意书”。它随策略、身份、资源和时间变化。

一份可执行审批，不该只保存 `approved=true`，而应是一份结构化的授权见证：

| 字段 | 含义 | 为什么必须有 |
|---|---|---|
| `subjectId` | 发起授权的人类主体 | 追溯“谁授权” |
| `actorId` | 实际执行的 Agent | 防止授权被另一个 Agent 借用 |
| `operationId` | 允许推进的逻辑操作 | 把恢复重试与新动作分开 |
| `approvedPlanDigest` | 获批计划摘要 | 防止批准后换参数 |
| `resource` | 目标订单、账户或租户 | 防止跨资源挪用 |
| `scopes` | 允许的动作集合 | 满足最小权限 |
| `authorityEpoch` | 权限版本/撤销纪元 | 检测审批后的授权变化 |
| `expiresAt` | 有效期 | 避免陈旧授权长期漂浮 |
| `allowedUses` | 一次或有限次使用 | 控制重放 |
| `policyRevision` | 决策时的策略版本 | 支持复核和解释 |

把这份记录理解成“授权见证”比“审批结果”更准确。审批人不是替 Agent 点一个永久开关，而是在特定上下文里证明：**我看过这份结构化动作，目前同意这个 actor 对这个 resource 执行一次。**

权限状态机通常比 `pending -> approved` 更丰富：

```text
pending -> allowed -> consumed
   |          |  \
   |          |   +-> revoked
   |          +----> expired
   +-> denied
   +-> expired
```

生产实现还要处理并发点击。两个审批渠道同时回答时，必须“first answer wins”，不能后来的 `allow` 覆盖先到的 `deny`。一次性批准的消费也应原子化：只有一个执行者能把 `allowed` 转成 `consumed`。

### 2.4.1 人工审批不是弹窗，是一个分布式协议

很多团队做 Human-in-the-loop，只在界面上加一个“批准”按钮。按钮容易，协议难。完整流程至少包含：

1. 生成并校验结构化计划；
2. 冻结计划摘要和授权上下文；
3. 向审批人展示真实执行对象，而不是模型润色过的一句话；
4. 持久化审批决定；
5. 等待期间允许撤销、过期和策略升级；
6. 提交前重新读取最新权限状态；
7. 原子消费一次性批准；
8. 将审批见证、策略版本和执行回执连成证据链。

审批界面如果只显示“退款合理，是否批准？”，基本等于没审。人应该看到金额、币种、订单、客户、目标系统、风险提示和证据来源。模型摘要可以辅助理解，但不能替代结构化执行对象。

## 2.5 真正的闸门在提交前，不在计划生成后

候选计划通过策略检查时，离真实执行可能还有几十秒，甚至几小时。这段等待里，用户可能撤销授权，角色可能被移除，资源可能换了所有者，策略也可能升级。

因此，授权检查不能只做在规划阶段。它必须在不可逆副作用之前再做一次。本书称这个位置为 **Commit Guard，提交守卫**。

允许提交的条件可以压缩成一条工程不变量：

```text
commitAllowed =
  planIsCurrent
  AND approvalIsBound
  AND authorityIsFresh
  AND authorizationIsCausallyPrior
  AND effectIsStillEligible
  AND idempotencyIsCompatible
```

逐项翻成人话：

- 当前执行的就是获批版本，不是后来悄悄改过的计划；
- subject、actor、scope、resource、operation 全部绑定；
- 审批没有过期、撤销，权限纪元没有变化；
- 授权决定在逻辑上早于执行提交，不能事后补票；
- 订单仍可退款、额度仍够、业务前置条件没有失效；
- 同一逻辑操作没有被另一个请求指纹占用。

2026 年 7 月公开的预印本
[Temporary Authority, Permanent Effects](https://arxiv.org/abs/2607.10487)
把这一类问题概括为 commit-time authorization，并提出 freshness、causal priority、effect binding 和 commit eligibility 等条件。[PAPER] 论文使用的是受控失效压力测试，不是线上事故普查，因此它能支持“这个失效模式可重复触发”，不能被夸大成“行业里有多少系统一定存在此漏洞”。

![图 2-2 提交时授权，而不是规划时授权](/diagrams/chapter-02/commit-time-authorization.svg)

*图 2-2　计划通过校验和审批之后仍可能变陈旧。提交守卫必须读取最新 Authority Ledger，并把批准、计划、策略和副作用记录绑定在一起。*

这也是本章第一个重要洞见：

> 授权不是计划的静态标签，而是提交瞬间必须重新成立的一组事实。

在高风险系统里，可以把授权见证看成一种“短租约”：它有明确对象、用途、期限和使用次数。租约到期不代表计划错误，只代表这份计划现在不能执行，需要重新取得权限。

## 2.6 第三套状态机：现实世界到底发生了什么

到了副作用层，最忌讳用 HTTP 状态码替代业务事实。

一次跨网络调用至少有三个观察位置：

1. 客户端把请求发出去了；
2. 服务端提交了业务动作；
3. 客户端收到了响应。

这三件事不是原子事件。进程可以在任意两步之间崩溃，网络也可以让第 2 步已经发生、第 3 步永远不到达。

所以 Action Ledger 需要独立状态：

```text
absent -> prepared -> committed
             |           |
             v           v
          unknown     returned
             |
             +-> reconciling -> committed / failed
```

`prepared` 表示系统已经取得执行所有权并记录请求指纹，但还没有可靠证据证明下游完成。`unknown` 不是失败，而是“结果不确定”；此时正确动作是带同一幂等键重试，或者按业务键查询下游，不能拍脑袋再创建一次。

### 2.6.1 四个崩溃窗口

![图 2-3 外部副作用调用的四个崩溃窗口](/diagrams/chapter-02/crash-windows.svg)

*图 2-3　越过外部提交点后，本地“回滚”已经不能抹掉真实副作用。恢复策略必须根据崩溃窗口选择安全重试、去重、查询或对账。*

| 窗口 | 崩溃位置 | 可确认事实 | 正确恢复 |
|---|---|---|---|
| A | `prepared` 之后、调用下游之前 | 下游尚未调用 | 使用同一 key 安全发起 |
| B | 请求发出后、响应未知 | 可能成功，也可能失败 | 先按同一 key 重放或查询，不能猜 |
| C | 下游成功后、本地 `commit` 前 | 真实副作用已发生 | 下游幂等去重，取得原回执后补记 |
| D | 本地 `commit` 后、响应上游前 | 本地已有最终证据 | 直接重放已提交结果 |

传统数据库事务救不了窗口 C。你的本地数据库可以回滚，但它不能让外部支付、邮件、工单、云资源或机械动作自动消失。除非下游和本地库处于同一个事务域，否则“调用工具 + 更新本地状态”就是双写问题。

[AWS Transactional Outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) 通过把业务更新和待发送事件放在同一本地事务里，解决“写库成功、发消息失败”的一类双写；但消息仍可能重复，消费者仍需幂等。[Temporal 的架构说明](https://github.com/temporalio/temporal/blob/main/docs/architecture/README.md) 也明确把 Activity 的幂等性或禁用重试交给应用设计。持久化工作流能保证流程继续跑，不会凭空把外部世界变成 exactly-once。

## 2.7 幂等最容易写对代码、想错语义

先把两个概念拆开：

- **幂等键**回答：这是哪一个逻辑业务操作？
- **请求指纹**回答：这次提交的执行内容是什么？

同一逻辑操作应使用稳定的 `operationId` 派生幂等键；计划参数规范化后得到 `requestFingerprint`。服务端保存二者绑定关系。

| 再次收到的请求 | 服务端行为 |
|---|---|
| 同 key、同 fingerprint、已提交 | 返回原结果 |
| 同 key、同 fingerprint、状态未知 | 恢复、查询或以同 key 重放 |
| 同 key、不同 fingerprint | 报 `IDEMPOTENCY_CONFLICT` |
| 不同 key、相同 fingerprint | 视为新的业务意图，可能再次执行 |

这里有一个很反直觉、却极关键的坑：**不能把 `planDigest` 直接塞进幂等键。**

如果键由计划摘要派生，金额从 100 元改成 9999.99 元时，摘要变了，键也跟着变。服务端看到的是两个新键，反而无法识别“同一笔业务操作被换了参数”。正确做法是让 key 稳定、fingerprint 可变；同键异参才能被撞出来。

本章实验最初就犯了这个错误：`idempotencyKey` 同时包含 `requestId`、`planDigest` 和 `approvalId`。代码看起来很“安全”，实际绕开了冲突检测。本次重写已经改成：

```text
idempotencyKey    = hash(operationId, actorId, action)
requestFingerprint = planDigest
```

这不是咬文嚼字，而是业务语义。一个标识身份，一个描述内容。身份证号码不能随着今天穿什么衣服而变化。

[RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html) 定义了 HTTP 方法的幂等语义，但 `POST` 默认并不会替你的业务自动去重。IETF 曾推进 `Idempotency-Key` 请求头草案；截至本章基线日，该草案已经过期归档，因此这里只把它当作协议设计参考，不写成正式标准。[AWS Builders’ Library](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/) 对 caller request identifier、迟到请求以及“同一 key、不同意图”的处理有很实用的讨论。

### 2.7.1 幂等不等于 exactly-once

“只执行一次”通常混合了三层保证：

1. 客户端只发一次；
2. 服务端只处理一次；
3. 业务效果只发生一次。

第一层在网络重试下很难维持；第二层可借助唯一约束、请求记录和状态机逼近；第三层取决于下游是否接受幂等键、是否有稳定业务主键，以及失败时能否查询或补偿。

工程上更诚实的说法是：

> 传输可以 at-least-once，处理依靠去重，业务效果依靠幂等键、唯一约束、对账和补偿共同收敛。

“Exactly-once”如果不写清作用域，基本没有信息量。

## 2.8 一次可靠执行，顺序不能乱

把前三节合起来，一次高风险工具调用应按下面的顺序推进：

1. 规划器提出结构化候选计划；
2. 确定性内核做 schema、金额、资源和策略检查；
3. 计算计划摘要，持久化待审对象；
4. 人工或自动策略签发绑定式授权见证；
5. 执行器在提交前重新读取权限、策略和业务状态；
6. Action Ledger 以幂等键取得执行所有权并写入 `prepared`；
7. 调用下游时透传同一幂等键；
8. 保存下游回执，Action Ledger 转入 `committed`；
9. 上游超时重试时，返回已有结果或进入对账；
10. Evidence Plane 串起计划、策略、审批、动作和回执。

顺序错一处，保证就会漏一块。

例如先调下游、后写 `prepared`，进程在中间崩溃后，本地连“可能做过”都不知道；先消费批准、后记录 operation，则崩溃后无法判断这次批准是否可以用于恢复；先查权限、等待几分钟再执行，则检查结果可能已经陈旧。

## 2.9 数据库不是配角：不变量要落成约束

内存里的 `if` 只能管住当前进程。生产环境有多副本、并发重试和故障转移，关键不变量必须下沉到共享持久层。

Action Ledger 的最小关系模型可以是：

```sql
CREATE TABLE action_ledger (
  tenant_id            text        NOT NULL,
  idempotency_key      text        NOT NULL,
  operation_id         text        NOT NULL,
  request_fingerprint  text        NOT NULL,
  state                text        NOT NULL,
  owner_token          text,
  downstream_receipt   jsonb,
  created_at           timestamptz NOT NULL,
  committed_at         timestamptz,
  PRIMARY KEY (tenant_id, idempotency_key),
  CHECK (state IN ('prepared', 'unknown', 'committed', 'failed'))
);
```

主键保证同一租户内只有一条 key 记录，但还不够。执行者应通过条件更新或序列化事务取得 owner token；状态转换必须带旧状态条件；并发冲突应失败并重读，而不是无条件覆盖。

[PostgreSQL 唯一约束](https://www.postgresql.org/docs/18/ddl-constraints.html) 能建立 key 的排他性，[Serializable 隔离级别](https://www.postgresql.org/docs/current/sql-set-transaction.html) 能阻止一部分并发异常，但应用仍要处理序列化失败和重试。数据库提供的是机制，不会替你定义“同一业务操作”。

Authority Ledger 同样需要条件更新：

```text
UPDATE approvals
SET state = 'consumed', consumed_by = :operation_id
WHERE approval_id = :id
  AND state = 'allowed'
  AND expires_at > now()
  AND authority_epoch = :current_epoch;
```

受影响行数为 1 才算取得许可。为 0 时不能“先执行再补日志”，而应重新读取原因：已消费、已撤销、已过期，还是权限纪元改变。

## 2.10 OpenClaw 源码里已经有什么，还缺什么

本节以 OpenClaw `main` 的固定提交
[`1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5`](https://github.com/openclaw/openclaw/commit/1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5)
为兼容性基线，不拿浮动的 `main` 讲故事。

当前源码已经有一批值得认真看的执行安全原语：

| 能力 | 源码事实 | 本章判断 |
|---|---|---|
| 审批持久化 | [`operator-approval-store.ts`](https://github.com/openclaw/openclaw/blob/1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5/src/gateway/operator-approval-store.ts) 使用持久存储维护 pending、允许、拒绝和过期，并用条件更新实现先到答案生效 | `[SRC]` 已有 Authority Ledger 的关键雏形 |
| 一次批准消费 | 同一文件提供 allow-once 的原子消费路径 | `[SRC]` 比简单布尔审批完整得多 |
| 命令绑定 | [`system-run-approval-binding.ts`](https://github.com/openclaw/openclaw/blob/1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5/src/infra/system-run-approval-binding.ts) 绑定 argv、cwd、agent、session 和环境摘要 | `[SRC]` 已经在防“批准 A、执行 B” |
| 策略快照 | [`exec-approval-policy-snapshot.ts`](https://github.com/openclaw/openclaw/blob/1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5/src/infra/exec-approval-policy-snapshot.ts) 规范化执行策略快照 | `[SRC]` 支持复核审批时的策略上下文 |
| 并发竞态处理 | [`bash-tools.exec-approval-request.ts`](https://github.com/openclaw/openclaw/blob/1153ef4c4de1d8390ef62f0c9a8d980a8eac18c5/src/agents/bash-tools.exec-approval-request.ts) 使用两阶段注册，避免快速审批和等待者注册竞态 | `[SRC]` 说明审批本质是并发协议 |
| Gateway 去重 | Gateway 共享状态与 inflight 方法支持在途请求合并和结果重放 | `[SRC]` 是请求层去重原语 |

但不能顺手把这些能力写成“OpenClaw 已经实现通用业务 Action Ledger”。命令审批、Gateway 请求去重和退款业务的 exactly-once 不是一回事。下面这张边界表要记牢：

| 层次 | 当前状态 |
|---|---|
| OpenClaw 执行审批、绑定、一次消费和请求去重 | 已核对源码 `[SRC]` |
| 面向任意业务工具的 Semantic / Authority / Action Ledger 统一协议 | 本书设计 `[DESIGN]` |
| JSON 文件版退款闭环、12 个测试和崩溃注入 | 随书实验 `[LAB]` |
| 多节点 lease、数据库并发、真实支付系统对账 | 本章未验证 |

这张表的价值不只是严谨。做架构最怕把几个局部原语脑补成端到端保证。源码里有 approval store，不代表你的业务资源绑定正确；工作流能恢复，不代表外部副作用 exactly-once；有审计日志，也不代表证据链防篡改或覆盖所有提交点。

## 2.11 随书实验：亲手撞一次窗口 C

实验使用 Node.js 标准库和 JSON 文件，把控制逻辑压到最小，读者只需要 Docker：

```bash
git clone https://github.com/dataPro-lgtm/trustworthy-agent-systems-labs.git
cd trustworthy-agent-systems-labs
docker compose config
docker compose run --rm chapter02 npm test
docker compose run --rm chapter02 npm run demo
```

截至本章验收，测试摘要为：

```text
tests 12
pass 12
fail 0
```

这 12 个测试不是为了凑覆盖率，而是逐个证明或击穿不变量：

| 测试组 | 注入条件 | 期望结果 |
|---|---|---|
| 计划绑定 | 审批后把 100 元改成 9999.99 元 | `PLAN_DIGEST_MISMATCH` |
| 权限有效性 | 过期、撤销、actor 不符、scope 不足 | 全部拒绝 |
| 提交时授权 | epoch 从 7 升到 8，或调用方没提供最新权限上下文 | `AUTHORITY_STALE` / `AUTHORITY_CONTEXT_REQUIRED` |
| 正常重试 | 同 key、同指纹再次提交 | 返回原退款，不新增副作用 |
| 窗口 C | 下游退款成功后、本地 commit 前崩溃 | 恢复时下游去重，副作用仍为 1 |
| 同键异参 | 同 operationId 换金额并取得新审批 | `IDEMPOTENCY_CONFLICT` |

窗口 C 的实验最值得单步跟。第一次执行时，下游已经写入退款记录，随后故障注入器抛出 `SIMULATED_CRASH_AFTER_TOOL_SUCCESS`，Action Ledger 仍停在 `prepared`。第二次执行沿用同一个幂等键；下游认出原请求，返回同一笔退款并标记 `toolDeduplicated=true`；执行器拿到回执后补记 `committed`。

读者应该看到的不是“重试成功”，而是下面这条证据链：

```text
prepared
-> downstream effect refund-2
-> local crash
-> retry with same idempotency key
-> downstream replay refund-2
-> committed
```

实验的诚实边界也要说清：JSON 文件存储不支持多进程并发，递归排序不是完整 JCS，审批消费没有模拟跨节点事务，退款服务是本地 mock。它验证的是状态语义和关键失败窗口，不是生产数据库吞吐量，更不是金融系统认证。

## 2.12 故障排查：先问哪本账出了问题

线上碰到 Agent “行为不对”，不要一上来翻 Prompt。先按三套状态机排：

| 症状 | 优先查看 | 关键问题 |
|---|---|---|
| 批准内容与执行参数不同 | Semantic + Authority | digest 是否一致，计划是否被 supersede |
| 明明撤权仍执行 | Authority | 提交时是否重读，epoch 是否变化 |
| 超时后重复扣款 | Action + 下游 | 是否复用 key，下游是否保存结果 |
| 一直卡在 prepared | Action | owner 是否失联，结果能否按业务键查询 |
| 审批人看不懂执行内容 | Semantic + UI evidence | 是否展示结构化对象和差异 |
| 日志显示成功、业务系统没有记录 | Action + business state | 本地 committed 的证据是什么 |
| 两个副本都声称拥有执行权 | Action | 唯一约束、条件更新或 lease 是否缺失 |

一个很实用的现场原则是：**先确定事实，再决定重试。**
收到超时不等于失败；看到 `prepared` 不等于没有执行；本地有 `committed` 也不代表下游业务记录永远存在。高价值动作要有对账接口，能用业务主键查到最终状态和回执。

## 2.13 从三本账到一个证据平面

三本账解决各自的权威状态，Evidence Plane 负责把它们串起来。一次动作至少应能追溯：

```text
user request
  -> planId / planVersion / planDigest
  -> evidenceRefs
  -> policyRevision / decisionId
  -> approvalId / subject / actor / authorityEpoch
  -> operationId / idempotencyKey / requestFingerprint
  -> downstreamReceipt
  -> compensation or reconciliation record
```

[OPA Decision Logs](https://www.openpolicyagent.org/docs/management-decision-logs) 中的 decision ID、策略 bundle revision、输入和结果，是策略证据设计的好参考。[Google Zanzibar 论文](https://www.usenix.org/conference/atc19/presentation/pang) 则提醒我们，授权系统不仅要快，还要处理权限变更的因果顺序和外部一致性。

不要把模型隐藏思维链当审计证据。生产复盘需要的是输入引用、结构化计划、策略决策、审批见证、状态转换和下游回执。它们可验证、可保留、可脱敏，也能在不暴露模型内部推理的前提下解释“为什么允许这次动作”。

## 2.14 这一章真正要带走的六条硬规矩

第一，**模型只能提案，不能给自己授权。** 任何不可逆动作都要经过确定性提交守卫。

第二，**审批绑定执行对象，不绑定聊天窗口。** 计划、actor、resource、scope、期限和策略版本少一个，授权就可能被挪用。

第三，**授权要在提交时仍然成立。** 规划时通过、几小时后执行，中间发生的撤销和策略变化必须被看见。

第四，**幂等键标识稳定业务意图，请求指纹标识具体内容。** 把计划摘要塞进 key，看似严谨，实际会让“同一操作换参数”逃过冲突检测。

第五，**超时是未知，不是失败。** 越过外部提交点后，不要靠本地回滚安慰自己；用同 key 重放、业务键查询、对账或补偿收敛。

第六，**重要不变量必须落到持久化约束和故障测试。** PPT 上的 exactly-once 没用，窗口 C 崩一次还能保持单一副作用，才算摸到门槛。

说到底，三套状态机不是某个 Agent 框架的新名词。它们是把概率型规划器接进真实业务世界时，必须补上的工程常识：

> 先把“想做什么”说清楚，再证明“现在能不能做”，最后独立记录“到底做没做”。三件事谁也替代不了谁。

## 2.15 参考资料与证据边界

1. [RFC 8785 — JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785.html)，正式 RFC，用于计划规范化边界。
2. [RFC 9110 — HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html)，正式 RFC，用于 HTTP 幂等语义。
3. [IETF Idempotency-Key draft-07](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/07/)，已过期草案，只作设计参考。
4. [AWS Builders’ Library — Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)，官方工程实践。
5. [AWS Prescriptive Guidance — Transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)，官方架构模式。
6. [Temporal Architecture](https://github.com/temporalio/temporal/blob/main/docs/architecture/README.md)，项目官方源码文档。
7. [AWS Durable Execution — Idempotency](https://docs.aws.amazon.com/durable-execution/patterns/best-practices/idempotency/)，官方工程实践。
8. [MCP Authorization 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)，已发布协议规范。
9. [RFC 8693 — OAuth 2.0 Token Exchange](https://www.rfc-editor.org/info/rfc8693/)，正式 RFC，用于委托与 impersonation 区分。
10. [RFC 8707 — Resource Indicators for OAuth 2.0](https://www.rfc-editor.org/info/rfc8707/)，正式 RFC，用于资源/audience 绑定。
11. [OPA Decision Logs](https://www.openpolicyagent.org/docs/management-decision-logs)，官方文档，用于策略决策证据。
12. [Zanzibar: Google’s Consistent, Global Authorization System](https://www.usenix.org/conference/atc19/presentation/pang)，USENIX ATC 2019 论文。
13. [Temporary Authority, Permanent Effects](https://arxiv.org/abs/2607.10487)，2026-07 预印本，只作为前沿设计与受控压力测试证据。
14. [NIST AI RMF — Human-AI Configuration](https://airc.nist.gov/airmf-resources/airmf/5-sec-core/)，官方风险管理资源。
15. [OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/)，行业安全基线。

本章没有证明多节点并发安全、真实 OAuth 委托、支付级对账或跨区域容灾。它完成的是更基础也更关键的一步：把三类状态的所有权、绑定关系、提交顺序和失败窗口讲清，并用可运行故障注入验证最小闭环。
