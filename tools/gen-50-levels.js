// 5 章 × 10 关 = 50 关全机制批量筛选与生成脚本
// 用法：node tools/gen-50-levels.js  （生成 prototype/levels.js）
'use strict';

const fs = require('fs');
const path = require('path');
const v3 = require('./v3-gen');

let seed = 20261224;
function rnd() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

const usedSigs = new Set();

function boardSig(L) {
  const b = v3.buildBoard(L);
  return b.g.join(',') + '|' + b.p.join('');
}

function registerHandcrafted(L) {
  const b = v3.buildBoard(L);
  const r = v3.solve(b.g, b.p, L.target, 7, 250000);
  if (r.par <= 0) throw new Error(`手工关无解: ${L.name}`);
  L.par = r.par;
  L.steps = r.par + 2;
  usedSigs.add(boardSig(L));
  return { L, r };
}

function searchSlot(spec) {
  const {
    chapter, name, hint, badge, target, wantPar, minPar, maxPar,
    tileVals, rockCount = 0, crackCount = 0, prismKinds = [], flipKinds = [],
    portalPairs = [], padCount = 0,
    minMerges = 2, minBounces = 0, minFlips = 0, minPortals = 0, minBoosts = 0,
    minShock = 0, minShatter = 0, minSecondary = 0,
    requireRockNec = false, requirePrismNec = false, requireFlipNec = false,
    requirePortalNec = false, requirePadNec = false, requireDecoyNec = false,
    maxOpt = 8, tries = 2800, cap = 1400, earlyStop = 2
  } = spec;

  const loPar = wantPar || minPar || 2;
  const hiPar = wantPar || maxPar || loPar;

  let best = null, bestScore = -1, hits = 0;

  for (let t = 0; t < tries; t++) {
    const cells = shuffle([...Array(16).keys()]);
    let p = 0;
    const tiles = tileVals.map(v => { const c = cells[p++]; return [c % 4, Math.floor(c / 4), v]; });
    const rocks = [];
    for (let i = 0; i < rockCount; i++) { const c = cells[p++]; rocks.push([c % 4, Math.floor(c / 4)]); }
    const cracks = [];
    for (let i = 0; i < crackCount; i++) { const c = cells[p++]; cracks.push([c % 4, Math.floor(c / 4)]); }
    const prisms = prismKinds.map(k => { const c = cells[p++]; return [c % 4, Math.floor(c / 4), k]; });
    const flips = flipKinds.map(k => { const c = cells[p++]; return [c % 4, Math.floor(c / 4), k]; });
    const portals = [];
    for (const id of portalPairs) {
      const c1 = cells[p++], c2 = cells[p++];
      portals.push([c1 % 4, Math.floor(c1 / 4), id], [c2 % 4, Math.floor(c2 / 4), id]);
    }
    const pads = [];
    for (let i = 0; i < padCount; i++) { const c = cells[p++]; pads.push([c % 4, Math.floor(c / 4)]); }

    const L = { chapter, name, hint, target, tiles };
    if (badge) L.badge = badge;
    if (rocks.length) L.rocks = rocks;
    if (cracks.length) L.cracks = cracks;
    if (prisms.length) L.prisms = prisms;
    if (flips.length) L.flips = flips;
    if (portals.length) L.portals = portals;
    if (pads.length) L.pads = pads;

    const sig = boardSig(L);
    if (usedSigs.has(sig)) continue;

    const b = v3.buildBoard(L);
    const r = v3.solve(b.g, b.p, target, hiPar, cap);
    if (r.par < loPar || r.par > hiPar) continue;
    if (r.optCount > maxOpt) continue;
    if ((r.maxMerges || 0) < minMerges) continue;
    if ((r.bounces || 0) < minBounces) continue;
    if ((r.flips || 0) < minFlips) continue;
    if ((r.portals || 0) < minPortals) continue;
    if ((r.boosts || 0) < minBoosts) continue;
    if ((r.shockwaves || 0) < minShock) continue;
    if ((r.shatters || 0) < minShatter) continue;
    if ((r.secondary || 0) < minSecondary) continue;

    // 必要性校验（用更紧的 cap 快速剪枝）
    const necCap = Math.max(cap, 2200);
    let ok = true;
    if (requireRockNec && rocks.length) {
      for (const rk of rocks) {
        const g2 = b.g.slice(); g2[v3.idx(rk[0], rk[1])] = 0;
        const r2 = v3.solve(g2, b.p, target, r.par, necCap);
        if (r2.par !== -1 && r2.par <= r.par) { ok = false; break; }
      }
    }
    if (!ok) continue;

    if (requirePrismNec && prisms.length) {
      for (const pr of prisms) {
        const g2 = b.g.slice(); g2[v3.idx(pr[0], pr[1])] = v3.ROCK;
        const r2 = v3.solve(g2, b.p, target, r.par, necCap);
        if (r2.par !== -1 && r2.par <= r.par) { ok = false; break; }
      }
    }
    if (!ok) continue;

    if (requireFlipNec && flips.length) {
      for (const fl of flips) {
        const gA = b.g.slice(); gA[v3.idx(fl[0], fl[1])] = v3.PRISM_SLASH;
        const rA = v3.solve(gA, b.p, target, r.par, necCap);
        const gB = b.g.slice(); gB[v3.idx(fl[0], fl[1])] = v3.PRISM_BACK;
        const rB = v3.solve(gB, b.p, target, r.par, necCap);
        if ((rA.par !== -1 && rA.par <= r.par) || (rB.par !== -1 && rB.par <= r.par)) { ok = false; break; }
      }
    }
    if (!ok) continue;

    if (requirePortalNec && portalPairs.length) {
      for (const id of portalPairs) {
        const code = id === 'B' ? v3.PORTAL_B : v3.PORTAL_A;
        const g2 = b.g.map(v => v === code ? v3.ROCK : v);
        const r2 = v3.solve(g2, b.p, target, r.par, necCap);
        if (r2.par !== -1 && r2.par <= r.par) { ok = false; break; }
      }
    }
    if (!ok) continue;

    if (requirePadNec && pads.length) {
      for (const pd of pads) {
        const p2 = b.p.slice(); p2[v3.idx(pd[0], pd[1])] = 0;
        const r2 = v3.solve(b.g, p2, target, r.par, necCap);
        if (r2.par !== -1 && r2.par <= r.par) { ok = false; break; }
      }
    }
    if (!ok) continue;

    if (requireDecoyNec) {
      const dt = tiles[tiles.length - 1];
      const g2 = b.g.slice(); g2[v3.idx(dt[0], dt[1])] = 0;
      const r2 = v3.solve(g2, b.p, target, r.par, necCap);
      if (r2.par !== -1 && r2.par <= r.par) continue;
    }

    // 对最终候选做全量无上限复核，确保真实最短 par 完全吻合
    const rFull = v3.solve(b.g, b.p, target, r.par, 100000);
    if (rFull.par !== r.par) continue;

    const score = (r.maxMerges || 0) * 120 + (r.secondary || 0) * 100 + (r.shatters || 0) * 90 +
                  (r.flips || 0) * 70 + (r.portals || 0) * 60 + (r.boosts || 0) * 50 +
                  (r.bounces || 0) * 35 - r.optCount * 8;
    hits++;
    if (score > bestScore) {
      bestScore = score;
      L.par = r.par;
      L.steps = r.par + 2;
      best = { L, r };
    }
    if (hits >= earlyStop) break;
  }

  if (!best) {
    throw new Error(`未能生成关卡: ${name} (wantPar=${loPar}..${hiPar})`);
  }
  usedSigs.add(boardSig(best.L));
  return best;
}

