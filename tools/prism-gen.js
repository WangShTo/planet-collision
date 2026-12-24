// 棱镜版《星球碰撞》v0.2 关卡验证与筛选脚本
// 用法：node tools/prism-gen.js
'use strict';

const N = 4;
const ROCK = -1;
const PRISM_SLASH = -2; // '/' : (dx,dy) -> (-dy,-dx)
const PRISM_BACK  = -3; // '\' : (dx,dy) -> ( dy, dx)

const DIRS = {
  up:    [0, -1],
  down:  [0,  1],
  left:  [-1, 0],
  right: [1,  0]
};
const DIR_NAMES = ['up', 'down', 'left', 'right'];
const idx = (x, y) => y * N + x;

function reflect(cell, dx, dy) {
  if (cell === PRISM_SLASH) return [-dy, -dx];
  if (cell === PRISM_BACK)  return [dy, dx];
  return null;
}

/**
 * 单步移动规则（含惯性连合 + 棱镜90°反射 + 连续棱镜前瞻 + 防环路）
 * 返回 null 表示无法移动；否则返回 { grid, merges, bounces, landing, value, path }
 */
function applyMove(grid, x, y, dir) {
  const d0 = DIRS[dir];
  if (!d0) return null;
  const startVal = grid[idx(x, y)];
  if (!startVal || startVal < 0) return null;

  const gg = grid.slice();
  gg[idx(x, y)] = 0;

  let cx = x, cy = y;
  let dx = d0[0], dy = d0[1];
  let v = startVal;
  let moved = false;
  let merges = 0;
  let bounces = 0;
  const path = [[x, y]];
  const visited = new Set();

  for (let guard = 0; guard < 64; guard++) {
    const stateKey = `${cx},${cy},${dx},${dy},${v}`;
    if (visited.has(stateKey)) break;
    visited.add(stateKey);

    const nx = cx + dx, ny = cy + dy;
    if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;

    const occ = gg[idx(nx, ny)];

    if (occ === 0) {
      cx = nx; cy = ny; moved = true;
      path.push([cx, cy]);
      continue;
    }

    if (occ === v) {
      gg[idx(nx, ny)] = 0;
      v *= 2;
      merges++;
      cx = nx; cy = ny; moved = true;
      path.push([cx, cy]);
      continue;
    }

    if (occ === PRISM_SLASH || occ === PRISM_BACK) {
      // 前瞻穿透单个或连续多个棱镜，确认最终出口落在有效非棱镜格（空或同级）
      let px = nx, py = ny;
      let pdx = dx, pdy = dy;
      const chain = [];
      const localSeen = new Set();
      let exitOk = false;
      let ex = -1, ey = -1, exitOcc = 0;

      while (true) {
        const lk = `${px},${py},${pdx},${pdy}`;
        if (localSeen.has(lk)) break;
        localSeen.add(lk);

        const pCell = gg[idx(px, py)];
        const nd = reflect(pCell, pdx, pdy);
        if (!nd) break;
        chain.push([px, py]);
        pdx = nd[0]; pdy = nd[1];

        const qx = px + pdx, qy = py + pdy;
        if (qx < 0 || qx >= N || qy < 0 || qy >= N) break;
        const qOcc = gg[idx(qx, qy)];
        if (qOcc === PRISM_SLASH || qOcc === PRISM_BACK) {
          px = qx; py = qy;
          continue;
        }
        if (qOcc === 0 || qOcc === v) {
          // 防止走出棱镜直接跌入已访问完全相同状态
          const nextStateKey = `${qx},${qy},${pdx},${pdy},${qOcc === v ? v * 2 : v}`;
          if (!visited.has(nextStateKey)) {
            exitOk = true;
            ex = qx; ey = qy; exitOcc = qOcc;
          }
        }
        break;
      }

      if (!exitOk) break;

      for (const p of chain) {
        path.push(p);
        bounces++;
      }
      dx = pdx; dy = pdy;
      cx = ex; cy = ey;
      moved = true;
      if (exitOcc === v) {
        gg[idx(ex, ey)] = 0;
        v *= 2;
        merges++;
      }
      path.push([cx, cy]);
      continue;
    }

    // 陨石或异级星球，停下
    break;
  }

  if (!moved) return null;
  gg[idx(cx, cy)] = v;
  return { grid: gg, merges, bounces, landing: [cx, cy], value: v, path };
}

