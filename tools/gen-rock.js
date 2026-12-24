// 生成带陨石的关卡（惯性规则下）。陨石用 -1 表示。
const fs = require('fs');

const N = 4;
const DIRS = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
const idx = (x, y) => y * N + x;
const ROCK = -1;

function applyMove(grid, x, y, dir) {
  const d = DIRS[dir];
  let v = grid[idx(x, y)];
  if (!v || v < 0) return null;

  let cx = x, cy = y, moved = false;
  const g = grid.slice();
  g[idx(x, y)] = 0;

  while (true) {
    const nx = cx + d[0], ny = cy + d[1];
    if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;
    const o = g[idx(nx, ny)];
    if (o === 0) { cx = nx; cy = ny; moved = true; continue; }
    if (o === v) { g[idx(nx, ny)] = 0; v *= 2; cx = nx; cy = ny; moved = true; continue; }
    break;   // 陨石或异级星球，挡住
  }

  if (!moved) return null;
  g[idx(cx, cy)] = v;
  return g;
}

const maxTile = g => { let m = 0; for (const v of g) if (v > m) m = v; return m; };

function solve(start, target, limit, cap) {
  if (maxTile(start) >= target) return { par: 0 };
  const seen = new Set([start.join(',')]);
  let fr = [start];

  for (let depth = 1; depth <= limit; depth++) {
    const ng = [];
    for (const g of fr) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const v = g[idx(x, y)];
        if (!v || v < 0) continue;
        for (const dir of Object.keys(DIRS)) {
          const r = applyMove(g, x, y, dir);
          if (!r) continue;
          const k = r.join(',');
          if (seen.has(k)) continue;
          seen.add(k);
          if (maxTile(r) >= target) return { par: depth };
          ng.push(r);
        }
      }
    }
    fr = ng;
    if (!fr.length) return { par: -1 };
    if (seen.size > cap) return { par: -1, cap: true };
  }
  return { par: -1 };
}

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
function countMoves(grid) {
  let n = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!grid[idx(x, y)] || grid[idx(x, y)] < 0) continue;
    for (const d of Object.keys(DIRS)) if (applyMove(grid, x, y, d)) n++;
  }
  return n;
}

const WANT = { 5: 1, 6: 2, 7: 2, 8: 2, 9: 2 };     // 带陨石的目标难度（含前期的引导关）
const found = [];
const seenSig = new Set();
const t0 = Date.now();
let tries = 0;

for (let i = 0; i < 3000 && found.length < 9; i++) {
  const target = [32, 64][randInt(2)];
  const count = 5 + randInt(3);          // 5–7 颗
  const values = partition(target, count);
  const cells = [];
  while (cells.length < values.length + 2) {
    const c = randInt(16);
    if (cells.indexOf(c) < 0) cells.push(c);
  }

  const grid = new Array(16).fill(0);
  for (let k = 0; k < values.length; k++) {
    const c = cells[k];
    grid[c] = values[k];
  }
  // 1–2 颗陨石，取最后的位置
  const rockCount = 1 + randInt(2);
  const rocks = [];
  for (let k = 0; k < rockCount; k++) {
    const c = cells[values.length + k];
    grid[c] = ROCK;
    rocks.push([c % N, Math.floor(c / N)]);
  }

  const sig = grid.join(',');
  if (seenSig.has(sig)) continue;
  seenSig.add(sig);
  if (countMoves(grid) < 5) continue;

  tries++;
  const r = solve(grid, target, 12, 1500000);
  if (r.par < 5 || r.par > 9) continue;
  if (found.filter(f => f.par === r.par).length >= WANT[r.par]) continue;

  const tiles = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = grid[idx(x, y)];
    if (v > 0) tiles.push([x, y, v]);
  }

  found.push({ target, par: r.par, steps: r.par + 2, rocks, tiles });
  process.stderr.write(`  + par ${r.par} target ${target} rocks ${rocks.length}  (${found.length}/6)\n`);
}

found.sort((a, b) => a.par - b.par);
fs.writeFileSync('G:/微信小游戏/tools/rock-levels.json', JSON.stringify(found, null, 2));

console.error('\n=== 结果 ===');
for (const f of found) {
  console.error(`par ${f.par}  target ${f.target}  陨石 ${f.rocks.length}`);
  const g = new Array(16).fill(0);
  for (const [x, y, v] of f.tiles) g[idx(x, y)] = v;
  for (const [x, y] of f.rocks) g[idx(x, y)] = ROCK;
  for (let y = 0; y < N; y++) {
    let row = '   ';
    for (let x = 0; x < N; x++) {
      const v = g[y * N + x];
      row += v === ROCK ? '  ##' : (v ? String(v).padStart(4) : '   .');
    }
    console.error(row);
  }
}
console.error(`\n尝试 ${tries} 个布局，耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
