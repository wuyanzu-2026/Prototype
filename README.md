# Prototype — yanzu-prd Skill

面向多端产品（Web、管理后台、App、H5、小程序）的 **需求规划 + 全屏交互原型（左原型右规则）+ 同源 PRD + 自动化验收** 闭环 Agent Skill。

## 目录结构

```text
skills/
└── yanzu-prd/
    ├── SKILL.md                      # 核心四阶段闭环工作流
    ├── references/
    │   ├── quality-checklist.md      # Readiness 硬门禁、全屏/后台定稿视觉、手机端兼容与标注红线
    │   └── templates.md              # plan.md / index.html / rules.js / prd.html / 操作教程.md 标准骨架
    └── scripts/
        └── audit_prototype.cjs       # 通用静态语法、资源完整性、DOM、规则对齐、字号与文案自动审计脚本
```

## 核心特性

1. **Readiness 三态硬门禁 & C 端设计参考门禁**：涉及金额、权限、状态流转、回调口径等高风险缺口先提问阻断；管理后台风格永久定稿，用户端（App / H5 / 小程序）每次开工前主动向用户索要设计参考图。
2. **全屏零废话审阅工作台（100vw × 100vh）**：双层靠左顶栏（Logo + 标题 + 需求简介 / 纯蓝主导航）、三级导航主次分明、左侧 236px 页面树、顶部页面状态前置条、右侧可鼠标拖拽调宽的规则标注栏、自定义模态确认弹窗、全站最小 `12px` 字号。
3. **唯一结构化规则源与极简数字圆点标注**：`rules.js` 同时驱动交互原型与 `prd.html`，按「触发条件 / 核心逻辑 / 异常反馈（标红）/ 验收场景（前提·操作·结果）」结构化呈现；原型内用 `1..N` 蓝色数字圆点精准对应，支持一键隐藏标注。
4. **手机端沉浸交互兼容（≤ 960px）**：按「主导航 → 页面导航 → 状态导航 → 原型画布」单行横滑排布，去黑边手机壳全宽沉浸交互，隐藏页面内规则圆点防误触，规则改为底部弹出抽屉。
5. **自动化验收闭环**：内置 `audit_prototype.cjs --dom` 检查语法、零外部依赖、无重复 DOM `id`、规则双向定位与圆点零错位、`<12px` 字号、原生弹窗及海外英文 C 端零中文残留。

## 安装使用

将 `skills/yanzu-prd/` 目录复制到你的 Agent Skills 目录即可（例如 `~/.gemini/config/skills/yanzu-prd` 或 `.claude/skills/yanzu-prd`）。

本地运行通用审计脚本：

```bash
node skills/yanzu-prd/scripts/audit_prototype.cjs "<专题目录路径>" --dom
```