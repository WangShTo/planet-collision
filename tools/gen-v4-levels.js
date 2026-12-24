// 《星球碰撞》v0.4 关卡生成器：保留前 5 章 50 关，新增第 6-8 章（51-80 关，5×5/6×6/异形/环面/阻碍/新目标）+ 36 关每日/无尽精题池
// 用法：node tools/gen-v4-levels.js
'use strict';

const fs = require('fs');
const path = require('path');
const P = require('../starter/src/game/physics.js');
const prev = require('../starter/src/game/levels.js');

let seed = 2026122404;
function rnd() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = b[i]; b[i] = b[j]; b[j] = t;
  }
  return b;
}

const usedSigs = new Set();

function boardSig(L) {
  const b = P.buildBoardFromLevel(L);
  const g = P.getGoal(L);
  return `${b.cols}x${b.rows}|${L.wrap ? 1 : 0}|${JSON.stringify(g)}|${P.stateKey2D(b.grid, b.pads, b.frozen)}`;
}

function inspectSolution(L, sol) {
  const b = P.buildBoardFromLevel(L);
  let g = b.grid, p = b.pads, f = b.frozen;
  const opts = P.levelOpts(L);
  let maxMerges = 0, sumMerges = 0, bounces = 0, flips = 0, portals = 0;
  let boosts = 0, decays = 0, thaws = 0, stickies = 0, shatters = 0, shocks = 0, wraps = 0, evaps = 0;

  for (const mv of sol) {
    const r = P.computeMoveOnGrid(g, p, f, mv[0], mv[1], mv[2], opts);
    if (!r) return null;
    if (r.totalMerges > maxMerges) maxMerges = r.totalMerges;
    sumMerges += r.totalMerges;
    bounces += r.totalBounces;
    flips += r.totalFlips;
    portals += r.totalPortals;
    boosts += r.totalBoosts;
    decays += r.totalDecays;
    thaws += r.totalThaws;
    stickies += r.totalStickies;
    shatters += r.shatters.length;
    shocks += r.shockEvents.length;
    if (r.wrapped) wraps++;
    if (r.evaporated) evaps++;
    g = r.nextGrid; p = r.nextPads; f = r.nextFrozen;
  }
  if (!P.isGoalMet(g, L)) return null;
  return {
    par: sol.length, maxMerges, sumMerges, bounces, flips, portals,
    boosts, decays, thaws, stickies, shatters, shocks, wraps, evaps
  };
}

function solveExact(L, maxD, cap = 25000) {
  const b = P.buildBoardFromLevel(L);
  if (P.isGoalMet(b.grid, L)) return null;
  const sol = P.solveState(b.grid, b.pads, b.frozen, L, maxD, cap);
  if (!sol || sol.length === 0) return null;
  const stats = inspectSolution(L, sol);
  if (!stats) return null;
  return { sol, stats };
}

function verifySymmetries(L) {
  for (let sym = 1; sym < 8; sym++) {
    const t = P.transformLevel(L, sym);
    const st = inspectSolution(t, t.sol);
    if (!st || st.par !== L.par) {
      throw new Error(`对称变换校验失败 (${L.name}, sym=${sym})`);
    }
  }
}

function registerHandcrafted(L, maxD = 6) {
  const res = solveExact(L, maxD, 120000);
  if (!res) throw new Error(`手工关无解: ${L.name}`);
  L.par = res.sol.length;
  L.steps = L.par + 2;
  L.sol = res.sol;
  verifySymmetries(L);
  usedSigs.add(boardSig(L));
  return { L, stats: res.stats };
}

const SHAPES = {
  cross5: [[0,0],[4,0],[0,4],[4,4]],
  ring5: [[2,2]],
  island5: [[2,0],[2,1],[2,2],[2,3],[2,4]],
  diag5: [[0,0],[1,0],[3,4],[4,4]],
  notch5: [[0,0],[4,0],[2,4]],
  island6: [[2,0],[2,1],[2,2],[2,3],[2,4],[2,5]],
  star6: [[0,0],[5,0],[0,5],[5,5],[2,2],[3,3]],
  cross6: [[0,0],[1,0],[4,0],[5,0],[0,5],[1,5],[4,5],[5,5]]
};