function maxTile(grid) {
  let m = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] > m) m = grid[i];
  return m;
}

/** BFS 求最短解 + 统计最优解特征（最大单步连合、最大单步折射、最优解条数） */
function solveDetailed(start, target, limit = 8, cap = 400000) {
  if (maxTile(start) >= target) {
    return { par: 0, path: [], maxChain: 0, maxBounce: 0, totalBounces: 0, optCount: 1, states: 0 };
  }

  const sk = start.join(',');
  const dist = new Map([[sk, 0]]);
  const parent = new Map();
  let fr = [start], fk = [sk];
  let bestDepth = -1;
  const winKeys = [];

  for (let depth = 1; depth <= limit; depth++) {
    const ng = [], nk = [];
    for (let i = 0; i < fr.length; i++) {
      const gg = fr[i], gk = fk[i];
      for (let yy = 0; yy < N; yy++) {
        for (let xx = 0; xx < N; xx++) {
          const val = gg[idx(xx, yy)];
          if (!val || val < 0) continue;
          for (const dir of DIR_NAMES) {
            const r = applyMove(gg, xx, yy, dir);
            if (!r) continue;
            const k = r.grid.join(',');
            const won = maxTile(r.grid) >= target;
            if (won) {
              if (bestDepth === -1) bestDepth = depth;
              if (!parent.has(k)) {
                parent.set(k, { prev: gk, mv: [xx, yy, dir], merges: r.merges, bounces: r.bounces, value: r.value });
                winKeys.push(k);
              }
              continue;
            }
            if (bestDepth !== -1) continue;
            if (dist.has(k)) continue;
            dist.set(k, depth);
            parent.set(k, { prev: gk, mv: [xx, yy, dir], merges: r.merges, bounces: r.bounces, value: r.value });
            ng.push(r.grid); nk.push(k);
          }
        }
      }
    }
    if (bestDepth !== -1) break;
    fr = ng; fk = nk;
    if (!fr.length) return { par: -1, states: dist.size, exhausted: true };
    if (dist.size > cap) return { par: -1, states: dist.size, capped: true };
  }

  if (bestDepth === -1) return { par: -1, states: dist.size, capped: true };

  // 在所有最短解里挑出「连合+折射最精彩」的一条展示，同时报告总解数
  let bestPath = null, bestScore = -1, bestStats = null;
  for (const wk of winKeys) {
    const seq = [];
    let cur = wk;
    let maxChain = 0, maxBounce = 0, totalBounces = 0, totalMerges = 0;
    while (parent.has(cur)) {
      const q = parent.get(cur);
      seq.push(q);
      if (q.merges > maxChain) maxChain = q.merges;
      if (q.bounces > maxBounce) maxBounce = q.bounces;
      totalBounces += q.bounces;
      totalMerges += q.merges;
      cur = q.prev;
    }
    seq.reverse();
    const score = maxChain * 100 + totalBounces * 30 + maxBounce * 20 + (seq[0].merges === 0 ? 15 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestPath = seq;
      bestStats = {
        maxChain, maxBounce, totalBounces, totalMerges,
        firstMoveSetup: seq[0].merges === 0
      };
    }
  }

  return {
    par: bestDepth,
    path: bestPath,
    optCount: winKeys.length,
    states: dist.size,
    ...bestStats
  };
}

