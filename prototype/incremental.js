/* ============================================================================
 * 《星球碰撞》v0.5.1 星核增量引擎 · 巨型星核 Boss 舞台 + 立体星体 + 2步首爽引导
 * ----------------------------------------------------------------------------
 * - 极简无赘文界面：去“子游戏”标签、去长句描述，信息全部图标与数值化
 * - 强目标感：顶部巨型裂纹星核 Boss + 残影血条，每次合并/撞靶都射出能量光束轰核
 * - 10 秒首爽引导：首局 2 步光轨箭头直破 Lv.1 星核，立即空投免费 ⚡脉冲星体验全屏闪电
 * - 移动端 GPU 零风险：LOW_GPU 下 0 次 ctx.shadowBlur，无阻塞弹窗
 * ============================================================================ */
(function (root) {
  "use strict";

  /* ============ 常量与数据表 ============ */

  var INC_EMPTY = 0;
  var INC_CORE = -101;    // 棋盘共振靶心（撞入 2.2× 暴击直轰顶部 Boss）
  var INC_ORE = -102;     // 金矿晶簇
  var INC_PRISM_S = -2;   // '/'
  var INC_PRISM_B = -3;   // '\'

  var DIRS = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 }
  };

  var SPECIALS = {
    normal:    { name: "行星",     icon: "",   col: "#5EF2FF", short: "合并轰核" },
    pulse:     { name: "脉冲星",   icon: "⚡", col: "#38BDF8", short: "十字闪电" },
    magnet:    { name: "引力子",   icon: "🧲", col: "#34D399", short: "吸附聚堆" },
    nova:      { name: "新星弹",   icon: "💣", col: "#FB923C", short: "3×3核爆" },
    wild:      { name: "液态百搭", icon: "🪞", col: "#F472B6", short: "万能合体" },
    blackhole: { name: "贪食黑洞", icon: "🕳", col: "#C084FC", short: "吞噬叠倍" }
  };

  var ZONES = [
    {
      id: 1, name: "近地矿带", cols: 4, rows: 4, wrap: false,
      dustBase: 1, coreHpBase: 18, coreHpMul: 2.5,
      initOres: 2, initPrisms: 1, col: "#5EF2FF", unlockNode: null
    },
    {
      id: 2, name: "折光晶域", cols: 5, rows: 5, wrap: false,
      dustBase: 4.5, coreHpBase: 60, coreHpMul: 2.6,
      initOres: 3, initPrisms: 2, col: "#E879F9", unlockNode: "n_zone2"
    },
    {
      id: 3, name: "奇点环面", cols: 6, rows: 6, wrap: true,
      dustBase: 22, coreHpBase: 280, coreHpMul: 2.7,
      initOres: 4, initPrisms: 3, col: "#FBBF24", unlockNode: "n_zone3"
    }
  ];

  var ATLAS_TIERS = [
    { v: 2,    name: "微陨尘",   col: "#94A3B8" },
    { v: 4,    name: "铁核星",   col: "#60A5FA" },
    { v: 8,    name: "霜卫二",   col: "#38BDF8" },
    { v: 16,   name: "熔岩星",   col: "#2DD4BF" },
    { v: 32,   name: "气态巨星", col: "#FBBF24" },
    { v: 64,   name: "红矮星",   col: "#FB923C" },
    { v: 128,  name: "蓝超巨星", col: "#F472B6" },
    { v: 256,  name: "白矮星",   col: "#C084FC" },
    { v: 512,  name: "中子星",   col: "#818CF8" },
    { v: 1024, name: "脉冲星体", col: "#22D3EE" },
    { v: 2048, name: "耀斑恒星", col: "#FDE047" },
    { v: 4096, name: "奇点类星", col: "#F43F5E" }
  ];

  // 18 节点星座树（极简短效标签，去大段废话）
  var TECH_NODES = [
    {
      id: "n_root", name: "星尘核心", icon: "✦", branch: "core", col: "#5EF2FF",
      x: 0, y: 0, maxLv: 5, baseCost: 20, costMul: 2.2, req: [],
      desc: function (lv) { return "全产出 +" + ((lv + 1) * 35) + "%"; }
    },
    {
      id: "n_fuel1", name: "聚变燃料", icon: "⛽", branch: "fuel", col: "#34D399",
      x: 0, y: -92, maxLv: 5, baseCost: 30, costMul: 2.3, req: ["n_root"],
      desc: function (lv) { return "每局步数 +" + ((lv + 1) * 2); }
    },
    {
      id: "n_base_val", name: "高阶星胚", icon: "⬆", branch: "fuel", col: "#34D399",
      x: -94, y: -168, maxLv: 4, baseCost: 80, costMul: 3.1, req: ["n_fuel1"],
      desc: function (lv) { return "刷新星体起跳 " + Math.pow(2, lv + 2); }
    },
    {
      id: "n_fever", name: "狂热超频", icon: "🔥", branch: "fuel", col: "#FBBF24",
      x: 94, y: -168, maxLv: 3, baseCost: 240, costMul: 3.0, req: ["n_fuel1"],
      desc: function (lv) { return "狂热 " + (3 + lv) + " 步 · 倍率 ×" + (4 + lv); }
    },
    {
      id: "n_overdrive", name: "透支豪赌", icon: "🎲", branch: "fuel", col: "#F43F5E",
      x: 0, y: -246, maxLv: 1, baseCost: 1100, costMul: 1, req: ["n_base_val", "n_fever"],
      ruleChange: true,
      desc: function () { return "零步可透支 2 步搏整局 ×2.5"; }
    },

    {
      id: "n_prism_mul", name: "增幅棱镜", icon: "💎", branch: "prism", col: "#E879F9",
      x: 102, y: 0, maxLv: 4, baseCost: 55, costMul: 2.6, req: ["n_root"],
      desc: function (lv) { return "折射 ×" + (2.05 + lv * 0.45).toFixed(2) + " · 随身棱镜 +1"; }
    },
    {
      id: "n_prism_split", name: "三棱分光", icon: "🔱", branch: "prism", col: "#E879F9",
      x: 196, y: -72, maxLv: 1, baseCost: 420, costMul: 1, req: ["n_prism_mul"],
      ruleChange: true,
      desc: function () { return "过棱镜 55% 裂出反方向幽灵光束"; }
    },
    {
      id: "n_rebound", name: "墙角折返", icon: "↩", branch: "prism", col: "#F472B6",
      x: 196, y: 72, maxLv: 1, baseCost: 850, costMul: 1, req: ["n_prism_mul"],
      ruleChange: true,
      desc: function () { return "撞边墙自动 180° 反弹回扫"; }
    },
    {
      id: "n_cannon", name: "自动轨道炮", icon: "🛰", branch: "prism", col: "#FB923C",
      x: 290, y: 0, maxLv: 3, baseCost: 2400, costMul: 3.2, req: ["n_prism_split", "n_rebound"],
      ruleChange: true,
      desc: function (lv) { return "每步自动齐射 " + (lv + 1) + " 道激光轰核"; }
    },

    {
      id: "n_pulse", name: "脉冲星", icon: "⚡", branch: "elem", col: "#38BDF8",
      x: -102, y: 0, maxLv: 3, baseCost: 45, costMul: 2.6, req: ["n_root"],
      ruleChange: true,
      desc: function () { return "解锁 ⚡ 脉冲星 · 合体放十字闪电"; }
    },
    {
      id: "n_magnet", name: "引力子", icon: "🧲", branch: "elem", col: "#34D399",
      x: -196, y: -72, maxLv: 3, baseCost: 150, costMul: 2.7, req: ["n_pulse"],
      ruleChange: true,
      desc: function () { return "解锁 🧲 引力子 · 落定吸周围 8 格"; }
    },
    {
      id: "n_nova", name: "新星弹", icon: "💣", branch: "elem", col: "#FB923C",
      x: -196, y: 72, maxLv: 3, baseCost: 380, costMul: 2.8, req: ["n_pulse"],
      ruleChange: true,
      desc: function () { return "解锁 💣 新星弹 · 3×3 爆矿 & 十字核爆"; }
    },
    {
      id: "n_shock1", name: "链式冲击", icon: "💥", branch: "elem", col: "#FBBF24",
      x: -290, y: 0, maxLv: 1, baseCost: 1500, costMul: 1, req: ["n_magnet", "n_nova"],
      ruleChange: true,
      desc: function () { return "1 次合并即触发冲击波轰矿"; }
    },

    {
      id: "n_core_loot", name: "裂变重击", icon: "⛏", branch: "zone", col: "#FBBF24",
      x: 0, y: 92, maxLv: 5, baseCost: 35, costMul: 2.4, req: ["n_root"],
      desc: function (lv) { return "对星核伤害 & 破核掉落 +" + ((lv + 1) * 45) + "%"; }
    },
    {
      id: "n_zone2", name: "折光晶域", icon: "🌌", branch: "zone", col: "#E879F9",
      x: -94, y: 168, maxLv: 1, baseCost: 580, costMul: 1, req: ["n_core_loot"],
      ruleChange: true,
      desc: function () { return "解锁 5×5 星域 · 产尘 ×4.5"; }
    },
    {
      id: "n_offline", name: "离线舰队", icon: "🛸", branch: "zone", col: "#6EE7B7",
      x: 94, y: 168, maxLv: 4, baseCost: 1100, costMul: 2.8, req: ["n_core_loot"],
      ruleChange: true,
      desc: function (lv) { return "离线自动挖矿 " + ((lv + 1) * 18) + "%/分"; }
    },
    {
      id: "n_zone3", name: "奇点环面", icon: "🌀", branch: "zone", col: "#FBBF24",
      x: -94, y: 248, maxLv: 1, baseCost: 6500, costMul: 1, req: ["n_zone2"],
      ruleChange: true,
      desc: function () { return "解锁 6×6 穿屏星域 · 产尘 ×22"; }
    },
    {
      id: "n_supernova", name: "超新星转生", icon: "☄", branch: "prestige", col: "#C084FC",
      x: 94, y: 248, maxLv: 99, baseCost: 0, costMul: 1, req: ["n_zone2"],
      isPrestige: true,
      desc: function () { return "本轮 12K 尘转生换 🟣 暗物质"; }
    },
    {
      id: "n_dm_boost", name: "暗物质核", icon: "🟣", branch: "prestige", col: "#C084FC",
      x: 0, y: 322, maxLv: 5, baseCost: 1, costMul: 2.2, req: ["n_supernova"],
      currency: "dm", ruleChange: true,
      desc: function (lv) { return "全产出 ×" + Math.pow(2, lv + 1) + " · 开局送脉冲星"; }
    }
  ];

  var NODE_MAP = {};
  for (var ni = 0; ni < TECH_NODES.length; ni++) NODE_MAP[TECH_NODES[ni].id] = TECH_NODES[ni];

  var STAR_BLUEPRINTS = [
    { id: "bp_wild",        name: "液态百搭星", icon: "🪞", cost: 8,  col: "#F472B6", desc: "撞任意星球直接合体" },
    { id: "bp_prism_slot",  name: "随身棱镜 +1", icon: "💎", cost: 12, col: "#E879F9", desc: "每局多带 1 个增幅棱镜" },
    { id: "bp_core_crack",  name: "先手破甲",   icon: "⚡", cost: 15, col: "#38BDF8", desc: "开局直削星核 25% 血量" },
    { id: "bp_blackhole",   name: "贪食黑洞",   icon: "🕳", cost: 18, col: "#C084FC", desc: "沿途见球就吞 · 每颗+35%" },
    { id: "bp_auto_cannon", name: "伴飞激光炮", icon: "🛰", cost: 25, col: "#FB923C", desc: "每步追加 1 道激光轰核" }
  ];

  var STAR_ITEMS = [
    { id: "item_battery", name: "超频电池", icon: "🔋", cost: 2, col: "#34D399", short: "电池", desc: "+3 步并进 2 步狂热" },
    { id: "item_drill",   name: "星核钻头", icon: "💥", cost: 3, col: "#FB923C", short: "钻头", desc: "重创星核 42% + 清金矿" },
    { id: "item_magnet",  name: "聚星磁暴", icon: "🧲", cost: 2, col: "#38BDF8", short: "磁暴", desc: "全盘聚星 + 充能产尘" },
    { id: "item_mutate",  name: "异能注入", icon: "🧬", cost: 3, col: "#F472B6", short: "变异", desc: "2 颗星翻倍变异能星" }
  ];

  var DRAFT_CARDS = [
    { id: "d_prism2",  name: "镜面谐振", icon: "💎", col: "#E879F9", desc: "折光 ×1.8 · 棱镜 +1" },
    { id: "d_fuel3",   name: "裂变回燃", icon: "⛽", col: "#34D399", desc: "步数 +3 · 连合翻倍" },
    { id: "d_double",  name: "全盘跃迁", icon: "⚡", col: "#38BDF8", desc: "全场星球数值 ×2" },
    { id: "d_special", name: "异能空投", icon: "💣", col: "#FB923C", desc: "空降 2 颗高阶异能星" },
    { id: "d_ore",     name: "黄金矿潮", icon: "✨", col: "#FBBF24", desc: "立即爆矿 · 核伤 +60%" }
  ];

  /* ============ 格式化与存档归一化 ============ */

  function fmtNum(n) {
    if (!isFinite(n) || n < 0) return "0";
    if (n < 1000) return String(Math.floor(n));
    var units = ["K", "M", "B", "T", "Qa", "Qi", "Sx"];
    var idx = -1;
    var v = n;
    while (v >= 1000 && idx < units.length - 1) { v /= 1000; idx++; }
    return (v >= 100 ? v.toFixed(0) : (v >= 10 ? v.toFixed(1) : v.toFixed(2))) + units[idx];
  }

  function defaultIncData() {
    return {
      v: 1,
      dust: 0,
      totalDust: 0,
      runTotalDust: 0,
      bestRunDust: 0,
      darkMatter: 0,
      prestiges: 0,
      zone: 1,
      runs: 0,
      coreKills: 0,
      nodes: {},
      blueprints: {},
      items: { item_battery: 1, item_drill: 1, item_magnet: 0, item_mutate: 0 },
      trialStars: 6,
      grantedCampaignStars: 0,
      dailyAwarded: {},
      endlessCoinsEarned: 0,
      discoveredTiers: { "2": 1, "4": 1 },
      lastOnlineAt: Date.now()
    };
  }

  function normalizeIncData(raw, campaignTotalStars) {
    var d = defaultIncData();
    if (raw && typeof raw === "object") {
      if (typeof raw.dust === "number" && isFinite(raw.dust)) d.dust = Math.max(0, raw.dust);
      if (typeof raw.totalDust === "number" && isFinite(raw.totalDust)) d.totalDust = Math.max(d.dust, raw.totalDust);
      if (typeof raw.runTotalDust === "number" && isFinite(raw.runTotalDust)) d.runTotalDust = Math.max(0, raw.runTotalDust);
      if (typeof raw.bestRunDust === "number" && isFinite(raw.bestRunDust)) d.bestRunDust = Math.max(0, raw.bestRunDust);
      if (typeof raw.darkMatter === "number" && isFinite(raw.darkMatter)) d.darkMatter = Math.max(0, Math.floor(raw.darkMatter));
      if (typeof raw.prestiges === "number") d.prestiges = Math.max(0, raw.prestiges | 0);
      if (typeof raw.zone === "number") d.zone = Math.max(1, Math.min(ZONES.length, raw.zone | 0));
      if (typeof raw.runs === "number") d.runs = Math.max(0, raw.runs | 0);
      if (typeof raw.coreKills === "number") d.coreKills = Math.max(0, raw.coreKills | 0);
      if (raw.nodes && typeof raw.nodes === "object") d.nodes = Object.assign({}, raw.nodes);
      if (raw.blueprints && typeof raw.blueprints === "object") d.blueprints = Object.assign({}, raw.blueprints);
      if (raw.items && typeof raw.items === "object") {
        d.items = {
          item_battery: Math.max(0, raw.items.item_battery | 0),
          item_drill: Math.max(0, raw.items.item_drill | 0),
          item_magnet: Math.max(0, raw.items.item_magnet | 0),
          item_mutate: Math.max(0, raw.items.item_mutate | 0)
        };
      }
      if (typeof raw.trialStars === "number" && isFinite(raw.trialStars)) d.trialStars = Math.max(0, Math.floor(raw.trialStars));
      if (typeof raw.grantedCampaignStars === "number") d.grantedCampaignStars = Math.max(0, raw.grantedCampaignStars | 0);
      if (raw.dailyAwarded && typeof raw.dailyAwarded === "object") d.dailyAwarded = Object.assign({}, raw.dailyAwarded);
      if (typeof raw.endlessCoinsEarned === "number") d.endlessCoinsEarned = Math.max(0, raw.endlessCoinsEarned | 0);
      if (raw.discoveredTiers && typeof raw.discoveredTiers === "object") d.discoveredTiers = Object.assign({ "2": 1, "4": 1 }, raw.discoveredTiers);
      if (typeof raw.lastOnlineAt === "number" && raw.lastOnlineAt > 0) d.lastOnlineAt = raw.lastOnlineAt;
    }
    var cStars = Math.max(0, campaignTotalStars | 0);
    if (cStars > d.grantedCampaignStars) {
      d.trialStars += (cStars - d.grantedCampaignStars);
      d.grantedCampaignStars = cStars;
    }
    return d;
  }

  function compactIncForCookie(inc) {
    if (!inc) return null;
    return {
      d: Math.floor(inc.dust || 0), td: Math.floor(inc.totalDust || 0),
      rt: Math.floor(inc.runTotalDust || 0), br: Math.floor(inc.bestRunDust || 0),
      dm: inc.darkMatter | 0, pr: inc.prestiges | 0, z: inc.zone | 0,
      rn: inc.runs | 0, ck: inc.coreKills | 0,
      nd: inc.nodes || {}, bp: inc.blueprints || {}, it: inc.items || {},
      ts: inc.trialStars | 0, gc: inc.grantedCampaignStars | 0,
      ec: inc.endlessCoinsEarned | 0, dt: inc.discoveredTiers || {},
      lo: inc.lastOnlineAt || Date.now()
    };
  }

  function expandIncFromCookie(c, campaignTotalStars) {
    if (!c || typeof c !== "object") return normalizeIncData(null, campaignTotalStars);
    return normalizeIncData({
      dust: c.d, totalDust: c.td, runTotalDust: c.rt, bestRunDust: c.br,
      darkMatter: c.dm, prestiges: c.pr, zone: c.z, runs: c.rn, coreKills: c.ck,
      nodes: c.nd, blueprints: c.bp, items: c.it,
      trialStars: c.ts, grantedCampaignStars: c.gc, endlessCoinsEarned: c.ec,
      discoveredTiers: c.dt, lastOnlineAt: c.lo
    }, campaignTotalStars);
  }

  /* ============ 主引擎状态 ============ */

  var host = null;
  var run = null;
  var runAnim = null;
  var beams = [];       // { x1,y1,x2,y2,col,t,max,w }
  var rings = [];       // { x,y,r,maxR,col,t,max }
  var bolts = [];       // 飞向顶部巨型星核的能量弹 { sx,sy,tx,ty,col,t,max,r }
  var dustOrbs = [];    // 飞入顶部星尘钱包的粒子 { sx,sy,tx,ty,cx,cy,t,max }
  var walletPop = 0;    // 星尘钱包弹跳计时
  var incDrag = null;
  var incPreview = null;
  var incToast = null;
  var offlinePopup = null;
  var atlasOpen = false;

  var treeCam = { x: 0, y: 12, scale: 0.92 };
  var treeSelected = "n_root";
  var treeDrag = null;
  var shopTab = "bp";

  var UI = {
    board: { x: 20, y: 152, size: 320, cols: 4, rows: 4, cell: 80, gap: 6, offX: 0, offY: 0 },
    boss: { x: 16, y: 52, w: 328, h: 86, cx: 58, cy: 95, r: 30 },
    walletPos: { x: 96, y: 29 },
    backBtn: { x: 12, y: 11, w: 34, h: 34 },
    zonePill: { x: 120, y: 58, w: 96, h: 22 },
    toolBtns: [],
    navBtns: [],
    draftRects: [],
    odYes: null, odNo: null,
    sumTreeBtn: null, sumAgainBtn: null, sumSubBtn: null,
    offClaimBtn: null,
    treeBack: null, treeMine: null, treeAtlas: null, treeReset: null, treeBuyBtn: null,
    shopBack: null, shopSubBtn: null, shopTabBp: null, shopTabItem: null, shopCards: []
  };

  function getInc() {
    var p = host.getProgress();
    if (!p.inc) p.inc = normalizeIncData(null, getCampaignStars());
    return p.inc;
  }

  function getCampaignStars() {
    var p = host.getProgress();
    var s = 0;
    if (p && p.stars) {
      for (var k in p.stars) if (p.stars.hasOwnProperty(k)) s += (p.stars[k] | 0);
    }
    return s;
  }

  function nodeLv(id) {
    var inc = getInc();
    return (inc.nodes && inc.nodes[id]) ? (inc.nodes[id] | 0) : 0;
  }

  function hasBp(id) {
    var inc = getInc();
    return !!(inc.blueprints && inc.blueprints[id]);
  }

  function nodeCost(node) {
    if (!node) return Infinity;
    var lv = nodeLv(node.id);
    if (node.isPrestige) return 0;
    if (lv >= node.maxLv) return Infinity;
    return Math.round(node.baseCost * Math.pow(node.costMul, lv));
  }

  function isNodeRevealed(node) {
    if (!node) return false;
    if (nodeLv(node.id) > 0) return true;
    if (!node.req || !node.req.length) return true;
    for (var i = 0; i < node.req.length; i++) {
      if (nodeLv(node.req[i]) > 0) return true;
    }
    if (node.id === "n_dm_boost" && getInc().prestiges > 0) return true;
    return false;
  }

  function isNodeUnlocked(node) {
    if (!node) return false;
    if (!node.req || !node.req.length) return true;
    for (var i = 0; i < node.req.length; i++) {
      if (node.req[i] === "n_supernova") {
        if (getInc().prestiges <= 0 && getInc().darkMatter <= 0) return false;
      } else if (nodeLv(node.req[i]) <= 0) {
        return false;
      }
    }
    return true;
  }

  function calcPrestigeGain() {
    var base = getInc().runTotalDust || 0;
    if (base < 12000) return 0;
    return Math.max(1, Math.floor(Math.pow(base / 12000, 0.55) * 2));
  }

  function canBuyNode(node) {
    if (!node || !isNodeUnlocked(node)) return false;
    if (node.isPrestige) return calcPrestigeGain() >= 1;
    var lv = nodeLv(node.id);
    if (lv >= node.maxLv) return false;
    var cost = nodeCost(node);
    var inc = getInc();
    if (node.currency === "dm") return (inc.darkMatter || 0) >= cost;
    return (inc.dust || 0) >= cost;
  }

  function countAffordableNodes() {
    var cnt = 0;
    for (var i = 0; i < TECH_NODES.length; i++) if (canBuyNode(TECH_NODES[i])) cnt++;
    return cnt;
  }

  function getAtlasCount() {
    var dt = getInc().discoveredTiers || {};
    var c = 0;
    for (var i = 0; i < ATLAS_TIERS.length; i++) if (dt[String(ATLAS_TIERS[i].v)]) c++;
    return c;
  }

  function getMultipliers() {
    var inc = getInc();
    var cStars = getCampaignStars();
    var starMul = 1 + cStars * 0.05;
    var rootMul = 1 + nodeLv("n_root") * 0.35;
    var dmPassive = 1 + (inc.darkMatter || 0) * 0.5;
    var dmNode = Math.pow(2, nodeLv("n_dm_boost"));
    var atlasMul = 1 + Math.max(0, getAtlasCount() - 2) * 0.15;
    return {
      starMul: starMul,
      starPct: Math.round((starMul - 1) * 100),
      rootMul: rootMul,
      dmMul: dmPassive * dmNode,
      atlasMul: atlasMul,
      total: starMul * rootMul * dmPassive * dmNode * atlasMul
    };
  }

  function getUnlockedZones() {
    var list = [ZONES[0]];
    if (nodeLv("n_zone2") > 0 || nodeLv("n_dm_boost") > 0) list.push(ZONES[1]);
    if (nodeLv("n_zone3") > 0) list.push(ZONES[2]);
    return list;
  }

  function getZoneCfg(zoneId) {
    var z = ZONES[(zoneId || getInc().zone || 1) - 1] || ZONES[0];
    var unlocked = getUnlockedZones();
    for (var i = 0; i < unlocked.length; i++) if (unlocked[i].id === z.id) return z;
    return ZONES[0];
  }

  /* ============ 星盘试炼星辉币联动 ============ */

  function syncCampaignStars() {
    var inc = getInc();
    var cStars = getCampaignStars();
    var delta = cStars - (inc.grantedCampaignStars || 0);
    if (delta > 0) {
      inc.trialStars = (inc.trialStars || 0) + delta;
      inc.grantedCampaignStars = cStars;
      return delta;
    }
    return 0;
  }

  function rewardDailyStarCoins(dateKey, stars) {
    var inc = getInc();
    if (!inc.dailyAwarded) inc.dailyAwarded = {};
    var prev = inc.dailyAwarded[dateKey] | 0;
    var target = (stars >= 3) ? 5 : 3;
    var delta = Math.max(0, target - prev);
    if (delta > 0) {
      inc.dailyAwarded[dateKey] = target;
      inc.trialStars = (inc.trialStars || 0) + delta;
    }
    return delta;
  }

  function rewardEndlessFloorCoins(floor) {
    var inc = getInc();
    var gain = 2 + ((floor > 0 && floor % 3 === 0) ? 3 : 0);
    inc.trialStars = (inc.trialStars || 0) + gain;
    inc.endlessCoinsEarned = (inc.endlessCoinsEarned || 0) + gain;
    return gain;
  }

  function buyBlueprint(bpId) {
    var inc = getInc();
    var bp = null;
    for (var i = 0; i < STAR_BLUEPRINTS.length; i++) if (STAR_BLUEPRINTS[i].id === bpId) { bp = STAR_BLUEPRINTS[i]; break; }
    if (!bp || hasBp(bpId) || (inc.trialStars || 0) < bp.cost) return false;
    inc.trialStars -= bp.cost;
    if (!inc.blueprints) inc.blueprints = {};
    inc.blueprints[bpId] = 1;
    host.saveProgress(true);
    host.AudioBus.play("boost");
    showToast("已解锁 " + bp.icon + " " + bp.name);
    return true;
  }

  function buyStarItem(itemId) {
    var inc = getInc();
    var it = null;
    for (var i = 0; i < STAR_ITEMS.length; i++) if (STAR_ITEMS[i].id === itemId) { it = STAR_ITEMS[i]; break; }
    if (!it || (inc.trialStars || 0) < it.cost) return false;
    inc.trialStars -= it.cost;
    if (!inc.items) inc.items = {};
    inc.items[itemId] = (inc.items[itemId] | 0) + 1;
    host.saveProgress(true);
    host.AudioBus.play("tap");
    showToast(it.icon + " " + it.name + " ×" + inc.items[itemId]);
    return true;
  }

  /* ============ 离线采集舰队 ============ */

  function checkOfflineEarnings(nowMs) {
    var inc = getInc();
    var offLv = nodeLv("n_offline");
    var now = nowMs || Date.now();
    var prev = inc.lastOnlineAt || now;
    var elapsedSec = Math.floor((now - prev) / 1000);
    if (offLv <= 0 || elapsedSec < 60 || (inc.bestRunDust || 0) <= 0) {
      inc.lastOnlineAt = now;
      return null;
    }
    var cappedSec = Math.min(elapsedSec, 12 * 3600);
    var ratePerMin = 0.18 * offLv;
    var earned = Math.max(10, Math.floor((inc.bestRunDust || 100) * ratePerMin * (cappedSec / 60)));
    offlinePopup = { sec: cappedSec, dust: earned };
    inc.lastOnlineAt = now;
    return offlinePopup;
  }

  function claimOfflineEarnings() {
    if (!offlinePopup) return 0;
    var amt = offlinePopup.dust;
    var inc = getInc();
    inc.dust += amt;
    inc.totalDust += amt;
    inc.runTotalDust += amt;
    inc.lastOnlineAt = Date.now();
    offlinePopup = null;
    host.saveProgress(true);
    host.AudioBus.play("win");
    showToast("🛸 +" + fmtNum(amt) + " ✨");
    return amt;
  }

  /* ============ 星座树与超新星转生 ============ */

  function buyNode(nodeId) {
    var node = NODE_MAP[nodeId];
    if (!node || !canBuyNode(node)) return false;
    var inc = getInc();
    if (node.isPrestige) return triggerSupernova();

    var cost = nodeCost(node);
    if (node.currency === "dm") inc.darkMatter -= cost;
    else inc.dust -= cost;

    if (!inc.nodes) inc.nodes = {};
    inc.nodes[nodeId] = (inc.nodes[nodeId] | 0) + 1;
    if (nodeId === "n_zone2") inc.zone = 2;
    if (nodeId === "n_zone3") inc.zone = 3;

    host.saveProgress(true);
    host.AudioBus.play(node.ruleChange ? "superchain" : "boost");
    showToast(node.icon + " " + node.name + " Lv." + inc.nodes[nodeId]);
    return true;
  }

  function triggerSupernova() {
    var gain = calcPrestigeGain();
    if (gain < 1) return false;
    var inc = getInc();
    inc.darkMatter = (inc.darkMatter || 0) + gain;
    inc.prestiges = (inc.prestiges || 0) + 1;
    var keepDmBoost = nodeLv("n_dm_boost");
    var keepOffline = Math.min(1, nodeLv("n_offline"));
    inc.dust = 0;
    inc.runTotalDust = 0;
    inc.nodes = {};
    if (keepDmBoost > 0) inc.nodes.n_dm_boost = keepDmBoost;
    if (keepOffline > 0) inc.nodes.n_offline = keepOffline;
    inc.zone = keepDmBoost > 0 ? Math.min(2, inc.zone) : 1;
    inc.trialStars = (inc.trialStars || 0) + 4;
    host.saveProgress(true);
    host.AudioBus.play("win");
    host.setFlash(1, "192,132,252");
    host.setScreenShake(9);
    showToast("☄ +" + gain + " 🟣暗物质 · +4 ★");
    return true;
  }

  /* ============ 采矿局内引擎 ============ */

  function makeCellObj(val, kind) {
    return { v: val, k: kind || "normal" };
  }

  function discoverTier(val) {
    var inc = getInc();
    if (!inc.discoveredTiers) inc.discoveredTiers = {};
    var key = String(Math.min(4096, val));
    if (!inc.discoveredTiers[key]) {
      inc.discoveredTiers[key] = 1;
      for (var i = 0; i < ATLAS_TIERS.length; i++) {
        if (ATLAS_TIERS[i].v === Math.min(4096, val)) {
          showToast("📖 解锁 " + ATLAS_TIERS[i].name + " (+15%)");
          break;
        }
      }
    }
  }

  function pickSpawnKind(forceSpecial) {
    var pool = [];
    if (nodeLv("n_pulse") > 0) pool.push({ k: "pulse", w: 14 + nodeLv("n_pulse") * 5 });
    if (nodeLv("n_magnet") > 0) pool.push({ k: "magnet", w: 12 + nodeLv("n_magnet") * 4 });
    if (nodeLv("n_nova") > 0) pool.push({ k: "nova", w: 12 + nodeLv("n_nova") * 4 });
    if (hasBp("bp_wild")) pool.push({ k: "wild", w: 16 });
    if (hasBp("bp_blackhole")) pool.push({ k: "blackhole", w: 12 });

    if (!pool.length) return "normal";
    var totalW = 0;
    for (var i = 0; i < pool.length; i++) totalW += pool[i].w;
    if (!forceSpecial && Math.random() * 100 > Math.min(60, totalW)) return "normal";
    var r = Math.random() * totalW;
    for (var j = 0; j < pool.length; j++) {
      r -= pool[j].w;
      if (r <= 0) return pool[j].k;
    }
    return pool[0].k;
  }

  function baseSpawnVal() {
    var lv = nodeLv("n_base_val");
    var z = run ? run.zone.id : 1;
    var p = Math.min(8, 1 + lv + (z - 1));
    return Math.pow(2, p);
  }

  function emptyCellsOf(grid, cols, rows) {
    var out = [];
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        if (grid[y][x] === INC_EMPTY) out.push({ x: x, y: y });
      }
    }
    return out;
  }

  function spawnPlanetsOnRun(count, forceSpecial, forceVal) {
    if (!run) return 0;
    var placed = 0;
    var bv = forceVal || baseSpawnVal();
    for (var n = 0; n < count; n++) {
      var empties = emptyCellsOf(run.grid, run.cols, run.rows);
      if (!empties.length) break;
      var pick = empties[Math.floor(Math.random() * empties.length)];
      var v = forceVal || (Math.random() < 0.28 ? bv * 2 : bv);
      var k = pickSpawnKind(!!forceSpecial);
      run.grid[pick.y][pick.x] = makeCellObj(v, k);
      discoverTier(v);
      placed++;
    }
    return placed;
  }

  function launchBoltToBoss(gx, gy, col) {
    var sc = cellCenter(gx, gy);
    bolts.push({ sx: sc.x, sy: sc.y, tx: UI.boss.cx, ty: UI.boss.cy, col: col || "#FDE047", t: 0, max: 0.24, r: 5 });
  }

  function launchDustOrbs(fx, fy, count) {
    var n = Math.max(2, Math.min(7, count || 4));
    for (var i = 0; i < n; i++) {
      dustOrbs.push({
        sx: fx + (Math.random() - 0.5) * 18,
        sy: fy + (Math.random() - 0.5) * 18,
        tx: UI.walletPos.x,
        ty: UI.walletPos.y,
        cx: fx + (Math.random() - 0.5) * 90,
        cy: Math.min(fy, UI.walletPos.y) + 40 + Math.random() * 50,
        t: -i * 0.03,
        max: 0.42 + Math.random() * 0.14
      });
    }
  }

  function startMiningRun(zoneId) {
    var inc = getInc();
    if (zoneId) inc.zone = zoneId;
    var z = getZoneCfg(inc.zone);
    inc.zone = z.id;
    inc.lastOnlineAt = Date.now();
    checkOfflineEarnings();

    var cols = z.cols, rows = z.rows;
    var grid = [];
    for (var y = 0; y < rows; y++) {
      var row = [];
      for (var x = 0; x < cols; x++) row.push(INC_EMPTY);
      grid.push(row);
    }

    var cx = Math.floor(cols / 2);
    var cy = Math.floor(rows / 2);
    if (cols === 4) { cx = 2; cy = 1; }
    grid[cy][cx] = INC_CORE;

    var maxFuel = 10 + nodeLv("n_fuel1") * 2;
    var prismStock = (nodeLv("n_prism_mul") > 0 ? 1 : 0) + (hasBp("bp_prism_slot") ? 1 : 0);
    var prismMul = 1.6 + nodeLv("n_prism_mul") * 0.45;
    var feverDur = 2 + nodeLv("n_fever");
    var feverMul = 3 + nodeLv("n_fever");
    var isFirstRun = (inc.runs || 0) === 0 && z.id === 1;

    run = {
      zone: z,
      cols: cols,
      rows: rows,
      grid: grid,
      core: { x: cx, y: cy, lv: 1, hp: z.coreHpBase, maxHp: z.coreHpBase, hpTrail: z.coreHpBase, shake: 0, flash: 0 },
      fuel: maxFuel,
      maxFuel: maxFuel,
      moves: 0,
      feverLeft: 0,
      feverDur: feverDur,
      feverMul: feverMul,
      prismMul: prismMul,
      prismStock: prismStock,
      placePrismMode: false,
      bhMul: 1,
      bhEaten: 0,
      comboBonusMul: 1,
      coreDmgDraftMul: 1,
      maxCombo: 0,
      totalBounces: 0,
      coresBroken: 0,
      dustEarned: 0,
      crunchBonus: 0,
      finalDust: 0,
      overdriveUsed: false,
      overdriveActive: false,
      overdriveHit: false,
      pendingDraft: null,
      pendingOverdrive: false,
      phase: "play",
      crunchT: 0,
      crunchItems: [],
      selected: null,
      isFirstRun: isFirstRun,
      guideStep: isFirstRun ? 1 : 0, // 1=右划合4撞核, 2=上划合8击破, 3=合⚡体验全屏闪电
      bannerT: 0,
      bannerTxt: "",
      bannerCol: "#FDE047"
    };

    var bv = baseSpawnVal();
    if (isFirstRun) {
      // 精心编排的 10 秒 2 步破核开局：
      // 第 1 步：(0,1) 右划 → 2+2=4 撞 (2,1) 靶心，扣 13 血（18→5），裂纹爆发！
      // 第 2 步：(1,2) 上划 → 4+4=8，能量光束直轰 Boss → 击破 Lv.1！空投免费 ⚡脉冲星！
      grid[1][0] = makeCellObj(2, "normal");
      grid[1][1] = makeCellObj(2, "normal");
      grid[2][1] = makeCellObj(4, "normal");
      grid[0][3] = INC_ORE;
      grid[2][3] = INC_ORE;
      grid[3][2] = INC_PRISM_S;
    } else {
      var presetPrisms = [
        { x: Math.max(0, cx - 1), y: Math.max(0, cy - 1), code: INC_PRISM_S },
        { x: Math.min(cols - 1, cx + 1), y: Math.min(rows - 1, cy + 1), code: INC_PRISM_B },
        { x: 0, y: rows - 1, code: INC_PRISM_S }
      ];
      for (var pi = 0; pi < z.initPrisms && pi < presetPrisms.length; pi++) {
        var pp = presetPrisms[pi];
        if (grid[pp.y][pp.x] === INC_EMPTY) grid[pp.y][pp.x] = pp.code;
      }
      var orePos = [
        { x: cols - 1, y: 0 }, { x: 0, y: rows - 1 },
        { x: cols - 1, y: rows - 1 }, { x: 0, y: 0 }
      ];
      for (var oi = 0; oi < z.initOres && oi < orePos.length; oi++) {
        var op = orePos[oi];
        if (grid[op.y][op.x] === INC_EMPTY) grid[op.y][op.x] = INC_ORE;
      }
      if (cx - 1 >= 0 && grid[cy][cx - 1] === INC_EMPTY) grid[cy][cx - 1] = makeCellObj(bv, "normal");
      if (cx - 2 >= 0 && grid[cy][cx - 2] === INC_EMPTY) grid[cy][cx - 2] = makeCellObj(bv, "normal");
      if (cy - 1 >= 0 && grid[cy - 1][cx] === INC_EMPTY) {
        grid[cy - 1][cx] = makeCellObj(bv * 2, nodeLv("n_dm_boost") > 0 ? "pulse" : pickSpawnKind(false));
      }
      spawnPlanetsOnRun(cols >= 5 ? 4 : 2, false);
    }

    if (hasBp("bp_core_crack")) {
      var preDmg = Math.max(2, Math.round(run.core.maxHp * 0.25));
      run.core.hp = Math.max(1, run.core.hp - preDmg);
      run.core.shake = 0.25;
      run.core.flash = 0.2;
    }

    runAnim = null;
    beams = [];
    rings = [];
    bolts = [];
    dustOrbs = [];
    incDrag = null;
    incPreview = null;
    atlasOpen = false;
    updateLayout();
    host.setScene("inc_game");
    host.wakeLoop(1200);
    return run;
  }

  function cellCenter(gx, gy) {
    var b = UI.board;
    return {
      x: b.x + b.offX + gx * b.cell + b.cell / 2,
      y: b.y + b.offY + gy * b.cell + b.cell / 2
    };
  }

  function hitBoardCell(px, py) {
    if (!run) return null;
    var b = UI.board;
    var gx = Math.floor((px - b.x - b.offX) / b.cell);
    var gy = Math.floor((py - b.y - b.offY) / b.cell);
    if (gx >= 0 && gx < run.cols && gy >= 0 && gy < run.rows) return { x: gx, y: gy };
    return null;
  }

  function isPlanet(cell) {
    return !!(cell && typeof cell === "object" && cell.v > 0);
  }

  function canMergePlanets(a, b) {
    if (!isPlanet(a) || !isPlanet(b)) return false;
    if (a.k === "blackhole" || b.k === "blackhole") return true;
    if (a.k === "wild" || b.k === "wild") return true;
    return a.v === b.v;
  }

  function refractDir(dir, prismCode) {
    if (prismCode === INC_PRISM_S) {
      if (dir === "right") return "up";
      if (dir === "up") return "right";
      if (dir === "left") return "down";
      if (dir === "down") return "left";
    } else if (prismCode === INC_PRISM_B) {
      if (dir === "right") return "down";
      if (dir === "down") return "right";
      if (dir === "left") return "up";
      if (dir === "up") return "left";
    }
    return dir;
  }

  function oppositeDir(dir) {
    if (dir === "up") return "down";
    if (dir === "down") return "up";
    if (dir === "left") return "right";
    return "left";
  }

  function previewSlide(sx, sy, dirName) {
    if (!run || !isPlanet(run.grid[sy][sx])) return null;
    var x = sx, y = sy, dir = dirName;
    var cur = { v: run.grid[sy][sx].v, k: run.grid[sy][sx].k };
    var path = [{ x: x, y: y }];
    var bounces = 0, merges = 0, hitCore = false, hitOres = 0, wrapped = false;
    var reboundUsed = false;
    var canRebound = nodeLv("n_rebound") > 0;
    var wrap = !!run.zone.wrap;
    var seen = {};
    var steps = 0;

    while (steps < 28) {
      steps++;
      var d = DIRS[dir];
      var nx = x + d.dx, ny = y + d.dy;
      var didWrap = false;
      if (nx < 0 || nx >= run.cols || ny < 0 || ny >= run.rows) {
        if (wrap) {
          nx = (nx + run.cols) % run.cols;
          ny = (ny + run.rows) % run.rows;
          didWrap = true;
        } else if (canRebound && !reboundUsed && path.length > 1) {
          reboundUsed = true;
          dir = oppositeDir(dir);
          continue;
        } else {
          break;
        }
      }
      var stateK = nx + "," + ny + "," + dir + "," + cur.v;
      if (seen[stateK]) break;
      seen[stateK] = 1;

      var target = run.grid[ny][nx];
      if (nx === sx && ny === sy && path.length > 1) target = INC_EMPTY;

      if (target === INC_EMPTY) {
        x = nx; y = ny;
        if (didWrap) wrapped = true;
        path.push({ x: x, y: y, wrap: didWrap });
      } else if (target === INC_PRISM_S || target === INC_PRISM_B) {
        var ndir = refractDir(dir, target);
        var nd = DIRS[ndir];
        var ex = nx + nd.dx, ey = ny + nd.dy;
        if (wrap) { ex = (ex + run.cols) % run.cols; ey = (ey + run.rows) % run.rows; }
        if (ex < 0 || ex >= run.cols || ey < 0 || ey >= run.rows) break;
        var exitCell = run.grid[ey][ex];
        if (exitCell === INC_CORE || exitCell === INC_ORE || exitCell === INC_EMPTY || canMergePlanets(cur, exitCell) || exitCell === INC_PRISM_S || exitCell === INC_PRISM_B) {
          path.push({ x: nx, y: ny });
          x = nx; y = ny; dir = ndir; bounces++;
          continue;
        }
        break;
      } else if (target === INC_ORE) {
        hitOres++;
        x = nx; y = ny;
        path.push({ x: x, y: y });
      } else if (target === INC_CORE) {
        hitCore = true;
        path.push({ x: nx, y: ny, coreHit: true });
        break;
      } else if (isPlanet(target) && canMergePlanets(cur, target)) {
        merges++;
        cur.v = cur.k === "blackhole" ? Math.max(cur.v, target.v) : Math.max(cur.v, target.v) * 2;
        x = nx; y = ny;
        path.push({ x: x, y: y });
      } else {
        break;
      }
    }

    if (path.length <= 1 && !hitCore) return null;
    return { sx: sx, sy: sy, dir: dirName, path: path, bounces: bounces, merges: merges, hitCore: hitCore, hitOres: hitOres, wrapped: wrapped };
  }

  function addRunDust(rawAmount, fx, fy, label, col) {
    if (!run || rawAmount <= 0) return 0;
    var m = getMultipliers();
    var feverM = run.feverLeft > 0 ? run.feverMul : 1;
    var total = Math.max(1, Math.round(rawAmount * run.bhMul * feverM * m.total));
    run.dustEarned += total;
    if (fx != null && fy != null) {
      host.spawnFloat(fx, fy, (label ? label + " " : "+") + fmtNum(total) + "✦", col || "#FDE047", total >= 400 ? 15.5 : 13);
      launchDustOrbs(fx, fy, total >= 200 ? 5 : 3);
    }
    return total;
  }

  function damageCore(rawDmg, srcLabel, srcGx, srcGy) {
    if (!run || rawDmg <= 0) return 0;
    var coreTechMul = 1 + nodeLv("n_core_loot") * 0.45;
    var dmg = Math.max(1, Math.round(rawDmg * coreTechMul * run.coreDmgDraftMul));
    run.core.hp -= dmg;
    run.core.shake = 0.28;
    run.core.flash = 0.16;

    if (srcGx != null && srcGy != null) launchBoltToBoss(srcGx, srcGy, "#FDE047");
    host.spawnBurst(UI.boss.cx, UI.boss.cy, "#FBBF24", 12, 130);
    host.spawnFloat(UI.boss.cx + 28, UI.boss.cy - 14, (srcLabel ? srcLabel + " -" : "-") + fmtNum(dmg), "#FEF08A", dmg >= 15 ? 16 : 13.5);
    addRunDust(dmg * 1.4 * run.zone.dustBase, UI.boss.cx, UI.boss.cy + 14, "+", "#FBBF24");

    if (run.core.hp <= 0) {
      var brokenLv = run.core.lv;
      run.coresBroken++;
      getInc().coreKills = (getInc().coreKills || 0) + 1;
      var lootBase = run.zone.dustBase * 52 * Math.pow(2.15, brokenLv - 1) * coreTechMul;
      addRunDust(lootBase, UI.boss.cx, UI.boss.cy, "💥 +", "#FDE047");
      rings.push({ x: UI.boss.cx, y: UI.boss.cy, r: 12, maxR: 130, col: "#FDE047", t: 0, max: 0.55 });
      host.spawnBurst(UI.boss.cx, UI.boss.cy, "#FDE047", 26, 210);
      host.spawnBurst(UI.boss.cx, UI.boss.cy, "#FFFFFF", 10, 145);
      host.setHitstop(0.058);
      host.setScreenShake(9.5);
      host.setFlash(0.95, "253,224,71");
      host.AudioBus.play("shatter", { x: run.core.x });
      host.AudioBus.play("superchain", { delay: 0.05 });

      run.feverLeft = Math.max(run.feverLeft, run.feverDur);
      run.bannerTxt = "💥 星核 Lv." + brokenLv + " 击破！狂热 ×" + run.feverMul;
      run.bannerCol = "#FDE047";
      run.bannerT = 1.8;

      if (brokenLv >= 2) {
        getInc().trialStars = (getInc().trialStars || 0) + 1;
        host.spawnFloat(UI.boss.cx + 60, UI.boss.cy + 18, "+1 ★", "#FDE047", 14);
      }

      // 升阶重生星核
      run.core.lv = brokenLv + 1;
      run.core.maxHp = Math.round(run.zone.coreHpBase * Math.pow(run.zone.coreHpMul, run.core.lv - 1));
      run.core.hp = run.core.maxHp;
      run.core.hpTrail = run.core.maxHp;

      // 首局首次破核：直接送 1 对免费 ⚡ 脉冲星在棋盘上，立刻体验全屏十字闪电！
      if (run.isFirstRun && brokenLv === 1) {
        var emp = emptyCellsOf(run.grid, run.cols, run.rows);
        if (emp.length >= 2) {
          // 优先放在相邻格，确保一步就能合出闪电
          var placedPair = false;
          for (var py = 0; py < run.rows && !placedPair; py++) {
            for (var px = 0; px < run.cols - 1 && !placedPair; px++) {
              if (run.grid[py][px] === INC_EMPTY && run.grid[py][px + 1] === INC_EMPTY) {
                run.grid[py][px] = makeCellObj(4, "pulse");
                run.grid[py][px + 1] = makeCellObj(4, "normal");
                run.guideStep = 3;
                placedPair = true;
              }
            }
          }
          if (!placedPair) {
            run.grid[emp[0].y][emp[0].x] = makeCellObj(4, "pulse");
            run.grid[emp[1].y][emp[1].x] = makeCellObj(4, "normal");
          }
        }
      }

      // 弹出 3 选 1 局内强化卡
      var pool = DRAFT_CARDS.slice();
      var picks = [];
      for (var k = 0; k < 3 && pool.length; k++) {
        picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      run.pendingDraft = picks;
    }
    return dmg;
  }

  function shatterOreAt(ox, oy, mult) {
    if (!run || run.grid[oy][ox] !== INC_ORE) return;
    run.grid[oy][ox] = INC_EMPTY;
    var oc = cellCenter(ox, oy);
    host.spawnBurst(oc.x, oc.y, "#FBBF24", 14, 150);
    host.AudioBus.play("shatter", { x: ox });
    addRunDust(run.zone.dustBase * 14 * (mult || 1), oc.x, oc.y - 10, "碎矿 +", "#FBBF24");
  }

  function triggerPulseCross(px, py, val, bonusMul) {
    var pc = cellCenter(px, py);
    var b = UI.board;
    var mul = (bonusMul || 1) * (1 + nodeLv("n_pulse") * 0.35);
    beams.push({ x1: b.x, y1: pc.y, x2: b.x + b.size, y2: pc.y, col: "#38BDF8", t: 0, max: 0.42, w: bonusMul > 1 ? 9 : 5 });
    beams.push({ x1: pc.x, y1: b.y, x2: pc.x, y2: b.y + b.size, col: "#38BDF8", t: 0, max: 0.42, w: bonusMul > 1 ? 9 : 5 });
    host.AudioBus.play("boost", { x: px });
    host.setScreenShake(6);
    for (var x = 0; x < run.cols; x++) {
      if (x === px) continue;
      var c = run.grid[py][x];
      if (c === INC_ORE) shatterOreAt(x, py, 1.5 * mul);
      else if (isPlanet(c)) {
        c.v = Math.min(8192, c.v * 2);
        discoverTier(c.v);
        var tc = cellCenter(x, py);
        host.spawnBurst(tc.x, tc.y, "#38BDF8", 6, 85);
      }
    }
    for (var y = 0; y < run.rows; y++) {
      if (y === py) continue;
      var c2 = run.grid[y][px];
      if (c2 === INC_ORE) shatterOreAt(px, y, 1.5 * mul);
      else if (isPlanet(c2)) {
        c2.v = Math.min(8192, c2.v * 2);
        discoverTier(c2.v);
        var tc2 = cellCenter(px, y);
        host.spawnBurst(tc2.x, tc2.y, "#38BDF8", 6, 85);
      }
    }
    damageCore(val * 1.5 * mul, bonusMul > 1 ? "⚡💥核爆" : "⚡电击", px, py);
    addRunDust(val * 2.5 * mul * run.zone.dustBase, pc.x, pc.y - 18, bonusMul > 1 ? "⚡💥核爆 +" : "⚡闪电 +", "#38BDF8");
  }

  function triggerNovaBlast(nx, ny, val, bonusMul) {
    var nc = cellCenter(nx, ny);
    var mul = (bonusMul || 1) * (1 + nodeLv("n_nova") * 0.35);
    rings.push({ x: nc.x, y: nc.y, r: 8, maxR: UI.board.cell * 1.85, col: "#FB923C", t: 0, max: 0.45 });
    host.spawnBurst(nc.x, nc.y, "#FB923C", 20, 175);
    host.AudioBus.play("shockwave", { x: nx });
    host.setScreenShake(7);
    var dustSum = val * 3;
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        var tx = nx + dx, ty = ny + dy;
        if (tx < 0 || tx >= run.cols || ty < 0 || ty >= run.rows) continue;
        var c = run.grid[ty][tx];
        if (c === INC_ORE) shatterOreAt(tx, ty, 2 * mul);
        else if (isPlanet(c)) dustSum += c.v * 1.5;
      }
    }
    damageCore(val * 2.2 * mul, "💣核爆", nx, ny);
    addRunDust(dustSum * mul * run.zone.dustBase, nc.x, nc.y - 14, "💣爆矿 +", "#FB923C");
  }

  function triggerMagnetPull(mx, my) {
    var mc = cellCenter(mx, my);
    rings.push({ x: mc.x, y: mc.y, r: UI.board.cell * 1.6, maxR: 8, col: "#34D399", t: 0, max: 0.38 });
    var pulled = 0;
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) continue;
        var sx = mx + dx, sy = my + dy;
        if (sx < 0 || sx >= run.cols || sy < 0 || sy >= run.rows) continue;
        if (!isPlanet(run.grid[sy][sx])) continue;
        var tx = sx - Math.sign(dx), ty = sy - Math.sign(dy);
        if (tx >= 0 && tx < run.cols && ty >= 0 && ty < run.rows && run.grid[ty][tx] === INC_EMPTY) {
          run.grid[ty][tx] = run.grid[sy][sx];
          run.grid[sy][sx] = INC_EMPTY;
          var sc = cellCenter(sx, sy), tc = cellCenter(tx, ty);
          beams.push({ x1: sc.x, y1: sc.y, x2: tc.x, y2: tc.y, col: "#34D399", t: 0, max: 0.3, w: 2.5 });
          pulled++;
        }
      }
    }
    if (pulled > 0) {
      host.AudioBus.play("portal", { x: mx, toX: mx });
      host.spawnFloat(mc.x, mc.y - 18, "🧲 吸附 " + pulled, "#34D399", 13);
    }
  }

  function triggerSingularityVortex(bx, by) {
    var bc = cellCenter(bx, by);
    rings.push({ x: bc.x, y: bc.y, r: UI.board.size * 0.45, maxR: 10, col: "#C084FC", t: 0, max: 0.5 });
    var eatenVal = 0, cnt = 0;
    for (var y = 0; y < run.rows; y++) {
      for (var x = 0; x < run.cols; x++) {
        if (x === bx && y === by) continue;
        var c = run.grid[y][x];
        if (isPlanet(c) && c.k !== "blackhole" && cnt < 4) {
          eatenVal += c.v;
          cnt++;
          var sc = cellCenter(x, y);
          beams.push({ x1: sc.x, y1: sc.y, x2: bc.x, y2: bc.y, col: "#C084FC", t: 0, max: 0.4, w: 4 });
          run.grid[y][x] = INC_EMPTY;
        }
      }
    }
    if (cnt > 0) {
      run.bhEaten += cnt;
      run.bhMul = +(run.bhMul + cnt * 0.35).toFixed(2);
      addRunDust(eatenVal * 6 * run.zone.dustBase, bc.x, bc.y - 22, "🕳吸尘 +", "#C084FC");
      damageCore(eatenVal * 1.8, "🕳奇点", bx, by);
      host.setScreenShake(8);
    }
  }

  function fireOrbitalCannons() {
    var shots = nodeLv("n_cannon") + (hasBp("bp_auto_cannon") ? 1 : 0);
    if (shots <= 0 || !run) return;
    var b = UI.board;
    for (var s = 0; s < shots; s++) {
      var target = null;
      for (var y = 0; y < run.rows && !target; y++) {
        for (var x = 0; x < run.cols && !target; x++) {
          if (run.grid[y][x] === INC_ORE) target = { x: x, y: y, ore: true };
        }
      }
      var fromX = (s % 2 === 0) ? b.x : (b.x + b.size);
      var fromY = b.y - 8;
      if (target) {
        var tc = cellCenter(target.x, target.y);
        beams.push({ x1: fromX, y1: fromY, x2: tc.x, y2: tc.y, col: "#FB923C", t: 0, max: 0.34, w: 3.5 });
        shatterOreAt(target.x, target.y, 1.4);
      } else {
        beams.push({ x1: fromX, y1: fromY, x2: UI.boss.cx, y2: UI.boss.cy, col: "#FB923C", t: 0, max: 0.34, w: 3.5 });
        damageCore(baseSpawnVal() * (2 + nodeLv("n_cannon")), "🛰炮击");
      }
    }
  }

  function executeMove(sx, sy, dirName) {
    if (!run || run.phase !== "play" || runAnim) return false;
    var startObj = run.grid[sy][sx];
    if (!isPlanet(startObj)) return false;
    var prevCheck = previewSlide(sx, sy, dirName);
    if (!prevCheck) return false;

    var cur = { v: startObj.v, k: startObj.k };
    run.grid[sy][sx] = INC_EMPTY;

    var x = sx, y = sy, dir = dirName;
    var path = [{ x: x, y: y }];
    var bounces = 0, merges = 0, wraps = 0;
    var reboundUsed = false;
    var canRebound = nodeLv("n_rebound") > 0;
    var wrap = !!run.zone.wrap;
    var seen = {};
    var splitTriggered = false;
    var pulseAt = null, novaAt = null, magnetAt = null, bhVortexAt = null;
    var steps = 0;

    while (steps < 30) {
      steps++;
      var d = DIRS[dir];
      var nx = x + d.dx, ny = y + d.dy;
      var didWrap = false;
      if (nx < 0 || nx >= run.cols || ny < 0 || ny >= run.rows) {
        if (wrap) {
          nx = (nx + run.cols) % run.cols;
          ny = (ny + run.rows) % run.rows;
          didWrap = true; wraps++;
        } else if (canRebound && !reboundUsed && path.length > 1) {
          reboundUsed = true;
          dir = oppositeDir(dir);
          var wc = cellCenter(x, y);
          host.spawnFloat(wc.x, wc.y - 12, "↩ 折返!", "#F472B6", 12.5);
          host.AudioBus.play("bounce", { idx: bounces, x: x });
          continue;
        } else {
          break;
        }
      }
      var sk = nx + "," + ny + "," + dir + "," + cur.v;
      if (seen[sk]) break;
      seen[sk] = 1;

      var cell = run.grid[ny][nx];
      if (cell === INC_EMPTY) {
        x = nx; y = ny;
        path.push({ x: x, y: y, wrap: didWrap });
      } else if (cell === INC_PRISM_S || cell === INC_PRISM_B) {
        var ndir = refractDir(dir, cell);
        var nd = DIRS[ndir];
        var ex = nx + nd.dx, ey = ny + nd.dy;
        if (wrap) { ex = (ex + run.cols) % run.cols; ey = (ey + run.rows) % run.rows; }
        if (ex < 0 || ex >= run.cols || ey < 0 || ey >= run.rows) break;
        var ecell = run.grid[ey][ex];
        if (ecell === INC_CORE || ecell === INC_ORE || ecell === INC_EMPTY || canMergePlanets(cur, ecell) || ecell === INC_PRISM_S || ecell === INC_PRISM_B) {
          x = nx; y = ny; dir = ndir; bounces++;
          run.totalBounces++;
          path.push({ x: x, y: y });
          var prc = cellCenter(nx, ny);
          host.spawnBurst(prc.x, prc.y, "#E879F9", 10, 120);
          host.AudioBus.play("bounce", { idx: bounces - 1, x: nx });

          if (nodeLv("n_prism_split") > 0 && !splitTriggered && Math.random() < 0.55) {
            splitTriggered = true;
            var rdir = oppositeDir(ndir);
            var rd = DIRS[rdir];
            var gx = nx + rd.dx, gy = ny + rd.dy;
            var endX = nx, endY = ny;
            while (gx >= 0 && gx < run.cols && gy >= 0 && gy < run.rows) {
              endX = gx; endY = gy;
              var gc = run.grid[gy][gx];
              if (gc === INC_ORE) shatterOreAt(gx, gy, 1.8);
              else if (gc === INC_CORE) { damageCore(cur.v * run.prismMul, "🔱分光", gx, gy); break; }
              gx += rd.dx; gy += rd.dy;
            }
            var ec = cellCenter(endX, endY);
            beams.push({ x1: prc.x, y1: prc.y, x2: ec.x, y2: ec.y, col: "#E879F9", t: 0, max: 0.42, w: 4 });
            addRunDust(cur.v * 3 * run.prismMul * run.zone.dustBase, prc.x, prc.y - 16, "🔱分光 +", "#E879F9");
          }
          continue;
        }
        break;
      } else if (cell === INC_ORE) {
        var oreMul = Math.pow(run.prismMul, bounces) * Math.pow(2, wraps);
        shatterOreAt(nx, ny, oreMul);
        x = nx; y = ny;
        path.push({ x: x, y: y });
      } else if (cell === INC_CORE) {
        // 撞击棋盘靶心：2.2× 暴击重创顶部巨型星核！
        var coreMul = 2.2 * (1 + merges * 0.7) * Math.pow(run.prismMul, bounces) * Math.pow(2, wraps);
        damageCore(cur.v * coreMul, bounces > 0 ? "💎折光暴击" : "🎯暴击", nx, ny);
        path.push({ x: nx, y: ny });
        path.push({ x: x, y: y });
        if (cur.k === "nova") novaAt = { x: x, y: y, v: cur.v, mul: 1 };
        break;
      } else if (isPlanet(cell) && canMergePlanets(cur, cell)) {
        merges++;
        var aK = cur.k, bK = cell.k;
        var mergedKind = "normal";

        if (aK === "blackhole" || bK === "blackhole") {
          mergedKind = "blackhole";
          var eatenV = (aK === "blackhole") ? cell.v : cur.v;
          cur.v = Math.max(cur.v, cell.v);
          run.bhEaten++;
          run.bhMul = +(run.bhMul + 0.35).toFixed(2);
          var bhc = cellCenter(nx, ny);
          addRunDust(eatenV * 4 * run.zone.dustBase, bhc.x, bhc.y - 14, "🕳×" + run.bhMul, "#C084FC");
          if (aK === "magnet" || bK === "magnet") bhVortexAt = { x: nx, y: ny };
        } else {
          cur.v = Math.max(cur.v, cell.v) * 2;
          discoverTier(cur.v);
          if ((aK === "pulse" && bK === "nova") || (aK === "nova" && bK === "pulse")) {
            mergedKind = "pulse";
            pulseAt = { x: nx, y: ny, v: cur.v, mul: 3 };
            novaAt = { x: nx, y: ny, v: cur.v, mul: 2 };
          } else if (aK === "wild" || bK === "wild") {
            mergedKind = (aK !== "wild" && aK !== "normal") ? aK : ((bK !== "wild" && bK !== "normal") ? bK : "wild");
            if (mergedKind === "pulse") pulseAt = { x: nx, y: ny, v: cur.v, mul: 1.5 };
            if (mergedKind === "nova") novaAt = { x: nx, y: ny, v: cur.v, mul: 1.5 };
          } else {
            mergedKind = (aK !== "normal") ? aK : bK;
            if (mergedKind === "pulse") pulseAt = { x: nx, y: ny, v: cur.v, mul: 1 };
            if (mergedKind === "nova") novaAt = { x: nx, y: ny, v: cur.v, mul: 1 };
          }
        }
        cur.k = mergedKind;
        run.grid[ny][nx] = INC_EMPTY;
        x = nx; y = ny;
        path.push({ x: x, y: y });

        var mc = cellCenter(nx, ny);
        var comboM = Math.pow(2, merges - 1) * run.comboBonusMul;
        var bounceM = Math.pow(run.prismMul, bounces) * Math.pow(2, wraps);
        addRunDust(cur.v * 3.2 * comboM * bounceM * run.zone.dustBase, mc.x, mc.y - 10, merges >= 2 ? (merges + "连 +") : "+", "#5EF2FF");
        // 每次合并都会向顶部巨型星核发射能量光束造成伤害！让每一步都直连胜利目标
        damageCore(cur.v * 0.9 * comboM * bounceM, merges >= 2 ? (merges + "连轰") : "", nx, ny);
        host.spawnBurst(mc.x, mc.y, host.tileStyle(cur.v).s, 10 + Math.min(10, merges * 3), 120 + merges * 22);
        host.AudioBus.play("merge", { comboIdx: merges - 1, level: cur.v, x: nx });
      } else {
        break;
      }
    }

    if (run.grid[y][x] === INC_EMPTY) {
      run.grid[y][x] = cur;
    } else {
      for (var pi2 = path.length - 1; pi2 >= 0; pi2--) {
        var pt = path[pi2];
        if (run.grid[pt.y][pt.x] === INC_EMPTY) { x = pt.x; y = pt.y; run.grid[y][x] = cur; break; }
      }
    }

    if (cur.k === "magnet") magnetAt = { x: x, y: y };
    if (pulseAt) triggerPulseCross(pulseAt.x, pulseAt.y, pulseAt.v, pulseAt.mul);
    if (novaAt) triggerNovaBlast(novaAt.x, novaAt.y, novaAt.v, novaAt.mul);
    if (bhVortexAt) triggerSingularityVortex(bhVortexAt.x, bhVortexAt.y);
    if (magnetAt) triggerMagnetPull(magnetAt.x, magnetAt.y);

    var shockNeed = (nodeLv("n_shock1") > 0 || run.feverLeft > 0) ? 1 : 2;
    if (merges >= shockNeed) {
      var sc = cellCenter(x, y);
      rings.push({ x: sc.x, y: sc.y, r: 8, maxR: UI.board.cell * 1.45, col: "#FB923C", t: 0, max: 0.42 });
      host.AudioBus.play("shockwave", { x: x });
      var dirs4 = [[0,-1],[1,0],[0,1],[-1,0]];
      for (var di = 0; di < 4; di++) {
        var ax = x + dirs4[di][0], ay = y + dirs4[di][1];
        if (ax < 0 || ax >= run.cols || ay < 0 || ay >= run.rows) continue;
        if (run.grid[ay][ax] === INC_ORE) shatterOreAt(ax, ay, 1.5);
        else if (run.grid[ay][ax] === INC_CORE) damageCore(cur.v * 1.2, "💥震荡", ax, ay);
      }
    }

    if (merges >= 3) {
      run.feverLeft = Math.max(run.feverLeft, run.feverDur);
      host.setHitstop(0.04);
      host.setScreenShake(6.5);
      host.AudioBus.play("superchain", { delay: 0.03 });
    }

    if (merges > run.maxCombo) run.maxCombo = merges;
    if (run.overdriveActive && (merges >= 3 || run.pendingDraft)) run.overdriveHit = true;

    // 推进新手引导步骤
    if (run.guideStep === 1) run.guideStep = run.coresBroken > 0 ? 3 : 2;
    else if (run.guideStep === 2) run.guideStep = run.coresBroken > 0 ? 3 : 0;
    else if (run.guideStep === 3 && pulseAt) run.guideStep = 0;

    fireOrbitalCannons();

    run.moves++;
    var prof = host.getProgress().profile;
    if (prof) {
      prof.totalMoves = (prof.totalMoves || 0) + 1;
      prof.totalMerges = (prof.totalMerges || 0) + merges;
    }

    if (run.feverLeft > 0) run.feverLeft--;
    else run.fuel = Math.max(0, run.fuel - 1);

    // 补球（首局第 1 步不干扰预设的 4+4 破核连招）
    var emptyCnt = emptyCellsOf(run.grid, run.cols, run.rows).length;
    if (!(run.isFirstRun && run.moves === 1)) {
      if (emptyCnt >= 2) spawnPlanetsOnRun(emptyCnt >= 6 ? 2 : 1, false);
    }
    if (run.moves % 3 === 0) {
      var emp2 = emptyCellsOf(run.grid, run.cols, run.rows);
      if (emp2.length >= 3) {
        var op = emp2[Math.floor(Math.random() * emp2.length)];
        run.grid[op.y][op.x] = INC_ORE;
      }
    }

    runAnim = { path: path, tile: { v: cur.v, k: cur.k }, t: 0, dur: Math.min(0.22, 0.08 + path.length * 0.025) };
    run.selected = null;
    incPreview = null;

    if (run.pendingDraft) {
      run.phase = "draft";
    } else if (run.fuel <= 0 && run.feverLeft <= 0) {
      handleFuelDepleted();
    }

    host.wakeLoop(1200);
    return true;
  }

  function pickDraftCard(cardId) {
    if (!run || run.phase !== "draft" || !run.pendingDraft) return false;
    if (cardId === "d_prism2") {
      run.prismMul = +(run.prismMul * 1.8).toFixed(2);
      run.prismStock += 1;
      showToast("💎 折光 ×" + run.prismMul + " · 棱镜+1");
    } else if (cardId === "d_fuel3") {
      run.fuel += 3;
      run.comboBonusMul *= 2;
      showToast("⛽ 步数 +3 · 连合×2");
    } else if (cardId === "d_double") {
      for (var y = 0; y < run.rows; y++) {
        for (var x = 0; x < run.cols; x++) {
          if (isPlanet(run.grid[y][x])) {
            run.grid[y][x].v = Math.min(8192, run.grid[y][x].v * 2);
            discoverTier(run.grid[y][x].v);
          }
        }
      }
      showToast("⚡ 全场星球 ×2");
    } else if (cardId === "d_special") {
      spawnPlanetsOnRun(2, true, baseSpawnVal() * 2);
      showToast("💣 空降 2 颗异能星");
    } else if (cardId === "d_ore") {
      run.coreDmgDraftMul = +(run.coreDmgDraftMul + 0.6).toFixed(2);
      addRunDust(run.zone.dustBase * 55 * run.core.lv, UI.boss.cx, UI.boss.cy, "✨ +", "#FDE047");
    }
    run.pendingDraft = null;
    host.AudioBus.play("boost");
    if (run.fuel <= 0 && run.feverLeft <= 0) handleFuelDepleted();
    else run.phase = "play";
    host.wakeLoop(900);
    return true;
  }

  function handleFuelDepleted() {
    if (!run) return;
    if (nodeLv("n_overdrive") > 0 && !run.overdriveUsed) {
      run.overdriveUsed = true;
      run.pendingOverdrive = true;
      run.phase = "overdrive";
      return;
    }
    beginFinalCrunch();
  }

  function chooseOverdrive(accept) {
    if (!run || run.phase !== "overdrive") return false;
    run.pendingOverdrive = false;
    if (accept) {
      run.overdriveActive = true;
      run.overdriveHit = false;
      run.fuel = 2;
      run.phase = "play";
      host.AudioBus.play("boost");
      showToast("🎲 透支 2 步！破核或 3 连 ×2.5");
    } else {
      beginFinalCrunch();
    }
    return true;
  }

  function beginFinalCrunch() {
    if (!run) return;
    var items = [];
    var sumVal = 0;
    for (var y = 0; y < run.rows; y++) {
      for (var x = 0; x < run.cols; x++) {
        var c = run.grid[y][x];
        if (isPlanet(c)) { items.push({ x: x, y: y, v: c.v, k: c.k }); sumVal += c.v; }
      }
    }
    var m = getMultipliers();
    var crunchMul = (1 + run.maxCombo * 0.35) * run.bhMul;
    run.crunchItems = items;
    run.crunchBonus = Math.round(sumVal * 2.5 * run.zone.dustBase * crunchMul * m.total);

    var gross = run.dustEarned + run.crunchBonus;
    if (run.overdriveActive) gross = run.overdriveHit ? Math.round(gross * 2.5) : Math.round(gross * 0.65);
    run.finalDust = Math.max(10, gross);

    var inc = getInc();
    inc.dust += run.finalDust;
    inc.totalDust += run.finalDust;
    inc.runTotalDust += run.finalDust;
    inc.runs = (inc.runs || 0) + 1;
    if (run.finalDust > (inc.bestRunDust || 0)) inc.bestRunDust = run.finalDust;
    inc.lastOnlineAt = Date.now();
    host.saveProgress(true);

    run.phase = "crunch";
    run.crunchT = 0;
    host.AudioBus.play("portal", { x: run.core.x, toX: run.core.x });
    host.wakeLoop(2000);
  }

  /* ============ 局内工具与道具 ============ */

  function togglePrismPlace() {
    if (!run || run.phase !== "play") return false;
    if (run.prismStock <= 0 && !run.placePrismMode) {
      showToast("棱镜用完 · 星树/军械可扩容");
      host.AudioBus.play("hit");
      return false;
    }
    run.placePrismMode = !run.placePrismMode;
    run.selected = null; incPreview = null;
    host.AudioBus.play("tap");
    return true;
  }

  function handlePrismPlaceAt(gx, gy) {
    if (!run) return false;
    var c = run.grid[gy][gx];
    if (c === INC_PRISM_S || c === INC_PRISM_B) {
      run.grid[gy][gx] = (c === INC_PRISM_S) ? INC_PRISM_B : INC_PRISM_S;
      host.AudioBus.play("flip", { x: gx });
      var pc = cellCenter(gx, gy);
      host.spawnBurst(pc.x, pc.y, "#E879F9", 8, 90);
      return true;
    }
    if (c === INC_EMPTY && run.prismStock > 0) {
      run.grid[gy][gx] = INC_PRISM_S;
      run.prismStock--;
      if (run.prismStock <= 0) run.placePrismMode = false;
      host.AudioBus.play("flip", { x: gx });
      var pc2 = cellCenter(gx, gy);
      host.spawnBurst(pc2.x, pc2.y, "#E879F9", 12, 120);
      return true;
    }
    return false;
  }

  function useActiveItem(itemId) {
    if (!run || run.phase !== "play") return false;
    var inc = getInc();
    var have = (inc.items && inc.items[itemId]) ? (inc.items[itemId] | 0) : 0;
    if (have <= 0) {
      showToast("库存 0 · 点「★ 军械」补充");
      host.AudioBus.play("hit");
      return false;
    }
    inc.items[itemId] = have - 1;

    if (itemId === "item_battery") {
      run.fuel += 3;
      run.feverLeft = Math.max(run.feverLeft, 2);
      host.AudioBus.play("boost");
      host.spawnFloat(UI.boss.cx + 60, UI.boss.cy, "🔋 +3步 · 狂热!", "#34D399", 15);
    } else if (itemId === "item_drill") {
      var drillDmg = Math.max(8, Math.ceil(run.core.maxHp * 0.42));
      damageCore(drillDmg, "💥钻头", run.core.x, run.core.y);
      for (var y = 0; y < run.rows; y++) {
        for (var x = 0; x < run.cols; x++) {
          if (run.grid[y][x] === INC_ORE) shatterOreAt(x, y, 2);
        }
      }
      if (run.pendingDraft) run.phase = "draft";
    } else if (itemId === "item_magnet") {
      triggerMagnetPull(run.core.x, run.core.y);
      addRunDust(baseSpawnVal() * 12 * run.zone.dustBase, UI.boss.cx, UI.boss.cy, "🧲 +", "#38BDF8");
    } else if (itemId === "item_mutate") {
      var cands = [];
      for (var my = 0; my < run.rows; my++) {
        for (var mx = 0; mx < run.cols; mx++) {
          if (isPlanet(run.grid[my][mx])) cands.push({ x: mx, y: my });
        }
      }
      var mutKinds = ["pulse", "nova", "wild"];
      for (var k = 0; k < 2 && cands.length; k++) {
        var pos = cands.splice(Math.floor(Math.random() * cands.length), 1)[0];
        var obj = run.grid[pos.y][pos.x];
        obj.v = Math.min(8192, obj.v * 2);
        obj.k = mutKinds[k % mutKinds.length];
        discoverTier(obj.v);
        var pc = cellCenter(pos.x, pos.y);
        host.spawnBurst(pc.x, pc.y, "#F472B6", 14, 140);
      }
      host.AudioBus.play("superchain");
      host.spawnFloat(UI.boss.cx + 50, UI.boss.cy, "🧬 双星变异!", "#F472B6", 14.5);
    }

    host.saveProgress(true);
    host.wakeLoop(1200);
    return true;
  }

  function showToast(msg) {
    incToast = { msg: msg, t: 2.3 };
  }

  /* ============ 布局计算 ============ */

  function updateLayout() {
    var V = host.getV();
    var cw = V.w, ch = V.h;
    var cols = run ? run.cols : 4;
    var rows = run ? run.rows : 4;

    UI.backBtn = { x: 12, y: 11, w: 34, h: 34 };
    UI.walletPos = { x: 96, y: 28 };

    // 顶部巨型星核 Boss 舞台
    var bossX = 14, bossY = 50, bossW = cw - 28, bossH = 86;
    UI.boss = { x: bossX, y: bossY, w: bossW, h: bossH, cx: bossX + 44, cy: bossY + bossH / 2, r: 28 };
    UI.zonePill = { x: bossX + bossW - 96, y: bossY + 8, w: 88, h: 22 };

    var headerH = bossY + bossH + 10;
    var footerH = 104, pad = 16;
    var avail = Math.max(180, Math.min(cw - pad * 2, ch - headerH - footerH));
    var size = Math.floor(avail);
    var bx = Math.round((cw - size) / 2);
    var by = headerH + Math.round((ch - headerH - footerH - size) / 2);
    var cell = size / Math.max(cols, rows);
    var gridW = cell * cols, gridH = cell * rows;

    UI.board = {
      x: bx, y: by, size: size, cols: cols, rows: rows,
      cell: cell, gap: cols >= 6 ? 4 : (cols === 5 ? 5 : 6),
      offX: (size - gridW) / 2, offY: (size - gridH) / 2
    };

    var row1Y = ch - footerH + 6;
    var gap5 = 6, w5 = Math.floor((cw - 24 - gap5 * 4) / 5);
    UI.toolBtns = [];
    for (var i = 0; i < 5; i++) {
      UI.toolBtns.push({ x: 12 + i * (w5 + gap5), y: row1Y, w: w5, h: 42 });
    }

    var row2Y = row1Y + 48;
    var gap3 = 8, w3 = Math.floor((cw - 24 - gap3 * 2) / 3);
    UI.navBtns = [
      { x: 12, y: row2Y, w: w3, h: 38 },
      { x: 12 + w3 + gap3, y: row2Y, w: w3, h: 38 },
      { x: 12 + (w3 + gap3) * 2, y: row2Y, w: cw - 24 - (w3 + gap3) * 2, h: 38 }
    ];

    var dw = Math.min(cw - 36, 326), dh = 64, dg = 10;
    var dy0 = Math.round(ch / 2 - 74);
    UI.draftRects = [
      { x: (cw - dw) / 2, y: dy0, w: dw, h: dh },
      { x: (cw - dw) / 2, y: dy0 + dh + dg, w: dw, h: dh },
      { x: (cw - dw) / 2, y: dy0 + (dh + dg) * 2, w: dw, h: dh }
    ];

    var ow = Math.min(cw - 48, 280);
    UI.odYes = { x: (cw - ow) / 2, y: ch / 2 + 10, w: ow, h: 48 };
    UI.odNo  = { x: (cw - ow) / 2, y: ch / 2 + 68, w: ow, h: 40 };

    var sw = Math.min(cw - 44, 296);
    UI.sumTreeBtn  = { x: (cw - sw) / 2, y: ch / 2 + 78,  w: sw, h: 48 };
    UI.sumAgainBtn = { x: (cw - sw) / 2, y: ch / 2 + 136, w: sw, h: 44 };
    UI.sumSubBtn   = { x: (cw - sw) / 2, y: ch / 2 + 188, w: sw, h: 36 };
    UI.offClaimBtn = { x: (cw - 220) / 2, y: ch / 2 + 48, w: 220, h: 46 };

    UI.treeBack  = { x: 12, y: 13, w: 34, h: 34 };
    UI.treeAtlas = { x: cw - 150, y: 14, w: 66, h: 32 };
    UI.treeMine  = { x: cw - 78,  y: 14, w: 66, h: 32 };
    UI.treeReset = { x: cw - 52,  y: 64, w: 40, h: 30 };
    UI.treeBuyBtn = { x: 18, y: ch - 58, w: cw - 36, h: 44 };

    UI.shopBack   = { x: 12, y: 13, w: 34, h: 34 };
    UI.shopSubBtn = { x: cw - 116, y: 14, w: 104, h: 32 };
    var stW = Math.floor((cw - 36) / 2);
    UI.shopTabBp   = { x: 14, y: 64, w: stW, h: 36 };
    UI.shopTabItem = { x: 22 + stW, y: 64, w: cw - 36 - stW, h: 36 };
  }

  /* ============ 渲染：顶部巨型星核 Boss 与立体星体 ============ */

  function drawTopBossStage() {
    var ctx = host.getCtx(), lowGpu = host.getLowGpu();
    var bs = UI.boss;
    var ratio = Math.max(0, Math.min(1, run.core.hp / Math.max(1, run.core.maxHp)));
    var trailR = Math.max(ratio, Math.min(1, (run.core.hpTrail || run.core.hp) / Math.max(1, run.core.maxHp)));
    var t = host.getTime();
    var shk = run.core.shake > 0 ? Math.sin(run.core.shake * 85) * 4.5 : 0;

    ctx.save();
    host.roundRect(bs.x, bs.y, bs.w, bs.h, 16);
    ctx.fillStyle = run.feverLeft > 0 ? "rgba(58,18,56,0.92)" : "rgba(16,20,44,0.92)";
    ctx.fill();
    ctx.strokeStyle = run.feverLeft > 0 ? "#F472B6" : (ratio < 0.35 ? "#F43F5E" : "rgba(251,191,36,0.55)");
    ctx.lineWidth = run.feverLeft > 0 ? 2 : 1.4;
    ctx.stroke();

    // 左侧：巨型发光裂纹星核 Boss
    var cx = bs.cx + shk, cy = bs.cy, r = bs.r;
    // 旋转外轨道环
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.9);
    ctx.strokeStyle = run.feverLeft > 0 ? "rgba(244,114,182,0.55)" : "rgba(251,191,36,0.45)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 核体多边形 + 受击白闪
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 4 + t * 0.25;
      var rad = r * (i % 2 === 0 ? 1 : 0.88);
      var px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = run.core.flash > 0 ? "#FFFFFF" : (ratio < 0.35 ? "#FB7185" : "#F59E0B");
    if (!lowGpu) { ctx.shadowColor = "#FBBF24"; ctx.shadowBlur = 14; }
    ctx.fill();
    ctx.strokeStyle = "#FEF08A"; ctx.lineWidth = 1.6; ctx.stroke();

    // 内核高光球
    ctx.beginPath(); ctx.arc(cx - r * 0.24, cy - r * 0.24, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.38)"; ctx.fill();

    // 血量越低裂纹越炸裂
    if (ratio < 0.85) {
      ctx.strokeStyle = "#FFFBEB"; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy - r * 0.2); ctx.lineTo(cx, cy); ctx.lineTo(cx + r * 0.5, cy - r * 0.35);
      if (ratio < 0.5) { ctx.moveTo(cx, cy); ctx.lineTo(cx - r * 0.2, cy + r * 0.65); }
      if (ratio < 0.3) { ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.55, cy + r * 0.45); }
      ctx.stroke();
    }
    ctx.restore();

    // 右侧：明确目标标题 + 街机残影大血条 + 状态徽章
    var rx = bs.x + 86, rw = bs.w - 98;
    host.text("🎯 击破星核 Lv." + run.core.lv, rx, bs.y + 24, 14.5, "#FEF08A", "left", "bold");

    // 多星域切换胶囊（仅解锁≥2星域时显示切换箭头）
    var uz = getUnlockedZones();
    var zp = UI.zonePill;
    host.roundRect(zp.x, zp.y, zp.w, zp.h, 11);
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    ctx.strokeStyle = run.zone.col; ctx.lineWidth = 1; ctx.stroke();
    host.text(run.zone.name + (uz.length > 1 ? " ▾" : ""), zp.x + zp.w / 2, zp.y + 14.5, 9.8, run.zone.col, "center", "bold");

    // 街机厚血条（底层暗槽 + 白色延迟掉血残影 + 亮金/危红主血条）
    var barY = bs.y + 36, barH = 18;
    host.roundRect(rx, barY, rw, barH, 9);
    ctx.fillStyle = "rgba(0,0,0,0.58)"; ctx.fill();
    if (trailR > ratio + 0.005) {
      host.roundRect(rx, barY, Math.max(8, rw * trailR), barH, 9);
      ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.fill();
    }
    host.roundRect(rx, barY, Math.max(10, rw * ratio), barH, 9);
    ctx.fillStyle = ratio < 0.35 ? "#F43F5E" : "#F59E0B"; ctx.fill();
    host.text(fmtNum(Math.max(0, run.core.hp)) + " / " + fmtNum(run.core.maxHp), rx + rw / 2, barY + 13, 11.2, "#1A0A02", "center", "bold");

    // 底部极简徽章行（无废话）
    var tagY = bs.y + 73;
    var leftTag = run.coresBroken > 0 ? ("🏆 已破 " + run.coresBroken + " 核") : "合球或撞靶轰核";
    host.text(leftTag, rx, tagY, 10.8, run.coresBroken > 0 ? "#6EE7B7" : "#94A3B8", "left", "bold");
    var rightTag = run.feverLeft > 0
      ? ("🔥 狂热 ×" + run.feverMul)
      : (run.bhMul > 1 ? ("🕳 ×" + run.bhMul.toFixed(1)) : ("💎 折光 ×" + run.prismMul.toFixed(1)));
    host.text(rightTag, rx + rw, tagY, 10.8, run.feverLeft > 0 ? "#F472B6" : "#E879F9", "right", "bold");

    ctx.restore();
  }

  function drawCoreTargetCell(gx, gy) {
    var ctx = host.getCtx();
    var b = UI.board, g = b.gap;
    var x = b.x + b.offX + gx * b.cell + g / 2;
    var y = b.y + b.offY + gy * b.cell + g / 2;
    var w = b.cell - g, cx = x + w / 2, cy = y + w / 2;
    var pulse = 0.5 + 0.5 * Math.sin(host.getTime() * 5);

    ctx.save();
    host.roundRect(x, y, w, w, Math.max(8, w * 0.2));
    ctx.fillStyle = "rgba(245,158,11,0.18)"; ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36," + (0.6 + pulse * 0.38).toFixed(2) + ")";
    ctx.lineWidth = 2.2; ctx.stroke();

    // 靶心准星圆环
    ctx.strokeStyle = "#FDE047"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, w * (0.28 + pulse * 0.04), 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.38, cy); ctx.lineTo(cx - w * 0.18, cy);
    ctx.moveTo(cx + w * 0.18, cy); ctx.lineTo(cx + w * 0.38, cy);
    ctx.moveTo(cx, cy - w * 0.38); ctx.lineTo(cx, cy - w * 0.18);
    ctx.moveTo(cx, cy + w * 0.18); ctx.lineTo(cx, cy + w * 0.38);
    ctx.stroke();

    host.text("🎯2×", cx, cy + 4, Math.max(10.5, w * 0.2), "#FEF08A", "center", "bold");
    ctx.restore();
  }

  function drawOreTile(gx, gy) {
    var ctx = host.getCtx();
    var b = UI.board, g = b.gap;
    var x = b.x + b.offX + gx * b.cell + g / 2;
    var y = b.y + b.offY + gy * b.cell + g / 2;
    var w = b.cell - g, cx = x + w / 2, cy = y + w / 2;
    var r = w * 0.28;
    ctx.save();
    host.roundRect(x, y, w, w, Math.max(7, w * 0.18));
    ctx.fillStyle = "rgba(251,191,36,0.12)"; ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.5)"; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.85, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.85, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.35, cy - r * 0.15); ctx.lineTo(cx - r * 0.15, cy);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // 立体星体渲染（高光球 + 高阶行星环 + 异能旋转光环，移动端 0 shadowBlur）
  function drawIncPlanetAt(px, py, obj, isSel, scale) {
    var ctx = host.getCtx(), lowGpu = host.getLowGpu();
    var b = UI.board, g = b.gap;
    var s = (b.cell - g) * (scale || 1);
    var r = s * 0.44;
    var st = host.tileStyle(obj.v);
    var sp = SPECIALS[obj.k] || SPECIALS.normal;

    ctx.save();
    // 异能旋转外环
    if (obj.k !== "normal" || isSel) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(host.getTime() * (obj.k === "blackhole" ? -2.2 : 1.6));
      ctx.strokeStyle = obj.k !== "normal" ? sp.col : "#FFFFFF";
      ctx.lineWidth = isSel ? 2.4 : 1.8;
      ctx.setLineDash(obj.k !== "normal" ? [6, 4] : []);
      ctx.beginPath(); ctx.arc(0, 0, r + 3.5, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 球体主体
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = obj.k === "blackhole" ? "#150728" : (obj.k === "wild" ? "#4A1259" : st.f);
    if (!lowGpu && (isSel || obj.k !== "normal")) {
      ctx.shadowColor = obj.k !== "normal" ? sp.col : st.s;
      ctx.shadowBlur = 10;
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    // 外缘星光边
    ctx.strokeStyle = obj.k !== "normal" ? sp.col : (isSel ? "#FFFFFF" : st.s);
    ctx.lineWidth = isSel ? 2.4 : 1.7;
    ctx.stroke();

    // 立体左上角镜面高光 + 右下微暗影
    ctx.beginPath();
    ctx.arc(px - r * 0.32, py - r * 0.32, r * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fill();

    // ≥16 阶星体自带倾斜行星环
    if (obj.v >= 16 && obj.k !== "blackhole") {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.38);
      ctx.strokeStyle = "rgba(255,255,255,0.34)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.18, r * 0.32, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.restore();
    }

    // 数值
    var txt = obj.k === "blackhole" ? ("×" + run.bhMul.toFixed(1)) : String(obj.v);
    var fz = txt.length >= 4 ? s * 0.25 : (txt.length >= 3 ? s * 0.30 : s * 0.36);
    host.text(txt, px, py + fz * 0.35 + (obj.k !== "normal" ? 5 : 0), Math.max(10, fz), obj.k === "blackhole" ? "#E9D5FF" : st.t, "center", "bold");

    if (obj.k !== "normal" && sp.icon) {
      host.text(sp.icon, px, py - r * 0.38, Math.max(11, s * 0.23), sp.col, "center", "bold");
    }
    ctx.restore();
  }

  function drawFirstRunGuide() {
    if (!run || run.phase !== "play" || run.guideStep <= 0 || runAnim) return;
    var ctx = host.getCtx();
    var pFrom = null, pTo = null, label = "";

    if (run.guideStep === 1 && isPlanet(run.grid[1][0])) {
      pFrom = cellCenter(0, 1); pTo = cellCenter(2, 1);
      label = "向右划 · 撞星核!";
    } else if (run.guideStep === 2 && isPlanet(run.grid[2][1]) && isPlanet(run.grid[1][1]) && run.grid[2][1].v === run.grid[1][1].v) {
      pFrom = cellCenter(1, 2); pTo = cellCenter(1, 1);
      label = "向上划 · 击破星核!";
    } else if (run.guideStep === 3) {
      // 找到棋盘上那颗免费 ⚡ 脉冲星与同级邻星
      for (var y = 0; y < run.rows && !pFrom; y++) {
        for (var x = 0; x < run.cols && !pFrom; x++) {
          var c = run.grid[y][x];
          if (isPlanet(c) && c.k === "pulse") {
            var dirs4 = [[1,0],[-1,0],[0,1],[0,-1]];
            for (var d = 0; d < 4; d++) {
              var nx = x + dirs4[d][0], ny = y + dirs4[d][1];
              if (nx >= 0 && nx < run.cols && ny >= 0 && ny < run.rows && isPlanet(run.grid[ny][nx]) && run.grid[ny][nx].v === c.v) {
                pFrom = cellCenter(x, y); pTo = cellCenter(nx, ny);
                label = "合 ⚡ 放全屏闪电!";
                break;
              }
            }
          }
        }
      }
    }
    if (!pFrom || !pTo) return;

    var phase = (host.getTime() * 1.15) % 1;
    var gx = pFrom.x + (pTo.x - pFrom.x) * phase;
    var gy = pFrom.y + (pTo.y - pFrom.y) * phase;

    ctx.save();
    ctx.strokeStyle = "rgba(253,224,71,0.82)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(pFrom.x, pFrom.y); ctx.lineTo(pTo.x, pTo.y); ctx.stroke();
    ctx.setLineDash([]);

    // 滑动光点手势指示
    ctx.beginPath(); ctx.arc(gx, gy, 11, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(253,224,71,0.35)"; ctx.fill();
    ctx.beginPath(); ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#FEF08A"; ctx.fill();

    // 极简 6 字浮动引导牌
    var mx = (pFrom.x + pTo.x) / 2, my = Math.min(pFrom.y, pTo.y) - 34;
    host.roundRect(mx - 68, my - 15, 136, 26, 13);
    ctx.fillStyle = "rgba(12,18,40,0.94)"; ctx.fill();
    ctx.strokeStyle = "#FDE047"; ctx.lineWidth = 1.4; ctx.stroke();
    host.text(label, mx, my + 3, 11.8, "#FEF08A", "center", "bold");
    ctx.restore();
  }

  function drawIncGame() {
    if (!run) startMiningRun();
    var ctx = host.getCtx(), V = host.getV();
    var inc = getInc();
    host.drawBackground();

    if (run.feverLeft > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(244,114,182,0.58)";
      ctx.lineWidth = 5;
      ctx.strokeRect(2.5, 2.5, V.w - 5, V.h - 5);
      ctx.restore();
    }

    // 顶部极简栏：< | ✨星尘 | ★星币 | ⛽步数
    ctx.save();
    ctx.beginPath();
    ctx.arc(UI.backBtn.x + 17, UI.backBtn.y + 17, 16, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.1; ctx.stroke();
    host.text("<", UI.backBtn.x + 16, UI.backBtn.y + 23, 16, "#EAF6FF", "center", "bold");
    ctx.restore();

    // 钱包数字（收星尘粒子时弹跳放大）
    var wScale = 1 + Math.min(0.24, walletPop * 1.4);
    ctx.save();
    ctx.translate(58, 33);
    ctx.scale(wScale, wScale);
    host.text("✨ " + fmtNum(run.dustEarned), 0, 0, 17, "#FDE047", "left", "bold");
    ctx.restore();
    host.text("★ " + (inc.trialStars | 0), 178, 33, 12.5, "#FBBF24", "left", "bold");

    // 右上大步数
    var isFever = run.feverLeft > 0;
    host.text(isFever ? ("🔥" + run.feverLeft) : ("⛽ " + run.fuel), V.w - 14, 34, 21, isFever ? "#F472B6" : (run.fuel <= 2 ? "#F43F5E" : "#34D399"), "right", "bold");

    // 巨型裂纹星核 Boss 舞台
    drawTopBossStage();

    // 棋盘底板
    var b = UI.board;
    ctx.save();
    host.roundRect(b.x - 6, b.y - 6, b.size + 12, b.size + 12, 16);
    ctx.fillStyle = "rgba(11,16,36,0.84)"; ctx.fill();
    ctx.strokeStyle = run.placePrismMode ? "#E879F9" : (run.zone.wrap ? "rgba(251,191,36,0.45)" : "rgba(94,242,255,0.22)");
    ctx.lineWidth = run.placePrismMode ? 2.2 : 1.3;
    ctx.stroke();
    ctx.restore();

    for (var y = 0; y < run.rows; y++) {
      for (var x = 0; x < run.cols; x++) {
        var cx = b.x + b.offX + x * b.cell + b.gap / 2;
        var cy = b.y + b.offY + y * b.cell + b.gap / 2;
        var cw = b.cell - b.gap;
        host.roundRect(cx, cy, cw, cw, Math.max(7, cw * 0.2));
        ctx.fillStyle = (run.placePrismMode && run.grid[y][x] === INC_EMPTY) ? "rgba(232,121,249,0.14)" : "rgba(255,255,255,0.036)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 1; ctx.stroke();

        var cell = run.grid[y][x];
        if (cell === INC_CORE) drawCoreTargetCell(x, y);
        else if (cell === INC_ORE) drawOreTile(x, y);
        else if (cell === INC_PRISM_S || cell === INC_PRISM_B) drawIncPrism(x, y, cell === INC_PRISM_S);
      }
    }

    // 拖拽轨迹线
    if (incPreview && incPreview.path.length > 1) {
      ctx.save();
      ctx.strokeStyle = incPreview.hitCore ? "#FDE047" : "#5EF2FF";
      ctx.lineWidth = 3.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      for (var pi = 0; pi < incPreview.path.length; pi++) {
        var pt = cellCenter(incPreview.path[pi].x, incPreview.path[pi].y);
        if (pi === 0 || incPreview.path[pi].wrap) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 绘制星球
    var hideX = -1, hideY = -1;
    if (runAnim && runAnim.path && runAnim.path.length) {
      var lastP = runAnim.path[runAnim.path.length - 1];
      hideX = lastP.x; hideY = lastP.y;
    }
    if (run.phase === "crunch") {
      var cp = Math.min(1, run.crunchT / 0.85);
      var ease = cp * cp;
      for (var ci = 0; ci < run.crunchItems.length; ci++) {
        var it = run.crunchItems[ci];
        var sc = cellCenter(it.x, it.y);
        var ix = sc.x + (UI.boss.cx - sc.x) * ease;
        var iy = sc.y + (UI.boss.cy - sc.y) * ease;
        drawIncPlanetAt(ix, iy, it, false, Math.max(0.2, 1 - ease * 0.78));
      }
    } else {
      for (var py = 0; py < run.rows; py++) {
        for (var px = 0; px < run.cols; px++) {
          var cell2 = run.grid[py][px];
          if (!isPlanet(cell2)) continue;
          if (px === hideX && py === hideY) continue;
          var pc = cellCenter(px, py);
          var isSel = !!(run.selected && run.selected.x === px && run.selected.y === py);
          drawIncPlanetAt(pc.x, pc.y, cell2, isSel, isSel ? 1.07 : 1);
        }
      }
    }

    if (runAnim && runAnim.path && runAnim.path.length >= 2) {
      var segs = runAnim.path.length - 1;
      var tNorm = Math.min(1, runAnim.t / Math.max(0.01, runAnim.dur));
      var fIdx = tNorm * segs;
      var i0 = Math.min(segs - 1, Math.floor(fIdx));
      var frac = fIdx - i0;
      var p0 = cellCenter(runAnim.path[i0].x, runAnim.path[i0].y);
      var p1 = cellCenter(runAnim.path[i0 + 1].x, runAnim.path[i0 + 1].y);
      drawIncPlanetAt(p0.x + (p1.x - p0.x) * frac, p0.y + (p1.y - p0.y) * frac, runAnim.tile, true, 1.06);
    }

    // 首局新手光轨箭头引导
    drawFirstRunGuide();

    // 闪电光束 / 冲击环 / 轰核能量弹 / 飞入钱包星尘粒
    for (var bi = 0; bi < beams.length; bi++) {
      var bm = beams[bi], ba = 1 - bm.t / bm.max;
      ctx.save(); ctx.globalAlpha = Math.max(0, ba);
      ctx.strokeStyle = bm.col; ctx.lineWidth = bm.w * ba + 1;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.restore();
    }
    for (var ri = 0; ri < rings.length; ri++) {
      var rg = rings[ri], rp = rg.t / rg.max;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - rp);
      ctx.strokeStyle = rg.col; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, Math.max(2, rg.r + (rg.maxR - rg.r) * rp), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    for (var k = 0; k < bolts.length; k++) {
      var bl = bolts[k], bp = Math.min(1, bl.t / bl.max);
      var bx2 = bl.sx + (bl.tx - bl.sx) * bp;
      var by2 = bl.sy + (bl.ty - bl.sy) * bp;
      var tx2 = bl.sx + (bl.tx - bl.sx) * Math.max(0, bp - 0.25);
      var ty2 = bl.sy + (bl.ty - bl.sy) * Math.max(0, bp - 0.25);
      ctx.save();
      ctx.strokeStyle = bl.col; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(tx2, ty2); ctx.lineTo(bx2, by2); ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(bx2, by2, bl.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (var oi = 0; oi < dustOrbs.length; oi++) {
      var ob = dustOrbs[oi];
      if (ob.t < 0) continue;
      var u = Math.min(1, ob.t / ob.max), inv = 1 - u;
      var ox = inv * inv * ob.sx + 2 * inv * u * ob.cx + u * u * ob.tx;
      var oy = inv * inv * ob.sy + 2 * inv * u * ob.cy + u * u * ob.ty;
      ctx.save();
      ctx.fillStyle = "#FDE047";
      ctx.beginPath(); ctx.arc(ox, oy, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 破核喜报横幅
    if (run.bannerT > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, run.bannerT * 2);
      var bw2 = Math.min(V.w - 36, 280);
      host.roundRect((V.w - bw2) / 2, b.y + 8, bw2, 34, 17);
      ctx.fillStyle = "rgba(18,12,4,0.92)"; ctx.fill();
      ctx.strokeStyle = run.bannerCol; ctx.lineWidth = 1.8; ctx.stroke();
      host.text(run.bannerTxt, V.w / 2, b.y + 30, 14, run.bannerCol, "center", "bold");
      ctx.restore();
    }

    // 底部第 1 排：道具栏（极简图标+数量）
    var tools = [
      { icon: "💎", cnt: run.prismStock, col: "#E879F9", active: run.placePrismMode },
      { icon: "🔋", cnt: inc.items.item_battery | 0, col: "#34D399" },
      { icon: "💥", cnt: inc.items.item_drill | 0,   col: "#FB923C" },
      { icon: "🧲", cnt: inc.items.item_magnet | 0,  col: "#38BDF8" },
      { icon: "🧬", cnt: inc.items.item_mutate | 0,  col: "#F472B6" }
    ];
    for (var ti = 0; ti < 5; ti++) {
      var tr = UI.toolBtns[ti], tl = tools[ti];
      ctx.save();
      host.roundRect(tr.x, tr.y, tr.w, tr.h, 11);
      ctx.fillStyle = tl.active ? "rgba(232,121,249,0.28)" : (tl.cnt > 0 ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.02)");
      ctx.fill();
      ctx.strokeStyle = tl.active ? "#E879F9" : (tl.cnt > 0 ? tl.col : "rgba(255,255,255,0.09)");
      ctx.lineWidth = tl.active ? 2 : 1.1;
      ctx.stroke();
      host.text(tl.icon + " " + tl.cnt, tr.x + tr.w / 2, tr.y + 26, 12.5, tl.cnt > 0 || tl.active ? "#EAF6FF" : "#475569", "center", "bold");
      ctx.restore();
    }

    // 底部第 2 排：星座树 | 军械库 | 音效
    var buyCnt = countAffordableNodes();
    var sm = host.getProgress().soundMode;
    var sLbl = sm === "all" ? "🔊" : (sm === "sfx" ? "🔔" : "🔇");
    host.drawButton(UI.navBtns[0], buyCnt > 0 ? ("✦ 星树(" + buyCnt + ")") : "✦ 星树", buyCnt > 0, true, "#5EF2FF");
    host.drawButton(UI.navBtns[1], "★ 军械", false, true, "#FBBF24");
    host.drawButton(UI.navBtns[2], sLbl, false, true);

    if (incToast && incToast.t > 0) {
      ctx.save();
      var tw = Math.min(V.w - 40, 260);
      host.roundRect((V.w - tw) / 2, b.y + b.size - 34, tw, 26, 13);
      ctx.fillStyle = "rgba(8,14,32,0.92)"; ctx.fill();
      ctx.strokeStyle = "#5EF2FF"; ctx.lineWidth = 1; ctx.stroke();
      host.text(incToast.msg, V.w / 2, b.y + b.size - 17, 11.2, "#EAF6FF", "center", "bold");
      ctx.restore();
    }

    if (offlinePopup) drawOfflineModal();
    else if (run.phase === "draft" && run.pendingDraft) drawDraftOverlay();
    else if (run.phase === "overdrive") drawOverdriveOverlay();
    else if (run.phase === "summary") drawSummaryOverlay();
  }

  function drawIncPrism(gx, gy, isSlash) {
    var ctx = host.getCtx();
    var b = UI.board, g = b.gap;
    var x = b.x + b.offX + gx * b.cell + g / 2;
    var y = b.y + b.offY + gy * b.cell + g / 2;
    var w = b.cell - g;
    ctx.save();
    host.roundRect(x, y, w, w, Math.max(7, w * 0.18));
    ctx.fillStyle = "rgba(232,121,249,0.14)"; ctx.fill();
    ctx.strokeStyle = "rgba(232,121,249,0.65)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = "#F0ABFC"; ctx.lineWidth = 4; ctx.lineCap = "round";
    var m = w * 0.22;
    ctx.beginPath();
    if (isSlash) { ctx.moveTo(x + m, y + w - m); ctx.lineTo(x + w - m, y + m); }
    else { ctx.moveTo(x + m, y + m); ctx.lineTo(x + w - m, y + w - m); }
    ctx.stroke();
    host.text("×" + run.prismMul.toFixed(1), x + w - 5, y + w - 5, 9, "#F5D0FE", "right", "bold");
    ctx.restore();
  }

  function drawDraftOverlay() {
    var ctx = host.getCtx(), V = host.getV();
    ctx.fillStyle = "rgba(6,8,20,0.82)";
    ctx.fillRect(0, 0, V.w, V.h);
    host.text("💥 击破星核 · 3 选 1", V.w / 2, UI.draftRects[0].y - 26, 20, "#FDE047", "center", "bold");

    for (var i = 0; i < run.pendingDraft.length; i++) {
      var c = run.pendingDraft[i], r = UI.draftRects[i];
      ctx.save();
      host.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.fillStyle = "#111735"; ctx.fill();
      ctx.strokeStyle = c.col; ctx.lineWidth = 1.8; ctx.stroke();
      host.text(c.icon + "  " + c.name, r.x + 16, r.y + 27, 15, c.col, "left", "bold");
      host.text(c.desc, r.x + 16, r.y + 48, 11.5, "#E2E8F0", "left");
      ctx.restore();
    }
  }

  function drawOverdriveOverlay() {
    var ctx = host.getCtx(), V = host.getV();
    ctx.fillStyle = "rgba(6,8,20,0.85)";
    ctx.fillRect(0, 0, V.w, V.h);
    host.text("🎲 透支 2 步？", V.w / 2, V.h / 2 - 58, 24, "#F43F5E", "center", "bold");
    host.text("破核或 3 连 → 整局 ×2.5  |  失败 -35%", V.w / 2, V.h / 2 - 24, 12, "#FDE047", "center", "bold");
    host.drawButton(UI.odYes, "⚡ 透支搏 ×2.5", true, true, "#F43F5E");
    host.drawButton(UI.odNo,  "直接结算", false, true);
  }

  function drawSummaryOverlay() {
    var ctx = host.getCtx(), V = host.getV();
    var m = getMultipliers(), buyCnt = countAffordableNodes();
    ctx.fillStyle = "rgba(6,8,20,0.88)";
    ctx.fillRect(0, 0, V.w, V.h);

    var cw = Math.min(V.w - 32, 326), cx = (V.w - cw) / 2, cy = Math.max(52, V.h / 2 - 190);
    host.roundRect(cx, cy, cw, 250, 18);
    ctx.fillStyle = "#101630"; ctx.fill();
    ctx.strokeStyle = run.coresBroken > 0 ? "#FDE047" : "rgba(94,242,255,0.45)";
    ctx.lineWidth = 1.6; ctx.stroke();

    var head = run.coresBroken > 0 ? ("🏆 击破 " + run.coresBroken + " 核 · 胜利!") : "⛽ 燃料耗尽";
    host.text(head, V.w / 2, cy + 34, 21, run.coresBroken > 0 ? "#FDE047" : "#5EF2FF", "center", "bold");
    host.text("+" + fmtNum(run.finalDust) + " ✨", V.w / 2, cy + 78, 32, "#FEF08A", "center", "bold");

    var rows = [
      ["局内采矿", "+" + fmtNum(run.dustEarned), "#EAF6FF"],
      ["坍缩奖励", "+" + fmtNum(run.crunchBonus), "#6EE7B7"],
      ["最高连合 / 折射", run.maxCombo + " 连 · " + run.totalBounces + " 折", "#38BDF8"],
      ["全局加成", "×" + m.total.toFixed(2), "#FBBF24"]
    ];
    if (run.overdriveActive) {
      rows.push(["透支豪赌", run.overdriveHit ? "×2.5" : "×0.65", run.overdriveHit ? "#34D399" : "#F43F5E"]);
    }
    for (var i = 0; i < rows.length; i++) {
      var ry = cy + 114 + i * 25;
      host.text(rows[i][0], cx + 20, ry, 12, "#94A3B8", "left");
      host.text(rows[i][1], cx + cw - 20, ry, 12.5, rows[i][2], "right", "bold");
    }

    host.drawButton(UI.sumTreeBtn, buyCnt > 0 ? ("✦ 升级变强（" + buyCnt + " 项可点）") : "✦ 星座树", true, true, "#5EF2FF");
    host.drawButton(UI.sumAgainBtn, "🚀 再来一把", false, true, "#FDE047");
    host.drawButton(UI.sumSubBtn, "🧩 星盘试炼（★ " + (getInc().trialStars | 0) + "）", false, true, "#FBBF24");
  }

  function drawOfflineModal() {
    var ctx = host.getCtx(), V = host.getV();
    ctx.fillStyle = "rgba(6,8,20,0.85)";
    ctx.fillRect(0, 0, V.w, V.h);
    var mins = Math.max(1, Math.floor(offlinePopup.sec / 60));
    var durTxt = mins >= 60 ? (Math.floor(mins / 60) + "h " + (mins % 60) + "m") : (mins + "m");
    var cw = Math.min(V.w - 40, 300), cx = (V.w - cw) / 2, cy = V.h / 2 - 104;
    host.roundRect(cx, cy, cw, 210, 18);
    ctx.fillStyle = "#101936"; ctx.fill();
    ctx.strokeStyle = "#6EE7B7"; ctx.lineWidth = 1.6; ctx.stroke();
    host.text("🛸 离线收益 · " + durTxt, V.w / 2, cy + 38, 18, "#6EE7B7", "center", "bold");
    host.text("+" + fmtNum(offlinePopup.dust) + " ✨", V.w / 2, cy + 98, 30, "#FDE047", "center", "bold");
    host.drawButton(UI.offClaimBtn, "领取", true, true, "#6EE7B7");
  }

  /* ============ 渲染：星座树 (`inc_tree`) ============ */

  function nodeScreenPos(node) {
    var V = host.getV();
    var cx = V.w / 2 + treeCam.x;
    var cy = (V.h - 122) / 2 + 24 + treeCam.y;
    return {
      x: cx + node.x * treeCam.scale,
      y: cy + node.y * treeCam.scale,
      r: Math.max(20, 26 * treeCam.scale)
    };
  }

  function drawIncTree() {
    var ctx = host.getCtx(), V = host.getV(), lowGpu = host.getLowGpu();
    var inc = getInc();
    host.drawBackground();

    for (var i = 0; i < TECH_NODES.length; i++) {
      var nd = TECH_NODES[i];
      if (!isNodeRevealed(nd)) continue;
      var p2 = nodeScreenPos(nd);
      for (var r = 0; r < nd.req.length; r++) {
        var par = NODE_MAP[nd.req[r]];
        if (!par || !isNodeRevealed(par)) continue;
        var p1 = nodeScreenPos(par);
        var active = nodeLv(nd.id) > 0;
        ctx.save();
        ctx.strokeStyle = active ? nd.col : (isNodeUnlocked(nd) ? "rgba(255,255,255,0.34)" : "rgba(255,255,255,0.12)");
        ctx.lineWidth = active ? 2.6 : 1.4;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        ctx.restore();
      }
    }

    var pulse = 0.5 + 0.5 * Math.sin(host.getTime() * 3.8);
    for (var j = 0; j < TECH_NODES.length; j++) {
      var n = TECH_NODES[j];
      if (!isNodeRevealed(n)) continue;
      var pos = nodeScreenPos(n);
      var lv = nodeLv(n.id), unl = isNodeUnlocked(n), afford = canBuyNode(n);
      var sel = (treeSelected === n.id);
      var maxed = !n.isPrestige && lv >= n.maxLv;

      ctx.save();
      ctx.beginPath(); ctx.arc(pos.x, pos.y, pos.r, 0, Math.PI * 2);
      ctx.fillStyle = lv > 0 ? "#16244A" : (unl ? "#101730" : "#0A0E1E");
      ctx.fill();
      ctx.strokeStyle = sel ? "#FFFFFF" : (afford ? "#FDE047" : (lv > 0 ? n.col : (unl ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.14)")));
      ctx.lineWidth = sel ? 3 : (afford ? 2.2 + pulse * 0.8 : 1.5);
      if (!lowGpu && (sel || afford)) { ctx.shadowColor = afford ? "#FDE047" : n.col; ctx.shadowBlur = 12; }
      ctx.stroke();

      host.text(unl || lv > 0 ? n.icon : "?", pos.x, pos.y + 6, Math.round(pos.r * 0.72), (unl || lv > 0) ? "#EAF6FF" : "#64748B", "center", "bold");
      if (unl || lv > 0) {
        var sub = n.isPrestige ? ("+" + calcPrestigeGain() + "🟣") : (maxed ? "MAX" : (lv + "/" + n.maxLv));
        host.text(sub, pos.x, pos.y + pos.r + 12, 9.5, maxed ? "#6EE7B7" : (afford ? "#FDE047" : "#94A3B8"), "center", "bold");
      }
      ctx.restore();
    }

    // 极简顶栏
    ctx.fillStyle = "rgba(7,10,24,0.90)";
    ctx.fillRect(0, 0, V.w, 56);
    ctx.strokeStyle = "rgba(94,242,255,0.16)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(V.w, 56); ctx.stroke();

    ctx.save();
    ctx.beginPath(); ctx.arc(UI.treeBack.x + 17, UI.treeBack.y + 17, 16, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    host.text("<", UI.treeBack.x + 16, UI.treeBack.y + 23, 16, "#EAF6FF", "center", "bold");
    ctx.restore();

    host.text("✨ " + fmtNum(inc.dust), 56, 28, 15.5, "#FDE047", "left", "bold");
    host.text("🟣 " + (inc.darkMatter | 0) + "  ★ " + (inc.trialStars | 0), 56, 46, 10.5, "#C084FC", "left", "bold");

    host.drawButton(UI.treeAtlas, "📖" + getAtlasCount() + "/" + ATLAS_TIERS.length, false, true, "#6EE7B7");
    host.drawButton(UI.treeMine,  "🚀采矿", true, true, "#5EF2FF");
    host.drawButton(UI.treeReset, "居中", false, true);

    // 极简底部节点卡片
    var selNode = NODE_MAP[treeSelected] || TECH_NODES[0];
    var dh = 122, dy = V.h - dh;
    ctx.fillStyle = "rgba(11,16,38,0.96)";
    ctx.fillRect(0, dy, V.w, dh);
    ctx.strokeStyle = selNode.col; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, dy); ctx.lineTo(V.w, dy); ctx.stroke();

    var sLv = nodeLv(selNode.id), sUnl = isNodeUnlocked(selNode);
    var titleTxt = (sUnl || sLv > 0) ? (selNode.icon + " " + selNode.name + (selNode.isPrestige ? "" : ("  Lv." + sLv + "/" + selNode.maxLv))) : "❓ 未知星点";
    host.text(titleTxt, 18, dy + 28, 15.5, (sUnl || sLv > 0) ? selNode.col : "#94A3B8", "left", "bold");
    var descTxt = (sUnl || sLv > 0) ? selNode.desc(sLv) : "先点亮前置节点";
    host.text(descTxt, 18, dy + 50, 12, "#E2E8F0", "left");

    var btnLbl = "已满级";
    var affordNow = canBuyNode(selNode);
    if (!sUnl) btnLbl = "未解锁";
    else if (selNode.isPrestige) {
      var pg = calcPrestigeGain();
      btnLbl = pg >= 1 ? ("☄ 转生 · +" + pg + " 🟣") : ("需本轮 12K ✨");
    } else if (sLv < selNode.maxLv) {
      btnLbl = "升级 · " + fmtNum(nodeCost(selNode)) + (selNode.currency === "dm" ? " 🟣" : " ✨");
    }
    host.drawButton(UI.treeBuyBtn, btnLbl, affordNow, affordNow, selNode.col);

    if (atlasOpen) drawAtlasModal();
  }

  function drawAtlasModal() {
    var ctx = host.getCtx(), V = host.getV();
    ctx.fillStyle = "rgba(6,8,20,0.86)";
    ctx.fillRect(0, 0, V.w, V.h);
    var cw = Math.min(V.w - 28, 336), ch = 352;
    var cx = (V.w - cw) / 2, cy = (V.h - ch) / 2;
    host.roundRect(cx, cy, cw, ch, 18);
    ctx.fillStyle = "#101630"; ctx.fill();
    ctx.strokeStyle = "#6EE7B7"; ctx.lineWidth = 1.5; ctx.stroke();
    host.text("📖 星体图鉴 " + getAtlasCount() + "/" + ATLAS_TIERS.length, V.w / 2, cy + 32, 17, "#6EE7B7", "center", "bold");

    var dt = getInc().discoveredTiers || {};
    var cols = 3, pad = 14, gap = 8;
    var bw = Math.floor((cw - pad * 2 - gap * 2) / cols), bh = 58;
    for (var i = 0; i < ATLAS_TIERS.length; i++) {
      var t = ATLAS_TIERS[i];
      var col = i % cols, row = Math.floor(i / cols);
      var bx = cx + pad + col * (bw + gap), by = cy + 52 + row * (bh + gap);
      var got = !!dt[String(t.v)];
      host.roundRect(bx, by, bw, bh, 10);
      ctx.fillStyle = got ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.02)"; ctx.fill();
      ctx.strokeStyle = got ? t.col : "rgba(255,255,255,0.08)"; ctx.lineWidth = 1.2; ctx.stroke();
      host.text(got ? String(t.v) : "?", bx + bw / 2, by + 26, 16, got ? t.col : "#475569", "center", "bold");
      host.text(got ? t.name : "???", bx + bw / 2, by + 46, 10.5, got ? "#E2E8F0" : "#475569", "center");
    }
  }

  /* ============ 渲染：★ 星辉军械库 (`inc_shop`) ============ */

  function drawIncShop() {
    var ctx = host.getCtx(), V = host.getV();
    var inc = getInc();
    host.drawBackground();

    ctx.save();
    ctx.beginPath(); ctx.arc(UI.shopBack.x + 17, UI.shopBack.y + 17, 16, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    host.text("<", UI.shopBack.x + 16, UI.shopBack.y + 23, 16, "#EAF6FF", "center", "bold");
    ctx.restore();

    host.text("★ " + (inc.trialStars | 0), 56, 36, 19, "#FDE047", "left", "bold");
    host.drawButton(UI.shopSubBtn, "星盘试炼 ▸", true, true, "#FBBF24");

    host.drawButton(UI.shopTabBp,   "永久蓝图", shopTab === "bp",    true, "#E879F9");
    host.drawButton(UI.shopTabItem, "主动道具", shopTab === "items", true, "#34D399");

    var list = (shopTab === "bp") ? STAR_BLUEPRINTS : STAR_ITEMS;
    UI.shopCards = [];
    var cardY = 114, gap = 10;
    var cardH = Math.max(66, Math.min(82, Math.floor((V.h - cardY - 36 - gap * (list.length - 1)) / list.length)));
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var r = { x: 14, y: cardY + i * (cardH + gap), w: V.w - 28, h: cardH };
      var btn = { x: r.x + r.w - 90, y: r.y + Math.round((cardH - 38) / 2), w: 78, h: 38 };
      UI.shopCards.push({ id: item.id, rect: r, btn: btn });

      var owned = (shopTab === "bp") ? hasBp(item.id) : false;
      var qty = (shopTab === "items") ? ((inc.items && inc.items[item.id]) | 0) : 0;
      var afford = !owned && (inc.trialStars | 0) >= item.cost;

      ctx.save();
      host.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.fillStyle = owned ? "rgba(52,211,153,0.09)" : "rgba(255,255,255,0.045)"; ctx.fill();
      ctx.strokeStyle = owned ? "#34D399" : (afford ? item.col : "rgba(255,255,255,0.12)");
      ctx.lineWidth = 1.3; ctx.stroke();

      var head = item.icon + " " + item.name + (shopTab === "items" ? (" ×" + qty) : "");
      host.text(head, r.x + 14, r.y + Math.round(cardH * 0.42), 14.5, item.col, "left", "bold");
      host.text(item.desc, r.x + 14, r.y + Math.round(cardH * 0.74), 11, "#CBD5E1", "left");

      var bTxt = owned ? "已拥有" : ("★" + item.cost);
      host.drawButton(btn, bTxt, afford, afford || owned, owned ? "#34D399" : item.col);
      ctx.restore();
    }

    if (incToast && incToast.t > 0) {
      host.text(incToast.msg, V.w / 2, V.h - 18, 12, "#6EE7B7", "center", "bold");
    }
  }

  /* ============ 统一更新 / 渲染 / 输入 ============ */

  function inRect(px, py, r) {
    return !!(r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
  }

  function tick(dt) {
    if (runAnim) {
      runAnim.t += dt;
      if (runAnim.t >= runAnim.dur) runAnim = null;
    }
    if (run) {
      if (run.core.shake > 0) run.core.shake = Math.max(0, run.core.shake - dt);
      if (run.core.flash > 0) run.core.flash = Math.max(0, run.core.flash - dt);
      if (run.core.hpTrail > run.core.hp) {
        run.core.hpTrail = Math.max(run.core.hp, run.core.hpTrail - Math.max(10, run.core.maxHp * 1.4) * dt);
      }
      if (run.bannerT > 0) run.bannerT = Math.max(0, run.bannerT - dt);
      if (run.phase === "crunch") {
        run.crunchT += dt;
        if (run.crunchT >= 0.95) {
          run.phase = "summary";
          host.spawnBurst(UI.boss.cx, UI.boss.cy, "#FDE047", 24, 180);
          host.AudioBus.play("win");
        }
      }
    }
    if (walletPop > 0) walletPop = Math.max(0, walletPop - dt);

    for (var i = beams.length - 1; i >= 0; i--) {
      beams[i].t += dt;
      if (beams[i].t >= beams[i].max) beams.splice(i, 1);
    }
    for (var j = rings.length - 1; j >= 0; j--) {
      rings[j].t += dt;
      if (rings[j].t >= rings[j].max) rings.splice(j, 1);
    }
    for (var k = bolts.length - 1; k >= 0; k--) {
      bolts[k].t += dt;
      if (bolts[k].t >= bolts[k].max) bolts.splice(k, 1);
    }
    for (var m = dustOrbs.length - 1; m >= 0; m--) {
      dustOrbs[m].t += dt;
      if (dustOrbs[m].t >= dustOrbs[m].max) {
        dustOrbs.splice(m, 1);
        walletPop = 0.16;
      }
    }
    if (incToast) { incToast.t -= dt; if (incToast.t <= 0) incToast = null; }
  }

  function isActive() {
    if (runAnim || beams.length || rings.length || bolts.length || dustOrbs.length || walletPop > 0 || incToast || incDrag || treeDrag) return true;
    if (run && (run.phase === "crunch" || run.core.shake > 0 || run.core.flash > 0 || run.core.hpTrail > run.core.hp + 0.1 || run.bannerT > 0 || run.guideStep > 0)) return true;
    return false;
  }

  function draw(sceneName) {
    if (sceneName === "inc_game") drawIncGame();
    else if (sceneName === "inc_tree") drawIncTree();
    else if (sceneName === "inc_shop") drawIncShop();
  }

  function onDown(sceneName, px, py) {
    if (sceneName === "inc_game") {
      if (offlinePopup) {
        if (inRect(px, py, UI.offClaimBtn)) claimOfflineEarnings();
        return;
      }
      if (!run) return;
      if (run.phase === "draft" && run.pendingDraft) {
        for (var i = 0; i < run.pendingDraft.length; i++) {
          if (inRect(px, py, UI.draftRects[i])) { pickDraftCard(run.pendingDraft[i].id); return; }
        }
        return;
      }
      if (run.phase === "overdrive") {
        if (inRect(px, py, UI.odYes)) { chooseOverdrive(true); return; }
        if (inRect(px, py, UI.odNo))  { chooseOverdrive(false); return; }
        return;
      }
      if (run.phase === "summary") {
        if (inRect(px, py, UI.sumTreeBtn))  { host.AudioBus.play("tap"); openTree(); return; }
        if (inRect(px, py, UI.sumAgainBtn)) { host.AudioBus.play("tap"); startMiningRun(); return; }
        if (inRect(px, py, UI.sumSubBtn))   { host.AudioBus.play("tap"); host.gotoMenu(); return; }
        return;
      }
      if (run.phase !== "play" || runAnim) return;

      if (inRect(px, py, UI.backBtn)) { host.AudioBus.play("tap"); host.gotoTitle(); return; }
      if (inRect(px, py, UI.zonePill)) {
        var uz = getUnlockedZones();
        if (uz.length > 1) {
          var idx = 0;
          for (var zi = 0; zi < uz.length; zi++) if (uz[zi].id === run.zone.id) { idx = zi; break; }
          host.AudioBus.play("tab");
          startMiningRun(uz[(idx + 1) % uz.length].id);
        }
        return;
      }

      if (inRect(px, py, UI.toolBtns[0])) { togglePrismPlace(); return; }
      if (inRect(px, py, UI.toolBtns[1])) { useActiveItem("item_battery"); return; }
      if (inRect(px, py, UI.toolBtns[2])) { useActiveItem("item_drill"); return; }
      if (inRect(px, py, UI.toolBtns[3])) { useActiveItem("item_magnet"); return; }
      if (inRect(px, py, UI.toolBtns[4])) { useActiveItem("item_mutate"); return; }

      if (inRect(px, py, UI.navBtns[0])) { host.AudioBus.play("tap"); openTree(); return; }
      if (inRect(px, py, UI.navBtns[1])) { host.AudioBus.play("tap"); openShop(); return; }
      if (inRect(px, py, UI.navBtns[2])) {
        var mode = host.AudioBus.cycleMode();
        host.getProgress().soundMode = mode;
        host.saveProgress();
        if (mode !== "mute") host.AudioBus.play("tap");
        return;
      }

      var c = hitBoardCell(px, py);
      if (!c) { run.selected = null; incPreview = null; return; }
      if (run.placePrismMode) { handlePrismPlaceAt(c.x, c.y); return; }
      var cell = run.grid[c.y][c.x];
      if (cell === INC_PRISM_S || cell === INC_PRISM_B) { handlePrismPlaceAt(c.x, c.y); return; }
      if (isPlanet(cell)) {
        run.selected = c;
        incDrag = { ox: px, oy: py, moved: false };
        incPreview = null;
        host.AudioBus.play("select", { x: c.x });
      }
      return;
    }

    if (sceneName === "inc_tree") {
      if (atlasOpen) { atlasOpen = false; host.AudioBus.play("tap"); return; }
      if (inRect(px, py, UI.treeBack))  { host.AudioBus.play("tap"); host.gotoTitle(); return; }
      if (inRect(px, py, UI.treeMine))  { host.AudioBus.play("tap"); startMiningRun(); return; }
      if (inRect(px, py, UI.treeAtlas)) { host.AudioBus.play("tap"); atlasOpen = true; return; }
      if (inRect(px, py, UI.treeReset)) { host.AudioBus.play("tap"); treeCam.x = 0; treeCam.y = 12; return; }
      if (inRect(px, py, UI.treeBuyBtn)) { if (!buyNode(treeSelected)) host.AudioBus.play("hit"); return; }
      for (var ni = 0; ni < TECH_NODES.length; ni++) {
        var nd = TECH_NODES[ni];
        if (!isNodeRevealed(nd)) continue;
        var np = nodeScreenPos(nd);
        var dx = px - np.x, dy = py - np.y;
        if (dx * dx + dy * dy <= (np.r + 8) * (np.r + 8)) {
          treeSelected = nd.id; host.AudioBus.play("select"); return;
        }
      }
      treeDrag = { ox: px, oy: py, cx: treeCam.x, cy: treeCam.y };
      return;
    }

    if (sceneName === "inc_shop") {
      if (inRect(px, py, UI.shopBack))    { host.AudioBus.play("tap"); host.gotoTitle(); return; }
      if (inRect(px, py, UI.shopSubBtn))  { host.AudioBus.play("tap"); host.gotoMenu(); return; }
      if (inRect(px, py, UI.shopTabBp))   { shopTab = "bp"; host.AudioBus.play("tab"); return; }
      if (inRect(px, py, UI.shopTabItem)) { shopTab = "items"; host.AudioBus.play("tab"); return; }
      for (var si = 0; si < UI.shopCards.length; si++) {
        var sc = UI.shopCards[si];
        if (inRect(px, py, sc.btn)) {
          var ok = (shopTab === "bp") ? buyBlueprint(sc.id) : buyStarItem(sc.id);
          if (!ok) host.AudioBus.play("hit");
          return;
        }
      }
    }
  }

  function onMove(sceneName, px, py) {
    if (sceneName === "inc_game" && incDrag && run && run.selected && run.phase === "play" && !runAnim) {
      var dx = px - incDrag.ox, dy = py - incDrag.oy;
      if (Math.abs(dx) < 14 && Math.abs(dy) < 14) { incPreview = null; return; }
      incDrag.moved = true;
      var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      incPreview = previewSlide(run.selected.x, run.selected.y, dir);
      return;
    }
    if (sceneName === "inc_tree" && treeDrag) {
      treeCam.x = Math.max(-280, Math.min(280, treeDrag.cx + (px - treeDrag.ox)));
      treeCam.y = Math.max(-280, Math.min(280, treeDrag.cy + (py - treeDrag.oy)));
    }
  }

  function onUp(sceneName) {
    if (sceneName === "inc_game" && incDrag) {
      if (incPreview && run && run.selected) executeMove(run.selected.x, run.selected.y, incPreview.dir);
      else if (incDrag.moved) host.AudioBus.play("hit");
      incDrag = null; incPreview = null;
    }
    if (sceneName === "inc_tree") treeDrag = null;
  }

  function openTree() {
    updateLayout();
    for (var i = 0; i < TECH_NODES.length; i++) {
      if (canBuyNode(TECH_NODES[i])) { treeSelected = TECH_NODES[i].id; break; }
    }
    atlasOpen = false;
    host.setScene("inc_tree");
    host.wakeLoop(800);
  }

  function openShop() {
    updateLayout();
    host.setScene("inc_shop");
    host.wakeLoop(800);
  }

  function init(h) {
    host = h;
    updateLayout();
  }

  var api = {
    ZONES: ZONES, TECH_NODES: TECH_NODES, STAR_BLUEPRINTS: STAR_BLUEPRINTS,
    STAR_ITEMS: STAR_ITEMS, ATLAS_TIERS: ATLAS_TIERS, SPECIALS: SPECIALS,
    INC_CORE: INC_CORE, INC_ORE: INC_ORE, INC_PRISM_S: INC_PRISM_S, INC_PRISM_B: INC_PRISM_B,
    fmtNum: fmtNum, defaultIncData: defaultIncData, normalizeIncData: normalizeIncData,
    compactIncForCookie: compactIncForCookie, expandIncFromCookie: expandIncFromCookie,
    init: init, updateLayout: updateLayout, startMiningRun: startMiningRun,
    openTree: openTree, openShop: openShop, executeMove: executeMove, previewSlide: previewSlide,
    pickDraftCard: pickDraftCard, chooseOverdrive: chooseOverdrive,
    buyNode: buyNode, canBuyNode: canBuyNode, countAffordableNodes: countAffordableNodes,
    calcPrestigeGain: calcPrestigeGain, triggerSupernova: triggerSupernova,
    buyBlueprint: buyBlueprint, buyStarItem: buyStarItem, useActiveItem: useActiveItem,
    togglePrismPlace: togglePrismPlace, handlePrismPlaceAt: handlePrismPlaceAt,
    syncCampaignStars: syncCampaignStars, rewardDailyStarCoins: rewardDailyStarCoins,
    rewardEndlessFloorCoins: rewardEndlessFloorCoins,
    checkOfflineEarnings: checkOfflineEarnings, claimOfflineEarnings: claimOfflineEarnings,
    getMultipliers: getMultipliers, getUnlockedZones: getUnlockedZones,
    getRun: function () { return run; },
    getOfflinePopup: function () { return offlinePopup; },
    setShopTab: function (t) { shopTab = t === "items" ? "items" : "bp"; },
    tick: tick, isActive: isActive, draw: draw, onDown: onDown, onMove: onMove, onUp: onUp
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.PlanetIncremental = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));