function searchLevel(spec) {
  const {
    chapter, name, hint, badge, size = 5, voids = [], wrap = false, shockThreshold,
    goalType = 'merge', target = 32, twinCount = 2,
    tileVals, frozenIdx = [], rockCount = 0, crackCount = 0,
    prismKinds = [], flipKinds = [], portalPairs = [],
    boostCount = 0, decayCount = 0, stickyCount = 0,
    minPar = 2, maxPar = 4,
    minMerges = 2, minThaws = 0, minDecays = 0, minStickies = 0,
    minBounces = 0, minFlips = 0, minPortals = 0, minBoosts = 0,
    minShatters = 0, minShocks = 0, minWraps = 0,
    reqFrozenNec = false, reqDecayNec = false, reqStickyNec = false,
    reqWrapNec = false, reqPortalNec = false,
    islandPortalSplit = false,
    tries = size >= 6 ? 2000 : 3500, cap = size >= 6 ? 1500 : 2200, earlyHits = 2
  } = spec;

  const voidSet = new Set(voids.map(v => `${v[0]},${v[1]}`));
  const allCells = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!voidSet.has(`${x},${y}`)) allCells.push([x, y]);
    }
  }
  const leftCells = allCells.filter(([x]) => x < Math.floor(size / 2));
  const rightCells = allCells.filter(([x]) => x > Math.floor(size / 2));

  let best = null, bestScore = -1, hits = 0;

  for (let t = 0; t < tries; t++) {
    // 轨道聚拢采样：每轮随机选 2-3 条主行/主列，让大部分元素落到可产生连锁交互的轨道上，大幅提升大盘成题率与爽感
    const rowsIdx = shuffle([...Array(size).keys()]).slice(0, Math.min(size, size >= 6 ? 3 : 3));
    const colsIdx = shuffle([...Array(size).keys()]).slice(0, Math.min(size, size >= 6 ? 3 : 3));
    const rowSet = new Set(rowsIdx);
    const colSet = new Set(colsIdx);
    const trackCells = allCells.filter(([x, y]) => rowSet.has(y) || colSet.has(x));
    const offCells = allCells.filter(([x, y]) => !rowSet.has(y) && !colSet.has(x));
    const orderedCells = [...shuffle(trackCells), ...shuffle(offCells)];

    const used = new Set();
    const takeFrom = (pool) => {
      for (const c of pool) {
        const k = `${c[0]},${c[1]}`;
        if (!used.has(k)) { used.add(k); return c; }
      }
      return null;
    };

    const portals = [];
    let okLayout = true;
    for (const id of portalPairs) {
      let c1, c2;
      if (islandPortalSplit && leftCells.length && rightCells.length) {
        c1 = takeFrom(shuffle(leftCells));
        c2 = takeFrom(shuffle(rightCells));
      } else {
        c1 = takeFrom(orderedCells);
        c2 = takeFrom(orderedCells);
      }
      if (!c1 || !c2) { okLayout = false; break; }
      portals.push([c1[0], c1[1], id], [c2[0], c2[1], id]);
    }
    if (!okLayout) continue;

    // 破晶清台模式：将脆性晶石成簇摆在 1~2 个爆炸焦点四周，确保冲击波能爽快清台
    const cracks = [];
    if (crackCount > 0 && goalType === 'shatter') {
      const focalPool = shuffle(allCells.filter(([x, y]) => x > 0 && x < size - 1 && y > 0 && y < size - 1 && !used.has(`${x},${y}`)));
      const dirs4 = [[0,-1],[1,0],[0,1],[-1,0]];
      for (const fCell of focalPool) {
        if (cracks.length >= crackCount) break;
        const neigh = shuffle(dirs4).map(([dx, dy]) => [fCell[0] + dx, fCell[1] + dy])
          .filter(([nx, ny]) => nx >= 0 && nx < size && ny >= 0 && ny < size && !voidSet.has(`${nx},${ny}`) && !used.has(`${nx},${ny}`));
        const want = Math.min(crackCount - cracks.length, neigh.length, 3);
        for (let i = 0; i < want; i++) {
          const nc = neigh[i];
          used.add(`${nc[0]},${nc[1]}`);
          cracks.push(nc);
        }
      }
      if (cracks.length < crackCount) continue;
    }

    const rest = orderedCells.filter(c => !used.has(`${c[0]},${c[1]}`));
    const extraCracks = goalType === 'shatter' ? 0 : crackCount;
    const needTotal = tileVals.length + rockCount + extraCracks + prismKinds.length + flipKinds.length;
    if (rest.length < needTotal) continue;

    let p = 0;
    const tiles = tileVals.map(v => { const c = rest[p++]; return [c[0], c[1], v]; });
    const frozen = frozenIdx.map(i => [tiles[i][0], tiles[i][1]]);
    const rocks = [];
    for (let i = 0; i < rockCount; i++) rocks.push(rest[p++]);
    for (let i = 0; i < extraCracks; i++) cracks.push(rest[p++]);
    const prisms = prismKinds.map(k => { const c = rest[p++]; return [c[0], c[1], k]; });
    const flips = flipKinds.map(k => { const c = rest[p++]; return [c[0], c[1], k]; });

    const emptyRest = rest.slice(p);
    if (emptyRest.length < boostCount + decayCount + stickyCount) continue;
    let pp = 0;
    const pads = [];
    for (let i = 0; i < boostCount; i++) pads.push(emptyRest[pp++]);
    const decays = [];
    for (let i = 0; i < decayCount; i++) decays.push(emptyRest[pp++]);
    const stickies = [];
    for (let i = 0; i < stickyCount; i++) stickies.push(emptyRest[pp++]);

    let goal;
    if (goalType === 'dock') {
      const dockCell = stickies.length ? stickies[0] : emptyRest[pp];
      if (!dockCell) continue;
      if (tiles.some(tl => tl[0] === dockCell[0] && tl[1] === dockCell[1] && tl[2] === target)) continue;
      goal = { type: 'dock', val: target, x: dockCell[0], y: dockCell[1] };
    } else if (goalType === 'twin') {
      goal = { type: 'twin', val: target, count: twinCount };
    } else if (goalType === 'shatter') {
      goal = { type: 'shatter' };
    } else {
      goal = { type: 'merge', val: target };
    }

    const L = { size, name, hint, target: goalType === 'shatter' ? 0 : target, goal, tiles };
    if (chapter !== undefined) L.chapter = chapter;
    if (badge) L.badge = badge;
    if (voids.length) L.voids = voids;
    if (wrap) L.wrap = true;
    if (shockThreshold) L.shockThreshold = shockThreshold;
    if (rocks.length) L.rocks = rocks;
    if (cracks.length) L.cracks = cracks;
    if (prisms.length) L.prisms = prisms;
    if (flips.length) L.flips = flips;
    if (portals.length) L.portals = portals;
    if (pads.length) L.pads = pads;
    if (decays.length) L.decays = decays;
    if (stickies.length) L.stickies = stickies;
    if (frozen.length) L.frozen = frozen;

    const sig = boardSig(L);
    if (usedSigs.has(sig)) continue;

    // 1) 快速初筛
    const fast = solveExact(L, maxPar, cap);
    if (!fast) continue;
    const st0 = fast.stats;
    if (st0.par < minPar || st0.par > maxPar) continue;
    if (st0.maxMerges < minMerges) continue;
    if (st0.thaws < minThaws) continue;
    if (st0.decays < minDecays) continue;
    if (st0.stickies < minStickies) continue;
    if (st0.bounces < minBounces) continue;
    if (st0.flips < minFlips) continue;
    if (st0.portals < minPortals) continue;
    if (st0.boosts < minBoosts) continue;
    if (st0.shatters < minShatters) continue;
    if (st0.shocks < minShocks) continue;
    if (st0.wraps < minWraps) continue;

    // 2) 全量精确复核（确保没有更短路径漏掉）
    const exact = solveExact(L, st0.par, 40000);
    if (!exact || exact.stats.par < minPar) continue;
    const st = exact.stats;
    if (st.maxMerges < minMerges || st.thaws < minThaws || st.decays < minDecays || st.stickies < minStickies) continue;
    if (st.bounces < minBounces || st.flips < minFlips || st.portals < minPortals || st.boosts < minBoosts) continue;
    if (st.shatters < minShatters || st.shocks < minShocks || st.wraps < minWraps) continue;

    // 3) 必要性检验
    if (reqDecayNec && decays.length) {
      const noD = Object.assign({}, L); delete noD.decays;
      const alt = solveExact(noD, st.par, 3000);
      if (alt && alt.stats.par <= st.par) continue;
    }
    if (reqStickyNec && stickies.length) {
      const noS = Object.assign({}, L); delete noS.stickies;
      const alt = solveExact(noS, st.par, 3000);
      if (alt && alt.stats.par <= st.par) continue;
    }
    if (reqWrapNec && wrap) {
      const noW = Object.assign({}, L, { wrap: false });
      const alt = solveExact(noW, st.par, 3000);
      if (alt && alt.stats.par <= st.par) continue;
    }
    if (reqPortalNec && portals.length) {
      const noP = Object.assign({}, L); delete noP.portals;
      const alt = solveExact(noP, st.par, 3000);
      if (alt && alt.stats.par <= st.par) continue;
    }
    if (reqFrozenNec && frozen.length) {
      const noF = Object.assign({}, L); delete noF.frozen;
      const alt = solveExact(noF, st.par - 1, 2500);
      if (!alt && st.thaws === 0) continue;
    }

    const score = st.maxMerges * 10 + st.sumMerges * 3 + st.thaws * 6 + st.decays * 8
      + st.stickies * 6 + st.bounces * 4 + st.portals * 5 + st.wraps * 8 + st.shatters * 4 + st.par * 3;
    hits++;
    if (score > bestScore) {
      bestScore = score;
      L.par = st.par;
      L.steps = st.par + 2;
      L.sol = exact.sol;
      best = { L, stats: st };
    }
    if (hits >= earlyHits) break;
  }

  if (!best) throw new Error(`搜索失败: ${name}`);
  verifySymmetries(best.L);
  usedSigs.add(boardSig(best.L));
  return best;
}

