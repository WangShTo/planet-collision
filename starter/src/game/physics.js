// 《星球碰撞》纯确定性物理与实时 BFS 求解引擎（零 Canvas / DOM 依赖）
// 规则严格与 prototype/index.html v0.3.2 & 设计文档-关卡制合成.md 对齐

var N = 4;
var DIRS = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
var DIR_KEYS = ["up","down","left","right"];
var SHOCK_ORDER = ["up","right","down","left"];

var ROCK        = -1;
var PRISM_SLASH = -2;
var PRISM_BACK  = -3;
var FLIP_SLASH  = -4;
var FLIP_BACK   = -5;
var CRACK_ROCK  = -6;
var PORTAL_A    = -7;
var PORTAL_B    = -8;

function isFixedPrism(v) { return v === PRISM_SLASH || v === PRISM_BACK; }
function isFlipPrism(v)  { return v === FLIP_SLASH  || v === FLIP_BACK; }
function isAnyPrism(v)   { return isFixedPrism(v)   || isFlipPrism(v); }
function isPortal(v)     { return v === PORTAL_A    || v === PORTAL_B; }
function isTransit(v)    { return isAnyPrism(v)     || isPortal(v); }

function reflectDir(cell, dx, dy) {
  if (cell === PRISM_SLASH || cell === FLIP_SLASH) return [-dy, -dx];
  if (cell === PRISM_BACK  || cell === FLIP_BACK)  return [dy, dx];
  return null;
}

function flipCellVal(cell) {
  if (cell === FLIP_SLASH) return FLIP_BACK;
  if (cell === FLIP_BACK)  return FLIP_SLASH;
  return cell;
}

function emptyGrid() {
  var g = [];
  for (var y = 0; y < N; y++) {
    var r = [];
    for (var x = 0; x < N; x++) r.push(0);
    g.push(r);
  }
  return g;
}

function cloneGrid(g) {
  var c = [];
  for (var y = 0; y < N; y++) c.push(g[y].slice());
  return c;
}

function flipSignature(g) {
  var s = "";
  for (var y = 0; y < N; y++) {
    for (var x = 0; x < N; x++) {
      if (g[y][x] === FLIP_SLASH) s += y + "" + x + "s,";
      else if (g[y][x] === FLIP_BACK) s += y + "" + x + "b,";
    }
  }
  return s;
}

function findPortalExit(g, px, py, code) {
  for (var y = 0; y < N; y++) {
    for (var x = 0; x < N; x++) {
      if ((x !== px || y !== py) && g[y][x] === code) return { x:x, y:y };
    }
  }
  return null;
}

function gridMax(g) {
  var m = 0;
  for (var y = 0; y < N; y++) {
    for (var x = 0; x < N; x++) {
      if (g[y][x] > m) m = g[y][x];
    }
  }
  return m;
}

function stateKey2D(g, p) {
  var a = [], b = [];
  for (var y = 0; y < N; y++) {
    for (var x = 0; x < N; x++) {
      a.push(g[y][x]);
      b.push(p[y][x]);
    }
  }
  return a.join(",") + "|" + b.join("");
}

function buildBoardFromLevel(L) {
  var g = emptyGrid();
  var p = emptyGrid();
  for (var i = 0; i < L.tiles.length; i++) {
    var t = L.tiles[i];
    g[t[1]][t[0]] = t[2];
  }
  if (L.rocks) {
    for (var r = 0; r < L.rocks.length; r++) g[L.rocks[r][1]][L.rocks[r][0]] = ROCK;
  }
  if (L.cracks) {
    for (var cr = 0; cr < L.cracks.length; cr++) g[L.cracks[cr][1]][L.cracks[cr][0]] = CRACK_ROCK;
  }
  if (L.prisms) {
    for (var pr = 0; pr < L.prisms.length; pr++) {
      g[L.prisms[pr][1]][L.prisms[pr][0]] = L.prisms[pr][2] === "/" ? PRISM_SLASH : PRISM_BACK;
    }
  }
  if (L.flips) {
    for (var fl = 0; fl < L.flips.length; fl++) {
      g[L.flips[fl][1]][L.flips[fl][0]] = L.flips[fl][2] === "/" ? FLIP_SLASH : FLIP_BACK;
    }
  }
  if (L.portals) {
    for (var po = 0; po < L.portals.length; po++) {
      g[L.portals[po][1]][L.portals[po][0]] = L.portals[po][2] === "B" ? PORTAL_B : PORTAL_A;
    }
  }
  if (L.pads) {
    for (var pd = 0; pd < L.pads.length; pd++) p[L.pads[pd][1]][L.pads[pd][0]] = 1;
  }
  return { grid: g, pads: p };
}

