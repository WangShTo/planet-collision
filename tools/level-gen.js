// 关卡生成器：随机布局 + BFS 求 par，筛出有难度且不平凡的关卡。
// 用法：node tools/level-gen.js
const fs = require('fs');

const N = 4;
const DIRS = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
const idx = (x, y) => y * N + x;

function applyMove(grid, x, y, dir) {
  const d = DIRS[dir];
  const v = grid[idx(x, y)];
  if (!v) return null;
  let cx = x, cy = y, moved = false;
  while (true) {
    const nx = cx + d[0], ny = cy + d[1];
    if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;
    const o = grid[idx(nx, ny)];
    if (o === 0) { cx = nx; cy = ny; moved = true; continue; }
    if (o === v) {
      const g = grid.slice();
      g[idx(x, y)] = 0;
      g[idx(nx, ny)] = v * 2;
      return { grid: g, merge: true };
    }
    break;
  }
  if (!moved) return null;
  const g = grid.slice();
  g[idx(x, y)] = 0;
  g[idx(cx, cy)] = v;
  return { grid: g, merge: false };
}

const maxTile = g => { let m = 0; for (const v of g) if (v > m) m = v; return m; };

/** 返回 { par, path, states }；找不到返回 { par: -1 } */
function solve(start, target, limit, stateCap) {
  if (maxTile(start) >= target) return { par: 0, path: [], states: 0 };

  const startKey = start.join(',');
  const seen = new Set([startKey]);
  const parent = new Map();
  let frontier = [start], frontierKeys = [startKey];

  for (let depth = 1; depth <= limit; depth++) {
    const ng = [], nk = [];
    for (let fi = 0; fi < frontier.length; fi++) {
      const g = frontier[fi], gk = frontierKeys[fi];
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (!g[idx(x, y)]) continue;
          for (const dir of Object.keys(DIRS)) {
            const r = applyMove(g, x, y, dir);
            if (!r) continue;
            const k = r.grid.join(',');
            if (seen.has(k)) continue;
            seen.add(k);
            parent.set(k, { prev: gk, move: { x, y, dir } });
            if (maxTile(r.grid) >= target) {
              const path = [];
              let cur = k;
              while (parent.has(cur)) {
                const p = parent.get(cur);
                path.push(p.move);
                cur = p.prev;
                if (path.length > 40) break;
              }
              path.reverse();
              return { par: depth, path, states: seen.size };
            }
            ng.push(r.grid); nk.push(k);
          }
        }
      }
    }
    frontier = ng; frontierKeys = nk;
    if (!frontier.length) return { par: -1, states: seen.size };
    if (seen.size > stateCap) return { par: -1, tooBig: true, states: seen.size };
  }
  return { par: -1, states: seen.size };
}

/** 把 target 拆成 count 个 2 的幂，和恰好等于 target */
function partition(target, count) {
  const arr = [target];
  let guard = 0;
  while (arr.length < count && guard++ < 60) {
    const cand = [];
    for (let i = 0; i < arr.length; i++) if (arr[i] > 2) cand.push(i);
    if (!cand.length) break;
    const k = cand[Math.floor(Math.random() * cand.length)];
    const v = arr[k];
    arr.splice(k, 1, v / 2, v / 2);
  }
  return arr;
}

function randInt(n) { return Math.floor(Math.random() * n); }

function randomLayout(target) {
  const count = 4 + randInt(5);            // 4–8 颗
  const values = partition(target, count);
  const cells = [];
  while (cells.length < values.length) {
    const c = randInt(16);
    if (cells.indexOf(c) < 0) cells.push(c);
  }
  const grid = new Array(16).fill(0);
  const tiles = [];
  for (let i = 0; i < values.length; i++) {
    const x = cells[i] % N, y = Math.floor(cells[i] / N);
    grid[idx(x, y)] = values[i];
    tiles.push([x, y, values[i]]);
  }
  return { grid, tiles };
}

/** 开局有多少种合法走法（太少说明是"只能走一步"的无聊题） */
function countStartMoves(grid) {
  let n = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (!grid[idx(x, y)]) continue;
      for (const dir of Object.keys(DIRS)) if (applyMove(grid, x, y, dir)) n++;
    }
  return n;
}

function signature(tiles) {
  return tiles.map(t => t[0] + ',' + t[1] + ',' + t[2]).sort().join('|');
}

/* ================= 主流程 ================= */

const TARGETS = [16, 32, 64];
// par 10 以上状态空间爆炸（单次可达 7 分钟），只做到 9 就够用
const WANT = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3 };
const PAR_MIN = 5, PAR_MAX = 9;
const MAX_TRY = 900;
const STATE_CAP = 900000;
const OUT = 'G:/微信小游戏/tools/generated-levels.json';

const found = [];
const seenSig = new Set();
let tries = 0;
const t0 = Date.now();

for (let i = 0; i < MAX_TRY; i++) {
  const target = TARGETS[randInt(TARGETS.length)];
  const lay = randomLayout(target);
  const sig = signature(lay.tiles);
  if (seenSig.has(sig)) continue;
  seenSig.add(sig);

  if (countStartMoves(lay.grid) < 5) continue;

  tries++;
  const r = solve(lay.grid, target, 12, STATE_CAP);
  if (r.par < PAR_MIN || r.par > PAR_MAX) continue;

  // 该难度是否还需要
  const have = found.filter(f => f.par === r.par).length;
  if (have >= (WANT[r.par] || 0)) continue;

  found.push({
    target, par: r.par, steps: r.par + 2,
    tiles: lay.tiles,
    path: r.path.map(m => [m.x, m.y, m.dir])
  });

  // 增量落盘：随时中断都不丢
  fs.writeFileSync(OUT, JSON.stringify(found, null, 2));

  const total = found.length;
  const need = Object.keys(WANT).reduce((s, k) => s + WANT[k], 0);
  process.stderr.write(`  + par ${r.par}  target ${target}  (${total}/${need})  ${((Date.now()-t0)/1000).toFixed(1)}s\n`);
  if (total >= need) break;
}

found.sort((a, b) => a.par - b.par || a.target - b.target);

console.log(JSON.stringify({ tries, seconds: ((Date.now() - t0) / 1000).toFixed(1), levels: found }, null, 2));

fs.writeFileSync('G:/微信小游戏/tools/generated-levels.json', JSON.stringify(found, null, 2));

// 人看的摘要
console.error('\n=== 结果 ===');
for (const f of found) {
  console.error(`par ${String(f.par).padStart(2)}  target ${String(f.target).padStart(2)}  棋子 ${f.tiles.length}`);
  const g = new Array(16).fill(0);
  for (const [x, y, v] of f.tiles) g[idx(x, y)] = v;
  for (let y = 0; y < N; y++) {
    let row = '   ';
    for (let x = 0; x < N; x++) row += (g[y * N + x] ? String(g[y * N + x]).padStart(4) : '   .');
    console.error(row);
  }
}
console.error(`\n尝试 ${tries} 个布局，耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