for (const lv of prev.LEVELS) usedSigs.add(boardSig(lv));

const newLevels = [];
const pushRes = (res) => {
  newLevels.push(res.L);
  const s = res.stats;
  console.log(`  [OK] ${res.L.name} (${res.L.size}x${res.L.size}${res.L.wrap ? ' 环面' : ''}${res.L.voids ? ' 异形' : ''}) | ${P.goalShortLabel(res.L)} | par=${s.par} | m=${s.maxMerges} thaw=${s.thaws} dec=${s.decays} stk=${s.stickies} wrap=${s.wraps} shat=${s.shatters}`);
};

console.log('=== 生成第 6 章 · 冰封衰变 (51-60, 5×5) ===');
pushRes(registerHandcrafted({
  chapter: 5, size: 5, name: '第 51 关 · 冰封初遇',
  hint: '冰封星推不动，攒出同级星撞碎冰壳连合！',
  target: 16, goal: { type: 'merge', val: 16 },
  rocks: [[0,3]],
  tiles: [[0,0,2],[1,2,2],[3,2,4],[4,2,8]],
  frozen: [[3,2]]
}));
pushRes(searchLevel({
  chapter: 5, size: 5, name: '第 52 关 · 破冰顺序',
  hint: '两颗冰封星卡住局面，先合小星再破冰连吃',
  target: 32, tileVals: [2,2,4,8,16], frozenIdx: [2,3],
  rockCount: 2, minPar: 3, maxPar: 4, minMerges: 2, minThaws: 2, reqFrozenNec: true
}));
pushRes(registerHandcrafted({
  chapter: 5, size: 5, name: '第 53 关 · 衰变借阶',
  hint: '滑过 ÷2 数值减半，故意把 8 降成 4 去吃同级星！',
  target: 16, goal: { type: 'merge', val: 16 },
  rocks: [[0,3]], decays: [[1,2]],
  tiles: [[0,0,8],[3,2,4],[4,2,8]]
}));
pushRes(searchLevel({
  chapter: 5, size: 5, name: '第 54 关 · 折光降维',
  hint: '借助棱镜与 ÷2 裂隙精准凑齐同级连合',
  target: 32, tileVals: [4,4,8,16,16], prismKinds: ['/','\\'], decayCount: 1, rockCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minDecays: 1, minBounces: 1, reqDecayNec: true
}));
pushRes(registerHandcrafted({
  chapter: 5, size: 5, badge: '爽关', name: '第 55 关 · 震冰连环',
  hint: '二连合触发冲击波震碎冰壳，再趁势合出 32！',
  target: 32, goal: { type: 'merge', val: 32 },
  rocks: [[0,3],[3,2],[2,0]],
  tiles: [[0,0,2],[1,2,2],[2,2,4],[2,3,8],[2,1,16]],
  frozen: [[2,3]]
}));
pushRes(searchLevel({
  chapter: 5, size: 5, name: '第 56 关 · 双子初遇',
  hint: '同时保住两颗 16，千万别错手把它们撞在一起！',
  goalType: 'twin', target: 16, twinCount: 2,
  tileVals: [4,4,8,8,8], frozenIdx: [3], rockCount: 2,
  minPar: 2, maxPar: 4, minMerges: 1, minThaws: 1
}));
pushRes(searchLevel({
  chapter: 5, size: 5, name: '第 57 关 · 冰隙折冲',
  hint: '先借 ÷2 降阶破冰，别让 2 踩上裂隙蒸发',
  target: 32, tileVals: [4,8,8,16,16], frozenIdx: [2], decayCount: 2, rockCount: 1, prismKinds: ['/'],
  minPar: 2, maxPar: 4, minMerges: 2, minDecays: 1, minThaws: 1, reqDecayNec: true
}));
pushRes(searchLevel({
  chapter: 5, size: 5, name: '第 58 关 · 霜镜双星',
  hint: '翻转棱镜分流两条星轨，各自攒出一颗 32',
  goalType: 'twin', target: 32, twinCount: 2,
  tileVals: [8,8,16,16,16], frozenIdx: [2,3], flipKinds: ['/'], rockCount: 1,
  minPar: 2, maxPar: 4, minMerges: 1, minThaws: 1
}));
pushRes(searchLevel({
  chapter: 5, size: 5, name: '第 59 关 · 寒洞裂隙',
  hint: '穿虫洞绕开衰变陷阱，精准撞碎冰封星',
  target: 64, tileVals: [4,4,8,16,32], frozenIdx: [2,4], portalPairs: ['A'], decayCount: 1, rockCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minThaws: 1, minPortals: 1, reqPortalNec: true
}));
pushRes(searchLevel({
  chapter: 5, size: 5, badge: '爽关', name: '第 60 关 · 霜星满贯',
  hint: '×2 跃迁 + ÷2 借阶 + 破冰三连合直破 64！',
  target: 64, tileVals: [4,8,16,16,32], frozenIdx: [3], boostCount: 1, decayCount: 1, prismKinds: ['/','\\'],
  minPar: 2, maxPar: 3, minMerges: 2, minThaws: 1, minDecays: 1, reqDecayNec: true
}));

