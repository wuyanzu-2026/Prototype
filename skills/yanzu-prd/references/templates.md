# 多端产品原型与文档标准模板参考

## 1. `plan.md` 骨架

```markdown
# <产品名 · 专题名称>：需求与交互原型计划

- 状态：待批准 / 已批准
- 模式：新建 / 迭代（若为迭代，写明基线专题目录）
- Readiness：ready / ready_with_assumptions
- 目标市场与语言：（如：国内简体中文 / 印度英文 + ₹ + Asia/Kolkata）
- C 端设计参考：（记录用户提供的设计图路径/截图说明；仅后台专题写“不涉及 C 端”）
- 版本：v1
- 更新日期：YYYY-MM-DD
- 批准记录：（记录用户确认内容与时间）
- 本版本变更：（相对上一版本的关键改动）
- 事实与冲突说明：（若与历史文档有冲突，写明采用来源与被压制来源；无冲突写“无”）

## 1. 目标与交付
- `index.html`：全屏审阅工作台（双层靠左顶栏 + 左侧全屏原型与状态前置栏 + 可拖拽分隔条 + 右侧结构化中文规则标注 + 手机端沉浸交互兼容）。
- `prd.html`：与原型同源的独立需求文档。
- 原生零外部依赖静态资源；不连接真实线上业务接口；所有身份、金额、时间与回传均为演示数据。

## 2. 用户与终端
- （列出角色与视口：如 C 端 App/H5 `390px`、后台桌面端全宽）

## 3. 页面范围与核心流程
| 终端 | 页面/状态 | 核心内容与操作 |
| --- | --- | --- |

## 4. 已确认规则与边界
1. （逐条列出金额/权限/状态流转/幂等去重/关停兜底/业务时区等）

## 5. 默认假设（仅限低风险项）
- （如无写“无”；不得包含金额、权限、状态流转等高风险项）

## 6. 变更影响与回归点（迭代模式必填）
- 当前现状 / 变更范围 / 不变范围 / 上下游影响 / 回归检查点

## 7. 不做范围
- （明确排除项，避免范围蔓延）
```

---

## 2. `index.html` 全屏审阅工作台核心骨架

```html
<body class="fullscreen-workbench">
<header class="review-header">
  <div class="header-top-row">
    <div class="header-brand-block">
      <a class="studio-brand" href="index.html"><span class="brand-icon">P</span><span class="brand-title">专题名称</span></a>
      <p class="header-brief">一句话说明本次需求目标与覆盖端。</p>
    </div>
    <div class="header-actions">
      <button class="quiet mobile-rules-btn" id="mobile-rules-toggle" type="button">规则 <span id="mobile-rules-badge">0</span></button>
      <button class="quiet" id="toggle-annotations" type="button" aria-pressed="true">隐藏标注</button>
      <a class="text-link" href="prd.html" target="_blank">需求文档 ↗</a>
      <button class="quiet" id="reset" type="button">重置</button>
    </div>
  </div>
  <div class="header-nav-row">
    <div class="mode-tabs" role="tablist" aria-label="原型角色">
      <button role="tab" data-role="user" aria-selected="true"><span>01</span> 用户端</button>
      <button role="tab" data-role="admin" aria-selected="false"><span>02</span> 管理后台</button>
    </div>
  </div>
</header>
<main class="review-main">
  <div class="workspace">
    <section class="prototype-column" aria-label="交互原型">
      <div class="prototype-toolbar">
        <span id="scene-title">页面标题</span>
        <div id="state-bar" class="state-bar" aria-label="当前页面状态切换"></div>
        <span id="review-clock"></span>
      </div>
      <div class="prototype-body" id="prototype-body">
        <nav id="scene-nav" class="scene-nav" aria-label="场景导航"></nav>
        <div id="product-mount" class="product-mount"></div>
      </div>
      <details class="demo-panel"><summary><span>全局上下文</span><small>环境与权限切换（默认收起）</small></summary><div id="demo-controls"></div></details>
    </section>
    <div class="workspace-resizer" id="rules-resizer" role="separator" aria-orientation="vertical" aria-label="拖动调整右侧规则区域宽度（双击重置）" tabindex="0"></div>
    <div class="mobile-drawer-backdrop" id="mobile-rules-backdrop" aria-hidden="true"></div>
    <aside class="rules-panel" id="rules-panel" aria-label="规则标注">
      <div class="rules-heading">
        <h2>页面规则 <span id="rules-count">0</span></h2>
        <div class="rules-heading-right">
          <span class="link-indicator">↔ 双向定位</span>
          <button type="button" class="mobile-rules-close" id="mobile-rules-close">关闭</button>
        </div>
      </div>
      <div class="rules-toolbar">
        <div class="rules-scope" role="tablist">
          <button type="button" class="scope-btn active" data-rule-scope="current">本页规则 <span id="current-rules-count">0</span></button>
          <button type="button" class="scope-btn" data-rule-scope="all">全部规则 <span id="all-rules-count">0</span></button>
        </div>
        <div class="rules-filters">
          <button type="button" class="filter-chip active" data-rule-filter="all">全部</button>
          <button type="button" class="filter-chip" data-rule-filter="新增">新增</button>
          <button type="button" class="filter-chip" data-rule-filter="修改">修改</button>
          <button type="button" class="filter-chip" data-rule-filter="现有保留">现有保留</button>
        </div>
      </div>
      <div class="rules-list" id="rules-list"></div>
    </aside>
  </div>
</main>
</body>
```

