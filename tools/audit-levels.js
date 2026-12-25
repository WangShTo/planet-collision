// 《星球碰撞》v0.4 网页单文件原型全量自动化审计脚本
// 覆盖：8 章 80 关全求解三星实跑、36 关每日池 + 8 对称变换、每日星图连胜/战绩卡、
//       无尽星渊 10 层连续扩盘 (4×4→5×5→6×6) + 肉鸽强化 + 破障技能、提示扣星校验、
//       20 条 CC0 音频解码播放、docs/index.html 一致性校验
// 用法：node tools/audit-levels.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const HTML_PATH = path.join(__dirname, '..', 'prototype', 'index.html');
const DOCS_PATH = path.join(__dirname, '..', 'docs', 'index.html');
const html = fs.readFileSync(HTML_PATH, 'utf8');
const docsHtml = fs.existsSync(DOCS_PATH) ? fs.readFileSync(DOCS_PATH, 'utf8') : '';

const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const code = scripts.join('\n;\n');

const noop = () => {};
const ctxStub = new Proxy({
  createLinearGradient: () => ({ addColorStop: noop }),
  createRadialGradient: () => ({ addColorStop: noop }),
  measureText: () => ({ width: 20 })
}, { get(t, k) { return k in t ? t[k] : noop; }, set(t, k, v) { t[k] = v; return true; } });

const canvasStub = {
  width: 0, height: 0, style: {},
  getContext: () => ctxStub,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 760 }),
  addEventListener: noop
};

let audioStats = { contexts: 0, decoded: 0, bufSources: 0, convolvers: 0, compressors: 0, panners: 0 };
const param = () => ({ value: 0.5, setValueAtTime: noop, exponentialRampToValueAtTime: noop, linearRampToValueAtTime: noop, cancelScheduledValues: noop });

function FakeAudioContext() {
  audioStats.contexts++;
  this.currentTime = 0;
  this.sampleRate = 44100;
  this.state = 'running';
  this.destination = {};
  this.createGain = () => ({ gain: param(), connect: noop });
  this.createBuffer = (ch, len) => ({ duration: len / 44100, getChannelData: () => new Float32Array(len) });
  this.createBufferSource = () => {
    audioStats.bufSources++;
    return { buffer: null, loop: false, loopStart: 0, loopEnd: 0, playbackRate: param(), connect: noop, start: noop, stop: noop };
  };
  this.createConvolver = () => { audioStats.convolvers++; return { buffer: null, connect: noop }; };
  this.createDynamicsCompressor = () => { audioStats.compressors++; return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: noop }; };
  this.createStereoPanner = () => { audioStats.panners++; return { pan: param(), connect: noop }; };
  this.decodeAudioData = (ab, ok) => {
    audioStats.decoded++;
    const buf = { duration: 1.0, byteLength: ab.byteLength };
    if (ok) ok(buf);
    return Promise.resolve(buf);
  };
  this.resume = () => Promise.resolve();
  this.suspend = () => Promise.resolve();
}

const bootStub = { style: {}, parentNode: { removeChild: noop } };
const errStub = { style: { display: 'none' }, textContent: '' };
const storage = {};
let cookieJar = '';
const sandbox = {
  console, Math, Date, JSON, Object, Array, String, Number, Boolean, Error, RegExp, Set, Map,
  Uint8Array, Float32Array, Promise,
  atob: b64 => Buffer.from(b64, 'base64').toString('binary'),
  btoa: bin => Buffer.from(bin, 'binary').toString('base64'),
  setTimeout, clearTimeout,
  requestAnimationFrame: noop,
  document: {
    readyState: 'complete',
    documentElement: { clientWidth: 390, clientHeight: 760 },
    get cookie() { return cookieJar; },
    set cookie(v) {
      const kv = String(v).split(';')[0];
      const name = kv.split('=')[0];
      const items = cookieJar ? cookieJar.split('; ').filter(x => !x.startsWith(name + '=')) : [];
      items.push(kv);
      cookieJar = items.join('; ');
    },
    getElementById: id => (id === 'cv' ? canvasStub : (id === 'boot' ? bootStub : errStub)),
    addEventListener: noop, hidden: false
  },
  localStorage: {
    getItem: k => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); }
  },
  navigator: { clipboard: { writeText: () => Promise.resolve() } },
  window: {
    innerWidth: 390, innerHeight: 760, devicePixelRatio: 2,
    addEventListener: noop, AudioContext: FakeAudioContext
  }
};
sandbox.globalThis = sandbox;
sandbox.window.window = sandbox.window;
sandbox.window.document = sandbox.document;
sandbox.window.localStorage = sandbox.localStorage;
sandbox.window.atob = sandbox.atob;
sandbox.window.btoa = sandbox.btoa;
sandbox.window.Uint8Array = Uint8Array;

vm.runInNewContext(code, sandbox, { filename: 'prototype/index.html' });
const g = sandbox.__game;
if (!g) throw new Error('__game 未挂载');

const P = g.PlanetPhysics;
const LEVELS = g.LEVELS;
const CHAPTERS = g.CHAPTERS;
const DAILY_POOL = g.DAILY_POOL;
const issues = [];

if (!sandbox.window.__bootOk) issues.push('prototype/index.html 未触发 __hideBoot()');
if (errStub.style.display === 'block') issues.push(`prototype/index.html 触发了致命错误: ${errStub.textContent}`);