function slideSingleOnGrid(gridIn, padsIn, x, y, dir) {
  var d0 = DIRS[dir];
  if (!d0) return null;
  var start = gridIn[y][x];
  if (!start || start < 0) return null;

  var gg = cloneGrid(gridIn);
  var pp = cloneGrid(padsIn);
  gg[y][x] = 0;

  var v = start;
  var cx = x, cy = y;
  var dx = d0[0], dy = d0[1];
  var moved = false;
  var path = [{ x:x, y:y }];
  var stepVals = [v];
  var merges = [], bounces = [], flips = [], portals = [], boosts = [];
  var visited = {};

  for (var guard = 0; guard < 64; guard++) {
    var sk = cx + "," + cy + "," + dx + "," + dy + "," + v + "|" + flipSignature(gg);
    if (visited[sk]) break;
    visited[sk] = true;

    var nx = cx + dx, ny = cy + dy;
    if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;
    var occ = gg[ny][nx];

    if (occ === 0) {
      cx = nx; cy = ny; moved = true;
      if (pp[cy][cx] === 1) {
        pp[cy][cx] = 0;
        v = v * 2;
        boosts.push({ x:cx, y:cy, value:v, pathIdx:path.length });
      }
      path.push({ x:cx, y:cy });
      stepVals.push(v);
      continue;
    }

    if (occ === v) {
      gg[ny][nx] = 0;
      v = v * 2;
      cx = nx; cy = ny; moved = true;
      merges.push({ x:cx, y:cy, value:v, pathIdx:path.length });
      if (pp[cy][cx] === 1) {
        pp[cy][cx] = 0;
        v = v * 2;
        boosts.push({ x:cx, y:cy, value:v, pathIdx:path.length });
      }
      path.push({ x:cx, y:cy });
      stepVals.push(v);
      continue;
    }

    if (isTransit(occ)) {
      var tmpG = cloneGrid(gg);
      var px = nx, py = ny, pdx = dx, pdy = dy;
      var chain = [];
      var localSeen = {};
      var exitOk = false, ex = -1, ey = -1, exitOcc = 0;

      for (var tGuard = 0; tGuard < 24; tGuard++) {
        var curCell = tmpG[py][px];
        var lk = px + "," + py + "," + pdx + "," + pdy + "," + curCell;
        if (localSeen[lk]) break;
        localSeen[lk] = true;

        if (isAnyPrism(curCell)) {
          var nd = reflectDir(curCell, pdx, pdy);
          if (!nd) break;
          var flipped = isFlipPrism(curCell);
          if (flipped) tmpG[py][px] = flipCellVal(curCell);
          chain.push({ type:"prism", x:px, y:py, kind:curCell, flipped:flipped });
          pdx = nd[0]; pdy = nd[1];

          var qx = px + pdx, qy = py + pdy;
          if (qx < 0 || qx >= N || qy < 0 || qy >= N) break;
          var qOcc = tmpG[qy][qx];
          if (isTransit(qOcc)) { px = qx; py = qy; continue; }
          if (qOcc === 0 || qOcc === v) {
            var nv = qOcc === v ? v * 2 : (pp[qy][qx] === 1 ? v * 2 : v);
            var nsk = qx + "," + qy + "," + pdx + "," + pdy + "," + nv + "|" + flipSignature(tmpG);
            if (!visited[nsk]) { exitOk = true; ex = qx; ey = qy; exitOcc = qOcc; }
          }
          break;
        }

        if (isPortal(curCell)) {
          var other = findPortalExit(tmpG, px, py, curCell);
          if (!other) break;
          chain.push({ type:"portal", fromX:px, fromY:py, toX:other.x, toY:other.y, code:curCell });
          var pqx = other.x + pdx, pqy = other.y + pdy;
          if (pqx < 0 || pqx >= N || pqy < 0 || pqy >= N) break;
          var pqOcc = tmpG[pqy][pqx];
          if (isTransit(pqOcc)) { px = pqx; py = pqy; continue; }
          if (pqOcc === 0 || pqOcc === v) {
            var pnv = pqOcc === v ? v * 2 : (pp[pqy][pqx] === 1 ? v * 2 : v);
            var pnsk = pqx + "," + pqy + "," + pdx + "," + pdy + "," + pnv + "|" + flipSignature(tmpG);
            if (!visited[pnsk]) { exitOk = true; ex = pqx; ey = pqy; exitOcc = pqOcc; }
          }
          break;
        }
        break;
      }

      if (!exitOk) break;

      gg = tmpG;
      for (var ci = 0; ci < chain.length; ci++) {
        var ch = chain[ci];
        if (ch.type === "prism") {
          bounces.push({ x:ch.x, y:ch.y, kind:ch.kind, flipped:ch.flipped, pathIdx:path.length });
          if (ch.flipped) flips.push({ x:ch.x, y:ch.y, pathIdx:path.length });
          path.push({ x:ch.x, y:ch.y });
          stepVals.push(v);
        } else {
          portals.push({ fromX:ch.fromX, fromY:ch.fromY, toX:ch.toX, toY:ch.toY, code:ch.code, pathIdx:path.length });
          path.push({ x:ch.fromX, y:ch.fromY, warp:true });
          stepVals.push(v);
          path.push({ x:ch.toX, y:ch.toY });
          stepVals.push(v);
        }
      }

      dx = pdx; dy = pdy;
      cx = ex; cy = ey;
      moved = true;

      if (exitOcc === v) {
        gg[ey][ex] = 0;
        v = v * 2;
        merges.push({ x:ex, y:ey, value:v, pathIdx:path.length });
      }
      if (pp[cy][cx] === 1) {
        pp[cy][cx] = 0;
        v = v * 2;
        boosts.push({ x:cx, y:cy, value:v, pathIdx:path.length });
      }
      path.push({ x:cx, y:cy });
      stepVals.push(v);
      continue;
    }

    break;
  }

  if (!moved) return null;
  gg[cy][cx] = v;

  return {
    dir: dir,
    from: { x:x, y:y },
    landing: { x:cx, y:cy },
    path: path,
    stepVals: stepVals,
    merges: merges,
    bounces: bounces,
    flips: flips,
    portals: portals,
    boosts: boosts,
    startValue: start,
    value: v,
    beforeGrid: cloneGrid(gridIn),
    beforePads: cloneGrid(padsIn),
    nextGrid: gg,
    nextPads: pp
  };
}

