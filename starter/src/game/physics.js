// 《星球碰撞》v0.4 统一确定性物理、求解器与每日/无尽引擎（零 Canvas / DOM 依赖）
// UMD 导出：同时服务于 Node 求解器/审计、starter 微信小游戏、以及内联进 prototype/docs 单文件版
(function (root) {
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  var DIR_KEYS = ["up", "down", "left", "right"];
  var SHOCK_ORDER = ["up", "right", "down", "left"];

  var ROCK        = -1;
  var PRISM_SLASH = -2;
  var PRISM_BACK  = -3;
  var FLIP_SLASH  = -4;
  var FLIP_BACK   = -5;
  var CRACK_ROCK  = -6;
  var PORTAL_A    = -7;
  var PORTAL_B    = -8;
  var VOID        = -9;

  var PAD_NONE   = 0;
  var PAD_BOOST  = 1; // ×2 一次性跃迁格
  var PAD_DECAY  = 2; // ÷2 一次性衰变裂隙（2踩上直接湮灭）
  var PAD_STICKY = 3; // 永久黏滞泥沼（滑入即急停，下回合可滑出）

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

  function levelDims(L) {
    var cols = (L && (L.cols || L.size)) || 4;
    var rows = (L && (L.rows || L.size)) || cols;
    return { cols: cols, rows: rows };
  }

  function gridDims(g) {
    var rows = g.length;
    var cols = rows > 0 ? g[0].length : 4;
    return { cols: cols, rows: rows };
  }

  function emptyGrid(cols, rows) {
    var c = cols || 4;
    var r = rows || c;
    var g = [];
    for (var y = 0; y < r; y++) {
      var row = [];
      for (var x = 0; x < c; x++) row.push(0);
      g.push(row);
    }
    return g;
  }

  function cloneGrid(g) {
    var c = [];
    for (var y = 0; y < g.length; y++) c.push(g[y].slice());
    return c;
  }

  function flipSignature(g) {
    var s = "";
    var rows = g.length, cols = g[0].length;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var v = g[y][x];
        if (v === FLIP_SLASH) s += y + "_" + x + "s,";
        else if (v === FLIP_BACK) s += y + "_" + x + "b,";
      }
    }
    return s;
  }

  function findPortalExit(g, px, py, code) {
    var rows = g.length, cols = g[0].length;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        if ((x !== px || y !== py) && g[y][x] === code) return { x: x, y: y };
      }
    }
    return null;
  }

  function gridMax(g) {
    var m = 0;
    for (var y = 0; y < g.length; y++) {
      var row = g[y];
      for (var x = 0; x < row.length; x++) {
        if (row[x] > m) m = row[x];
      }
    }
    return m;
  }

  function countCrackRocks(g) {
    var n = 0;
    for (var y = 0; y < g.length; y++) {
      var row = g[y];
      for (var x = 0; x < row.length; x++) {
        if (row[x] === CRACK_ROCK) n++;
      }
    }
    return n;
  }

  function countPlanetsAtLeast(g, val) {
    var n = 0;
    for (var y = 0; y < g.length; y++) {
      var row = g[y];
      for (var x = 0; x < row.length; x++) {
        if (row[x] >= val) n++;
      }
    }
    return n;
  }

  function getGoal(L) {
    if (L && L.goal) return L.goal;
    return { type: "merge", val: (L && L.target) || 8 };
  }

  function isGoalMet(g, L) {
    var goal = getGoal(L);
    if (goal.type === "dock") {
      return g[goal.y] && g[goal.y][goal.x] === goal.val;
    }
    if (goal.type === "twin") {
      return countPlanetsAtLeast(g, goal.val) >= (goal.count || 2);
    }
    if (goal.type === "shatter") {
      return countCrackRocks(g) === 0;
    }
    return gridMax(g) >= (goal.val || (L && L.target) || 8);
  }

  function goalShortLabel(L) {
    var goal = getGoal(L);
    if (goal.type === "dock") return "归位 " + goal.val;
    if (goal.type === "twin") return "双子 " + goal.val + "×" + (goal.count || 2);
    if (goal.type === "shatter") return "破晶清台";
    return "目标 " + (goal.val || L.target);
  }

  function goalProgress(g, L) {
    var goal = getGoal(L);
    if (goal.type === "dock") {
      var atDock = (g[goal.y] && g[goal.y][goal.x] > 0) ? g[goal.y][goal.x] : 0;
      var met = atDock === goal.val;
      var maxV = gridMax(g);
      return {
        left: "星标位 " + (atDock || "空"),
        right: "归位 " + goal.val,
        ratio: met ? 1 : Math.min(0.85, Math.max(0.08, maxV / goal.val * 0.7))
      };
    }
    if (goal.type === "twin") {
      var need = goal.count || 2;
      var cur = countPlanetsAtLeast(g, goal.val);
      return {
        left: "已成 " + cur + "/" + need + " 颗 " + goal.val,
        right: "双子 " + goal.val + "×" + need,
        ratio: Math.min(1, cur / need)
      };
    }
    if (goal.type === "shatter") {
      var total = (L && L.cracks) ? L.cracks.length : 1;
      var leftC = countCrackRocks(g);
      var broken = Math.max(0, total - leftC);
      return {
        left: "已碎晶石 " + broken + "/" + total,
        right: "清台目标",
        ratio: Math.min(1, broken / Math.max(1, total))
      };
    }
    var target = goal.val || (L && L.target) || 8;
    var curMax = gridMax(g);
    return {
      left: "最大 " + curMax,
      right: "目标 " + target,
      ratio: Math.min(1, Math.log2(Math.max(2, curMax)) / Math.log2(Math.max(2, target)))
    };
  }

  function stateKey2D(g, p, f) {
    var rows = g.length, cols = g[0].length;
    var a = [], b = [], c = [];
    var hasF = false;
    for (var y = 0; y < rows; y++) {
      var gr = g[y], pr = p[y], fr = f ? f[y] : null;
      for (var x = 0; x < cols; x++) {
        a.push(gr[x]);
        b.push(pr[x]);
        var fv = fr ? fr[x] : 0;
        if (fv) hasF = true;
        c.push(fv);
      }
    }
    return hasF ? (a.join(",") + "|" + b.join("") + "|" + c.join("")) : (a.join(",") + "|" + b.join(""));
  }

  function buildBoardFromLevel(L) {
    var d = levelDims(L);
    var g = emptyGrid(d.cols, d.rows);
    var p = emptyGrid(d.cols, d.rows);
    var f = emptyGrid(d.cols, d.rows);

    if (L.voids) {
      for (var vi = 0; vi < L.voids.length; vi++) {
        g[L.voids[vi][1]][L.voids[vi][0]] = VOID;
      }
    }
    if (L.tiles) {
      for (var i = 0; i < L.tiles.length; i++) {
        var t = L.tiles[i];
        g[t[1]][t[0]] = t[2];
      }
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
      for (var pd = 0; pd < L.pads.length; pd++) p[L.pads[pd][1]][L.pads[pd][0]] = PAD_BOOST;
    }
    if (L.decays) {
      for (var dc = 0; dc < L.decays.length; dc++) p[L.decays[dc][1]][L.decays[dc][0]] = PAD_DECAY;
    }
    if (L.stickies) {
      for (var st = 0; st < L.stickies.length; st++) p[L.stickies[st][1]][L.stickies[st][0]] = PAD_STICKY;
    }
    if (L.frozen) {
      for (var fr = 0; fr < L.frozen.length; fr++) f[L.frozen[fr][1]][L.frozen[fr][0]] = 1;
    }
    return { grid: g, pads: p, frozen: f, cols: d.cols, rows: d.rows };
  }

  function stepCoord(x, y, dx, dy, cols, rows, wrap) {
    var nx = x + dx, ny = y + dy;
    var wrapped = false;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) {
      if (!wrap) return null;
      nx = (nx + cols) % cols;
      ny = (ny + rows) % rows;
      wrapped = true;
    }
    return { x: nx, y: ny, wrapped: wrapped };
  }

  function slideSingleOnGrid(gridIn, padsIn, frozenIn, x, y, dir, opts) {
    // 兼容旧调用签名 slideSingleOnGrid(grid, pads, x, y, dir)
    if (typeof frozenIn === "number") {
      opts = dir;
      dir = y;
      y = x;
      x = frozenIn;
      frozenIn = null;
    }
    var d0 = DIRS[dir];
    if (!d0) return null;
    var rows = gridIn.length, cols = gridIn[0].length;
    var start = gridIn[y][x];
    if (!start || start < 2) return null;
    if (frozenIn && frozenIn[y][x] === 1) return null; // 冰封星无法被直接推动

    var wrap = !!(opts && opts.wrap);
    var gg = cloneGrid(gridIn);
    var pp = cloneGrid(padsIn);
    var ff = frozenIn ? cloneGrid(frozenIn) : emptyGrid(cols, rows);
    gg[y][x] = 0;

    var v = start;
    var cx = x, cy = y;
    var dx = d0[0], dy = d0[1];
    var moved = false;
    var evaporated = false;
    var hitLoop = false;
    var wrappedAny = false;
    var path = [{ x: x, y: y }];
    var stepVals = [v];
    var merges = [], bounces = [], flips = [], portals = [], boosts = [];
    var decays = [], thaws = [], stickies = [];
    var visited = {};

    var maxGuard = cols * rows * 4 + 24;
    for (var guard = 0; guard < maxGuard; guard++) {
      var sk = cx + "," + cy + "," + dx + "," + dy + "," + v + "|" + flipSignature(gg);
      if (visited[sk]) { hitLoop = true; break; }
      visited[sk] = true;

      var step = stepCoord(cx, cy, dx, dy, cols, rows, wrap);
      if (!step) break;
      var nx = step.x, ny = step.y;
      var occ = gg[ny][nx];

      if (occ === 0) {
        cx = nx; cy = ny; moved = true;
        if (step.wrapped) wrappedAny = true;
        var pt0 = step.wrapped ? { x: cx, y: cy, wrapEdge: true } : { x: cx, y: cy };
        var pad0 = pp[cy][cx];
        if (pad0 === PAD_BOOST) {
          pp[cy][cx] = 0;
          v = v * 2;
          boosts.push({ x: cx, y: cy, value: v, pathIdx: path.length });
        } else if (pad0 === PAD_DECAY) {
          pp[cy][cx] = 0;
          v = Math.floor(v / 2);
          var evap0 = v < 2;
          decays.push({ x: cx, y: cy, value: evap0 ? 0 : v, evaporated: evap0, pathIdx: path.length });
          path.push(pt0);
          stepVals.push(evap0 ? 0 : v);
          if (evap0) { evaporated = true; break; }
          continue;
        } else if (pad0 === PAD_STICKY) {
          stickies.push({ x: cx, y: cy, pathIdx: path.length });
          path.push(pt0);
          stepVals.push(v);
          break;
        }
        path.push(pt0);
        stepVals.push(v);
        continue;
      }

      if (occ === v) {
        if (ff[ny][nx] === 1) {
          ff[ny][nx] = 0;
          thaws.push({ x: nx, y: ny, pathIdx: path.length });
        }
        gg[ny][nx] = 0;
        v = v * 2;
        cx = nx; cy = ny; moved = true;
        if (step.wrapped) wrappedAny = true;
        var pt1 = step.wrapped ? { x: cx, y: cy, wrapEdge: true } : { x: cx, y: cy };
        merges.push({ x: cx, y: cy, value: v, pathIdx: path.length });
        var pad1 = pp[cy][cx];
        if (pad1 === PAD_BOOST) {
          pp[cy][cx] = 0;
          v = v * 2;
          boosts.push({ x: cx, y: cy, value: v, pathIdx: path.length });
        } else if (pad1 === PAD_DECAY) {
          pp[cy][cx] = 0;
          v = Math.floor(v / 2);
          decays.push({ x: cx, y: cy, value: v, evaporated: false, pathIdx: path.length });
        } else if (pad1 === PAD_STICKY) {
          stickies.push({ x: cx, y: cy, pathIdx: path.length });
          path.push(pt1);
          stepVals.push(v);
          break;
        }
        path.push(pt1);
        stepVals.push(v);
        continue;
      }

      if (isTransit(occ)) {
        var tmpG = cloneGrid(gg);
        var px = nx, py = ny, pdx = dx, pdy = dy;
        var chain = [];
        var localSeen = {};
        var exitOk = false, ex = -1, ey = -1, exitOcc = 0, exitWrapped = false;
        var enterWrapped = step.wrapped;

        for (var tGuard = 0; tGuard < 32; tGuard++) {
          var curCell = tmpG[py][px];
          var lk = px + "," + py + "," + pdx + "," + pdy + "," + curCell;
          if (localSeen[lk]) break;
          localSeen[lk] = true;

          if (isAnyPrism(curCell)) {
            var nd = reflectDir(curCell, pdx, pdy);
            if (!nd) break;
            var flipped = isFlipPrism(curCell);
            if (flipped) tmpG[py][px] = flipCellVal(curCell);
            chain.push({ type: "prism", x: px, y: py, kind: curCell, flipped: flipped, wrapEdge: enterWrapped });
            enterWrapped = false;
            pdx = nd[0]; pdy = nd[1];

            var qStep = stepCoord(px, py, pdx, pdy, cols, rows, wrap);
            if (!qStep) break;
            var qx = qStep.x, qy = qStep.y;
            var qOcc = tmpG[qy][qx];
            if (isTransit(qOcc)) { px = qx; py = qy; enterWrapped = qStep.wrapped; continue; }
            if (qOcc === 0 || qOcc === v) {
              var nv = qOcc === v ? v * 2 : v;
              if (pp[qy][qx] === PAD_BOOST) nv = nv * 2;
              else if (pp[qy][qx] === PAD_DECAY) nv = Math.floor(nv / 2);
              var nsk = qx + "," + qy + "," + pdx + "," + pdy + "," + nv + "|" + flipSignature(tmpG);
              if (!visited[nsk]) { exitOk = true; ex = qx; ey = qy; exitOcc = qOcc; exitWrapped = qStep.wrapped; }
            }
            break;
          }

          if (isPortal(curCell)) {
            var other = findPortalExit(tmpG, px, py, curCell);
            if (!other) break;
            chain.push({ type: "portal", fromX: px, fromY: py, toX: other.x, toY: other.y, code: curCell, wrapEdge: enterWrapped });
            enterWrapped = false;
            var pqStep = stepCoord(other.x, other.y, pdx, pdy, cols, rows, wrap);
            if (!pqStep) break;
            var pqx = pqStep.x, pqy = pqStep.y;
            var pqOcc = tmpG[pqy][pqx];
            if (isTransit(pqOcc)) { px = pqx; py = pqy; enterWrapped = pqStep.wrapped; continue; }
            if (pqOcc === 0 || pqOcc === v) {
              var pnv = pqOcc === v ? v * 2 : v;
              if (pp[pqy][pqx] === PAD_BOOST) pnv = pnv * 2;
              else if (pp[pqy][pqx] === PAD_DECAY) pnv = Math.floor(pnv / 2);
              var pnsk = pqx + "," + pqy + "," + pdx + "," + pdy + "," + pnv + "|" + flipSignature(tmpG);
              if (!visited[pnsk]) { exitOk = true; ex = pqx; ey = pqy; exitOcc = pqOcc; exitWrapped = pqStep.wrapped; }
            }
            break;
          }
          break;
        }

        if (!exitOk) break;

        gg = tmpG;
        for (var ci = 0; ci < chain.length; ci++) {
          var ch = chain[ci];
          if (ch.wrapEdge) wrappedAny = true;
          if (ch.type === "prism") {
            bounces.push({ x: ch.x, y: ch.y, kind: ch.kind, flipped: ch.flipped, pathIdx: path.length });
            if (ch.flipped) flips.push({ x: ch.x, y: ch.y, pathIdx: path.length });
            path.push(ch.wrapEdge ? { x: ch.x, y: ch.y, wrapEdge: true } : { x: ch.x, y: ch.y });
            stepVals.push(v);
          } else {
            portals.push({ fromX: ch.fromX, fromY: ch.fromY, toX: ch.toX, toY: ch.toY, code: ch.code, pathIdx: path.length });
            path.push(ch.wrapEdge ? { x: ch.fromX, y: ch.fromY, warp: true, wrapEdge: true } : { x: ch.fromX, y: ch.fromY, warp: true });
            stepVals.push(v);
            path.push({ x: ch.toX, y: ch.toY });
            stepVals.push(v);
          }
        }

        dx = pdx; dy = pdy;
        cx = ex; cy = ey;
        moved = true;
        if (exitWrapped) wrappedAny = true;
        var pt2 = exitWrapped ? { x: cx, y: cy, wrapEdge: true } : { x: cx, y: cy };

        if (exitOcc === v) {
          if (ff[ey][ex] === 1) {
            ff[ey][ex] = 0;
            thaws.push({ x: ex, y: ey, pathIdx: path.length });
          }
          gg[ey][ex] = 0;
          v = v * 2;
          merges.push({ x: ex, y: ey, value: v, pathIdx: path.length });
        }
        var pad2 = pp[cy][cx];
        if (pad2 === PAD_BOOST) {
          pp[cy][cx] = 0;
          v = v * 2;
          boosts.push({ x: cx, y: cy, value: v, pathIdx: path.length });
        } else if (pad2 === PAD_DECAY) {
          pp[cy][cx] = 0;
          v = Math.floor(v / 2);
          var evap2 = v < 2;
          decays.push({ x: cx, y: cy, value: evap2 ? 0 : v, evaporated: evap2, pathIdx: path.length });
          path.push(pt2);
          stepVals.push(evap2 ? 0 : v);
          if (evap2) { evaporated = true; break; }
          continue;
        } else if (pad2 === PAD_STICKY) {
          stickies.push({ x: cx, y: cy, pathIdx: path.length });
          path.push(pt2);
          stepVals.push(v);
          break;
        }
        path.push(pt2);
        stepVals.push(v);
        continue;
      }

      break;
    }

    if (!moved) return null;
    // 环面空轨道无任何碰撞/机关变化导致纯原地兜圈：判无效步，防止无墙随意退 1 格漏洞
    if (hitLoop && !evaporated && merges.length === 0 && boosts.length === 0 && decays.length === 0 && flips.length === 0 && stickies.length === 0) {
      return null;
    }
    if (!evaporated && cx === x && cy === y && merges.length === 0 && boosts.length === 0 && decays.length === 0 && thaws.length === 0 && flips.length === 0) {
      return null;
    }

    if (!evaporated) gg[cy][cx] = v;

    return {
      dir: dir,
      from: { x: x, y: y },
      landing: { x: cx, y: cy },
      path: path,
      stepVals: stepVals,
      merges: merges,
      bounces: bounces,
      flips: flips,
      portals: portals,
      boosts: boosts,
      decays: decays,
      thaws: thaws,
      stickies: stickies,
      evaporated: evaporated,
      wrapped: wrappedAny,
      startValue: start,
      value: evaporated ? 0 : v,
      beforeGrid: cloneGrid(gridIn),
      beforePads: cloneGrid(padsIn),
      beforeFrozen: frozenIn ? cloneGrid(frozenIn) : emptyGrid(cols, rows),
      nextGrid: gg,
      nextPads: pp,
      nextFrozen: ff
    };
  }

  function computeMoveOnGrid(gridIn, padsIn, frozenIn, x, y, dir, opts) {
    // 兼容旧调用签名 computeMoveOnGrid(grid, pads, x, y, dir)
    if (typeof frozenIn === "number") {
      opts = dir;
      dir = y;
      y = x;
      x = frozenIn;
      frozenIn = null;
    }
    var rows = gridIn.length, cols = gridIn[0].length;
    var ffIn = frozenIn || emptyGrid(cols, rows);
    var first = slideSingleOnGrid(gridIn, padsIn, ffIn, x, y, dir, opts);
    if (!first) return null;

    var shockThreshold = (opts && opts.shockThreshold) || 2;
    var gg = first.nextGrid;
    var pp = first.nextPads;
    var ff = first.nextFrozen;
    var slides = [first];
    var shockEvents = [];
    var allShatters = [];
    var allShockThaws = [];
    var totalMerges = first.merges.length;
    var totalBounces = first.bounces.length;
    var totalFlips = first.flips.length;
    var totalPortals = first.portals.length;
    var totalBoosts = first.boosts.length;
    var totalDecays = first.decays.length;
    var totalThaws = first.thaws.length;
    var totalStickies = first.stickies.length;

    var queue = [];
    if (!first.evaporated && first.merges.length >= shockThreshold) {
      queue.push({ x: first.landing.x, y: first.landing.y, wave: 1, afterSlideIdx: 0 });
    }

    while (queue.length > 0) {
      var sw = queue.shift();
      if (sw.wave > 2) continue;

      var waveShatters = [];
      var waveThaws = [];
      var knockTargets = [];
      for (var si = 0; si < SHOCK_ORDER.length; si++) {
        var dn = SHOCK_ORDER[si];
        var dv = DIRS[dn];
        var tx = sw.x + dv[0], ty = sw.y + dv[1];
        if (tx < 0 || tx >= cols || ty < 0 || ty >= rows) continue;
        var cell = gg[ty][tx];
        if (cell === CRACK_ROCK) {
          gg[ty][tx] = 0;
          waveShatters.push({ x: tx, y: ty });
          allShatters.push({ x: tx, y: ty });
        } else if (cell > 0 && ff[ty][tx] === 1) {
          // 冲击波震碎相邻冰封星的冰壳，原地解封
          ff[ty][tx] = 0;
          waveThaws.push({ x: tx, y: ty });
          allShockThaws.push({ x: tx, y: ty });
          totalThaws++;
        } else if (cell > 0) {
          knockTargets.push({ x: tx, y: ty, dir: dn });
        }
      }

      var waveKnocks = [];
      for (var ki = 0; ki < knockTargets.length; ki++) {
        var kt = knockTargets[ki];
        if (gg[kt.y][kt.x] <= 0 || ff[kt.y][kt.x] === 1) continue;
        var sub = slideSingleOnGrid(gg, pp, ff, kt.x, kt.y, kt.dir, opts);
        if (!sub) continue;
        var slideIdx = slides.length;
        slides.push(sub);
        waveKnocks.push(sub);
        gg = sub.nextGrid;
        pp = sub.nextPads;
        ff = sub.nextFrozen;
        totalMerges += sub.merges.length;
        totalBounces += sub.bounces.length;
        totalFlips += sub.flips.length;
        totalPortals += sub.portals.length;
        totalBoosts += sub.boosts.length;
        totalDecays += sub.decays.length;
        totalThaws += sub.thaws.length;
        totalStickies += sub.stickies.length;
        if (!sub.evaporated && sub.merges.length >= shockThreshold && sw.wave < 2) {
          queue.push({ x: sub.landing.x, y: sub.landing.y, wave: sw.wave + 1, afterSlideIdx: slideIdx });
        }
      }

      if (waveShatters.length > 0 || waveThaws.length > 0 || waveKnocks.length > 0) {
        shockEvents.push({
          x: sw.x, y: sw.y, wave: sw.wave,
          afterSlideIdx: sw.afterSlideIdx,
          shatters: waveShatters,
          thaws: waveThaws,
          knocks: waveKnocks,
          gridAfterShatter: cloneGrid(gg),
          frozenAfterShatter: cloneGrid(ff)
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
      decays: first.decays,
      thaws: first.thaws,
      stickies: first.stickies,
      evaporated: first.evaporated,
      wrapped: first.wrapped,
      startValue: first.startValue,
      value: first.value,
      slides: slides,
      shockEvents: shockEvents,
      shatters: allShatters,
      shockThaws: allShockThaws,
      totalMerges: totalMerges,
      totalBounces: totalBounces,
      totalFlips: totalFlips,
      totalPortals: totalPortals,
      totalBoosts: totalBoosts,
      totalDecays: totalDecays,
      totalThaws: totalThaws,
      totalStickies: totalStickies,
      nextGrid: gg,
      nextPads: pp,
      nextFrozen: ff
    };
  }

  function hasAnyLegalMove(grid, pads, frozen, opts) {
    var rows = grid.length, cols = grid[0].length;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        if (grid[y][x] < 2) continue;
        if (frozen && frozen[y][x] === 1) continue;
        for (var ki = 0; ki < DIR_KEYS.length; ki++) {
          if (slideSingleOnGrid(grid, pads, frozen, x, y, DIR_KEYS[ki], opts)) return true;
        }
      }
    }
    return false;
  }

  function levelOpts(L) {
    if (!L || typeof L !== "object") return {};
    return { wrap: !!L.wrap, shockThreshold: L.shockThreshold || 2 };
  }

  function solveState(grid, pads, frozen, levelOrTarget, maxD, stateCap, timeBudgetMs) {
    // 兼容旧签名 solveState(grid, pads, targetNumber, maxD, stateCap)
    if (typeof frozen === "number" || (frozen && !Array.isArray(frozen))) {
      timeBudgetMs = stateCap;
      stateCap = maxD;
      maxD = levelOrTarget;
      levelOrTarget = frozen;
      frozen = null;
    }
    var L = (typeof levelOrTarget === "number") ? { target: levelOrTarget } : levelOrTarget;
    var opts = levelOpts(L);
    var cap = stateCap || 60000;
    var budget = (typeof timeBudgetMs === "number" && timeBudgetMs > 0) ? timeBudgetMs : 0;
    var tStart = budget ? Date.now() : 0;
    if (isGoalMet(grid, L)) return [];
    if (maxD <= 0) return null;

    var rows = grid.length, cols = grid[0].length;
    var ff0 = frozen || emptyGrid(cols, rows);
    var sk = stateKey2D(grid, pads, ff0);
    var seen = {}; seen[sk] = true;
    var parent = {};
    var frG = [grid], frP = [pads], frF = [ff0], frK = [sk];
    var count = 1;

    for (var depth = 1; depth <= maxD; depth++) {
      var ng = [], np = [], nf = [], nk = [];
      for (var i = 0; i < frG.length; i++) {
        var gg = frG[i], pp = frP[i], ff = frF[i], gk = frK[i];
        for (var yy = 0; yy < rows; yy++) {
          for (var xx = 0; xx < cols; xx++) {
            if (gg[yy][xx] < 2 || ff[yy][xx] === 1) continue;
            for (var ki = 0; ki < DIR_KEYS.length; ki++) {
              var r = computeMoveOnGrid(gg, pp, ff, xx, yy, DIR_KEYS[ki], opts);
              if (!r) continue;
              var k = stateKey2D(r.nextGrid, r.nextPads, r.nextFrozen);
              if (seen[k]) continue;
              seen[k] = true;
              count++;
              parent[k] = { prev: gk, mv: [xx, yy, DIR_KEYS[ki]] };
              if (isGoalMet(r.nextGrid, L)) {
                var seq = [];
                var cur = k;
                while (parent[cur]) { seq.push(parent[cur].mv); cur = parent[cur].prev; }
                seq.reverse();
                return seq;
              }
              ng.push(r.nextGrid); np.push(r.nextPads); nf.push(r.nextFrozen); nk.push(k);
              if (count > cap) return null;
              if (budget && (count & 255) === 0 && (Date.now() - tStart) > budget) return null;
            }
          }
        }
        if (count > cap) return null;
        if (budget && (Date.now() - tStart) > budget) return null;
      }
      frG = ng; frP = np; frF = nf; frK = nk;
      if (!frG.length) return null;
    }
    return null;
  }

  // ===== 二面体 8 群对称变换（用于每日星图 & 无尽星渊，0ms 衍生且保证 par 完全一致） =====
  function swapSlash(s) { return s === "/" ? "\\" : "/"; }
  function rotDirCW(d) {
    if (d === "up") return "right";
    if (d === "right") return "down";
    if (d === "down") return "left";
    return "up";
  }
  function flipDirX(d) {
    if (d === "left") return "right";
    if (d === "right") return "left";
    return d;
  }

  function transformPoint(x, y, cols, rows, sym) {
    var w = cols, h = rows;
    var cx = x, cy = y;
    if ((sym >> 2) & 1) cx = w - 1 - cx;
    var rot = sym & 3;
    for (var r = 0; r < rot; r++) {
      var nx = h - 1 - cy;
      var ny = cx;
      cx = nx; cy = ny;
      var tmp = w; w = h; h = tmp;
    }
    return { x: cx, y: cy, cols: w, rows: h };
  }

  function transformDir(d, sym) {
    var cur = d;
    if ((sym >> 2) & 1) cur = flipDirX(cur);
    var rot = sym & 3;
    for (var r = 0; r < rot; r++) cur = rotDirCW(cur);
    return cur;
  }

  function transformLevel(L, sym) {
    sym = ((sym || 0) % 8 + 8) % 8;
    var d = levelDims(L);
    var swapPrism = (((sym >> 2) & 1) + (sym & 1)) % 2 === 1;
    var out = {};
    for (var k in L) {
      if (Object.prototype.hasOwnProperty.call(L, k)) out[k] = L[k];
    }
    var endDim = transformPoint(0, 0, d.cols, d.rows, sym);
    out.cols = endDim.cols;
    out.rows = endDim.rows;
    if (out.cols === out.rows) out.size = out.cols;
    else delete out.size;

    function mapPairs(arr) {
      if (!arr) return undefined;
      var res = [];
      for (var i = 0; i < arr.length; i++) {
        var pt = transformPoint(arr[i][0], arr[i][1], d.cols, d.rows, sym);
        var item = [pt.x, pt.y];
        for (var j = 2; j < arr[i].length; j++) item.push(arr[i][j]);
        res.push(item);
      }
      return res;
    }

    if (L.tiles)    out.tiles    = mapPairs(L.tiles);
    if (L.rocks)    out.rocks    = mapPairs(L.rocks);
    if (L.cracks)   out.cracks   = mapPairs(L.cracks);
    if (L.voids)    out.voids    = mapPairs(L.voids);
    if (L.portals)  out.portals  = mapPairs(L.portals);
    if (L.pads)     out.pads     = mapPairs(L.pads);
    if (L.decays)   out.decays   = mapPairs(L.decays);
    if (L.stickies) out.stickies = mapPairs(L.stickies);
    if (L.frozen)   out.frozen   = mapPairs(L.frozen);
    if (L.prisms) {
      out.prisms = mapPairs(L.prisms).map(function (p) {
        return [p[0], p[1], swapPrism ? swapSlash(p[2]) : p[2]];
      });
    }
    if (L.flips) {
      out.flips = mapPairs(L.flips).map(function (p) {
        return [p[0], p[1], swapPrism ? swapSlash(p[2]) : p[2]];
      });
    }
    if (L.goal) {
      var gCopy = {};
      for (var gk in L.goal) gCopy[gk] = L.goal[gk];
      if (gCopy.type === "dock") {
        var gp = transformPoint(gCopy.x, gCopy.y, d.cols, d.rows, sym);
        gCopy.x = gp.x; gCopy.y = gp.y;
      }
      out.goal = gCopy;
    }
    if (L.sol) {
      out.sol = L.sol.map(function (m) {
        var mp = transformPoint(m[0], m[1], d.cols, d.rows, sym);
        return [mp.x, mp.y, transformDir(m[2], sym)];
      });
    }
    return out;
  }

  // ===== 日期种子与每日星图 / 无尽星渊编排 =====
  function todayKey(dObj) {
    var d = dObj || new Date();
    var y = d.getFullYear();
    var m = ("0" + (d.getMonth() + 1)).slice(-2);
    var dd = ("0" + d.getDate()).slice(-2);
    return y + "-" + m + "-" + dd;
  }

  function hashString(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function getDailyLevel(dateKey, dailyPool) {
    var dk = dateKey || todayKey();
    var pool = dailyPool || [];
    if (!pool.length) return null;
    var h = hashString("planet-daily-v4:" + dk);
    var idx = h % pool.length;
    var sym = Math.floor(h / pool.length) % 8;
    var base = pool[idx];
    var lvl = transformLevel(base, sym);
    var dims = levelDims(lvl);
    lvl.mode = "daily";
    lvl.dateKey = dk;
    lvl.dailyId = idx;
    lvl.name = "每日星图 · " + dk.slice(5);
    lvl.badge = dims.cols + "×" + dims.rows + (lvl.wrap ? " 环面" : (lvl.voids && lvl.voids.length ? " 异形" : ""));
    return lvl;
  }

  function calcDailyStreak(historyMap, nowDate) {
    if (!historyMap) return 0;
    var d = nowDate ? new Date(nowDate.getTime()) : new Date();
    var k0 = todayKey(d);
    if (!historyMap[k0]) {
      d.setDate(d.getDate() - 1);
      if (!historyMap[todayKey(d)]) return 0;
    }
    var streak = 0;
    for (var i = 0; i < 365; i++) {
      if (historyMap[todayKey(d)]) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function getRecent7Days(historyMap, nowDate) {
    var out = [];
    var base = nowDate ? new Date(nowDate.getTime()) : new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(base.getTime());
      d.setDate(d.getDate() - i);
      var k = todayKey(d);
      out.push({ key: k, label: k.slice(8), record: (historyMap && historyMap[k]) || null });
    }
    return out;
  }

  function buildEndlessFloor(floorNum, campaignLevels, dailyPool, runSeed, usedKeys) {
    var f = Math.max(1, floorNum | 0);
    var used = usedKeys || {};
    var tier = f <= 3 ? 1 : (f <= 7 ? 2 : 3);

    var candidates = [];
    var all = [];
    var i;
    for (i = 0; i < (campaignLevels || []).length; i++) {
      all.push({ key: "c" + i, lvl: campaignLevels[i] });
    }
    for (i = 0; i < (dailyPool || []).length; i++) {
      all.push({ key: "d" + i, lvl: dailyPool[i] });
    }

    for (i = 0; i < all.length; i++) {
      var item = all[i];
      var dim = levelDims(item.lvl);
      if (tier === 1) {
        // 第 1-3 层：4x4 进阶机关（跳过过于简单的 1 步关）
        if (dim.cols === 4 && item.lvl.par >= 2) candidates.push(item);
      } else if (tier === 2) {
        // 第 4-7 层：扩盘至 5x5 + 阻碍/新目标
        if (dim.cols === 5) candidates.push(item);
      } else if (f === 8) {
        // 第 8 层必出 6x6，兑现进入星渊核心的扩盘惊喜
        if (dim.cols >= 6) candidates.push(item);
      } else {
        // 第 9 层起：6x6、异形挖空盘、环面穿墙全池混搭
        if (dim.cols >= 6 || item.lvl.wrap || (item.lvl.voids && item.lvl.voids.length > 0)) {
          candidates.push(item);
        }
      }
    }
    if (!candidates.length) candidates = all;

    var fresh = [];
    for (i = 0; i < candidates.length; i++) {
      if (!used[candidates[i].key]) fresh.push(candidates[i]);
    }
    if (!fresh.length) fresh = candidates;

    var h = hashString("endless-v4:" + (runSeed || 1) + ":f" + f);
    var pick = fresh[h % fresh.length];
    var sym = (h >>> 4) % 8;
    var lvl = transformLevel(pick.lvl, sym);
    var dims = levelDims(lvl);

    // 高层词缀：第 8 层起隔层触发“高压节油”（步数压至 par+1，过关额外奖 +2 燃料），不破坏题目原有 par 逻辑
    var tightFuel = (f >= 8 && (f % 2 === 0) && lvl.par >= 2);
    lvl.steps = tightFuel ? (lvl.par + 1) : (lvl.par + 2);
    lvl.mode = "endless";
    lvl.endlessFloor = f;
    lvl.endlessTier = tier;
    lvl.baseKey = pick.key;
    lvl.mutator = lvl.wrap ? "环面穿墙"
      : (lvl.shockThreshold === 1 ? "强力冲击"
        : (tightFuel ? "高压节油" : (lvl.voids && lvl.voids.length ? "异形星域" : "")));
    lvl.extraFuelBonus = tightFuel ? 2 : 0;
    lvl.name = "无尽第 " + f + " 层 · " + dims.cols + "×" + dims.rows;
    lvl.badge = lvl.mutator || (tier === 1 ? "近地轨" : (tier === 2 ? "深空带" : "星渊核心"));
    return lvl;
  }

  var api = {
    N: 4,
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
    VOID: VOID,
    PAD_NONE: PAD_NONE,
    PAD_BOOST: PAD_BOOST,
    PAD_DECAY: PAD_DECAY,
    PAD_STICKY: PAD_STICKY,
    isFixedPrism: isFixedPrism,
    isFlipPrism: isFlipPrism,
    isAnyPrism: isAnyPrism,
    isPortal: isPortal,
    isTransit: isTransit,
    reflectDir: reflectDir,
    flipCellVal: flipCellVal,
    levelDims: levelDims,
    gridDims: gridDims,
    emptyGrid: emptyGrid,
    cloneGrid: cloneGrid,
    flipSignature: flipSignature,
    findPortalExit: findPortalExit,
    gridMax: gridMax,
    countCrackRocks: countCrackRocks,
    countPlanetsAtLeast: countPlanetsAtLeast,
    getGoal: getGoal,
    isGoalMet: isGoalMet,
    goalShortLabel: goalShortLabel,
    goalProgress: goalProgress,
    stateKey2D: stateKey2D,
    buildBoardFromLevel: buildBoardFromLevel,
    slideSingleOnGrid: slideSingleOnGrid,
    computeMoveOnGrid: computeMoveOnGrid,
    hasAnyLegalMove: hasAnyLegalMove,
    levelOpts: levelOpts,
    solveState: solveState,
    transformLevel: transformLevel,
    todayKey: todayKey,
    hashString: hashString,
    getDailyLevel: getDailyLevel,
    calcDailyStreak: calcDailyStreak,
    getRecent7Days: getRecent7Days,
    buildEndlessFloor: buildEndlessFloor
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root && root !== (typeof module !== "undefined" ? module.exports : null)) {
    root.PlanetPhysics = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));