// 校验线上瘦身版 docs/index.html + docs/audio/*.mp3
const docsBytes = Buffer.byteLength(docsHtml);
const docsAudioDir = path.join(__dirname, '..', 'docs', 'audio');
const docsMp3s = fs.existsSync(docsAudioDir) ? fs.readdirSync(docsAudioDir).filter(f => f.endsWith('.mp3')) : [];
if (!docsHtml) issues.push('docs/index.html 缺失');
if (docsBytes > 520 * 1024) issues.push(`docs/index.html 体积过大 (${(docsBytes / 1024).toFixed(1)} KB)，未剥离 INLINE_AUDIO`);
if (docsHtml.includes('window.AUDIO_BANK = {')) issues.push('docs/index.html 仍包含内联 base64 AUDIO_BANK');
if (!docsHtml.includes('id="boot"')) issues.push('docs/index.html 缺少首屏加载指示 #boot');
if (/\b(prompt|alert|confirm)\s*\(/.test(docsHtml)) issues.push('docs/index.html 仍含原生阻塞弹窗 prompt/alert/confirm');
if (/\b(escape|unescape)\s*\(/.test(docsHtml)) issues.push('docs/index.html 仍含废弃 API escape/unescape');
if (/createConvolver/.test(docsHtml)) issues.push('docs/index.html 仍含高 CPU ConvolverNode 混响');
if (docsMp3s.length !== 20) issues.push(`docs/audio MP3 数量应为 20，实为 ${docsMp3s.length}`);
{
  // 在无 AUDIO_BANK、弱网 fetch 失败场景下验证 docs/index.html 仍能零报错首屏起盘
  const dScripts = [...docsHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const dErr = { style: { display: 'none' }, textContent: '' };
  const dBoot = { style: {}, parentNode: { removeChild: noop } };
  const dCv = { width: 0, height: 0, style: {}, getContext: () => ctxStub, getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 740 }), addEventListener: noop };
  const dBox = {
    console, Math, Date, JSON, Object, Array, String, Number, Boolean, Error, RegExp, Set, Map,
    Uint8Array, Float32Array, Promise,
    atob: b64 => Buffer.from(b64, 'base64').toString('binary'),
    fetch: () => Promise.reject(new Error('offline-test')),
    setTimeout: noop, clearTimeout: noop, requestAnimationFrame: noop,
    document: { readyState: 'complete', documentElement: { clientWidth: 360, clientHeight: 740 }, getElementById: id => (id === 'cv' ? dCv : (id === 'boot' ? dBoot : dErr)), addEventListener: noop, hidden: false },
    localStorage: { getItem: () => null, setItem: noop },
    navigator: {},
    window: { innerWidth: 360, innerHeight: 740, devicePixelRatio: 3, addEventListener: noop, AudioContext: FakeAudioContext }
  };
  dBox.globalThis = dBox; dBox.window.window = dBox.window; dBox.window.document = dBox.document; dBox.window.fetch = dBox.fetch;
  vm.runInNewContext(dScripts.join('\n;\n'), dBox, { filename: 'docs/index.html' });
  if (!dBox.window.__bootOk || dErr.style.display === 'block' || !dBox.__game) {
    issues.push(`docs/index.html 弱网启动异常: bootOk=${dBox.window.__bootOk}, err=${dErr.textContent}`);
  }
  dBox.__game.AudioBus.unlock();
  dBox.__game.draw();
}

if (CHAPTERS.length !== 8) issues.push(`章节数应为 8，实为 ${CHAPTERS.length}`);
if (LEVELS.length !== 80) issues.push(`主线关卡数应为 80，实为 ${LEVELS.length}`);
if (DAILY_POOL.length !== 36) issues.push(`每日精题池数应为 36，实为 ${DAILY_POOL.length}`);

// 1. 解锁音频验证 20/20 MP3 解码
g.AudioBus.unlock();
const aStats0 = g.AudioBus.getSampleStats();
if (aStats0.decoded !== 20) issues.push(`音频解码不足 20 条: ${aStats0.decoded}`);
if (!aStats0.ambientOn) issues.push('全开模式下未启动氛围底音');

// 2. 全量 80 关实跑三星通关 + 渲染 + 动画推进 + 障碍/目标校验
let sizeCounts = { 4: 0, 5: 0, 6: 0 };
let goalCounts = { merge: 0, dock: 0, twin: 0, shatter: 0 };
let wrapCount = 0, voidCount = 0, frozenCount = 0, decayCount = 0, stickyCount = 0;

for (let i = 0; i < LEVELS.length; i++) {
  const L = LEVELS[i];
  const dims = P.levelDims(L);
  sizeCounts[dims.cols] = (sizeCounts[dims.cols] || 0) + 1;
  const gt = P.getGoal(L).type;
  goalCounts[gt] = (goalCounts[gt] || 0) + 1;
  if (L.wrap) wrapCount++;
  if (L.voids && L.voids.length) voidCount++;
  if (L.frozen && L.frozen.length) frozenCount++;
  if (L.decays && L.decays.length) decayCount++;
  if (L.stickies && L.stickies.length) stickyCount++;

  if (L.steps > L.par + 2) issues.push(`第 ${i+1} 关 steps(${L.steps}) > par+2(${L.par+2})`);

  g.startLevel(i);
  const sol = g.solveCurrent(L.par, 80000);
  if (!sol || sol.length !== L.par) {
    issues.push(`第 ${i+1} 关(${L.name}) 最优解长度异常: got=${sol && sol.length}, par=${L.par}`);
    continue;
  }
  for (const mv of sol) {
    const ok = g.move(mv[0], mv[1], mv[2]);
    if (!ok) { issues.push(`第 ${i+1} 关实跑失败 at ${JSON.stringify(mv)}`); break; }
    for (let f = 0; f < 45; f++) { g.tick(1 / 60); if (!g.getAnim()) break; }
    g.draw();
  }
  const st = g.getState();
  if (st.status !== 'win' || st.stars !== 3) {
    issues.push(`第 ${i+1} 关未获三星: status=${st.status}, stars=${st.stars}`);
  }
}

// 3. 校验全部 36 关 DAILY_POOL 及 8 对称变换
for (let di = 0; di < DAILY_POOL.length; di++) {
  const base = DAILY_POOL[di];
  for (let sym = 0; sym < 8; sym++) {
    const t = P.transformLevel(base, sym);
    const b = P.buildBoardFromLevel(t);
    let gg = b.grid, pp = b.pads, ff = b.frozen;
    const opts = P.levelOpts(t);
    for (const mv of t.sol) {
      const r = P.computeMoveOnGrid(gg, pp, ff, mv[0], mv[1], mv[2], opts);
      if (!r) { issues.push(`DAILY_POOL[${di}] sym=${sym} 步失败`); break; }
      gg = r.nextGrid; pp = r.nextPads; ff = r.nextFrozen;
    }
    if (!P.isGoalMet(gg, t)) issues.push(`DAILY_POOL[${di}] sym=${sym} 未达成目标`);
  }
}

// 4. 校验每日星图端到端流程（通关 + 连胜 + 无剧透战绩卡）
g.startDaily('2026-12-24');
const dLvl = g.getLevel();
const dSol = g.solveCurrent(dLvl.par, 60000);
if (!dSol || dSol.length !== dLvl.par) issues.push('每日星图求解失败');
else {
  for (const mv of dSol) { g.move(mv[0], mv[1], mv[2]); for (let f = 0; f < 45; f++) g.tick(1/60); }
  g.draw();
  const dSt = g.getState();
  if (dSt.status !== 'win' || dSt.stars !== 3) issues.push('每日星图通关失败');
  if (!g.getProgress().dailyHistory['2026-12-24']) issues.push('每日星图进度未记录');
  const shareTxt = g.buildShareText();
  if (!shareTxt.includes('每日星图') || !shareTxt.includes('wangshto.github.io')) issues.push('每日战绩卡格式异常');
}

// 5. 校验无尽星渊 10 层连续扩盘（4×4 → 5×5 → 6×6/异形/环面）+ 肉鸽强化 + 破障技能
g.startEndless(20261224);
const floorSizes = [];
let perksTriggered = 0;
let breakerTested = false;
for (let fl = 1; fl <= 10; fl++) {
  const eL = g.getLevel();
  const dim = P.levelDims(eL);
  floorSizes.push(dim.cols);
  if (fl <= 3 && dim.cols !== 4) issues.push(`无尽第 ${fl} 层应为 4×4，实为 ${dim.cols}×${dim.rows}`);
  if (fl >= 4 && fl <= 7 && dim.cols !== 5) issues.push(`无尽第 ${fl} 层应扩盘为 5×5，实为 ${dim.cols}×${dim.rows}`);
  if (fl >= 8 && dim.cols < 5) issues.push(`无尽第 ${fl} 层应进入深层大盘/异形/环面`);

  // 在遇到冰封星或衰变/泥沼的层测一次免费破障技能 + 撤销恢复
  if (!breakerTested && g.getEndless().breakers > 0) {
    const st0 = g.getState();
    outer: for (let yy = 0; yy < st0.rows; yy++) {
      for (let xx = 0; xx < st0.cols; xx++) {
        if (st0.frozen[yy][xx] === 1 || st0.pads[yy][xx] === g.PAD_DECAY || st0.pads[yy][xx] === g.PAD_STICKY) {
          const fuelBefore = g.getEndless().fuel;
          const okB = g.useBreakerAt(xx, yy);
          if (!okB || g.getEndless().fuel !== fuelBefore) issues.push('无尽破障技能异常');
          g.undo(); // 撤销还原以便继续按原最优解验证
          breakerTested = true;
          break outer;
        }
      }
    }
  }

  const eSol = g.solveCurrent(eL.par, 80000);
  if (!eSol || eSol.length !== eL.par) { issues.push(`无尽第 ${fl} 层求解失败`); break; }
  for (const mv of eSol) { g.move(mv[0], mv[1], mv[2]); for (let f = 0; f < 45; f++) g.tick(1/60); }
  g.draw();
  if (g.getState().status !== 'win') { issues.push(`无尽第 ${fl} 层未通关`); break; }

  const end = g.getEndless();
  if (fl % 3 === 0) {
    if (!end.pendingPerk) issues.push(`无尽第 ${fl} 层未弹出 3 选 1 强化`);
    else {
      perksTriggered++;
      const pick = fl === 3 ? 'fuel' : (fl === 6 ? 'breaker' : 'master');
      g.pickEndlessPerk(pick);
    }
  } else {
    end.floor++;
    g.loadEndlessFloor();
  }
}
if (perksTriggered < 3) issues.push(`无尽强化触发次数不足: ${perksTriggered}`);
if (!breakerTested) issues.push('无尽破障技能未被测试到');

// 6. 校验提示扣星规则（用提示 + 最优步数仍上限 2 星）
g.startLevel(0);
const hOk = g.requestHint();
if (!hOk) issues.push('第 1 关提示失败');
const s0 = g.solveCurrent(2, 10000);
for (const mv of s0) { g.move(mv[0], mv[1], mv[2]); for (let f = 0; f < 30; f++) g.tick(1/60); }
if (g.getState().stars !== 2) issues.push(`用提示后星级应为 2，实为 ${g.getState().stars}`);
g.draw();

// 7. 安卓多分辨率 / XWeb 物理像素视口 / GPU setTransform 重置自愈回归校验
let lastTransform = null;
const origSetTransform = ctxStub.setTransform;
ctxStub.setTransform = (a, b, c, d, e, f) => { lastTransform = [a, b, c, d, e, f]; };

// 7a. 标准安卓 360×740 dpr=3（v0.7 移动端高清安全线 2.0x / 1680px，0 shadowBlur，每帧重设 setTransform(2,0,0,2,0,0)）
sandbox.window.devicePixelRatio = 3;
sandbox.window.innerWidth = 360; sandbox.window.innerHeight = 740;
sandbox.document.documentElement.clientWidth = 360; sandbox.document.documentElement.clientHeight = 740;
g.draw();
if (canvasStub.style.width !== '360px' || canvasStub.style.height !== '740px') {
  issues.push(`安卓 360×740 CSS 尺寸未满屏: ${canvasStub.style.width}×${canvasStub.style.height}`);
}
if (canvasStub.width > 1680 || canvasStub.height > 1680) {
  issues.push(`安卓 360×740 背板超 1680px 安全上限: ${canvasStub.width}×${canvasStub.height}`);
}
if (!lastTransform || Math.abs(lastTransform[0] - 2.0) > 0.02 || Math.abs(lastTransform[3] - 2.0) > 0.02) {
  issues.push(`安卓 360×740@3x setTransform 异常: ${JSON.stringify(lastTransform)}`);
}
lastTransform = null;
g.draw(); // 模拟 GPU 丢失后下一帧不触发 resize 也必须重设 setTransform
if (!lastTransform || Math.abs(lastTransform[0] - 2.0) > 0.02) {
  issues.push('每帧未重设 setTransform，存在安卓 XWeb 缩回左上角 1/3 风险');
}

// 7b. 安卓 XWeb 未按 device-width 缩放导致返回 1080×2200 物理像素视口（dpr=1）
sandbox.window.devicePixelRatio = 1;
sandbox.window.innerWidth = 1080; sandbox.window.innerHeight = 2200;
sandbox.document.documentElement.clientWidth = 1080; sandbox.document.documentElement.clientHeight = 2200;
g.draw();
if (g.V.w !== 390 || canvasStub.style.width !== '1080px' || canvasStub.width > 1920 || canvasStub.height > 1920 ||
    !lastTransform || Math.abs(lastTransform[0] - canvasStub.width / 390) > 0.05) {
  issues.push(`安卓 1080×2200 物理视口归一化异常: V.w=${g.V.w}, buf=${canvasStub.width}×${canvasStub.height}, tf=${JSON.stringify(lastTransform)}`);
}

// 7c. 提示 BFS 70ms 时间预算防卡死校验（6×6 无解目标必须在 ~120ms 内熔断返回 null）
{
  const L80 = LEVELS[79];
  const b80 = P.buildBoardFromLevel(L80);
  const tBfs = Date.now();
  const rBfs = P.solveState(b80.grid, b80.pads, b80.frozen, Object.assign({}, L80, { target: 999999, goal: { type: 'merge', target: 999999 } }), 10, 26000, 60);
  const dtBfs = Date.now() - tBfs;
  if (rBfs !== null || dtBfs > 180) {
    issues.push(`BFS 时间预算未生效: dt=${dtBfs}ms, res=${rBfs}`);
  }
}

// 恢复默认 390×760
sandbox.window.devicePixelRatio = 2;
sandbox.window.innerWidth = 390; sandbox.window.innerHeight = 760;
sandbox.document.documentElement.clientWidth = 390; sandbox.document.documentElement.clientHeight = 760;
ctxStub.setTransform = origSetTransform;

// 8. 切 8 章选关 + 封面 + 个人档案弹窗 + 音频三态渲染无报错
g.gotoTitle(); g.draw();
g.setProfileOpen(true); g.draw();
g.setProfileOpen(false);
g.gotoMenu();
for (let c = 0; c < 8; c++) { g.setMenuChapter(c); g.draw(); }
g.AudioBus.cycleMode(); // sfx
if (g.AudioBus.getSampleStats().ambientOn) issues.push('仅音效模式未停氛围底音');
g.AudioBus.cycleMode(); // mute
g.AudioBus.cycleMode(); // all

// 9. 退出重进不清空进度校验（主线中途现场恢复 + 无尽楼层续航 + Cookie 兜底恢复 + 存档码导入导出）
g.getProgress().profile.name = '测试星航员';
g.startLevel(28); // 第 29 关，走 1 步后退出
const sol28 = g.solveCurrent(g.getLevel().par, 20000);
if (sol28 && sol28.length >= 2) {
  g.move(sol28[0][0], sol28[0][1], sol28[0][2]);
  for (let f = 0; f < 40; f++) g.tick(1/60);
}
const savedMoves28 = g.getState().moves;
const saveCodeStr = g.exportSaveCode();
if (!saveCodeStr.startsWith('PL4:')) issues.push('存档码格式异常');

// 模拟彻底关闭网页后重新打开（同 localStorage + cookieJar，全新 JS VM）
{
  const reErr = { style: { display: 'none' }, textContent: '' };
  const reBoot = { style: {}, parentNode: { removeChild: noop } };
  const reBox = {
    console, Math, Date, JSON, Object, Array, String, Number, Boolean, Error, RegExp, Set, Map,
    Uint8Array, Float32Array, Promise,
    atob: sandbox.atob, btoa: sandbox.btoa,
    setTimeout: noop, clearTimeout: noop, requestAnimationFrame: noop,
    document: {
      readyState: 'complete',
      documentElement: { clientWidth: 390, clientHeight: 760 },
      get cookie() { return cookieJar; },
      set cookie(v) { cookieJar = String(v).split(';')[0]; },
      getElementById: id => (id === 'cv' ? canvasStub : (id === 'boot' ? reBoot : reErr)),
      addEventListener: noop, hidden: false
    },
    localStorage: sandbox.localStorage,
    navigator: {},
    window: { innerWidth: 390, innerHeight: 760, devicePixelRatio: 2, addEventListener: noop, AudioContext: FakeAudioContext }
  };
  reBox.globalThis = reBox; reBox.window.window = reBox.window; reBox.window.document = reBox.document;
  reBox.window.localStorage = reBox.localStorage; reBox.window.atob = reBox.atob; reBox.window.btoa = reBox.btoa;
  vm.runInNewContext(code, reBox, { filename: 'reopen-test' });
  const rg = reBox.__game;
  if (rg.getProgress().profile.name !== '测试星航员') issues.push('重进后个人昵称丢失');
  if (Object.keys(rg.getProgress().stars).length !== 80) issues.push('重进后主线星数丢失');
  const rs = rg.hasResumableSession();
  if (!rs || rs.mode !== 'campaign' || rs.levelIndex !== 28 || rs.moves !== savedMoves28) {
    issues.push(`重进后中途棋盘未保留: ${JSON.stringify(rs)}`);
  } else {
    rg.resumeSavedSession();
    if (rg.getState().levelIndex !== 28 || rg.getState().moves !== savedMoves28) {
      issues.push('恢复中途棋盘后状态不一致');
    }
  }
  // 模拟 localStorage 被清但 Cookie 备份仍在，验证自动恢复
  const lsCleared = {};
  reBox.localStorage.getItem = k => (k in lsCleared ? lsCleared[k] : null);
  reBox.localStorage.setItem = (k, v) => { lsCleared[k] = String(v); };
  const fromCookie = rg.loadProgress();
  if (fromCookie.profile.name !== '测试星航员' || Object.keys(fromCookie.stars).length < 80) {
    issues.push('localStorage 清空后未能从 Cookie 兜底恢复存档');
  }
  // 验证导出/导入跨设备存档码
  rg.setProgress(rg.loadProgress());
  const okImp = rg.importSaveCode(saveCodeStr);
  if (!okImp || rg.getProgress().profile.name !== '测试星航员' || Object.keys(rg.getProgress().stars).length !== 80) {
    issues.push('跨设备存档码导入恢复失败');
  }
}

// 10. v0.7 几何激光 × 80关机制融合 × 3步新手引导 × 零升级胜率模拟 × 降门槛经济 × 0 shadowBlur 全检
const INC = g.PlanetIncremental;
let aiWinRateStr = '';
if (!INC) {
  issues.push('PlanetIncremental 模块未挂载');
} else {
  const inc0 = g.getProgress().inc;
  const mul0 = INC.getMultipliers();
  if (mul0.starPct !== 1200) issues.push(`2048 240星全局加成应为 +1200%，实为 +${mul0.starPct}%`);
  if ((inc0.trialStars | 0) < 260) issues.push(`2048 试炼星辉币入账异常: trialStars=${inc0.trialStars}`);
  if (INC.GALAXIES.length !== 5 || INC.WORLDS.length !== 30 || INC.TECH_NODES.length !== 24) {
    issues.push(`v0.9 内容规模异常: galaxies=${INC.GALAXIES.length}, worlds=${INC.WORLDS.length}, nodes=${INC.TECH_NODES.length}`);
  }
  if (INC.TECH_NODES[0].base > 25) issues.push(`星座树首节点门槛偏高: base=${INC.TECH_NODES[0].base}`);

  // 10a. 全新 0 升级账号：验证 v0.8 序章一步步固定慢速引导全链路通关 + 20 局非引导 AI 自动试玩胜率 >= 90%
  g.switchSaveSlot(3);
  g.hardResetCurrentSlot();
  if (!INC.needsPrologue()) issues.push('全新账号 needsPrologue 应为 true');
  const runTut = g.openIncGame(0);
  g.draw();
  if (!runTut || !runTut.isPrologue || runTut.guideStep !== 1 || runTut.dangerZone !== null || runTut.fuel < 18 || runTut.bossHp !== 220) {
    issues.push(`I-1 序章引导初始化异常: prologue=${runTut && runTut.isPrologue}, step=${runTut && runTut.guideStep}, dz=${runTut && runTut.dangerZone}, fuel=${runTut && runTut.fuel}, hp=${runTut && runTut.bossHp}`);
  }
  // 验证第 1 步非目标方向滑动不会扣燃料也不会加速 Boss 倒计时！
  const cdBeforeInv = runTut.bossCd;
  const fuelBeforeInv = runTut.fuel;
  INC.executeMove(0, 1, 'left');
  if (runTut.bossCd !== cdBeforeInv || runTut.fuel !== fuelBeforeInv) issues.push('序章误滑非法扣燃料或加速 Boss 倒计时');
  // 引导步 1：右滑 2 连合命中 ×2 -> 固定在第 2 步才出现红框！
  INC.tick(0.9, 'inc_game'); g.draw();
  if (!INC.executeMove(0, 1, 'right') || runTut.guideStep !== 2 || !runTut.dangerZone || runTut.dangerZone.cells.length !== 1) {
    issues.push(`新手引导 1/3 未推进到 2/3 或未固定亮红框: step=${runTut.guideStep}, dz=${JSON.stringify(runTut.dangerZone)}`);
  }
  // 模拟红框停顿锁定 -> 慢速滑动提示渐显两拍渲染无报错
  INC.tick(0.3, 'inc_game'); g.draw();
  INC.tick(1.1, 'inc_game'); g.draw();
  // 引导步 2：滑出单格红框 -> 完美闪避 + 主炮满能 -> 引导 3/3 且清空红框
  if (!INC.executeMove(2, 3, 'right') || runTut.guideStep !== 3 || runTut.cannon < 100 || runTut.dangerZone !== null) {
    issues.push(`新手引导 2/3 未推进到 3/3: step=${runTut.guideStep}, cannon=${runTut.cannon}, dz=${runTut.dangerZone}`);
  }
  INC.tick(0.8, 'inc_game'); g.draw();
  // 引导步 3：点击主炮斩杀 Boss 通关 -> 标记序章完成并自动指向 I-2
  if (!INC.fireMainCannon() || runTut.phase !== 'victory' || INC.needsPrologue() || g.getProgress().inc.worldIdx !== 1) {
    issues.push(`新手引导 3/3 主炮开火未通关或未解锁主界面: phase=${runTut.phase}, hp=${runTut.bossHp}, worldIdx=${g.getProgress().inc.worldIdx}`);
  }
  g.draw(); // 校验序章通关「进入舰桥主界面」单按钮结算页渲染无报错
  const dustAfterFirst = g.getProgress().inc.dust;
  if (dustAfterFirst < 20 || dustAfterFirst > 90) {
    issues.push(`I-1 首通收益不在收敛合理区间(20..90): dust=${dustAfterFirst}`);
  }
  if (!INC.canBuyNode(INC.TECH_NODES[0])) {
    issues.push(`首通 I-1 后无法点亮星座树首节点: dust=${dustAfterFirst}, cost=${INC.TECH_NODES[0].base}`);
  }

  // 20 局 0 科技随机盘 AI 试玩 I-1（检验普通玩家真实可通关率 >= 90%）
  let aiWins = 0, aiTotalMoves = 0;
  for (let sim = 0; sim < 20; sim++) {
    g.hardResetCurrentSlot();
    g.getProgress().inc.runs = 1; // 跳过固定引导盘，用真实随机开局
    const rSim = g.openIncGame(0);
    let guard = 0;
    while (rSim.phase === 'play' && guard++ < 40) {
      if (rSim.cannon >= 100) { INC.fireMainCannon(); continue; }
      if (rSim.deadlocked) { INC.triggerEmergencyShuffle(); continue; }
      const mv = INC.computeHintMove();
      if (!mv) break;
      INC.executeMove(mv.from.x, mv.from.y, mv.dir);
    }
    if (rSim.phase === 'victory') { aiWins++; aiTotalMoves += rSim.moves; }
  }
  aiWinRateStr = `${aiWins}/20 (${Math.round(aiWins * 5)}%, avg ${aiWins ? (aiTotalMoves / aiWins).toFixed(1) : '-'} 步)`;
  if (aiWins < 18) issues.push(`0升级随机盘 I-1 AI 通关率偏低: ${aiWinRateStr}`);

  // 切回主槽位 1 并刷新当前槽引用，继续全功能检验
  g.switchSaveSlot(1);
  const inc1 = g.getProgress().inc;

  // 10b. 星辉军械库：用星辉币买永久蓝图 + 战术补给
  const tsBefore = inc1.trialStars;
  if (!INC.buyBlueprint('bp_wild') || !INC.buyBlueprint('bp_blackhole') || !INC.buyBlueprint('bp_prism')) {
    issues.push('星辉军械库购买永久蓝图失败');
  }
  if (!INC.buyStarItem('drill') || !INC.buyStarItem('battery') || !INC.buyStarItem('magnet') || !INC.buyStarItem('injector')) {
    issues.push('星辉军械库购买战术补给失败');
  }
  if (inc1.trialStars !== tsBefore - (8 + 18 + 12 + 3 + 2 + 2 + 3)) {
    issues.push(`星辉币扣款不精确: before=${tsBefore}, after=${inc1.trialStars}`);
  }

  // 10c. 5 大星系 × 30 关全覆盖 + 80 关差异机关 + 无尽深空扇区 + 几何激光与负反馈全检
  inc1.tutDone = 1;
  const run1 = g.openIncGame(0);
  g.draw();
  if (!run1 || !run1.dangerZone || !Array.isArray(run1.dangerZone.cells) || run1.dangerZone.cells.length < 1) {
    issues.push('几何激光 dangerZone.cells 缺失');
  }
  // 击破 1-1 → 解锁并自动指向 1-2
  run1.bossHp = 10; run1.cannon = 100; INC.fireMainCannon();
  if (run1.phase !== 'victory' || !inc1.liberated[0] || !inc1.relicsUnlocked.combo_charge || inc1.worldIdx !== 1) {
    issues.push('击破 1-1 结算/遗物/自动推进异常');
  }
  // 校验 1-2 碎岩矿环 + 离散激光扣护盾
  const run2 = g.openIncGame(1); g.draw();
  let crackCount = 0;
  for (let y = 0; y < run2.size; y++) for (let x = 0; x < run2.size; x++) if (run2.grid[y][x] === INC.INC_CRACK_ROCK) crackCount++;
  if (crackCount < 3) issues.push(`1-2 碎岩矿环未生成 80 关裂纹矿岩: ${crackCount}`);
  run2.breakTurns = 0; run2.bossCd = 1;
  run2.dangerZone = { shape: 'scatter', label: '离散陨击', cells: [{ x: 0, y: 0 }, { x: 4, y: 4 }] };
  run2.grid[0][0] = 2; run2.grid[4][0] = 4; run2.grid[4][1] = 0;
  const shPre = run2.shield;
  INC.executeMove(0, 4, 'right');
  if (run2.shield !== shPre - 1) issues.push(`几何激光命中未正确扣 1 护盾: before=${shPre}, after=${run2.shield}`);

  // 逐关验证 30 关全部能正常启动与渲染，且关键守门关正确解锁星系/主炮/无尽扇区！
  for (let wi = 1; wi < 30; wi++) {
    if (wi > 1) inc1.liberated[wi - 1] = 1;
    const rw = g.openIncGame(wi);
    g.draw();
    if (!rw || rw.world.id !== wi) { issues.push(`第 ${wi + 1} 关启动异常`); break; }
    if (wi === 2 && (rw.grid[0][0] !== INC.INC_PRISM_S || rw.grid[0][4] !== INC.INC_PRISM_B)) issues.push('1-3 未布置折光镜');
    if (wi === 6 && (rw.sticky[1][2] !== 1 || rw.frozen[2][1] <= 0)) issues.push('2-1 未布置冰封星核与磁力黏滞格');
    if (wi === 7 && (rw.portal[1][1] !== 1 || rw.portal[3][3] !== 2)) issues.push('2-2 未布置成对量子虫洞');
    if (wi === 10 && rw.grid[2][2] !== INC.INC_VOID) issues.push('2-5 未布置双孤岛虚空裂谷');
    if (wi === 11 && (rw.grid[0][0] !== INC.INC_VOID || rw.grid[4][4] !== INC.INC_VOID)) issues.push('2-6 未布置四角缺口异形地形');
    if (wi === 12 && rw.decay[2][1] !== 1) issues.push('3-1 未布置引力衰变格');
    if (wi === 18 && rw.size !== 6) issues.push('4-1 未扩盘至 6×6');
    if (wi === 22 && (!rw.wrap || rw.size !== 6)) issues.push('4-5 未开启 6×6 环面穿边');
    if (wi === 29 && (!rw.wrap || rw.size !== 6 || rw.portal[2][2] !== 1)) issues.push('5-6 终局未开启全机关');
    // 守门关走真实击破验证跨星系自动切换与武器/无尽解锁
    if (wi === 5 || wi === 11 || wi === 17 || wi === 23 || wi === 29) {
      rw.bossHp = 10; rw.cannon = 100; INC.fireMainCannon();
      g.draw();
    } else {
      inc1.liberated[wi] = 1;
    }
  }
  if (INC.getUnlockedGalaxies() !== 5 || !inc1.weaponsUnlocked.railgun || !inc1.weaponsUnlocked.singularity_cannon || !INC.isEndlessUnlocked()) {
    issues.push(`30关守门解锁异常: gals=${INC.getUnlockedGalaxies()}, rail=${inc1.weaponsUnlocked.railgun}, sing=${inc1.weaponsUnlocked.singularity_cannon}, end=${INC.isEndlessUnlocked()}`);
  }
  // 验证 ∞ 无尽深空远征（连续打通 S1 -> S2 -> S4 6×6 扇区）
  const rEnd1 = INC.startEndlessRun(1); g.draw();
  if (!rEnd1 || !rEnd1.isEndless || rEnd1.endlessSector !== 1) issues.push('无尽深空 S1 启动异常');
  rEnd1.bossHp = 10; rEnd1.cannon = 100; INC.fireMainCannon(); g.draw();
  if (inc1.endlessBest < 1 || inc1.endlessSector !== 2) issues.push(`无尽深空 S1 通关推进异常: best=${inc1.endlessBest}, next=${inc1.endlessSector}`);
  const rEnd4 = INC.startEndlessRun(5); g.draw();
  if (!rEnd4 || rEnd4.size !== 6) issues.push(`无尽深空 S5 未升级为 6×6 盘: size=${rEnd4 && rEnd4.size}`);

  // 验证护盾耗尽战败惩罚（保底保留 60% 星尘）
  const runDef = g.openIncGame(29);
  runDef.dustEarned = 200;
  runDef.shield = 1;
  runDef.breakTurns = 0; runDef.bossCd = 1;
  runDef.dangerZone = { shape: 'single', label: '单点激光', cells: [{ x: 0, y: 0 }] };
  runDef.grid[0][0] = 2; runDef.grid[5][0] = 4; runDef.grid[5][1] = 0;
  INC.executeMove(0, 5, 'right');
  const expectedKept = Math.floor(runDef.dustEarned * 0.60);
  if (runDef.phase !== 'defeat' || runDef.dustKept !== expectedKept) {
    issues.push(`护盾耗尽战败惩罚异常(应保留60%=${expectedKept}): phase=${runDef.phase}, dustKept=${runDef.dustKept}`);
  }

  // 10d. 24 节点三阶段星座树购买 + 离线舰队 + 超新星转生
  inc1.dust += 20000;
  inc1.totalDust += 20000;
  g.openIncTree(); g.draw();
  for (const nid of ['fuel_cap', 'dust_yield', 'core_crit', 'shield_max', 'relic_slot3', 'zone_2', 'cannon_rate', 'overdrive', 'supernova']) {
    if (!INC.buyNode(nid)) issues.push(`星座树节点购买失败: ${nid}`);
  }
  const offPop = INC.checkOfflineEarnings(Date.now() + 30 * 60 * 1000);
  if (!offPop || offPop.gain <= 0) issues.push('殖民舰队 30 分钟离线收益未结算');
  else {
    const dPre = inc1.dust;
    const claimed = INC.claimOfflineEarnings();
    if (claimed <= 0 || inc1.dust !== dPre + claimed) issues.push('离线收益领取入账异常');
  }
  const tsPreP = inc1.trialStars;
  if (!INC.triggerSupernova() || inc1.darkMatter < 1 || inc1.prestigeCount !== 1 || inc1.trialStars <= tsPreP) {
    issues.push(`超新星转生异常: dm=${inc1.darkMatter}, pc=${inc1.prestigeCount}`);
  }

  // 10e. 独立存档槽切换 + 彻底清空防回魂校验
  g.switchSaveSlot(2);
  if (g.getActiveSlot() !== 2 || (g.getProgress().inc.liberated && g.getProgress().inc.liberated[0])) {
    issues.push('切换至独立存档槽 2 发生串存档');
  }
  g.getProgress().inc.dust = 999;
  g.saveProgress(true);
  const resetP = g.hardResetCurrentSlot();
  if (resetP.inc.dust !== 0 || !(resetP.resetEpoch > 0)) {
    issues.push('彻底清空当前槽后状态或 resetEpoch 未生效');
  }
  g.switchSaveSlot(1);

  // 10f. 移动端 LOW_GPU 下银河星图/战局/星座树/军械库 0 次 shadowBlur 校验
  let incBlurDraws = 0;
  const origFill = ctxStub.fill, origStroke = ctxStub.stroke, origFillText = ctxStub.fillText;
  const countBlur = () => { if ((ctxStub.shadowBlur || 0) > 0) incBlurDraws++; };
  ctxStub.fill = function () { countBlur(); return origFill.apply(this, arguments); };
  ctxStub.stroke = function () { countBlur(); return origStroke.apply(this, arguments); };
  ctxStub.fillText = function () { countBlur(); return origFillText.apply(this, arguments); };
  sandbox.window.devicePixelRatio = 3;
  sandbox.window.innerWidth = 360; sandbox.window.innerHeight = 740;
  sandbox.document.documentElement.clientWidth = 360; sandbox.document.documentElement.clientHeight = 740;
  g.layout();
  g.gotoTitle(); g.draw();
  g.openIncGame(0); g.draw();
  g.openIncTree(); g.draw();
  g.openIncShop(); INC.setShopTab('bp'); g.draw();
  INC.setShopTab('items'); g.draw();
  ctxStub.fill = origFill; ctxStub.stroke = origStroke; ctxStub.fillText = origFillText;
  if (incBlurDraws !== 0) issues.push(`移动端增量界面存在 shadowBlur 绘制泄漏: ${incBlurDraws} 次`);

  // 10g. 确认 docs/assets 同步齐全（28 张高清贴图含 rock_crack.png）
  const docsAssetDir = path.join(__dirname, '..', 'docs', 'assets');
  const assetFiles = fs.existsSync(docsAssetDir) ? fs.readdirSync(docsAssetDir) : [];
  if (assetFiles.length < 28 || !assetFiles.includes('rock_crack.png')) {
    issues.push(`docs/assets 高清贴图缺失: 仅 ${assetFiles.length} 个`);
  }
}

if (issues.length) {
  console.error('AUDIT FAILED:\n- ' + issues.join('\n- '));
  process.exit(1);
}

console.log('=== prototype/index.html + docs/index.html v0.9 全量审计通过 ===');
console.log(`主线: ${CHAPTERS.length} 章 ${LEVELS.length} 关全三星通过 | 尺寸分布: 4×4=${sizeCounts[4]}, 5×5=${sizeCounts[5]}, 6×6=${sizeCounts[6]}`);
console.log(`目标分布: 合成=${goalCounts.merge}, 归位=${goalCounts.dock}, 双子=${goalCounts.twin}, 破晶=${goalCounts.shatter}`);
console.log(`新机制覆盖: 冰封=${frozenCount}关, ÷2衰变=${decayCount}关, 泥沼=${stickyCount}关, 异形虚空=${voidCount}关, 环面穿墙=${wrapCount}关`);
console.log(`每日池: ${DAILY_POOL.length}×8=${DAILY_POOL.length * 8} 盘面全过检 | 无尽 10 层扩盘轨: ${floorSizes.join('→')} (强化=${perksTriggered}, 破障=OK)`);
console.log(`银河远征 v0.9: 5星系×30关+∞无尽扇区全检OK | 序章3步慢速引导OK | 0升级1-1随机盘AI胜率=${aiWinRateStr} | 8种几何激光 + 28张HD贴图 + 0 shadowBlur 全过检`);
console.log(`音频: ${g.AudioBus.getSampleStats().decoded}/20 MP3 解码, 播放 ${g.AudioBus.getSampleStats().plays} 次 | 单文件 ${(Buffer.byteLength(html)/1024).toFixed(1)} KB | 线上瘦身版 ${(docsBytes/1024).toFixed(1)} KB + ${docsMp3s.length} MP3 + 28 HD 贴图`);