function computeMoveOnGrid(gridIn, padsIn, x, y, dir) {
  var first = slideSingleOnGrid(gridIn, padsIn, x, y, dir);
  if (!first) return null;

  var gg = first.nextGrid;
  var pp = first.nextPads;
  var slides = [first];
  var shockEvents = [];
  var allShatters = [];
  var totalMerges = first.merges.length;
  var totalBounces = first.bounces.length;
  var totalFlips = first.flips.length;
  var totalPortals = first.portals.length;
  var totalBoosts = first.boosts.length;

  var queue = [];
  if (first.merges.length >= 2) {
    queue.push({ x:first.landing.x, y:first.landing.y, wave:1, afterSlideIdx:0 });
  }

  while (queue.length > 0) {
    var sw = queue.shift();
    if (sw.wave > 2) continue;

    var waveShatters = [];
    var knockTargets = [];
    for (var si = 0; si < SHOCK_ORDER.length; si++) {
      var dn = SHOCK_ORDER[si];
      var dv = DIRS[dn];
      var tx = sw.x + dv[0], ty = sw.y + dv[1];
      if (tx < 0 || tx >= N || ty < 0 || ty >= N) continue;
      var cell = gg[ty][tx];
      if (cell === CRACK_ROCK) {
        gg[ty][tx] = 0;
        waveShatters.push({ x:tx, y:ty });
        allShatters.push({ x:tx, y:ty });
      } else if (cell > 0) {
        knockTargets.push({ x:tx, y:ty, dir:dn });
      }
    }

    var waveKnocks = [];
    for (var ki = 0; ki < knockTargets.length; ki++) {
      var kt = knockTargets[ki];
      if (gg[kt.y][kt.x] <= 0) continue;
      var sub = slideSingleOnGrid(gg, pp, kt.x, kt.y, kt.dir);
      if (!sub) continue;
      var slideIdx = slides.length;
      slides.push(sub);
      waveKnocks.push(sub);
      gg = sub.nextGrid;
      pp = sub.nextPads;
      totalMerges += sub.merges.length;
      totalBounces += sub.bounces.length;
      totalFlips += sub.flips.length;
      totalPortals += sub.portals.length;
      totalBoosts += sub.boosts.length;
      if (sub.merges.length >= 2 && sw.wave < 2) {
        queue.push({ x:sub.landing.x, y:sub.landing.y, wave:sw.wave + 1, afterSlideIdx:slideIdx });
      }
    }

    if (waveShatters.length > 0 || waveKnocks.length > 0) {
      shockEvents.push({
        x:sw.x, y:sw.y, wave:sw.wave,
        afterSlideIdx: sw.afterSlideIdx,
        shatters: waveShatters,
        knocks: waveKnocks,
        gridAfterShatter: cloneGrid(gg)
      });
    }
  }

  return {
    dir: dir,
    from: first.from,
    landing: first.landing,
    path: first.path,
    stepVals: first.stepVals,
    merges: first.merges,
    bounces: first.bounces,
    flips: first.flips,
    portals: first.portals,
    boosts: first.boosts,
    startValue: first.startValue,
    value: first.value,
    slides: slides,
    shockEvents: shockEvents,
    shatters: allShatters,
    totalMerges: totalMerges,
    totalBounces: totalBounces,
    totalFlips: totalFlips,
    totalPortals: totalPortals,
    totalBoosts: totalBoosts,
    nextGrid: gg,
    nextPads: pp
  };
}

