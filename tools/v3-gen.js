// 《星球碰撞》v0.3 全机制（跃迁格 + 翻转棱镜 + 虫洞 + 冲击波/脆石）求解与关卡验证脚本
// 用法：node tools/v3-gen.js
'use strict';

const N = 4;
const ROCK        = -1;
const PRISM_SLASH = -2; // '/'
const PRISM_BACK  = -3; // '\'
const FLIP_SLASH  = -4; // 翻转棱镜当前 '/'，通过后变 -5
const FLIP_BACK   = -5; // 翻转棱镜当前 '\'，通过后变 -4
const CRACK_ROCK  = -6; // 脆性晶石，冲击波相邻炸碎
const PORTAL_A    = -7; // 虫洞对 A
const PORTAL_B    = -8; // 虫洞对 B

const DIRS = {
  up:    [0, -1],
  down:  [0,  1],
  left:  [-1, 0],
  right: [1,  0]
};
const DIR_NAMES = ['up', 'down', 'left', 'right'];
const SHOCK_ORDER = ['up', 'right', 'down', 'left'];
const idx = (x, y) => y * N + x;

const isFixedPrism = v => v === PRISM_SLASH || v === PRISM_BACK;
const isFlipPrism  = v => v === FLIP_SLASH  || v === FLIP_BACK;
const isAnyPrism   = v => isFixedPrism(v)   || isFlipPrism(v);
const isPortal     = v => v === PORTAL_A    || v === PORTAL_B;
const isTransit    = v => isAnyPrism(v)     || isPortal(v);

function reflect(cell, dx, dy) {
  if (cell === PRISM_SLASH || cell === FLIP_SLASH) return [-dy, -dx];
  if (cell === PRISM_BACK  || cell === FLIP_BACK)  return [dy, dx];
  return null;
}

function flipCell(cell) {
  if (cell === FLIP_SLASH) return FLIP_BACK;
  if (cell === FLIP_BACK)  return FLIP_SLASH;
  return cell;
}

function findPortalExit(grid, px, py, code) {
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if ((x !== px || y !== py) && grid[idx(x, y)] === code) return [x, y];
    }
  }
  return null;
}

function flipSignature(grid) {
  let s = '';
  for (let i = 0; i < 16; i++) {
    if (grid[i] === FLIP_SLASH) s += i + 's,';
    else if (grid[i] === FLIP_BACK) s += i + 'b,';
  }
  return s;
}

/**
 * 单颗星球的单段惯性滑行（含 ×2 跃迁格、固定/翻转棱镜、成对虫洞、防环路）
 * 直接在拷贝上计算，返回 null 表示无法移动
 */
