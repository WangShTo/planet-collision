// 《星球碰撞》v0.4 微信小游戏主场景
// 玩法规则、8 章 80 关（4×4/5×5/6×6/异形/环面/冰封/÷2/泥沼/多目标）、每日星图、无尽星渊与 20 条 CC0 水晶音效
// 与 prototype/docs v0.4 保持 100% 一致，额外完整适配微信胶囊/刘海/Home 条安全区、轻触觉反馈与好友分享

var storage = require('../core/storage');
var sdk = require('../platform/sdk');
var levelsData = require('./levels');
var phys = require('./physics');
var audioMod = require('./audio');

var CHAPTERS   = levelsData.CHAPTERS   || [];
var LEVELS     = levelsData.LEVELS     || [];
var DAILY_POOL = levelsData.DAILY_POOL || [];

var ROCK        = phys.ROCK;
var CRACK_ROCK  = phys.CRACK_ROCK;
var PRISM_SLASH = phys.PRISM_SLASH;
var PRISM_BACK  = phys.PRISM_BACK;
var FLIP_SLASH  = phys.FLIP_SLASH;
var FLIP_BACK   = phys.FLIP_BACK;
var PORTAL_A    = phys.PORTAL_A;
var PORTAL_B    = phys.PORTAL_B;
var VOID        = phys.VOID;
var PAD_BOOST   = phys.PAD_BOOST;
var PAD_DECAY   = phys.PAD_DECAY;
var PAD_STICKY  = phys.PAD_STICKY;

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
var DECAY_COL = '#FB7185';
var STICKY_COL = '#34D399';
var ICE_COL = '#7DD3FC';
var WRAP_COL = '#A78BFA';

var ENDLESS_PERKS = [
  { id:'fuel',    icon:'🔋', title:'燃料扩容', desc:'立刻回 +4 燃料，燃料上限 +2', col:'#FFD76E' },
  { id:'breaker', icon:'⛏️', title:'破障指令', desc:'获得 +1 破障（免费破冰或清泥沼/衰变）', col:'#34D399' },
  { id:'master',  icon:'🧭', title:'精算大师', desc:'此后每层最优解额外 +1 奖励燃料', col:'#5EF2FF' }
];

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
  var lv = Math.max(1, Math.round(Math.log2(Math.max(2, v))));
  return TILES[Math.min(lv - 1, TILES.length - 1)];
}

