// 《星球碰撞》v0.4 微信小游戏 starter 工程独立全量审计脚本
// 覆盖：iPhone 15 Pro & iPhone SE 胶囊/刘海/Home 条零重叠、20 条真实 MP3 解码与降级、
//       onHide/onShow 音频休眠、8 章 80 关全三星实跑、每日星图 + 无尽星渊 10 层扩盘 + 破障/强化、4MB 主包校验
// 用法：node tools/audit-starter.js

const fs = require('fs');
const path = require('path');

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
  }, { get(o, k) { return k in o ? o[k] : noop; }, set(o, k, v) { o[k] = v; return true; } });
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
      windowWidth: profile.w, windowHeight: profile.h, pixelRatio: profile.dpr,
      safeArea: { top: profile.safeTop, bottom: profile.h - profile.safeBot, left: 0, right: profile.w, width: profile.w, height: profile.h - profile.safeTop - profile.safeBot }
    }),
    getWindowInfo: () => ({
      windowWidth: profile.w, windowHeight: profile.h, pixelRatio: profile.dpr,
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
      play: () => { stats.innerPlays++; }, stop: noop, destroy: noop
    })
  };

  require(path.join(STARTER_DIR, 'game.js'));
  const sc = global.GameGlobal.__scene;
  if (!sc) throw new Error(`[${profile.name}] __scene 未挂载`);

  const levelsMod = require(path.join(STARTER_DIR, 'src', 'game', 'levels.js'));
  const phys = require(path.join(STARTER_DIR, 'src', 'game', 'physics.js'));
  const issues = [];
  const capRect = { x: profile.capsule.left, y: profile.capsule.top, w: profile.capsule.width, h: profile.capsule.height };
  const safeMaxY = profile.h - profile.safeBot;

  // 1. 全部按钮 & 8 章标签 & 卡片与微信胶囊/Home 条零重叠校验
  const checkBtns = [
    ['profileBtn', sc.V.profileBtn],
    ['startBtn', sc.V.startBtn], ['dailyBtn', sc.V.dailyBtn], ['endlessBtn', sc.V.endlessBtn], ['selectBtn', sc.V.selectBtn],
    ['menuBack', sc.V.menuBack], ['continueBtn', sc.V.continueBtn], ['menuDailyBtn', sc.V.menuDailyBtn], ['menuEndlessBtn', sc.V.menuEndlessBtn],
    ['sandboxBtn', sc.V.sandboxBtn], ['backBtn', sc.V.backBtn],
    ['undoBtn', sc.V.undoBtn], ['resetBtn', sc.V.resetBtn], ['hintBtn', sc.V.hintBtn], ['soundBtn', sc.V.soundBtn],
    ['overlayBtn', sc.V.overlayBtn], ['overlayShareBtn', sc.V.overlayShareBtn], ['overlayBtn2', sc.V.overlayBtn2],
    ...sc.V.menu.chTabs.map((r, i) => [`chTab[${i}]`, r]),
    ...sc.V.menu.cardRects.map((r, i) => [`card[${i}]`, r]),
    ...sc.V.perkRects.map((r, i) => [`perk[${i}]`, r])
  ];
  for (const [label, r] of checkBtns) {
    if (!r) { issues.push(`${label} 缺失`); continue; }
    if (rectsOverlap(r, capRect)) issues.push(`${label} 与微信胶囊重叠`);
    if (r.y + r.h > safeMaxY) issues.push(`${label} 超出底部安全区(${r.y + r.h} > ${safeMaxY})`);
  }
  if (sc.V.board.y < profile.capsule.bottom) issues.push('棋盘顶边侵入微信胶囊区');

  // 2. 解锁音频 + 校验 20 条 MP3
  sc.audio.unlock();
  if (!profile.noWebAudio && stats.decoded !== 20) issues.push(`WebAudio 解码不足 20 条: ${stats.decoded}`);

  // 3. 完整机测（仅主设备跑全 80 关 + 每日 + 无尽 10 层）
  if (profile.fullRun) {
    for (let i = 0; i < levelsMod.LEVELS.length; i++) {
      const L = levelsMod.LEVELS[i];
      sc.startLevel(i);
      const sol = sc.solveCurrent(L.par, 80000);
      if (!sol || sol.length !== L.par) { issues.push(`第 ${i+1} 关最优解异常`); continue; }
      for (const mv of sol) {
        sc.move(mv[0], mv[1], mv[2]);
        for (let f = 0; f < 45; f++) { sc.update(1 / 60); if (!sc.anim) break; }
      }
      sc.render();
      if (sc.st.status !== 'win' || sc.st.stars !== 3) issues.push(`第 ${i+1} 关未获三星`);
    }

    // 测每日星图 + 微信好友分享
    sc.startDaily('2026-12-24');
    const dSol = sc.solveCurrent(sc.currentLevel().par, 60000);
    for (const mv of dSol) { sc.move(mv[0], mv[1], mv[2]); for (let f = 0; f < 45; f++) sc.update(1/60); }
    sc.render();
    if (sc.st.status !== 'win') issues.push('starter 每日星图未通关');
    // 点击分享按钮
    const sb = sc.V.overlayBtn;
    sc._onDown(sb.x + sb.w / 2, sb.y + sb.h / 2);
    if (stats.shared < 1) issues.push('starter 每日分享未触发 shareAppMessage');

    // 测无尽星渊 10 层扩盘 + 强化
    sc.startEndless(20261224);
    for (let fl = 1; fl <= 10; fl++) {
      const eL = sc.currentLevel();
      const eSol = sc.solveCurrent(eL.par, 80000);
      if (!eSol || eSol.length !== eL.par) { issues.push(`starter 无尽第 ${fl} 层求解失败`); break; }
      for (const mv of eSol) { sc.move(mv[0], mv[1], mv[2]); for (let f = 0; f < 45; f++) sc.update(1/60); }
      sc.render();
      if (sc.st.status !== 'win') { issues.push(`starter 无尽第 ${fl} 层未通关`); break; }
      if (fl % 3 === 0) sc.pickEndlessPerk(fl === 3 ? 'fuel' : (fl === 6 ? 'breaker' : 'master'));
      else { sc.endless.floor++; sc.loadEndlessFloor(); }
    }

    // 测 8 章切换、个人档案弹窗、无尽中途存档退出恢复与前后台休眠
    sc.gotoTitle(); sc.render();
    sc.profileOpen = true; sc.render();
    sc.profileOpen = false;
    sc.gotoMenu();
    for (let c = 0; c < 8; c++) { sc.menuChapter = c; sc.render(); }
    // 验证退出重进（新 Scene 读取同一 wx storage）保留全部星数与无尽第 11 层进度
    listeners.hide.forEach(fn => fn());
    const SceneCls = require(path.join(STARTER_DIR, 'src', 'game', 'scene.js'));
    const screenMod = require(path.join(STARTER_DIR, 'src', 'core', 'screen.js'));
    const inputMod = require(path.join(STARTER_DIR, 'src', 'core', 'input.js'));
    const scReopen = new SceneCls(screenMod.createScreen(), inputMod.createInput(canvas));
    if (Object.keys(scReopen.progress.stars).length !== 80) issues.push('starter 重进后 80 关星数丢失');
    if (!scReopen.progress.endlessRun || scReopen.progress.endlessRun.floor !== 11) {
      issues.push('starter 重进后无尽进度丢失');
    } else {
      scReopen.continueOrStartEndless();
      if (scReopen.endless.floor !== 11) issues.push('starter 无尽续玩楼层不一致');
    }
    listeners.show.forEach(fn => fn());
    if (stats.suspended < 1 || stats.resumed < 1) issues.push('onHide/onShow 未休眠/恢复音频');
  } else {
    // 副设备与降级路径冒烟测
    sc.startLevel(50); sc.render();
    sc.startLevel(70); sc.render();
    sc.gotoMenu(); sc.render();
    sc.gotoTitle(); sc.render();
    if (profile.noWebAudio) {
      sc.audio.play('merge', { comboIdx: 1 });
      if (stats.innerPlays < 1) issues.push('InnerAudioContext 降级未触发播放');
    }
  }

  return { profile: profile.name, issues, stats };
}