function solveState(grid, pads, target, maxD, stateCap) {
  var cap = stateCap || 50000;
  if (gridMax(grid) >= target) return [];
  if (maxD <= 0) return null;

  var sk = stateKey2D(grid, pads);
  var seen = {}; seen[sk] = true;
  var parent = {};
  var frG = [grid], frP = [pads], frK = [sk];
  var count = 1;

  for (var depth = 1; depth <= maxD; depth++) {
    var ng = [], np = [], nk = [];
    for (var i = 0; i < frG.length; i++) {
      var gg = frG[i], pp = frP[i], gk = frK[i];
      for (var yy = 0; yy < N; yy++) {
        for (var xx = 0; xx < N; xx++) {
          if (gg[yy][xx] < 2) continue;
          for (var ki = 0; ki < DIR_KEYS.length; ki++) {
            var r = computeMoveOnGrid(gg, pp, xx, yy, DIR_KEYS[ki]);
            if (!r) continue;
            var k = stateKey2D(r.nextGrid, r.nextPads);
            if (seen[k]) continue;
            seen[k] = true;
            count++;
            parent[k] = { prev:gk, mv:[xx, yy, DIR_KEYS[ki]] };
            if (gridMax(r.nextGrid) >= target) {
              var seq = [];
              var cur = k;
              while (parent[cur]) { seq.push(parent[cur].mv); cur = parent[cur].prev; }
              seq.reverse();
              return seq;
            }
            ng.push(r.nextGrid); np.push(r.nextPads); nk.push(k);
          }
        }
      }
      if (count > cap) return null;
    }
    frG = ng; frP = np; frK = nk;
    if (!frG.length) return null;
  }
  return null;
}

module.exports = {
  N: N,
  DIRS: DIRS,
  DIR_KEYS: DIR_KEYS,
  SHOCK_ORDER: SHOCK_ORDER,
  ROCK: ROCK,
  PRISM_SLASH: PRISM_SLASH,
  PRISM_BACK: PRISM_BACK,
  FLIP_SLASH: FLIP_SLASH,
  FLIP_BACK: FLIP_BACK,
  CRACK_ROCK: CRACK_ROCK,
  PORTAL_A: PORTAL_A,
  PORTAL_B: PORTAL_B,
  isFixedPrism: isFixedPrism,
  isFlipPrism: isFlipPrism,
  isAnyPrism: isAnyPrism,
  isPortal: isPortal,
  isTransit: isTransit,
  emptyGrid: emptyGrid,
  cloneGrid: cloneGrid,
  gridMax: gridMax,
  buildBoardFromLevel: buildBoardFromLevel,
  slideSingleOnGrid: slideSingleOnGrid,
  computeMoveOnGrid: computeMoveOnGrid,
  solveState: solveState
};