function buildGrid(L) {
  const g = new Array(16).fill(0);
  for (const [x, y, v] of L.tiles) g[idx(x, y)] = v;
  for (const [x, y] of (L.rocks || [])) g[idx(x, y)] = ROCK;
  for (const [x, y, kind] of (L.prisms || [])) g[idx(x, y)] = kind === '/' ? PRISM_SLASH : PRISM_BACK;
  return g;
}

function printGrid(g) {
  for (let y = 0; y < N; y++) {
    let row = '  ';
    for (let x = 0; x < N; x++) {
      const v = g[idx(x, y)];
      const s = v === 0 ? '.' : v === ROCK ? '#' : v === PRISM_SLASH ? '/' : v === PRISM_BACK ? '\\' : String(v);
      row += s.padStart(3);
    }
    console.log(row);
  }
}

/* ============ 搜索工具：定向搜高趣味关卡 ============ */

let seed = 20261224;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function randInt(n) { return Math.floor(rand() * n); }
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function searchLevel(spec) {
  const {
    name, target, wantPar, tileVals, rockCount = 0, prismKinds = [],
    minChain = 2, minBounces = 0, requirePrismNecessary = false,
    requireRockNecessary = false, requireDecoyNecessary = false,
    requireFirstSetup = false, maxOptCount = 999, tries = 4000,
    earlyStop = 8, screenCap = 4500
  } = spec;

  let best = null, bestScore = -1, hits = 0;

  for (let t = 0; t < tries; t++) {
    const cells = shuffle([...Array(16).keys()]);
    let p = 0;
    const tiles = tileVals.map(v => {
      const c = cells[p++];
      return [c % 4, Math.floor(c / 4), v];
    });
    const rocks = [];
    for (let i = 0; i < rockCount; i++) {
      const c = cells[p++];
      rocks.push([c % 4, Math.floor(c / 4)]);
    }
    const prisms = prismKinds.map(kind => {
      const c = cells[p++];
      return [c % 4, Math.floor(c / 4), kind];
    });

    const L = { target, tiles, rocks, prisms };
    const g = buildGrid(L);
    const r = solveDetailed(g, target, wantPar, screenCap);
    if (r.par !== wantPar) continue;
    if (r.maxChain < minChain) continue;
    if (r.totalBounces < minBounces) continue;
    if (requireFirstSetup && !r.firstMoveSetup) continue;
    if (r.optCount > maxOptCount) continue;

    // 检查所有棱镜逐一变成陨石后是否严格变难或无解
    if (requirePrismNecessary && prisms.length > 0) {
      let allNecessary = true;
      for (let pi = 0; pi < prisms.length; pi++) {
        const g2 = g.slice();
        g2[idx(prisms[pi][0], prisms[pi][1])] = ROCK;
        const r2 = solveDetailed(g2, target, wantPar, screenCap);
        if (r2.par !== -1 && r2.par <= wantPar) { allNecessary = false; break; }
      }
      if (!allNecessary) continue;
    }

    // 检查所有陨石逐一清空后是否严格变难或无解
    if (requireRockNecessary && rocks.length > 0) {
      let allNecessary = true;
      for (let ri = 0; ri < rocks.length; ri++) {
        const g2 = g.slice();
        g2[idx(rocks[ri][0], rocks[ri][1])] = 0;
        const r2 = solveDetailed(g2, target, wantPar, screenCap);
        if (r2.par !== -1 && r2.par <= wantPar) { allNecessary = false; break; }
      }
      if (!allNecessary) continue;
    }

    // 检查垫脚石：终局棋盘上仍有残留废子，且初始盘删掉该废子后严格变难或无解
    if (requireDecoyNecessary) {
      let curG = g.slice();
      for (const s of r.path) curG = applyMove(curG, s.mv[0], s.mv[1], s.mv[2]).grid;
      const survivors = curG.filter(v => v > 0 && v < target);
      if (survivors.length === 0) continue;
      // 检查至少有一颗初始棋子删掉后严格变难或无解，同时不破坏总和 >= target
      const sum = tileVals.reduce((a, b) => a + b, 0);
      const excess = sum - target;
      let trueDecoy = false;
      for (let ti = 0; ti < tiles.length; ti++) {
        const tv = tiles[ti][2];
        if (tv > excess) continue;
        // 确保删掉它之后，如果原来就能合出 target，它不是必需数值来源（只需检查它的值等于某残留值，且删掉其余组合仍够凑出 target）
        if (!survivors.includes(tv)) continue;
        const g2 = g.slice();
        g2[idx(tiles[ti][0], tiles[ti][1])] = 0;
        const r2 = solveDetailed(g2, target, wantPar, screenCap);
        if (r2.par === -1 || r2.par > wantPar) { trueDecoy = true; break; }
      }
      if (!trueDecoy) continue;
    }

    const score = r.maxChain * 120 + r.maxBounce * 60 + r.totalBounces * 35 +
                  (r.firstMoveSetup ? 40 : 0) - r.optCount * 5;
    hits++;
    if (score > bestScore) {
      bestScore = score;
      best = { L, r, g };
    }
    if (hits >= earlyStop) break;
  }

  console.log(`\n=== ${name} (want par=${wantPar}, target=${target}, hits=${hits}) ===`);
  if (!best) {
    console.log('  未找到满足条件的关卡');
    return null;
  }
  const { L, r, g } = best;
  printGrid(g);
  console.log(`  par=${r.par} optCount=${r.optCount} maxChain=${r.maxChain} maxBounce=${r.maxBounce} totalBounces=${r.totalBounces} firstSetup=${r.firstMoveSetup}`);
  console.log('  tiles:', JSON.stringify(L.tiles));
  if (L.rocks.length) console.log('  rocks:', JSON.stringify(L.rocks));
  if (L.prisms.length) console.log('  prisms:', JSON.stringify(L.prisms));
  console.log('  path:', r.path.map(s => `(${s.mv[0]},${s.mv[1]}) ${s.mv[2]} [m=${s.merges},b=${s.bounces}->${s.value}]`).join(' -> '));
  return best;
}

