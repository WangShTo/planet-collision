// 《星球碰撞》微信小游戏体验版主场景
// 玩法规则、5 章 50 关与 17 条 CC0 真实水晶音效与 prototype v0.3.2 保持 100% 一致
// 额外完成：微信胶囊/刘海/Home 条安全区避让、触摸中断保护、前后台音频休眠、轻触觉反馈、合规好友分享

var storage = require('../core/storage');
var sdk = require('../platform/sdk');
var levelsData = require('./levels');
var phys = require('./physics');
var audioMod = require('./audio');

var CHAPTERS = levelsData.CHAPTERS || [];
var LEVELS = levelsData.LEVELS || [];

var N = phys.N;
var ROCK = phys.ROCK;
var CRACK_ROCK = phys.CRACK_ROCK;
var PRISM_SLASH = phys.PRISM_SLASH;
var PRISM_BACK = phys.PRISM_BACK;
var FLIP_SLASH = phys.FLIP_SLASH;
var FLIP_BACK = phys.FLIP_BACK;
var PORTAL_A = phys.PORTAL_A;
var PORTAL_B = phys.PORTAL_B;

var SAVE_KEY = 'planet_push_wx_v1_progress';
var T_SHAKE = 0.22;

var TILES = [
  { f:'#171C38', s:'#3D6BFF', t:'#9FB6FF' },
  { f:'#1A1F42', s:'#5EF2FF', t:'#B6FAFF' },
  { f:'#211A46', s:'#A78BFA', t:'#D5C6FF' },
  { f:'#2A1740', s:'#F472B6', t:'#FBCFE8' },
  { f:'#331540', s:'#FB7185', t:'#FECDD3' },
  { f:'#3A1626', s:'#FBBF24', t:'#FEF3C7' },
  { f:'#33200F', s:'#F59E0B', t:'#FDE68A' },
  { f:'#2E2A0C', s:'#EAB308', t:'#FEF08A' },
  { f:'#123026', s:'#34D399', t:'#A7F3D0' },
  { f:'#0F2E33', s:'#22D3EE', t:'#A5F3FC' },
  { f:'#2B0F2E', s:'#E879F9', t:'#F5D0FE' }
];

var BG_TOP = '#0A0A1A', BG_BOTTOM = '#1A1030';
var BOARD_FILL = 'rgba(255,255,255,0.035)';
var BOARD_STROKE = 'rgba(94,242,255,0.20)';
var EMPTY_FILL = 'rgba(255,255,255,0.028)';
var TEXT = '#FFFFFF';
var DIM = 'rgba(255,255,255,0.50)';
var ACCENT = '#5EF2FF';
var FUEL = '#FFD76E';
var DANGER = '#FF6B8A';
var FLIP_COL = '#F0ABFC';
var SHOCK_COL = '#FB923C';
var PORTAL_A_COL = '#C084FC';
var PORTAL_B_COL = '#34D399';
var PAD_COL = '#FDE047';

function inRect(px, py, r) {
  return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function inCircle(px, py, cx, cy, r) {
  var dx = px - cx, dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function easeOutBack(p) {
  var c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

function mixHex(a, b, t) {
  function pp(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  var A = pp(a), B = pp(b);
  return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' +
                  Math.round(A[1] + (B[1] - A[1]) * t) + ',' +
                  Math.round(A[2] + (B[2] - A[2]) * t) + ')';
}

function tileStyle(v) {
  var lv = Math.max(1, Math.round(Math.log2(v)));
  return TILES[Math.min(lv - 1, TILES.length - 1)];
}

function flipCellVal(cell) {
  if (cell === FLIP_SLASH) return FLIP_BACK;
  if (cell === FLIP_BACK)  return FLIP_SLASH;
  return cell;
}

function Scene(screen, input) {
  this.screen = screen;
  this.ctx = screen.ctx;
  this.audio = audioMod.createAudioBus();

  this.scene = 'title';
  this.menuChapter = 0;
  this.progress = this._loadProgress();
  this.audio.setMode(this.progress.soundMode);

  this.st = {
    levelIndex: 0, grid: phys.emptyGrid(), pads: phys.emptyGrid(), moves: 0,
    selected: null, preview: null, history: [],
    status: 'playing', stars: 0,
    hintUsed: false, hint: null, toast: null, introT: 0,
    _comboCounted: false, _newRecord: false, _unlockedNew: false, _comboNow: 0,
    _winSound: false, _failSound: false
  };

  this.animQueue = [];
  this.anim = null;
  this.effects = [];
  this.parts = [];
  this.floats = [];
  this.shake = null;
  this.screenShake = 0;
  this.hitstop = 0;
  this.flash = 0;
  this.flashCol = '140,230,255';
  this.rewind = 0;
  this.time = 0;
  this.overlayT = 0;
  this.drag = null;

  this.V = {};
  this._layout();
  this.loadLevel(0);

  var self = this;
  input.on('start', function (x, y) { self._onDown(x, y); });
  input.on('move',  function (x, y) { self._onMove(x, y); });
  input.on('end',   function ()     { self._onUp(); });
}

/* ============ 存档与进度 ============ */

Scene.prototype._loadProgress = function () {
  var p = { unlocked: 1, stars: {}, soundMode: 'all', tutorial: 0, sandbox: true, combo: { cur: 0, best: 0 }, best: {} };
  var o = storage.read(SAVE_KEY, null);
  if (!o || typeof o !== 'object') return p;
  if (typeof o.unlocked === 'number') p.unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(o.unlocked)));
  if (o.stars && typeof o.stars === 'object') p.stars = o.stars;
  if (o.soundMode === 'all' || o.soundMode === 'sfx' || o.soundMode === 'mute') p.soundMode = o.soundMode;
  if (typeof o.tutorial === 'number') p.tutorial = o.tutorial;
  if (typeof o.sandbox === 'boolean') p.sandbox = o.sandbox;
  if (o.combo && typeof o.combo === 'object') {
    p.combo.cur = o.combo.cur | 0;
    p.combo.best = o.combo.best | 0;
  }
  if (o.best && typeof o.best === 'object') p.best = o.best;
  return p;
};

Scene.prototype._saveProgress = function () {
  storage.write(SAVE_KEY, this.progress);
};

Scene.prototype.isLevelUnlocked = function (index) {
  return this.progress.sandbox || index < this.progress.unlocked;
};

Scene.prototype.countCleared = function () {
  var n = 0;
  for (var i = 0; i < LEVELS.length; i++) if (this.progress.stars[i]) n++;
  return n;
};

Scene.prototype.nextLevelIndex = function () {
  for (var i = 0; i < LEVELS.length; i++) {
    if (this.isLevelUnlocked(i) && !this.progress.stars[i]) return i;
  }
  return Math.max(0, Math.min(this.progress.unlocked - 1, LEVELS.length - 1));
};

/* ============ 微信安全区与胶囊避让布局 ============ */

Scene.prototype._layout = function () {
  var W = this.screen.width;
  var H = this.screen.height;
  var safeTop = this.screen.top || 0;
  var safeBot = this.screen.bottom || 0;
  var cap = this.screen.capsule || { left: W - 96, right: W - 8, top: Math.max(safeTop + 4, 24), bottom: Math.max(safeTop + 36, 56), width: 87, height: 32 };

  var V = this.V;
  V.w = W; V.h = H; V.safeTop = safeTop; V.safeBot = safeBot; V.cap = cap;

  // 顶部导航返回按钮与微信胶囊同高对齐在左侧（绝不与右上胶囊冲突）
  var navH = Math.max(32, Math.min(38, cap.height || 32));
  V.menuBack = { x: 14, y: cap.top, w: 36, h: navH };
  V.backBtn  = { x: 14, y: cap.top, w: 36, h: navH };

  // 游戏页：Header 严格从胶囊下方开始，Footer 避开 iPhone Home 条
  var headerTop = Math.max(safeTop + 10, cap.bottom + 8);
  V.headerTop = headerTop;
  var headerEnd = headerTop + 76;
  var footerBtnsY = H - safeBot - 74;
  var boardPadX = 18;
  var availH = Math.max(180, (footerBtnsY - 14) - (headerEnd + 10));
  var size = Math.floor(Math.min(W - boardPadX * 2, availH, 460));
  V.board = {
    x: Math.round((W - size) / 2),
    y: headerEnd + 10 + Math.round((availH - size) / 2),
    size: size,
    cell: size / N,
    gap: Math.max(6, size * 0.016)
  };

  var bw = Math.floor((W - 36 - 24) / 4), bh = 46;
  V.undoBtn  = { x: 18, y: footerBtnsY, w: bw, h: bh };
  V.resetBtn = { x: 18 + bw + 8, y: footerBtnsY, w: bw, h: bh };
  V.hintBtn  = { x: 18 + (bw + 8) * 2, y: footerBtnsY, w: bw, h: bh };
  V.soundBtn = { x: 18 + (bw + 8) * 3, y: footerBtnsY, w: bw, h: bh };

  // 标题页按钮（避开底部安全区）
  var tw = Math.min(W * 0.72, 260);
  V.selectBtn = { x: (W - tw) / 2, y: H - safeBot - 92, w: tw, h: 46 };
  V.startBtn  = { x: (W - tw) / 2, y: V.selectBtn.y - 68, w: tw, h: 56 };

  // 结算浮层按钮（通关含“下一关 / 分享给好友 / 返回关卡列表”）
  var ow = Math.min(W * 0.64, 232);
  V.overlayBtn      = { x: (W - ow) / 2, y: H / 2 + 44,  w: ow, h: 50 };
  V.overlayShareBtn = { x: (W - ow) / 2, y: H / 2 + 106, w: ow, h: 42 };
  V.overlayBtn2     = { x: (W - ow) / 2, y: H / 2 + 160, w: ow, h: 40 };
  V.overlayFailBack = { x: (W - ow) / 2, y: H / 2 + 108, w: ow, h: 44 };

  // 选关页：全部核心内容严格在微信胶囊下方
  var menuTop = Math.max(safeTop + 10, cap.bottom + 8);
  var contW = Math.min(W * 0.72, 260);
  V.menuTitleY = menuTop + 18;
  V.continueBtn = { x: (W - contW) / 2, y: menuTop + 48, w: contW, h: 40 };

  var tabPad = 14, tabGap = 6, tabY = V.continueBtn.y + V.continueBtn.h + 14, tabH = 36;
  var tabW = Math.floor((W - tabPad * 2 - tabGap * (CHAPTERS.length - 1)) / CHAPTERS.length);
  var chTabs = [];
  for (var ti = 0; ti < CHAPTERS.length; ti++) {
    chTabs.push({ x: tabPad + ti * (tabW + tabGap), y: tabY, w: tabW, h: tabH });
  }

  var cols = 5, rows = 2, gap = 9;
  var cardW = Math.floor((W - 28 - gap * (cols - 1)) / cols);
  var card = Math.max(50, Math.min(72, cardW));
  var gridW = card * cols + gap * (cols - 1);
  var x0 = Math.round((W - gridW) / 2);
  var bannerY = tabY + tabH + 16;
  var gridTop = bannerY + 42;

  var cardRects = [];
  for (var k = 0; k < 10; k++) {
    var col = k % cols, row = Math.floor(k / cols);
    cardRects.push({ x: x0 + col * (card + gap), y: gridTop + row * (card + gap + 4), w: card, h: card });
  }
  var bottomY = gridTop + rows * (card + gap + 4);

  // 全关体验切换胶囊放在卡片网格下方，彻底远离微信右上胶囊
  V.sandboxBtn = { x: Math.round((W - 146) / 2), y: bottomY + 12, w: 146, h: 30 };

  V.menu = {
    cols: cols, rows: rows, gap: gap, card: card,
    x0: x0, gridW: gridW, bannerY: bannerY, gridTop: gridTop,
    bottomY: bottomY, chTabs: chTabs, cardRects: cardRects
  };

  // 背景星点
  V.stars = [];
  for (var i = 0; i < 95; i++) {
    V.stars.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.35 + Math.random() * 1.25,
      a: 0.08 + Math.random() * 0.40,
      ph: Math.random() * Math.PI * 2,
      sp: 0.4 + Math.random() * 1.5
    });
  }
};