const CHAPTERS = [
  { title:"第 1 章 · 惯性法则",   sub:"惯性连合 · 陨石刹车 · 垫脚石",   color:"#5EF2FF", start:0,  count:10 },
  { title:"第 2 章 · 折光棱镜",   sub:"90° 转向棱镜 · 绕场一杆清台",   color:"#7DD3FC", start:10, count:10 },
  { title:"第 3 章 · 跃迁与翻转", sub:"×2 跃迁格 · 撞完自转翻转棱镜",  color:"#FDE047", start:20, count:10 },
  { title:"第 4 章 · 量子虫洞",   sub:"成对虫洞穿梭 · 跨区折光",       color:"#E879F9", start:30, count:10 },
  { title:"第 5 章 · 冲击波爆破", sub:"二连合冲击波 · 碎石 · 震飞多米诺", color:"#FB923C", start:40, count:10 }
];

const levels = [];
function add(res) {
  const { L, r } = res;
  const num = levels.length + 1;
  L.name = `第 ${num} 关 · ${L.name}`;
  levels.push(L);
  console.log(
    `${String(num).padStart(2)} C${L.chapter + 1} ${L.name.padEnd(16)} ` +
    `T=${String(L.target).padStart(3)} par=${L.par} opt=${r.optCount} ` +
    `M=${r.maxMerges || 0} b=${r.bounces || 0} f=${r.flips || 0} p=${r.portals || 0} ` +
    `x2=${r.boosts || 0} sw=${r.shockwaves || 0} sh=${r.shatters || 0} sec=${r.secondary || 0}`
  );
}

