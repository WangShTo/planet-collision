/**
 * v8 冒烟测试：封面 / 提示 / 连击 / 粒子 / 结算
 * 用假 canvas 在 node 里跑真实游戏代码，不依赖浏览器。
 * 运行：node tools/test-v8.js
 */
const fs = require("fs");
const vm = require("vm");

const HTML = "G:/微信小游戏/prototype/index.html";
const html = fs.readFileSync(HTML, "utf8");
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) throw new Error("没有找到 <script>");
const code = scripts.join("\n;\n");

let pass = 0, fail = 0;
const failures = [];

function ok(cond, label, extra) {
  if (cond) { pass++; }
  else { fail++; failures.push(label + (extra ? "  →  " + extra : "")); }
}
function section(t) { console.log("\n" + t); }

/* ---------- 假 canvas ---------- */
const grad = { addColorStop() {} };
function makeCtx() {
  const t = {};
  return new Proxy(t, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === "createLinearGradient" || k === "createRadialGradient") return () => grad;
      if (k === "measureText") return () => ({ width: 10 });
      return () => {};
    },
    set(o, k, v) { o[k] = v; return true; }
  });
}

function boot(w, h) {
  const store = new Map();
  const canvas = {
    width: 0, height: 0, style: {},
    getContext: () => makeCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }),
    addEventListener() {}
  };
  const win = {
    innerWidth: w, innerHeight: h, devicePixelRatio: 2,
    addEventListener() {}, requestAnimationFrame: () => 0, setTimeout: () => 0
  };
  const sandbox = {
    window: win,
    document: { getElementById: () => canvas, addEventListener() {} },
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    console,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: "index.html" });
  return { g: sandbox.__game, V: sandbox.__game.V, store, sandbox };
}

function click(g, x, y) {
  g.onDown({ preventDefault() {}, clientX: x, clientY: y });
}
function clickRect(g, r) { click(g, r.x + r.w / 2, r.y + r.h / 2); }

function maxOf(grid) {
  let m = 0;
  for (const row of grid) for (const v of row) if (v > m) m = v;
  return m;
}

/** 用游戏自身的 computeMove 做 BFS，返回最少步数解法 */
function solve(g, L) {
  const st = g.getState();
  const start = st.grid.map(r => r.slice());
  const keyOf = gr => gr.map(r => r.join(",")).join("|");
  const seen = new Set([keyOf(start)]);
  let frontier = [{ grid: start, path: [] }];
  const dirs = ["up", "down", "left", "right"];

  for (let depth = 0; depth <= L.steps; depth++) {
    const next = [];
    for (const node of frontier) {
      if (maxOf(node.grid) >= L.target) { st.grid = start; return node.path; }
      if (node.path.length >= L.steps) continue;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          if (node.grid[y][x] < 2) continue;
          for (const dir of dirs) {
            st.grid = node.grid.map(r => r.slice());
            const p = g.computeMove(x, y, dir);
            if (!p) continue;
            const child = node.grid.map(r => r.slice());
            child[p.from.y][p.from.x] = 0;
            for (const m of p.merges) child[m.y][m.x] = 0;
            child[p.landing.y][p.landing.x] = p.value;
            const k = keyOf(child);
            if (seen.has(k)) continue;
            seen.add(k);
            next.push({ grid: child, path: node.path.concat([{ x, y, dir }]) });
          }
        }
      }
    }
    frontier = next;
    if (!frontier.length) break;
  }
  st.grid = start;
  return null;
}

function replay(g, path) {
  for (const mv of path) {
    if (!g.move(mv.x, mv.y, mv.dir)) return false;
  }
  return true;
}