Scene.prototype.cellRect = function (x, y) {
  var b = this.V.board, g = b.gap;
  return { x: b.x + x * b.cell + g / 2, y: b.y + y * b.cell + g / 2, w: b.cell - g, h: b.cell - g };
};

Scene.prototype.hitCell = function (px, py) {
  var b = this.V.board;
  if (!b) return null;
  if (px < b.x || px > b.x + b.size || py < b.y || py > b.y + b.size) return null;
  var x = Math.floor((px - b.x) / b.cell), y = Math.floor((py - b.y) / b.cell);
  if (x < 0 || x >= N || y < 0 || y >= N) return null;
  return { x: x, y: y };
};

Scene.prototype.hitChapterTab = function (px, py) {
  var m = this.V.menu;
  if (!m || !m.chTabs) return -1;
  for (var i = 0; i < m.chTabs.length; i++) {
    if (inRect(px, py, m.chTabs[i])) return i;
  }
  return -1;
};

Scene.prototype.hitCard = function (px, py) {
  var m = this.V.menu;
  if (!m || !m.cardRects || !CHAPTERS[this.menuChapter]) return -1;
  var ch = CHAPTERS[this.menuChapter];
  for (var k = 0; k < ch.count; k++) {
    if (inRect(px, py, m.cardRects[k])) return ch.start + k;
  }
  return -1;
};

/* ============ 关卡状态与操作 ============ */

Scene.prototype.loadLevel = function (index) {
  var L = LEVELS[index];
  if (!L) return;
  var bd = phys.buildBoardFromLevel(L);
  var st = this.st;
  st.levelIndex = index;
  st.grid = bd.grid;
  st.pads = bd.pads;
  st.moves = 0; st.selected = null; st.preview = null;
  st.history = []; st.status = 'playing'; st.stars = 0;
  st.hintUsed = false; st.hint = null; st.toast = null; st.introT = 0.85;
  st._comboCounted = false; st._newRecord = false; st._unlockedNew = false; st._comboNow = 0;
  st._winSound = false; st._failSound = false;
  this.animQueue = []; this.anim = null;
  this.effects = []; this.parts = []; this.floats = [];
  this.shake = null; this.screenShake = 0; this.hitstop = 0;
  this.flash = 0; this.rewind = 0; this.overlayT = 0;
};

Scene.prototype.startLevel = function (index) {
  if (index < 0 || index >= LEVELS.length) return;
  if (!this.isLevelUnlocked(index)) return;
  this.scene = 'game';
  this.loadLevel(index);
};

Scene.prototype.gotoMenu = function () {
  if (LEVELS[this.st.levelIndex]) this.menuChapter = LEVELS[this.st.levelIndex].chapter || 0;
  this.scene = 'menu';
  this.animQueue = []; this.anim = null; this.shake = null;
  this.effects = []; this.parts = []; this.floats = []; this.screenShake = 0; this.hitstop = 0;
};

Scene.prototype.gotoTitle = function () {
  this.scene = 'title';
  this.animQueue = []; this.anim = null; this.shake = null;
  this.effects = []; this.parts = []; this.floats = []; this.screenShake = 0; this.hitstop = 0;
};

Scene.prototype.computeMove = function (x, y, dir) {
  return phys.computeMoveOnGrid(this.st.grid, this.st.pads, x, y, dir);
};

Scene.prototype.reachable = function (x, y) {
  var out = [];
  for (var i = 0; i < phys.DIR_KEYS.length; i++) {
    var p = this.computeMove(x, y, phys.DIR_KEYS[i]);
    if (p) out.push(p);
  }
  return out;
};

Scene.prototype.move = function (x, y, dir) {
  if (this.st.status !== 'playing') return false;
  var p = this.computeMove(x, y, dir);
  if (!p) return false;
  this.st.selected = { x: x, y: y };
  this.st.preview = p;
  return this._applyPreview();
};

Scene.prototype._applyPreview = function () {
  var st = this.st;
  if (!st.preview || !st.selected) return false;
  var p = st.preview;

  st.history.push({ grid: phys.cloneGrid(st.grid), pads: phys.cloneGrid(st.pads), moves: st.moves });
  st.grid = p.nextGrid;
  st.pads = p.nextPads;
  st.moves++;

  this.animQueue = [];
  var comboRunning = 0;
  for (var si = 0; si < p.slides.length; si++) {
    var sl = p.slides[si];
    var segs = Math.max(1, sl.path.length - 1);
    var item = {
      phase: 'slide', t: 0, dur: Math.min(0.46, 0.10 + 0.038 * segs),
      slide: sl, comboOffset: comboRunning,
      fired: { bounces: {}, boosts: {}, portals: {}, merges: {} },
      shocksAfter: [],
      isLastSlide: si === p.slides.length - 1,
      totalMergesAll: p.totalMerges
    };
    for (var wi = 0; wi < p.shockEvents.length; wi++) {
      if (p.shockEvents[wi].afterSlideIdx === si) item.shocksAfter.push(p.shockEvents[wi]);
    }
    this.animQueue.push(item);
    comboRunning += sl.merges.length;
  }

  this.anim = this.animQueue.shift();
  this.audio.play('move', { x: this.anim.slide.from.x });

  var lastSlide = p.slides[p.slides.length - 1];
  st.selected = { x: lastSlide.landing.x, y: lastSlide.landing.y };
  st.preview = null;
  st.introT = 0;
  st.hint = null;
  st.toast = null;

  if (st.levelIndex === 0 && this.progress.tutorial < 1 && p.totalMerges > 0) {
    this.progress.tutorial = 1;
    this._saveProgress();
  }

  this._checkStatus();
  return true;
};

Scene.prototype._checkStatus = function () {
  var st = this.st;
  var L = LEVELS[st.levelIndex];
  var i = st.levelIndex;

  if (phys.gridMax(st.grid) >= L.target) {
    st.status = 'win';
    var remain = L.steps - st.moves;
    var s = remain >= 2 ? 3 : (remain >= 1 ? 2 : 1);
    if (st.hintUsed && s > 2) s = 2;
    st.stars = s;

    st._newRecord = false;
    var oldBest = this.progress.best[i];
    if (!oldBest || st.moves < oldBest) {
      this.progress.best[i] = st.moves;
      st._newRecord = true;
    }

    var oldUnlocked = this.progress.unlocked;
    if (st.stars > (this.progress.stars[i] || 0)) this.progress.stars[i] = st.stars;
    if (i + 2 > this.progress.unlocked) this.progress.unlocked = Math.min(LEVELS.length, i + 2);
    st._unlockedNew = !this.progress.sandbox && this.progress.unlocked > oldUnlocked;

    if (!st._comboCounted) {
      st._comboCounted = true;
      if (st.stars === 3) {
        this.progress.combo.cur = (this.progress.combo.cur || 0) + 1;
        if (this.progress.combo.cur > (this.progress.combo.best || 0)) this.progress.combo.best = this.progress.combo.cur;
        st._comboNow = this.progress.combo.cur;
      } else {
        this.progress.combo.cur = 0;
        st._comboNow = 0;
      }
    }
    this._saveProgress();
  } else if (st.moves >= L.steps) {
    st.status = 'fail';
    if (!st._comboCounted) {
      st._comboCounted = true;
      this.progress.combo.cur = 0;
      this._saveProgress();
    }
  }
};

Scene.prototype.canUndo = function () {
  return this.st.status === 'playing' && this.st.history.length > 0;
};

Scene.prototype.undo = function () {
  if (!this.canUndo()) return false;
  var s = this.st.history.pop();
  this.st.grid = s.grid;
  this.st.pads = s.pads;
  this.st.moves = s.moves;
  this.st.selected = null; this.st.preview = null;
  this.st.hint = null; this.st.toast = null;
  this.st.status = 'playing'; this.st.stars = 0;
  this.animQueue = []; this.anim = null; this.shake = null;
  this.screenShake = 0; this.hitstop = 0;
  this.rewind = 0.3;
  this.audio.play('undo');
  return true;
};

Scene.prototype.restart = function () {
  this.loadLevel(this.st.levelIndex);
};

Scene.prototype.findHintMove = function () {
  var L = LEVELS[this.st.levelIndex];
  var maxD = Math.max(0, L.steps - this.st.moves);
  var seq = phys.solveState(this.st.grid, this.st.pads, L.target, maxD, 50000);
  if (!seq || !seq.length) return null;
  var mv = seq[0];
  return this.computeMove(mv[0], mv[1], mv[2]);
};