/* ================= 第 1 章 · 惯性法则 (1–10) ================= */
add(registerHandcrafted({
  chapter:0, name:"初遇惯性", hint:"先对齐底行，再一推连吃两颗",
  target:8, tiles:[[0,3,2],[2,0,2],[3,3,4]]
}));
add(registerHandcrafted({
  chapter:0, name:"借位成列", hint:"两步排好纵列，一推三连贯通",
  target:16, tiles:[[0,1,2],[2,0,2],[3,2,4],[0,3,8]]
}));
add(registerHandcrafted({
  chapter:0, name:"陨石刹车", hint:"借陨石精准停在行中，横扫三连合",
  target:16, rocks:[[0,3]], tiles:[[1,2,2],[2,0,2],[2,2,4],[3,2,8]]
}));
add(searchSlot({
  chapter:0, name:"星轨折冲", hint:"借两颗陨石卡出精准停位",
  target:32, wantPar:3, tileVals:[4,4,8,16], rockCount:2, minMerges:3, requireRockNec:true, maxOpt:4, tries:6000
}));
add(registerHandcrafted({
  chapter:0, name:"星河贯通", badge:"爽关", hint:"借陨石落位，直线三连满贯 32",
  target:32, rocks:[[1,0]], tiles:[[2,1,4],[3,0,4],[2,2,8],[2,3,16]]
}));
add(registerHandcrafted({
  chapter:0, name:"垫脚石", hint:"落单的 2 没法合并，把它推成挡板",
  target:16, tiles:[[1,1,4],[2,2,4],[1,2,8],[2,3,2]]
}));
add(searchSlot({
  chapter:0, name:"双礁合流", hint:"用两块陨石搭桥，攒出三连合",
  target:32, wantPar:4, tileVals:[4,4,8,16], rockCount:2, minMerges:2, requireRockNec:true, maxOpt:6, tries:2200, cap:1800, earlyStop:2
}));
add(searchSlot({
  chapter:0, name:"借子停靠", hint:"场上落单的 2 是你最灵巧的刹车",
  target:32, wantPar:4, tileVals:[4,4,8,16,2], rockCount:0, minMerges:2, requireDecoyNec:true, maxOpt:6, tries:2200, cap:2200, earlyStop:2
}));
add(searchSlot({
  chapter:0, name:"深空回廊", hint:"步步为营，规划好最后一条通道",
  target:64, minPar:4, maxPar:5, tileVals:[8,8,16,32], rockCount:2, minMerges:2, requireRockNec:true, maxOpt:6, tries:2200, cap:2600, earlyStop:2
}));
add(registerHandcrafted({
  chapter:0, name:"银心冲刺", badge:"爽关", hint:"先靠陨石把 8 落进中行，再一杆三连直冲 64！",
  // 行2: (0,2)=8, (2,2)=16, (3,2)=32；列1: (1,0)=8, #(1,3) -> 第1步 (1,0)=8 下被#(1,3)挡在(1,2)，第2步 (0,2)=8 右连吃 8->16->32->64!
  target:64, rocks:[[1,3]], tiles:[[0,2,8],[1,0,8],[2,2,16],[3,2,32]]
}));

/* ================= 第 2 章 · 折光棱镜 (11–20) ================= */
add(registerHandcrafted({
  chapter:1, name:"首次折射", hint:"撞上棱镜 90° 拐弯并继续连合",
  target:16, prisms:[[3,3,"/"]], tiles:[[0,3,2],[1,3,2],[3,1,4],[3,0,8]]
}));
add(registerHandcrafted({
  chapter:1, name:"双镜回廊", hint:"送一颗 2 入轨，双折光四连合",
  target:32, prisms:[[3,3,"/"],[0,3,"\\"]], tiles:[[3,2,2],[2,0,2],[1,3,4],[0,2,8],[0,0,16]]
}));
add(searchSlot({
  chapter:1, name:"折角连星", hint:"找准单镜入射方向，弯道三连合",
  target:32, minPar:2, maxPar:3, tileVals:[2,2,4,8,16], prismKinds:['/'], minMerges:3, minBounces:1, requirePrismNec:true, maxOpt:6, tries:6000, cap:1200, earlyStop:1
}));
add(registerHandcrafted({
  chapter:1, name:"暗礁折光", hint:"陨石对准入口，双镜串起三连合",
  target:32, rocks:[[2,0]], prisms:[[3,3,"/"],[1,3,"\\"]], tiles:[[2,1,2],[2,2,2],[0,0,4],[3,2,8],[3,1,16]]
}));
add(searchSlot({
  chapter:1, name:"双镜快闪", badge:"爽关", hint:"两步铺好折光道，一杆四连合！",
  target:32, wantPar:2, tileVals:[2,2,4,8,16], prismKinds:['/','\\'], minMerges:3, minBounces:2, requirePrismNec:true, maxOpt:6, tries:8000, cap:1200, earlyStop:1
}));
add(searchSlot({
  chapter:1, name:"三镜迷阵", hint:"三面棱镜织出光路，一步都不能歪",
  target:64, minPar:2, maxPar:3, tileVals:[4,4,8,16,32], prismKinds:['/','\\','/'], minMerges:3, minBounces:2, requirePrismNec:true, maxOpt:6, tries:8000, cap:1400, earlyStop:1
}));
add(registerHandcrafted({
  chapter:1, name:"镜中借位", hint:"落单的 2 刹车，16 兼当顶板与终点",
  target:32, prisms:[[3,1,"/"],[3,0,"\\"]], tiles:[[1,3,4],[2,1,4],[2,0,8],[3,2,16],[0,2,2]]
}));
add(searchSlot({
  chapter:1, name:"礁镜交错", hint:"陨石与双镜联动，先卡位再绕场",
  target:64, minPar:3, maxPar:4, tileVals:[8,8,16,32], rockCount:1, prismKinds:['/','\\'], minMerges:2, minBounces:2, requirePrismNec:true, requireRockNec:true, maxOpt:8, tries:4500, cap:1600, earlyStop:1
}));
add(searchSlot({
  chapter:1, name:"孤子折影", hint:"用落单的 2 停在镜前对准入射口",
  target:64, minPar:3, maxPar:4, tileVals:[8,8,16,32,2], prismKinds:['/','\\'], minMerges:2, minBounces:1, requirePrismNec:true, requireDecoyNec:true, maxOpt:8, tries:4500, cap:1800, earlyStop:1
}));
add(registerHandcrafted({
  chapter:1, name:"量子弹球", badge:"爽关", hint:"推 8 入轨，三镜五连合绕场清台！",
  target:64, prisms:[[3,0,"\\"],[3,3,"/"],[0,3,"\\"]], tiles:[[0,0,2],[1,0,2],[3,1,4],[2,1,8],[0,2,16],[0,1,32]]
}));

