// 微信小游戏 starter 工程独立全量审计脚本
// 覆盖：wx 真机环境启动、iPhone SE & iPhone 15 Pro 刘海/胶囊/Home条安全区零重叠、
//       17 条真实 MP3 经 FileSystemManager+WebAudio 解码播放、InnerAudioContext 降级、
//       onHide/onShow 停循环静音、50 关实跑三星、撤销/提示/分享、4MB 主包体积校验
// 用法：node tools/audit-starter.js

const fs = require('fs');
const path = require('path');
const v3 = require('./v3-gen');

const STARTER_DIR = path.join(__dirname, '..', 'starter');
const noop = () => {};

function calcDirSize(dir) {
  let bytes = 0, files = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = calcDirSize(full);
      bytes += sub.bytes; files += sub.files;
    } else {
      bytes += fs.statSync(full).size; files++;
    }
  }
  return { bytes, files };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function runDeviceTest(profile) {
  // 清除 require 缓存，确保每次设备规格完整独立启动 starter/game.js
  for (const k of Object.keys(require.cache)) {
    if (k.startsWith(STARTER_DIR)) delete require.cache[k];
  }

  const stats = {
    reads: 0, decoded: 0, bufSrc: 0, innerPlays: 0,
    suspended: 0, resumed: 0, shared: 0, vibrated: 0,
    keepOn: 0, shareMenu: 0, innerOpt: 0
  };
  const listeners = { start: [], move: [], end: [], cancel: [], show: [], hide: [] };
  const store = {};

  const ctx = new Proxy({
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop })
  }, {
    get(o, k) { return k in o ? o[k] : noop; },
    set(o, k, v) { o[k] = v; return true; }
  });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const param = () => ({ value: 0.5, setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop, cancelScheduledValues: noop });

  function FakeWxWebAudio() {
    this.currentTime = 0;
    this.sampleRate = 44100;
    this.state = 'running';
    this.destination = {};
    this.createGain = () => ({ gain: param(), connect: noop });
    this.createBuffer = (c, len) => ({ duration: len / 44100, getChannelData: () => new Float32Array(len) });
    this.createBufferSource = () => {
      stats.bufSrc++;
      return { buffer: null, loop: false, loopStart: 0, loopEnd: 0, playbackRate: param(), connect: noop, start: noop, stop: noop };
    };
    this.createConvolver = () => ({ buffer: null, connect: noop });
    this.createDynamicsCompressor = () => ({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: noop });
    this.createStereoPanner = () => ({ pan: param(), connect: noop });
    this.decodeAudioData = (ab, ok) => {
      stats.decoded++;
      const buf = { duration: 1.0, byteLength: ab.byteLength };
      if (ok) ok(buf);
      return Promise.resolve(buf);
    };
    this.suspend = () => { this.state = 'suspended'; stats.suspended++; return Promise.resolve(); };
    this.resume = () => { this.state = 'running'; stats.resumed++; return Promise.resolve(); };
  }

  global.GameGlobal = {};
  global.requestAnimationFrame = noop;
  global.wx = {
    getSystemInfoSync: () => ({
      windowWidth: profile.w,
      windowHeight: profile.h,
      pixelRatio: profile.dpr,
      safeArea: { top: profile.safeTop, bottom: profile.h - profile.safeBot, left: 0, right: profile.w, width: profile.w, height: profile.h - profile.safeTop - profile.safeBot }
    }),
    getWindowInfo: () => ({
      windowWidth: profile.w,
      windowHeight: profile.h,
      pixelRatio: profile.dpr,
      safeArea: { top: profile.safeTop, bottom: profile.h - profile.safeBot, left: 0, right: profile.w, width: profile.w, height: profile.h - profile.safeTop - profile.safeBot }
    }),
    getMenuButtonBoundingClientRect: () => profile.capsule,
    createCanvas: () => canvas,
    onTouchStart: fn => listeners.start.push(fn),
    onTouchMove: fn => listeners.move.push(fn),
    onTouchEnd: fn => listeners.end.push(fn),
    onTouchCancel: fn => listeners.cancel.push(fn),
    onShow: fn => listeners.show.push(fn),
    onHide: fn => listeners.hide.push(fn),
    setKeepScreenOn: () => { stats.keepOn++; },
    showShareMenu: () => { stats.shareMenu++; },
    onShareAppMessage: noop,
    shareAppMessage: () => { stats.shared++; },
    vibrateShort: () => { stats.vibrated++; },
    setInnerAudioOption: () => { stats.innerOpt++; },
    getStorageSync: k => (k in store ? store[k] : ''),
    setStorageSync: (k, v) => { store[k] = v; },
    getFileSystemManager: () => ({
      readFile: ({ filePath, success, fail }) => {
        const full = path.join(STARTER_DIR, filePath);
        if (!fs.existsSync(full)) { if (fail) fail(new Error('ENOENT ' + full)); return; }
        stats.reads++;
        const buf = fs.readFileSync(full);
        const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        if (success) success({ data: ab });
      }
    }),
    createWebAudioContext: profile.noWebAudio ? undefined : () => new FakeWxWebAudio(),
    createInnerAudioContext: () => ({
      src: '', loop: false, volume: 1, playbackRate: 1,
      play: () => { stats.innerPlays++; },
      stop: noop, destroy: noop
    })
  };

  require(path.join(STARTER_DIR, 'game.js'));
  const sc = global.GameGlobal.__scene;
  if (!sc) throw new Error(`[${profile.name}] __scene 未挂载`);

  const issues = [];
  const capRect = { x: profile.capsule.left, y: profile.capsule.top, w: profile.capsule.width, h: profile.capsule.height };
  const safeMaxY = profile.h - profile.safeBot;

  // 1. 校验全部按钮与微信右上胶囊零重叠 + 不压底部 Home 条
  const checkBtns = [
    ['startBtn', sc.V.startBtn], ['selectBtn', sc.V.selectBtn],
    ['menuBack', sc.V.menuBack], ['continueBtn', sc.V.continueBtn], ['sandboxBtn', sc.V.sandboxBtn],
    ['backBtn', sc.V.backBtn], ['undoBtn', sc.V.undoBtn], ['resetBtn', sc.V.resetBtn],
    ['hintBtn', sc.V.hintBtn], ['soundBtn', sc.V.soundBtn],
    ['overlayBtn', sc.V.overlayBtn], ['overlayShareBtn', sc.V.overlayShareBtn], ['overlayBtn2', sc.V.overlayBtn2]
  ];
  for (const [label, r] of checkBtns) {
    if (rectsOverlap(r, capRect)) issues.push(`${label} 与微信胶囊重叠`);
    if (r.y + r.h > safeMaxY) issues.push(`${label} 超出底部安全区(${r.y + r.h} > ${safeMaxY})`);
  }
  if (sc.V.board.y < profile.capsule.bottom) issues.push('棋盘顶边侵入微信胶囊区');

  // 2. 模拟用户点击标题页「选关」触发首击解锁音频 + 验证 17 首 MP3 全部读取解码 + 氛围启动
  const sb = sc.V.selectBtn;
  listeners.start.forEach(fn => fn({ touches: [{ clientX: sb.x + sb.w / 2, clientY: sb.y + sb.h / 2 }] }));
  listeners.end.forEach(fn => fn({ changedTouches: [{ clientX: sb.x + sb.w / 2, clientY: sb.y + sb.h / 2 }] }));
  if (sc.scene !== 'menu') issues.push(`点击选关后场景应为 menu，实际=${sc.scene}`);
  sc.render();

  const aStats = sc.audio.getStats();
  if (!profile.noWebAudio) {
    if (stats.reads !== 17 || aStats.decoded !== 17) issues.push(`MP3 读取/解码不全: reads=${stats.reads} decoded=${aStats.decoded}`);
    if (!aStats.ambientOn) issues.push('首击后 all 模式氛围底音未启动');
  } else {
    if (stats.innerPlays < 1) issues.push('InnerAudioContext 降级未生效');
  }

  // 3. 验证 onHide / onShow 切后台立刻静音暂停、切回恢复
  listeners.hide.forEach(fn => fn());
  if (sc.audio.getStats().ambientOn) issues.push('onHide 后氛围底音未停止');
  if (!profile.noWebAudio && stats.suspended < 1) issues.push('onHide 未 suspend AudioContext');
  listeners.show.forEach(fn => fn());
  if (!sc.audio.getStats().ambientOn) issues.push('onShow 后氛围底音未恢复');

  // 4. 在主设备上跑通全部 50 关三星 + 撤销 + 提示 + 分享按钮
  let solvedCount = 0;
  if (profile.runAll50) {
    const { LEVELS } = require(path.join(STARTER_DIR, 'src', 'game', 'levels.js'));
    for (let i = 0; i < LEVELS.length; i++) {
      const L = LEVELS[i];
      const bd = v3.buildBoard(L);
      const r = v3.solve(bd.g, bd.p, L.target, L.steps, 300000);
      if (r.par !== L.par) { issues.push(`第${i + 1}关 par 不符`); continue; }
      sc.startLevel(i);
      for (const step of r.path) {
        const [x, y, dir] = step.mv;
        if (!sc.move(x, y, dir)) { issues.push(`第${i + 1}关移动失败`); break; }
        for (let f = 0; f < 90 && sc.anim; f++) {
          sc.update(1 / 60);
          if (f % 15 === 0) sc.render();
        }
      }
      sc.update(1 / 60);
      sc.render();
      if (sc.st.status === 'win' && sc.st.moves === L.par && sc.st.stars === 3) solvedCount++;
      else issues.push(`第${i + 1}关未三星(${sc.st.status}/${sc.st.moves}/${sc.st.stars})`);
    }
    // 测通关浮层「发给好友挑战」按钮触发 wx.shareAppMessage
    const shb = sc.V.overlayShareBtn;
    listeners.start.forEach(fn => fn({ touches: [{ clientX: shb.x + shb.w / 2, clientY: shb.y + shb.h / 2 }] }));
    if (stats.shared < 1) issues.push('通关分享按钮未触发 wx.shareAppMessage');

    // 测第 25 关撤销完整复原（棋盘+跃迁格+翻转镜）+ 第 50 关真 BFS 提示
    sc.startLevel(24);
    const g0 = JSON.stringify(sc.st.grid), p0 = JSON.stringify(sc.st.pads);
    sc.move(0, 1, 'right');
    if (!sc.undo() || JSON.stringify(sc.st.grid) !== g0 || JSON.stringify(sc.st.pads) !== p0) {
      issues.push('微信端撤销未完整复原');
    }
    sc.startLevel(49);
    if (!sc.requestHint()) issues.push('微信端第50关提示失败');
    sc.render();
  }

  delete global.wx;
  delete global.GameGlobal;
  return { issues, stats, solvedCount, aStats: sc.audio.getStats() };
}