function slideSingle(gridIn, padsIn, x, y, dir) {
  const d0 = DIRS[dir];
  if (!d0) return null;
  const startVal = gridIn[idx(x, y)];
  if (!startVal || startVal < 0) return null;

  const gg = gridIn.slice();
  const pp = padsIn.slice();
  gg[idx(x, y)] = 0;

  let cx = x, cy = y;
  let dx = d0[0], dy = d0[1];
  let v = startVal;
  let moved = false;
  let merges = 0, bounces = 0, flips = 0, portals = 0, boosts = 0;
  const visited = new Set();

  for (let guard = 0; guard < 64; guard++) {
    const sk = `${cx},${cy},${dx},${dy},${v}|${flipSignature(gg)}`;
    if (visited.has(sk)) break;
    visited.add(sk);

    const nx = cx + dx, ny = cy + dy;
    if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;

    const occ = gg[idx(nx, ny)];

    if (occ === 0) {
      cx = nx; cy = ny; moved = true;
      if (pp[idx(cx, cy)] === 1) {
        pp[idx(cx, cy)] = 0;
        v *= 2;
        boosts++;
      }
      continue;
    }

    if (occ === v) {
      gg[idx(nx, ny)] = 0;
      v *= 2;
      merges++;
      cx = nx; cy = ny; moved = true;
      if (pp[idx(cx, cy)] === 1) {
        pp[idx(cx, cy)] = 0;
        v *= 2;
        boosts++;
      }
      continue;
    }

    if (isTransit(occ)) {
      // 前瞻穿透任意长度的「棱镜 / 翻转棱镜 / 虫洞」串联链，确认落点有效后才一次性提交翻转
      const tmpG = gg.slice();
      let px = nx, py = ny;
      let pdx = dx, pdy = dy;
      let localBounces = 0, localFlips = 0, localPortals = 0;
      const localSeen = new Set();
      let exitOk = false, ex = -1, ey = -1, exitOcc = 0;

      for (let tGuard = 0; tGuard < 24; tGuard++) {
        const curCell = tmpG[idx(px, py)];
        const lk = `${px},${py},${pdx},${pdy},${curCell}`;
        if (localSeen.has(lk)) break;
        localSeen.add(lk);

        if (isAnyPrism(curCell)) {
          const nd = reflect(curCell, pdx, pdy);
          if (!nd) break;
          localBounces++;
          if (isFlipPrism(curCell)) {
            tmpG[idx(px, py)] = flipCell(curCell);
            localFlips++;
          }
          pdx = nd[0]; pdy = nd[1];
          const qx = px + pdx, qy = py + pdy;
          if (qx < 0 || qx >= N || qy < 0 || qy >= N) break;
          const qOcc = tmpG[idx(qx, qy)];
          if (isTransit(qOcc)) { px = qx; py = qy; continue; }
          if (qOcc === 0 || qOcc === v) {
            const nv = qOcc === v ? v * 2 : (pp[idx(qx, qy)] === 1 ? v * 2 : v);
            const nsk = `${qx},${qy},${pdx},${pdy},${nv}|${flipSignature(tmpG)}`;
            if (!visited.has(nsk)) { exitOk = true; ex = qx; ey = qy; exitOcc = qOcc; }
          }
          break;
        }

        if (isPortal(curCell)) {
          const other = findPortalExit(tmpG, px, py, curCell);
          if (!other) break;
          localPortals++;
          const qx = other[0] + pdx, qy = other[1] + pdy;
          if (qx < 0 || qx >= N || qy < 0 || qy >= N) break;
          const qOcc = tmpG[idx(qx, qy)];
          if (isTransit(qOcc)) { px = qx; py = qy; continue; }
          if (qOcc === 0 || qOcc === v) {
            const nv = qOcc === v ? v * 2 : (pp[idx(qx, qy)] === 1 ? v * 2 : v);
            const nsk = `${qx},${qy},${pdx},${pdy},${nv}|${flipSignature(tmpG)}`;
            if (!visited.has(nsk)) { exitOk = true; ex = qx; ey = qy; exitOcc = qOcc; }
          }
          break;
        }
        break;
      }

      if (!exitOk) break;

      // 提交翻转变更
      for (let i = 0; i < 16; i++) gg[i] = tmpG[i];
      bounces += localBounces;
      flips += localFlips;
      portals += localPortals;
      dx = pdx; dy = pdy;
      cx = ex; cy = ey;
      moved = true;

      if (exitOcc === v) {
        gg[idx(ex, ey)] = 0;
        v *= 2;
        merges++;
      }
      if (pp[idx(cx, cy)] === 1) {
        pp[idx(cx, cy)] = 0;
        v *= 2;
        boosts++;
      }
      continue;
    }

    break;
  }

  if (!moved) return null;
  gg[idx(cx, cy)] = v;
  return { grid: gg, pads: pp, landing: [cx, cy], value: v, merges, bounces, flips, portals, boosts };
}

/**
 * 完整一步（主滑行 + 若 merges >= 2 触发落地十字冲击波：炸碎相邻脆石 + 震飞相邻星球，最多 2 波连锁）
 */