---

## 3. `rules.js` 唯一结构化规则源骨架

```javascript
(function (root) {
  // 字段顺序：[id, title, change, role, scene, body, trigger, logic[], exception, {given, when, then}]
  root.PROTOTYPE_RULES = [
    [
      'R-001', '规则标题', '新增', 'user', 'home',
      '规则完整摘要（用于 prd.html 同源校验与全文检索）。',
      '触发条件：用户进入页面或点击某操作时',
      ['核心逻辑要点 1', '核心逻辑要点 2'],
      '异常反馈：失败、超时、无权限或越界时的处理方式（前端标红展示）',
      { given: '前置前提条件', when: '用户或系统执行的操作', then: '预期出现的结果' }
    ]
  ].map(([id, title, change, role, scene, body, trigger, logic, exception, gwt]) => ({
    id, title, change, role, scene, body, trigger, logic, exception, gwt
  }));
})(typeof window !== 'undefined' ? window : globalThis);
```

> 说明：在 `prd.html` 末尾挂载同一 `rules.js`，同时渲染 `r.body` 摘要与结构化四块（`触发条件 / 核心逻辑 / 异常反馈(标红) / 验收场景(前提·操作·结果)`），保证 `index.html` 与 `prd.html` 永远同源。

---

## 4. `prd.html` 按页面形态补齐的专用章节

> **写作红线**：只讲清楚**需求业务逻辑、字段业务规则、异常处理与原型交互**，**严禁**在 PRD 中定义技术字段名、API 接口、状态码、JSON 载荷或后端代码逻辑。

| 页面形态 | 必写要素 |
| --- | --- |
| **C 端前台 / 活动页** | 入口与弹窗频控、全部真实页面状态、触发条件、操作反馈与异常兜底、目标市场文案口径 |
| **管理后台列表页** | 筛选项（含多租户/渠道切换）、展示列与格式、默认排序与分页、行内开关/编辑/禁删条件、只读权限 |
| **管理后台表单配置页** | 业务字段规则表（配置项/必填/默认值/业务校验范围）、联动交互（如动态增行/二级联动/防重）、异常处理与存量快照口径 |
| **数据统计 / 看板页** | 核心指标定义与业务计算口径、数据来源说明、筛选维度（渠道/期次/时区）、刷新与空态口径 |

---

## 5. `verification.md` 验收记录骨架

```markdown
## v1 验收记录（YYYY-MM-DD）

### 本轮改动摘要
- （列出核心需求/规则/原型改动）

### 执行命令与精确结果
1. 通用基线与 DOM 审计：`node "<skill_dir>/scripts/audit_prototype.cjs" "<专题目录>" --dom` → **PASS**（检查 JS X 个、HTML 2 个、规则 N 条、直达匹配 N/N、状态遍历 M 项、`<12px` 字号 0、原生弹窗 0，0 警告，0 报错）。
2. 业务状态机断言：`node verify.cjs` → **PASS**（X 项断言通过）。
3. 隔离 DOM 交互断言：`node verify-dom.cjs` → **PASS**（Y 项断言通过，`domErrors: []`）。

### 诚实边界声明
- 以上验证属于**静态语法检查、纯 Node 业务状态机断言与 `jsdom` 隔离 DOM 交互模拟**。
- 本轮**未执行**真实浏览器视觉排版截图验收与真实后端/第三方回调联调。
```

---

## 6. `操作教程.md` 骨架（可选运营交付物）

适用于含多租户/渠道配置、前置依赖或复杂后台表单的专题：

```markdown
# <产品名>「<专题名称>」管理后台操作教程

> 适用菜单：`<一级菜单 → 子页面>`；业务时区：`<时区>`；金额单位：`<货币>`。

## 一、配置前必查：前置依赖条件（重要）
## 二、快速新建与开启流程（含基础字段填写表、动态配置、启停与删除规则）
## 三、日常运营查询与核对（参与明细、流水/发奖原单、效果统计漏斗）
## 四、常见问题排查速查（现象 | 原因与处理方式）
```