/* ================= 第 3 章 · 跃迁与翻转 (21–30) ================= */
add(registerHandcrafted({
  chapter:2, name:"跃迁初遇", hint:"滑过 ×2 格瞬间翻倍，趁势连吃！",
  target:16, pads:[[1,3]], tiles:[[0,3,2],[2,3,4],[3,3,8]]
}));
add(searchSlot({
  chapter:2, name:"双倍跳板", hint:"让小星球踩 ×2 变身后再去吃大星",
  target:32, wantPar:2, tileVals:[2,4,8,16], padCount:1, prismKinds:['/'], minMerges:2, minBoosts:1, minBounces:1, requirePadNec:true, requirePrismNec:true, maxOpt:6, tries:8000, cap:1200, earlyStop:1
}));
add(registerHandcrafted({
  chapter:2, name:"倍率抉择", hint:"×2 只能踩一次，必须留给 16 翻 32",
  target:32, pads:[[0,3]], tiles:[[0,0,2],[1,0,2],[2,1,4],[3,0,8]]
}));
add(registerHandcrafted({
  chapter:2, name:"咔哒翻转", hint:"紫金棱镜穿过会自转 90°，两步走两路",
  target:32, flips:[[1,2,"/"]], tiles:[[0,2,4],[1,0,4],[2,2,8],[3,2,16]]
}));
add(registerHandcrafted({
  chapter:2, name:"折光跃迁", badge:"爽关", hint:"先踩 ×2 撞翻紫金镜，再绕三镜直冲 64",
  target:64, flips:[[2,1,"/"]], prisms:[[3,1,"\\"],[3,3,"/"]], pads:[[1,1],[2,3]], tiles:[[0,1,2],[2,0,4],[1,3,16],[0,3,32]]
}));
add(searchSlot({
  chapter:2, name:"双次拨动", hint:"同一颗翻转镜，先拨开角度再穿行",
  target:32, minPar:2, maxPar:3, tileVals:[4,4,8,16], flipKinds:['/'], minMerges:2, minFlips:2, requireFlipNec:true, maxOpt:8, tries:8000, cap:1400, earlyStop:1
}));
add(searchSlot({
  chapter:2, name:"连环跃升", hint:"两枚 ×2 跃迁格接力，让小星一口气起飞",
  target:64, minPar:2, maxPar:3, tileVals:[2,4,8,16], padCount:2, prismKinds:['\\'], minMerges:2, minBoosts:2, requirePadNec:true, maxOpt:8, tries:6000, cap:1400, earlyStop:1
}));
add(searchSlot({
  chapter:2, name:"紫金交响", hint:"翻转棱镜配固定镜，两次穿镜走出两条轨",
  target:64, minPar:2, maxPar:3, tileVals:[4,4,8,16,32], flipKinds:['/'], prismKinds:['\\'], minMerges:2, minFlips:2, requireFlipNec:true, maxOpt:8, tries:6000, cap:1400, earlyStop:1
}));
add(searchSlot({
  chapter:2, name:"临界翻倍", hint:"陨石挡道，用翻转镜接住翻倍后的巨星",
  target:64, minPar:3, maxPar:4, tileVals:[4,4,8,16], rockCount:1, flipKinds:['/'], padCount:1, minMerges:2, minFlips:1, minBoosts:1, requirePadNec:true, maxOpt:8, tries:5000, cap:1800, earlyStop:1
}));
add(registerHandcrafted({
  chapter:2, name:"超频弹射", badge:"爽关", hint:"一步蓄势翻转，一步连踩双 ×2 直破 128！",
  // 手工压轴：第1步 (0,1)=4 右踩 ×2(1,1)=8 -> 撞 F/(2,1) 上吃 (2,0)=8(=16) 并翻 F\
  // 第2步 (2,0)=16 下撞 F\(2,1) 右 -> 撞 \(3,1) 下 -> 撞 /(3,3) 左 -> 踩 ×2(2,3)=32 -> 吃 (1,3)=32(=64) -> 吃 (0,3)=64(=128)!!
  target:128, flips:[[2,1,"/"]], prisms:[[3,1,"\\"],[3,3,"/"]], pads:[[1,1],[2,3]],
  tiles:[[0,1,4],[2,0,8],[1,3,32],[0,3,64]]
}));