function applyMove(gridIn, padsIn, x, y, dir) {
  const first = slideSingle(gridIn, padsIn, x, y, dir);
  if (!first) return null;

  let gg = first.grid;
  let pp = first.pads;
  let totalMerges = first.merges;
  let totalBounces = first.bounces;
  let totalFlips = first.flips;
  let totalPortals = first.portals;
  let totalBoosts = first.boosts;
  let shatters = 0;
  let shockwaves = 0;
  let secondarySlides = 0;

  let shockQueue = [];
  if (first.merges >= 2) shockQueue.push({ x: first.landing[0], y: first.landing[1], wave: 1 });

  while (shockQueue.length > 0) {
    const sw = shockQueue.shift();
    if (sw.wave > 2) continue;

    // 检查是否存在任何相邻脆石或相邻星球可受冲击波影响
    const targets = [];
    let didShatter = false;
    for (const dName of SHOCK_ORDER) {
      const d = DIRS[dName];
      const tx = sw.x + d[0], ty = sw.y + d[1];
      if (tx < 0 || tx >= N || ty < 0 || ty >= N) continue;
      const cell = gg[idx(tx, ty)];
      if (cell === CRACK_ROCK) {
        gg[idx(tx, ty)] = 0;
        shatters++;
        didShatter = true;
      } else if (cell > 0) {
        targets.push([tx, ty, dName]);
      }
    }

    let didKnock = false;
    for (const [tx, ty, dName] of targets) {
      if (gg[idx(tx, ty)] <= 0) continue; // 可能已被同波前面震飞的球吞掉
      const sub = slideSingle(gg, pp, tx, ty, dName);
      if (!sub) continue;
      didKnock = true;
      secondarySlides++;
      gg = sub.grid;
      pp = sub.pads;
      totalMerges += sub.merges;
      totalBounces += sub.bounces;
      totalFlips += sub.flips;
      totalPortals += sub.portals;
      totalBoosts += sub.boosts;
      if (sub.merges >= 2 && sw.wave < 2) {
        shockQueue.push({ x: sub.landing[0], y: sub.landing[1], wave: sw.wave + 1 });
      }
    }

    if (didShatter || didKnock) shockwaves++;
  }

  return {
    grid: gg, pads: pp,
    merges: totalMerges, bounces: totalBounces, flips: totalFlips,
    portals: totalPortals, boosts: totalBoosts,
    shatters, shockwaves, secondarySlides,
    firstMerges: first.merges, value: maxTile(gg)
  };
}

function maxTile(grid) {
  let m = 0;
  for (let i = 0; i < 16; i++) if (grid[i] > m) m = grid[i];
  return m;
}

function stateKey(g, p) {
  return g.join(',') + '|' + p.join('');
}

function solve(startG, startP, target, limit = 6, cap = 250000) {
  if (maxTile(startG) >= target) return { par: 0, path: [], optCount: 1, states: 0 };

  const sk = stateKey(startG, startP);
  const dist = new Map([[sk, 0]]);
  const parent = new Map();
  let frG = [startG], frP = [startP], frK = [sk];
  let bestDepth = -1;
  const winKeys = [];

  for (let depth = 1; depth <= limit; depth++) {
    const ng = [], np = [], nk = [];
    for (let i = 0; i < frG.length; i++) {
      const gg = frG[i], pp = frP[i], gk = frK[i];
      for (let yy = 0; yy < N; yy++) {
        for (let xx = 0; xx < N; xx++) {
          if (gg[idx(xx, yy)] < 2) continue;
          for (const dir of DIR_NAMES) {
            const r = applyMove(gg, pp, xx, yy, dir);
            if (!r) continue;
            const k = stateKey(r.grid, r.pads);
            const won = maxTile(r.grid) >= target;
            if (won) {
              if (bestDepth === -1) bestDepth = depth;
              if (!parent.has(k)) {
                parent.set(k, { prev: gk, mv: [xx, yy, dir], info: r });
                winKeys.push(k);
              }
              continue;
            }
            if (bestDepth !== -1) continue;
            if (dist.has(k)) continue;
            dist.set(k, depth);
            parent.set(k, { prev: gk, mv: [xx, yy, dir], info: r });
            ng.push(r.grid); np.push(r.pads); nk.push(k);
          }
        }
      }
    }
    if (bestDepth !== -1) break;
    frG = ng; frP = np; frK = nk;
    if (!frG.length) return { par: -1, states: dist.size, exhausted: true };
    if (dist.size > cap) return { par: -1, states: dist.size, capped: true };
  }

  if (bestDepth === -1) return { par: -1, states: dist.size, capped: true };

  // 选出最精彩的一条最短路径
  let bestPath = null, bestScore = -1, bestStats = null;
  for (const wk of winKeys) {
    const seq = [];
    let cur = wk;
    const st = { maxMerges: 0, bounces: 0, flips: 0, portals: 0, boosts: 0, shatters: 0, shockwaves: 0, secondary: 0 };
    while (parent.has(cur)) {
      const q = parent.get(cur);
      seq.push(q);
      const r = q.info;
      if (r.merges > st.maxMerges) st.maxMerges = r.merges;
      st.bounces += r.bounces; st.flips += r.flips; st.portals += r.portals;
      st.boosts += r.boosts; st.shatters += r.shatters;
      st.shockwaves += r.shockwaves; st.secondary += r.secondarySlides;
      cur = q.prev;
    }
    seq.reverse();
    const score = st.maxMerges * 100 + st.secondary * 90 + st.shatters * 80 + st.flips * 50 + st.portals * 50 + st.boosts * 40 + st.bounces * 20;
    if (score > bestScore) { bestScore = score; bestPath = seq; bestStats = st; }
  }
  return { par: bestDepth, path: bestPath, optCount: winKeys.length, states: dist.size, ...bestStats };
}