function Scene(screen, input) {
  this.screen = screen;
  this.ctx = screen.ctx;
  this.audio = audioMod.createAudioBus();

  this.scene = 'title';
  this.profileOpen = false;
  this.menuChapter = 0;
  this.progress = this._loadProgress();
  this._saveProgress();
  this.audio.setMode(this.progress.soundMode);

  this.st = {
    mode: 'campaign',
    levelIndex: 0,
    level: null,
    cols: 4, rows: 4,
    grid: phys.emptyGrid(4, 4),
    pads: phys.emptyGrid(4, 4),
    frozen: phys.emptyGrid(4, 4),
    moves: 0,
    selected: null, preview: null, history: [],
    status: 'playing', stars: 0,
    hintUsed: false, hint: null, toast: null, introT: 0,
    breakerMode: false,
    _comboCounted: false, _newRecord: false, _unlockedNew: false, _comboNow: 0,
    _winSound: false, _failSound: false, _failReason: ''
  };

  this.endless = {
    active: false, floor: 1, fuel: 12, maxFuel: 18, floorStartFuel: 12,
    breakers: 0, parBonusExtra: 0, runSeed: 1, usedKeys: {},
    pendingPerk: false, lastGain: 0, lastWasPar: false, newBest: false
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
  this.loadLevel(this.nextLevelIndex());

  var self = this;
  input.on('start', function (x, y) { self._onDown(x, y); });
  input.on('move',  function (x, y) { self._onMove(x, y); });
  input.on('end',   function ()     { self._onUp(); });
}

Scene.prototype.currentLevel = function () {
  return this.st.level || LEVELS[this.st.levelIndex] || LEVELS[0];
};

/* ============ 存档与个人档案进度 ============ */

Scene.prototype._genProfileId = function () {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var s = 'WX-';
  for (var i = 0; i < 4; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
};

Scene.prototype._defaultProgress = function () {
  return {
    v: 2,
    profile: { id: this._genProfileId(), name: '微信星航员', totalMoves: 0, totalWins: 0, totalMerges: 0, updatedAt: 0 },
    unlocked: 1, lastLevelIndex: 0, stars: {}, soundMode: 'all', tutorial: 0, sandbox: true,
    combo: { cur: 0, best: 0 }, best: {},
    dailyHistory: {}, bestEndless: 0,
    endlessRun: null, session: null
  };
};

Scene.prototype._loadProgress = function () {
  var p = this._defaultProgress();
  var o = storage.read(SAVE_KEY, null);
  if (!o || typeof o !== 'object') return p;
  if (o.profile && typeof o.profile === 'object') {
    if (typeof o.profile.id === 'string' && o.profile.id.length >= 3) p.profile.id = o.profile.id.slice(0, 16);
    if (typeof o.profile.name === 'string' && o.profile.name.trim()) p.profile.name = o.profile.name.trim().slice(0, 12);
    if (typeof o.profile.totalMoves === 'number') p.profile.totalMoves = Math.max(0, o.profile.totalMoves | 0);
    if (typeof o.profile.totalWins === 'number') p.profile.totalWins = Math.max(0, o.profile.totalWins | 0);
    if (typeof o.profile.totalMerges === 'number') p.profile.totalMerges = Math.max(0, o.profile.totalMerges | 0);
    if (typeof o.profile.updatedAt === 'number') p.profile.updatedAt = Math.max(0, o.profile.updatedAt);
  }
  if (typeof o.unlocked === 'number') p.unlocked = Math.max(1, Math.min(Math.max(1, LEVELS.length), Math.floor(o.unlocked)));
  if (typeof o.lastLevelIndex === 'number') p.lastLevelIndex = Math.max(0, Math.min(Math.max(0, LEVELS.length - 1), Math.floor(o.lastLevelIndex)));
  if (o.stars && typeof o.stars === 'object') p.stars = o.stars;
  if (o.soundMode === 'all' || o.soundMode === 'sfx' || o.soundMode === 'mute') p.soundMode = o.soundMode;
  if (typeof o.tutorial === 'number') p.tutorial = o.tutorial;
  if (typeof o.sandbox === 'boolean') p.sandbox = o.sandbox;
  if (o.combo && typeof o.combo === 'object') {
    p.combo.cur = Math.max(0, o.combo.cur | 0);
    p.combo.best = Math.max(0, o.combo.best | 0);
  }
  if (o.best && typeof o.best === 'object') p.best = o.best;
  if (o.dailyHistory && typeof o.dailyHistory === 'object') p.dailyHistory = o.dailyHistory;
  if (typeof o.bestEndless === 'number') p.bestEndless = Math.max(0, o.bestEndless | 0);
  if (o.endlessRun && typeof o.endlessRun === 'object' && typeof o.endlessRun.floor === 'number' && o.endlessRun.floor >= 1) {
    p.endlessRun = {
      floor: Math.max(1, o.endlessRun.floor | 0),
      fuel: Math.max(0, o.endlessRun.fuel | 0),
      maxFuel: Math.max(12, o.endlessRun.maxFuel | 0),
      floorStartFuel: Math.max(0, (o.endlessRun.floorStartFuel != null ? o.endlessRun.floorStartFuel : o.endlessRun.fuel) | 0),
      breakers: Math.max(0, o.endlessRun.breakers | 0),
      parBonusExtra: Math.max(0, o.endlessRun.parBonusExtra | 0),
      runSeed: (o.endlessRun.runSeed >>> 0) || 1,
      usedKeys: (o.endlessRun.usedKeys && typeof o.endlessRun.usedKeys === 'object') ? o.endlessRun.usedKeys : {},
      pendingPerk: !!o.endlessRun.pendingPerk,
      lastGain: o.endlessRun.lastGain | 0,
      lastWasPar: !!o.endlessRun.lastWasPar,
      newBest: !!o.endlessRun.newBest
    };
  }
  if (o.session && typeof o.session === 'object' && Array.isArray(o.session.grid) && o.session.grid.length > 0) {
    p.session = o.session;
  }
  return p;
};

Scene.prototype._saveProgress = function () {
  if (!this.progress.profile) this.progress.profile = this._defaultProgress().profile;
  this.progress.profile.updatedAt = Date.now();
  storage.write(SAVE_KEY, this.progress);
};

Scene.prototype._captureEndlessRun = function () {
  var e = this.endless;
  if (!e.active) return null;
  var uk = {};
  for (var k in e.usedKeys) if (e.usedKeys.hasOwnProperty(k)) uk[k] = true;
  return {
    floor: e.floor, fuel: e.fuel, maxFuel: e.maxFuel, floorStartFuel: e.floorStartFuel,
    breakers: e.breakers, parBonusExtra: e.parBonusExtra, runSeed: e.runSeed,
    usedKeys: uk, pendingPerk: !!e.pendingPerk, lastGain: e.lastGain,
    lastWasPar: !!e.lastWasPar, newBest: !!e.newBest
  };
};

Scene.prototype._syncSessionToProgress = function () {
  var st = this.st;
  if (!st.level || !st.grid || !st.grid.length) return;
  if (st.mode === 'endless') {
    if (st.status === 'fail') {
      this.progress.endlessRun = null;
      this.progress.session = null;
      return;
    }
    this.progress.endlessRun = this._captureEndlessRun();
  }
  if (st.status === 'playing' || (st.mode === 'endless' && st.status === 'win')) {
    var hTrim = st.history.length > 12 ? st.history.slice(st.history.length - 12) : st.history;
    var hCopy = [];
    for (var i = 0; i < hTrim.length; i++) {
      var hi = hTrim[i];
      hCopy.push({
        grid: phys.cloneGrid(hi.grid), pads: phys.cloneGrid(hi.pads), frozen: phys.cloneGrid(hi.frozen),
        moves: hi.moves, fuel: hi.fuel, breakers: hi.breakers
      });
    }
    this.progress.session = {
      mode: st.mode, levelIndex: st.levelIndex,
      dateKey: st.level.dateKey || (st.mode === 'daily' ? phys.todayKey() : ''),
      cols: st.cols, rows: st.rows,
      grid: phys.cloneGrid(st.grid), pads: phys.cloneGrid(st.pads), frozen: phys.cloneGrid(st.frozen),
      moves: st.moves, hintUsed: !!st.hintUsed, status: st.status, stars: st.stars,
      history: hCopy, savedAt: Date.now()
    };
  } else {
    this.progress.session = null;
  }
};

Scene.prototype.hasResumableSession = function () {
  var s = this.progress.session;
  if (!s || !Array.isArray(s.grid) || !s.grid.length) return null;
  if (s.mode === 'campaign') return (s.status === 'playing' && typeof s.levelIndex === 'number' && LEVELS[s.levelIndex]) ? s : null;
  if (s.mode === 'daily') return (s.status === 'playing' && s.dateKey === phys.todayKey()) ? s : null;
  if (s.mode === 'endless') return (this.progress.endlessRun && (s.status === 'playing' || s.status === 'win')) ? s : null;
  return null;
};

Scene.prototype.resumeSavedSession = function () {
  var s = this.hasResumableSession();
  if (!s) {
    if (this.progress.endlessRun) return this.resumeEndlessRun();
    this.startLevel(this.nextLevelIndex());
    return false;
  }
  if (s.mode === 'campaign') {
    this.endless.active = false;
    this.scene = 'game';
    this.loadLevelObj(LEVELS[s.levelIndex], 'campaign', s.levelIndex);
  } else if (s.mode === 'daily') {
    var dL = phys.getDailyLevel(s.dateKey, DAILY_POOL);
    if (!dL) { this.startLevel(this.nextLevelIndex()); return false; }
    this.endless.active = false;
    this.scene = 'game';
    this.loadLevelObj(dL, 'daily', -1);
  } else if (s.mode === 'endless') {
    var er = this.progress.endlessRun, e = this.endless;
    e.active = true; e.floor = er.floor; e.fuel = er.fuel; e.maxFuel = er.maxFuel;
    e.floorStartFuel = er.floorStartFuel; e.breakers = er.breakers; e.parBonusExtra = er.parBonusExtra;
    e.runSeed = er.runSeed; e.usedKeys = {};
    for (var uk in er.usedKeys) if (er.usedKeys.hasOwnProperty(uk)) e.usedKeys[uk] = true;
    e.pendingPerk = !!er.pendingPerk; e.lastGain = er.lastGain | 0; e.lastWasPar = !!er.lastWasPar; e.newBest = !!er.newBest;
    var eL = phys.buildEndlessFloor(e.floor, LEVELS, DAILY_POOL, e.runSeed, {});
    var dimBuilt = phys.levelDims(eL);
    if (dimBuilt.cols !== (s.cols || s.grid[0].length) || dimBuilt.rows !== (s.rows || s.grid.length)) {
      eL = phys.buildEndlessFloor(e.floor, LEVELS, DAILY_POOL, e.runSeed, e.usedKeys);
    }
    this.scene = 'game';
    this.loadLevelObj(eL, 'endless', -1);
  }
  var st = this.st;
  if (s.grid.length === st.rows && s.grid[0].length === st.cols) {
    st.grid = phys.cloneGrid(s.grid);
    if (Array.isArray(s.pads) && s.pads.length === st.rows) st.pads = phys.cloneGrid(s.pads);
    if (Array.isArray(s.frozen) && s.frozen.length === st.rows) st.frozen = phys.cloneGrid(s.frozen);
    st.moves = Math.max(0, s.moves | 0);
    st.hintUsed = !!s.hintUsed;
    st.status = s.status === 'win' ? 'win' : 'playing';
    st.stars = s.stars | 0;
    st.history = Array.isArray(s.history) ? s.history.map(function (h) {
      return {
        grid: phys.cloneGrid(h.grid), pads: phys.cloneGrid(h.pads), frozen: phys.cloneGrid(h.frozen),
        moves: h.moves | 0, fuel: h.fuel | 0, breakers: h.breakers | 0
      };
    }) : [];
    st.introT = 0;
    if (st.status === 'win') { st._winSound = true; this.overlayT = 1; }
  }
  return true;
};

Scene.prototype.resumeEndlessRun = function () {
  var er = this.progress.endlessRun;
  if (!er) { this.startEndless(); return false; }
  if (this.progress.session && this.progress.session.mode === 'endless') return this.resumeSavedSession();
  var e = this.endless;
  e.active = true; e.floor = er.floor; e.fuel = er.fuel; e.maxFuel = er.maxFuel;
  e.floorStartFuel = er.floorStartFuel; e.breakers = er.breakers; e.parBonusExtra = er.parBonusExtra;
  e.runSeed = er.runSeed; e.usedKeys = {};
  for (var uk in er.usedKeys) if (er.usedKeys.hasOwnProperty(uk)) e.usedKeys[uk] = true;
  e.pendingPerk = !!er.pendingPerk; e.lastGain = er.lastGain | 0; e.lastWasPar = !!er.lastWasPar; e.newBest = !!er.newBest;
  this.scene = 'game';
  this.loadEndlessFloor();
  return true;
};

Scene.prototype.continueOrStartEndless = function () {
  if (this.progress.endlessRun) return this.resumeEndlessRun();
  this.startEndless();
  return true;
};

Scene.prototype.continueOrStartDaily = function () {
  var s = this.hasResumableSession();
  if (s && s.mode === 'daily' && s.dateKey === phys.todayKey()) return this.resumeSavedSession();
  this.startDaily();
  return true;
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
  var li = typeof this.progress.lastLevelIndex === 'number' ? this.progress.lastLevelIndex : 0;
  if (li >= 0 && li < LEVELS.length && this.isLevelUnlocked(li) && !this.progress.stars[li]) return li;
  for (var i = li; i < LEVELS.length; i++) {
    if (this.isLevelUnlocked(i) && !this.progress.stars[i]) return i;
  }
  for (var j = 0; j < li; j++) {
    if (this.isLevelUnlocked(j) && !this.progress.stars[j]) return j;
  }
  return Math.max(0, Math.min(li, LEVELS.length - 1));
};

/* ============ 微信安全区与胶囊避让布局 ============ */

Scene.prototype._updateBoardMetrics = function () {
  var b = this.V.board;
  if (!b) return;
  var cols = this.st.cols || 4, rows = this.st.rows || 4;
  var maxDim = Math.max(cols, rows);
  var cell = b.size / maxDim;
  b.cols = cols; b.rows = rows; b.cell = cell;
  b.gap = Math.max(4, Math.min(8, cell * 0.095));
  b.offX = (b.size - cell * cols) / 2;
  b.offY = (b.size - cell * rows) / 2;
};

Scene.prototype._layout = function () {
  var W = this.screen.width;
  var H = this.screen.height;
  var safeTop = this.screen.top || 0;
  var safeBot = this.screen.bottom || 0;
  var cap = this.screen.capsule || { left: W - 96, right: W - 8, top: Math.max(safeTop + 4, 24), bottom: Math.max(safeTop + 36, 56), width: 87, height: 32 };

  var V = this.V;
  V.w = W; V.h = H; V.safeTop = safeTop; V.safeBot = safeBot; V.cap = cap;

  var navH = Math.max(32, Math.min(38, cap.height || 32));
  V.menuBack = { x: 14, y: cap.top, w: 36, h: navH };
  V.backBtn  = { x: 14, y: cap.top, w: 36, h: navH };
  V.profileBtn = { x: 14, y: cap.top, w: Math.max(140, Math.min(204, cap.left - 24)), h: navH };

  var headerTop = Math.max(safeTop + 10, cap.bottom + 8);
  V.headerTop = headerTop;
  var headerEnd = headerTop + 76;
  var footerBtnsY = H - safeBot - 72;
  var boardPadX = 16;
  var availH = Math.max(180, (footerBtnsY - 12) - (headerEnd + 8));
  var size = Math.floor(Math.min(W - boardPadX * 2, availH, 460));
  V.board = {
    x: Math.round((W - size) / 2),
    y: headerEnd + 8 + Math.round((availH - size) / 2),
    size: size, cols: this.st.cols || 4, rows: this.st.rows || 4,
    cell: size / 4, gap: 6, offX: 0, offY: 0
  };
  this._updateBoardMetrics();

  var bw = Math.floor((W - 36 - 24) / 4), bh = 46;
  V.undoBtn  = { x: 18, y: footerBtnsY, w: bw, h: bh };
  V.resetBtn = { x: 18 + bw + 8, y: footerBtnsY, w: bw, h: bh };
  V.hintBtn  = { x: 18 + (bw + 8) * 2, y: footerBtnsY, w: bw, h: bh };
  V.soundBtn = { x: 18 + (bw + 8) * 3, y: footerBtnsY, w: bw, h: bh };

  // 标题页按钮（避开底部 Home 条）
  var tw = Math.min(W * 0.78, 290);
  var tx = (W - tw) / 2;
  V.selectBtn  = { x: tx, y: H - safeBot - 68, w: tw, h: 42 };
  var halfW = Math.floor((tw - 10) / 2);
  V.dailyBtn   = { x: tx, y: V.selectBtn.y - 58, w: halfW, h: 48 };
  V.endlessBtn = { x: tx + halfW + 10, y: V.selectBtn.y - 58, w: tw - halfW - 10, h: 48 };
  V.startBtn   = { x: tx, y: V.dailyBtn.y - 62, w: tw, h: 52 };

  // 个人档案弹窗布局
  var mw = Math.min(W - 28, 324), mh = 340;
  var mx = Math.round((W - mw) / 2), my = Math.round((H - mh) / 2);
  V.profCard = { x: mx, y: my, w: mw, h: mh };
  V.profCloseBtn = { x: mx + 18, y: my + mh - 52, w: mw - 36, h: 38 };

  // 结算浮层按钮
  var ow = Math.min(W * 0.66, 240);
  V.overlayBtn      = { x: (W - ow) / 2, y: H / 2 + 40,  w: ow, h: 48 };
  V.overlayShareBtn = { x: (W - ow) / 2, y: H / 2 + 98,  w: ow, h: 40 };
  V.overlayBtn2     = { x: (W - ow) / 2, y: H / 2 + 148, w: ow, h: 38 };
  V.overlayFailBack = { x: (W - ow) / 2, y: H / 2 + 100, w: ow, h: 42 };

  var pw = Math.min(W - 36, 310), ph = 60, pGap = 10;
  var pStartY = Math.round(H / 2 - 66);
  V.perkRects = [
    { x: (W - pw) / 2, y: pStartY, w: pw, h: ph },
    { x: (W - pw) / 2, y: pStartY + ph + pGap, w: pw, h: ph },
    { x: (W - pw) / 2, y: pStartY + (ph + pGap) * 2, w: pw, h: ph }
  ];

  // 选关页：全部在微信胶囊下方
  var menuTop = Math.max(safeTop + 8, cap.bottom + 6);
  V.menuTitleY = menuTop + 16;
  var rowW = Math.min(W - 28, 348), rowX = (W - rowW) / 2;
  var qGap = 7, qSide = Math.floor(rowW * 0.23);
  var qMain = rowW - qSide * 2 - qGap * 2;
  V.continueBtn    = { x: rowX, y: menuTop + 34, w: qMain, h: 36 };
  V.menuDailyBtn   = { x: rowX + qMain + qGap, y: menuTop + 34, w: qSide, h: 36 };
  V.menuEndlessBtn = { x: rowX + qMain + qGap * 2 + qSide, y: menuTop + 34, w: qSide, h: 36 };

  var tabPad = 14, tabGap = 6, tabY = V.continueBtn.y + V.continueBtn.h + 10, tabH = 30;
  var tabCols = 4;
  var tabW = Math.floor((W - tabPad * 2 - tabGap * (tabCols - 1)) / tabCols);
  var chTabs = [];
  for (var ti = 0; ti < CHAPTERS.length; ti++) {
    var tc = ti % tabCols, tr = Math.floor(ti / tabCols);
    chTabs.push({ x: tabPad + tc * (tabW + tabGap), y: tabY + tr * (tabH + 6), w: tabW, h: tabH });
  }
  var tabRows = Math.ceil(Math.max(1, CHAPTERS.length) / tabCols);
  var tabsBottom = tabY + tabRows * (tabH + 6);

  var cols = 5, rows = 2, gap = 9;
  var cardW = Math.floor((W - 28 - gap * (cols - 1)) / cols);
  var card = Math.max(48, Math.min(68, cardW));
  var gridW = card * cols + gap * (cols - 1);
  var x0 = Math.round((W - gridW) / 2);
  var bannerY = tabsBottom + 10;
  var gridTop = bannerY + 36;

  var cardRects = [];
  for (var k = 0; k < 10; k++) {
    var col = k % cols, row = Math.floor(k / cols);
    cardRects.push({ x: x0 + col * (card + gap), y: gridTop + row * (card + gap + 3), w: card, h: card });
  }
  var bottomY = gridTop + rows * (card + gap + 3);
  V.sandboxBtn = { x: Math.round((W - 146) / 2), y: bottomY + 10, w: 146, h: 28 };

  V.menu = {
    cols: cols, rows: rows, gap: gap, card: card,
    x0: x0, gridW: gridW, bannerY: bannerY, gridTop: gridTop,
    bottomY: bottomY, chTabs: chTabs, cardRects: cardRects
  };

  V.stars = [];
  for (var i = 0; i < 42; i++) {
    V.stars.push({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.45 + Math.random() * 1.15,
      a: 0.08 + Math.random() * 0.40,
      ph: Math.random() * Math.PI * 2,
      sp: 0.4 + Math.random() * 1.5
    });
  }
  if (this.ctx && this.ctx.createLinearGradient) {
    var bgG = this.ctx.createLinearGradient(0, 0, 0, H);
    bgG.addColorStop(0, BG_TOP); bgG.addColorStop(1, BG_BOTTOM);
    V._bgGrad = bgG;
  } else {
    V._bgGrad = BG_TOP;
  }
};

Scene.prototype.cellRect = function (x, y) {
  var b = this.V.board, g = b.gap;
  return {
    x: b.x + (b.offX || 0) + x * b.cell + g / 2,
    y: b.y + (b.offY || 0) + y * b.cell + g / 2,
    w: b.cell - g, h: b.cell - g
  };
};

Scene.prototype.hitCell = function (px, py) {
  var b = this.V.board;
  if (!b) return null;
  var ox = b.x + (b.offX || 0), oy = b.y + (b.offY || 0);
  var bw = b.cell * (b.cols || 4), bh = b.cell * (b.rows || 4);
  if (px < ox || px > ox + bw || py < oy || py > oy + bh) return null;
  var x = Math.floor((px - ox) / b.cell), y = Math.floor((py - oy) / b.cell);
  if (x < 0 || x >= (b.cols || 4) || y < 0 || y >= (b.rows || 4)) return null;
  return { x: x, y: y };
};

Scene.prototype.hitChapterTab = function (px, py) {
  var m = this.V.menu;
  if (!m || !m.chTabs) return -1;
  for (var i = 0; i < m.chTabs.length; i++) if (inRect(px, py, m.chTabs[i])) return i;
  return -1;
};

Scene.prototype.hitCard = function (px, py) {
  var m = this.V.menu;
  if (!m || !m.cardRects || !CHAPTERS[this.menuChapter]) return -1;
  var ch = CHAPTERS[this.menuChapter];
  for (var k = 0; k < ch.count; k++) if (inRect(px, py, m.cardRects[k])) return ch.start + k;
  return -1;
};

/* ============ 关卡状态与三模式切换 ============ */

Scene.prototype.loadLevelObj = function (L, mode, index) {
  if (!L) return;
  var bd = phys.buildBoardFromLevel(L);
  var st = this.st;
  st.mode = mode || 'campaign';
  st.levelIndex = typeof index === 'number' ? index : st.levelIndex;
  st.level = L;
  st.cols = bd.cols;
  st.rows = bd.rows;
  st.grid = bd.grid;
  st.pads = bd.pads;
  st.frozen = bd.frozen;
  st.moves = 0; st.selected = null; st.preview = null;
  st.history = []; st.status = 'playing'; st.stars = 0;
  st.hintUsed = false; st.hint = null; st.toast = null; st.introT = 0.85;
  st.breakerMode = false;
  st._comboCounted = false; st._newRecord = false; st._unlockedNew = false; st._comboNow = 0;
  st._winSound = false; st._failSound = false; st._failReason = '';
  this.animQueue = []; this.anim = null;
  this.effects = []; this.parts = []; this.floats = [];
  this.shake = null; this.screenShake = 0; this.hitstop = 0;
  this.flash = 0; this.rewind = 0; this.overlayT = 0;
  this._updateBoardMetrics();
};

Scene.prototype.loadLevel = function (index) {
  if (!LEVELS[index]) return;
  this.loadLevelObj(LEVELS[index], 'campaign', index);
};

Scene.prototype.startLevel = function (index) {
  if (index < 0 || index >= LEVELS.length) return;
  if (!this.isLevelUnlocked(index)) return;
  this.endless.active = false;
  this.scene = 'game';
  this.loadLevel(index);
  this.progress.lastLevelIndex = index;
  this._syncSessionToProgress();
  this._saveProgress();
};

Scene.prototype.startDaily = function (dateKey) {
  var dk = dateKey || phys.todayKey();
  var L = phys.getDailyLevel(dk, DAILY_POOL);
  if (!L) return;
  this.endless.active = false;
  this.scene = 'game';
  this.loadLevelObj(L, 'daily', -1);
  this._syncSessionToProgress();
  this._saveProgress();
};

Scene.prototype.startEndless = function (customSeed) {
  var e = this.endless;
  e.active = true; e.floor = 1; e.fuel = 12; e.maxFuel = 18; e.floorStartFuel = 12;
  e.breakers = 1; e.parBonusExtra = 0;
  e.runSeed = customSeed || ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  e.usedKeys = {}; e.pendingPerk = false; e.lastGain = 0; e.lastWasPar = false; e.newBest = false;
  this.scene = 'game';
  this.loadEndlessFloor();
};

Scene.prototype.loadEndlessFloor = function () {
  var e = this.endless;
  var L = phys.buildEndlessFloor(e.floor, LEVELS, DAILY_POOL, e.runSeed, e.usedKeys);
  e.usedKeys[L.baseKey] = true;
  e.floorStartFuel = e.fuel;
  e.pendingPerk = false;
  this.loadLevelObj(L, 'endless', -1);
  this._syncSessionToProgress();
  this._saveProgress();
};

Scene.prototype.pickEndlessPerk = function (perkId) {
  var e = this.endless;
  if (this.st.mode !== 'endless' || !e.pendingPerk) return false;
  if (perkId === 'fuel') { e.maxFuel += 2; e.fuel = Math.min(e.maxFuel, e.fuel + 4); }
  else if (perkId === 'breaker') { e.breakers += 1; }
  else if (perkId === 'master') { e.parBonusExtra += 1; }
  else return false;
  e.pendingPerk = false;
  e.floor++;
  this.audio.play('boost');
  this.loadEndlessFloor();
  return true;
};

Scene.prototype.gotoMenu = function () {
  if (this.scene === 'game') { this._syncSessionToProgress(); this._saveProgress(); }
  if (this.st.mode === 'campaign' && LEVELS[this.st.levelIndex]) this.menuChapter = LEVELS[this.st.levelIndex].chapter || 0;
  this.endless.active = false;
  this.profileOpen = false;
  this.scene = 'menu';
  this.animQueue = []; this.anim = null; this.shake = null;
  this.effects = []; this.parts = []; this.floats = []; this.screenShake = 0; this.hitstop = 0;
};

Scene.prototype.gotoTitle = function () {
  if (this.scene === 'game') { this._syncSessionToProgress(); this._saveProgress(); }
  this.endless.active = false;
  this.profileOpen = false;
  this.scene = 'title';
  this.animQueue = []; this.anim = null; this.shake = null;
  this.effects = []; this.parts = []; this.floats = []; this.screenShake = 0; this.hitstop = 0;
};

Scene.prototype.computeMove = function (x, y, dir) {
  var L = this.currentLevel();
  return phys.computeMoveOnGrid(this.st.grid, this.st.pads, this.st.frozen, x, y, dir, phys.levelOpts(L));
};

Scene.prototype.reachable = function (x, y) {
  var out = [];
  for (var i = 0; i < phys.DIR_KEYS.length; i++) {
    var p = this.computeMove(x, y, phys.DIR_KEYS[i]);
    if (p) out.push(p);
  }
  return out;
};

Scene.prototype._snapshot = function () {
  this.st.history.push({
    grid: phys.cloneGrid(this.st.grid),
    pads: phys.cloneGrid(this.st.pads),
    frozen: phys.cloneGrid(this.st.frozen),
    moves: this.st.moves,
    fuel: this.endless.fuel,
    breakers: this.endless.breakers
  });
};

Scene.prototype.canUndo = function () {
  return this.st.status === 'playing' && this.st.history.length > 0;
};

Scene.prototype.undo = function () {
  if (!this.canUndo()) return false;
  var s = this.st.history.pop();
  this.st.grid = s.grid; this.st.pads = s.pads; this.st.frozen = s.frozen; this.st.moves = s.moves;
  if (this.st.mode === 'endless') { this.endless.fuel = s.fuel; this.endless.breakers = s.breakers; }
  this.st.selected = null; this.st.preview = null;
  this.st.hint = null; this.st.toast = null; this.st.breakerMode = false;
  this.st.status = 'playing'; this.st.stars = 0;
  this.animQueue = []; this.anim = null; this.shake = null; this.screenShake = 0; this.hitstop = 0;
  this.rewind = 0.3;
  this.audio.play('undo');
  this._syncSessionToProgress();
  this._saveProgress();
  return true;
};

Scene.prototype.restart = function () {
  if (this.st.mode === 'endless') {
    this.endless.fuel = this.endless.floorStartFuel;
    this.loadLevelObj(this.currentLevel(), 'endless', -1);
  } else if (this.st.mode === 'daily') {
    this.loadLevelObj(this.currentLevel(), 'daily', -1);
  } else {
    this.loadLevel(this.st.levelIndex);
  }
  this._syncSessionToProgress();
  this._saveProgress();
};

Scene.prototype.useBreakerAt = function (x, y) {
  var st = this.st, e = this.endless;
  if (st.mode !== 'endless' || e.breakers <= 0 || st.status !== 'playing') return false;
  var r = this.cellRect(x, y), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  if (st.frozen[y][x] === 1) {
    this._snapshot();
    st.frozen[y][x] = 0;
    e.breakers--;
    this.effects.push({ x: x, y: y, t: 0, max: 0.46, kind: 'thaw' });
    this._spawnBurst(cx, cy, ICE_COL, 16, 150);
    this._spawnFloat(cx, cy - 10, '指令破冰!', ICE_COL, 14);
    this.audio.play('thaw', { x: x });
    sdk.vibrate('light');
    st.breakerMode = false; st.selected = null; st.preview = null;
    this._checkStatus();
    this._syncSessionToProgress();
    this._saveProgress();
    return true;
  }
  if (st.pads[y][x] === PAD_DECAY || st.pads[y][x] === PAD_STICKY) {
    this._snapshot();
    var wasDecay = st.pads[y][x] === PAD_DECAY;
    st.pads[y][x] = 0;
    e.breakers--;
    this.effects.push({ x: x, y: y, t: 0, max: 0.46, kind: wasDecay ? 'decay' : 'sticky' });
    this._spawnBurst(cx, cy, wasDecay ? DECAY_COL : STICKY_COL, 14, 140);
    this._spawnFloat(cx, cy - 10, wasDecay ? '清除衰变!' : '清除泥沼!', STICKY_COL, 14);
    this.audio.play('shatter', { x: x });
    sdk.vibrate('light');
    st.breakerMode = false; st.selected = null; st.preview = null;
    this._checkStatus();
    this._syncSessionToProgress();
    this._saveProgress();
    return true;
  }
  st.toast = { msg: '请点击冰封星或 ÷2/泥沼格', t: 2.2 };
  this.audio.play('hit');
  return false;
};

Scene.prototype.solveCurrent = function (limit, cap, timeBudgetMs) {
  var L = this.currentLevel();
  var maxD = typeof limit === 'number' ? limit : Math.max(0, L.steps - this.st.moves);
  if (phys.isGoalMet(this.st.grid, L)) return [];
  if (maxD <= 0) return null;
  if (this.st.moves === 0 && L.sol && L.sol.length && L.sol.length <= maxD) {
    var initB = phys.buildBoardFromLevel(L);
    if (phys.stateKey2D(this.st.grid, this.st.pads, this.st.frozen) === phys.stateKey2D(initB.grid, initB.pads, initB.frozen)) {
      return L.sol.slice();
    }
  }
  return phys.solveState(this.st.grid, this.st.pads, this.st.frozen, L, maxD, cap || 26000, timeBudgetMs || 0);
};

Scene.prototype.findHintMove = function () {
  var seq = this.solveCurrent(undefined, 9000, 70);
  if (!seq || !seq.length) return null;
  return this.computeMove(seq[0][0], seq[0][1], seq[0][2]);
};

Scene.prototype.requestHint = function () {
  if (this.st.status !== 'playing') return false;
  var p = this.findHintMove();
  if (!p) {
    this.st.toast = { msg: '当前局面剩余步数无解，建议撤销或重开', t: 2.8 };
    return false;
  }
  this.st.hint = { from: p.from, to: p.landing, path: p.path, bounces: p.bounces, t: 3.8 };
  this.st.hintUsed = true;
  this.st.toast = null;
  this.audio.play('select');
  return true;
};

Scene.prototype.move = function (x, y, dir) {
  if (this.st.status !== 'playing') return false;
  this.animQueue = []; this.anim = null;
  var p = this.computeMove(x, y, dir);
  if (!p) return false;
  this.st.selected = { x: x, y: y };
  this.st.preview = p;
  return this.applyPreview();
};

Scene.prototype.applyPreview = function () {
  var st = this.st;
  if (!st.preview || !st.selected) return false;
  var p = st.preview;

  this._snapshot();
  st.grid = p.nextGrid;
  st.pads = p.nextPads;
  st.frozen = p.nextFrozen;
  st.moves++;
  if (st.mode === 'endless') this.endless.fuel = Math.max(0, this.endless.fuel - 1);

  this.animQueue = [];
  var comboRunning = 0;
  for (var si = 0; si < p.slides.length; si++) {
    var sl = p.slides[si];
    var segs = Math.max(1, sl.path.length - 1);
    var item = {
      phase: 'slide', t: 0, dur: Math.min(0.46, 0.10 + 0.036 * segs),
      slide: sl, comboOffset: comboRunning,
      fired: { bounces: {}, boosts: {}, decays: {}, thaws: {}, stickies: {}, portals: {}, merges: {} },
      shocksAfter: [], isLastSlide: (si === p.slides.length - 1),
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
  st.selected = lastSlide.evaporated ? null : { x: lastSlide.landing.x, y: lastSlide.landing.y };
  st.preview = null; st.introT = 0; st.hint = null; st.toast = null;

  if (st.mode === 'campaign' && st.levelIndex === 0 && this.progress.tutorial < 1 && p.totalMerges > 0) {
    this.progress.tutorial = 1;
  }
  if (this.progress.profile) {
    this.progress.profile.totalMoves = (this.progress.profile.totalMoves || 0) + 1;
    this.progress.profile.totalMerges = (this.progress.profile.totalMerges || 0) + (p.totalMerges || 0);
  }

  this._checkStatus();
  this._syncSessionToProgress();
  this._saveProgress();
  return true;
};

Scene.prototype._checkStatus = function () {
  var st = this.st, L = this.currentLevel(), opts = phys.levelOpts(L);

  if (phys.isGoalMet(st.grid, L)) {
    st.status = 'win';
    var remain = L.steps - st.moves;
    var s = st.moves <= L.par ? 3 : (remain >= 1 ? 2 : 1);
    if (st.hintUsed && s > 2) s = 2;
    st.stars = s;
    if (this.progress.profile) this.progress.profile.totalWins = (this.progress.profile.totalWins || 0) + 1;

    if (st.mode === 'campaign') {
      var i = st.levelIndex;
      st._newRecord = false;
      var oldBest = this.progress.best[i];
      if (!oldBest || st.moves < oldBest) { this.progress.best[i] = st.moves; st._newRecord = true; }
      var oldUnlocked = this.progress.unlocked;
      if (st.stars > (this.progress.stars[i] || 0)) this.progress.stars[i] = st.stars;
      if (i + 2 > this.progress.unlocked) this.progress.unlocked = Math.min(LEVELS.length, i + 2);
      this.progress.lastLevelIndex = Math.min(LEVELS.length - 1, i + 1);
      st._unlockedNew = !this.progress.sandbox && this.progress.unlocked > oldUnlocked;
      if (!st._comboCounted) {
        st._comboCounted = true;
        if (st.stars === 3) {
          this.progress.combo.cur = (this.progress.combo.cur || 0) + 1;
          if (this.progress.combo.cur > (this.progress.combo.best || 0)) this.progress.combo.best = this.progress.combo.cur;
          st._comboNow = this.progress.combo.cur;
        } else { this.progress.combo.cur = 0; st._comboNow = 0; }
      }
      this.progress.session = null;
      this._saveProgress();
    } else if (st.mode === 'daily') {
      var dk = L.dateKey || phys.todayKey();
      var prevRec = this.progress.dailyHistory[dk];
      st._newRecord = !prevRec || st.moves < prevRec.moves || st.stars > prevRec.stars;
      if (!prevRec || st.stars > prevRec.stars || (st.stars === prevRec.stars && st.moves < prevRec.moves)) {
        this.progress.dailyHistory[dk] = { stars: st.stars, moves: st.moves, par: L.par };
      }
      this.progress.session = null;
      this._saveProgress();
    } else if (st.mode === 'endless') {
      var e = this.endless;
      var wasPar = st.moves <= L.par;
      var gain = L.par + 1 + (wasPar ? (2 + e.parBonusExtra) : 0) + (L.extraFuelBonus || 0);
      e.fuel = Math.min(e.maxFuel, e.fuel + gain);
      e.lastGain = gain; e.lastWasPar = wasPar;
      e.newBest = e.floor > (this.progress.bestEndless || 0);
      if (e.floor > (this.progress.bestEndless || 0)) {
        this.progress.bestEndless = e.floor;
      }
      e.pendingPerk = (e.floor % 3 === 0);
      this.progress.endlessRun = this._captureEndlessRun();
      this._saveProgress();
    }
    return;
  }

  var outOfSteps = st.moves >= L.steps;
  var outOfFuel = (st.mode === 'endless' && this.endless.fuel <= 0);
  var noMoves = !phys.hasAnyLegalMove(st.grid, st.pads, st.frozen, opts);

  if (outOfFuel || outOfSteps || noMoves) {
    st.status = 'fail';
    st._failReason = outOfFuel ? '共享燃料耗尽' : (noMoves && !outOfSteps ? '已无合法移动' : '本关步数耗尽');
    if (st.mode === 'endless') {
      this.progress.endlessRun = null;
      this.progress.session = null;
      this._saveProgress();
    } else if (st.mode === 'campaign' && !st._comboCounted) {
      st._comboCounted = true;
      this.progress.combo.cur = 0;
      this.progress.session = null;
      this._saveProgress();
    } else {
      this.progress.session = null;
      this._saveProgress();
    }
  }
};

Scene.prototype.buildShareTitle = function () {
  var L = this.currentLevel();
  if (this.st.mode === 'daily') {
    var streak = phys.calcDailyStreak(this.progress.dailyHistory);
    return '今日每日星图我 ' + this.st.moves + ' 步通关（连胜' + streak + '天），来同盘试试？';
  }
  if (this.st.mode === 'endless') {
    return '我在《星球碰撞》无尽星渊闯到第 ' + this.endless.floor + ' 层，你能破纪录吗？';
  }
  return '我用 ' + this.st.moves + ' 步打通《星球碰撞》' + L.name + '，你来试试？';
};

/* ============ 前后台生命周期 ============ */

Scene.prototype.onHide = function () {
  if (this.scene === 'game') this._syncSessionToProgress();
  this._saveProgress();
  this.audio.onHide();
};
Scene.prototype.onShow = function () { this.audio.onShow(); };

/* ============ 粒子 / 飘字 / 动画更新 ============ */

Scene.prototype._spawnFloat = function (x, y, txt, col, size) {
  this.floats.push({ x: x, y: y, txt: txt, col: col || FUEL, size: size || 14, t: 0, max: 0.85 });
};

Scene.prototype._spawnBurst = function (cx, cy, color, count, speed) {
  for (var i = 0; i < count; i++) {
    var a = Math.random() * Math.PI * 2;
    var sp = speed * (0.45 + Math.random() * 0.85);
    this.parts.push({
      x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: 1.8 + Math.random() * 2.6, color: color, t: 0, max: 0.32 + Math.random() * 0.26
    });
  }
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
      this._spawnBurst(br.x + br.w / 2, br.y + br.h / 2, bn.flipped ? FLIP_COL : ACCENT, 10, 125);
      this.audio.play('bounce', { idx: bi, x: bn.x });
      if (bn.flipped) {
        this.audio.play('flip', { x: bn.x });
        sl.beforeGrid[bn.y][bn.x] = phys.flipCellVal(sl.beforeGrid[bn.y][bn.x]);
      }
    }
  }
  for (var pi = 0; pi < sl.portals.length; pi++) {
    if (a.fired.portals[pi]) continue;
    var po = sl.portals[pi];
    if (curIdx >= po.pathIdx - 0.08) {
      a.fired.portals[pi] = true;
      var isB = po.code === PORTAL_B, col = isB ? PORTAL_B_COL : PORTAL_A_COL;
      var r1 = this.cellRect(po.fromX, po.fromY), r2 = this.cellRect(po.toX, po.toY);
      this.effects.push({ x: po.fromX, y: po.fromY, t: 0, max: 0.42, kind: 'portal', isB: isB });
      this.effects.push({ x: po.toX, y: po.toY, t: 0, max: 0.42, kind: 'portal', isB: isB });
      this._spawnBurst(r1.x + r1.w / 2, r1.y + r1.h / 2, col, 10, 110);
      this._spawnBurst(r2.x + r2.w / 2, r2.y + r2.h / 2, col, 12, 140);
      this.audio.play('portal', { x: po.fromX, toX: po.toX });
    }
  }
  for (var bsi = 0; bsi < sl.boosts.length; bsi++) {
    if (a.fired.boosts[bsi]) continue;
    var bs = sl.boosts[bsi];
    if (curIdx >= bs.pathIdx - 0.08) {
      a.fired.boosts[bsi] = true;
      sl.beforePads[bs.y][bs.x] = 0;
      var rbs = this.cellRect(bs.x, bs.y);
      this.effects.push({ x: bs.x, y: bs.y, t: 0, max: 0.45, kind: 'boost' });
      this._spawnBurst(rbs.x + rbs.w / 2, rbs.y + rbs.h / 2, PAD_COL, 14, 145);
      this._spawnFloat(rbs.x + rbs.w / 2, rbs.y + rbs.h * 0.3, '×2 跃迁!', PAD_COL, 13.5);
      this.audio.play('boost', { x: bs.x });
    }
  }
  for (var dci = 0; dci < sl.decays.length; dci++) {
    if (a.fired.decays[dci]) continue;
    var dc = sl.decays[dci];
    if (curIdx >= dc.pathIdx - 0.08) {
      a.fired.decays[dci] = true;
      sl.beforePads[dc.y][dc.x] = 0;
      var rdc = this.cellRect(dc.x, dc.y);
      this.effects.push({ x: dc.x, y: dc.y, t: 0, max: 0.45, kind: 'decay' });
      this._spawnBurst(rdc.x + rdc.w / 2, rdc.y + rdc.h / 2, DECAY_COL, 14, 130);
      this._spawnFloat(rdc.x + rdc.w / 2, rdc.y + rdc.h * 0.3, dc.evaporated ? '衰变湮灭!' : '÷2 降阶', DECAY_COL, 13);
      this.audio.play('decay', { x: dc.x });
    }
  }
  for (var thi = 0; thi < sl.thaws.length; thi++) {
    if (a.fired.thaws[thi]) continue;
    var th = sl.thaws[thi];
    if (curIdx >= th.pathIdx - 0.08) {
      a.fired.thaws[thi] = true;
      if (sl.beforeFrozen && sl.beforeFrozen[th.y]) sl.beforeFrozen[th.y][th.x] = 0;
      var rth = this.cellRect(th.x, th.y);
      this.effects.push({ x: th.x, y: th.y, t: 0, max: 0.45, kind: 'thaw' });
      this._spawnBurst(rth.x + rth.w / 2, rth.y + rth.h / 2, ICE_COL, 16, 150);
      this._spawnFloat(rth.x + rth.w / 2, rth.y + rth.h * 0.28, '破冰连合!', ICE_COL, 13);
      this.audio.play('thaw', { x: th.x });
      sdk.vibrate('light');
    }
  }
  for (var sti = 0; sti < sl.stickies.length; sti++) {
    if (a.fired.stickies[sti]) continue;
    var sk = sl.stickies[sti];
    if (curIdx >= sk.pathIdx - 0.08) {
      a.fired.stickies[sti] = true;
      var rsk = this.cellRect(sk.x, sk.y);
      this.effects.push({ x: sk.x, y: sk.y, t: 0, max: 0.42, kind: 'sticky' });
      this._spawnBurst(rsk.x + rsk.w / 2, rsk.y + rsk.h / 2, STICKY_COL, 10, 95);
      this._spawnFloat(rsk.x + rsk.w / 2, rsk.y + rsk.h * 0.3, '泥沼急停', STICKY_COL, 12.5);
      this.audio.play('sticky', { x: sk.x });
    }
  }
  for (var mi = 0; mi < sl.merges.length; mi++) {
    if (a.fired.merges[mi]) continue;
    var mg = sl.merges[mi];
    if (curIdx >= mg.pathIdx - 0.08) {
      a.fired.merges[mi] = true;
      var rmg = this.cellRect(mg.x, mg.y);
      var mx = rmg.x + rmg.w / 2, my = rmg.y + rmg.h / 2;
      this.effects.push({ x: mg.x, y: mg.y, t: 0, max: 0.48, value: mg.value, kind: 'merge' });
      this._spawnBurst(mx, my, tileStyle(mg.value).s, 8 + Math.min(12, Math.round(Math.log2(mg.value)) * 2), 105 + Math.log2(mg.value) * 26);
      var cIdx = a.comboOffset + mi;
      this.audio.play('merge', { comboIdx: cIdx, level: mg.value, x: mg.x });
      if (cIdx === 0 || cIdx >= 2) sdk.vibrate('light');
      if (cIdx >= 2) this._spawnFloat(mx, my - 12, (cIdx + 1) + ' 连合!', cIdx >= 3 ? ACCENT : FUEL, 15 + Math.min(5, cIdx));
    }
  }
};

Scene.prototype._triggerShocksForAnim = function (a) {
  if (!a.shocksAfter || !a.shocksAfter.length) return;
  for (var i = 0; i < a.shocksAfter.length; i++) {
    var sw = a.shocksAfter[i];
    var sr = this.cellRect(sw.x, sw.y), cx = sr.x + sr.w / 2, cy = sr.y + sr.h / 2;
    this.effects.push({ x: sw.x, y: sw.y, t: 0, max: 0.55, kind: 'shock' });
    this._spawnBurst(cx, cy, SHOCK_COL, 18, 175);
    this._spawnFloat(cx, cy - 16, '冲击波!', SHOCK_COL, 15.5);
    this.audio.play('shockwave', { x: sw.x });
    sdk.vibrate('medium');
    this.hitstop = 0.048;
    this.screenShake = Math.max(this.screenShake, 7.5);
    this.flash = 0.9; this.flashCol = '251,146,60';

    for (var j = 0; j < sw.shatters.length; j++) {
      var sh = sw.shatters[j], shr = this.cellRect(sh.x, sh.y);
      this._spawnBurst(shr.x + shr.w / 2, shr.y + shr.h / 2, '#FDBA74', 16, 165);
      this._spawnBurst(shr.x + shr.w / 2, shr.y + shr.h / 2, '#FFFFFF', 6, 120);
      this.audio.play('shatter', { delay: 0.02 * j, x: sh.x });
    }
    if (sw.thaws) {
      for (var k = 0; k < sw.thaws.length; k++) {
        var th = sw.thaws[k], thr = this.cellRect(th.x, th.y);
        this._spawnBurst(thr.x + thr.w / 2, thr.y + thr.h / 2, ICE_COL, 16, 155);
        this._spawnFloat(thr.x + thr.w / 2, thr.y + thr.h * 0.25, '震碎冰壳!', ICE_COL, 13);
        this.audio.play('thaw', { delay: 0.02 * k, x: th.x });
      }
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
        if (!sl.evaporated && (sl.merges.length > 0 || sl.boosts.length > 0 || sl.decays.length > 0)) {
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
  for (var j = this.parts.length - 1; j >= 0; j--) {
    var pt = this.parts[j];
    pt.t += dt;
    if (pt.t >= pt.max) { this.parts.splice(j, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.92; pt.vy *= 0.92;
  }
  for (var k = this.floats.length - 1; k >= 0; k--) {
    this.floats[k].t += dt;
    if (this.floats[k].t >= this.floats[k].max) this.floats.splice(k, 1);
  }

  if (this.st.introT > 0) this.st.introT = Math.max(0, this.st.introT - dt);
  if (this.st.hint)  { this.st.hint.t  -= dt; if (this.st.hint.t  <= 0) this.st.hint  = null; }
  if (this.st.toast) { this.st.toast.t -= dt; if (this.st.toast.t <= 0) this.st.toast = null; }

  if (this.st.status === 'win'  && !this.anim && !this.st._winSound)  { this.st._winSound  = true; this.audio.play('win'); }
  if (this.st.status === 'fail' && !this.anim && !this.st._failSound) { this.st._failSound = true; this.audio.play('fail'); }
  if (this.st.status !== 'playing' && !this.anim) this.overlayT += dt;
};

/* ============ 触摸输入 ============ */

Scene.prototype._onDown = function (px, py) {
  this.audio.unlock();
  var V = this.V, st = this.st;

  if (this.profileOpen) {
    if (inRect(px, py, V.profCloseBtn) || !inRect(px, py, V.profCard)) {
      this.audio.play('tap');
      this.profileOpen = false;
    }
    return;
  }

  if (this.scene === 'title') {
    if (inRect(px, py, V.profileBtn)) { this.audio.play('tap'); this.profileOpen = true; return; }
    if (inRect(px, py, V.startBtn))   {
      this.audio.play('tap');
      if (this.hasResumableSession()) this.resumeSavedSession();
      else this.startLevel(this.nextLevelIndex());
      return;
    }
    if (inRect(px, py, V.dailyBtn))   { this.audio.play('tap'); this.continueOrStartDaily(); return; }
    if (inRect(px, py, V.endlessBtn)) { this.audio.play('tap'); this.continueOrStartEndless(); return; }
    if (inRect(px, py, V.selectBtn))  { this.audio.play('tap'); this.gotoMenu(); return; }
    return;
  }

  if (this.scene === 'menu') {
    if (inRect(px, py, V.menuBack))       { this.audio.play('tap'); this.gotoTitle(); return; }
    if (inRect(px, py, V.sandboxBtn))     { this.progress.sandbox = !this.progress.sandbox; this._saveProgress(); this.audio.play('tap'); return; }
    if (inRect(px, py, V.continueBtn))    {
      this.audio.play('tap');
      var ms = this.hasResumableSession();
      if (ms && ms.mode === 'campaign') this.resumeSavedSession();
      else this.startLevel(this.nextLevelIndex());
      return;
    }
    if (inRect(px, py, V.menuDailyBtn))   { this.audio.play('tap'); this.continueOrStartDaily(); return; }
    if (inRect(px, py, V.menuEndlessBtn)) { this.audio.play('tap'); this.continueOrStartEndless(); return; }
    var tabIdx = this.hitChapterTab(px, py);
    if (tabIdx >= 0) { if (tabIdx !== this.menuChapter) { this.menuChapter = tabIdx; this.audio.play('tab'); } return; }
    var idx = this.hitCard(px, py);
    if (idx >= 0) {
      if (this.isLevelUnlocked(idx)) { this.audio.play('tap'); this.startLevel(idx); }
      else this.audio.play('hit');
    }
    return;
  }

  if (st.status !== 'playing') {
    if (!this.anim) {
      if (st.mode === 'endless' && st.status === 'win' && this.endless.pendingPerk) {
        for (var pi = 0; pi < ENDLESS_PERKS.length; pi++) {
          if (inRect(px, py, V.perkRects[pi])) { this.pickEndlessPerk(ENDLESS_PERKS[pi].id); return; }
        }
        return;
      }
      if (st.mode === 'endless') {
        if (st.status === 'win') {
          if (inRect(px, py, V.overlayBtn))      { this.audio.play('tap'); this.endless.floor++; this.loadEndlessFloor(); return; }
          if (inRect(px, py, V.overlayShareBtn)) { this.audio.play('tap'); this.gotoTitle(); return; }
        } else {
          if (inRect(px, py, V.overlayBtn))      { this.audio.play('tap'); this.startEndless(); return; }
          if (inRect(px, py, V.overlayShareBtn)) { this.audio.play('tap'); sdk.share(this.buildShareTitle()); return; }
          if (inRect(px, py, V.overlayBtn2))     { this.audio.play('tap'); this.gotoTitle(); return; }
        }
        return;
      }
      if (st.mode === 'daily') {
        if (st.status === 'win') {
          if (inRect(px, py, V.overlayBtn))      { this.audio.play('tap'); sdk.share(this.buildShareTitle()); return; }
          if (inRect(px, py, V.overlayShareBtn)) { this.audio.play('tap'); this.startEndless(); return; }
          if (inRect(px, py, V.overlayBtn2))     { this.audio.play('tap'); this.gotoTitle(); return; }
        } else {
          if (inRect(px, py, V.overlayBtn))      { this.audio.play('tap'); this.restart(); return; }
          if (inRect(px, py, V.overlayFailBack)) { this.audio.play('tap'); this.gotoTitle(); return; }
        }
        return;
      }
      if (inRect(px, py, V.overlayBtn)) {
        this.audio.play('tap');
        if (st.status === 'win') {
          if (st.levelIndex >= LEVELS.length - 1) this.startEndless();
          else this.startLevel(st.levelIndex + 1);
        } else this.restart();
        return;
      }
      if (st.status === 'win' && inRect(px, py, V.overlayShareBtn)) {
        this.audio.play('tap');
        sdk.share(this.buildShareTitle());
        return;
      }
      if (st.status === 'win' && inRect(px, py, V.overlayBtn2)) { this.audio.play('tap'); this.gotoMenu(); return; }
      if (st.status !== 'win' && inRect(px, py, V.overlayFailBack)) { this.audio.play('tap'); this.gotoMenu(); return; }
    }
    return;
  }

  if (this.anim) return;

  if (inCircle(px, py, V.backBtn.x + V.backBtn.w / 2, V.backBtn.y + V.backBtn.h / 2, V.backBtn.w / 2 + 10)) {
    this.audio.play('tap');
    if (st.mode === 'campaign') this.gotoMenu(); else this.gotoTitle();
    return;
  }
  if (inRect(px, py, V.undoBtn))  { this.undo(); return; }
  if (inRect(px, py, V.resetBtn)) { this.restart(); return; }
  if (inRect(px, py, V.hintBtn))  {
    if (st.mode === 'endless') {
      if (this.endless.breakers > 0) {
        st.breakerMode = !st.breakerMode; st.selected = null; st.preview = null;
        this.audio.play('tap');
      } else {
        st.toast = { msg: '破障已用完（每 3 层强化可补给）', t: 2.2 };
        this.audio.play('hit');
      }
    } else {
      if (!this.requestHint()) this.audio.play('hit');
    }
    return;
  }
  if (inRect(px, py, V.soundBtn)) {
    this.progress.soundMode = this.audio.cycleMode();
    this._saveProgress();
    if (this.progress.soundMode !== 'mute') this.audio.play('tap');
    return;
  }

  var c = this.hitCell(px, py);
  if (st.breakerMode && c) { this.useBreakerAt(c.x, c.y); return; }

  if (c && st.grid[c.y][c.x] > 0) {
    if (st.frozen[c.y][c.x] === 1) {
      this.shake = { x: c.x, y: c.y, t: T_SHAKE };
      var frR = this.cellRect(c.x, c.y);
      this._spawnFloat(frR.x + frR.w / 2, frR.y + frR.h * 0.25, '冰封·需撞合/震碎', ICE_COL, 11.5);
      this.audio.play('hit', { x: c.x });
      return;
    }
    st.selected = c;
    st.preview = null;
    this.drag = { ox: px, oy: py, moved: false };
    this.audio.play('select', { x: c.x });
  } else {
    st.selected = null; st.preview = null; this.drag = null;
  }
};

Scene.prototype._onMove = function (px, py) {
  if (this.scene !== 'game' || !this.drag || !this.st.selected || this.anim || this.st.breakerMode) return;
  var dx = px - this.drag.ox, dy = py - this.drag.oy;
  if (Math.abs(dx) < 14 && Math.abs(dy) < 14) { this.st.preview = null; return; }
  this.drag.moved = true;
  var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  this.st.preview = this.computeMove(this.st.selected.x, this.st.selected.y, dir);
};

Scene.prototype._onUp = function () {
  if (this.scene === 'game' && this.drag && !this.anim) {
    if (this.st.preview) {
      this.applyPreview();
    } else if (this.drag.moved && this.st.selected) {
      this.shake = { x: this.st.selected.x, y: this.st.selected.y, t: T_SHAKE };
      this.audio.play('hit');
    }
  }
  this.drag = null;
};

/* ============ 绘图原语与机关绘制 ============ */

Scene.prototype._roundRect = function (x, y, w, h, r) {
  var ctx = this.ctx;
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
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
  ctx.fillStyle = V._bgGrad || BG_TOP;
  ctx.fillRect(0, 0, V.w, V.h);
  for (var i = 0; i < V.stars.length; i++) {
    var s = V.stars[i];
    var a = s.a * (0.55 + 0.45 * Math.sin(this.time * s.sp + s.ph));
    ctx.fillStyle = 'rgba(150,190,255,' + a.toFixed(2) + ')';
    ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
  }
};

Scene.prototype._drawButton = function (r, label, primary, enabled, customCol) {
  var ctx = this.ctx, col = customCol || ACCENT;
  this._roundRect(r.x, r.y, r.w, r.h, r.h / 2);
  if (primary) {
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 0;
    var g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
    g.addColorStop(0, customCol ? col : '#7CF7FF');
    g.addColorStop(1, customCol ? col : '#2FD3E8');
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
  } else {
    ctx.fillStyle = enabled ? 'rgba(94,242,255,0.07)' : 'rgba(255,255,255,0.025)';
    ctx.fill();
    ctx.strokeStyle = enabled ? (customCol || 'rgba(94,242,255,0.45)') : 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1.4; ctx.stroke();
  }
  var fs = Math.min(r.h * 0.36, 14.5);
  this._text(label, r.x + r.w / 2, r.y + r.h / 2 + fs * 0.36, fs,
             primary ? '#04161C' : (enabled ? col : 'rgba(255,255,255,0.18)'), 'center', 'bold');
};

Scene.prototype._drawModeCard = function (r, title, sub, col) {
  var ctx = this.ctx;
  this._roundRect(r.x, r.y, r.w, r.h, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill();
  ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 0;
  ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
  this._text(title, r.x + r.w / 2, r.y + 21, 13, TEXT, 'center', 'bold');
  this._text(sub, r.x + r.w / 2, r.y + 38, 10, col, 'center', 'normal');
};

Scene.prototype._drawBoostPad = function (r) {
  var ctx = this.ctx, pulse = 0.5 + 0.5 * Math.sin(this.time * 4.5);
  ctx.save();
  this._roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.w * 0.16);
  ctx.fillStyle = 'rgba(253,224,71,' + (0.09 + pulse * 0.08).toFixed(3) + ')'; ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,' + (0.52 + pulse * 0.35).toFixed(3) + ')';
  ctx.lineWidth = 1.8; ctx.shadowColor = PAD_COL; ctx.shadowBlur = 0; ctx.stroke();
  var fs = r.w * 0.35;
  this._text('×2', r.x + r.w / 2, r.y + r.h / 2 + fs * 0.36, fs, '#FEF08A', 'center', 'bold');
  ctx.restore();
};

Scene.prototype._drawDecayPad = function (r) {
  var ctx = this.ctx, pulse = 0.5 + 0.5 * Math.sin(this.time * 5.0 + 1.0);
  ctx.save();
  this._roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.w * 0.16);
  ctx.fillStyle = 'rgba(244,63,94,' + (0.11 + pulse * 0.09).toFixed(3) + ')'; ctx.fill();
  if (ctx.setLineDash) ctx.setLineDash([5, 3]);
  ctx.strokeStyle = 'rgba(251,113,133,' + (0.60 + pulse * 0.32).toFixed(3) + ')';
  ctx.lineWidth = 1.8; ctx.shadowColor = DECAY_COL; ctx.shadowBlur = 0; ctx.stroke();
  if (ctx.setLineDash) ctx.setLineDash([]);
  var fs = r.w * 0.34;
  this._text('÷2', r.x + r.w / 2, r.y + r.h / 2 + fs * 0.36, fs, '#FDA4AF', 'center', 'bold');
  ctx.restore();
};

Scene.prototype._drawStickyPad = function (r) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var pulse = 0.5 + 0.5 * Math.sin(this.time * 3.0);
  ctx.save();
  this._roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.w * 0.16);
  ctx.fillStyle = 'rgba(16,185,129,' + (0.10 + pulse * 0.06).toFixed(3) + ')'; ctx.fill();
  ctx.strokeStyle = 'rgba(52,211,153,0.48)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(110,231,183,0.42)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, r.w * 0.31, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r.w * 0.19, 0, Math.PI * 2); ctx.stroke();
  var fs = Math.max(9, r.w * 0.25);
  this._text('停', cx, cy + fs * 0.36, fs, '#A7F3D0', 'center', 'bold');
  ctx.restore();
};

Scene.prototype._drawDockReticle = function (r, val, met) {
  var ctx = this.ctx, pulse = 0.5 + 0.5 * Math.sin(this.time * 4.5);
  var col = met ? FUEL : ACCENT, len = r.w * 0.22, m = 2;
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.shadowColor = col; ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(r.x + m, r.y + m + len); ctx.lineTo(r.x + m, r.y + m); ctx.lineTo(r.x + m + len, r.y + m);
  ctx.moveTo(r.x + r.w - m - len, r.y + m); ctx.lineTo(r.x + r.w - m, r.y + m); ctx.lineTo(r.x + r.w - m, r.y + m + len);
  ctx.moveTo(r.x + m, r.y + r.h - m - len); ctx.lineTo(r.x + m, r.y + r.h - m); ctx.lineTo(r.x + m + len, r.y + r.h - m);
  ctx.moveTo(r.x + r.w - m - len, r.y + r.h - m); ctx.lineTo(r.x + r.w - m, r.y + r.h - m); ctx.lineTo(r.x + r.w - m, r.y + r.h - m - len);
  ctx.stroke();
  var badgeW = Math.max(24, r.w * 0.44), badgeH = Math.max(13, r.h * 0.23);
  this._roundRect(r.x + r.w / 2 - badgeW / 2, r.y - badgeH * 0.36, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = met ? 'rgba(255,215,110,0.95)' : 'rgba(10,20,38,0.92)'; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
  this._text('◎' + val, r.x + r.w / 2, r.y + badgeH * 0.44, Math.max(8.5, badgeH * 0.68), met ? '#04161C' : col, 'center', 'bold');
  ctx.restore();
};

Scene.prototype._drawFrozenOverlay = function (r) {
  var ctx = this.ctx, pulse = 0.5 + 0.5 * Math.sin(this.time * 3.2);
  ctx.save();
  this._roundRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, r.w * 0.24);
  var ig = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
  ig.addColorStop(0, 'rgba(186,230,253,0.34)');
  ig.addColorStop(0.5, 'rgba(56,189,248,0.12)');
  ig.addColorStop(1, 'rgba(224,242,254,0.32)');
  ctx.fillStyle = ig; ctx.fill();
  ctx.shadowColor = ICE_COL; ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(186,230,253,' + (0.72 + pulse * 0.22).toFixed(2) + ')';
  ctx.lineWidth = 2.4; ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(r.x + r.w * 0.16, r.y + r.h * 0.30); ctx.lineTo(r.x + r.w * 0.34, r.y + r.h * 0.14);
  ctx.moveTo(r.x + r.w * 0.68, r.y + r.h * 0.86); ctx.lineTo(r.x + r.w * 0.86, r.y + r.h * 0.68);
  ctx.stroke();
  this._text('❄', r.x + r.w - Math.max(8, r.w * 0.16), r.y + Math.max(11, r.h * 0.22), Math.max(9, r.w * 0.20), '#E0F2FE', 'center', 'bold');
  ctx.restore();
};

Scene.prototype._drawRock = function (r) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var pts = [[-0.34,-0.18],[-0.12,-0.37],[0.20,-0.31],[0.36,0.00],[0.20,0.33],[-0.10,0.38],[-0.35,0.15]];
  ctx.save(); ctx.beginPath();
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
  ctx.save(); ctx.beginPath();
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
  ctx.shadowColor = SHOCK_COL; ctx.shadowBlur = 0;
  ctx.strokeStyle = '#FDBA74'; ctx.lineWidth = 2.0; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r.w * 0.22, cy - r.h * 0.18);
  ctx.lineTo(cx - r.w * 0.02, cy + r.h * 0.02);
  ctx.lineTo(cx + r.w * 0.22, cy - r.h * 0.12);
  ctx.moveTo(cx - r.w * 0.02, cy + r.h * 0.02); ctx.lineTo(cx + r.w * 0.12, cy + r.h * 0.24);
  ctx.moveTo(cx - r.w * 0.02, cy + r.h * 0.02); ctx.lineTo(cx - r.w * 0.20, cy + r.h * 0.16);
  ctx.stroke(); ctx.restore();
};

Scene.prototype._drawPrism = function (r, kind) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var slash = (kind === PRISM_SLASH || kind === FLIP_SLASH);
  var isFlip = phys.isFlipPrism(kind);
  var pad = r.w * 0.22;
  var x1 = r.x + pad, y1 = slash ? (r.y + r.h - pad) : (r.y + pad);
  var x2 = r.x + r.w - pad, y2 = slash ? (r.y + pad) : (r.y + r.h - pad);
  var pulse = 0.5 + 0.5 * Math.sin(this.time * 3.5 + (slash ? 0 : 1.5));
  var colMain = isFlip ? FLIP_COL : ACCENT;
  var colCore = isFlip ? '#FEF08A' : '#CFFBFF';

  ctx.save();
  this._roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, r.w * 0.16);
  ctx.fillStyle = isFlip ? 'rgba(232,121,249,0.09)' : 'rgba(94,242,255,0.065)'; ctx.fill();
  ctx.strokeStyle = isFlip ? 'rgba(240,171,252,0.45)' : 'rgba(94,242,255,0.28)';
  ctx.lineWidth = isFlip ? 1.5 : 1.2; ctx.stroke();

  if (isFlip) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(this.time * 0.8);
    ctx.strokeStyle = 'rgba(253,224,71,0.42)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, r.w * 0.34, 0.2, 1.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r.w * 0.34, Math.PI + 0.2, Math.PI + 1.3); ctx.stroke();
    ctx.restore();
  }
  ctx.lineCap = 'round'; ctx.shadowColor = colMain; ctx.shadowBlur = 0;
  ctx.strokeStyle = isFlip ? 'rgba(232,121,249,0.58)' : 'rgba(94,242,255,0.45)';
  ctx.lineWidth = r.w * 0.14;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = colCore; ctx.lineWidth = r.w * 0.062;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.shadowBlur = 0; ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.arc(x1, y1, r.w * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x2, y2, r.w * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

Scene.prototype._drawPortal = function (r, code) {
  var ctx = this.ctx, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  var isB = (code === PORTAL_B), col = isB ? PORTAL_B_COL : PORTAL_A_COL;
  var col2 = isB ? '#A7F3D0' : '#F5D0FE', rad = r.w * 0.36;
  ctx.save();
  var halo = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad * 1.35);
  halo.addColorStop(0, isB ? 'rgba(52,211,153,0.45)' : 'rgba(192,132,252,0.48)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, rad * 1.35, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(this.time * (isB ? -2.2 : 2.2));
  ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.shadowColor = col; ctx.shadowBlur = 0;
  for (var i = 0; i < 3; i++) {
    var a0 = i * (Math.PI * 2 / 3);
    ctx.beginPath(); ctx.arc(0, 0, rad, a0, a0 + 1.35); ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-this.time * 3.4);
  ctx.strokeStyle = col2; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.arc(0, 0, rad * 0.56, 0, Math.PI * 1.4); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = col; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(cx, cy, rad * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

Scene.prototype._drawTileAt = function (r, v, scale, offX, offY, isFrozen) {
  if (v === VOID)       return;
  if (v === ROCK)       { this._drawRock(r); return; }
  if (v === CRACK_ROCK) { this._drawCrackRock(r); return; }
  if (phys.isAnyPrism(v)) { this._drawPrism(r, v); return; }
  if (phys.isPortal(v))   { this._drawPortal(r, v); return; }
  if (v <= 0) return;

  var ctx = this.ctx;
  scale = scale || 1;
  var w = r.w * scale, h = r.h * scale;
  var x = r.x + (r.w - w) / 2 + (offX || 0);
  var y = r.y + (r.h - h) / 2 + (offY || 0);
  var c = tileStyle(v), rad = w * 0.30;
  var hi = mixHex(c.f, '#FFFFFF', 0.46), mid = mixHex(c.f, c.s, 0.22), lo = mixHex(c.f, '#05070F', 0.55);

  ctx.save(); ctx.shadowColor = c.s; ctx.shadowBlur = 0;
  this._roundRect(x, y, w, h, rad); ctx.fillStyle = lo; ctx.fill(); ctx.restore();

  var sg = ctx.createRadialGradient(x + w * 0.33, y + h * 0.28, w * 0.04, x + w * 0.50, y + h * 0.55, w * 0.86);
  sg.addColorStop(0, hi); sg.addColorStop(0.42, mid); sg.addColorStop(1, lo);
  this._roundRect(x, y, w, h, rad); ctx.fillStyle = sg; ctx.fill();

  ctx.save(); ctx.globalAlpha = 0.6;
  this._roundRect(x, y, w, h, rad); ctx.strokeStyle = c.s; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();

  ctx.save(); ctx.globalAlpha = 0.34; ctx.beginPath();
  if (ctx.ellipse) ctx.ellipse(x + w * 0.37, y + h * 0.25, w * 0.17, h * 0.10, -0.45, 0, Math.PI * 2);
  else ctx.arc(x + w * 0.37, y + h * 0.25, w * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore();

  var dig = String(v).length;
  var fs = w * (dig >= 4 ? 0.30 : dig === 3 ? 0.35 : 0.42);
  ctx.save(); ctx.shadowColor = c.s; ctx.shadowBlur = 0;
  this._text(String(v), x + w / 2, y + h / 2 + fs * 0.36, fs, c.t, 'center', 'bold');
  ctx.restore();

  if (isFrozen) this._drawFrozenOverlay({ x: x, y: y, w: w, h: h });
};

Scene.prototype._drawPolylinePath = function (ppth, strokeStyle, glowCol, lineW, dashed) {
  var ctx = this.ctx;
  ctx.save();
  if (dashed && ctx.setLineDash) ctx.setLineDash([7, 7]);
  ctx.lineWidth = lineW || 3; ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeStyle; ctx.shadowColor = glowCol || strokeStyle; ctx.shadowBlur = 0;
  ctx.beginPath();
  for (var pi = 0; pi < ppth.length; pi++) {
    var prc = this.cellRect(ppth[pi].x, ppth[pi].y);
    var px2 = prc.x + prc.w / 2, py2 = prc.y + prc.h / 2;
    if (pi === 0 || (pi > 0 && (ppth[pi - 1].warp || ppth[pi].wrapEdge))) ctx.moveTo(px2, py2);
    else ctx.lineTo(px2, py2);
  }
  ctx.stroke(); ctx.restore();
};

/* ============ 封面页 / 8 章选关页 / 游戏页 ============ */

Scene.prototype._drawHero = function (cx, cy, R) {
  var ctx = this.ctx, r = R * (1 + 0.028 * Math.sin(this.time * 1.5));
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.38); ctx.beginPath();
  if (ctx.ellipse) ctx.ellipse(0, 0, r * 1.62, r * 0.42, 0, 0, Math.PI * 2);
  else ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(94,242,255,0.26)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(167,139,250,0.14)'; ctx.lineWidth = 7; ctx.stroke();
  ctx.restore();

  var halo = ctx.createRadialGradient(cx, cy, r * 0.75, cx, cy, r * 1.95);
  halo.addColorStop(0, 'rgba(94,242,255,0.20)'); halo.addColorStop(0.6, 'rgba(120,90,255,0.09)'); halo.addColorStop(1, 'rgba(94,242,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r * 1.95, 0, Math.PI * 2); ctx.fill();

  var g = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.40, r * 0.06, cx + r * 0.10, cy + r * 0.15, r * 1.12);
  g.addColorStop(0, '#CFFBFF'); g.addColorStop(0.22, '#6FD8F5');
  g.addColorStop(0.52, '#2F6FD0'); g.addColorStop(0.80, '#1B2C72'); g.addColorStop(1, '#0A0F26');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

  for (var j = 0; j < 3; j++) {
    var ang = this.time * 0.55 + j * (Math.PI * 2 / 3);
    var ox = cx + Math.cos(ang) * r * 1.58, oy = cy + Math.sin(ang) * r * 0.40;
    var rr = r * (0.09 + 0.025 * j);
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(ang + 1);
    var mg = ctx.createRadialGradient(ox - rr * 0.4, oy - rr * 0.4, rr * 0.1, ox, oy, rr * 1.1);
    mg.addColorStop(0, '#FFFFFF'); mg.addColorStop(1, j === 0 ? '#5EF2FF' : (j === 1 ? '#F0ABFC' : '#FDE047'));
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(ox, oy, rr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
};

Scene.prototype._drawTitle = function () {
  var ctx = this.ctx, V = this.V;
  var totalStars = 0;
  for (var k in this.progress.stars) if (this.progress.stars.hasOwnProperty(k)) totalStars += this.progress.stars[k];

  this._drawBackground();

  // 左上角个人档案条（严格避开右上角微信胶囊）
  if (V.profileBtn) {
    var pr = V.profileBtn;
    var pname = (this.progress.profile && this.progress.profile.name) || '微信星航员';
    ctx.save();
    this._roundRect(pr.x, pr.y, pr.w, pr.h, pr.h / 2);
    ctx.fillStyle = 'rgba(18,24,48,0.82)'; ctx.fill();
    ctx.strokeStyle = 'rgba(94,242,255,0.34)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = '#34D399';
    ctx.beginPath(); ctx.arc(pr.x + 13, pr.y + pr.h / 2, 3.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    this._text(pname + ' · 个人记录 ▸', pr.x + pr.w / 2 + 5, pr.y + pr.h / 2 + 4, 10.6, '#E0F7FF', 'center', 'bold');
  }

  var titleY = Math.max(V.cap.bottom + 36, Math.round(V.h * 0.13));
  var blockTop = titleY + 30, blockBottom = V.startBtn.y - 46;
  var heroR = Math.max(22, Math.min(V.w * 0.17, 70, (blockBottom - blockTop) / 2.5));
  var heroY = (blockTop + blockBottom) / 2 + 2;

  ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 0;
  this._text('星球碰撞', V.w / 2, titleY, Math.min(34, V.w * 0.09), TEXT, 'center', 'bold');
  ctx.restore();
  this._text('4×4→6×6 异形环面 · 冰封衰变泥沼 · 每日 & 无尽', V.w / 2, titleY + 21, 10.8, DIM, 'center');

  this._drawHero(V.w / 2, heroY, heroR);

  var cleared = this.countCleared();
  var sess = this.hasResumableSession();
  var barY = V.startBtn.y - 26;
  var statusLine = cleared + ' / ' + LEVELS.length + ' 关完成   ★ ' + totalStars + ' / ' + (LEVELS.length * 3);
  if (sess && sess.mode === 'campaign' && sess.moves > 0) statusLine = '已保留进度 · 第 ' + (sess.levelIndex + 1) + ' 关（已走 ' + sess.moves + ' 步）';
  else if (sess && sess.mode === 'endless' && this.progress.endlessRun) statusLine = '已保留进度 · 无尽第 ' + this.progress.endlessRun.floor + ' 层（燃料 ' + this.progress.endlessRun.fuel + '）';
  else if (sess && sess.mode === 'daily' && sess.moves > 0) statusLine = '已保留进度 · 今日星图（已走 ' + sess.moves + ' 步）';
  this._text(statusLine, V.w / 2, barY - 8, 11, (sess && (sess.moves > 0 || sess.mode === 'endless')) ? '#6EE7B7' : DIM, 'center');
  var bwid = Math.min(V.w * 0.60, 224), bx = (V.w - bwid) / 2;
  this._roundRect(bx, barY, bwid, 5.5, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  if (cleared > 0) {
    ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 0;
    this._roundRect(bx, barY, Math.max(6, bwid * cleared / LEVELS.length), 5.5, 3);
    ctx.fillStyle = ACCENT; ctx.fill(); ctx.restore();
  }

  var ctaLabel = '开 始 游 戏';
  if (sess && sess.mode === 'endless' && this.progress.endlessRun) ctaLabel = '继续 · 无尽第 ' + this.progress.endlessRun.floor + ' 层';
  else if (sess && sess.mode === 'campaign') ctaLabel = '继续 · 第 ' + (sess.levelIndex + 1) + ' 关';
  else if (sess && sess.mode === 'daily') ctaLabel = '继续 · 今日星图';
  else if (cleared > 0 || (this.progress.lastLevelIndex || 0) > 0) ctaLabel = '继续 · 第 ' + (this.nextLevelIndex() + 1) + ' 关';

  var pulse = 0.5 + 0.5 * Math.sin(this.time * 2.6);
  this._roundRect(V.startBtn.x, V.startBtn.y, V.startBtn.w, V.startBtn.h, V.startBtn.h / 2);
  ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 0;
  var sg = ctx.createLinearGradient(V.startBtn.x, V.startBtn.y, V.startBtn.x + V.startBtn.w, V.startBtn.y);
  sg.addColorStop(0, '#7CF7FF'); sg.addColorStop(1, '#2FD3E8');
  ctx.fillStyle = sg; ctx.fill(); ctx.restore();
  this._text(ctaLabel, V.w / 2, V.startBtn.y + V.startBtn.h / 2 + 7, 17, '#04161C', 'center', 'bold');

  var todayRec = this.progress.dailyHistory[phys.todayKey()];
  var streak = phys.calcDailyStreak(this.progress.dailyHistory);
  var dailySub = (sess && sess.mode === 'daily' && sess.moves > 0)
    ? ('进行中 · ' + sess.moves + '步')
    : (todayRec ? ('今日 ★' + todayRec.stars + ' · 连胜' + streak + '天') : (streak > 0 ? ('连胜 ' + streak + ' 天') : '今日 5×5/6×6'));
  this._drawModeCard(V.dailyBtn, '📅 每日星图', dailySub, FUEL);
  var endSub = this.progress.endlessRun
    ? ('继续第 ' + this.progress.endlessRun.floor + ' 层 · ⛽' + this.progress.endlessRun.fuel)
    : (this.progress.bestEndless > 0 ? ('最高第 ' + this.progress.bestEndless + ' 层') : '动态扩盘肉鸽');
  this._drawModeCard(V.endlessBtn, '🌌 无尽星渊', endSub, FLIP_COL);

  this._drawButton(V.selectBtn, '选关 · 8 章 80 关', false, true);
};

Scene.prototype._drawProfileModal = function () {
  var ctx = this.ctx, V = this.V, c = V.profCard;
  if (!c) return;
  ctx.fillStyle = 'rgba(6,7,18,0.84)';
  ctx.fillRect(0, 0, V.w, V.h);
  ctx.save();
  this._roundRect(c.x, c.y, c.w, c.h, 18);
  ctx.fillStyle = '#10142C'; ctx.fill();
  ctx.strokeStyle = 'rgba(94,242,255,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();

  var prof = this.progress.profile || this._defaultProgress().profile;
  var totalStars = 0, dailyDays = 0, k;
  for (k in this.progress.stars) if (this.progress.stars.hasOwnProperty(k)) totalStars += (this.progress.stars[k] | 0);
  for (k in this.progress.dailyHistory) if (this.progress.dailyHistory.hasOwnProperty(k)) dailyDays++;
  var streak = phys.calcDailyStreak(this.progress.dailyHistory);

  this._text('个人星图档案', c.x + c.w / 2, c.y + 30, 17, TEXT, 'center', 'bold');
  this._text(prof.name + '  ·  ' + prof.id, c.x + c.w / 2, c.y + 52, 12.5, ACCENT, 'center', 'bold');
  this._text('● 微信账号本地自动存档（退出不清空）', c.x + c.w / 2, c.y + 70, 10.5, '#6EE7B7', 'center');

  var stats = [
    { k: '主线通关', v: this.countCleared() + ' / ' + LEVELS.length + ' 关', col: ACCENT },
    { k: '累计星数', v: '★ ' + totalStars + ' / ' + (LEVELS.length * 3), col: FUEL },
    { k: '无尽最高', v: this.progress.bestEndless > 0 ? ('第 ' + this.progress.bestEndless + ' 层') : '未挑战', col: FLIP_COL },
    { k: '每日打卡', v: dailyDays + ' 天 (连胜' + streak + ')', col: '#FDE047' },
    { k: '三星连击', v: '最高 ' + ((this.progress.combo && this.progress.combo.best) || 0) + ' 连', col: SHOCK_COL },
    { k: '累计推星', v: (prof.totalMoves || 0) + ' 步 / ' + (prof.totalMerges || 0) + ' 连合', col: '#6EE7B7' }
  ];
  var gPad = 16, gGap = 8, boxW = Math.floor((c.w - gPad * 2 - gGap) / 2), boxH = 44, gTop = c.y + 86;
  for (var i = 0; i < stats.length; i++) {
    var col = i % 2, row = Math.floor(i / 2);
    var bx = c.x + gPad + col * (boxW + gGap), by = gTop + row * (boxH + 7);
    this._roundRect(bx, by, boxW, boxH, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1; ctx.stroke();
    this._text(stats[i].k, bx + 10, by + 16, 10, DIM, 'left');
    this._text(stats[i].v, bx + 10, by + 34, 12, stats[i].col, 'left', 'bold');
  }
  this._drawButton(V.profCloseBtn, '返回首页', true, true);
};

Scene.prototype._drawMenu = function () {
  var ctx = this.ctx, V = this.V, m = V.menu;
  var totalStars = 0;
  for (var k in this.progress.stars) if (this.progress.stars.hasOwnProperty(k)) totalStars += this.progress.stars[k];

  this._drawBackground();

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 1.3;
  this._roundRect(V.menuBack.x, V.menuBack.y, V.menuBack.w, V.menuBack.h, 10); ctx.stroke();
  ctx.strokeStyle = DIM; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  var mcy = V.menuBack.y + V.menuBack.h / 2;
  ctx.beginPath();
  ctx.moveTo(V.menuBack.x + 21, mcy - 7); ctx.lineTo(V.menuBack.x + 14, mcy); ctx.lineTo(V.menuBack.x + 21, mcy + 7);
  ctx.stroke(); ctx.restore();

  ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 0;
  this._text('星球碰撞 · 80 关', V.w / 2, V.menuTitleY, 20, TEXT, 'center', 'bold');
  ctx.restore();

  var allDone = this.countCleared() >= LEVELS.length;
  var ni = this.nextLevelIndex();
  this._drawButton(V.continueBtn, allDone ? '全部通关 · 重玩' : '继续 · 第 ' + (ni + 1) + ' 关', true, true);
  this._drawButton(V.menuDailyBtn, '📅 每日', false, true, FUEL);
  this._drawButton(V.menuEndlessBtn, '🌌 无尽', false, true, FLIP_COL);

  var shortNames = ['1·惯性', '2·棱镜', '3·跃迁', '4·虫洞', '5·爆破', '6·冰衰', '7·泥沼', '8·星渊'];
  for (var ti = 0; ti < CHAPTERS.length; ti++) {
    var tr = m.chTabs[ti], active = (ti === this.menuChapter), chCol = CHAPTERS[ti].color;
    this._roundRect(tr.x, tr.y, tr.w, tr.h, 9);
    if (active) {
      ctx.save(); ctx.shadowColor = chCol; ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fill(); ctx.restore();
      ctx.strokeStyle = chCol; ctx.lineWidth = 1.6; ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke();
    }
    this._text(shortNames[ti] || ('第' + (ti + 1) + '章'), tr.x + tr.w / 2, tr.y + tr.h / 2 + 4,
               10.8, active ? chCol : DIM, 'center', active ? 'bold' : 'normal');
  }

  var curCh = CHAPTERS[this.menuChapter];
  if (curCh) {
    var chStars = 0;
    for (var cs = 0; cs < curCh.count; cs++) chStars += (this.progress.stars[curCh.start + cs] || 0);
    this._text(curCh.title, m.x0, m.bannerY + 13, 14.5, curCh.color, 'left', 'bold');
    this._text('★ ' + chStars + ' / ' + (curCh.count * 3), m.x0 + m.gridW, m.bannerY + 13, 12, FUEL, 'right', 'bold');
    this._text(curCh.sub, m.x0, m.bannerY + 29, 10.2, DIM, 'left');

    for (var k = 0; k < curCh.count; k++) {
      var i = curCh.start + k, lv = LEVELS[i];
      if (!lv) continue;
      var cr = m.cardRects[k], x = cr.x, y = cr.y;
      var cleared = !!this.progress.stars[i], locked = !this.isLevelUnlocked(i), isNext = (i === ni);
      this._roundRect(x, y, m.card, m.card, 12);
      if (locked) {
        ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (cleared) {
        ctx.save(); ctx.shadowColor = FUEL; ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,215,110,0.12)'; ctx.fill(); ctx.restore();
        ctx.strokeStyle = 'rgba(255,215,110,0.78)'; ctx.lineWidth = 1.6; ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
        ctx.strokeStyle = curCh.color; ctx.globalAlpha = 0.58; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (isNext && !locked) {
        var pl = 0.5 + 0.5 * Math.sin(this.time * 4);
        ctx.save(); this._roundRect(x - 2.5, y - 2.5, m.card + 5, m.card + 5, 14);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 + pl * 0.45).toFixed(3) + ')'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      }
      if (locked) {
        var lx = x + m.card / 2, ly = y + m.card * 0.48;
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(lx, ly - 3, m.card * 0.11, Math.PI, 0); ctx.stroke();
        this._roundRect(lx - m.card * 0.15, ly - 3, m.card * 0.30, m.card * 0.22, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fill();
      } else {
        this._text(String(i + 1), x + m.card / 2, y + m.card * 0.55, m.card * 0.34, cleared ? FUEL : TEXT, 'center', 'bold');
        var tag = lv.badge ? '爽' : (lv.wrap ? '环' : ((lv.size || 4) >= 6 ? '6×6' : ((lv.size || 4) === 5 ? '5×5' : '')));
        if (tag) this._text(tag, x + m.card - (tag.length > 1 ? 13 : 9), y + 12, tag.length > 1 ? 8 : 9, lv.badge ? FUEL : (lv.wrap ? WRAP_COL : curCh.color), 'center', 'bold');
        var sr = m.card * 0.072, baseY = y + m.card * 0.80, got = this.progress.stars[i] || 0;
        for (var s2 = 0; s2 < 3; s2++) this._star(x + m.card / 2 + (s2 - 1) * sr * 2.5, baseY, sr, s2 < got ? FUEL : 'rgba(255,255,255,0.15)');
      }
    }
  }

  var sb = V.sandboxBtn;
  this._roundRect(sb.x, sb.y, sb.w, sb.h, sb.h / 2);
  ctx.fillStyle = this.progress.sandbox ? 'rgba(52,211,153,0.16)' : 'rgba(255,255,255,0.05)'; ctx.fill();
  ctx.strokeStyle = this.progress.sandbox ? 'rgba(52,211,153,0.75)' : 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.2; ctx.stroke();
  this._text(this.progress.sandbox ? '全关体验：开' : '全关体验：关', sb.x + sb.w / 2, sb.y + 18.5, 10.5, this.progress.sandbox ? '#6EE7B7' : DIM, 'center', 'bold');

  var smTxt = this.progress.soundMode === 'all' ? '声音：全开' : (this.progress.soundMode === 'sfx' ? '声音：仅音效' : '声音：静音');
  this._text('主线 ' + this.countCleared() + '/' + LEVELS.length + ' · ★' + totalStars + ' · 无尽最高 ' + (this.progress.bestEndless || 0) + ' 层 · ' + smTxt,
             V.w / 2, Math.min(sb.y + sb.h + 20, V.h - V.safeBot - 10), 10.5, DIM, 'center');
};

Scene.prototype._drawGame = function () {
  var ctx = this.ctx, V = this.V, st = this.st, L = this.currentLevel(), goal = phys.getGoal(L);

  this._drawBackground();
  ctx.save();
  if (this.screenShake > 0.2) {
    ctx.translate((Math.random() - 0.5) * this.screenShake * 2, (Math.random() - 0.5) * this.screenShake * 2);
  }

  var bb = V.backBtn;
  ctx.beginPath(); ctx.arc(bb.x + bb.w / 2, bb.y + bb.h / 2, bb.w / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(94,242,255,0.08)'; ctx.fill();
  ctx.strokeStyle = 'rgba(94,242,255,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  this._text('‹', bb.x + bb.w / 2, bb.y + bb.h / 2 + 7, 22, ACCENT, 'center', 'bold');

  var topBadge = st.mode === 'daily' ? '📅 每日星图' : (st.mode === 'endless' ? ('🌌 无尽 · ' + (L.badge || '星渊')) : (CHAPTERS[L.chapter || 0] ? CHAPTERS[L.chapter || 0].title : ''));
  var topCol = st.mode === 'daily' ? FUEL : (st.mode === 'endless' ? FLIP_COL : (CHAPTERS[L.chapter || 0] ? CHAPTERS[L.chapter || 0].color : ACCENT));
  this._text(topBadge, V.w / 2, bb.y + bb.h / 2 + 4.5, 11.2, topCol, 'center', 'bold');

  var hy = V.headerTop;
  this._text(L.name, 16, hy + 19, 15.5, TEXT, 'left', 'bold');
  var tagParts = [];
  if (st.cols > 4 || st.rows > 4) tagParts.push(st.cols + '×' + st.rows);
  if (L.wrap) tagParts.push('⇆环面');
  if (L.shockThreshold === 1) tagParts.push('⚡单合冲击');
  var subLine = (tagParts.length ? '[' + tagParts.join('·') + '] ' : '') + (L.hint || '');
  this._text(subLine.length > 27 ? subLine.slice(0, 26) + '…' : subLine, 16, hy + 38, 10.5, L.wrap ? '#C4B5FD' : DIM, 'left');

  var remain = Math.max(0, L.steps - st.moves);
  if (st.mode === 'endless') {
    this._text(String(this.endless.fuel), V.w - 16, hy + 22, 28, this.endless.fuel <= 3 ? DANGER : FUEL, 'right', 'bold');
    this._text('共享燃料 · 剩' + remain + '步', V.w - 16, hy + 38, 10.2, remain <= 1 ? DANGER : DIM, 'right');
  } else {
    this._text(String(remain), V.w - 16, hy + 22, 28, remain <= 1 ? DANGER : FUEL, 'right', 'bold');
    this._text('剩余 ' + (st.moves <= L.par && remain >= 2 ? '★★★' : (remain >= 1 ? '★★' : '★')),
               V.w - 16, hy + 38, 10.5, remain >= 2 ? DIM : DANGER, 'right');
  }

  var gp = phys.goalProgress(st.grid, L);
  var trackX = 16, trackW = V.w - 32, trackY = hy + 62, trackH = 6.5;
  this._text(gp.left, trackX, hy + 55, 10.5, DIM, 'left');
  this._text(gp.right + ' (参考' + L.par + '步)', trackX + trackW, hy + 55, 10.5, ACCENT, 'right');

  this._roundRect(trackX, trackY, trackW, trackH, trackH / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
  if (gp.ratio > 0.001) {
    ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 0;
    this._roundRect(trackX, trackY, Math.max(trackH, trackW * Math.min(1, gp.ratio)), trackH, trackH / 2);
    var pg2 = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
    pg2.addColorStop(0, '#5EF2FF'); pg2.addColorStop(1, '#A78BFA');
    ctx.fillStyle = pg2; ctx.fill(); ctx.restore();
  }

  var b = V.board;
  ctx.save(); ctx.shadowColor = L.wrap ? 'rgba(167,139,250,0.28)' : 'rgba(94,242,255,0.13)'; ctx.shadowBlur = 0;
  this._roundRect(b.x - 5, b.y - 5, b.size + 10, b.size + 10, 16);
  ctx.fillStyle = BOARD_FILL; ctx.fill(); ctx.restore();
  ctx.save();
  this._roundRect(b.x - 5, b.y - 5, b.size + 10, b.size + 10, 16);
  if (L.wrap) {
    if (ctx.setLineDash) ctx.setLineDash([10, 6]);
    ctx.strokeStyle = 'rgba(167,139,250,0.72)'; ctx.lineWidth = 2.0;
  } else {
    ctx.strokeStyle = BOARD_STROKE; ctx.lineWidth = 1;
  }
  ctx.stroke(); ctx.restore();

  var renderGrid   = this.anim ? (this.anim.phase === 'slide' ? this.anim.slide.beforeGrid   : this.anim.slide.nextGrid)   : st.grid;
  var renderPads   = this.anim ? (this.anim.phase === 'slide' ? this.anim.slide.beforePads   : this.anim.slide.nextPads)   : st.pads;
  var renderFrozen = this.anim ? (this.anim.phase === 'slide' ? this.anim.slide.beforeFrozen : this.anim.slide.nextFrozen) : st.frozen;

  for (var y = 0; y < st.rows; y++) {
    for (var x = 0; x < st.cols; x++) {
      if (renderGrid[y][x] === VOID) continue;
      var r = this.cellRect(x, y);
      this._roundRect(r.x, r.y, r.w, r.h, r.w * 0.14);
      ctx.fillStyle = EMPTY_FILL; ctx.fill();
      var padv = renderPads[y][x];
      if (padv === PAD_BOOST)       this._drawBoostPad(r);
      else if (padv === PAD_DECAY)  this._drawDecayPad(r);
      else if (padv === PAD_STICKY) this._drawStickyPad(r);
    }
  }

  if (st.breakerMode && !this.anim) {
    var bp = 0.5 + 0.5 * Math.sin(this.time * 6);
    for (var by0 = 0; by0 < st.rows; by0++) {
      for (var bx0 = 0; bx0 < st.cols; bx0++) {
        if (st.frozen[by0][bx0] === 1 || st.pads[by0][bx0] === PAD_DECAY || st.pads[by0][bx0] === PAD_STICKY) {
          var br0 = this.cellRect(bx0, by0);
          ctx.save(); this._roundRect(br0.x - 2, br0.y - 2, br0.w + 4, br0.h + 4, br0.w * 0.16);
          ctx.strokeStyle = 'rgba(52,211,153,' + (0.45 + bp * 0.5).toFixed(2) + ')'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore();
        }
      }
    }
  }

  if (st.selected && !st.preview && !this.anim && !st.breakerMode) {
    var rs = this.reachable(st.selected.x, st.selected.y);
    for (var ri = 0; ri < rs.length; ri++) {
      var rr = this.cellRect(rs[ri].landing.x, rs[ri].landing.y);
      this._roundRect(rr.x, rr.y, rr.w, rr.h, rr.w * 0.14);
      var strong = rs[ri].totalMerges > 0 || rs[ri].totalBoosts > 0 || rs[ri].totalThaws > 0;
      ctx.strokeStyle = rs[ri].evaporated ? 'rgba(251,113,133,0.8)' : (strong ? 'rgba(94,242,255,0.85)' : 'rgba(94,242,255,0.28)');
      ctx.lineWidth = strong ? 2.4 : 1.4; ctx.stroke();
    }
  }

  if (st.preview && st.selected && !this.anim) {
    var pv = st.preview, to = this.cellRect(pv.landing.x, pv.landing.y);
    var willAct = pv.totalMerges > 0 || pv.totalBoosts > 0 || pv.totalThaws > 0;
    var pathCol = pv.evaporated ? DECAY_COL : (willAct ? FUEL : 'rgba(94,242,255,0.9)');
    this._drawPolylinePath(pv.path, pathCol, pathCol, 2.8, true);
    this._roundRect(to.x, to.y, to.w, to.h, to.w * 0.14);
    ctx.strokeStyle = pv.evaporated ? DECAY_COL : (pv.shockEvents.length ? SHOCK_COL : (willAct ? FUEL : ACCENT));
    ctx.lineWidth = 2.8; ctx.stroke();

    for (var swi = 0; swi < pv.shockEvents.length; swi++) {
      var swe = pv.shockEvents[swi], swr = this.cellRect(swe.x, swe.y);
      ctx.save(); ctx.strokeStyle = SHOCK_COL; ctx.lineWidth = 2.2; ctx.shadowColor = SHOCK_COL; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(swr.x + swr.w / 2, swr.y + swr.h / 2, swr.w * 0.46, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      for (var kni = 0; kni < swe.knocks.length; kni++) {
        this._drawPolylinePath(swe.knocks[kni].path, 'rgba(251,146,60,0.92)', SHOCK_COL, 2.3, true);
      }
    }
  }

  for (var yy = 0; yy < st.rows; yy++) {
    for (var xx = 0; xx < st.cols; xx++) {
      var v = renderGrid[yy][xx];
      if (!v || v === VOID) continue;
      if (v < 0) { this._drawTileAt(this.cellRect(xx, yy), v); continue; }
      var isFrz = renderFrozen[yy] && renderFrozen[yy][xx] === 1;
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
          this._drawTileAt(this.cellRect(xx, yy), v, 1 + 0.28 * Math.sin(Math.PI * pp2), 0, 0, isFrz);
          continue;
        }
      }
      if (this.shake && this.shake.x === xx && this.shake.y === yy) {
        var sk = Math.max(0, this.shake.t / T_SHAKE);
        this._drawTileAt(this.cellRect(xx, yy), v, 1, Math.sin((1 - sk) * Math.PI * 7) * 5 * sk, 0, isFrz);
        continue;
      }
      this._drawTileAt(this.cellRect(xx, yy), v, 1, 0, 0, isFrz);
    }
  }

  if (this.anim && this.anim.phase === 'slide') {
    var sl = this.anim.slide, p = Math.min(1, this.anim.t / this.anim.dur);
    var e = (sl.bounces.length > 0 || sl.portals.length > 0 || sl.wrapped) ? (1 - Math.pow(1 - p, 2.0)) : (1 - Math.pow(1 - p, 2.6));
    var ap = sl.path, segs = Math.max(1, ap.length - 1);
    var pos = e * segs, si = Math.min(segs - 1, Math.floor(pos)), sf = pos - si;
    var showVal = sl.stepVals[sf > 0.5 ? si + 1 : si];
    if (showVal > 0) {
      if (ap[si].warp || (ap[si + 1] && ap[si + 1].wrapEdge)) {
        if (sf < 0.5) this._drawTileAt(this.cellRect(ap[si].x, ap[si].y), showVal, Math.max(0.18, 1 - sf * 1.6));
        else this._drawTileAt(this.cellRect(ap[si + 1].x, ap[si + 1].y), showVal, Math.min(1, (sf - 0.5) * 1.6 + 0.18));
      } else {
        var rA = this.cellRect(ap[si].x, ap[si].y), rB = this.cellRect(ap[si + 1].x, ap[si + 1].y);
        this._drawTileAt({ x: rA.x + (rB.x - rA.x) * sf, y: rA.y + (rB.y - rA.y) * sf, w: rA.w, h: rA.h }, showVal, 1);
      }
    }
  }

  if (goal.type === 'dock') {
    this._drawDockReticle(this.cellRect(goal.x, goal.y), goal.val, renderGrid[goal.y] && renderGrid[goal.y][goal.x] === goal.val);
  }

  if (st.selected && !this.anim && !st.breakerMode) {
    var sr = this.cellRect(st.selected.x, st.selected.y);
    var pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
    ctx.save(); this._roundRect(sr.x - 2, sr.y - 2, sr.w + 4, sr.h + 4, sr.w * 0.16);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.32 + pulse * 0.5).toFixed(3) + ')';
    ctx.lineWidth = 2.8; ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 0; ctx.stroke(); ctx.restore();
  }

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
      ctx.strokeStyle = 'rgba(251,146,60,' + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 5 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.35 + ep * 1.45), 0, Math.PI * 2); ctx.stroke();
    } else if (ef.kind === 'portal') {
      ctx.strokeStyle = (ef.isB ? 'rgba(52,211,153,' : 'rgba(192,132,252,') + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.2 + ep * 0.85), 0, Math.PI * 2); ctx.stroke();
    } else if (ef.kind === 'boost') {
      ctx.strokeStyle = 'rgba(253,224,71,' + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - ep);
      this._roundRect(er.x - ep * 8, er.y - ep * 8, er.w + ep * 16, er.h + ep * 16, er.w * 0.2); ctx.stroke();
    } else if (ef.kind === 'decay') {
      ctx.strokeStyle = 'rgba(251,113,133,' + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.55 - ep * 0.35), 0, Math.PI * 2); ctx.stroke();
    } else if (ef.kind === 'thaw') {
      ctx.strokeStyle = 'rgba(125,211,252,' + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 4 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.25 + ep * 0.9), 0, Math.PI * 2); ctx.stroke();
    } else if (ef.kind === 'sticky') {
      ctx.strokeStyle = 'rgba(52,211,153,' + (1 - ep).toFixed(3) + ')'; ctx.lineWidth = 3.5 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.25 + ep * 0.65), 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(' + (ef.value >= 32 ? '94,242,255' : '255,215,110') + ',' + (1 - ep).toFixed(3) + ')';
      ctx.lineWidth = 4 * (1 - ep);
      ctx.beginPath(); ctx.arc(ecx, ecy, er.w * (0.4 + ep * 0.95), 0, Math.PI * 2); ctx.stroke();
    }
  }

  for (var pti = 0; pti < this.parts.length; pti++) {
    var pt = this.parts[pti], pk = 1 - pt.t / pt.max;
    ctx.globalAlpha = pk; ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(0.5, pt.r * pk), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (var fli = 0; fli < this.floats.length; fli++) {
    var fl = this.floats[fli], fp = fl.t / fl.max;
    var fa = fp < 0.2 ? (fp / 0.2) : (1 - (fp - 0.2) / 0.8);
    ctx.save(); ctx.globalAlpha = Math.max(0, fa); ctx.shadowColor = fl.col; ctx.shadowBlur = 0;
    this._text(fl.txt, fl.x, fl.y - fp * 34, fl.size, fl.col, 'center', 'bold'); ctx.restore();
  }

  if (st.hint) this._drawHintArrow();
  if (st.toast) {
    var ta = Math.min(1, st.toast.t / 0.35);
    var tw2 = Math.min(V.w - 32, 310), th2 = 34;
    var tx2 = (V.w - tw2) / 2, ty2 = Math.max(V.headerTop + 72, V.board.y - th2 - 6);
    ctx.save(); ctx.globalAlpha = ta;
    this._roundRect(tx2, ty2, tw2, th2, 17);
    ctx.fillStyle = 'rgba(16,24,42,0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(94,242,255,0.65)'; ctx.lineWidth = 1.3; ctx.stroke();
    this._text(st.toast.msg, V.w / 2, ty2 + 21.5, 11.2, '#E0F2FE', 'center', 'bold'); ctx.restore();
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
  if (st.mode === 'endless') {
    var brkLbl = st.breakerMode ? '取消破障' : ('破障×' + this.endless.breakers);
    this._drawButton(V.hintBtn, brkLbl, st.breakerMode, this.endless.breakers > 0 && st.status === 'playing', STICKY_COL);
  } else {
    this._drawButton(V.hintBtn, st.hintUsed ? '再提示' : '提示', false, st.status === 'playing');
  }
  var sndLbl = this.progress.soundMode === 'all' ? '全开' : (this.progress.soundMode === 'sfx' ? '仅音效' : '静音');
  this._drawButton(V.soundBtn, sndLbl, false, true);

  var starTip = st.mode === 'endless'
    ? (st.breakerMode ? '点击冰封星或 ÷2/泥沼格直接清除（不扣燃料）' : ('最优解奖 +' + (L.par + 3 + this.endless.parBonusExtra + (L.extraFuelBonus || 0)) + ' 燃料 · 撤销免费'))
    : (st.hintUsed ? '已用提示 · 本关最高 2 星 · 撤销免费' : '撤销免费 · 提示上限 2 星 · ≥' + (L.shockThreshold || 2) + '连合发冲击波');
  this._text(starTip, V.w / 2, Math.min(V.undoBtn.y + V.undoBtn.h + 16, V.h - V.safeBot - 6),
             10, st.breakerMode ? STICKY_COL : 'rgba(255,255,255,0.34)', 'center');

  if (st.status === 'playing' && st.mode === 'campaign' && st.levelIndex === 0 && this.progress.tutorial < 1) this._drawTutorial();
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
  ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.shadowColor = FUEL; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(x1, y1, fr.w * 0.44, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x2, y2, tr.w * 0.44, 0, Math.PI * 2); ctx.stroke();
  if (hp.length >= 2) {
    ctx.beginPath();
    for (var i = 0; i < hp.length; i++) {
      var cr = this.cellRect(hp[i].x, hp[i].y);
      var cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2;
      if (i === 0 || (i > 0 && (hp[i - 1].warp || hp[i].wrapEdge))) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.restore();
};

Scene.prototype._drawIntroCard = function () {
  var ctx = this.ctx, V = this.V, L = this.currentLevel();
  var elapsed = 0.85 - this.st.introT;
  var a = Math.min(1, elapsed / 0.18) * Math.min(1, this.st.introT / 0.28);
  if (a <= 0) return;
  var b = V.board, w = b.size * 0.88, h = 92;
  var x = b.x + (b.size - w) / 2, y = b.y + (b.size - h) / 2;
  var chCol = this.st.mode === 'daily' ? FUEL : (this.st.mode === 'endless' ? FLIP_COL : (CHAPTERS[L.chapter || 0] ? CHAPTERS[L.chapter || 0].color : ACCENT));
  var topLbl = this.st.mode === 'daily' ? ('📅 每日星图 · ' + (L.badge || '')) : (this.st.mode === 'endless' ? ('🌌 无尽星渊 · ' + (L.badge || '')) : (CHAPTERS[L.chapter || 0] ? CHAPTERS[L.chapter || 0].title : ''));

  ctx.save(); ctx.globalAlpha = a;
  this._roundRect(x, y, w, h, 16);
  ctx.fillStyle = 'rgba(8,10,22,0.94)'; ctx.fill();
  ctx.strokeStyle = chCol; ctx.lineWidth = 1.4; ctx.stroke();
  this._text(topLbl, V.w / 2, y + 29, 11.5, chCol, 'center', 'bold');
  this._text(L.name, V.w / 2, y + 54, 16, TEXT, 'center', 'bold');
  this._text(phys.goalShortLabel(L) + ' · 限 ' + L.steps + ' 步（最优 ' + L.par + ' 步）', V.w / 2, y + 76, 10.8, DIM, 'center');
  ctx.restore();
};

Scene.prototype._drawTutorial = function () {
  var ctx = this.ctx, V = this.V, st = this.st, b = V.board;
  var tk = phys.stateKey2D(st.grid, st.pads, st.frozen);
  if (tk !== this._tutCacheKey) {
    this._tutCacheKey = tk;
    this._tutCacheVal = this.findHintMove();
  }
  var recMove = this._tutCacheVal;
  function drawCoach(self, msg, sub) {
    var w = Math.min(b.size * 0.92, V.w - 32), h = sub ? 50 : 40;
    var x = (V.w - w) / 2, y = Math.max(V.headerTop + 72, b.y - h - 8);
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
    ctx.save(); this._roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, r.w * 0.18);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + ph * 0.5).toFixed(3) + ')';
    ctx.lineWidth = 3; ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 0; ctx.stroke(); ctx.restore();
    drawCoach(this, st.moves === 0 ? '点住这颗 2 向下滑，对齐底行' : '再推这颗 2 向右滑，一口气连合！');
    return;
  }
  if (st.preview) return;
  drawCoach(this, st.moves === 0 ? '向下滑动松手' : '向右滑动松手！', st.moves === 0 ? '三颗排成一行，下一步触发连合' : '撞上同级后保留惯性继续冲');
};

Scene.prototype._drawOverlay = function () {
  var ctx = this.ctx, V = this.V, st = this.st, L = this.currentLevel();
  ctx.fillStyle = 'rgba(5,6,14,0.90)';
  ctx.fillRect(0, 0, V.w, V.h);

  var win = st.status === 'win', midY = V.h / 2;

  if (st.mode === 'endless' && win && this.endless.pendingPerk) {
    ctx.save(); ctx.shadowColor = FLIP_COL; ctx.shadowBlur = 0;
    this._text('第 ' + this.endless.floor + ' 层突破 · 星渊强化', V.w / 2, midY - 126, 21, FUEL, 'center', 'bold');
    ctx.restore();
    this._text('燃料 +' + this.endless.lastGain + '（当前 ' + this.endless.fuel + '/' + this.endless.maxFuel + '）· 选 1 项带入深层',
               V.w / 2, midY - 98, 11.2, DIM, 'center');
    for (var pi = 0; pi < ENDLESS_PERKS.length; pi++) {
      var pk = ENDLESS_PERKS[pi], pr = V.perkRects[pi];
      this._roundRect(pr.x, pr.y, pr.w, pr.h, 13);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
      ctx.strokeStyle = pk.col; ctx.lineWidth = 1.5; ctx.stroke();
      this._text(pk.icon + '  ' + pk.title, pr.x + 16, pr.y + 25, 14.5, pk.col, 'left', 'bold');
      this._text(pk.desc, pr.x + 16, pr.y + 45, 10.8, TEXT, 'left');
    }
    return;
  }

  if (st.mode === 'endless') {
    if (win) {
      ctx.save(); ctx.shadowColor = FUEL; ctx.shadowBlur = 0;
      this._text('第 ' + this.endless.floor + ' 层通过', V.w / 2, midY - 114, 28, FUEL, 'center', 'bold');
      ctx.restore();
      this._text('用了 ' + st.moves + ' 步 · 燃料 +' + this.endless.lastGain + ' → ' + this.endless.fuel + '/' + this.endless.maxFuel, V.w / 2, midY - 74, 13, TEXT, 'center');
      var nf = this.endless.floor + 1;
      var tip = nf === 4 ? '⚡ 第 4 层起扩建至 5×5 + 阻碍！' : (nf === 8 ? '🔥 第 8 层起进入 6×6 星渊核心！' : (this.endless.lastWasPar ? '★ 最优解额外燃料已到账' : '保持最优解可攒燃料'));
      this._text(tip, V.w / 2, midY - 40, 12, nf === 4 || nf === 8 ? FLIP_COL : ACCENT, 'center', 'bold');
      this._drawButton(V.overlayBtn, '进入第 ' + nf + ' 层', true, true);
      this._drawButton(V.overlayShareBtn, '返回首页', false, true);
    } else {
      ctx.save(); ctx.shadowColor = DANGER; ctx.shadowBlur = 0;
      this._text('星渊止步 · 第 ' + this.endless.floor + ' 层', V.w / 2, midY - 110, 25, DANGER, 'center', 'bold');
      ctx.restore();
      this._text(st._failReason + ' · 最高第 ' + Math.max(this.endless.floor, this.progress.bestEndless || 0) + ' 层', V.w / 2, midY - 70, 13, TEXT, 'center');
      this._drawButton(V.overlayBtn, '再来一局', true, true);
      this._drawButton(V.overlayShareBtn, '发给好友炫耀', false, true, FUEL);
      this._drawButton(V.overlayBtn2, '返回首页', false, true);
    }
    return;
  }

  if (st.mode === 'daily') {
    if (win) {
      ctx.save(); ctx.shadowColor = FUEL; ctx.shadowBlur = 0;
      this._text('每日星图通关', V.w / 2, midY - 134, 27, FUEL, 'center', 'bold');
      ctx.restore();
      for (var di = 0; di < 3; di++) {
        var dcx = V.w / 2 + (di - 1) * 44, dcy = midY - 92;
        if (di < st.stars) {
          var dpp = Math.min(1, Math.max(0, this.overlayT - 0.16 * di) / 0.24);
          if (dpp > 0) this._star(dcx, dcy, 15 * easeOutBack(dpp), FUEL);
        } else this._star(dcx, dcy, 15, 'rgba(255,255,255,0.16)');
      }
      var streak = phys.calcDailyStreak(this.progress.dailyHistory);
      this._text('用了 ' + st.moves + ' 步 · 参考 ' + L.par + ' 步 · 🔥连胜' + streak + '天', V.w / 2, midY - 54, 12.5, TEXT, 'center', 'bold');
      if (st.hintUsed) this._text('用了提示 · 本关最高 2 星', V.w / 2, midY - 34, 11, ACCENT, 'center');
      var days7 = phys.getRecent7Days(this.progress.dailyHistory);
      for (var d7 = 0; d7 < days7.length; d7++) {
        var dx7 = V.w / 2 + (d7 - 3) * 32, dy7 = midY - 6;
        ctx.beginPath(); ctx.arc(dx7, dy7, 10.5, 0, Math.PI * 2);
        ctx.fillStyle = days7[d7].record ? 'rgba(255,215,110,0.22)' : 'rgba(255,255,255,0.06)'; ctx.fill();
        ctx.strokeStyle = days7[d7].record ? FUEL : 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.2; ctx.stroke();
        this._text(days7[d7].record ? ('★' + days7[d7].record.stars) : days7[d7].label, dx7, dy7 + 3.5, 9, days7[d7].record ? FUEL : DIM, 'center', 'bold');
      }
      this._drawButton(V.overlayBtn, '发给好友同盘挑战', true, true, FUEL);
      this._drawButton(V.overlayShareBtn, '进入无尽星渊', false, true, FLIP_COL);
      this._drawButton(V.overlayBtn2, '返回首页', false, true);
    } else {
      ctx.save(); ctx.shadowColor = DANGER; ctx.shadowBlur = 0;
      this._text(st._failReason || '步数耗尽', V.w / 2, midY - 102, 27, DANGER, 'center', 'bold');
      ctx.restore();
      this._text(phys.goalProgress(st.grid, L).left + ' · ' + phys.goalShortLabel(L), V.w / 2, midY - 62, 13, TEXT, 'center');
      this._drawButton(V.overlayBtn, '再试一次', true, true);
      this._drawButton(V.overlayFailBack, '返回首页', false, true);
    }
    return;
  }

  if (win) {
    ctx.save(); ctx.shadowColor = FUEL; ctx.shadowBlur = 0;
    this._text('通关', V.w / 2, midY - 128, 34, FUEL, 'center', 'bold');
    ctx.restore();
    for (var i = 0; i < 3; i++) {
      var scx = V.w / 2 + (i - 1) * 46, scy = midY - 82;
      if (i < st.stars) {
        var pp = Math.min(1, Math.max(0, this.overlayT - 0.18 * i) / 0.24);
        if (pp > 0) this._star(scx, scy, 17 * easeOutBack(pp), FUEL);
      } else this._star(scx, scy, 17, 'rgba(255,255,255,0.16)');
    }
    this._text('用了 ' + st.moves + ' 步  ·  参考 ' + L.par + ' 步', V.w / 2, midY - 40, 14, DIM, 'center');
    var badges = [];
    if (st._newRecord) badges.push('新纪录');
    if (st._comboNow >= 2) badges.push('三星连击 ×' + st._comboNow);
    if (st.hintUsed) badges.push('用了提示 · 最高 2 星');
    else if (st.moves <= L.par) badges.push('最优解');
    if (badges.length) {
      ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = 0;
      this._text(badges.join('  ·  '), V.w / 2, midY - 14, 12.5, (st._newRecord && !st.hintUsed) ? FUEL : ACCENT, 'center', 'bold');
      ctx.restore();
    }
    var last = st.levelIndex >= LEVELS.length - 1;
    this._drawButton(V.overlayBtn, last ? '进入无尽星渊' : '下一关', true, true);
    this._drawButton(V.overlayShareBtn, '发给好友挑战', false, true);
    this._drawButton(V.overlayBtn2, '返回关卡列表', false, true);
  } else {
    ctx.save(); ctx.shadowColor = DANGER; ctx.shadowBlur = 0;
    this._text(st._failReason || '燃料耗尽', V.w / 2, midY - 108, 28, DANGER, 'center', 'bold');
    ctx.restore();
    var gpF = phys.goalProgress(st.grid, L);
    this._text(gpF.left + ' · ' + gpF.right, V.w / 2, midY - 64, 13.5, TEXT, 'center');
    this._drawButton(V.overlayBtn, '重开本关', true, true);
    this._drawButton(V.overlayFailBack, '返回关卡列表', false, true);
  }
};

Scene.prototype.render = function () {
  var c = this.screen && this.screen.canvas;
  if (this.ctx && this.ctx.setTransform && c && c.width > 0 && c.height > 0 && this.V.w > 0 && this.V.h > 0) {
    this.ctx.setTransform(c.width / this.V.w, 0, 0, c.height / this.V.h, 0, 0);
  }
  if (this.scene === 'title') this._drawTitle();
  else if (this.scene === 'menu') this._drawMenu();
  else this._drawGame();
  if (this.profileOpen) this._drawProfileModal();
};

module.exports = Scene;