/* ========== 1. 三种屏幕尺寸下的封面 ========== */
section("1. 封面场景（多尺寸）");
for (const [w, h] of [[390, 780], [320, 568], [430, 932]]) {
  const { g, V } = boot(w, h);
  const tag = w + "×" + h;

  ok(g.getScene() === "title", tag + " 冷启动落在封面");

  let err = null;
  try { g.draw(); } catch (e) { err = e; }
  ok(!err, tag + " 封面绘制不报错", err && err.message);

  ok(V.startBtn.y + V.startBtn.h < V.selectBtn.y, tag + " 开始按钮在选关按钮上方");
  ok(V.selectBtn.y + V.selectBtn.h <= V.h, tag + " 选关按钮不超出屏幕");
  ok(V.startBtn.y > V.board.y * 0 + 200, tag + " 开始按钮不压住标题区（y=" + V.startBtn.y + "）");
  ok(V.startBtn.x >= 0 && V.startBtn.x + V.startBtn.w <= V.w, tag + " 开始按钮横向在屏内");

  // 封面点击
  clickRect(g, V.startBtn);
  ok(g.getScene() === "game", tag + " 点开始进入游戏");
  ok(g.getState().levelIndex === 0, tag + " 新存档从第 1 关开始");

  g.gotoTitle();
  clickRect(g, V.selectBtn);
  ok(g.getScene() === "menu", tag + " 点选关进入关卡列表");
}

/* ========== 2. 关卡列表返回按钮 ========== */
section("2. 关卡列表");
{
  const { g, V } = boot(390, 780);
  g.startLevel(0);
  g.gotoMenu();
  clickRect(g, V.menuBack);
  ok(g.getScene() === "title", "关卡列表可返回封面");
}

/* ========== 3. 提示 ========== */
section("3. 提示");
{
  const { g } = boot(390, 780);
  g.startLevel(0);
  const st = g.getState();

  ok(!st.hintUsed, "开局未用提示");
  const got = g.requestHint();
  ok(got === true, "requestHint 返回 true");
  ok(st.hintUsed === true, "用完提示 hintUsed = true");
  ok(!!st.hint && !!st.hint.from && !!st.hint.to, "hint 带 from / to");
  ok(st.hint.t > 0, "hint 有倒计时");

  let err = null;
  try { g.draw(); } catch (e) { err = e; }
  ok(!err, "提示箭头绘制不报错", err && err.message);

  // 倒计时结束自动清除
  g.tick(4);
  ok(st.hint === null, "提示 3.2 秒后自动消失");

  // 用掉提示后通关 → 最高二星
  const L = g.LEVELS[0];
  const path = solve(g, L);
  ok(!!path, "第 1 关有解");
  g.loadLevel(0);
  g.requestHint();
  replay(g, path);
  ok(st.status === "win", "用提示也能通关");
  ok(st.stars === 2, "用提示后最多二星（实际 " + st.stars + "）");
  ok(st._comboNow === 0, "用提示通关不记连击");
}

/* ========== 4. 三星 + 连击 + 新纪录 ========== */
section("4. 连击与新纪录");
{
  const { g } = boot(390, 780);
  const st = g.getState();

  g.startLevel(0);
  const p0 = solve(g, g.LEVELS[0]);
  replay(g, p0);
  ok(st.status === "win", "第 1 关通关");
  ok(st.stars === 3, "最优通关三星（实际 " + st.stars + "）");
  ok(st._newRecord === true, "首次通关标记新纪录");
  ok(st._comboNow === 1, "连击 1（实际 " + st._comboNow + "）");
  ok(g.getProgress().combo.best === 1, "最佳连击记录 1");
  ok(st._unlockedNew === true, "解锁下一关");

  g.startLevel(1);
  const p1 = solve(g, g.LEVELS[1]);
  replay(g, p1);
  ok(st.stars === 3, "第 2 关三星");
  ok(st._comboNow === 2, "连击累加到 2（实际 " + st._comboNow + "）");
  ok(g.getProgress().combo.best === 2, "最佳连击升到 2");

  // 原路再打一次同一个关卡 → 不该再报新纪录
  g.startLevel(0);
  replay(g, p0);
  ok(st.stars === 3, "第 1 关重打三星");
  ok(st._newRecord === false, "同样的步数不重复报新纪录");
  ok(st._comboNow === 3, "连续三次三星 → 连击 3（实际 " + st._comboNow + "）");

  // 二星会断连击
  g.startLevel(0);
  const p2 = solve(g, g.LEVELS[0]);
  g.loadLevel(0);
  g.requestHint();
  replay(g, p2);
  ok(st.stars === 2, "第二次用提示为二星");
  ok(g.getProgress().combo.cur === 0, "二星清空当前连击");
  ok(g.getProgress().combo.best === 3, "最佳连击保留历史最高 3（实际 " +
     g.getProgress().combo.best + "）");
}