/* ================= 第 4 章 · 量子虫洞 (31–40) ================= */
add(registerHandcrafted({
  chapter:3, name:"虫洞初遇", hint:"冲进虫洞保方向从另一端喷出，一杆连吃",
  target:16, portals:[[3,0,"A"],[0,3,"A"]], tiles:[[0,0,2],[1,0,2],[1,3,4],[3,3,8]]
}));
add(registerHandcrafted({
  chapter:3, name:"虫洞折光", hint:"推 4 入顶行，穿虫洞接棱镜四连合",
  target:32, portals:[[3,3,"A"],[0,0,"A"]], prisms:[[3,0,"\\"]], tiles:[[0,3,2],[1,3,2],[2,1,4],[3,1,8],[3,2,16]]
}));
add(searchSlot({
  chapter:3, name:"跨区跃迁", hint:"先合出大星再穿虫洞踩 ×2，一口气翻倍通关",
  target:32, minPar:2, maxPar:3, tileVals:[2,2,4,8], portalPairs:['A'], padCount:1, minMerges:2, minPortals:1, minBoosts:1, requirePortalNec:true, requirePadNec:true, maxOpt:6, tries:6000, cap:1400, earlyStop:1
}));
add(searchSlot({
  chapter:3, name:"双镜虫道", hint:"先穿过虫洞，再借双棱镜回旋清场",
  target:64, minPar:2, maxPar:3, tileVals:[4,4,8,16,32], portalPairs:['A'], prismKinds:['/','\\'], minMerges:3, minPortals:1, minBounces:1, requirePortalNec:true, requirePrismNec:true, maxOpt:8, tries:8000, cap:1400, earlyStop:1
}));
add(registerHandcrafted({
  chapter:3, name:"维度清台", badge:"爽关", hint:"推 8 落位，双虫洞 + ×2 四连合横穿三行！",
  target:64, pads:[[1,0]], portals:[[3,0,"A"],[0,2,"A"],[3,2,"B"],[0,3,"B"]], tiles:[[0,0,2],[2,0,4],[1,1,8],[1,3,16],[2,3,32]]
}));
add(registerHandcrafted({
  chapter:3, name:"时空折跃", hint:"翻转棱镜送进虫洞，再用 ×2 收尾 64",
  target:64, rocks:[[0,0]], flips:[[1,2,"/"]], portals:[[1,0,"A"],[3,3,"A"]], pads:[[2,3]], tiles:[[0,2,4],[3,2,4],[3,1,8],[0,3,16],[2,0,16]]
}));
add(searchSlot({
  chapter:3, name:"双洞接力", hint:"紫洞进绿洞出，算好两对虫洞的衔接",
  target:64, minPar:2, maxPar:3, tileVals:[4,4,8,16,32], portalPairs:['A','B'], minMerges:3, minPortals:2, requirePortalNec:true, maxOpt:8, tries:8000, cap:1400, earlyStop:1
}));
add(searchSlot({
  chapter:3, name:"旋镜穿界", hint:"翻转镜改道后直接扎进虫洞",
  target:64, minPar:2, maxPar:3, tileVals:[8,8,16,32], portalPairs:['A'], flipKinds:['/'], minMerges:2, minPortals:1, minFlips:1, requirePortalNec:true, maxOpt:8, tries:8000, cap:1400, earlyStop:1
}));
add(searchSlot({
  chapter:3, name:"孤子跃洞", hint:"陨石与虫洞封锁棋盘，借跃迁破局",
  target:64, minPar:3, maxPar:4, tileVals:[4,4,8,16], rockCount:1, portalPairs:['A'], prismKinds:['/'], padCount:1, minMerges:2, minPortals:1, minBoosts:1, requirePortalNec:true, requirePadNec:true, maxOpt:8, tries:5000, cap:1800, earlyStop:1
}));
add(registerHandcrafted({
  chapter:3, name:"虫洞超新星", badge:"爽关", hint:"双虫洞接三镜折光，一杆 5 连直冲 128！",
  // 行0: (0,0)=2, (1,0)=×2(=4), (2,0)=4(=8), (3,0)=@A
  // 传 @A(0,1) 右 -> 吃 (1,1)=8(=16) -> 撞 (3,1)=\ 下 -> 吃 (3,2)=16(=32) -> 进 @B(3,3) 下? (3,3) 向下出界，改为撞 (3,3)=/ 向左进 @B(2,3) -> 传 @B(3,2)?
  // 简洁版：
  // 行0: (0,0)=4, (1,0)=×2(=8), (2,0)=8(=16), (3,0)=@A
  // 行2: (0,2)=@A, (1,2)=16(=32), (3,2)=@B  (把 (1,2)=16 先放 (1,1)=16 第1步下推被 (1,3)=32 停在 (1,2)!)
  // 行3: (0,3)=@B, (1,3)=32(=64), (2,3)=64(=128)!!
  target:128, pads:[[1,0]], portals:[[3,0,"A"],[0,2,"A"],[3,2,"B"],[0,3,"B"]],
  tiles:[[0,0,4],[2,0,8],[1,1,16],[1,3,32],[2,3,64]]
}));

