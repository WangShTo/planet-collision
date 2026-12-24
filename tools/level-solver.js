// 关卡求解器：BFS 求最少步数（par）。仅用于设计期，不进游戏包。
const N = 4;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const CN = { up: "上", down: "下", left: "左", right: "右" };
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
      return { grid: g, moved: true };
    }
    break;
  }
  if (!moved) return null;
  const g = grid.slice();
  g[idx(x, y)] = 0;
  g[idx(cx, cy)] = v;
  return { grid: g, moved: true };
}

function maxTile(g) { let m = 0; for (const v of g) if (v > m) m = v; return m; }
function sum(g) { let s = 0; for (const v of g) s += v; return s; }

function solve(tiles, target, limit = 16) {
  const start = new Array(N * N).fill(0);
  for (const [x, y, v] of tiles) start[idx(x, y)] = v;
  if (maxTile(start) >= target) return { par: 0, path: [] };

  const startKey = start.join(",");
  const seen = new Set([startKey]);
  const parent = new Map();
  let frontier = [start];
  let frontierKeys = [startKey];

  for (let depth = 1; depth <= limit; depth++) {
    const nextGrids = [], nextKeys = [];
    for (let fi = 0; fi < frontier.length; fi++) {
      const g = frontier[fi], gk = frontierKeys[fi];
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (!g[idx(x, y)]) continue;
          for (const dir of Object.keys(DIRS)) {
            const r = applyMove(g, x, y, dir);
            if (!r) continue;
            const k = r.grid.join(",");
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
            nextGrids.push(r.grid);
            nextKeys.push(k);
          }
        }
      }
    }
    frontier = nextGrids;
    frontierKeys = nextKeys;
    if (!frontier.length) break;
    if (seen.size > 3000000) return { par: -1, tooBig: true, states: seen.size };
  }
  return { par: -1, states: seen.size };
}

function render(g) {
  const out = [];
  for (let y = 0; y < N; y++) {
    const row = [];
    for (let x = 0; x < N; x++) {
      const v = g[y * N + x];
      row.push(v ? String(v).padStart(3) : "  .");
    }
    out.push(row.join(""));
  }
  return out;
}

// 期望 par 与关卡定位：
//   教学 3-4 / 普通 5-6 / 困难 7-9 / 挑战 10+

const CANDIDATES = [
  { name: "M 八子对开", target: 32, tiles: [[0,0,2],[2,0,2],[1,1,4],[3,1,4],[0,2,8],[2,2,8],[1,3,2],[3,3,2]] },
  { name: "N 两行挤满", target: 32, tiles: [[0,0,2],[1,0,2],[2,0,4],[3,0,4],[0,1,8],[1,1,8],[2,1,2],[3,1,2]] },
  { name: "O 角+中", target: 32,   tiles: [[0,0,2],[0,3,2],[3,0,2],[3,3,2],[1,1,4],[2,2,4],[0,1,8],[3,1,8]] },
  { name: "P 十子满盘", target: 64, tiles: [[0,0,2],[1,0,2],[2,0,2],[3,0,2],[0,1,4],[1,1,4],[2,1,8],[3,1,8],[0,2,16],[3,2,16]] },
  { name: "Q 四子", target: 16,    tiles: [[0,0,2],[3,3,2],[1,1,4],[2,2,8]] },
  { name: "R 贴边", target: 32,    tiles: [[0,0,2],[0,1,2],[0,2,4],[0,3,4],[3,0,8],[3,1,8],[3,2,2],[3,3,2]] },
  { name: "S 螺旋", target: 32,    tiles: [[0,0,2],[1,0,2],[2,0,4],[3,0,4],[3,1,8],[2,2,8],[1,3,2],[0,3,2]] },
  { name: "T 双柱", target: 64,    tiles: [[0,0,4],[0,1,4],[0,2,8],[0,3,8],[3,0,16],[3,1,16],[3,2,2],[3,3,2]] }
];

console.log("关卡求解结果\n" + "=".repeat(56));
const results = [];

for (const c of CANDIDATES) {
  const g = new Array(16).fill(0);
  for (const [x, y, v] of c.tiles) g[y * N + x] = v;
  const total = sum(g);

  console.log(`\n【${c.name}】 目标 ${c.target}   棋子总数值 ${total}`);

  if (total < c.target) {
    console.log("   → 数值不够，数学上无法达成 ❌");
    continue;
  }

  render(g).forEach(l => console.log("   " + l));

  const t0 = Date.now();
  const r = solve(c.tiles, c.target, 16);
  const ms = Date.now() - t0;

  if (r.par < 0) {
    console.log(`   → 无解 / 超上限（${r.states} 状态，${ms}ms）`);
  } else {
    console.log(`   → par = ${r.par} 步  （${r.states} 状态，${ms}ms）`);
    console.log("   解法：" + r.path.map(m => `(${m.x},${m.y})${CN[m.dir]}`).join(" → "));
    results.push({ name: c.name, par: r.par, tiles: c.tiles, target: c.target });
  }
}

console.log("\n" + "=".repeat(56));
results.sort((a, b) => a.par - b.par);
for (const r of results) console.log(`  par ${String(r.par).padStart(2)}  ${r.name}`);