console.log('=== 生成第 7 章 · 泥沼归位 (61-70, 5×5 与异形盘) ===');
pushRes(registerHandcrafted({
  chapter: 6, size: 5, name: '第 61 关 · 泥沼刹车',
  hint: '滑入泥沼立刻急停！借它在星标格精准停放 16',
  target: 16, goal: { type: 'dock', val: 16, x: 2, y: 2 },
  rocks: [[0,3]], stickies: [[2,2]],
  tiles: [[0,0,2],[0,2,2],[1,2,4],[2,2,8]]
}));
pushRes(searchLevel({
  chapter: 6, size: 5, name: '第 62 关 · 星标折光',
  hint: '先折射连合，再踩泥沼稳稳刹在星标位',
  goalType: 'dock', target: 16, tileVals: [2,2,4,8],
  prismKinds: ['/'], stickyCount: 2, rockCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minStickies: 1, reqStickyNec: true
}));
pushRes(searchLevel({
  chapter: 6, size: 5, voids: SHAPES.cross5, name: '第 63 关 · 十字星廊',
  hint: '四角已化作虚空，在十字走廊中规划刹车点',
  goalType: 'dock', target: 32, tileVals: [4,4,8,16],
  stickyCount: 2, rockCount: 1, prismKinds: ['\\'],
  minPar: 2, maxPar: 4, minMerges: 2, minStickies: 1, reqStickyNec: true
}));
pushRes(registerHandcrafted({
  chapter: 6, size: 5, name: '第 64 关 · 破晶初遇',
  hint: '目标不再是大数字：攒出二连合，一记冲击波清碎全部晶石！',
  target: 0, goal: { type: 'shatter' },
  rocks: [[0,3]], cracks: [[2,1],[3,2],[2,3]],
  tiles: [[0,0,2],[1,2,2],[2,2,4]]
}));
pushRes(searchLevel({
  chapter: 6, size: 5, voids: SHAPES.ring5, badge: '爽关', name: '第 65 关 · 回字震晶',
  hint: '中空回字棋盘，借连合冲击波连锁炸碎全部晶石！',
  goalType: 'shatter', target: 0, tileVals: [2,2,4,4,8],
  crackCount: 3, prismKinds: ['/'],
  minPar: 2, maxPar: 3, minMerges: 2, minShatters: 3, minShocks: 1
}));
pushRes(searchLevel({
  chapter: 6, size: 5, voids: SHAPES.notch5, name: '第 66 关 · 泥沼折返',
  hint: '泥沼既会卡断惯性，也是最稳的星标刹车板',
  goalType: 'dock', target: 32, tileVals: [4,4,8,16],
  stickyCount: 2, flipKinds: ['/'], rockCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minStickies: 1, reqStickyNec: true
}));
pushRes(searchLevel({
  chapter: 6, size: 5, voids: SHAPES.island5, name: '第 67 关 · 双岛星桥',
  hint: '中央虚空裂谷隔断星域，靠虫洞跨岛凑齐双子 16',
  goalType: 'twin', target: 16, twinCount: 2,
  tileVals: [4,4,8,8,8], portalPairs: ['A'], islandPortalSplit: true, stickyCount: 1,
  minPar: 2, maxPar: 4, minMerges: 1, minPortals: 1, reqPortalNec: true
}));
pushRes(searchLevel({
  chapter: 6, size: 5, voids: SHAPES.diag5, name: '第 68 关 · 冰沼星标',
  hint: '破冰后再踩泥沼精准停靠星标格',
  goalType: 'dock', target: 32, tileVals: [4,4,8,16], frozenIdx: [2],
  stickyCount: 2, rockCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minThaws: 1, minStickies: 1, reqStickyNec: true
}));
pushRes(searchLevel({
  chapter: 6, size: 5, voids: SHAPES.cross5, name: '第 69 关 · 虚空清晶',
  hint: '在十字星廊中借冲击波与冰封联动炸碎全部晶石',
  goalType: 'shatter', target: 0, tileVals: [2,2,4,8,8], frozenIdx: [2],
  crackCount: 3, stickyCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minShatters: 3, minThaws: 1
}));
pushRes(searchLevel({
  chapter: 6, size: 5, voids: SHAPES.cross5, badge: '爽关', name: '第 70 关 · 星标满贯',
  hint: '×2 跃迁 + 双镜折光 + 泥沼精准急停 64！',
  goalType: 'dock', target: 64, tileVals: [4,4,8,16,16],
  prismKinds: ['/','\\'], boostCount: 1, stickyCount: 2,
  minPar: 2, maxPar: 4, minMerges: 2, minStickies: 1, minBoosts: 1, reqStickyNec: true, earlyHits: 1
}));