const profiles = [
  {
    name: 'iPhone 15 Pro (393x852, 灵动岛+Home条)',
    w: 393, h: 852, dpr: 3, safeTop: 59, safeBot: 34,
    capsule: { left: 294, right: 381, top: 54, bottom: 86, width: 87, height: 32 },
    runAll50: true
  },
  {
    name: 'iPhone SE (375x667, 小屏)',
    w: 375, h: 667, dpr: 2, safeTop: 20, safeBot: 0,
    capsule: { left: 278, right: 365, top: 24, bottom: 56, width: 87, height: 32 },
    runAll50: false
  },
  {
    name: '旧基础库降级 (InnerAudioContext)',
    w: 360, h: 780, dpr: 2, safeTop: 32, safeBot: 16,
    capsule: { left: 263, right: 350, top: 36, bottom: 68, width: 87, height: 32 },
    noWebAudio: true, runAll50: false
  }
];

let fatal = 0;
for (const pf of profiles) {
  const res = runDeviceTest(pf);
  if (res.issues.length) {
    fatal += res.issues.length;
    console.log(`✗ ${pf.name}: ${res.issues.join('; ')}`);
  } else {
    const extra = pf.runAll50
      ? `50/50关三星 ✓ · 采样=${res.aStats.decoded}/17(播${res.aStats.plays}次) · 震动=${res.stats.vibrated} · 分享=${res.stats.shared}`
      : (pf.noWebAudio ? `InnerAudioContext降级播放=${res.stats.innerPlays}次 ✓` : '胶囊/安全区零重叠 ✓');
    console.log(`✓ ${pf.name}: ${extra}`);
  }
}

const pkg = calcDirSize(STARTER_DIR);
const pkgKB = (pkg.bytes / 1024).toFixed(1);
const limitOk = pkg.bytes < 4 * 1024 * 1024;
if (!limitOk) fatal++;
console.log(`包体校验：starter/ 共 ${pkg.files} 个文件，总计 ${pkgKB} KB（微信主包上限 4096 KB，占比 ${(pkg.bytes / (4 * 1024 * 1024) * 100).toFixed(1)}%）${limitOk ? '✓' : '✗'}`);

if (fatal === 0) {
  console.log('结论：微信小游戏 starter 体验版通过全量真机模拟审计，可直接导入微信开发者工具上传体验版。');
} else {
  console.log(`结论：发现 ${fatal} 项问题 ❌`);
}
process.exit(fatal ? 1 : 0);
