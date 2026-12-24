// 关卡审计工具 v5：全 50 关（5章×10关）独立求解 + 实跑三星 + 5章标签页命中 + AudioBus v4（真实 CC0 水晶 MP3 采样库）全链路回归
// 用法：node tools/audit-levels.js

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const v3 = require('./v3-gen');

const AUDIO_DIR = path.join(__dirname, '..', 'prototype', 'audio');
const GAME = path.join(__dirname, '..', 'prototype', 'index.html');
const html = fs.readFileSync(GAME, 'utf8');
// 直接按浏览器顺序执行 prototype/index.html 中全部内联 <script>（验证单文件自包含，无需任何外链 .js）
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim().length > 0);
if (scripts.length < 3) throw new Error(`prototype/index.html 内联脚本数不足(${scripts.length})，请运行 node tools/sync-prototype.js`);

/* ---- 假 canvas + 完整假 WebAudio（验证真实 MP3 采样解码、BufferSource、Convolver、Compressor、StereoPanner） ---- */
const noop = () => {};
const ctx = new Proxy({
  createLinearGradient: () => ({ addColorStop: noop }),
  createRadialGradient: () => ({ addColorStop: noop })
}, { get(o, k) { return (k in o) ? o[k] : (() => {}); }, set(o, k, v) { o[k] = v; return true; } });

const canvas = {
  width: 0, height: 0, style: {}, getContext: () => ctx, addEventListener: noop,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 780 })
};

const audioStats = { decoded: 0, bufSrc: 0, convolver: 0, comp: 0, panner: 0 };
const param = () => ({ value: 0.5, setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop, cancelScheduledValues: noop });

function FakeAudioContext() {
  this.currentTime = 0;
  this.sampleRate = 44100;
  this.state = 'running';
  this.destination = {};
  this.createGain = () => ({ gain: param(), connect: noop });
  this.createBuffer = (c, len) => ({ duration: len / 44100, getChannelData: () => new Float32Array(len) });
  this.createBufferSource = () => {
    audioStats.bufSrc++;
    return { buffer: null, loop: false, loopStart: 0, loopEnd: 0, playbackRate: param(), connect: noop, start: noop, stop: noop };
  };
  this.createConvolver = () => { audioStats.convolver++; return { buffer: null, connect: noop }; };
  this.createDynamicsCompressor = () => {
    audioStats.comp++;
    return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: noop };
  };
  this.createStereoPanner = () => { audioStats.panner++; return { pan: param(), connect: noop }; };
  this.decodeAudioData = (ab, ok) => {
    audioStats.decoded++;
    const fakeBuf = { duration: 1.0, byteLength: ab ? ab.byteLength : 0 };
    if (ok) ok(fakeBuf);
    return Promise.resolve(fakeBuf);
  };
}