if (require.main === module) {
  // 只补搜优化第 5 关（纯爽关无冗余石块）和第 9 关（真·棱镜+垫脚石，残局留1颗废子且不可删）
  searchLevel({
    name: '第 5 关 · 星河贯通（par=2 三连合，带1颗必要陨石）',
    target: 32, wantPar: 2, tileVals: [4, 4, 8, 16],
    rockCount: 1, prismKinds: [], minChain: 3, requireRockNecessary: true,
    requireFirstSetup: true, maxOptCount: 3, tries: 6000, earlyStop: 5, screenCap: 3500
  });
  searchLevel({
    name: '第 9 关 · 镜中借位（棱镜+真垫脚石，多1颗2）',
    target: 32, wantPar: 4, tileVals: [2, 2, 4, 8, 16, 2],
    rockCount: 0, prismKinds: ['/', '\\'], minChain: 2, minBounces: 2,
    requirePrismNecessary: true, requireDecoyNecessary: true, requireFirstSetup: true,
    maxOptCount: 6, tries: 8000, earlyStop: 5, screenCap: 4000
  });
  searchLevel({
    name: '第 9 关备选 · 镜中借位（棱镜+真垫脚石，多1颗2，par=3）',
    target: 32, wantPar: 3, tileVals: [2, 2, 4, 8, 16, 2],
    rockCount: 0, prismKinds: ['/', '\\'], minChain: 2, minBounces: 2,
    requirePrismNecessary: true, requireDecoyNecessary: true, requireFirstSetup: true,
    maxOptCount: 6, tries: 8000, earlyStop: 5, screenCap: 4000
  });
}

module.exports = { N, ROCK, PRISM_SLASH, PRISM_BACK, DIRS, DIR_NAMES, idx, reflect, applyMove, maxTile, solveDetailed, buildGrid };