Scene.prototype.requestHint = function () {
  if (this.st.status !== 'playing') return false;
  var m = this.findHintMove();
  if (!m) {
    this.st.toast = { msg: '当前局面在剩余步数内已无解，建议撤销或重开', t: 2.6 };
    return false;
  }
  this.st.hintUsed = true;
  this.st.hint = { from: m.from, to: m.landing, path: m.path, t: 3.4 };
  this.st.selected = { x: m.from.x, y: m.from.y };
  this.st.preview = null;
  this.audio.play('select');
  return true;
};

/* ============ 生命周期与输入 ============ */

Scene.prototype.onHide = function () {
  this.drag = null;
  this.st.preview = null;
  this.audio.onHide();
};

Scene.prototype.onShow = function () {
  this.audio.onShow();
};

Scene.prototype._onDown = function (px, py) {
  this.audio.unlock();
  var V = this.V, st = this.st;

  if (this.scene === 'title') {
    if (inRect(px, py, V.startBtn)) {
      this.audio.play('tap');
      this.startLevel(this.nextLevelIndex());
      return;
    }
    if (inRect(px, py, V.selectBtn)) {
      this.audio.play('tap');
      this.gotoMenu();
      return;
    }
    return;
  }

  if (this.scene === 'menu') {
    if (inRect(px, py, V.menuBack)) { this.audio.play('tap'); this.gotoTitle(); return; }
    if (inRect(px, py, V.sandboxBtn)) {
      this.progress.sandbox = !this.progress.sandbox;
      this._saveProgress();
      this.audio.play('tap');
      return;
    }
    if (inRect(px, py, V.continueBtn)) {
      this.audio.play('tap');
      this.startLevel(this.nextLevelIndex());
      return;
    }
    var tabIdx = this.hitChapterTab(px, py);
    if (tabIdx >= 0) {
      if (tabIdx !== this.menuChapter) { this.menuChapter = tabIdx; this.audio.play('tab'); }
      return;
    }
    var idx = this.hitCard(px, py);
    if (idx >= 0) {
      if (this.isLevelUnlocked(idx)) { this.audio.play('tap'); this.startLevel(idx); }
      else this.audio.play('hit');
    }
    return;
  }

  if (st.status !== 'playing') {
    if (!this.anim) {
      if (inRect(px, py, V.overlayBtn)) {
        this.audio.play('tap');
        if (st.status === 'win') {
          if (st.levelIndex >= LEVELS.length - 1) this.gotoMenu();
          else this.startLevel(st.levelIndex + 1);
        } else this.restart();
        return;
      }
      if (st.status === 'win' && inRect(px, py, V.overlayShareBtn)) {
        this.audio.play('tap');
        sdk.share({ title: '第 ' + (st.levelIndex + 1) + ' 关我用了 ' + st.moves + ' 步过关，你来推一推？' });
        return;
      }
      var backRect = st.status === 'win' ? V.overlayBtn2 : V.overlayFailBack;
      if (inRect(px, py, backRect)) {
        this.audio.play('tap');
        this.gotoMenu();
        return;
      }
    }
    return;
  }

  if (this.anim) return;

  if (inCircle(px, py, V.backBtn.x + V.backBtn.w / 2, V.backBtn.y + V.backBtn.h / 2, V.backBtn.w / 2 + 10)) {
    this.audio.play('tap');
    this.gotoMenu();
    return;
  }
  if (inRect(px, py, V.undoBtn))  { this.undo(); return; }
  if (inRect(px, py, V.resetBtn)) { this.audio.play('tap'); this.restart(); return; }
  if (inRect(px, py, V.hintBtn))  { if (!this.requestHint()) this.audio.play('hit'); return; }
  if (inRect(px, py, V.soundBtn)) {
    this.progress.soundMode = this.audio.cycleMode();
    this._saveProgress();
    if (this.progress.soundMode !== 'mute') this.audio.play('tap');
    return;
  }

  var c = this.hitCell(px, py);
  if (c && st.grid[c.y][c.x] > 0) {
    st.selected = c;
    st.preview = null;
    this.drag = { ox: px, oy: py, moved: false };
    this.audio.play('select', { x: c.x });
  } else {
    st.selected = null; st.preview = null; this.drag = null;
  }
};

Scene.prototype._onMove = function (px, py) {
  if (this.scene !== 'game' || !this.drag || !this.st.selected || this.anim) return;
  var dx = px - this.drag.ox, dy = py - this.drag.oy;
  if (Math.abs(dx) < 14 && Math.abs(dy) < 14) { this.st.preview = null; return; }
  this.drag.moved = true;
  var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  this.st.preview = this.computeMove(this.st.selected.x, this.st.selected.y, dir);
};

Scene.prototype._onUp = function () {
  if (this.scene === 'game' && this.drag && !this.anim) {
    if (this.st.preview) {
      this._applyPreview();
    } else if (this.drag.moved && this.st.selected) {
      this.shake = { x: this.st.selected.x, y: this.st.selected.y, t: T_SHAKE };
      this.audio.play('hit', { x: this.st.selected.x });
    }
  }
  this.drag = null;
};

/* ============ 动画节拍、粒子与主循环 ============ */

Scene.prototype._spawnBurst = function (cx, cy, color, count, speed) {
  for (var i = 0; i < count; i++) {
    var a = Math.random() * Math.PI * 2;
    var sp = speed * (0.45 + Math.random() * 0.85);
    this.parts.push({
      x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: 1.8 + Math.random() * 2.6, color: color,
      t: 0, max: 0.30 + Math.random() * 0.26
    });
  }
};

Scene.prototype._spawnFloat = function (x, y, txt, col, size) {
  this.floats.push({ x: x, y: y, txt: txt, col: col || FUEL, size: size || 15, t: 0, max: 0.85 });
};

Scene.prototype._fireSlideMilestones = function (a) {
  var sl = a.slide;
  var segs = Math.max(1, sl.path.length - 1);
  var curIdx = Math.min(1, a.t / a.dur) * segs;

  for (var bi = 0; bi < sl.bounces.length; bi++) {
    if (a.fired.bounces[bi]) continue;
    var bn = sl.bounces[bi];
    if (curIdx >= bn.pathIdx - 0.08) {
      a.fired.bounces[bi] = true;
      var br = this.cellRect(bn.x, bn.y);
      this.effects.push({ x: bn.x, y: bn.y, t: 0, max: 0.36, kind: bn.flipped ? 'flip' : 'bounce' });
      this._spawnBurst(br.x + br.w / 2, br.y + br.h / 2, bn.flipped ? FLIP_COL : ACCENT, 9, 120);
      this.audio.play('bounce', { idx: bi, x: bn.x });
      if (bn.flipped) {
        this.audio.play('flip', { x: bn.x });
        sl.beforeGrid[bn.y][bn.x] = flipCellVal(sl.beforeGrid[bn.y][bn.x]);
      }
    }
  }

  for (var pi = 0; pi < sl.portals.length; pi++) {
    if (a.fired.portals[pi]) continue;
    var po = sl.portals[pi];
    if (curIdx >= po.pathIdx - 0.08) {
      a.fired.portals[pi] = true;
      var isB = po.code === PORTAL_B;
      var col = isB ? PORTAL_B_COL : PORTAL_A_COL;
      var r1 = this.cellRect(po.fromX, po.fromY), r2 = this.cellRect(po.toX, po.toY);
      this.effects.push({ x: po.fromX, y: po.fromY, t: 0, max: 0.42, kind: 'portal', isB: isB });
      this.effects.push({ x: po.toX, y: po.toY, t: 0, max: 0.42, kind: 'portal', isB: isB });
      this._spawnBurst(r1.x + r1.w / 2, r1.y + r1.h / 2, col, 9, 110);
      this._spawnBurst(r2.x + r2.w / 2, r2.y + r2.h / 2, col, 11, 135);
      this.audio.play('portal', { x: po.fromX, toX: po.toX });
    }
  }

  for (var bsi = 0; bsi < sl.boosts.length; bsi++) {
    if (a.fired.boosts[bsi]) continue;
    var bs = sl.boosts[bsi];
    if (curIdx >= bs.pathIdx - 0.08) {
      a.fired.boosts[bsi] = true;
      sl.beforePads[bs.y][bs.x] = 0;
      var bsr = this.cellRect(bs.x, bs.y);
      this.effects.push({ x: bs.x, y: bs.y, t: 0, max: 0.44, kind: 'boost' });
      this._spawnBurst(bsr.x + bsr.w / 2, bsr.y + bsr.h / 2, PAD_COL, 13, 145);
      this._spawnFloat(bsr.x + bsr.w / 2, bsr.y + bsr.h * 0.25, '×2 跃迁!', PAD_COL, 15);
      this.audio.play('boost', { x: bs.x });
      if (!this.audio.isMuted()) sdk.vibrate();
    }
  }

  for (var mi = 0; mi < sl.merges.length; mi++) {
    if (a.fired.merges[mi]) continue;
    var mg = sl.merges[mi];
    if (curIdx >= mg.pathIdx - 0.08) {
      a.fired.merges[mi] = true;
      var cIdx = a.comboOffset + mi;
      var mr = this.cellRect(mg.x, mg.y);
      var mcx = mr.x + mr.w / 2, mcy = mr.y + mr.h / 2;
      this.effects.push({ x: mg.x, y: mg.y, t: 0, max: 0.44, value: mg.value, kind: 'merge' });
      this._spawnBurst(mcx, mcy, tileStyle(mg.value).s, 11 + Math.min(8, cIdx * 2), 130 + cIdx * 18);
      if (cIdx >= 1) this._spawnFloat(mcx, mr.y + 8, (cIdx + 1) + ' 连合!', cIdx >= 2 ? ACCENT : FUEL, 14 + Math.min(5, cIdx));
      this.audio.play('merge', { comboIdx: cIdx, level: mg.value, x: mg.x });
      if (cIdx >= 1 && !this.audio.isMuted()) sdk.vibrate();
      if (cIdx >= 2) this.screenShake = Math.max(this.screenShake, 2.5 + Math.min(3.5, cIdx * 0.7));
    }
  }
};

