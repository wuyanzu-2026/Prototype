#!/usr/bin/env node
'use strict';

/**
 * 多端产品原型专题目录通用基线 & DOM 审计脚本
 * 用法：node audit_prototype.cjs <专题目录> [--dom] [--strict-en-c-end] [--allow-zh-c-end]
 *
 * 基础检查（默认）：
 *   1. 检查专题内所有 .js/.cjs 文件语法（node --check）
 *   2. 检查 index.html / prd.html 本地资源引用完整性（禁止 http(s):// 外部依赖）
 *   3. 检查静态 HTML 中是否存在重复 id
 *   4. 检查 rules.js 是否存在且可正常解析规则数组
 *   5. 检查 CSS 是否存在小于 12px 字体、交付脚本是否存在浏览器原生 confirm/alert
 *
 * 通用 DOM / 规则 / 文案校验（--dom）：
 *   6. 使用 jsdom 隔离加载 index.html 及其脚本，验证零运行时错误与渲染后无重复 id
 *   7. 检查 .demo-panel 是否默认折叠，并遍历各角色/场景/#state-bar 页面状态验证无报错、无重复 id 与无重复标注圆点
 *   8. 检测海外英文 C 端视口（#phone-screen，剔除 .rule-marker）零中文残留（智能识别英文主体界面；传 --strict-en-c-end 强制校验，传 --allow-zh-c-end 跳过）
 *   9. 验证 rules.js 每条规则的双向定位（[data-rule-target] 点击 -> [data-rule] 与选中态，且标注圆点位于对应高亮目标内部）
 *  10. 隔离加载 prd.html，验证零运行时错误、页内锚点有效、以及与 rules.js 内容同源一致
 */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const args = process.argv.slice(2);
const enableDom = args.includes('--dom');
const strictEnCEnd = args.includes('--strict-en-c-end');
const allowZhCEnd = args.includes('--allow-zh-c-end');
const dirArg = args.find(a => !a.startsWith('-'));
const targetDir = path.resolve(dirArg || process.cwd());

if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
  console.error(`[FAIL] 目标目录不存在: ${targetDir}`);
  process.exit(1);
}

const failures = [];
const warnings = [];
const summary = {
  targetDir,
  mode: enableDom ? 'static+dom' : 'static',
  jsChecked: 0,
  htmlChecked: 0,
  assetsChecked: 0,
  rulesCount: 0,
  cssSub12FontCount: 0,
  nativeDialogCalls: 0,
  domChecks: 0,
  stateChecks: 0,
  cEndScreenChecks: 0,
  demoPanelCollapsed: null,
  domErrors: [],
  extraScripts: []
};

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

const allFiles = walkFiles(targetDir);

// 1. JS 语法检查 & 识别 verify*.cjs
for (const file of allFiles) {
  if (!/\.(js|cjs)$/i.test(file)) continue;
  const rel = path.relative(targetDir, file);
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    summary.jsChecked++;
    if (/^verify.*\.cjs$/i.test(path.basename(file))) {
      summary.extraScripts.push(rel);
    }
  } catch (err) {
    failures.push(`JS 语法错误 (${rel}): ${err.stderr?.toString().trim() || err.message}`);
  }
}

// 2. HTML 静态资源与重复 id 检查
for (const htmlName of ['index.html', 'prd.html']) {
  const htmlPath = path.join(targetDir, htmlName);
  if (!fs.existsSync(htmlPath)) {
    warnings.push(`缺少标准文件: ${htmlName}`);
    continue;
  }
  summary.htmlChecked++;
  const html = fs.readFileSync(htmlPath, 'utf8');

  const refRegex = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let match;
  while ((match = refRegex.exec(html)) !== null) {
    const ref = match[1].trim();
    if (!ref || ref.startsWith('#') || ref.startsWith('mailto:') || ref.startsWith('javascript:')) continue;
    if (/^(?:https?:)?\/\//i.test(ref)) {
      failures.push(`${htmlName} 存在外部网络依赖: ${ref}`);
      continue;
    }
    const cleanRef = ref.split('#')[0].split('?')[0];
    if (!cleanRef) continue;
    const resolved = path.resolve(targetDir, cleanRef);
    summary.assetsChecked++;
    if (!fs.existsSync(resolved)) {
      failures.push(`${htmlName} 引用的本地资源不存在: ${ref}`);
    }
  }

  const idRegex = /\bid\s*=\s*["']([^"']+)["']/gi;
  const seenIds = new Set();
  const dupIds = new Set();
  while ((match = idRegex.exec(html)) !== null) {
    const id = match[1];
    if (seenIds.has(id)) dupIds.add(id);
    seenIds.add(id);
  }
  if (dupIds.size > 0) {
    failures.push(`${htmlName} 存在重复 DOM id: ${[...dupIds].join(', ')}`);
  }
}