const sandbox = {
  console,
  Float32Array,
  Uint8Array,
  atob: s => Buffer.from(s, 'base64').toString('binary'),
  localStorage: { getItem: () => null, setItem: noop },
  window: { innerWidth: 390, innerHeight: 780, devicePixelRatio: 2, addEventListener: noop, AudioContext: FakeAudioContext },
  document: { getElementById: id => (id === 'cv' ? canvas : null), body: { style: {} }, documentElement: { clientWidth: 390, clientHeight: 780 } },
  requestAnimationFrame: noop,
  setTimeout,
  setInterval: () => 1,
  clearInterval: noop,
  performance: { now: () => Date.now() }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (let si = 0; si < scripts.length; si++) {
  vm.runInContext(scripts[si], sandbox, { filename: `index.html#script${si}` });
}
const g = sandbox.__game;
if (!g) throw new Error('游戏未初始化：__game 为空');
g.AudioBus.unlock();

const isPow2 = v => v >= 2 && (v & (v - 1)) === 0;

console.log('关  章  棋子 目标  par 解  连合  折/翻/洞/x2/波/碎  实跑  备注');
console.log('-'.repeat(78));

let fatal = 0;
const sigs = new Map();

for (let i = 0; i < g.LEVELS.length; i++) {
  const L = g.LEVELS[i];
  const issues = [];
  const used = new Set();

  const checkCoord = (x, y, label) => {
    if (x < 0 || x > 3 || y < 0 || y > 3) issues.push(`${label}越界`);
    const k = y * 4 + x;
    if (used.has(k)) issues.push(`${label}重叠(${x},${y})`);
    used.add(k);
  };

  for (const [x, y, v] of L.tiles) {
    if (!isPow2(v)) issues.push(`非法值${v}`);
    checkCoord(x, y, '棋子');
  }
  for (const [x, y] of (L.rocks || [])) checkCoord(x, y, '陨石');
  for (const [x, y] of (L.cracks || [])) checkCoord(x, y, '脆石');
  for (const [x, y, k] of (L.prisms || [])) {
    if (k !== '/' && k !== '\\') issues.push('非法棱镜');
    checkCoord(x, y, '棱镜');
  }
  for (const [x, y, k] of (L.flips || [])) {
    if (k !== '/' && k !== '\\') issues.push('非法翻转镜');
    checkCoord(x, y, '翻转镜');
  }
  const pCounts = {};
  for (const [x, y, id] of (L.portals || [])) {
    pCounts[id] = (pCounts[id] || 0) + 1;
    checkCoord(x, y, '虫洞');
  }
  for (const id of Object.keys(pCounts)) {
    if (pCounts[id] !== 2) issues.push(`虫洞${id}不成对`);
  }
  for (const [x, y] of (L.pads || [])) {
    if (x < 0 || x > 3 || y < 0 || y > 3) issues.push('跃迁格越界');
    if (used.has(y * 4 + x)) issues.push(`跃迁格压在实体上(${x},${y})`);
  }

  if (!isPow2(L.target)) issues.push(`非法目标${L.target}`);
  if (L.steps !== L.par + 2) issues.push(`步数非par+2`);

  const board = v3.buildBoard(L);
  const sig = board.g.join(',') + '|' + board.p.join('');
  if (sigs.has(sig)) issues.push(`与第${sigs.get(sig) + 1}关重复`);
  else sigs.set(sig, i);

  const r = v3.solve(board.g, board.p, L.target, L.steps, 300000);

  let runOk = false;
  if (r.par > 0) {
    if (r.par !== L.par) issues.push(`par不符 表${L.par}/解${r.par}`);
    g.loadLevel(i);
    runOk = true;
    for (const step of r.path) {
      const [x, y, dir] = step.mv;
      if (!g.move(x, y, dir)) { runOk = false; break; }
      for (let f = 0; f < 90 && g.getAnim(); f++) {
        g.tick(1 / 60);
        if (f % 15 === 0) g.drawGame();
      }
    }
    const s = g.getState();
    if (!(s.status === 'win' && s.moves === L.par && s.stars === 3)) {
      runOk = false;
      issues.push(`实跑状态=${s.status}/步=${s.moves}/星=${s.stars}`);
    }
  } else {
    issues.push(r.capped ? '求解超限' : '无解');
  }

  if (issues.length) fatal++;
  const feat = `${r.bounces || 0}/${r.flips || 0}/${r.portals || 0}/${r.boosts || 0}/${r.shockwaves || 0}/${r.shatters || 0}`;
  console.log(
    `${String(i + 1).padStart(2)}  C${(L.chapter || 0) + 1}   ${String(L.tiles.length).padStart(2)}  ` +
    `${String(L.target).padStart(4)}  ${String(L.par).padStart(2)}  ${String(r.par).padStart(2)}   ` +
    `${String(r.maxMerges || 0).padStart(2)}   ${feat.padStart(16)}   ${(runOk ? '✓' : '✗').padStart(3)}   ${issues.join('; ')}`
  );
}

/* ---- 专项回归 ---- */
const extra = [];

// 1. 5 章标签命中 + 全部 50 张选关卡片命中区校验
g.layout();
if (!g.getProgress().sandbox) extra.push('默认试玩全开未生效');
if (g.LEVELS.length !== 50) extra.push(`关卡数量为 ${g.LEVELS.length} 非 50`);
g.gotoMenu();
for (let c = 0; c < g.CHAPTERS.length; c++) {
  const tr = g.V.menu.chTabs[c];
  if (g.hitChapterTab(tr.x + tr.w / 2, tr.y + tr.h / 2) !== c) {
    extra.push(`章节标签 ${c + 1} 命中失败`);
  }
  g.setMenuChapter(c);
  g.drawMenu();
  const ch = g.CHAPTERS[c];
  for (let k = 0; k < ch.count; k++) {
    const cr = g.V.menu.cardRects[k];
    if (g.hitCard(cr.x + cr.w / 2, cr.y + cr.h / 2) !== ch.start + k) {
      extra.push(`第 ${ch.start + k + 1} 关卡片命中失败`);
      break;
    }
  }
}

// 2. 免费撤销恢复棋盘 + ×2 跃迁格 + 翻转镜朝向（测第 25 关 折光跃迁）
g.loadLevel(24);
const snapG = JSON.stringify(g.getState().grid);
const snapP = JSON.stringify(g.getState().pads);
g.move(0, 1, 'right');
if (g.getState().pads[1][1] !== 0) extra.push('×2 未消耗');
if (g.getState().grid[1][2] !== g.FLIP_BACK) extra.push('翻转镜未自转');
if (!g.undo()) extra.push('撤销失败');
if (JSON.stringify(g.getState().grid) !== snapG || JSON.stringify(g.getState().pads) !== snapP || g.getState().moves !== 0) {
  extra.push('撤销未完整复原');
}

// 3. 第 50 关（星爆终曲）真 BFS 提示 + 冲击波预览渲染
g.loadLevel(49);
if (!g.requestHint()) extra.push('第50关提示失败');
g.getState().selected = { x: 0, y: 1 };
g.getState().preview = g.computeMove(0, 1, 'right');
g.drawGame();
g.gotoTitle(); g.draw();

// 4. 三态声音按钮循环 + 真实颂钵氛围启停验证（all -> sfx -> mute -> all）
const s0 = g.AudioBus.getSampleStats();
if (!s0.ambientOn) extra.push('初始all模式氛围底音未启动');
const m1 = g.AudioBus.cycleMode();
const s1 = g.AudioBus.getSampleStats();
if (s1.ambientOn) extra.push('sfx模式氛围底音未停止');
const m2 = g.AudioBus.cycleMode();
const m3 = g.AudioBus.cycleMode();
const s3 = g.AudioBus.getSampleStats();
if (m1 !== 'sfx' || m2 !== 'mute' || m3 !== 'all' || !s3.ambientOn) extra.push(`声音模式切换异常:${m1},${m2},${m3},amb=${s3.ambientOn}`);

// 5. AudioBus v4 真实 CC0 MP3 采样库校验（17 文件完整性 + 全部解码 + 实跑采样播放 + 混响/压缩/声像）
const expectedAudio = ['select','tap','tab','move','hit','undo','merge','bounce','flip','boost','portal','shockwave','shatter','superchain','win','fail','ambient'];
let totalMp3Bytes = 0;
for (const k of expectedAudio) {
  const fp = path.join(AUDIO_DIR, `${k}.mp3`);
  if (!fs.existsSync(fp) || fs.statSync(fp).size < 1000) extra.push(`缺少或损坏音频:${k}.mp3`);
  else totalMp3Bytes += fs.statSync(fp).size;
}
if (s3.decoded !== expectedAudio.length || s3.plays < 150 || audioStats.convolver < 1 || audioStats.comp < 1 || audioStats.panner < 10) {
  extra.push(`真实采样音频引擎异常: stats=${JSON.stringify(s3)} dsp=${JSON.stringify(audioStats)}`);
}

console.log('-'.repeat(78));
if (extra.length) {
  fatal += extra.length;
  console.log('专项回归失败：', extra.join('; '));
} else {
  console.log(
    `专项回归：5章标签+50卡命中 ✓ · 撤销复原 ✓ · 50关预览渲染 ✓ · 三态声音与氛围启停 ✓ · ` +
    `真实CC0水晶采样(${s3.decoded}/17首 ${(totalMp3Bytes/1024).toFixed(1)}KB, 实播=${s3.plays}次, 混响=${audioStats.convolver} 压缩=${audioStats.comp} 声像=${audioStats.panner}) ✓`
  );
}

if (fatal === 0) {
  console.log(`结论：全部 ${g.LEVELS.length} 关（5章×10关全机制）通过独立审计与实跑三星校验。`);
} else {
  console.log(`结论：发现 ${fatal} 项问题 ❌`);
}
process.exit(fatal ? 1 : 0);