Scene.prototype._triggerShocksForAnim = function (a) {
  if (!a.shocksAfter || !a.shocksAfter.length) return;
  for (var i = 0; i < a.shocksAfter.length; i++) {
    var sw = a.shocksAfter[i];
    var r = this.cellRect(sw.x, sw.y);
    var cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    this.effects.push({ x: sw.x, y: sw.y, t: 0, max: 0.52, kind: 'shock' });
    this._spawnBurst(cx, cy, SHOCK_COL, 18, 175);
    this._spawnFloat(cx, r.y - 4, sw.wave > 1 ? '二次冲击波!' : '冲击波!', SHOCK_COL, 16);
    this.audio.play('shockwave', { x: sw.x });
    if (!this.audio.isMuted()) sdk.vibrate();
    this.hitstop = Math.max(this.hitstop, 0.045);
    this.screenShake = Math.max(this.screenShake, 6.5);
    this.flash = 0.85; this.flashCol = '251,146,60';

    for (var j = 0; j < sw.shatters.length; j++) {
      var sh = sw.shatters[j];
      var shr = this.cellRect(sh.x, sh.y);
      this._spawnBurst(shr.x + shr.w / 2, shr.y + shr.h / 2, '#FDBA74', 15, 160);
      this._spawnBurst(shr.x + shr.w / 2, shr.y + shr.h / 2, '#FFFFFF', 5, 115);
      this.audio.play('shatter', { delay: 0.02 * j, x: sh.x });
    }
  }
};

Scene.prototype.update = function (dt) {
  this.time += dt;

  if (this.hitstop > 0) {
    this.hitstop = Math.max(0, this.hitstop - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 18);
    return;
  }

  if (this.anim) {
    this.anim.t += dt;
    if (this.anim.phase === 'slide') {
      this._fireSlideMilestones(this.anim);
      if (this.anim.t >= this.anim.dur) {
        this._triggerShocksForAnim(this.anim);
        var sl = this.anim.slide;
        if (sl.merges.length > 0 || sl.boosts.length > 0) {
          this.anim.phase = 'pop'; this.anim.t = 0; this.anim.dur = 0.13;
          if (this.anim.isLastSlide && this.anim.totalMergesAll >= 3) {
            this.hitstop = Math.max(this.hitstop, 0.042);
            this.screenShake = Math.max(this.screenShake, 5.5);
            this.flash = 1; this.flashCol = '140,230,255';
            this.audio.play('superchain', { delay: 0.04 });
          }
        } else {
          this.anim = this.animQueue.length ? this.animQueue.shift() : null;
        }
      }
    } else if (this.anim.phase === 'pop' && this.anim.t >= this.anim.dur) {
      this.anim = this.animQueue.length ? this.animQueue.shift() : null;
    }
  }

  if (this.shake) { this.shake.t -= dt; if (this.shake.t <= 0) this.shake = null; }
  if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 24);
  if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3.0);
  if (this.rewind > 0) this.rewind = Math.max(0, this.rewind - dt * 3.5);

  for (var i = this.effects.length - 1; i >= 0; i--) {
    this.effects[i].t += dt;
    if (this.effects[i].t >= this.effects[i].max) this.effects.splice(i, 1);
  }
  for (var pi = this.parts.length - 1; pi >= 0; pi--) {
    var p = this.parts[pi];
    p.t += dt;
    if (p.t >= p.max) { this.parts.splice(pi, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
  }
  for (var fi = this.floats.length - 1; fi >= 0; fi--) {
    this.floats[fi].t += dt;
    if (this.floats[fi].t >= this.floats[fi].max) this.floats.splice(fi, 1);
  }

  var st = this.st;
  if (st.introT > 0) st.introT = Math.max(0, st.introT - dt);
  if (st.hint)  { st.hint.t  -= dt; if (st.hint.t  <= 0) st.hint  = null; }
  if (st.toast) { st.toast.t -= dt; if (st.toast.t <= 0) st.toast = null; }

  if (st.status === 'win'  && !this.anim && !st._winSound)  {
    st._winSound = true;
    this.audio.play('win');
    if (!this.audio.isMuted()) sdk.vibrate();
  }
  if (st.status === 'fail' && !this.anim && !st._failSound) {
    st._failSound = true;
    this.audio.play('fail');
  }
  if (st.status !== 'playing' && !this.anim) this.overlayT += dt;
};

/* ============ 绘图辅助与机关渲染 ============ */

Scene.prototype._roundRect = function (x, y, w, h, r) {
  var ctx = this.ctx;
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y,     x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x,     y + h, r);
  ctx.arcTo(x,     y + h, x,     y,     r);
  ctx.arcTo(x,     y,     x + w, y,     r);
  ctx.closePath();
};

Scene.prototype._text = function (s, x, y, size, color, align, weight) {
  var ctx = this.ctx;
  ctx.font = (weight || 'normal') + ' ' + size + 'px -apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
};