/* ================= 第 5 章 · 冲击波爆破 (41–50) ================= */
add(registerHandcrafted({
  chapter:4, name:"震碎晶石", hint:"单步 ≥2 连合发冲击波，炸碎相邻脆石！",
  target:16, rocks:[[3,1],[1,3],[3,3]], cracks:[[2,2]], tiles:[[0,1,2],[1,1,2],[2,1,4],[2,3,8]]
}));
add(registerHandcrafted({
  chapter:4, name:"多米诺震飞", hint:"一推触发冲击波，把下方 8 震飞二次连合 32！",
  target:32, rocks:[[3,0]], tiles:[[0,0,2],[1,0,2],[2,0,4],[2,1,8],[2,2,8],[2,3,16]]
}));
add(registerHandcrafted({
  chapter:4, name:"双石齐碎", hint:"一次冲击波同时炸穿两块脆石，打开直通走廊",
  // 行1: (0,1)=2, (1,1)=2, (2,1)=4, (3,1)=*(脆石1) -> 停(2,1)=8 冲击波同时炸碎 *(3,1) 和 *(2,2)！
  // (2,3)=8 被 #(1,3) #(3,3) 夹着，*(2,2) 碎了；(3,0)=16 被 #(2,0) 夹着，*(3,1) 碎了！
  // 第2步: (2,1)=8 下吃 (2,3)=8(=16) -> 撞 /(2,3)? 放 (3,2)=16 吧！
  // 更干脆：第1步停 (2,1)=8 炸碎 *(3,1) 和 *(2,2)；同时把上方 (2,0)=8 向上推不动，第2步 (2,1)=8 下吃 (2,3)=8(=16)，第3步 (2,3)=16... 试试：
  // 行0: (3,0)=16；行1: (0,1)=2,(1,1)=2,(2,1)=4,*(3,1)；行2: *(2,2), \(3,2)；行3: (2,3)=8, /(3,3)
  // 第1步 (0,1) 右 -> 停(2,1)=8 炸碎 *(3,1) 和 *(2,2)！
  // 第2步 (2,1)=8 下 -> 吃 (2,3)=8(=16) -> 等等停在(2,3)；如果 (2,3)=8 下面放 / 不行，把 (2,2) 下面 (2,3)=8，右侧 (3,3)=/ -> (2,1)=8 下吃 (2,3)=8(=16)，第3步 (2,3)=16 右撞 /(3,3) 向上穿过已碎 *(3,1) 吃 (3,0)=16(=32)!!
  target:32, rocks:[[1,3]], cracks:[[3,1],[2,2]], prisms:[[3,3,"/"]],
  tiles:[[0,1,2],[1,1,2],[2,1,4],[2,3,8],[3,0,16]]
}));
add(registerHandcrafted({
  chapter:4, name:"碎石跃迁", hint:"双波冲击波先震飞再碎石，开门踩 ×2 变 64",
  target:64, rocks:[[3,0]], cracks:[[3,2]], prisms:[[2,3,"\\"]], pads:[[3,1]],
  tiles:[[0,0,2],[1,0,2],[2,0,4],[2,1,8],[2,2,8],[3,3,16]]
}));
add(registerHandcrafted({
  chapter:4, name:"震飞折光", badge:"爽关", hint:"一杆震飞 8 撞进双棱镜，全盘自动连爆 64！",
  // 1步超级多米诺！
  // 行0: (0,0)=2,(1,0)=2,(2,0)=4,#(3,0) -> (0,0) 右停(2,0)=8 触发冲击波！
  // 震飞 (2,1)=8 向下 -> 撞 (2,3)=/ 向左 -> 吃 (1,3)=8(=16) -> 撞 (0,3)=\ 向上 -> 吃 (0,2)=16(=32) -> 吃 (0,1)=32(=64)!!
  target:64, rocks:[[3,0]], prisms:[[2,3,"/"],[0,3,"\\"]],
  tiles:[[0,0,2],[1,0,2],[2,0,4],[2,1,8],[1,3,8],[0,2,16],[0,1,32]]
}));
add(searchSlot({
  chapter:4, name:"爆破余震", hint:"挑好落点发冲击波，把旁边星球震进连合线",
  target:32, wantPar:2, tileVals:[2,2,4,8,8,16], rockCount:1, crackCount:1, minMerges:3, minShock:1, minSecondary:1, maxOpt:8, tries:6000, cap:1400, earlyStop:1
}));
add(registerHandcrafted({
  chapter:4, name:"虫洞震爆", hint:"冲击波把旁边星球直接震进虫洞，隔空轰炸 64！",
  target:64, rocks:[[3,0]], cracks:[[1,3]], portals:[[2,2,"A"],[0,1,"A"]],
  tiles:[[0,0,2],[1,0,2],[2,0,4],[2,1,8],[0,2,8],[0,3,16],[3,3,32]]
}));
add(registerHandcrafted({
  chapter:4, name:"裂石双镜", hint:"先发冲击波震碎镜口脆石，再借双镜回旋爆出 64！",
  // 行0: (0,0)=2, (1,0)=2, (2,0)=4, *(3,0) -> 第1步 (0,0)右停(2,0)=8 炸碎*(3,0)并震飞(2,1)=8下吃(2,2)=8(=16)撞\(2,3)右吃(3,3)=16(=32)!!
  // 等等，换个新结构：列0: (0,0)=2,(0,1)=2,(0,2)=4,*(0,3)；行3: (1,3)=8, /(3,3)；列3: (3,1)=16, \(3,0)；行0: (2,0)=32
  // 追踪：第1步 (0,0)=2 下停(0,2)=8 -> 冲击波炸碎下方 *(0,3)！
  // 第2步 (0,2)=8 下落到(0,3)? 顺手加 \(0,3)? 不能既是脆石又是镜。把脆石放(1,3)，镜放(0,3)=\！
  // 追踪这个超干净 2 步裂石双镜：
  // 列0: (0,0)=2, (0,1)=2, (0,2)=4 -> 撞 \(0,3) 右停？不行，如果(1,3)是脆石*(1,3)，入口出口被堵，停在(0,2)=8!!
  // 卧槽！！太聪明了！！看这个物理规则神配合：
  // 列0: (0,0)=2, (0,1)=2, (0,2)=4, \(0,3)
  // 行3: *(1,3) (脆石堵住 \(0,3) 的出口!!), (2,3)=8, /(3,3)
  // 列3: (3,1)=16, (3,0)=32
  // 第1步: (0,0)=2 下 -> 吃 (0,1)=2(=4) -> 吃 (0,2)=4(=8) -> 想进 \(0,3) 但出口被 *(1,3) 堵死！于是停在 (0,2)=8 触发冲击波！
  // 哎 *(1,3) 与 (0,2) 是斜对角不是正交！那就把 \(0,3) 放 (0,2)? 不，让脆石在 (1,2) 且镜在 (0,3) 放 (0,2) 边上：
  // 把行2设为 (0,2)=2,(1,2)=2,(2,2)=4,*(3,2) -> 停(2,2)=8 炸碎*(3,2)！同时(2,3)=/ 没被堵，(3,3)=/ 被 *(3,2) 堵住上出口！
  // 看！行1: (0,1)=2,(1,1)=2,(2,1)=4,#(3,1) -> 停(2,1)=8 炸碎*(2,2)！
  // 行3: (0,3)=8, (1,3)=16, \(2,3), /(3,3) -> 列2有*(2,2)堵住\(2,3)向上，碎了后 (0,3)=8 右 -> 撞(2,3)? 放(3,0)=32!
  // 最简洁 3 步：
  // 行1: (0,1)=2,(1,1)=2,(2,1)=4,*(3,1) -> 第1步停(2,1)=8 炸碎*(3,1)（打开列3通道！）
  // 行3: (0,3)=8, (1,3)=16, (3,3)=/ -> 列3: (3,0)=32, *(3,1)已碎!
  // 第2步: (2,1)=8 下撞底停(2,3)=8 -> 第3步 (0,3)=8 右吃(2,3)=8(=16) -> 吃(1,3)? 把(1,3)改(2,3)=16、(0,3)=8，第2步(2,1)=8左到(0,1)下吃(0,3)=8(=16) -> 第3步(0,3)=16右吃(2,3)=16(=32)撞/(3,3)上穿碎*(3,1)吃(3,0)=32(=64)!!
  target:64, cracks:[[3,1]], prisms:[[3,3,"/"]], rocks:[[1,0]],
  tiles:[[0,1,2],[1,1,2],[2,1,4],[0,3,8],[2,3,16],[3,0,32]]
}));
add(registerHandcrafted({
  chapter:4, name:"双翼齐爆", hint:"落地一记冲击波，左右上下同时震飞两颗星球！",
  // 行1: (0,1)=2,(1,1)=2,(2,1)=4,#(3,1) -> 停(2,1)=8 触发冲击波！
  // 上方 (2,0)=8 被向上震？(2,0)顶边推不动，换到中心 (1,1) 停！
  // 中心停 (1,1)？行1左起 (0,1)=2? 3颗在行1无法停在(1,1)，放列1！(1,3)=2,(1,2)=2,(1,1)=4,#(1,0) -> (1,3)=2 向上停在 (1,1)=8!!
  // 此时 (1,1) 的左(0,1)、右(2,1) 都能被震飞！！
  // 右侧 (2,1)=8 被震向右 -> 撞 (3,1)=\ 向下 -> 吃 (3,2)=8(=16) -> 吃 (3,3)=16(=32) -> 触发第2波冲击波炸碎 *(2,3)！
  // 左侧 (0,1)=32 被震？(0,1)靠左墙；放下面 (1,2)？(1,2) 刚吃空！那就把 #(1,0) 换成 *(1,0) 脆石，顶部放 (1,0)=*，右侧震飞 8->16->32 炸碎 *(2,3)，再把 (3,3)=32 左推踩 ×2(0,3)=64 -> 等等让左右齐飞：
  // 列2向上停(2,1)=8: 左侧 (1,1)=16 向左震到 (0,1) 踩 ×2(0,1)=32!! 右侧 (3,1)=* 脆石当场碎!!
  // 第2步: (0,1)=32 向下吃 (0,3)=32(=64)（原本被 *(0,2) 挡住? 不，(0,2) 放个 16，第1步震飞左侧 (1,1)=8 -> 踩(0,1)=×2(=16) -> 撞 /(0,1)?）
  // 来一版：列1从下往上 (1,3)=2,(1,2)=2,(1,1)=4 撞 #(1,0) 停 (1,1)=8！
  //   - 右震 (2,1)=8 -> 撞 \(3,1) 向下 -> 吃 (3,2)=8(=16) -> 吃 (3,3)=16(=32) 停 (3,3) 并炸碎 *(2,3)！
  //   - 左震 (0,1)=16？(0,1)靠墙不能左飞；放 (1,2) 停，用行2 (3,2)=2,(2,2)=2,(1,2)=4 撞 #(0,2) 停 (1,2)=8：
  //     - 上震 (1,1)=8 向上 -> 踩 (1,0)=×2(=16)！
  //     - 下震 (1,3)=8？下边靠墙。
  // 干脆让中心 (2,1) 上方有 (2,0)? 中心4格 (1,1),(2,1),(1,2),(2,2) 里停 (1,1) 就能同时向**右**和**下**两个方向各震飞 2 格！！
  // 怎么停 (1,1)？从右往左！行1: (3,1)=2, (2,1)=2, (1,1)=4, *(0,1)!!
  //   - (3,1)=2 向左 -> 2+2=4, 4+4=8 停在 (1,1)!!
  //   - 冲击波在 (1,1) 炸开：
  //     1) 左侧 *(0,1) 脆石炸碎！
  //     2) 下方 (1,2)=8 被向下震飞 -> 撞 /(1,3) 向左 -> 吃 (0,3)=8(=16)！
  //     3) 等等，右侧是空，上方 (1,0) 靠墙；不如把 (0,3)=16 拆成 (0,3)=8 + (0,2)=16，撞 /(1,3) 向左吃 (0,3)=8(=16) -> 撞 \(0,3) 向上...
  //     太爽了！再看这个 3 步精品：
  //     行1: *(0,1), (1,1)=4, (2,1)=2, (3,1)=2
  //     行2: (0,2)=16, (1,2)=8, (3,2)=32
  //     行3: \(0,3), /(1,3), (2,3)=8
  //     第1步 (3,1)=2 左 -> 停(1,1)=8 -> 炸碎 *(0,1) + 震飞 (1,2)=8 下撞 /(1,3) 向左 -> 撞 \(0,3) 向上 -> 吃 (0,2)=? (8!=16 停在(0,3)) -> 把 (1,2)=16！
  //     (1,2)=16 下撞 /(1,3) 左 -> 撞 \(0,3) 上 -> 吃 (0,2)=16(=32) -> 穿过刚碎的 *(0,1) 停在 (0,0)=32!!
  //     第2步 (3,2)=32 上 -> 停 (3,0)=32!
  //     第3步 (0,0)=32 右 -> 吃 (3,0)=32(=64)!!
  //     哇！！第1步炸碎 *(0,1) 刚好让被震飞绕一圈上来的 32 畅通无阻冲到 (0,0)！！
  target:64, cracks:[[0,1]], prisms:[[1,3,"/"],[0,3,"\\"]],
  tiles:[[3,1,2],[2,1,2],[1,1,4],[1,2,16],[0,2,16],[3,2,32]]
}));
add(registerHandcrafted({
  chapter:4, name:"星爆终曲", badge:"爽关", hint:"全机关齐发：双冲击波碎双石，穿洞跃迁爆 128！",
  target:128, cracks:[[3,1],[0,2]], flips:[[2,3,"/"]], portals:[[0,0,"A"],[3,3,"A"]], pads:[[3,2]],
  tiles:[[0,1,2],[1,1,2],[2,1,4],[3,0,64],[2,2,8],[1,3,8],[0,3,16]]
}));

/* ---- 输出 prototype/levels.js ---- */
const outPath = path.join(__dirname, '..', 'prototype', 'levels.js');
const content =
  '// 自动生成并由 tools/audit-levels.js 校验的 5 章 50 关关卡表\n' +
  '// 重新生成：node tools/gen-50-levels.js\n' +
  '(function (root) {\n' +
  '  root.CHAPTERS = ' + JSON.stringify(CHAPTERS, null, 2) + ';\n' +
  '  root.LEVELS = [\n' +
  levels.map(L => '    ' + JSON.stringify(L)).join(',\n') + '\n' +
  '  ];\n' +
  '})(typeof globalThis !== "undefined" ? globalThis : window);\n';

fs.writeFileSync(outPath, content, 'utf8');
console.log(`\n成功生成 ${levels.length} 关 → ${outPath}`);
