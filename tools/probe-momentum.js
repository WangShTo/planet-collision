// 试算：加入「惯性合并」后，现有 20 关的 par 会变成多少？
// 规则：推一颗星球 → 撞到同级就合并成 2 倍，并继续朝原方向滑 → 还能再合并
const N = 4;
const DIRS = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
const idx = (x, y) => y * N + x;

const LEVELS = [
  { t:8,  tiles:[[0,0,2],[0,2,2],[2,0,2],[2,2,2]] },
  { t:8,  tiles:[[0,0,2],[0,1,4],[0,2,2]] },
  { t:16, tiles:[[3,3,8],[0,0,2],[3,2,2],[1,0,4]] },
  { t:8,  tiles:[[0,0,2],[1,1,2],[2,2,2],[3,3,2]] },
  { t:16, tiles:[[1,3,4],[2,2,4],[3,0,4],[0,3,2],[2,0,2]] },
  { t:16, tiles:[[0,3,2],[2,2,2],[3,0,2],[0,0,2],[2,0,8]] },
  { t:32, tiles:[[0,0,2],[0,1,2],[0,2,4],[0,3,4],[3,0,8],[3,1,8],[3,2,2],[3,3,2]] },
  { t:16, tiles:[[2,2,2],[0,2,2],[0,1,2],[2,0,2],[3,3,4],[0,3,2],[3,2,2]] },
  { t:16, tiles:[[2,2,2],[1,2,2],[0,0,2],[0,1,2],[3,3,4],[2,0,2],[2,3,2]] },
  { t:16, tiles:[[1,3,2],[3,1,2],[0,2,2],[1,0,2],[2,1,2],[2,0,2],[2,3,4]] },
  { t:32, tiles:[[0,0,2],[2,0,2],[1,1,4],[3,1,4],[0,2,8],[2,2,8],[1,3,2],[3,3,2]] },
  { t:16, tiles:[[1,3,2],[3,0,2],[3,3,2],[0,3,2],[3,1,2],[2,2,2],[1,1,2],[0,1,2]] },
  { t:32, tiles:[[0,0,2],[1,0,2],[2,0,4],[3,0,4],[3,1,8],[2,2,8],[1,3,2],[0,3,2]] },
  { t:32, tiles:[[1,0,16],[2,0,4],[3,2,4],[0,1,2],[2,2,2],[1,3,4]] },
  { t:32, tiles:[[3,2,2],[1,2,2],[0,2,2],[2,3,2],[2,0,8],[1,3,8],[2,1,8]] },
  { t:32, tiles:[[0,0,2],[0,3,2],[3,0,2],[3,3,2],[1,1,4],[2,2,4],[0,1,8],[3,1,8]] },
  { t:32, tiles:[[1,2,4],[3,2,4],[1,1,2],[3,3,2],[0,0,2],[1,0,2],[2,2,8],[0,1,8]] },
  { t:64, tiles:[[3,3,4],[3,0,4],[3,1,8],[2,3,16],[2,2,4],[0,2,4],[1,3,8],[2,0,16]] },
  { t:64, tiles:[[3,3,4],[0,3,4],[1,0,4],[3,0,4],[2,0,16],[3,2,16],[1,2,8],[2,3,8]] },
  { t:64, tiles:[[0,0,2],[1,0,2],[2,0,2],[3,0,2],[0,1,4],[1,1,4],[2,1,8],[3,1,8],[0,2,16],[3,2,16]] }
];

const OLD_PAR = [3,4,5,6,6,6,7,7,7,7,8,8,8,8,8,9,9,9,9,9];

/** 带惯性的走法：合并后继续同方向滑行 */
function applyMove(grid, x, y, dir) {
  const d = DIRS[dir];
  let v = grid[idx(x, y)];
  if (!v || v < 0) return null;

  let cx = x, cy = y, moved = false, merges = 0;
  const g = grid.slice();
  g[idx(x, y)] = 0;

  while (true) {
    const nx = cx + d[0], ny = cy + d[1];
    if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;
    const o = g[idx(nx, ny)];
    if (o === 0) { cx = nx; cy = ny; moved = true; continue; }
    if (o === v) {
      g[idx(nx, ny)] = 0;
      v *= 2;
      cx = nx; cy = ny;
      merges++;
      moved = true;
      continue;
    }
    break;
  }

  if (!moved) return null;
  g[idx(cx, cy)] = v;
  return { grid: g, merges };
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
        if (!g[idx(x, y)] || g[idx(x, y)] < 0) continue;
        for (const dir of Object.keys(DIRS)) {
          const r = applyMove(g, x, y, dir);
          if (!r) continue;
          const k = r.grid.join(',');
          if (seen.has(k)) continue;
          seen.add(k);
          if (maxTile(r.grid) >= target) return { par: depth, states: seen.size };
          ng.push(r.grid);
        }
      }
    }
    fr = ng;
    if (!fr.length) return { par: -1 };
    if (seen.size > cap) return { par: -1, cap: true };
  }
  return { par: -1 };
}

console.log('关   目标  旧par  新par   差值');
console.log('-'.repeat(40));
let totalDrop = 0;

for (let i = 0; i < LEVELS.length; i++) {
  const L = LEVELS[i];
  const g = new Array(16).fill(0);
  for (const [x, y, v] of L.tiles) g[idx(x, y)] = v;
  const r = solve(g, L.t, 14, 2500000);
  const d = r.par > 0 ? r.par - OLD_PAR[i] : 0;
  totalDrop += d;
  console.log(
    `${String(i + 1).padStart(2)}   ${String(L.t).padStart(3)}   ${String(OLD_PAR[i]).padStart(3)}   ` +
    `${String(r.par).padStart(4)}   ${d > 0 ? '+' + d : (d < 0 ? d : '0')}`
  );
}

console.log('-'.repeat(40));
console.log('par 变化总和:', totalDrop);