function buildBoard(L) {
  const g = new Array(16).fill(0);
  const p = new Array(16).fill(0);
  for (const [x, y, v] of L.tiles) g[idx(x, y)] = v;
  for (const [x, y] of (L.rocks || [])) g[idx(x, y)] = ROCK;
  for (const [x, y] of (L.cracks || [])) g[idx(x, y)] = CRACK_ROCK;
  for (const [x, y, k] of (L.prisms || [])) g[idx(x, y)] = k === '/' ? PRISM_SLASH : PRISM_BACK;
  for (const [x, y, k] of (L.flips || [])) g[idx(x, y)] = k === '/' ? FLIP_SLASH : FLIP_BACK;
  for (const [x, y, id] of (L.portals || [])) g[idx(x, y)] = id === 'B' ? PORTAL_B : PORTAL_A;
  for (const [x, y] of (L.pads || [])) p[idx(x, y)] = 1;
  return { g, p };
}

function printBoard(g, p) {
  const sym = (v, pad) => {
    if (v === ROCK) return '#';
    if (v === CRACK_ROCK) return '*';
    if (v === PRISM_SLASH) return '/';
    if (v === PRISM_BACK) return '\\';
    if (v === FLIP_SLASH) return 'F/';
    if (v === FLIP_BACK) return 'F\\';
    if (v === PORTAL_A) return '@A';
    if (v === PORTAL_B) return '@B';
    if (v > 0) return String(v);
    return pad ? 'x2' : '.';
  };
  for (let y = 0; y < N; y++) {
    let row = '  ';
    for (let x = 0; x < N; x++) row += sym(g[idx(x, y)], p[idx(x, y)]).padStart(4);
    console.log(row);
  }
}