const results = [
  runDeviceTest({ name: 'iPhone 15 Pro (393x852)', w: 393, h: 852, dpr: 3, safeTop: 59, safeBot: 34, capsule: { left: 298, right: 385, top: 54, bottom: 86, width: 87, height: 32 }, fullRun: true }),
  runDeviceTest({ name: 'iPhone SE (375x667)',     w: 375, h: 667, dpr: 2, safeTop: 20, safeBot: 0,  capsule: { left: 280, right: 367, top: 24, bottom: 56, width: 87, height: 32 }, fullRun: false }),
  runDeviceTest({ name: 'Legacy InnerAudio 降级',  w: 375, h: 667, dpr: 2, safeTop: 20, safeBot: 0,  capsule: { left: 280, right: 367, top: 24, bottom: 56, width: 87, height: 32 }, noWebAudio: true, fullRun: false })
];

const pkg = calcDirSize(STARTER_DIR);
const pkgKB = (pkg.bytes / 1024).toFixed(1);
let failed = false;

for (const r of results) {
  if (r.issues.length) {
    failed = true;
    console.error(`[FAIL] ${r.profile}:\n- ` + r.issues.join('\n- '));
  } else {
    console.log(`[PASS] ${r.profile} | reads=${r.stats.reads} decoded=${r.stats.decoded} plays=${r.stats.bufSrc || r.stats.innerPlays} share=${r.stats.shared} vib=${r.stats.vibrated}`);
  }
}
if (pkg.bytes > 4 * 1024 * 1024) {
  failed = true;
  console.error(`[FAIL] starter 包体超 4MB: ${pkgKB} KB`);
} else {
  console.log(`[PASS] starter 主包体积: ${pkg.files} 个文件, ${pkgKB} KB / 4096 KB (${(pkg.bytes / (4 * 1024 * 1024) * 100).toFixed(1)}%)`);
}

if (failed) process.exit(1);
console.log('=== 微信小游戏 starter v0.4 全量审计通过 ===');