console.log('=== 生成第 8 章 · 星渊终局 (71-80, 6×6 + 异形双岛 + 环面穿墙) ===');
pushRes(searchLevel({
  chapter: 7, size: 6, name: '第 71 关 · 初入六阶',
  hint: '6×6 广域星图，长线折光破冰直冲 64！',
  target: 64, tileVals: [4,4,8,16,32], frozenIdx: [3],
  prismKinds: ['/','\\'], rockCount: 2, boostCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minThaws: 1, minBounces: 1
}));
pushRes(registerHandcrafted({
  chapter: 7, size: 5, wrap: true, name: '第 72 关 · 环面初遇',
  hint: '本关四周无墙！从右边界穿出，直接从左边界杀回连合！',
  target: 16, goal: { type: 'merge', val: 16 },
  rocks: [[2,2],[3,3]],
  tiles: [[3,0,2],[4,2,2],[0,2,4],[1,2,8]]
}));
pushRes(searchLevel({
  chapter: 7, size: 5, wrap: true, name: '第 73 关 · 环面归位',
  hint: '跨边界绕行后借泥沼精准刹在星标格',
  goalType: 'dock', target: 32, tileVals: [4,4,8,16],
  rockCount: 2, stickyCount: 1,
  minPar: 2, maxPar: 4, minMerges: 2, minWraps: 1, minStickies: 1, reqWrapNec: true, reqStickyNec: true
}));
pushRes(searchLevel({
  chapter: 7, size: 6, name: '第 74 关 · 六阶双子',
  hint: '在 6×6 棋盘分流破冰，同时保住两颗 32',
  goalType: 'twin', target: 32, twinCount: 2,
  tileVals: [8,8,16,16,16], frozenIdx: [2,4], rockCount: 3, decayCount: 1, prismKinds: ['/'],
  minPar: 2, maxPar: 4, minMerges: 1, minThaws: 1
}));
pushRes(searchLevel({
  chapter: 7, size: 6, wrap: true, badge: '爽关', name: '第 75 关 · 环面弹球',
  hint: '6×6 环面星域，跨边界接棱镜一杆多连！',
  target: 64, tileVals: [4,4,8,16,32],
  prismKinds: ['/','\\'], rockCount: 3,
  minPar: 2, maxPar: 3, minMerges: 2, minWraps: 1, reqWrapNec: true
}));
pushRes(registerHandcrafted({
  chapter: 7, size: 6, voids: SHAPES.star6, name: '第 76 关 · 星环破晶',
  hint: '先震碎上方三晶打通光路，再借双棱镜二波清台！',
  target: 0, goal: { type: 'shatter' },
  rocks: [[1,2]],
  cracks: [[3,0],[4,1],[3,2],[2,4],[3,5]],
  prisms: [[5,1,'\\'],[5,4,'/']],
  tiles: [[1,0,2],[0,1,2],[2,1,4],[5,3,8],[4,4,16]]
}));
pushRes(searchLevel({
  chapter: 7, size: 6, voids: SHAPES.island6, name: '第 77 关 · 裂谷双岛',
  hint: '6×6 双岛大裂谷，双对虫洞接力精准归位 32',
  goalType: 'dock', target: 32, tileVals: [4,4,8,16],
  portalPairs: ['A','B'], islandPortalSplit: true, stickyCount: 2, rockCount: 2,
  minPar: 2, maxPar: 4, minMerges: 2, minPortals: 1, reqPortalNec: true, earlyHits: 1
}));
pushRes(searchLevel({
  chapter: 7, size: 6, name: '第 78 关 · 衰变矩阵',
  hint: '÷2 降阶、×2 跃迁与泥沼交织，步步算尽',
  target: 64, tileVals: [8,8,16,32,32],
  decayCount: 2, boostCount: 1, flipKinds: ['/'], stickyCount: 1, rockCount: 2,
  minPar: 2, maxPar: 4, minMerges: 2, minDecays: 1, reqDecayNec: true, earlyHits: 1
}));
pushRes(searchLevel({
  chapter: 7, size: 6, wrap: true, name: '第 79 关 · 环面双子',
  hint: '无墙星域里穿界破冰，稳稳攒出两颗 64',
  goalType: 'twin', target: 64, twinCount: 2,
  tileVals: [16,16,32,32,32], frozenIdx: [2], rockCount: 3,
  minPar: 2, maxPar: 4, minMerges: 1, minWraps: 1, minThaws: 1, reqWrapNec: true, earlyHits: 1
}));
pushRes(searchLevel({
  chapter: 7, size: 6, voids: SHAPES.cross6, badge: '爽关', name: '第 80 关 · 星渊终章',
  hint: '6×6 终局星图：破冰、穿洞、跃迁、泥沼定格 128！',
  goalType: 'dock', target: 128, tileVals: [8,8,16,32,32], frozenIdx: [2],
  portalPairs: ['A'], boostCount: 1, stickyCount: 2, prismKinds: ['/'], rockCount: 2,
  minPar: 2, maxPar: 4, minMerges: 2, minThaws: 1, minBoosts: 1, minStickies: 1, reqStickyNec: true, earlyHits: 1
}));