/* ============ 验证第 3–5 章的 12 道手工设计关卡 ============ */
if (require.main === module) {
  const candidates = [
    // === 第 3 章 · 跃迁与翻转 (9–12) ===
    {
      name: 'L9 · 跃迁初遇 (⚡ 1步秒懂 ×2)',
      target: 16,
      tiles: [[0,3,2],[2,3,4],[3,3,8]],
      pads: [[1,3]]
    },
    {
      name: 'L10 · 倍率抉择 (⚡ 必须先合出16再踩×2，踩早了不够数!)',
      target: 32,
      // 数值总和 2+2+4+8 = 16，只有一个 ×2，必须先靠陨石落位合出 16 再送进 ×2 变 32！
      tiles: [[0,0,2],[1,0,2],[2,1,4],[3,0,8]],
      rocks: [[3,2]],
      pads: [[0,3]]
    },
    {
      name: 'L11 · 咔哒翻转 (🔄 同一翻转棱镜撞两次走两路!)',
      target: 32,
      tiles: [[0,2,4],[1,0,4],[2,2,8],[3,2,16]],
      flips: [[1,2,'/']]
    },
    {
      name: 'L12 · 折光跃迁 ★爽关 (⚡ ×2 + 🔄 翻转棱镜 + 固定棱镜)',
      target: 64,
      // (1,3)=16 挡住 (0,3)=32，杜绝直接右推 32 踩 ×2 的逃课！
      // 第1步: (0,1)=2 右 -> 踩 (1,1)=×2(=4) -> 撞 (2,1)=F/ 向上 -> 吃 (2,0)=4(=8)！（F/ 变 F\！）
      // 第2步: (2,0)=8 下 -> 撞 (2,1)=F\ 向右 -> 撞 (3,1)=\ 向下 -> 撞 (3,3)=/ 向左 -> 踩 (2,3)=×2(=16) -> 吃 (1,3)=16(=32) -> 吃 (0,3)=32(=64)!!
      tiles: [[0,1,2],[2,0,4],[1,3,16],[0,3,32]],
      flips: [[2,1,'/']],
      prisms: [[3,1,'\\'],[3,3,'/']],
      pads: [[1,1],[2,3]]
    },

    // === 第 4 章 · 量子虫洞 (13–16) ===
    {
      name: 'L13 · 虫洞初遇 (🌀 1步穿墙三连合)',
      target: 16,
      tiles: [[0,0,2],[1,0,2],[1,3,4],[3,3,8]],
      portals: [[3,0,'A'],[0,3,'A']]
    },
    {
      name: 'L14 · 虫洞折光 (🌀 虫洞 + 棱镜绕场)',
      target: 32,
      // 第1步: (2,1)=4 上 -> 停 (2,0)=4 (给穿出虫洞的球准备)
      // 第2步: (0,3)=2 右 -> 吃 (1,3)=2 (=4) -> 进 @A(3,3) -> 从 @A(0,0) 向右喷出！-> 吃 (2,0)=4 (=8) -> 撞 (3,0)=\ 向下 -> 吃 (3,1)=8 (=16) -> 吃 (3,2)=16 (=32)!!
      tiles: [[0,3,2],[1,3,2],[2,1,4],[3,1,8],[3,2,16]],
      portals: [[3,3,'A'],[0,0,'A']],
      prisms: [[3,0,'\\']]
    },
    {
      name: 'L15 · 时空折跃 (🌀 虫洞 + ⚡ ×2 + 🔄 翻转棱镜)',
      target: 64,
      // 第1步: (0,2)=4 右 -> 撞 (1,2)=F/ 向上 -> 进 @A(1,0) -> 从 @A(3,3) 向上喷出！-> 吃 (3,2)=4 (=8) -> 吃 (3,1)=8 (=16) 停在 (3,0)（且 F/ 翻转为 F\）
      // 第2步: (3,0)=16 左 -> 停在 (2,0)=16 (被 @A(1,0) 挡住? 不，向左进 @A(1,0) 会从 @A(3,3) 向左喷出！)
      // 哇！！更神！如果 (3,0)=16 向左进 @A(1,0) -> 从 @A(3,3) 向左喷出 -> 踩 (2,3)=×2 变 32 -> 吃 (0,3)=32 变 64！
      // 来加一步布阵变成 par=3：把 (0,3)=32 拆成 (0,3)=16 和 (1,3)=16? 不，先试2步或3步！
      // 让第2步需要把 (0,1)=32 下推到 (0,3)，同时利用 (1,2)=F\！
      // 试试：第1步 (0,2)=4 右 -> F/(1,2) 上 -> @A(1,0) 传到 @A(3,3) 上 -> 吃 (3,2)=4(=8) -> 吃 (3,1)=8(=16) 停 (3,0)！（F/ 已变 F\）
      // 第2步 (3,0)=16 左 -> 进 @A(1,0) -> 从 @A(3,3) 左喷出 -> 踩 (2,3)=×2(=32) -> 撞 (1,3)=\ 向上 -> 撞 (1,2)=F\ 向左? 向上进 F\ 向左到 (0,2)！放 (0,2) 原来是4已空，放 (0,0)=32?
      // 如果 (0,2) 变空，放 (0,2)不行，向上进 F\ 向左吃不到；那放 (0,1)=? 向上进 \ 是向左，进 / 是向右。放 (2,2)=32 停在那里？
      // 更好：第1步 (2,1)=8 下 -> (2,2)=8? 测一下这个 3 步虫洞+翻转+跃迁：
      tiles: [[0,2,4],[3,2,4],[3,1,8],[0,3,16],[2,0,16]],
      flips: [[1,2,'/']],
      portals: [[1,0,'A'],[3,3,'A']],
      pads: [[2,3]],
      rocks: [[0,0]]
    },
    {
      name: 'L16 · 维度清台 ★爽关 (🌀 双虫洞/单虫洞 + 双棱镜 + ×2 五连合直冲 64!)',
      target: 64,
      // 设想：1步送子 + 1步穿虫洞两次/穿虫洞+棱镜+×2 一杆 64！
      // 行0: (0,0)=2, (1,0)=×2(变4), (2,0)=4(变8), (3,0)=@A
      // 传到 @A(0,2) 右喷出：吃 (1,2)=8(变16) -> 撞 (3,2)=/ 向上 -> 进 @B(3,1) -> 传到 @B(1,3) 向上喷出?
      // 先用双对虫洞 @A + @B 测试一下效果！
      // 行0: (0,0)=2, (1,0)=×2, (2,0)=4, (3,0)=@A
      // 行2: (0,2)=@A, (1,2)=8, (3,2)=@B  (把 (1,2)=8 先放在 (1,1)=8 需第1步推下到 (1,2)！怎么停在(1,2)？下面 (1,3) 放个棱镜或陨石!)
      // 行3: (0,3)=@B, (1,3)=16, (2,3)=32 -> 穿出 @B(0,3) 右喷出直接吃 16(=32) -> 吃 32(=64)!!
      // 验证：
      // 第1步: (1,1)=8 下 -> 被 (1,3)=16 挡住，刚好停在 (1,2)!!
      // 第2步: (0,0)=2 右 -> 踩 (1,0)=×2(=4) -> 吃 (2,0)=4(=8) -> 钻 @A(3,0) -> 从 @A(0,2) 喷出 -> 吃 (1,2)=8(=16) -> 钻 @B(3,2) -> 从 @B(0,3) 喷出 -> 吃 (1,3)=16(=32) -> 吃 (2,3)=32(=64)!!
      // 卧槽！！双虫洞三行Z字穿梭 + ×2 跃迁 + 4连合直冲 64！！
      tiles: [[0,0,2],[2,0,4],[1,1,8],[1,3,16],[2,3,32]],
      pads: [[1,0]],
      portals: [[3,0,'A'],[0,2,'A'],[3,2,'B'],[0,3,'B']]
    },

    // === 第 5 章 · 冲击波爆破 (17–20) ===
    {
      name: 'L17 · 震碎晶石 (💥 2连合冲击波炸碎脆石开路)',
      target: 16,
      // 第1步: (0,1)=2 右 -> 吃 (1,1)=2(=4) -> 吃 (2,1)=4(=8) 被脆石 *(3,1) 挡住停在 (2,1)！
      // 落地触发冲击波！把相邻的脆石 *(3,1) 当场炸碎！！
      // 脆石后面 (3,0)=8 或 (3,3)=8? 脆石在 (2,2)，把 (2,3)=8 封死在下面，被陨石 (1,3)(3,3) 夹着！
      // 完美：行1: (0,1)=2, (1,1)=2, (2,1)=4, (3,1)=# -> 第1步停在 (2,1) 触发冲击波 -> 炸碎下面的脆石 *(2,2)！
      // 行3: (1,3)=#, (2,3)=8, (3,3)=# -> 原本完全封死！脆石炸碎后，第2步 (2,1)=8 向下直接吃 (2,3)=8 -> 16!!
      tiles: [[0,1,2],[1,1,2],[2,1,4],[2,3,8]],
      rocks: [[3,1],[1,3],[3,3]],
      cracks: [[2,2]]
    },
    {
      name: 'L18 · 多米诺震飞 (💥 一推触发冲击波，把旁边 8 震飞二次连合 32!!)',
      target: 32,
      // 1步多米诺奇迹！
      // 行0: (0,0)=2, (1,0)=2, (2,0)=4, (3,0)=# -> (0,0)=2 右推 -> 2+2=4, 4+4=8 停在 (2,0) 触发冲击波！
      // (2,1)=8 被冲击波向下震飞！-> 吃 (2,2)=8(=16) -> 吃 (2,3)=16(=32)!!
      // 顺便在 (1,0) 左侧或 (2,0) 上边? (2,0)右边已经是#，左边为空，下方是(2,1)=8！
      // 为了变成 par=2 更耐玩（或者直接 par=1 做超爽震撼初体验！）：
      // 先放 par=1 还是 par=2？par=1 让人一推就惊呆，或者 par=2（先推(0,2)=8右靠到(2,2)再发射）！
      // 我觉得 par=2 更有成就感：把 (2,2)=8 移到 (0,2)=8，加个岩石挡板 (3,2)=# 不需要，(2,1)=8 震飞碰到下面 (2,3)=16 前先要合出 16 或 (2,2)=8 就位！
      // 试试 par=1 直接体验「一手震飞多米诺」+ 顺手震碎一块脆石：
      tiles: [[0,0,2],[1,0,2],[2,0,4],[2,1,8],[2,2,8],[2,3,16]],
      rocks: [[3,0]]
    },
    {
      name: 'L19 · 碎石跃迁 (💥 冲击波炸碎脆石 + 震飞进棱镜 + 虫洞!)',
      target: 64,
      // 第1步: (0,0)=2 右 -> 吃 (1,0)=2(=4) -> 吃 (2,0)=4(=8) 被 #(3,0) 挡住停在 (2,0) 触发冲击波！
      // 冲击波同时做两件事：
      //   1) 震飞 (2,1)=8 向下 -> 撞 (2,3)=/ 向左 -> 吃 (1,3)=8(=16) -> 吃 (0,3)=16(=32) 停在 (0,3)!!
      //   2) 等等，(2,0) 是 8，(0,3) 是 32，还差一个 32！放一个 ×2 或把 (2,0)=8 推下去？
      //   不如冲击波把 (2,1)=16 震飞向下 -> 撞 (2,3)=/ 向左 -> 踩 (1,3)=×2(=32) 停在 (0,3)（被 #(0,2) 挡着? 不，向左停在(0,3)）
      //   同时 (1,0) 是 脆石*(1,0)? 不，脆石封住虫洞！
      //   来一个 2~3 步的清晰联动：
      //   行0: (0,0)=2, (1,0)=2, (2,0)=4, (3,0)=* (脆石封住 (3,0)!)
      //   第1步: (0,0)=2 右 -> 2+2=4+4=8 停 (2,0) 触发冲击波！
      //     -> 炸碎右侧脆石 *(3,0)！
      //     -> 顺手震飞下方 (2,1)=8 向下 -> 吃 (2,2)=8(=16) -> 撞 (2,3)=\ 向右 -> 吃 (3,3)=16(=32) 停在 (3,3)!!
      //   第2步: 现在 *(3,0) 碎了！把 (2,0)=8 向右推，经过已碎的 (3,0) 踩 ×2？或者把 (3,3)=32 向上推踩 (3,0)=×2 直接变 64!!
      //   哇！！(3,0) 原来是脆石不能叠 ×2，那就把 ×2 放 (3,1)（脆石在 (3,2) 挡住 (3,3)=32 上不去！）
      //   看这个：第1步 (0,1)=2 右 -> 吃 (1,1)=2 -> 吃 (2,1)=4 停在 (2,1) 触发冲击波！
      //     -> 炸碎右侧脆石 *(3,1)（打开第3列通往 (3,0)=×2 的路！）
      //     -> 顺手震飞下方 (2,2)=8 向下 -> 撞 (2,3)=\ 向右 -> 吃 (3,3)=8(=16) -> 停在 (3,3)! (再吃个16变32？放 (3,2)=16! 等等，(3,2) 挡住 (3,1)?)
      //     放 (1,2)=8, (2,2)=? 换个清爽排布直接让求解器验证！
      tiles: [[0,0,2],[1,0,2],[2,0,4],[2,1,8],[2,2,8],[3,3,16]],
      rocks: [[3,0]],
      cracks: [[3,2]],
      prisms: [[2,3,'\\']],
      pads: [[3,1]]
      // 追踪这个！
      // 第1步: (0,0)=2 右 -> 2+2=4+4=8 停 (2,0) 冲击波！震飞 (2,1)=8 向下 -> 吃 (2,2)=8(=16) -> 撞 (2,3)=\ 向右 -> 吃 (3,3)=16(=32)!!
      //   而且这时 (3,3)=32 自己也是 2连合（8+8=16, 16+16=32）!!
      //   **二次冲击波在 (3,3) 炸开！！把上方的脆石 *(3,2) 当场震碎！！**
      // 第2步: (3,3)=32 向上 -> 穿过刚炸碎的 (3,2) -> 踩 (3,1)=×2 直接跃迁成 **64**!!
      // 卧槽！！两波连续冲击波（1波震飞 -> 2波碎石开路）+ 1步直冲 ×2 变 64！！
    },
    {
      name: 'L20 · 星爆终曲 ★终极全机关压轴爽关 (💥双波+碎2石+🔄+🌀+⚡ 全同台直冲 128!!)',
      target: 128,
      // 第1步: (0,1)=2 右 -> 2+2=4+4=8 停 (2,1) -> 第1波冲击波：炸碎*(3,1) + 震飞(2,2)=8向下 -> 撞F/(2,3)向左(变F\) -> 吃8+16变32停(0,3) -> 第2波冲击波炸碎*(0,2)！
      // 第2步: (0,3)=32 上 -> 穿碎*(0,2) -> 进@A(0,0) -> 从@A(3,3)上喷出 -> 踩(3,2)=×2变64 -> 穿碎*(3,1) -> 撞(3,0)=64 爆出 128!!
      tiles: [[0,1,2],[1,1,2],[2,1,4],[3,0,64],[2,2,8],[1,3,8],[0,3,16]],
      cracks: [[3,1],[0,2]],
      flips: [[2,3,'/']],
      portals: [[0,0,'A'],[3,3,'A']],
      pads: [[3,2]]
    }
  ];

  for (const c of candidates) {
    const { g, p } = buildBoard(c);
    const r = solve(g, p, c.target, 6, 120000);
    console.log(`\n=== ${c.name} (target=${c.target}) ===`);
    printBoard(g, p);
    console.log(`  par=${r.par} opt=${r.optCount} maxM=${r.maxMerges} b=${r.bounces} flip=${r.flips} portal=${r.portals} x2=${r.boosts} shock=${r.shockwaves} shat=${r.shatters} sec=${r.secondary}`);
    if (r.path) {
      console.log('  path:', r.path.map(s => `(${s.mv[0]},${s.mv[1]}) ${s.mv[2]} [m=${s.info.merges},b=${s.info.bounces},f=${s.info.flips},p=${s.info.portals},x2=${s.info.boosts},sw=${s.info.shockwaves},sh=${s.info.shatters},sec=${s.info.secondarySlides}->${s.info.value}]`).join('\n        '));
    }
  }
}

module.exports = {
  N, ROCK, PRISM_SLASH, PRISM_BACK, FLIP_SLASH, FLIP_BACK, CRACK_ROCK, PORTAL_A, PORTAL_B,
  DIRS, DIR_NAMES, SHOCK_ORDER, idx, isFixedPrism, isFlipPrism, isAnyPrism, isPortal, isTransit,
  reflect, flipCell, findPortalExit, slideSingle, applyMove, maxTile, solve, buildBoard
};