/* ========== 5. 粒子 ========== */
section("5. 粒子");
{
  const { g } = boot(390, 780);
  g.startLevel(0);
  const st = g.getState();

  // 找一步带合并的走法
  let merged = false;
  outer:
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      if (st.grid[y][x] < 2) continue;
      for (const d of ["up", "down", "left", "right"]) {
        const p = g.computeMove(x, y, d);
        if (p && p.merges.length && g.move(x, y, d)) { merged = true; break outer; }
      }
    }
  }
  ok(merged, "找到一次合并");
  ok(g.getParts().length > 0, "合并产生粒子（" + g.getParts().length + " 颗）");

  const before = g.getParts().length;
  g.tick(1.2);
  ok(g.getParts().length < before || g.getParts().length === 0, "粒子会衰减消失");
}

/* ========== 6. 失败页 ========== */
section("6. 失败");
{
  const { g } = boot(390, 780);
  g.setProgress(Object.assign(g.getProgress(), { unlocked: 29, combo: { cur: 3, best: 3 } }));
  g.startLevel(20);
  const st = g.getState();
  const L = g.LEVELS[20];

  st.moves = L.steps - 1;

  let walked = false;
  outer2:
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      if (st.grid[y][x] < 2) continue;
      for (const d of ["up", "down", "left", "right"]) {
        if (g.move(x, y, d)) { walked = true; break outer2; }
      }
    }
  }
  ok(walked, "第 21 关能走一步");
  ok(st.status === "fail", "步数耗尽进入失败（实际 " + st.status + "）");
  ok(g.getProgress().combo.cur === 0, "失败清空连击");

  let err = null;
  try { g.draw(); } catch (e) { err = e; }
  ok(!err, "失败页绘制不报错", err && err.message);
}

/* ========== 7. 游戏页布局 ========== */
section("7. 游戏页布局");
for (const [w, h] of [[390, 780], [320, 568], [430, 932]]) {
  const { g, V } = boot(w, h);
  g.startLevel(0);
  const tag = w + "×" + h;

  ok(V.undoBtn.x + V.undoBtn.w < V.resetBtn.x, tag + " 撤销/重开不重叠");
  ok(V.resetBtn.x + V.resetBtn.w < V.hintBtn.x, tag + " 重开/提示不重叠");
  ok(V.hintBtn.x + V.hintBtn.w < V.soundBtn.x, tag + " 提示/声音不重叠");
  ok(V.soundBtn.x + V.soundBtn.w <= V.w, tag + " 第四个按钮不超出屏幕（right=" +
     (V.soundBtn.x + V.soundBtn.w) + "）");
  ok(V.board.y + V.board.size <= V.undoBtn.y, tag + " 棋盘不压住底部按钮");

  let err = null;
  try { g.draw(); } catch (e) { err = e; }
  ok(!err, tag + " 游戏页绘制不报错", err && err.message);
}

/* ========== 8. 开场卡 ========== */
section("8. 开场卡");
{
  const { g } = boot(390, 780);
  g.startLevel(0);
  const st = g.getState();
  ok(st.introT > 0, "进关有开场卡计时");
  g.tick(1.0);
  ok(st.introT === 0, "1 秒后开场卡结束");
}

/* ---------- 汇总 ---------- */
console.log("\n" + "-".repeat(52));
if (fail) {
  console.log("失败 " + fail + " 项：");
  failures.forEach(f => console.log("  ✗ " + f));
} else {
  console.log("全部通过：" + pass + " 项");
}
process.exit(fail ? 1 : 0);