// 3. 规则文件检查
let parsedRules = [];
const rulesPath = path.join(targetDir, 'rules.js');
if (fs.existsSync(rulesPath)) {
  try {
    const sandbox = { window: {}, globalThis: {} };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(fs.readFileSync(rulesPath, 'utf8'), sandbox, { filename: 'rules.js' });
    const rules = sandbox.PROTOTYPE_RULES || sandbox.CASH_RULES || sandbox.RULES;
    if (!Array.isArray(rules) || rules.length === 0) {
      failures.push('rules.js 未导出非空规则数组 (PROTOTYPE_RULES / CASH_RULES / RULES)');
    } else {
      parsedRules = rules;
      summary.rulesCount = rules.length;
      const ruleIds = new Set();
      for (const r of rules) {
        if (!r || !r.id || !r.title || !r.body) {
          failures.push(`rules.js 存在字段不完整的规则项: ${JSON.stringify(r)}`);
        } else if (ruleIds.has(r.id)) {
          failures.push(`rules.js 存在重复规则编号: ${r.id}`);
        } else {
          ruleIds.add(r.id);
        }
      }
    }
  } catch (err) {
    failures.push(`rules.js 执行解析失败: ${err.message}`);
  }
} else {
  warnings.push('缺少 rules.js（若为规则驱动型原型请补充）');
}

// 4. 关键文档检查
for (const docName of ['plan.md', 'verification.md']) {
  if (!fs.existsSync(path.join(targetDir, docName))) {
    warnings.push(`缺少标准文档: ${docName}`);
  }
}