console.log('=== 生成 36 关每日星图 & 无尽深层精题池 (DAILY_POOL) ===');
const dailyPool = [];
const dailySpecs = [
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 5, name: `星图·霜轨 ${i+1}`, hint: '破冰与折光联动，规划最优步数',
    target: 32, tileVals: [2,2,4,8,16], frozenIdx: [2], prismKinds: ['/','\\'], rockCount: 2,
    minPar: 3, maxPar: 4, minMerges: 2, minThaws: 1, earlyHits: 1
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 5, name: `星图·归位 ${i+1}`, hint: '借泥沼与陨石在星标格精准停放目标星',
    goalType: 'dock', target: 32, tileVals: [4,4,8,16], stickyCount: 2, prismKinds: ['/'], rockCount: 1,
    minPar: 2, maxPar: 4, minMerges: 2, minStickies: 1, reqStickyNec: true, earlyHits: 1
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 5, voids: i % 2 === 0 ? SHAPES.cross5 : SHAPES.ring5,
    name: `星图·双子 ${i+1}`, hint: '在异形星盘中分流控位，同时保留两颗目标星',
    goalType: 'twin', target: 32, twinCount: 2, tileVals: [8,8,16,16,16], frozenIdx: [2], rockCount: 1,
    minPar: 2, maxPar: 4, minMerges: 1, minThaws: 1, earlyHits: 1
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 5, name: `星图·衰变 ${i+1}`, hint: '巧用 ÷2 裂隙降阶破局',
    target: 32, tileVals: [4,8,8,16,16], decayCount: 1, rockCount: 2, prismKinds: ['/'],
    minPar: 2, maxPar: 4, minMerges: 2, minDecays: 1, reqDecayNec: true, earlyHits: 1
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 5, voids: i % 2 === 0 ? SHAPES.diag5 : SHAPES.notch5,
    name: `星图·破晶 ${i+1}`, hint: '连续触发冲击波清碎场上全部晶石',
    goalType: 'shatter', target: 0, tileVals: [2,2,4,4,8], crackCount: 3, rockCount: 1,
    minPar: 2, maxPar: 4, minMerges: 2, minShatters: 3, minShocks: 1, earlyHits: 1
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 5, wrap: true, name: `星图·环面 ${i+1}`, hint: '无墙环面边界，利用穿界惯性省出步数',
    target: 32, tileVals: [2,2,4,8,16], rockCount: 2, prismKinds: ['/'],
    minPar: 2, maxPar: 4, minMerges: 2, minWraps: 1, reqWrapNec: true, earlyHits: 1
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 6, voids: i % 2 === 0 ? SHAPES.star6 : [],
    name: `星渊·六阶 ${i+1}`, hint: '6×6 纵深棋盘，破冰折光一气呵成',
    target: 64, tileVals: [4,4,8,16,32], frozenIdx: [2], prismKinds: ['/','\\'], rockCount: 3,
    minPar: 2, maxPar: 4, minMerges: 2, minThaws: 1, earlyHits: 1
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    size: 6, voids: SHAPES.island6,
    name: `星渊·双岛 ${i+1}`, hint: '跨越 6×6 虚空裂谷，借虫洞与泥沼精准归位',
    goalType: 'dock', target: 32, tileVals: [4,4,8,16], portalPairs: ['A'], islandPortalSplit: true, stickyCount: 1, rockCount: 2,
    minPar: 2, maxPar: 4, minMerges: 2, minPortals: 1, reqPortalNec: true, earlyHits: 1
  })),
  ...Array.from({ length: 2 }, (_, i) => ({
    size: 6, wrap: true,
    name: `星渊·无界 ${i+1}`, hint: '6×6 无墙环面星域，跨界连合破局',
    target: 64, tileVals: [4,4,8,16,32], rockCount: 3, stickyCount: 1,
    minPar: 2, maxPar: 4, minMerges: 2, minWraps: 1, reqWrapNec: true, earlyHits: 1
  })),
  ...Array.from({ length: 2 }, (_, i) => ({
    size: 6, shockThreshold: 1, voids: SHAPES.cross6,
    name: `星渊·震荡 ${i+1}`, hint: '强力冲击词缀：单次合并即释放冲击波清碎全晶！',
    goalType: 'shatter', target: 0, tileVals: [2,2,4,4,8], crackCount: 3, rockCount: 2,
    minPar: 2, maxPar: 4, minMerges: 1, minShatters: 3, minShocks: 1, earlyHits: 1
  }))
];