Scene.prototype._star = function (cx, cy, r, color) {
  var ctx = this.ctx;
  ctx.beginPath();
  for (var i = 0; i < 10; i++) {
    var a = -Math.PI / 2 + i * Math.PI / 5;
    var rr = (i % 2 === 0) ? r : r * 0.44;
    var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

Scene.prototype._drawBackground = function () {
  var ctx = this.ctx, V = this.V;
  var g = ctx.createLinearGradient(0, 0, 0, V.h);
  g.addColorStop(0, BG_TOP);
  g.addColorStop(1, BG_BOTTOM);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, V.w, V.h);

  for (var i = 0; i < V.stars.length; i++) {
    var s = V.stars[i];
    var a = s.a * (0.55 + 0.45 * Math.sin(this.time * s.sp + s.ph));
    ctx.fillStyle = 'rgba(150,190,255,' + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
};

Scene.prototype._drawButton = function (r, label, primary, enabled) {
  var ctx = this.ctx;
  this._roundRect(r.x, r.y, r.w, r.h, r.h / 2);
  if (primary) {
    ctx.save();
    ctx.shadowColor = ACCENT;
    ctx.shadowBlur = 18;
    var g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
    g.addColorStop(0, '#7CF7FF');
    g.addColorStop(1, '#2FD3E8');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = enabled ? 'rgba(94,242,255,0.07)' : 'rgba(255,255,255,0.025)';
    ctx.fill();
    ctx.strokeStyle = enabled ? 'rgba(94,242,255,0.45)' : 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  var fs = Math.min(r.h * 0.36, 15.5);
  this._text(label, r.x + r.w / 2, r.y + r.h / 2 + fs * 0.36, fs,
             primary ? '#04161C' : (enabled ? ACCENT : 'rgba(255,255,255,0.20)'), 'center', 'bold');
};

Scene.prototype._drawBoostPad = function (r) {
  var ctx = this.ctx, pulse = 0.5 + 0.5 * Math.sin(this.time * 4.5);
  ctx.save();
  this._roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.w * 0.16);
  ctx.fillStyle = 'rgba(253,224,71,' + (0.09 + pulse * 0.08).toFixed(3) + ')';
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,' + (0.52 + pulse * 0.35).toFixed(3) + ')';
  ctx.lineWidth = 1.8;
  ctx.shadowColor = PAD_COL;
  ctx.shadowBlur = 10 + pulse * 6;
  ctx.stroke();
  var fs = r.w * 0.36;
  this._text('×2', r.x + r.w / 2, r.y + r.h / 2 + fs * 0.36, fs, '#FEF08A', 'center', 'bold');
  ctx.restore();
};

Scene.prototype._drawRock = function (r) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var pts = [[-0.34,-0.18],[-0.12,-0.37],[0.20,-0.31],[0.36,0.00],[0.20,0.33],[-0.10,0.38],[-0.35,0.15]];
  ctx.save();
  ctx.beginPath();
  for (var i = 0; i < pts.length; i++) {
    var x = cx + pts[i][0] * r.w, y = cy + pts[i][1] * r.h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  var g = ctx.createLinearGradient(cx - r.w * 0.3, cy - r.h * 0.3, cx + r.w * 0.3, cy + r.h * 0.3);
  g.addColorStop(0, '#4A5169'); g.addColorStop(1, '#232838');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(150,162,192,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.arc(cx - r.w * 0.12, cy - r.h * 0.05, r.w * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + r.w * 0.15, cy + r.h * 0.11, r.w * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

Scene.prototype._drawCrackRock = function (r) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var pulse = 0.5 + 0.5 * Math.sin(this.time * 4.2);
  var pts = [[-0.35,-0.22],[-0.08,-0.38],[0.24,-0.30],[0.37,0.04],[0.21,0.35],[-0.14,0.37],[-0.36,0.14]];
  ctx.save();
  ctx.beginPath();
  for (var i = 0; i < pts.length; i++) {
    var x = cx + pts[i][0] * r.w, y = cy + pts[i][1] * r.h;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  var g = ctx.createLinearGradient(cx - r.w * 0.3, cy - r.h * 0.3, cx + r.w * 0.3, cy + r.h * 0.3);
  g.addColorStop(0, '#5C3530'); g.addColorStop(1, '#2B1517');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(251,146,60,' + (0.55 + pulse * 0.3).toFixed(2) + ')';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.shadowColor = SHOCK_COL; ctx.shadowBlur = 10 + pulse * 6;
  ctx.strokeStyle = '#FDBA74'; ctx.lineWidth = 2.0; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r.w * 0.22, cy - r.h * 0.18); ctx.lineTo(cx - r.w * 0.02, cy + r.h * 0.02); ctx.lineTo(cx + r.w * 0.22, cy - r.h * 0.12);
  ctx.moveTo(cx - r.w * 0.02, cy + r.h * 0.02); ctx.lineTo(cx + r.w * 0.12, cy + r.h * 0.24);
  ctx.moveTo(cx - r.w * 0.02, cy + r.h * 0.02); ctx.lineTo(cx - r.w * 0.20, cy + r.h * 0.16);
  ctx.stroke();
  ctx.restore();
};

Scene.prototype._drawPrism = function (r, kind) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var slash = (kind === PRISM_SLASH || kind === FLIP_SLASH);
  var isFlip = phys.isFlipPrism(kind);
  var pad = r.w * 0.22;
  var x1 = r.x + pad, y1 = slash ? (r.y + r.h - pad) : (r.y + pad);
  var x2 = r.x + r.w - pad, y2 = slash ? (r.y + pad) : (r.y + r.h - pad);
  var pulse = 0.5 + 0.5 * Math.sin(this.time * 3.5 + (slash ? 0 : 1.5));

  ctx.save();
  this._roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.w * 0.16);
  ctx.fillStyle = isFlip ? 'rgba(232,121,249,0.09)' : 'rgba(94,242,255,0.065)';
  ctx.fill();
  ctx.strokeStyle = isFlip ? 'rgba(240,171,252,0.45)' : 'rgba(94,242,255,0.28)';
  ctx.lineWidth = isFlip ? 1.5 : 1.2; ctx.stroke();

  if (isFlip) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(this.time * 0.8);
    ctx.strokeStyle = 'rgba(253,224,71,0.42)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, r.w * 0.34, 0.2, 1.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r.w * 0.34, Math.PI + 0.2, Math.PI + 1.3); ctx.stroke();
    ctx.restore();
  }
  ctx.lineCap = 'round';
  ctx.shadowColor = isFlip ? FLIP_COL : ACCENT;
  ctx.shadowBlur = 14 + pulse * 6;
  ctx.strokeStyle = isFlip ? 'rgba(232,121,249,0.58)' : 'rgba(94,242,255,0.45)';
  ctx.lineWidth = r.w * 0.14;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

  ctx.shadowBlur = 8;
  ctx.strokeStyle = isFlip ? '#FEF08A' : '#CFFBFF';
  ctx.lineWidth = r.w * 0.062;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

  ctx.shadowBlur = 0; ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(x1, y1, r.w * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x2, y2, r.w * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

Scene.prototype._drawPortal = function (r, code) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var isB = code === PORTAL_B;
  var col = isB ? PORTAL_B_COL : PORTAL_A_COL;
  var col2 = isB ? '#A7F3D0' : '#F5D0FE';
  var rad = r.w * 0.36;

  ctx.save();
  var halo = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad * 1.35);
  halo.addColorStop(0, isB ? 'rgba(52,211,153,0.45)' : 'rgba(192,132,252,0.48)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, rad * 1.35, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(this.time * (isB ? -2.2 : 2.2));
  ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.shadowColor = col; ctx.shadowBlur = 12;
  for (var i = 0; i < 3; i++) {
    var a0 = i * (Math.PI * 2 / 3);
    ctx.beginPath(); ctx.arc(0, 0, rad, a0, a0 + 1.35); ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-this.time * 3.4);
  ctx.strokeStyle = col2; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, rad * 0.56, 0, Math.PI * 1.4); ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = col; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(cx, cy, rad * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

Scene.prototype._drawTileAt = function (r, v, scale, offX, offY) {
  if (v === ROCK)          { this._drawRock(r); return; }
  if (v === CRACK_ROCK)    { this._drawCrackRock(r); return; }
  if (phys.isAnyPrism(v))  { this._drawPrism(r, v); return; }
  if (phys.isPortal(v))    { this._drawPortal(r, v); return; }

  var ctx = this.ctx;
  scale = scale || 1;
  var w = r.w * scale, h = r.h * scale;
  var x = r.x + (r.w - w) / 2 + (offX || 0);
  var y = r.y + (r.h - h) / 2 + (offY || 0);
  var c = tileStyle(v);
  var rad = w * 0.30;

  var hi  = mixHex(c.f, '#FFFFFF', 0.46);
  var mid = mixHex(c.f, c.s, 0.22);
  var lo  = mixHex(c.f, '#05070F', 0.55);

  ctx.save();
  ctx.shadowColor = c.s; ctx.shadowBlur = 16;
  this._roundRect(x, y, w, h, rad);
  ctx.fillStyle = lo; ctx.fill();
  ctx.restore();

  var sg = ctx.createRadialGradient(x + w * 0.33, y + h * 0.28, w * 0.04, x + w * 0.50, y + h * 0.55, w * 0.86);
  sg.addColorStop(0, hi); sg.addColorStop(0.42, mid); sg.addColorStop(1, lo);
  this._roundRect(x, y, w, h, rad);
  ctx.fillStyle = sg; ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.6;
  this._roundRect(x, y, w, h, rad);
  ctx.strokeStyle = c.s; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.beginPath();
  if (ctx.ellipse) ctx.ellipse(x + w * 0.37, y + h * 0.25, w * 0.17, h * 0.10, -0.45, 0, Math.PI * 2);
  else ctx.arc(x + w * 0.37, y + h * 0.25, w * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.restore();

  var dig = String(v).length;
  var fs = w * (dig >= 4 ? 0.30 : dig === 3 ? 0.36 : 0.42);
  ctx.save();
  ctx.shadowColor = c.s; ctx.shadowBlur = 10;
  this._text(String(v), x + w / 2, y + h / 2 + fs * 0.36, fs, c.t, 'center', 'bold');
  ctx.restore();
};

Scene.prototype._drawPolylinePath = function (ppth, strokeStyle, glowCol, lineW, dashed) {
  var ctx = this.ctx;
  ctx.save();
  if (dashed && ctx.setLineDash) ctx.setLineDash([7, 7]);
  ctx.lineWidth = lineW || 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeStyle;
  ctx.shadowColor = glowCol || strokeStyle;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (var pi = 0; pi < ppth.length; pi++) {
    var prc = this.cellRect(ppth[pi].x, ppth[pi].y);
    var px2 = prc.x + prc.w / 2, py2 = prc.y + prc.h / 2;
    if (pi === 0 || (pi > 0 && ppth[pi - 1].warp)) ctx.moveTo(px2, py2);
    else ctx.lineTo(px2, py2);
  }
  ctx.stroke();
  ctx.restore();
};

/* ============ 封面 / 选关 / 游戏 / 结算绘制 ============ */

Scene.prototype._drawHero = function (cx, cy, R) {
  var ctx = this.ctx;
  var r = R * (1 + 0.028 * Math.sin(this.time * 1.5));

  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.38);
  ctx.beginPath();
  if (ctx.ellipse) ctx.ellipse(0, 0, r * 1.62, r * 0.42, 0, 0, Math.PI * 2);
  else ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(94,242,255,0.26)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(167,139,250,0.14)'; ctx.lineWidth = 7; ctx.stroke();
  ctx.restore();

  var halo = ctx.createRadialGradient(cx, cy, r * 0.75, cx, cy, r * 1.95);
  halo.addColorStop(0, 'rgba(94,242,255,0.20)');
  halo.addColorStop(0.6, 'rgba(120,90,255,0.09)');
  halo.addColorStop(1, 'rgba(94,242,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.95, 0, Math.PI * 2); ctx.fill();

  var g = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.40, r * 0.06, cx + r * 0.10, cy + r * 0.15, r * 1.12);
  g.addColorStop(0, '#CFFBFF'); g.addColorStop(0.22, '#6FD8F5');
  g.addColorStop(0.52, '#2F6FD0'); g.addColorStop(0.80, '#1B2C72'); g.addColorStop(1, '#0A0F26');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.5; ctx.strokeStyle = '#8FF0FF'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  for (var j = 0; j < 3; j++) {
    var ang = this.time * 0.55 + j * (Math.PI * 2 / 3);
    var ox = cx + Math.cos(ang) * r * 1.58, oy = cy + Math.sin(ang) * r * 0.40;
    var rr = r * (0.09 + 0.025 * j);
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(ang + 1);
    var mg = ctx.createRadialGradient(ox - rr * 0.4, oy - rr * 0.4, rr * 0.1, ox, oy, rr * 1.1);
    mg.addColorStop(0, '#FFFFFF');
    mg.addColorStop(1, j === 0 ? '#5EF2FF' : (j === 1 ? '#F0ABFC' : '#FDE047'));
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(ox, oy, rr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
};

Scene.prototype._drawTitle = function () {
  var ctx = this.ctx, V = this.V;
  var totalStars = 0;
  for (var k in this.progress.stars) if (this.progress.stars.hasOwnProperty(k)) totalStars += this.progress.stars[k];

  this._drawBackground();

  var titleY = Math.max(V.cap.bottom + 36, Math.round(V.h * 0.145));
  var blockTop = titleY + 34;
  var blockBottom = V.startBtn.y - 58;
  var heroR = Math.max(28, Math.min(V.w * 0.21, 82, (blockBottom - blockTop) / 2.4));
  var heroY = (blockTop + blockBottom) / 2 + 4;

  ctx.save();
  ctx.shadowColor = ACCENT; ctx.shadowBlur = 26;
  this._text('星球碰撞', V.w / 2, titleY, Math.min(38, V.w * 0.098), TEXT, 'center', 'bold');
  ctx.restore();
  this._text('折光 · 跃迁 · 虫洞 · 冲击波连锁', V.w / 2, titleY + 24, 12, DIM, 'center');

  this._drawHero(V.w / 2, heroY, heroR);

  var cleared = this.countCleared();
  var barY = V.startBtn.y - 36;
  this._text(cleared + ' / ' + LEVELS.length + ' 关完成   ★ ' + totalStars + ' / ' + (LEVELS.length * 3),
             V.w / 2, barY - 9, 11.5, DIM, 'center');

  var bwid = Math.min(V.w * 0.58, 226), bx = (V.w - bwid) / 2;
  this._roundRect(bx, barY, bwid, 6, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  if (cleared > 0) {
    ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 10;
    this._roundRect(bx, barY, Math.max(6, bwid * cleared / LEVELS.length), 6, 3);
    ctx.fillStyle = ACCENT; ctx.fill();
    ctx.restore();
  }

  var ni = this.nextLevelIndex();
  var startLbl = cleared === 0 ? '开 始 游 戏' : ('继续 · 第 ' + (ni + 1) + ' 关');
  this._drawButton(V.startBtn, startLbl, true, true);
  this._drawButton(V.selectBtn, '选关 · 5 章 50 关', false, true);

  this._text('建议打开声音体验水晶连合音效',
             V.w / 2, Math.min(V.selectBtn.y + V.selectBtn.h + 26, V.h - V.safeBot - 12),
             11, 'rgba(255,255,255,0.38)', 'center');
};

Scene.prototype._drawMenu = function () {
  var ctx = this.ctx, V = this.V, m = V.menu;
  var totalStars = 0;
  for (var k in this.progress.stars) if (this.progress.stars.hasOwnProperty(k)) totalStars += this.progress.stars[k];

  this._drawBackground();

  // 返回标题页按钮（与微信胶囊左对齐）
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.3;
  this._roundRect(V.menuBack.x, V.menuBack.y, V.menuBack.w, V.menuBack.h, 10);
  ctx.stroke();
  ctx.strokeStyle = DIM; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  var bcy = V.menuBack.y + V.menuBack.h / 2;
  ctx.beginPath();
  ctx.moveTo(V.menuBack.x + 21, bcy - 7);
  ctx.lineTo(V.menuBack.x + 14, bcy);
  ctx.lineTo(V.menuBack.x + 21, bcy + 7);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = ACCENT; ctx.shadowBlur = 18;
  this._text('星球碰撞 · 50 关', V.w / 2, V.menuTitleY, 21, TEXT, 'center', 'bold');
  ctx.restore();
  this._text('切章节直达不同机关 · 体验版', V.w / 2, V.menuTitleY + 20, 11, DIM, 'center');

  var allDone = this.countCleared() >= LEVELS.length;
  var ni = this.nextLevelIndex();
  this._drawButton(V.continueBtn, allDone ? '全部通关 · 重玩' : ('继续 · 第 ' + (ni + 1) + ' 关'), true, true);

  // 5 章标签页
  var shortNames = ['1·惯性', '2·棱镜', '3·跃迁', '4·虫洞', '5·爆破'];
  for (var ti = 0; ti < CHAPTERS.length; ti++) {
    var tr = m.chTabs[ti];
    var active = ti === this.menuChapter;
    var chCol = CHAPTERS[ti].color;
    this._roundRect(tr.x, tr.y, tr.w, tr.h, 10);
    if (active) {
      ctx.save(); ctx.shadowColor = chCol; ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill(); ctx.restore();
      ctx.strokeStyle = chCol; ctx.lineWidth = 1.7; ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke();
    }
    this._text(shortNames[ti] || ('第' + (ti + 1) + '章'), tr.x + tr.w / 2, tr.y + tr.h / 2 + 4,
               11, active ? chCol : DIM, 'center', active ? 'bold' : 'normal');
  }

  var curCh = CHAPTERS[this.menuChapter];
  if (curCh) {
    var chStars = 0;
    for (var cs = 0; cs < curCh.count; cs++) chStars += (this.progress.stars[curCh.start + cs] || 0);
    this._text(curCh.title, m.x0, m.bannerY + 13, 14.5, curCh.color, 'left', 'bold');
    this._text('★ ' + chStars + ' / ' + (curCh.count * 3), m.x0 + m.gridW, m.bannerY + 13, 12, FUEL, 'right', 'bold');
    this._text(curCh.sub, m.x0, m.bannerY + 32, 11, DIM, 'left');

    for (var k = 0; k < curCh.count; k++) {
      var i = curCh.start + k;
      var cr = m.cardRects[k];
      var cleared = !!this.progress.stars[i];
      var locked = !this.isLevelUnlocked(i);
      var isNext = i === ni;

      this._roundRect(cr.x, cr.y, m.card, m.card, 12);
      if (locked) {
        ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (cleared) {
        ctx.save(); ctx.shadowColor = FUEL; ctx.shadowBlur = 11;
        ctx.fillStyle = 'rgba(255,215,110,0.12)'; ctx.fill(); ctx.restore();
        ctx.strokeStyle = 'rgba(255,215,110,0.78)'; ctx.lineWidth = 1.6; ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
        ctx.strokeStyle = curCh.color; ctx.globalAlpha = 0.58; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      }

      if (isNext && !locked) {
        var pl = 0.5 + 0.5 * Math.sin(this.time * 4);
        ctx.save();
        this._roundRect(cr.x - 3, cr.y - 3, m.card + 6, m.card + 6, 14);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 + pl * 0.45).toFixed(3) + ')';
        ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      }

      if (locked) {
        var lx = cr.x + m.card / 2, ly = cr.y + m.card * 0.48;
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(lx, ly - 3, m.card * 0.11, Math.PI, 0); ctx.stroke();
        this._roundRect(lx - m.card * 0.15, ly - 3, m.card * 0.30, m.card * 0.22, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fill();
      } else {
        this._text(String(i + 1), cr.x + m.card / 2, cr.y + m.card * 0.56, m.card * 0.35,
                   cleared ? FUEL : TEXT, 'center', 'bold');
        if (LEVELS[i].badge) this._text('爽', cr.x + m.card - 10, cr.y + 13, 9.5, FUEL, 'center', 'bold');
        var sr = m.card * 0.072, baseY = cr.y + m.card * 0.80, got = this.progress.stars[i] || 0;
        for (var s2 = 0; s2 < 3; s2++) {
          this._star(cr.x + m.card / 2 + (s2 - 1) * sr * 2.5, baseY, sr,
                     s2 < got ? FUEL : 'rgba(255,255,255,0.15)');
        }
      }
    }
  }

  // 全关体验切换胶囊（置于卡片网格下方，安全避让微信胶囊）
  var sb = V.sandboxBtn;
  this._roundRect(sb.x, sb.y, sb.w, sb.h, sb.h / 2);
  ctx.fillStyle = this.progress.sandbox ? 'rgba(52,211,153,0.16)' : 'rgba(255,255,255,0.05)';
  ctx.fill();
  ctx.strokeStyle = this.progress.sandbox ? 'rgba(52,211,153,0.72)' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2; ctx.stroke();
  this._text(this.progress.sandbox ? '体验全解锁：已开' : '体验全解锁：已关',
             sb.x + sb.w / 2, sb.y + 19.5, 11, this.progress.sandbox ? '#6EE7B7' : DIM, 'center', 'bold');

  var smTxt = this.progress.soundMode === 'all' ? '声音：全开' : (this.progress.soundMode === 'sfx' ? '声音：仅音效' : '声音：静音');
  this._text('总进度 ' + this.countCleared() + ' / ' + LEVELS.length +
             '   ★ ' + totalStars + ' / ' + (LEVELS.length * 3) + '   ·   ' + smTxt,
             V.w / 2, Math.min(sb.y + sb.h + 24, V.h - V.safeBot - 12), 11, DIM, 'center');
};

Scene.prototype._drawGame = function () {
  var ctx = this.ctx, V = this.V, st = this.st;
  var L = LEVELS[st.levelIndex];

  this._drawBackground();

  ctx.save();
  if (this.screenShake > 0.2) {
    ctx.translate((Math.random() - 0.5) * this.screenShake * 2, (Math.random() - 0.5) * this.screenShake * 2);
  }

  // 左上返回按钮（与微信右上胶囊平行）
  var bb = V.backBtn;
  ctx.beginPath();
  ctx.arc(bb.x + bb.w / 2, bb.y + bb.h / 2, Math.min(bb.w, bb.h) / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(94,242,255,0.08)'; ctx.fill();
  ctx.strokeStyle = 'rgba(94,242,255,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  this._text('‹', bb.x + bb.w / 2, bb.y + bb.h / 2 + 7, 22, ACCENT, 'center', 'bold');

  // 胶囊行居中显示当前章节小标
  var ch = CHAPTERS[L.chapter || 0];
  if (ch) {
    this._text(ch.title, V.w / 2, bb.y + bb.h / 2 + 4.5, 11.5, ch.color, 'center', 'bold');
  }

  // 胶囊下方 HUD（绝不与胶囊或刘海冲突）
  var hy = V.headerTop;
  this._text(L.name, 18, hy + 20, 16.5, TEXT, 'left', 'bold');
  this._text(L.hint, 18, hy + 40, 11, DIM, 'left');

  var remain = L.steps - st.moves;
  this._text(String(remain), V.w - 18, hy + 24, 30, remain <= 1 ? DANGER : FUEL, 'right', 'bold');
  this._text('剩余 ' + (remain >= 2 ? '★★★' : (remain >= 1 ? '★★' : '★')),
             V.w - 18, hy + 40, 11, remain >= 2 ? DIM : DANGER, 'right');

  var cur = Math.max(2, phys.gridMax(st.grid));
  var lp = Math.log2(L.target);
  var prog = Math.max(0, Math.min(1, lp > 1 ? (Math.log2(cur) - 1) / (lp - 1) : 1));
  var trackX = 18, trackW = V.w - 36, trackY = hy + 62, trackH = 6.5;
  this._text('最大 ' + cur, trackX, hy + 56, 10.5, DIM, 'left');
  this._text('目标 ' + L.target, trackX + trackW, hy + 56, 10.5, DIM, 'right');

  this._roundRect(trackX, trackY, trackW, trackH, trackH / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
  for (var tk = 2; tk < L.target; tk *= 2) {
    var txk = trackX + trackW * ((Math.log2(tk) - 1) / (lp - 1));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(txk, trackY - 1, 1, trackH + 2);
  }
  if (prog > 0.001) {
    ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 10;
    this._roundRect(trackX, trackY, Math.max(trackH, trackW * prog), trackH, trackH / 2);
    var pg2 = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
    pg2.addColorStop(0, '#5EF2FF'); pg2.addColorStop(1, '#A78BFA');
    ctx.fillStyle = pg2; ctx.fill();
    ctx.restore();
  }

  // 棋盘框与底格
  var b = V.board;
  ctx.save();
  ctx.shadowColor = 'rgba(94,242,255,0.13)'; ctx.shadowBlur = 24;
  this._roundRect(b.x - 5, b.y - 5, b.size + 10, b.size + 10, 18);
  ctx.fillStyle = BOARD_FILL; ctx.fill();
  ctx.restore();
  this._roundRect(b.x - 5, b.y - 5, b.size + 10, b.size + 10, 18);
  ctx.strokeStyle = BOARD_STROKE; ctx.lineWidth = 1; ctx.stroke();

  var renderGrid = this.anim ? (this.anim.phase === 'slide' ? this.anim.slide.beforeGrid : this.anim.slide.nextGrid) : st.grid;
  var renderPads = this.anim ? (this.anim.phase === 'slide' ? this.anim.slide.beforePads : this.anim.slide.nextPads) : st.pads;

  for (var y = 0; y < N; y++) {
    for (var x = 0; x < N; x++) {
      var r = this.cellRect(x, y);
      this._roundRect(r.x, r.y, r.w, r.h, r.w * 0.14);
      ctx.fillStyle = EMPTY_FILL; ctx.fill();
      if (renderPads[y][x] === 1) this._drawBoostPad(r);
    }
  }

  // 可达格提示
  if (st.selected && !st.preview && !this.anim) {
    var rs = this.reachable(st.selected.x, st.selected.y);
    for (var ri = 0; ri < rs.length; ri++) {
      var rr = this.cellRect(rs[ri].landing.x, rs[ri].landing.y);
      this._roundRect(rr.x, rr.y, rr.w, rr.h, rr.w * 0.14);
      var strong = rs[ri].totalMerges > 0 || rs[ri].totalBoosts > 0;
      ctx.strokeStyle = strong ? 'rgba(94,242,255,0.85)' : 'rgba(94,242,255,0.28)';
      ctx.lineWidth = strong ? 2.5 : 1.5; ctx.stroke();
    }
  }

  // 拖拽轨迹预览
  if (st.preview && st.selected && !this.anim) {
    var pv = st.preview;
    var to = this.cellRect(pv.landing.x, pv.landing.y);
    var willAct = pv.totalMerges > 0 || pv.totalBoosts > 0;
    this._drawPolylinePath(pv.path, willAct ? FUEL : 'rgba(94,242,255,0.9)', willAct ? FUEL : ACCENT, 3, true);
    this._roundRect(to.x, to.y, to.w, to.h, to.w * 0.14);
    ctx.strokeStyle = pv.shockEvents.length ? SHOCK_COL : (willAct ? FUEL : ACCENT);
    ctx.lineWidth = 3; ctx.stroke();

    for (var bi2 = 0; bi2 < pv.bounces.length; bi2++) {
      var bn2 = pv.bounces[bi2], br2 = this.cellRect(bn2.x, bn2.y);
      var bcx = br2.x + br2.w / 2, bcy = br2.y + br2.h / 2, brd = br2.w * 0.25;
      ctx.save(); ctx.strokeStyle = bn2.flipped ? FLIP_COL : ACCENT; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bcx, bcy - brd); ctx.lineTo(bcx + brd, bcy);
      ctx.lineTo(bcx, bcy + brd); ctx.lineTo(bcx - brd, bcy); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    for (var poi = 0; poi < pv.portals.length; poi++) {
      var po2 = pv.portals[poi], pcol = po2.code === PORTAL_B ? PORTAL_B_COL : PORTAL_A_COL;
      var prA = this.cellRect(po2.fromX, po2.fromY), prB = this.cellRect(po2.toX, po2.toY);
      ctx.save(); ctx.strokeStyle = pcol; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(prA.x + prA.w / 2, prA.y + prA.h / 2, prA.w * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(prB.x + prB.w / 2, prB.y + prB.h / 2, prB.w * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    for (var mi = 0; mi < pv.merges.length; mi++) {
      var mr = this.cellRect(pv.merges[mi].x, pv.merges[mi].y);
      ctx.beginPath(); ctx.arc(mr.x + mr.w / 2, mr.y + mr.h / 2, mr.w * 0.22, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,215,110,' + Math.max(0.4, 0.85 - mi * 0.1).toFixed(2) + ')';
      ctx.lineWidth = 2.2; ctx.stroke();
    }
    for (var swi = 0; swi < pv.shockEvents.length; swi++) {
      var swe = pv.shockEvents[swi], swr = this.cellRect(swe.x, swe.y);
      ctx.save(); ctx.strokeStyle = SHOCK_COL; ctx.lineWidth = 2.4; ctx.shadowColor = SHOCK_COL; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(swr.x + swr.w / 2, swr.y + swr.h / 2, swr.w * 0.46, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      for (var shi = 0; shi < swe.shatters.length; shi++) {
        var shr = this.cellRect(swe.shatters[shi].x, swe.shatters[shi].y);
        ctx.save(); ctx.strokeStyle = '#FDBA74'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(shr.x + shr.w * 0.25, shr.y + shr.h * 0.25); ctx.lineTo(shr.x + shr.w * 0.75, shr.y + shr.h * 0.75);
        ctx.moveTo(shr.x + shr.w * 0.75, shr.y + shr.h * 0.25); ctx.lineTo(shr.x + shr.w * 0.25, shr.y + shr.h * 0.75);
        ctx.stroke(); ctx.restore();
      }
      for (var kni = 0; kni < swe.knocks.length; kni++) {
        this._drawPolylinePath(swe.knocks[kni].path, 'rgba(251,146,60,0.92)', SHOCK_COL, 2.5, true);
      }
    }
  }

  // 实体层
  for (var yy = 0; yy < N; yy++) {
    for (var xx = 0; xx < N; xx++) {
      var v = renderGrid[yy][xx];
      if (!v) continue;
      if (v < 0) { this._drawTileAt(this.cellRect(xx, yy), v); continue; }
      if (this.anim) {
        if (this.anim.phase === 'slide' && this.anim.slide.from.x === xx && this.anim.slide.from.y === yy) continue;
        if (this.anim.phase === 'slide') {
          var eaten = false;
          var curIdx0 = Math.min(1, this.anim.t / this.anim.dur) * Math.max(1, this.anim.slide.path.length - 1);
          for (var em = 0; em < this.anim.slide.merges.length; em++) {
            var mg0 = this.anim.slide.merges[em];
            if (mg0.x === xx && mg0.y === yy && curIdx0 >= mg0.pathIdx - 0.15) { eaten = true; break; }
          }
          if (eaten) continue;
        }
        if (this.anim.phase === 'pop' && this.anim.slide.landing.x === xx && this.anim.slide.landing.y === yy) {
          var pp2 = Math.min(1, this.anim.t / this.anim.dur);
          this._drawTileAt(this.cellRect(xx, yy), v, 1 + 0.30 * Math.sin(Math.PI * pp2));
          continue;
        }
      }
      if (this.shake && this.shake.x === xx && this.shake.y === yy) {
        var sk = Math.max(0, this.shake.t / T_SHAKE);
        this._drawTileAt(this.cellRect(xx, yy), v, 1, Math.sin((1 - sk) * Math.PI * 7) * 6 * sk, 0);
        continue;
      }
      this._drawTileAt(this.cellRect(xx, yy), v);
    }
  }

  // 滑行星球
  if (this.anim && this.anim.phase === 'slide') {
    var sl = this.anim.slide;
    var p = Math.min(1, this.anim.t / this.anim.dur);
    var e = (sl.bounces.length > 0 || sl.portals.length > 0) ? (1 - Math.pow(1 - p, 2.0)) : (1 - Math.pow(1 - p, 2.6));
    var ap = sl.path, segs = Math.max(1, ap.length - 1);
    var pos = e * segs, si = Math.min(segs - 1, Math.floor(pos)), sf = pos - si;
    var showVal = sl.stepVals[sf > 0.5 ? si + 1 : si];
    if (ap[si].warp) {
      if (sf < 0.5) this._drawTileAt(this.cellRect(ap[si].x, ap[si].y), showVal, Math.max(0.15, 1 - sf * 1.7));
      else this._drawTileAt(this.cellRect(ap[si + 1].x, ap[si + 1].y), showVal, Math.min(1, (sf - 0.5) * 1.7 + 0.15));
    } else {
      var rA = this.cellRect(ap[si].x, ap[si].y), rB = this.cellRect(ap[si + 1].x, ap[si + 1].y);
      this._drawTileAt({ x: rA.x + (rB.x - rA.x) * sf, y: rA.y + (rB.y - rA.y) * sf, w: rA.w, h: rA.h }, showVal, 1);
    }
  }

  // 选中框
  if (st.selected && !this.anim) {
    var sr = this.cellRect(st.selected.x, st.selected.y);
    var pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
    ctx.save();
    this._roundRect(sr.x - 2, sr.y - 2, sr.w + 4, sr.h + 4, sr.w * 0.16);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.32 + pulse * 0.5).toFixed(3) + ')';
    ctx.lineWidth = 3; ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 10; ctx.stroke();
    ctx.restore();
  }

  // 特效波纹
  for (var ei = 0; ei < this.effects.length; ei++) {
    var ef = this.effects[ei], ep = ef.t / ef.max;
    if (ep < 0 || ep > 1) continue;
    var er = this.cellRect(ef.x, ef.y), ecx = er.x + er.w / 2, ecy = er.y + er.h / 2;
    if (ef.kind === 'bounce' || ef.kind === 'flip') {
      var dr = er.w * (0.28 + ep * 0.56);
      ctx.strokeStyle = (ef.kind === 'flip' ? 'rgba(240,171,252,' : 'rgba(94,242,255,') + (1 - ep).toFixed(3) + ')';
      ctx.lineWidth = 3 * (1 - ep);
      ctx.beginPath(); ctx.moveTo(ecx, ecy - dr); ctx.lineTo(ecx + dr, ecy); ctx.lineTo(ecx, ecy + dr); ctx.lineTo(ecx - dr, ecy); ctx.closePath(); ctx.stroke();
    } else if (ef.kind === 'shock') {
      ctx.strokeStyle = 'rgba(251,146,60,' + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 6 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.35 + ep * 1.45), 0, Math.PI * 2); ctx.stroke();
    } else if (ef.kind === 'portal') {
      ctx.strokeStyle = (ef.isB ? 'rgba(52,211,153,' : 'rgba(192,132,252,') + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.2 + ep * 0.85), 0, Math.PI * 2); ctx.stroke();
    } else if (ef.kind === 'boost') {
      ctx.strokeStyle = 'rgba(253,224,71,' + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - ep);
      this._roundRect(er.x - ep * 8, er.y - ep * 8, er.w + ep * 16, er.h + ep * 16, er.w * 0.2); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(' + (ef.value >= 32 ? '94,242,255' : '255,215,110') + ',' + (1 - ep).toFixed(3) + ')';
      ctx.lineWidth = 4 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.4 + ep * 0.95), 0, Math.PI * 2); ctx.stroke();
    }
  }

  // 粒子与飘字
  for (var pti = 0; pti < this.parts.length; pti++) {
    var pt = this.parts[pti], pk = 1 - pt.t / pt.max;
    ctx.globalAlpha = pk; ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(0.5, pt.r * pk), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (var fli = 0; fli < this.floats.length; fli++) {
    var fl = this.floats[fli], fp = fl.t / fl.max;
    var fa = fp < 0.2 ? (fp / 0.2) : (1 - (fp - 0.2) / 0.8);
    ctx.save(); ctx.globalAlpha = Math.max(0, fa); ctx.shadowColor = fl.col; ctx.shadowBlur = 12;
    this._text(fl.txt, fl.x, fl.y - fp * 34, fl.size, fl.col, 'center', 'bold');
    ctx.restore();
  }

  if (st.hint) this._drawHintArrow();
  if (st.toast) {
    var ta = Math.min(1, st.toast.t / 0.35);
    var tw2 = Math.min(V.w - 32, 310), th2 = 34;
    var tx2 = (V.w - tw2) / 2, ty2 = Math.max(V.headerTop + 74, V.board.y - th2 - 8);
    ctx.save(); ctx.globalAlpha = ta;
    this._roundRect(tx2, ty2, tw2, th2, 17);
    ctx.fillStyle = 'rgba(38,14,28,0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,107,138,0.65)'; ctx.lineWidth = 1.3; ctx.stroke();
    this._text(st.toast.msg, V.w / 2, ty2 + 21.5, 11.5, '#FFD0DC', 'center', 'bold');
    ctx.restore();
  }
  if (st.introT > 0) this._drawIntroCard();

  ctx.restore();

  if (this.flash > 0) {
    ctx.fillStyle = 'rgba(' + this.flashCol + ',' + (this.flash * 0.18).toFixed(3) + ')';
    ctx.fillRect(0, 0, V.w, V.h);
  }
  if (this.rewind > 0) {
    ctx.fillStyle = 'rgba(94,242,255,' + (this.rewind * 0.14).toFixed(3) + ')';
    ctx.fillRect(0, 0, V.w, V.h);
  }

  this._drawButton(V.undoBtn, '撤销', false, this.canUndo());
  this._drawButton(V.resetBtn, '重开', false, true);
  this._drawButton(V.hintBtn, st.hintUsed ? '再提示' : '提示', false, st.status === 'playing');
  var sndLbl = this.progress.soundMode === 'all' ? '全开' : (this.progress.soundMode === 'sfx' ? '仅音效' : '静音');
  this._drawButton(V.soundBtn, sndLbl, false, true);

  var starTip = st.hintUsed ? '已用提示 · 最高二星 · 撤销免费' : '撤销免费 · 提示 −1 星 · ≥2 连合发冲击波';
  this._text(starTip, V.w / 2, Math.min(V.undoBtn.y + V.undoBtn.h + 17, V.h - V.safeBot - 8),
             10.5, 'rgba(255,255,255,0.34)', 'center');

  if (st.status === 'playing' && st.levelIndex === 0 && this.progress.tutorial < 1) this._drawTutorial();
  if (st.status !== 'playing' && !this.anim) this._drawOverlay();
};

Scene.prototype._drawHintArrow = function () {
  var ctx = this.ctx, h = this.st.hint, a = Math.min(1, h.t / 0.6);
  if (a <= 0) return;
  var hp = h.path || [h.from, h.to];
  var fr = this.cellRect(h.from.x, h.from.y), tr = this.cellRect(h.to.x, h.to.y);
  var x1 = fr.x + fr.w / 2, y1 = fr.y + fr.h / 2, x2 = tr.x + tr.w / 2, y2 = tr.y + tr.h / 2;
  var pulse = 0.5 + 0.5 * Math.sin(this.time * 5);

  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(255,215,110,' + (0.55 + pulse * 0.45).toFixed(2) + ')';
  ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.shadowColor = FUEL; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(x1, y1, fr.w * 0.44, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x2, y2, tr.w * 0.44, 0, Math.PI * 2); ctx.stroke();

  if (hp.length >= 2) {
    ctx.beginPath();
    for (var i = 0; i < hp.length; i++) {
      var cr = this.cellRect(hp[i].x, hp[i].y);
      var cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2;
      if (i === 0 || (i > 0 && hp[i - 1].warp)) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    var prevR = this.cellRect(hp[hp.length - 2].x, hp[hp.length - 2].y);
    var ang = Math.atan2(y2 - (prevR.y + prevR.h / 2), x2 - (prevR.x + prevR.w / 2));
    var bx = x2 - Math.cos(ang) * tr.w * 0.36, by = y2 - Math.sin(ang) * tr.w * 0.36;
    ctx.beginPath();
    ctx.moveTo(bx, by); ctx.lineTo(bx - Math.cos(ang - 0.42) * 13, by - Math.sin(ang - 0.42) * 13);
    ctx.moveTo(bx, by); ctx.lineTo(bx - Math.cos(ang + 0.42) * 13, by - Math.sin(ang + 0.42) * 13);
    ctx.stroke();
  }
  ctx.restore();
};

Scene.prototype._drawIntroCard = function () {
  var ctx = this.ctx, V = this.V, L = LEVELS[this.st.levelIndex];
  var elapsed = 0.85 - this.st.introT;
  var a = Math.min(1, elapsed / 0.18) * Math.min(1, this.st.introT / 0.28);
  if (a <= 0) return;

  var b = V.board, w = b.size * 0.88, h = 94;
  var x = b.x + (b.size - w) / 2, y = b.y + (b.size - h) / 2;
  var pop = 1 + (1 - Math.min(1, elapsed / 0.22)) * 0.06;
  var ch = CHAPTERS[L.chapter || 0];

  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(pop, pop); ctx.translate(-(x + w / 2), -(y + h / 2));
  this._roundRect(x, y, w, h, 16);
  ctx.fillStyle = 'rgba(8,10,22,0.94)'; ctx.fill();
  ctx.strokeStyle = ch.color; ctx.lineWidth = 1.4; ctx.stroke();
  this._text(ch.title, V.w / 2, y + 31, 12, ch.color, 'center', 'bold');
  this._text(L.name + (L.badge ? ' · ' + L.badge : ''), V.w / 2, y + 56, 16.5, TEXT, 'center', 'bold');
  this._text('目标 ' + L.target + ' · ' + L.steps + ' 步（最优 ' + L.par + ' 步）', V.w / 2, y + 77, 11, DIM, 'center');
  ctx.restore();
};

Scene.prototype._drawTutorial = function () {
  var ctx = this.ctx, V = this.V, st = this.st;
  var recMove = this.findHintMove();
  var b = V.board;

  function drawCoach(self, msg, sub) {
    var w = Math.min(b.size * 0.92, V.w - 32), h = sub ? 50 : 40;
    var x = (V.w - w) / 2, y = Math.max(V.headerTop + 74, b.y - h - 10);
    self._roundRect(x, y, w, h, 12);
    ctx.fillStyle = 'rgba(8,10,22,0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(94,242,255,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    self._text(msg, V.w / 2, y + (sub ? 21 : 25), 12.5, ACCENT, 'center', 'bold');
    if (sub) self._text(sub, V.w / 2, y + 38, 10.5, DIM, 'center');
  }

  if (!st.selected) {
    if (!recMove) return;
    var r = this.cellRect(recMove.from.x, recMove.from.y);
    var ph = 0.5 + 0.5 * Math.sin(this.time * 5);
    ctx.save();
    this._roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, r.w * 0.18);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + ph * 0.5).toFixed(3) + ')';
    ctx.lineWidth = 3; ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 16; ctx.stroke();
    ctx.restore();
    drawCoach(this, st.moves === 0 ? '点住这颗 2 向下滑，对齐底行' : '再推这颗 2 向右滑，一口气连合！');
    return;
  }
  if (st.preview) return;
  drawCoach(this, st.moves === 0 ? '向下滑动松手' : '向右滑动松手！',
            st.moves === 0 ? '三颗排成一行，下一步触发连合' : '撞上同级后保留惯性继续冲');
};

Scene.prototype._drawOverlay = function () {
  var ctx = this.ctx, V = this.V, st = this.st, L = LEVELS[st.levelIndex];
  ctx.fillStyle = 'rgba(5,6,14,0.88)';
  ctx.fillRect(0, 0, V.w, V.h);

  var win = st.status === 'win', midY = V.h / 2;
  if (win) {
    ctx.save(); ctx.shadowColor = FUEL; ctx.shadowBlur = 24;
    this._text('通关', V.w / 2, midY - 130, 34, FUEL, 'center', 'bold');
    ctx.restore();
    var got = this.progress.stars[st.levelIndex] || st.stars;
    for (var i = 0; i < 3; i++) {
      var scx = V.w / 2 + (i - 1) * 46, scy = midY - 82;
      if (i < got) {
        var pp = Math.min(1, Math.max(0, this.overlayT - 0.18 * i) / 0.24);
        if (pp > 0) this._star(scx, scy, 17 * easeOutBack(pp), FUEL);
      } else {
        this._star(scx, scy, 17, 'rgba(255,255,255,0.16)');
      }
    }
    this._text('用了 ' + st.moves + ' 步  ·  参考 ' + L.par + ' 步', V.w / 2, midY - 40, 14, DIM, 'center');
    var badges = [];
    if (st._newRecord) badges.push('新纪录');
    if (st._comboNow >= 2) badges.push('连击 ×' + st._comboNow);
    if (st.moves === L.par) badges.push('最优解');
    if (st.hintUsed && st.stars < 3) badges.push('用了提示');
    if (badges.length) {
      ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 10;
      this._text(badges.join('  ·  '), V.w / 2, midY - 14, 13, st._newRecord ? FUEL : ACCENT, 'center', 'bold');
      ctx.restore();
    }

    var last = st.levelIndex >= LEVELS.length - 1;
    this._drawButton(V.overlayBtn, last ? '全部通关 · 返回' : '下一关', true, true);
    this._drawButton(V.overlayShareBtn, '发给好友挑战', false, true);
    this._drawButton(V.overlayBtn2, '返回关卡列表', false, true);
  } else {
    ctx.save(); ctx.shadowColor = DANGER; ctx.shadowBlur = 20;
    this._text('燃料耗尽', V.w / 2, midY - 108, 30, DANGER, 'center', 'bold');
    ctx.restore();
    this._text('这一把最大到 ' + phys.gridMax(st.grid) + '，目标 ' + L.target, V.w / 2, midY - 64, 14, TEXT, 'center');
    this._drawButton(V.overlayBtn, '重开本关', true, true);
    this._drawButton(V.overlayFailBack, '返回关卡列表', false, true);
  }
};

Scene.prototype.render = function () {
  if (this.scene === 'title') this._drawTitle();
  else if (this.scene === 'menu') this._drawMenu();
  else this._drawGame();
};

module.exports = Scene;