// 4.1 CSS 最小字号 (<12px) 与交付脚本原生 confirm/alert 检查
for (const file of allFiles) {
  const rel = path.relative(targetDir, file);
  if (/\.css$/i.test(file)) {
    const css = fs.readFileSync(file, 'utf8');
    const sub12 = [...css.matchAll(/font-size\s*:\s*([0-9]+(?:\.[0-9]+)?)px/gi)]
      .filter(m => parseFloat(m[1]) < 12);
    if (sub12.length > 0) {
      summary.cssSub12FontCount += sub12.length;
      warnings.push(`${rel} 存在 ${sub12.length} 处小于 12px 的字体设置`);
    }
  } else if (/\.js$/i.test(file) && !/^verify/i.test(path.basename(file))) {
    const js = fs.readFileSync(file, 'utf8');
    const nativeCalls = [...js.matchAll(/\bwindow\.(?:confirm|alert)\s*\(/g)];
    if (nativeCalls.length > 0) {
      summary.nativeDialogCalls += nativeCalls.length;
      warnings.push(`${rel} 存在 ${nativeCalls.length} 处浏览器原生 confirm/alert 调用，建议改为自定义模态确认弹窗`);
    }
  }
}

// 5. 通用 DOM 与规则联动检查（--dom）
function resolveJsdom() {
  const candidates = [
    process.env.PROTOTYPE_DOM_MODULE,
    process.env.KAMA_DOM_MODULE,
    'jsdom',
    'C:/Users/Administrator/.codex/tmp/kama-cash-dom-validation/node_modules/jsdom'
  ].filter(Boolean);
  for (const mod of candidates) {
    try {
      return require(mod);
    } catch {
      // 继续尝试下一个候选路径
    }
  }
  return null;
}

function loadHtmlWithScripts(JSDOM, VirtualConsole, htmlPath, baseUrl) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', e => errors.push(String(e)));

  const html = fs.readFileSync(htmlPath, 'utf8');
  const dom = new JSDOM(html, {
    runScripts: 'outside-only',
    url: baseUrl,
    pretendToBeVisual: true,
    virtualConsole: vc
  });
  const w = dom.window;
  const d = w.document;
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.confirm = () => true;
  w.alert = () => {};
  w.addEventListener('error', e => errors.push(e.error?.stack || e.message));

  const scripts = [...d.querySelectorAll('script')];
  for (const s of scripts) {
    const src = s.getAttribute('src');
    if (src) {
      if (/^(?:https?:)?\/\//i.test(src)) continue;
      const scriptFile = path.resolve(targetDir, src.split('?')[0]);
      if (fs.existsSync(scriptFile)) {
        try {
          w.eval(fs.readFileSync(scriptFile, 'utf8'));
        } catch (err) {
          errors.push(`脚本执行错误 (${src}): ${err.stack || err.message}`);
        }
      }
    } else if (s.textContent.trim()) {
      try {
        w.eval(s.textContent);
      } catch (err) {
        errors.push(`内联脚本执行错误: ${err.stack || err.message}`);
      }
    }
  }
  return { dom, w, d, errors };
}

function runDomChecks() {
  const jsdomMod = resolveJsdom();
  if (!jsdomMod) {
    failures.push('无法加载 jsdom：请设置 PROTOTYPE_DOM_MODULE 环境变量或在临时目录安装 jsdom');
    return;
  }
  const { JSDOM, VirtualConsole } = jsdomMod;

  // 5.1 检查 index.html
  const indexPath = path.join(targetDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    const { w, d, errors } = loadHtmlWithScripts(JSDOM, VirtualConsole, indexPath, 'https://prototype-review.invalid/');
    summary.domChecks++;

    // 渲染后重复 id 检查
    function checkRenderedDupIds(contextLabel) {
      const renderedIds = [...d.querySelectorAll('[id]')].map(el => el.id);
      const dupRendered = renderedIds.filter((id, idx) => renderedIds.indexOf(id) !== idx);
      if (dupRendered.length > 0) {
        failures.push(`${contextLabel} 渲染后存在重复 DOM id: ${[...new Set(dupRendered)].join(', ')}`);
      }
      summary.domChecks++;
    }

    // C 端视口（#phone-screen）海外英文界面零中文残留检查
    // 国内中文产品（中文占比高）自动放行；英文主体界面混入中文或显式传 --strict-en-c-end 时拦截
    function checkCEndEnglishOnly(contextLabel) {
      if (allowZhCEnd) return;
      const screen = d.querySelector('#phone-screen');
      if (!screen) return;
      const clone = screen.cloneNode(true);
      clone.querySelectorAll('.rule-marker').forEach(el => el.remove());
      const text = clone.textContent || '';
      const zhChars = text.match(/[\u4e00-\u9fff]/g) || [];
      const enChars = text.match(/[A-Za-z]/g) || [];
      const isEnglishDominant = enChars.length >= 20 && enChars.length > zhChars.length * 3;
      if (!strictEnCEnd && !isEnglishDominant) return;
      summary.cEndScreenChecks++;
      summary.domChecks++;
      if (zhChars.length > 0) {
        const zhMatches = text.match(/[\u4e00-\u9fff]+/g) || [];
        failures.push(`海外英文 C 端界面含中文残留 (${contextLabel}): ${[...new Set(zhMatches)].slice(0, 6).join(', ')}`);
      }
    }

    checkRenderedDupIds('index.html(initial)');

    // .demo-panel 默认折叠检查
    const demoPanel = d.querySelector('.demo-panel');
    if (demoPanel) {
      summary.demoPanelCollapsed = !demoPanel.open;
      summary.domChecks++;
      if (demoPanel.open) {
        warnings.push('底部 .demo-panel 默认展开，建议默认折叠并将页面状态前置到 #state-bar');
      }
    }

    // 规则双向定位校验
    if (parsedRules.length > 0) {
      summary.ruleTargetsDirectMatched = 0;
      summary.ruleTargetsDeferred = 0;
      for (const r of parsedRules) {
        const card = d.querySelector(`[data-rule-target="${r.id}"]`);
        if (!card) {
          failures.push(`index.html 缺少规则卡片 [data-rule-target="${r.id}"]`);
          continue;
        }
        summary.domChecks++;
        card.click();
        const targetEl = d.querySelector(`[data-rule="${r.id}"]`);
        if (targetEl) {
          summary.ruleTargetsDirectMatched++;
          const linkedMarker = d.querySelector(`#product-mount [data-rule-link="${r.id}"]`);
          if (linkedMarker && targetEl !== linkedMarker && !targetEl.contains(linkedMarker)) {
            warnings.push(`规则 ${r.id} 的页面标注圆点不在对应 [data-rule="${r.id}"] 高亮目标内部`);
          }
        } else {
          summary.ruleTargetsDeferred++;
          warnings.push(`初始状态下点击 ${r.id} 未渲染 [data-rule="${r.id}"]（若依赖前置流程请在 verify-dom.cjs 中覆盖）`);
        }
        summary.domChecks++;

        const ruleBox = d.querySelector(`#rule-${r.id}`);
        if (ruleBox && !ruleBox.classList.contains('selected')) {
          warnings.push(`点击规则卡 ${r.id} 后 #rule-${r.id} 未添加 .selected 高亮类`);
        }
      }
    }

    // 遍历角色 / 场景 / #state-bar 全页面状态（检查零报错、无重复 id、C 端零中文）
    const roleBtns = [...d.querySelectorAll('[data-role]')];
    const roleValues = roleBtns.length > 0 ? roleBtns.map(b => b.getAttribute('data-role')) : [null];
    for (const roleVal of roleValues) {
      if (roleVal) {
        const rb = d.querySelector(`[data-role="${roleVal}"]`);
        if (rb && !rb.disabled) rb.click();
      }
      const sceneBtns = [...d.querySelectorAll('[data-scene]')];
      const sceneValues = sceneBtns.length > 0 ? sceneBtns.map(b => b.getAttribute('data-scene')) : [null];
      for (const sceneVal of sceneValues) {
        if (sceneVal) {
          const sb = d.querySelector(`[data-scene="${sceneVal}"]`);
          if (sb && !sb.disabled) sb.click();
        }
        // 检查当前页标注圆点是否重复
        const markerIds = [...d.querySelectorAll('#product-mount [data-rule-link]')].map(el => el.getAttribute('data-rule-link'));
        const dupMarkers = markerIds.filter((id, idx) => markerIds.indexOf(id) !== idx);
        if (dupMarkers.length > 0) {
          warnings.push(`${roleVal || 'default'}/${sceneVal || 'default'} 存在重复的规则标注圆点: ${[...new Set(dupMarkers)].join(', ')}`);
        }
        const stateBtns = [...d.querySelectorAll('#state-bar [data-page-state]')];
        if (stateBtns.length > 0) {
          const stateValues = stateBtns.map(b => b.getAttribute('data-page-state'));
          for (const stVal of stateValues) {
            const stb = d.querySelector(`#state-bar [data-page-state="${stVal}"]`);
            if (stb && !stb.disabled) stb.click();
            const ctx = `${roleVal || 'default'}/${sceneVal || 'default'}/${stVal}`;
            summary.stateChecks++;
            checkRenderedDupIds(ctx);
            checkCEndEnglishOnly(ctx);
          }
        } else {
          const ctx = `${roleVal || 'default'}/${sceneVal || 'default'}`;
          checkRenderedDupIds(ctx);
          checkCEndEnglishOnly(ctx);
        }
      }
    }

    if (errors.length > 0) {
      summary.domErrors.push(...errors.map(e => `index.html: ${e}`));
      failures.push(`index.html 存在 ${errors.length} 个运行时脚本错误`);
    }
    w.close();
  }

  // 5.2 检查 prd.html
  const prdPath = path.join(targetDir, 'prd.html');
  if (fs.existsSync(prdPath)) {
    const { w, d, errors } = loadHtmlWithScripts(JSDOM, VirtualConsole, prdPath, 'https://prototype-review.invalid/prd.html');
    summary.domChecks++;

    // 页内锚点有效性检查
    for (const a of d.querySelectorAll('a[href^="#"]')) {
      const targetId = a.getAttribute('href').slice(1);
      if (!targetId) continue;
      if (!d.getElementById(targetId)) {
        failures.push(`prd.html 页内锚点无效: #${targetId}`);
      }
      summary.domChecks++;
    }

    // 与 rules.js 同源一致性检查
    if (parsedRules.length > 0) {
      for (const r of parsedRules) {
        const docRule = d.getElementById(r.id);
        if (!docRule) {
          failures.push(`prd.html 缺少规则条目 #${r.id}`);
        } else if (!docRule.textContent.includes(r.body)) {
          failures.push(`prd.html 规则 ${r.id} 正文与 rules.js 不一致`);
        }
        summary.domChecks++;
      }
    }

    if (errors.length > 0) {
      summary.domErrors.push(...errors.map(e => `prd.html: ${e}`));
      failures.push(`prd.html 存在 ${errors.length} 个运行时脚本错误`);
    }
    w.close();
  }
}

if (enableDom) {
  runDomChecks();
}

console.log(JSON.stringify({
  result: failures.length === 0 ? 'PASS' : 'FAIL',
  summary,
  warnings,
  failures
}, null, 2));

if (failures.length > 0) process.exit(1);