for (const sp of dailySpecs) {
  const res = searchLevel(sp);
  dailyPool.push(res.L);
  const s = res.stats;
  console.log(`  [DAILY ${dailyPool.length}/36] ${res.L.name} (${res.L.size}x${res.L.size}${res.L.wrap ? ' 环面' : ''}) | ${P.goalShortLabel(res.L)} | par=${s.par}`);
}

const CHAPTERS = [
  ...prev.CHAPTERS,
  {
    title: '第 6 章 · 冰封衰变',
    sub: '5×5 扩盘 · 冰封星 · ÷2 衰变 · 双子共存',
    color: '#38BDF8',
    start: 50,
    count: 10
  },
  {
    title: '第 7 章 · 泥沼归位',
    sub: '5×5 异形虚空 · 黏滞泥沼 · 精准归位 · 破晶清台',
    color: '#34D399',
    start: 60,
    count: 10
  },
  {
    title: '第 8 章 · 星渊终局',
    sub: '6×6 大盘 · 环面穿墙 · 双岛裂谷 · 全机制混搭',
    color: '#F472B6',
    start: 70,
    count: 10
  }
];

const ALL_LEVELS = [...prev.LEVELS, ...newLevels];

const outPath = path.join(__dirname, '..', 'prototype', 'levels.js');
const content =
`// 自动生成并由 tools/audit-levels.js 校验的 8 章 80 关主线 + 36 关每日/无尽大盘精题池（v0.4）
// 重新生成：node tools/gen-v4-levels.js
(function (root) {
  root.CHAPTERS = ${JSON.stringify(CHAPTERS, null, 2)};
  root.LEVELS = [
${ALL_LEVELS.map(l => '    ' + JSON.stringify(l)).join(',\n')}
  ];
  root.DAILY_POOL = [
${dailyPool.map(l => '    ' + JSON.stringify(l)).join(',\n')}
  ];
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
`;

fs.writeFileSync(outPath, content, 'utf8');
console.log(`\n完成！已写出 ${ALL_LEVELS.length} 关主线 + ${dailyPool.length} 关每日/无尽精题池 -> ${outPath} (${(Buffer.byteLength(content)/1024).toFixed(1)} KB)`);
