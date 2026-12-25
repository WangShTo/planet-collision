/* ============================================================================
 * 《星球碰撞》v0.5 星核增量引擎 + 星座科技树 + 星辉军械库 (prototype/incremental.js)
 * ----------------------------------------------------------------------------
 * - 零外部依赖、UMD 兼容（浏览器 window.PlanetIncremental + Node 自动化审计）
 * - 严格遵守移动端 GPU 护栏：LOW_GPU 下 0 次 ctx.shadowBlur，无阻塞弹窗
 * - 核心闭环：短局燃料采矿 → 撞破星核进狂热 + 3选1突变 → 终局引力坍缩跳乘区
 *             → 可拖拽星空星座树（18 节点）→ 3 大星域扩盘（4×4→5×5→6×6环面）
 *             → 超新星转生（暗物质）+ 离线采集舰队 + 2048 子游戏星辉币双向联动
 * ============================================================================ */
(function (root) {
  "use strict";

  /* ============ 常量与数据表 ============ */

  var INC_EMPTY = 0;
  var INC_CORE = -101;
  var INC_ORE = -102;
  var INC_PRISM_S = -2; // '/'
  var INC_PRISM_B = -3; // '\'

  var DIRS = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 }
  };

  var SPECIALS = {
    normal:    { name: "行星",     icon: "",   col: "#5EF2FF", desc: "常规合体星球" },
    pulse:     { name: "脉冲星",   icon: "⚡", col: "#38BDF8", desc: "合并释放十字闪电，穿透砸矿与充能" },
    magnet:    { name: "引力子",   icon: "🧲", col: "#34D399", desc: "停驻时吸附周围 8 格星球聚堆" },
    nova:      { name: "新星弹",   icon: "💣", col: "#FB923C", desc: "撞核/合并引爆 3×3 范围炸矿变现" },
    wild:      { name: "液态百搭", icon: "🪞", col: "#F472B6", desc: "无视数值，撞任意星球直接融合翻倍" },
    blackhole: { name: "贪食黑洞", icon: "🕳", col: "#C084FC", desc: "沿途见球就吞，每吞 1 颗本局倍率+35%" }
  };

  var ZONES = [
    {
      id: 1, name: "近地金矿带", sub: "4×4 · 破核初爽",
      cols: 4, rows: 4, wrap: false,
      dustBase: 1, coreHpBase: 12, coreHpMul: 2.55,
      initOres: 2, initPrisms: 1, col: "#5EF2FF", unlockNode: null
    },
    {
      id: 2, name: "折光晶域", sub: "5×5 · 双棱镜高倍折射",
      cols: 5, rows: 5, wrap: false,
      dustBase: 4.5, coreHpBase: 55, coreHpMul: 2.65,
      initOres: 3, initPrisms: 2, col: "#E879F9", unlockNode: "n_zone2"
    },
    {
      id: 3, name: "奇点环面", sub: "6×6 · 无墙穿屏翻倍",
      cols: 6, rows: 6, wrap: true,
      dustBase: 22, coreHpBase: 260, coreHpMul: 2.75,
      initOres: 4, initPrisms: 3, col: "#FBBF24", unlockNode: "n_zone3"
    }
  ];

  // 12 阶宇宙星体图鉴（每首次解锁 1 阶永久全局产出 +15%）
  var ATLAS_TIERS = [
    { v: 2,    name: "微陨尘",   col: "#94A3B8" },
    { v: 4,    name: "铁核星",   col: "#60A5FA" },
    { v: 8,    name: "霜卫二",   col: "#38BDF8" },
    { v: 16,   name: "熔岩行星", col: "#2DD4BF" },
    { v: 32,   name: "气态巨星", col: "#FBBF24" },
    { v: 64,   name: "红矮星",   col: "#FB923C" },
    { v: 128,  name: "蓝超巨星", col: "#F472B6" },
    { v: 256,  name: "白矮星",   col: "#C084FC" },
    { v: 512,  name: "中子星",   col: "#818CF8" },
    { v: 1024, name: "脉冲天体", col: "#22D3EE" },
    { v: 2048, name: "耀斑恒星", col: "#FDE047" },
    { v: 4096, name: "奇点类星", col: "#F43F5E" }
  ];

  // 18 节点可拖拽暗黑星空星座树（x, y 为相对画布中心的逻辑偏移）
  var TECH_NODES = [
    {
      id: "n_root", name: "星尘采集核", icon: "✦", branch: "core", col: "#5EF2FF",
      x: 0, y: 0, maxLv: 5, baseCost: 20, costMul: 2.2, req: [],
      desc: function (lv) { return "全盘星尘基础产出 +" + (lv * 35) + "%（下级 +" + ((lv + 1) * 35) + "%）"; }
    },
    // 上方支线：燃料与狂热节奏
    {
      id: "n_fuel1", name: "聚变燃料舱", icon: "⛽", branch: "fuel", col: "#34D399",
      x: 0, y: -96, maxLv: 5, baseCost: 30, costMul: 2.3, req: ["n_root"],
      desc: function (lv) { return "每局基础燃料 +" + (lv * 2) + " 步（下级 +" + ((lv + 1) * 2) + " 步）"; }
    },
    {
      id: "n_base_val", name: "高阶星胚", icon: "⬆", branch: "fuel", col: "#34D399",
      x: -96, y: -176, maxLv: 4, baseCost: 80, costMul: 3.1, req: ["n_fuel1"],
      desc: function (lv) { return "补球起跳阶位 " + Math.pow(2, lv + 1) + "（下级起跳 " + Math.pow(2, lv + 2) + "）"; }
    },
    {
      id: "n_fever", name: "狂热超频", icon: "🔥", branch: "fuel", col: "#FBBF24",
      x: 96, y: -176, maxLv: 3, baseCost: 240, costMul: 3.0, req: ["n_fuel1"],
      desc: function (lv) { return "狂热时长 " + (2 + lv) + " 步 · 倍率 ×" + (3 + lv) + "（破核/3连触发）"; }
    },
    {
      id: "n_overdrive", name: "透支赌一把", icon: "🎲", branch: "fuel", col: "#F43F5E",
      x: 0, y: -260, maxLv: 1, baseCost: 1100, costMul: 1, req: ["n_base_val", "n_fever"],
      ruleChange: true,
      desc: function () { return "【规则质变】燃料归零可选透支 2 步：破核或 3 连整局 ×2.5，失败扣 35%"; }
    },

    // 右侧支线：折光弹珠与机械自动化
    {
      id: "n_prism_mul", name: "增幅折光镜", icon: "💎", branch: "prism", col: "#E879F9",
      x: 106, y: 0, maxLv: 4, baseCost: 55, costMul: 2.6, req: ["n_root"],
      desc: function (lv) { return "每次棱镜折射产出 ×" + (1.6 + lv * 0.45).toFixed(2) + "，且开局多送 1 个可摆棱镜"; }
    },
    {
      id: "n_prism_split", name: "三棱分光", icon: "🔱", branch: "prism", col: "#E879F9",
      x: 204, y: -74, maxLv: 1, baseCost: 420, costMul: 1, req: ["n_prism_mul"],
      ruleChange: true,
      desc: function () { return "【规则质变】星球过棱镜时 55% 向反方向分裂幽灵分身星同步扫矿"; }
    },
    {
      id: "n_rebound", name: "墙角折返", icon: "↩", branch: "prism", col: "#F472B6",
      x: 204, y: 74, maxLv: 1, baseCost: 850, costMul: 1, req: ["n_prism_mul"],
      ruleChange: true,
      desc: function () { return "【规则质变】星球撞到边界不再傻停，自动 180° 弹性折返二次撞击"; }
    },
    {
      id: "n_cannon", name: "自动轨道炮", icon: "🛰", branch: "prism", col: "#FB923C",
      x: 300, y: 0, maxLv: 3, baseCost: 2400, costMul: 3.2, req: ["n_prism_split", "n_rebound"],
      ruleChange: true,
      desc: function (lv) { return "【规则质变】每走 1 步，边缘炮台自动齐射 " + (lv || 1) + " 道激光轰矿砸核"; }
    },

    // 左侧支线：异能星球与化学反应
    {
      id: "n_pulse", name: "脉冲星觉醒", icon: "⚡", branch: "elem", col: "#38BDF8",
      x: -106, y: 0, maxLv: 3, baseCost: 45, costMul: 2.6, req: ["n_root"],
      ruleChange: true,
      desc: function (lv) { return "解锁 ⚡ 脉冲星（合并放十字闪电砸核并翻倍沿途星，Lv" + Math.max(1, lv) + " 强化）"; }
    },
    {
      id: "n_magnet", name: "引力子聚星", icon: "🧲", branch: "elem", col: "#34D399",
      x: -204, y: -74, maxLv: 3, baseCost: 150, costMul: 2.7, req: ["n_pulse"],
      ruleChange: true,
      desc: function (lv) { return "解锁 🧲 引力子（落定吸附周围 8 格聚堆，下一推轻松 4 连合）"; }
    },
    {
      id: "n_nova", name: "新星核爆弹", icon: "💣", branch: "elem", col: "#FB923C",
      x: -204, y: 74, maxLv: 3, baseCost: 380, costMul: 2.8, req: ["n_pulse"],
      ruleChange: true,
      desc: function () { return "解锁 💣 新星弹（3×3 爆矿重创星核；撞脉冲星触发十字核爆 ×3！）"; }
    },
    {
      id: "n_shock1", name: "链式多米诺", icon: "💥", branch: "elem", col: "#FBBF24",
      x: -300, y: 0, maxLv: 1, baseCost: 1500, costMul: 1, req: ["n_magnet", "n_nova"],
      ruleChange: true,
      desc: function () { return "【规则质变】冲击波门槛降为 1 次合并即触发，连环爆矿停不下来"; }
    },

    // 下方支线：星核暴击、扩盘星域、离线舰队与超新星转生
    {
      id: "n_core_loot", name: "星核裂变钻", icon: "⛏", branch: "zone", col: "#FBBF24",
      x: 0, y: 96, maxLv: 5, baseCost: 35, costMul: 2.4, req: ["n_root"],
      desc: function (lv) { return "对星核伤害 & 破核掉落 +" + (lv * 45) + "%（下级 +" + ((lv + 1) * 45) + "%）"; }
    },
    {
      id: "n_zone2", name: "星域2·折光晶域", icon: "🌌", branch: "zone", col: "#E879F9",
      x: -96, y: 176, maxLv: 1, baseCost: 580, costMul: 1, req: ["n_core_loot"],
      ruleChange: true,
      desc: function () { return "【星域扩盘】解锁 5×5 折光晶域（基础星尘 ×4.5，双棱镜三金矿）"; }
    },
    {
      id: "n_offline", name: "离线采集舰队", icon: "🛸", branch: "zone", col: "#6EE7B7",
      x: 96, y: 176, maxLv: 4, baseCost: 1100, costMul: 2.8, req: ["n_core_loot"],
      ruleChange: true,
      desc: function (lv) { return "退出游戏按最高单局效率自动后台挖矿（" + ((lv + 1) * 18) + "%/分钟，上限12h）"; }
    },
    {
      id: "n_zone3", name: "星域3·奇点环面", icon: "🌀", branch: "zone", col: "#FBBF24",
      x: -96, y: 264, maxLv: 1, baseCost: 6500, costMul: 1, req: ["n_zone2"],
      ruleChange: true,
      desc: function () { return "【星域扩盘】解锁 6×6 无墙环面星域（穿屏一次产尘 ×2，基数 ×22）"; }
    },
    {
      id: "n_supernova", name: "超新星转生", icon: "☄", branch: "prestige", col: "#C084FC",
      x: 96, y: 264, maxLv: 99, baseCost: 0, costMul: 1, req: ["n_zone2"],
      isPrestige: true,
      desc: function () { return "累计星尘 ≥ 12K 可引爆超新星，重置基础树换取永久 🟣 暗物质（每点 +50% 全局产出）"; }
    },
    {
      id: "n_dm_boost", name: "暗物质恒星核", icon: "🟣", branch: "prestige", col: "#C084FC",
      x: 0, y: 342, maxLv: 5, baseCost: 1, costMul: 2.2, req: ["n_supernova"],
      currency: "dm", ruleChange: true,
      desc: function (lv) { return "消耗暗物质：全局产尘 ×" + Math.pow(2, lv) + "（下级 ×" + Math.pow(2, lv + 1) + "）且开局赠送高阶脉冲星"; }
    }
  ];

  var NODE_MAP = {};
  for (var ni = 0; ni < TECH_NODES.length; ni++) NODE_MAP[TECH_NODES[ni].id] = TECH_NODES[ni];

  // 星辉军械库：用 2048 闯关/每日/无尽赚取的「★ 星辉币」购买永久蓝图与局内道具
  var STAR_BLUEPRINTS = [
    { id: "bp_wild",        name: "液态百搭星蓝图", icon: "🪞", cost: 8,  col: "#F472B6", desc: "采矿补球 15% 概率出百搭星，撞任意球直接合体翻倍" },
    { id: "bp_prism_slot",  name: "随身棱镜槽 +1",  icon: "💎", cost: 12, col: "#E879F9", desc: "每局开局额外自带 1 个可自由摆放在空位的增幅棱镜" },
    { id: "bp_core_crack",  name: "先手破甲脉冲",   icon: "⚡", cost: 15, col: "#38BDF8", desc: "每局开局自动轰掉星核 25% 护盾，第 1 步直冲破核" },
    { id: "bp_blackhole",   name: "贪食黑洞蓝图",   icon: "🕳", cost: 18, col: "#C084FC", desc: "解锁贪食黑洞星：沿途见球就吞，每吞 1 颗本局倍率 +35%" },
    { id: "bp_auto_cannon", name: "伴飞轨道激光",   icon: "🛰", cost: 25, col: "#FB923C", desc: "每推 1 步额外发射 1 道伴飞激光直击星核与金矿" }
  ];

  var STAR_ITEMS = [
    { id: "item_battery", name: "超频电池",   icon: "🔋", cost: 2, col: "#34D399", short: "电池", desc: "局内一键 +3 燃料，并立刻进入 2 步狂热时间（×3 产尘）" },
    { id: "item_drill",   name: "星核钻头",   icon: "💥", cost: 3, col: "#FB923C", short: "钻头", desc: "一键重创主星核 40% 血量，同时震碎全场金矿爆星尘" },
    { id: "item_magnet",  name: "聚星磁暴",   icon: "🧲", cost: 2, col: "#38BDF8", short: "磁暴", desc: "全盘引力脉冲，把外圈所有星球向中心拉拢并触发充能" },
    { id: "item_mutate",  name: "异能注入器", icon: "🧬", cost: 3, col: "#F472B6", short: "变异", desc: "把场上随机 2 颗普通球翻倍并变异成脉冲/新星/百搭星" }
  ];

  // 破核弹出：局内 1 秒秒选临时强化卡（3 选 1）
  var DRAFT_CARDS = [
    { id: "d_prism2",  name: "镜面谐振",   icon: "💎", col: "#E879F9", desc: "本局折光倍率再 ×1.8，并立刻补 1 个随身棱镜" },
    { id: "d_fuel3",   name: "裂变回燃",   icon: "⛽", col: "#34D399", desc: "立刻回复 +3 燃料，且本局连合收益翻倍" },
    { id: "d_double",  name: "全盘跃迁",   icon: "⚡", col: "#38BDF8", desc: "场上全部现有星球数值立刻 ×2，下一推直接起飞" },
    { id: "d_special", name: "异能空投",   icon: "💣", col: "#FB923C", desc: "在盘面空降 2 颗高阶异能星（脉冲/新星/百搭）" },
    { id: "d_ore",     name: "黄金矿潮",   icon: "✨", col: "#FBBF24", desc: "立刻喷发额外破核星尘，且星核伤倍 +60%" }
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
      runTotalDust: 0, // 本次转生周期累计星尘
      bestRunDust: 0,
      darkMatter: 0,
      prestiges: 0,
      zone: 1,
      runs: 0,
      coreKills: 0,
      nodes: {},
      blueprints: {},
      items: { item_battery: 1, item_drill: 1, item_magnet: 0, item_mutate: 0 },
      trialStars: 6, // 新档案赠 6 枚试用星辉币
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
    // 自动对账老存档里已有的闯关星星，确保老玩家已有星数直接换算成可用星辉币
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
      d: Math.floor(inc.dust || 0),
      td: Math.floor(inc.totalDust || 0),
      rt: Math.floor(inc.runTotalDust || 0),
      br: Math.floor(inc.bestRunDust || 0),
      dm: inc.darkMatter | 0,
      pr: inc.prestiges | 0,
      z: inc.zone | 0,
      rn: inc.runs | 0,
      ck: inc.coreKills | 0,
      nd: inc.nodes || {},
      bp: inc.blueprints || {},
      it: inc.items || {},
      ts: inc.trialStars | 0,
      gc: inc.grantedCampaignStars | 0,
      ec: inc.endlessCoinsEarned | 0,
      dt: inc.discoveredTiers || {},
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

  /* ============ 主引擎实例 ============ */

  var host = null;

  var run = null;
  var runAnim = null;
  var beams = [];       // { x1,y1,x2,y2,col,t,max,w }
  var rings = [];       // { x,y,r,maxR,col,t,max }
  var incDrag = null;
  var incPreview = null;
  var incToast = null;
  var offlinePopup = null; // { sec, dust }
  var atlasOpen = false;

  // 星座树视口与交互状态
  var treeCam = { x: 0, y: 12, scale: 0.92 };
  var treeSelected = "n_root";
  var treeDrag = null;

  // 星辉军械库状态
  var shopTab = "bp"; // "bp" | "items"
  var shopScroll = 0;
  var shopDrag = null;

  // 布局缓存
  var UI = {
    board: { x: 20, y: 132, size: 320, cols: 4, rows: 4, cell: 80, gap: 6, offX: 0, offY: 0 },
    backBtn: { x: 12, y: 14, w: 36, h: 36 },
    zonePill: { x: 110, y: 14, w: 170, h: 30 },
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
    var inc = getInc();
    var base = inc.runTotalDust || 0;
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
    for (var i = 0; i < TECH_NODES.length; i++) {
      if (canBuyNode(TECH_NODES[i])) cnt++;
    }
    return cnt;
  }

  function getAtlasCount() {
    var dt = getInc().discoveredTiers || {};
    var c = 0;
    for (var i = 0; i < ATLAS_TIERS.length; i++) {
      if (dt[String(ATLAS_TIERS[i].v)]) c++;
    }
    return c;
  }

  function getMultipliers() {
    var inc = getInc();
    var cStars = getCampaignStars();
    var starMul = 1 + cStars * 0.05;                         // 每颗 2048 闯关星 +5%
    var rootMul = 1 + nodeLv("n_root") * 0.35;               // 核心树基础倍率
    var dmPassive = 1 + (inc.darkMatter || 0) * 0.5;         // 每点暗物质 +50%
    var dmNode = Math.pow(2, nodeLv("n_dm_boost"));          // 暗物质恒星核 ×2^lv
    var atlasMul = 1 + Math.max(0, getAtlasCount() - 2) * 0.15; // 图鉴每新增 1 阶 +15%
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

  /* ============ 2048 子游戏星辉币联动接口 ============ */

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
    showToast("已解锁永久蓝图：" + bp.icon + " " + bp.name);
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
    showToast("已购买 " + it.icon + " " + it.name + "（持有 " + inc.items[itemId] + "）");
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
    var ratePerMin = 0.18 * offLv; // Lv1=18%/min, Lv4=72%/min of bestRunDust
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
    showToast("🛸 离线舰队入账 +" + fmtNum(amt) + " 星尘！");
    return amt;
  }

  /* ============ 星座树购买与超新星转生 ============ */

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

    // 解锁新星域时自动切换过去，给玩家立刻大盘惊喜
    if (nodeId === "n_zone2") inc.zone = 2;
    if (nodeId === "n_zone3") inc.zone = 3;

    host.saveProgress(true);
    host.AudioBus.play(node.ruleChange ? "superchain" : "boost");
    showToast("点亮 " + node.icon + " " + node.name + " Lv." + inc.nodes[nodeId]);
    return true;
  }

  function triggerSupernova() {
    var gain = calcPrestigeGain();
    if (gain < 1) return false;
    var inc = getInc();
    inc.darkMatter = (inc.darkMatter || 0) + gain;
    inc.prestiges = (inc.prestiges || 0) + 1;
    // 保留暗物质永久节点、星辉币、蓝图、道具与图鉴
    var keepDmBoost = nodeLv("n_dm_boost");
    var keepOffline = Math.min(1, nodeLv("n_offline"));
    inc.dust = 0;
    inc.runTotalDust = 0;
    inc.nodes = {};
    if (keepDmBoost > 0) inc.nodes.n_dm_boost = keepDmBoost;
    if (keepOffline > 0) inc.nodes.n_offline = keepOffline;
    inc.zone = keepDmBoost > 0 ? Math.min(2, inc.zone) : 1;
    // 转生也赠 4 枚星辉币
    inc.trialStars = (inc.trialStars || 0) + 4;
    host.saveProgress(true);
    host.AudioBus.play("win");
    host.setFlash(1, "192,132,252");
    host.setScreenShake(9);
    showToast("☄ 超新星坍缩！获得 +" + gain + " 🟣暗物质 & +4 ★星辉币");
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
          showToast("📖 新星体图鉴：" + ATLAS_TIERS[i].name + "（全产出 +15%）");
          break;
        }
      }
    }
  }

  function pickSpawnKind(forceSpecial) {
    var pool = [];
    if (nodeLv("n_pulse") > 0) pool.push({ k: "pulse", w: 12 + nodeLv("n_pulse") * 5 });
    if (nodeLv("n_magnet") > 0) pool.push({ k: "magnet", w: 10 + nodeLv("n_magnet") * 4 });
    if (nodeLv("n_nova") > 0) pool.push({ k: "nova", w: 10 + nodeLv("n_nova") * 4 });
    if (hasBp("bp_wild")) pool.push({ k: "wild", w: 15 });
    if (hasBp("bp_blackhole")) pool.push({ k: "blackhole", w: 11 });

    if (!pool.length) return "normal";
    var totalW = 0;
    for (var i = 0; i < pool.length; i++) totalW += pool[i].w;
    if (!forceSpecial && Math.random() * 100 > Math.min(58, totalW)) return "normal";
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
      var v = forceVal || (Math.random() < 0.25 ? bv * 2 : bv);
      var k = pickSpawnKind(!!forceSpecial);
      run.grid[pick.y][pick.x] = makeCellObj(v, k);
      discoverTier(v);
      placed++;
    }
    return placed;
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
    grid[cy][cx] = INC_CORE;

    var maxFuel = 10 + nodeLv("n_fuel1") * 2;
    var prismStock = (nodeLv("n_prism_mul") > 0 ? 1 : 0) + (hasBp("bp_prism_slot") ? 1 : 0);
    var prismMul = 1.6 + nodeLv("n_prism_mul") * 0.45;
    var feverDur = 2 + nodeLv("n_fever");
    var feverMul = 3 + nodeLv("n_fever");

    run = {
      zone: z,
      cols: cols,
      rows: rows,
      grid: grid,
      core: { x: cx, y: cy, lv: 1, hp: z.coreHpBase, maxHp: z.coreHpBase, shake: 0 },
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
      phase: "play", // "play" | "draft" | "overdrive" | "crunch" | "summary"
      crunchT: 0,
      crunchItems: [],
      selected: null,
      lastReaction: null
    };

    // 预置增幅棱镜（确保第 1 步就能折光爆核）
    var presetPrisms = [
      { x: Math.max(0, cx - 1), y: Math.max(0, cy - 1), code: INC_PRISM_S },
      { x: Math.min(cols - 1, cx + 1), y: Math.min(rows - 1, cy + 1), code: INC_PRISM_B },
      { x: 0, y: rows - 1, code: INC_PRISM_S }
    ];
    for (var pi = 0; pi < z.initPrisms && pi < presetPrisms.length; pi++) {
      var pp = presetPrisms[pi];
      if (grid[pp.y][pp.x] === INC_EMPTY) grid[pp.y][pp.x] = pp.code;
    }

    // 预置金矿晶簇
    var orePos = [
      { x: cols - 1, y: 0 },
      { x: 0, y: rows - 1 },
      { x: cols - 1, y: rows - 1 },
      { x: 0, y: 0 }
    ];
    for (var oi = 0; oi < z.initOres && oi < orePos.length; oi++) {
      var op = orePos[oi];
      if (grid[op.y][op.x] === INC_EMPTY) grid[op.y][op.x] = INC_ORE;
    }

    // 保证首屏立刻有一对可直线连合 + 撞核的起手阵型（10 秒首爽）
    var bv = baseSpawnVal();
    var left1 = cx - 1 >= 0 ? { x: cx - 1, y: cy } : null;
    var left2 = cx - 2 >= 0 ? { x: cx - 2, y: cy } : null;
    var up1 = cy - 1 >= 0 ? { x: cx, y: cy - 1 } : null;
    if (left1 && grid[left1.y][left1.x] === INC_EMPTY) grid[left1.y][left1.x] = makeCellObj(bv, "normal");
    if (left2 && grid[left2.y][left2.x] === INC_EMPTY) grid[left2.y][left2.x] = makeCellObj(bv, "normal");
    if (up1 && grid[up1.y][up1.x] === INC_EMPTY) {
      var starterKind = nodeLv("n_dm_boost") > 0 ? "pulse" : pickSpawnKind(false);
      grid[up1.y][up1.x] = makeCellObj(bv * 2, starterKind);
    }
    spawnPlanetsOnRun(cols >= 5 ? 4 : 2, false);

    // 蓝图：先手破甲脉冲
    if (hasBp("bp_core_crack")) {
      var preDmg = Math.max(2, Math.round(run.core.maxHp * 0.25));
      run.core.hp = Math.max(1, run.core.hp - preDmg);
      run.core.shake = 0.28;
    }

    runAnim = null;
    beams = [];
    rings = [];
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

  // 纯预览轨迹计算（不改 run.grid）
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
        if (cur.k === "blackhole") {
          cur.v = Math.max(cur.v, target.v);
        } else {
          cur.v = Math.max(cur.v, target.v) * 2;
        }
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
      host.spawnFloat(fx, fy, (label ? label + " " : "+") + fmtNum(total) + "✦", col || "#FDE047", total >= 500 ? 15 : 13);
    }
    return total;
  }

  function damageCore(rawDmg, srcLabel) {
    if (!run || rawDmg <= 0) return 0;
    var coreTechMul = 1 + nodeLv("n_core_loot") * 0.45;
    var dmg = Math.max(1, Math.round(rawDmg * coreTechMul * run.coreDmgDraftMul));
    run.core.hp -= dmg;
    run.core.shake = 0.25;
    var cc = cellCenter(run.core.x, run.core.y);
    host.spawnBurst(cc.x, cc.y, "#FBBF24", 12, 130);
    addRunDust(dmg * 1.4 * run.zone.dustBase, cc.x, cc.y - 16, srcLabel || ("-" + fmtNum(dmg)), "#FBBF24");

    if (run.core.hp <= 0) {
      // 破核大爆发！
      var brokenLv = run.core.lv;
      run.coresBroken++;
      getInc().coreKills = (getInc().coreKills || 0) + 1;
      var lootBase = run.zone.dustBase * 48 * Math.pow(2.15, brokenLv - 1) * coreTechMul;
      addRunDust(lootBase, cc.x, cc.y - 30, "💥 破核Lv." + brokenLv + " +", "#FDE047");
      rings.push({ x: cc.x, y: cc.y, r: 10, maxR: UI.board.size * 0.55, col: "#FDE047", t: 0, max: 0.55 });
      host.spawnBurst(cc.x, cc.y, "#FDE047", 24, 195);
      host.spawnBurst(cc.x, cc.y, "#FFFFFF", 10, 140);
      host.setHitstop(0.055);
      host.setScreenShake(9);
      host.setFlash(0.95, "253,224,71");
      host.AudioBus.play("shatter", { x: run.core.x });
      host.AudioBus.play("superchain", { delay: 0.05 });

      // 触发狂热时间
      run.feverLeft = Math.max(run.feverLeft, run.feverDur);
      host.spawnFloat(cc.x, cc.y + 18, "🔥 狂热时间 ×" + run.feverMul + "!", "#F472B6", 15.5);

      // 高阶破核偶发掉落 1 枚星辉币
      if (brokenLv >= 2) {
        getInc().trialStars = (getInc().trialStars || 0) + 1;
        host.spawnFloat(cc.x, cc.y + 34, "+1 ★星辉币", "#FDE047", 13);
      }

      // 升阶重生星核
      run.core.lv = brokenLv + 1;
      run.core.maxHp = Math.round(run.zone.coreHpBase * Math.pow(run.zone.coreHpMul, run.core.lv - 1));
      run.core.hp = run.core.maxHp;

      // 弹出 3 选 1 局内强化卡
      var pool = DRAFT_CARDS.slice();
      var picks = [];
      for (var k = 0; k < 3 && pool.length; k++) {
        var idx = Math.floor(Math.random() * pool.length);
        picks.push(pool.splice(idx, 1)[0]);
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
    beams.push({ x1: b.x, y1: pc.y, x2: b.x + b.size, y2: pc.y, col: "#38BDF8", t: 0, max: 0.38, w: bonusMul > 1 ? 8 : 4.5 });
    beams.push({ x1: pc.x, y1: b.y, x2: pc.x, y2: b.y + b.size, col: "#38BDF8", t: 0, max: 0.38, w: bonusMul > 1 ? 8 : 4.5 });
    host.AudioBus.play("boost", { x: px });
    var hitCore = false;
    for (var x = 0; x < run.cols; x++) {
      if (x === px) continue;
      var c = run.grid[py][x];
      if (c === INC_ORE) shatterOreAt(x, py, 1.5 * mul);
      else if (c === INC_CORE) hitCore = true;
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
      else if (c2 === INC_CORE) hitCore = true;
      else if (isPlanet(c2)) {
        c2.v = Math.min(8192, c2.v * 2);
        discoverTier(c2.v);
        var tc2 = cellCenter(px, y);
        host.spawnBurst(tc2.x, tc2.y, "#38BDF8", 6, 85);
      }
    }
    if (hitCore) damageCore(val * 1.4 * mul, "⚡电击");
    addRunDust(val * 2.5 * mul * run.zone.dustBase, pc.x, pc.y - 18, bonusMul > 1 ? "⚡💥十字核爆 +" : "⚡脉冲 +", "#38BDF8");
  }

  function triggerNovaBlast(nx, ny, val, bonusMul) {
    var nc = cellCenter(nx, ny);
    var mul = (bonusMul || 1) * (1 + nodeLv("n_nova") * 0.35);
    rings.push({ x: nc.x, y: nc.y, r: 8, maxR: UI.board.cell * 1.85, col: "#FB923C", t: 0, max: 0.45 });
    host.spawnBurst(nc.x, nc.y, "#FB923C", 20, 175);
    host.AudioBus.play("shockwave", { x: nx });
    host.setScreenShake(6.5);
    var dustSum = val * 3;
    var hitCore = false;
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        var tx = nx + dx, ty = ny + dy;
        if (tx < 0 || tx >= run.cols || ty < 0 || ty >= run.rows) continue;
        var c = run.grid[ty][tx];
        if (c === INC_ORE) shatterOreAt(tx, ty, 2 * mul);
        else if (c === INC_CORE) hitCore = true;
        else if (isPlanet(c)) dustSum += c.v * 1.5;
      }
    }
    if (hitCore) damageCore(val * 2.2 * mul, "💣新星轰炸");
    addRunDust(dustSum * mul * run.zone.dustBase, nc.x, nc.y - 14, "💣3×3爆矿 +", "#FB923C");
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
      host.spawnFloat(mc.x, mc.y - 18, "🧲 吸附 " + pulled + " 颗!", "#34D399", 13);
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
      addRunDust(eatenVal * 6 * run.zone.dustBase, bc.x, bc.y - 22, "🧲🕳 奇点吸尘 +", "#C084FC");
      damageCore(eatenVal * 1.8, "🕳奇点压榨");
      host.setScreenShake(8);
    }
  }

  function fireOrbitalCannons() {
    var shots = nodeLv("n_cannon") + (hasBp("bp_auto_cannon") ? 1 : 0);
    if (shots <= 0 || !run) return;
    var b = UI.board;
    for (var s = 0; s < shots; s++) {
      // 优先打金矿，否则直击星核
      var target = null;
      for (var y = 0; y < run.rows && !target; y++) {
        for (var x = 0; x < run.cols && !target; x++) {
          if (run.grid[y][x] === INC_ORE) target = { x: x, y: y, ore: true };
        }
      }
      if (!target) target = { x: run.core.x, y: run.core.y, ore: false };
      var tc = cellCenter(target.x, target.y);
      var fromX = (s % 2 === 0) ? b.x : (b.x + b.size);
      var fromY = b.y - 12;
      beams.push({ x1: fromX, y1: fromY, x2: tc.x, y2: tc.y, col: "#FB923C", t: 0, max: 0.34, w: 3.5 });
      if (target.ore) {
        shatterOreAt(target.x, target.y, 1.4);
      } else {
        damageCore(baseSpawnVal() * (2 + nodeLv("n_cannon")), "🛰轨道炮");
      }
    }
  }

  // 执行一步采矿滑行（核心物理 + 异能 + 化学反应 + 破核 + 狂热）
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
    var reactions = [];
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
          didWrap = true;
          wraps++;
        } else if (canRebound && !reboundUsed && path.length > 1) {
          reboundUsed = true;
          dir = oppositeDir(dir);
          var wc = cellCenter(x, y);
          host.spawnFloat(wc.x, wc.y - 12, "↩ 墙角折返!", "#F472B6", 12.5);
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

          // 规则质变：三棱分光（55% 沿反方向裂出一道幽灵扫矿射线）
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
              else if (gc === INC_CORE) { damageCore(cur.v * run.prismMul, "🔱分光穿刺"); break; }
              gx += rd.dx; gy += rd.dy;
            }
            var ec = cellCenter(endX, endY);
            beams.push({ x1: prc.x, y1: prc.y, x2: ec.x, y2: ec.y, col: "#E879F9", t: 0, max: 0.42, w: 4 });
            addRunDust(cur.v * 3 * run.prismMul * run.zone.dustBase, prc.x, prc.y - 16, "🔱三棱分光 +", "#E879F9");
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
        var coreMul = (1 + merges * 0.9) * Math.pow(run.prismMul, bounces) * Math.pow(2, wraps);
        damageCore(cur.v * coreMul, bounces > 0 ? "💎折光重击" : "撞核");
        path.push({ x: nx, y: ny });
        path.push({ x: x, y: y });
        if (cur.k === "nova") novaAt = { x: x, y: y, v: cur.v, mul: 1 };
        break;
      } else if (isPlanet(cell) && canMergePlanets(cur, cell)) {
        merges++;
        var aK = cur.k, bK = cell.k;
        var mergedKind = "normal";

        // 贪食黑洞吸收
        if (aK === "blackhole" || bK === "blackhole") {
          mergedKind = "blackhole";
          var eatenV = (aK === "blackhole") ? cell.v : cur.v;
          cur.v = Math.max(cur.v, cell.v);
          run.bhEaten++;
          run.bhMul = +(run.bhMul + 0.35).toFixed(2);
          var bhc = cellCenter(nx, ny);
          addRunDust(eatenV * 4 * run.zone.dustBase, bhc.x, bhc.y - 14, "🕳吞噬 ×" + run.bhMul, "#C084FC");
          if (aK === "magnet" || bK === "magnet") {
            bhVortexAt = { x: nx, y: ny };
            reactions.push("奇点吸尘");
          }
        } else {
          cur.v = Math.max(cur.v, cell.v) * 2;
          discoverTier(cur.v);
          // 跨属性化学反应判定
          if ((aK === "pulse" && bK === "nova") || (aK === "nova" && bK === "pulse")) {
            mergedKind = "pulse";
            pulseAt = { x: nx, y: ny, v: cur.v, mul: 3 };
            novaAt = { x: nx, y: ny, v: cur.v, mul: 2 };
            reactions.push("⚡💥 十字核爆");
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
        host.spawnBurst(mc.x, mc.y, host.tileStyle(cur.v).s, 10 + Math.min(10, merges * 3), 120 + merges * 22);
        host.AudioBus.play("merge", { comboIdx: merges - 1, level: cur.v, x: nx });
      } else {
        break;
      }
    }

    // 落地放回（避免覆写棱镜/星核）
    if (run.grid[y][x] === INC_EMPTY) {
      run.grid[y][x] = cur;
    } else {
      // 回溯到最后一个空格
      for (var pi2 = path.length - 1; pi2 >= 0; pi2--) {
        var pt = path[pi2];
        if (run.grid[pt.y][pt.x] === INC_EMPTY) {
          x = pt.x; y = pt.y;
          run.grid[y][x] = cur;
          break;
        }
      }
    }

    if (cur.k === "magnet") magnetAt = { x: x, y: y };

    // 执行触发的异能效果
    if (pulseAt) triggerPulseCross(pulseAt.x, pulseAt.y, pulseAt.v, pulseAt.mul);
    if (novaAt) triggerNovaBlast(novaAt.x, novaAt.y, novaAt.v, novaAt.mul);
    if (bhVortexAt) triggerSingularityVortex(bhVortexAt.x, bhVortexAt.y);
    if (magnetAt) triggerMagnetPull(magnetAt.x, magnetAt.y);

    // 冲击波（默认 ≥2 连合，点亮链式多米诺或狂热期间 1 连合即发！）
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
        else if (run.grid[ay][ax] === INC_CORE) damageCore(cur.v * 1.1, "💥冲击波");
      }
    }

    // 3 连合直接激发狂热时间！
    if (merges >= 3) {
      run.feverLeft = Math.max(run.feverLeft, run.feverDur);
      host.setHitstop(0.04);
      host.setScreenShake(6.5);
      host.AudioBus.play("superchain", { delay: 0.03 });
    }

    if (merges > run.maxCombo) run.maxCombo = merges;
    if (reactions.length) run.lastReaction = reactions[0];

    // 透支赌一把达标判定
    if (run.overdriveActive && (merges >= 3 || run.pendingDraft)) {
      run.overdriveHit = true;
    }

    // 边缘自动轨道炮齐射
    fireOrbitalCannons();

    // 结算本步燃料与补球
    run.moves++;
    var prof = host.getProgress().profile;
    if (prof) {
      prof.totalMoves = (prof.totalMoves || 0) + 1;
      prof.totalMerges = (prof.totalMerges || 0) + merges;
    }

    if (run.feverLeft > 0) {
      run.feverLeft--;
    } else {
      run.fuel = Math.max(0, run.fuel - 1);
    }

    // 补球与补金矿（保持盘面鲜活）
    var emptyCnt = emptyCellsOf(run.grid, run.cols, run.rows).length;
    if (emptyCnt >= 2) spawnPlanetsOnRun(emptyCnt >= 6 ? 2 : 1, false);
    if (run.moves % 3 === 0) {
      var emp2 = emptyCellsOf(run.grid, run.cols, run.rows);
      if (emp2.length >= 3) {
        var op = emp2[Math.floor(Math.random() * emp2.length)];
        run.grid[op.y][op.x] = INC_ORE;
      }
    }

    // 播放滑行残影动画
    runAnim = { path: path, tile: { v: cur.v, k: cur.k }, t: 0, dur: Math.min(0.22, 0.08 + path.length * 0.025) };
    run.selected = null;
    incPreview = null;

    // 判定破核选卡 / 透支 / 终局坍缩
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
    var cc = cellCenter(run.core.x, run.core.y);
    if (cardId === "d_prism2") {
      run.prismMul = +(run.prismMul * 1.8).toFixed(2);
      run.prismStock += 1;
      showToast("💎 折光倍率提升至 ×" + run.prismMul + " +1棱镜");
    } else if (cardId === "d_fuel3") {
      run.fuel += 3;
      run.comboBonusMul *= 2;
      showToast("⛽ +3 燃料 & 连合产尘翻倍！");
    } else if (cardId === "d_double") {
      for (var y = 0; y < run.rows; y++) {
        for (var x = 0; x < run.cols; x++) {
          if (isPlanet(run.grid[y][x])) {
            run.grid[y][x].v = Math.min(8192, run.grid[y][x].v * 2);
            discoverTier(run.grid[y][x].v);
          }
        }
      }
      showToast("⚡ 全盘星球数值 ×2！");
    } else if (cardId === "d_special") {
      spawnPlanetsOnRun(2, true, baseSpawnVal() * 2);
      showToast("💣 空降 2 颗高阶异能星！");
    } else if (cardId === "d_ore") {
      run.coreDmgDraftMul = +(run.coreDmgDraftMul + 0.6).toFixed(2);
      addRunDust(run.zone.dustBase * 55 * run.core.lv, cc.x, cc.y - 20, "✨矿潮 +", "#FDE047");
    }
    run.pendingDraft = null;
    host.AudioBus.play("boost");
    if (run.fuel <= 0 && run.feverLeft <= 0) {
      handleFuelDepleted();
    } else {
      run.phase = "play";
    }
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
      showToast("🎲 透支 2 步开始！打出 3 连合或破核整局 ×2.5！");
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
        if (isPlanet(c)) {
          items.push({ x: x, y: y, v: c.v, k: c.k });
          sumVal += c.v;
        }
      }
    }
    var m = getMultipliers();
    var crunchMul = (1 + run.maxCombo * 0.35) * run.bhMul;
    run.crunchItems = items;
    run.crunchBonus = Math.round(sumVal * 2.5 * run.zone.dustBase * crunchMul * m.total);

    var gross = run.dustEarned + run.crunchBonus;
    if (run.overdriveActive) {
      gross = run.overdriveHit ? Math.round(gross * 2.5) : Math.round(gross * 0.65);
    }
    run.finalDust = Math.max(10, gross);

    // 立刻入账，防玩家中途关网页丢失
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

  /* ============ 局内棱镜摆放 + 4 种星币主动道具 ============ */

  function togglePrismPlace() {
    if (!run || run.phase !== "play") return false;
    if (run.prismStock <= 0 && !run.placePrismMode) {
      showToast("随身棱镜已用完（点星座树「增幅折光镜」或军械库扩容）");
      host.AudioBus.play("hit");
      return false;
    }
    run.placePrismMode = !run.placePrismMode;
    run.selected = null;
    incPreview = null;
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
      showToast("已部署增幅棱镜（点击棱镜可旋转 / ↔ \\）");
      return true;
    }
    return false;
  }

  function useActiveItem(itemId) {
    if (!run || run.phase !== "play") return false;
    var inc = getInc();
    var have = (inc.items && inc.items[itemId]) ? (inc.items[itemId] | 0) : 0;
    if (have <= 0) {
      showToast("库存不足 · 去「★ 军械库」用 2048 试炼星币购买！");
      host.AudioBus.play("hit");
      return false;
    }
    inc.items[itemId] = have - 1;
    var cc = cellCenter(run.core.x, run.core.y);

    if (itemId === "item_battery") {
      run.fuel += 3;
      run.feverLeft = Math.max(run.feverLeft, 2);
      host.AudioBus.play("boost");
      host.spawnFloat(cc.x, cc.y - 24, "🔋 +3燃料 · 狂热激活!", "#34D399", 15);
    } else if (itemId === "item_drill") {
      var drillDmg = Math.max(8, Math.ceil(run.core.maxHp * 0.42));
      damageCore(drillDmg, "💥钻头直击");
      for (var y = 0; y < run.rows; y++) {
        for (var x = 0; x < run.cols; x++) {
          if (run.grid[y][x] === INC_ORE) shatterOreAt(x, y, 2);
        }
      }
      if (run.pendingDraft) run.phase = "draft";
    } else if (itemId === "item_magnet") {
      triggerMagnetPull(run.core.x, run.core.y);
      addRunDust(baseSpawnVal() * 12 * run.zone.dustBase, cc.x, cc.y - 18, "🧲磁暴充能 +", "#38BDF8");
    } else if (itemId === "item_mutate") {
      var cands = [];
      for (var my = 0; my < run.rows; my++) {
        for (var mx = 0; mx < run.cols; mx++) {
          if (isPlanet(run.grid[my][mx])) cands.push({ x: mx, y: my });
        }
      }
      var mutKinds = ["pulse", "nova", "wild"];
      for (var k = 0; k < 2 && cands.length; k++) {
        var idx = Math.floor(Math.random() * cands.length);
        var pos = cands.splice(idx, 1)[0];
        var obj = run.grid[pos.y][pos.x];
        obj.v = Math.min(8192, obj.v * 2);
        obj.k = mutKinds[k % mutKinds.length];
        discoverTier(obj.v);
        var pc = cellCenter(pos.x, pos.y);
        host.spawnBurst(pc.x, pc.y, "#F472B6", 14, 140);
      }
      host.AudioBus.play("superchain");
      host.spawnFloat(cc.x, cc.y - 24, "🧬 双星异能变异 ×2!", "#F472B6", 14.5);
    }

    host.saveProgress(true);
    host.wakeLoop(1200);
    return true;
  }

  function showToast(msg) {
    incToast = { msg: msg, t: 2.8 };
  }

  /* ============ 布局计算 ============ */

  function updateLayout() {
    var V = host.getV();
    var cw = V.w, ch = V.h;
    var cols = run ? run.cols : 4;
    var rows = run ? run.rows : 4;

    var headerH = 128, footerH = 114, pad = 16;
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

    UI.backBtn = { x: 12, y: 14, w: 36, h: 36 };
    UI.zonePill = { x: Math.round((cw - 178) / 2), y: 15, w: 178, h: 30 };

    // 底部第 1 排：棱镜 + 4 个星币主动道具
    var row1Y = ch - footerH + 10;
    var gap5 = 6, w5 = Math.floor((cw - 24 - gap5 * 4) / 5);
    UI.toolBtns = [];
    for (var i = 0; i < 5; i++) {
      UI.toolBtns.push({ x: 12 + i * (w5 + gap5), y: row1Y, w: w5, h: 46 });
    }

    // 底部第 2 排：星座树 | 星辉军械库 | 音效
    var row2Y = row1Y + 54;
    var gap3 = 8, w3 = Math.floor((cw - 24 - gap3 * 2) / 3);
    UI.navBtns = [
      { x: 12, y: row2Y, w: w3, h: 38 },
      { x: 12 + w3 + gap3, y: row2Y, w: w3, h: 38 },
      { x: 12 + (w3 + gap3) * 2, y: row2Y, w: cw - 24 - (w3 + gap3) * 2, h: 38 }
    ];

    // 破核 3 选 1 卡片
    var dw = Math.min(cw - 36, 330), dh = 68, dg = 11;
    var dy0 = Math.round(ch / 2 - 76);
    UI.draftRects = [
      { x: (cw - dw) / 2, y: dy0, w: dw, h: dh },
      { x: (cw - dw) / 2, y: dy0 + dh + dg, w: dw, h: dh },
      { x: (cw - dw) / 2, y: dy0 + (dh + dg) * 2, w: dw, h: dh }
    ];

    // 透支赌一把弹窗按钮
    var ow = Math.min(cw - 48, 280);
    UI.odYes = { x: (cw - ow) / 2, y: ch / 2 + 12, w: ow, h: 48 };
    UI.odNo  = { x: (cw - ow) / 2, y: ch / 2 + 72, w: ow, h: 40 };

    // 终局结算按钮
    var sw = Math.min(cw - 44, 296);
    UI.sumTreeBtn  = { x: (cw - sw) / 2, y: ch / 2 + 86,  w: sw, h: 48 };
    UI.sumAgainBtn = { x: (cw - sw) / 2, y: ch / 2 + 144, w: sw, h: 44 };
    UI.sumSubBtn   = { x: (cw - sw) / 2, y: ch / 2 + 196, w: sw, h: 36 };
    UI.offClaimBtn = { x: (cw - 220) / 2, y: ch / 2 + 54, w: 220, h: 46 };

    // 星座树顶部与底部按钮
    UI.treeBack  = { x: 12, y: 14, w: 36, h: 36 };
    UI.treeAtlas = { x: cw - 154, y: 15, w: 68, h: 32 };
    UI.treeMine  = { x: cw - 80,  y: 15, w: 68, h: 32 };
    UI.treeReset = { x: cw - 52,  y: 66, w: 40, h: 32 };
    UI.treeBuyBtn = { x: 20, y: ch - 62, w: cw - 40, h: 46 };

    // 星辉军械库按钮
    UI.shopBack   = { x: 12, y: 14, w: 36, h: 36 };
    UI.shopSubBtn = { x: cw - 134, y: 15, w: 122, h: 32 };
    var stW = Math.floor((cw - 36) / 2);
    UI.shopTabBp   = { x: 14, y: 112, w: stW, h: 36 };
    UI.shopTabItem = { x: 22 + stW, y: 112, w: cw - 36 - stW, h: 36 };
  }

  /* ============ 渲染：星核采矿 (`inc_game`) ============ */

  function drawCoreTile(gx, gy) {
    var ctx = host.getCtx(), lowGpu = host.getLowGpu();
    var b = UI.board, g = b.gap;
    var x = b.x + b.offX + gx * b.cell + g / 2;
    var y = b.y + b.offY + gy * b.cell + g / 2;
    var w = b.cell - g, h = b.cell - g;
    var cx = x + w / 2, cy = y + h / 2;
    var shk = run.core.shake > 0 ? Math.sin(run.core.shake * 75) * 4 : 0;
    var ratio = Math.max(0, Math.min(1, run.core.hp / Math.max(1, run.core.maxHp)));
    var pulse = 0.5 + 0.5 * Math.sin(host.getTime() * 4.2);

    ctx.save();
    ctx.translate(shk, 0);
    host.roundRect(x, y, w, h, Math.max(8, w * 0.2));
    ctx.fillStyle = run.feverLeft > 0 ? "#3B1538" : "#27180B";
    ctx.fill();
    ctx.strokeStyle = run.feverLeft > 0 ? "#F472B6" : "#FBBF24";
    ctx.lineWidth = 2.2;
    if (!lowGpu) { ctx.shadowColor = "#FBBF24"; ctx.shadowBlur = 12 + pulse * 6; }
    ctx.stroke();

    // 发光星核六边形晶体
    var r = w * 0.30;
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 3;
      var px = cx + Math.cos(a) * r, py = cy - 4 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = ratio < 0.35 ? "#FEF08A" : "#F59E0B";
    ctx.fill();

    // 血量越低裂纹越明显
    if (ratio < 0.75) {
      ctx.strokeStyle = "#FFFBEB";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy - 8); ctx.lineTo(cx, cy - 2); ctx.lineTo(cx + r * 0.4, cy - 9);
      if (ratio < 0.4) { ctx.moveTo(cx, cy - 2); ctx.lineTo(cx - r * 0.25, cy + r * 0.45); }
      ctx.stroke();
    }

    host.text("核Lv" + run.core.lv, cx, cy - 1, Math.max(9.5, w * 0.17), "#1A0B02", "center", "bold");

    // 底部血条
    var bw = w - 12, bx = x + 6, by = y + h - 11;
    host.roundRect(bx, by, bw, 5, 2.5);
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();
    host.roundRect(bx, by, Math.max(3, bw * ratio), 5, 2.5);
    ctx.fillStyle = ratio < 0.35 ? "#F43F5E" : "#FDE047"; ctx.fill();
    ctx.restore();
  }

  function drawOreTile(gx, gy) {
    var ctx = host.getCtx();
    var b = UI.board, g = b.gap;
    var x = b.x + b.offX + gx * b.cell + g / 2;
    var y = b.y + b.offY + gy * b.cell + g / 2;
    var w = b.cell - g, cx = x + w / 2, cy = y + w / 2;
    ctx.save();
    host.roundRect(x, y, w, w, Math.max(7, w * 0.18));
    ctx.fillStyle = "rgba(251,191,36,0.14)"; ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
    // 棱晶簇
    var r = w * 0.24;
    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.85, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.85, cy);
    ctx.closePath(); ctx.fill();
    host.text("金矿", cx, y + w - 7, Math.max(9, w * 0.15), "#FDE68A", "center", "bold");
    ctx.restore();
  }

  function drawIncPlanetAt(px, py, obj, isSel, scale) {
    var ctx = host.getCtx(), lowGpu = host.getLowGpu();
    var b = UI.board, g = b.gap;
    var s = (b.cell - g) * (scale || 1);
    var x = px - s / 2, y = py - s / 2;
    var st = host.tileStyle(obj.v);
    var sp = SPECIALS[obj.k] || SPECIALS.normal;

    ctx.save();
    host.roundRect(x, y, s, s, Math.max(8, s * 0.22));
    if (obj.k === "blackhole") {
      ctx.fillStyle = "#120724";
    } else if (obj.k === "wild") {
      ctx.fillStyle = "#3B1248";
    } else {
      ctx.fillStyle = st.f;
    }
    ctx.fill();

    ctx.strokeStyle = obj.k !== "normal" ? sp.col : (isSel ? "#FFFFFF" : st.s);
    ctx.lineWidth = isSel ? 2.6 : (obj.k !== "normal" ? 2.2 : 1.5);
    if (!lowGpu && (isSel || obj.k !== "normal")) {
      ctx.shadowColor = obj.k !== "normal" ? sp.col : st.s;
      ctx.shadowBlur = isSel ? 14 : 9;
    }
    ctx.stroke();

    // 数字
    var txt = obj.k === "blackhole" ? ("×" + run.bhMul.toFixed(1)) : String(obj.v);
    var fz = txt.length >= 4 ? s * 0.27 : (txt.length >= 3 ? s * 0.32 : s * 0.38);
    host.text(txt, px, py + fz * 0.35 + (obj.k !== "normal" ? 5 : 0), Math.max(10, fz), obj.k === "blackhole" ? "#E9D5FF" : st.t, "center", "bold");

    // 异能徽章
    if (obj.k !== "normal" && sp.icon) {
      host.text(sp.icon, px, y + Math.max(12, s * 0.24), Math.max(11, s * 0.24), sp.col, "center", "bold");
    }
    ctx.restore();
  }

  function drawIncGame() {
    if (!run) startMiningRun();
    var ctx = host.getCtx(), V = host.getV(), lowGpu = host.getLowGpu();
    var inc = getInc(), m = getMultipliers();
    host.drawBackground();

    // 狂热全屏紫金氛围边
    if (run.feverLeft > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(244,114,182,0.55)";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, V.w - 6, V.h - 6);
      ctx.restore();
    }

    // 顶部返回按钮
    ctx.save();
    ctx.beginPath();
    ctx.arc(UI.backBtn.x + 18, UI.backBtn.y + 18, 17, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.06)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.2; ctx.stroke();
    host.text("<", UI.backBtn.x + 17, UI.backBtn.y + 24, 17, "#EAF6FF", "center", "bold");
    ctx.restore();

    // 顶部星域胶囊（多星域解锁后点击切换）
    var uz = getUnlockedZones();
    var zp = UI.zonePill;
    ctx.save();
    host.roundRect(zp.x, zp.y, zp.w, zp.h, 15);
    ctx.fillStyle = "rgba(18,24,48,0.85)"; ctx.fill();
    ctx.strokeStyle = run.zone.col; ctx.lineWidth = 1.2; ctx.stroke();
    var zLabel = "星域" + run.zone.id + " · " + run.zone.name + (uz.length > 1 ? " ▾" : "");
    host.text(zLabel, zp.x + zp.w / 2, zp.y + 19.5, 11.2, "#EAF6FF", "center", "bold");
    ctx.restore();

    // 右上燃料 / 狂热指示
    var isFever = run.feverLeft > 0;
    host.text(isFever ? ("🔥" + run.feverLeft) : String(run.fuel), V.w - 16, 36, 26, isFever ? "#F472B6" : (run.fuel <= 2 ? "#F43F5E" : "#FBBF24"), "right", "bold");
    host.text(isFever ? ("狂热×" + run.feverMul + " 免费") : ("燃料 / " + run.maxFuel), V.w - 16, 51, 9.8, isFever ? "#F9A8D4" : "#8FA5C8", "right");

    // 第二行：本局星尘 + 总钱包 + 倍率芯片
    host.text("本局 ✨ " + fmtNum(run.dustEarned), 16, 73, 15.5, "#FDE047", "left", "bold");
    host.text("仓库 " + fmtNum(inc.dust) + "  |  ★" + (inc.trialStars | 0), 16, 91, 10.5, "#94A3B8", "left");

    var badgeTxt = "全局 ×" + m.total.toFixed(1) + (m.starPct > 0 ? (" (2048+" + m.starPct + "%)") : "");
    host.text(badgeTxt, V.w - 16, 72, 10.5, "#6EE7B7", "right", "bold");
    if (run.bhMul > 1) {
      host.text("🕳黑洞 ×" + run.bhMul.toFixed(2), V.w - 16, 89, 10.2, "#C084FC", "right", "bold");
    } else if (run.zone.wrap) {
      host.text("🌀环面穿屏 ×2", V.w - 16, 89, 10.2, "#FBBF24", "right", "bold");
    } else {
      host.text("折光 ×" + run.prismMul.toFixed(1), V.w - 16, 89, 10.2, "#E879F9", "right");
    }

    // 星核血条摘要栏
    var barX = 16, barY = 101, barW = V.w - 32;
    var ratio = Math.max(0, Math.min(1, run.core.hp / Math.max(1, run.core.maxHp)));
    host.roundRect(barX, barY, barW, 14, 7);
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    host.roundRect(barX, barY, Math.max(8, barW * ratio), 14, 7);
    ctx.fillStyle = ratio < 0.35 ? "#F43F5E" : "#F59E0B"; ctx.fill();
    host.text("远古星核 Lv." + run.core.lv + "  HP " + fmtNum(Math.max(0, run.core.hp)) + " / " + fmtNum(run.core.maxHp) + "（撞破进狂热+3选1）",
      V.w / 2, barY + 10.5, 9.6, "#FFFBEB", "center", "bold");

    // 棋盘底板
    var b = UI.board;
    ctx.save();
    host.roundRect(b.x - 6, b.y - 6, b.size + 12, b.size + 12, 16);
    ctx.fillStyle = "rgba(12,18,40,0.82)"; ctx.fill();
    ctx.strokeStyle = run.placePrismMode ? "#E879F9" : (run.zone.wrap ? "rgba(251,191,36,0.45)" : "rgba(94,242,255,0.22)");
    ctx.lineWidth = run.placePrismMode ? 2.2 : 1.3;
    ctx.stroke();
    ctx.restore();

    // 格子与静态元素
    for (var y = 0; y < run.rows; y++) {
      for (var x = 0; x < run.cols; x++) {
        var cx = b.x + b.offX + x * b.cell + b.gap / 2;
        var cy = b.y + b.offY + y * b.cell + b.gap / 2;
        var cw = b.cell - b.gap;
        host.roundRect(cx, cy, cw, cw, Math.max(6, cw * 0.18));
        ctx.fillStyle = (run.placePrismMode && run.grid[y][x] === INC_EMPTY) ? "rgba(232,121,249,0.12)" : "rgba(255,255,255,0.038)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 1; ctx.stroke();

        var cell = run.grid[y][x];
        if (cell === INC_CORE) drawCoreTile(x, y);
        else if (cell === INC_ORE) drawOreTile(x, y);
        else if (cell === INC_PRISM_S || cell === INC_PRISM_B) {
          drawIncPrism(x, y, cell === INC_PRISM_S);
        }
      }
    }

    // 拖拽滑行预览线
    if (incPreview && incPreview.path.length > 1) {
      ctx.save();
      ctx.strokeStyle = incPreview.hitCore ? "#FDE047" : "#5EF2FF";
      ctx.lineWidth = 3.2;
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

    // 绘制星球（如果正在终局坍缩则向核心吸入）
    var hideX = -1, hideY = -1;
    if (runAnim && runAnim.path.length) {
      var lastP = runAnim.path[runAnim.path.length - 1];
      hideX = lastP.x; hideY = lastP.y;
    }
    if (run.phase === "crunch") {
      var coreC = cellCenter(run.core.x, run.core.y);
      var cp = Math.min(1, run.crunchT / 0.85);
      var ease = cp * cp;
      for (var ci = 0; ci < run.crunchItems.length; ci++) {
        var it = run.crunchItems[ci];
        var sc = cellCenter(it.x, it.y);
        var ix = sc.x + (coreC.x - sc.x) * ease;
        var iy = sc.y + (coreC.y - sc.y) * ease;
        drawIncPlanetAt(ix, iy, it, false, Math.max(0.18, 1 - ease * 0.78));
      }
    } else {
      for (var py = 0; py < run.rows; py++) {
        for (var px = 0; px < run.cols; px++) {
          var cell2 = run.grid[py][px];
          if (!isPlanet(cell2)) continue;
          if (px === hideX && py === hideY) continue;
          var pc = cellCenter(px, py);
          var isSel = !!(run.selected && run.selected.x === px && run.selected.y === py);
          drawIncPlanetAt(pc.x, pc.y, cell2, isSel, isSel ? 1.06 : 1);
        }
      }
    }

    // 滑行中星球动画
    if (runAnim && runAnim.path && runAnim.path.length >= 2) {
      var segs = runAnim.path.length - 1;
      var tNorm = Math.min(1, runAnim.t / Math.max(0.01, runAnim.dur));
      var fIdx = tNorm * segs;
      var i0 = Math.min(segs - 1, Math.floor(fIdx));
      var frac = fIdx - i0;
      var p0 = cellCenter(runAnim.path[i0].x, runAnim.path[i0].y);
      var p1 = cellCenter(runAnim.path[i0 + 1].x, runAnim.path[i0 + 1].y);
      drawIncPlanetAt(p0.x + (p1.x - p0.x) * frac, p0.y + (p1.y - p0.y) * frac, runAnim.tile, true, 1.05);
    }

    // 激光束与冲击环特效
    for (var bi = 0; bi < beams.length; bi++) {
      var bm = beams[bi];
      var a = 1 - bm.t / bm.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.strokeStyle = bm.col;
      ctx.lineWidth = bm.w * a + 1;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.restore();
    }
    for (var ri = 0; ri < rings.length; ri++) {
      var rg = rings[ri];
      var rp = rg.t / rg.max;
      var rr = rg.r + (rg.maxR - rg.r) * rp;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - rp);
      ctx.strokeStyle = rg.col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, Math.max(2, rr), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 底部第 1 排：棱镜 + 4 星币主动道具
    var tools = [
      { icon: "💎", lbl: run.placePrismMode ? "点格摆" : "棱镜", cnt: run.prismStock, col: "#E879F9", active: run.placePrismMode },
      { icon: "🔋", lbl: "电池", cnt: inc.items.item_battery | 0, col: "#34D399" },
      { icon: "💥", lbl: "钻头", cnt: inc.items.item_drill | 0,   col: "#FB923C" },
      { icon: "🧲", lbl: "磁暴", cnt: inc.items.item_magnet | 0,  col: "#38BDF8" },
      { icon: "🧬", lbl: "变异", cnt: inc.items.item_mutate | 0,  col: "#F472B6" }
    ];
    for (var ti = 0; ti < 5; ti++) {
      var tr = UI.toolBtns[ti], tl = tools[ti];
      ctx.save();
      host.roundRect(tr.x, tr.y, tr.w, tr.h, 11);
      ctx.fillStyle = tl.active ? "rgba(232,121,249,0.28)" : (tl.cnt > 0 ? "rgba(255,255,255,0.065)" : "rgba(255,255,255,0.025)");
      ctx.fill();
      ctx.strokeStyle = tl.active ? "#E879F9" : (tl.cnt > 0 ? tl.col : "rgba(255,255,255,0.12)");
      ctx.lineWidth = tl.active ? 2 : 1.1;
      ctx.stroke();
      host.text(tl.icon + " " + tl.lbl, tr.x + tr.w / 2, tr.y + 19, 10.5, tl.cnt > 0 || tl.active ? "#EAF6FF" : "#64748B", "center", "bold");
      host.text("×" + tl.cnt, tr.x + tr.w / 2, tr.y + 36, 10.5, tl.cnt > 0 ? tl.col : "#475569", "center", "bold");
      ctx.restore();
    }

    // 底部第 2 排：星座树 | 星辉军械库 | 音效
    var buyCnt = countAffordableNodes();
    var sm = host.getProgress().soundMode;
    var sLbl = sm === "all" ? "🔊全开" : (sm === "sfx" ? "🔔音效" : "🔇静音");
    host.drawButton(UI.navBtns[0], buyCnt > 0 ? ("✦ 星座树(" + buyCnt + ")") : "✦ 星座树", buyCnt > 0, true, "#5EF2FF");
    host.drawButton(UI.navBtns[1], "★ 军械库 (" + (inc.trialStars | 0) + ")", false, true, "#FBBF24");
    host.drawButton(UI.navBtns[2], sLbl, false, true);

    // 浮层 Toast
    if (incToast && incToast.t > 0) {
      ctx.save();
      var tw = Math.min(V.w - 30, 320);
      host.roundRect((V.w - tw) / 2, b.y - 34, tw, 26, 13);
      ctx.fillStyle = "rgba(8,14,32,0.92)"; ctx.fill();
      ctx.strokeStyle = "#5EF2FF"; ctx.lineWidth = 1; ctx.stroke();
      host.text(incToast.msg, V.w / 2, b.y - 17, 10.8, "#EAF6FF", "center", "bold");
      ctx.restore();
    }

    // 各类局内弹窗
    if (offlinePopup) {
      drawOfflineModal();
    } else if (run.phase === "draft" && run.pendingDraft) {
      drawDraftOverlay();
    } else if (run.phase === "overdrive") {
      drawOverdriveOverlay();
    } else if (run.phase === "summary") {
      drawSummaryOverlay();
    }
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
    host.text("💥 星核击破！3 选 1 局内强化", V.w / 2, UI.draftRects[0].y - 38, 19, "#FDE047", "center", "bold");
    host.text("已激活狂热时间 ×" + run.feverMul + "（不耗燃料）· 秒选立刻继续", V.w / 2, UI.draftRects[0].y - 14, 11.5, "#F9A8D4", "center");

    for (var i = 0; i < run.pendingDraft.length; i++) {
      var c = run.pendingDraft[i], r = UI.draftRects[i];
      ctx.save();
      host.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.fillStyle = "#111735"; ctx.fill();
      ctx.strokeStyle = c.col; ctx.lineWidth = 1.6; ctx.stroke();
      host.text(c.icon + "  " + c.name, r.x + 16, r.y + 27, 14.5, c.col, "left", "bold");
      host.text(c.desc, r.x + 16, r.y + 49, 11, "#CBD5E1", "left");
      ctx.restore();
    }
  }

  function drawOverdriveOverlay() {
    var ctx = host.getCtx(), V = host.getV();
    ctx.fillStyle = "rgba(6,8,20,0.85)";
    ctx.fillRect(0, 0, V.w, V.h);
    host.text("🎲 透支赌一把？", V.w / 2, V.h / 2 - 72, 23, "#F43F5E", "center", "bold");
    host.text("燃料已耗尽（当前累计 ✨" + fmtNum(run.dustEarned) + "）", V.w / 2, V.h / 2 - 42, 12.5, "#EAF6FF", "center");
    host.text("再透支 2 步：若打出 3 连合或击破星核 → 整局 ×2.5！", V.w / 2, V.h / 2 - 18, 11.5, "#FDE047", "center", "bold");
    host.text("若未达成，则本局总星尘扣除 35%", V.w / 2, V.h / 2 - 1, 11, "#94A3B8", "center");
    host.drawButton(UI.odYes, "⚡ 透支 2 步搏 ×2.5！", true, true, "#F43F5E");
    host.drawButton(UI.odNo,  "见好就收 · 直接坍缩结算", false, true);
  }

  function drawSummaryOverlay() {
    var ctx = host.getCtx(), V = host.getV();
    var m = getMultipliers(), buyCnt = countAffordableNodes();
    ctx.fillStyle = "rgba(6,8,20,0.88)";
    ctx.fillRect(0, 0, V.w, V.h);

    var cw = Math.min(V.w - 32, 330), cx = (V.w - cw) / 2, cy = Math.max(54, V.h / 2 - 196);
    host.roundRect(cx, cy, cw, 266, 18);
    ctx.fillStyle = "#101630"; ctx.fill();
    ctx.strokeStyle = "rgba(94,242,255,0.4)"; ctx.lineWidth = 1.5; ctx.stroke();

    host.text("☄ 终局引力坍缩结算", V.w / 2, cy + 32, 19, "#5EF2FF", "center", "bold");
    host.text("+" + fmtNum(run.finalDust) + " ✨ 星尘", V.w / 2, cy + 72, 30, "#FDE047", "center", "bold");

    var rows = [
      ["局内爆矿产出", "+" + fmtNum(run.dustEarned), "#EAF6FF"],
      ["残留星体坍缩奖", "+" + fmtNum(run.crunchBonus), "#6EE7B7"],
      ["破核 / 最高连合", run.coresBroken + " 核 · " + run.maxCombo + " 连 · " + run.totalBounces + " 折", "#38BDF8"],
      ["2048 试炼星数加成", "+" + m.starPct + "%（" + getCampaignStars() + "★）", "#FBBF24"],
      ["暗物质 & 图鉴乘区", "×" + (m.dmMul * m.atlasMul).toFixed(2), "#C084FC"]
    ];
    if (run.overdriveActive) {
      rows.push(["透支豪赌结果", run.overdriveHit ? "成功！整局 ×2.5" : "未达标 · ×0.65", run.overdriveHit ? "#34D399" : "#F43F5E"]);
    }
    for (var i = 0; i < rows.length; i++) {
      var ry = cy + 104 + i * 24;
      host.text(rows[i][0], cx + 18, ry, 11.5, "#94A3B8", "left");
      host.text(rows[i][1], cx + cw - 18, ry, 11.8, rows[i][2], "right", "bold");
    }

    host.drawButton(UI.sumTreeBtn, buyCnt > 0 ? ("✦ 进星座树升级（" + buyCnt + " 个可点！）") : "✦ 查看星海星座树", true, true, "#5EF2FF");
    host.drawButton(UI.sumAgainBtn, "🚀 再挖一把（秒开）", false, true, "#FDE047");
    host.drawButton(UI.sumSubBtn, "🧩 去 2048 试炼赚 ★ 星币（当前 ★" + (getInc().trialStars | 0) + "）", false, true, "#FBBF24");
  }

  function drawOfflineModal() {
    var ctx = host.getCtx(), V = host.getV();
    ctx.fillStyle = "rgba(6,8,20,0.85)";
    ctx.fillRect(0, 0, V.w, V.h);
    var mins = Math.max(1, Math.floor(offlinePopup.sec / 60));
    var durTxt = mins >= 60 ? (Math.floor(mins / 60) + " 小时 " + (mins % 60) + " 分") : (mins + " 分钟");
    var cw = Math.min(V.w - 40, 310), cx = (V.w - cw) / 2, cy = V.h / 2 - 110;
    host.roundRect(cx, cy, cw, 224, 18);
    ctx.fillStyle = "#101936"; ctx.fill();
    ctx.strokeStyle = "#6EE7B7"; ctx.lineWidth = 1.6; ctx.stroke();
    host.text("🛸 离线采集舰队返航", V.w / 2, cy + 36, 18.5, "#6EE7B7", "center", "bold");
    host.text("离线时长：" + durTxt, V.w / 2, cy + 62, 12, "#94A3B8", "center");
    host.text("+" + fmtNum(offlinePopup.dust) + " ✨", V.w / 2, cy + 112, 30, "#FDE047", "center", "bold");
    host.drawButton(UI.offClaimBtn, "一键收入仓库", true, true, "#6EE7B7");
  }

  /* ============ 渲染：可拖拽暗黑星空星座树 (`inc_tree`) ============ */

  function nodeScreenPos(node) {
    var V = host.getV();
    var cx = V.w / 2 + treeCam.x;
    var cy = (V.h - 140) / 2 + 26 + treeCam.y;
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

    // 画星轨连线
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

    // 画星座节点
    var pulse = 0.5 + 0.5 * Math.sin(host.getTime() * 3.8);
    for (var j = 0; j < TECH_NODES.length; j++) {
      var n = TECH_NODES[j];
      if (!isNodeRevealed(n)) continue;
      var pos = nodeScreenPos(n);
      var lv = nodeLv(n.id);
      var unl = isNodeUnlocked(n);
      var afford = canBuyNode(n);
      var sel = (treeSelected === n.id);
      var maxed = !n.isPrestige && lv >= n.maxLv;

      ctx.save();
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r, 0, Math.PI * 2);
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

    // 顶部常驻资源栏
    ctx.fillStyle = "rgba(7,10,24,0.88)";
    ctx.fillRect(0, 0, V.w, 60);
    ctx.strokeStyle = "rgba(94,242,255,0.18)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 60); ctx.lineTo(V.w, 60); ctx.stroke();

    ctx.save();
    ctx.beginPath(); ctx.arc(UI.treeBack.x + 18, UI.treeBack.y + 18, 17, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    host.text("<", UI.treeBack.x + 17, UI.treeBack.y + 24, 17, "#EAF6FF", "center", "bold");
    ctx.restore();

    host.text("✨ " + fmtNum(inc.dust), 58, 28, 15.5, "#FDE047", "left", "bold");
    host.text("🟣 " + (inc.darkMatter | 0) + "  ·  ★ " + (inc.trialStars | 0), 58, 47, 10.8, "#C084FC", "left", "bold");

    host.drawButton(UI.treeAtlas, "📖" + getAtlasCount() + "/" + ATLAS_TIERS.length, false, true, "#6EE7B7");
    host.drawButton(UI.treeMine,  "🚀采矿", true, true, "#5EF2FF");
    host.drawButton(UI.treeReset, "居中", false, true);

    host.text("单指拖拽星空 · 点星点升级（亮金圈=可点）", 16, 78, 10, "#64748B", "left");

    // 底部选中节点详情抽屉
    var selNode = NODE_MAP[treeSelected] || TECH_NODES[0];
    var dh = 148, dy = V.h - dh;
    ctx.fillStyle = "rgba(11,16,38,0.96)";
    ctx.fillRect(0, dy, V.w, dh);
    ctx.strokeStyle = selNode.col; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, dy); ctx.lineTo(V.w, dy); ctx.stroke();

    var sLv = nodeLv(selNode.id), sUnl = isNodeUnlocked(selNode);
    var titleTxt = (sUnl || sLv > 0) ? (selNode.icon + " " + selNode.name + (selNode.isPrestige ? ("（已转生 " + (inc.prestiges | 0) + " 次）") : ("  Lv." + sLv + "/" + selNode.maxLv))) : "❓ 未知星点（需先点亮前置星点）";
    host.text(titleTxt, 20, dy + 28, 15, (sUnl || sLv > 0) ? selNode.col : "#94A3B8", "left", "bold");
    var descTxt = (sUnl || sLv > 0) ? selNode.desc(sLv) : "点亮相连的上游星座节点即可揭开此未知机制！";
    drawWrapLine(descTxt, 20, dy + 48, V.w - 40, 14, 10.8, "#E2E8F0");
    if (selNode.isPrestige) {
      host.text("本轮累计：" + fmtNum(inc.runTotalDust || 0) + " / 12K · 每点暗物质永久 +50% 全局产出", 20, dy + 78, 10, "#C084FC", "left");
    } else {
      host.text("2048 星数加成 +" + getMultipliers().starPct + "% · 图鉴加成 +" + Math.max(0, getAtlasCount() - 2) * 15 + "%", 20, dy + 78, 10, "#6EE7B7", "left");
    }

    var btnLbl = "已满级 MAX";
    var affordNow = canBuyNode(selNode);
    if (!sUnl) {
      btnLbl = "需先解锁前置节点";
    } else if (selNode.isPrestige) {
      var pg = calcPrestigeGain();
      btnLbl = pg >= 1 ? ("☄ 引爆超新星转生（获 +" + pg + " 🟣暗物质 & +4★）") : ("本轮累计星尘达 12K 开启转生");
    } else if (sLv < selNode.maxLv) {
      var cCost = nodeCost(selNode);
      btnLbl = "点亮升级 · 消耗 " + fmtNum(cCost) + (selNode.currency === "dm" ? " 🟣暗物质" : " ✨星尘");
    }
    host.drawButton(UI.treeBuyBtn, btnLbl, affordNow, affordNow, selNode.col);

    if (atlasOpen) drawAtlasModal();
  }

  function drawAtlasModal() {
    var ctx = host.getCtx(), V = host.getV();
    ctx.fillStyle = "rgba(6,8,20,0.86)";
    ctx.fillRect(0, 0, V.w, V.h);
    var cw = Math.min(V.w - 28, 340), ch = 368;
    var cx = (V.w - cw) / 2, cy = (V.h - ch) / 2;
    host.roundRect(cx, cy, cw, ch, 18);
    ctx.fillStyle = "#101630"; ctx.fill();
    ctx.strokeStyle = "#6EE7B7"; ctx.lineWidth = 1.5; ctx.stroke();
    host.text("📖 宇宙星体图鉴（" + getAtlasCount() + "/" + ATLAS_TIERS.length + "）", V.w / 2, cy + 32, 17, "#6EE7B7", "center", "bold");
    host.text("每首次合出新阶星体，永久全局产出 +15%", V.w / 2, cy + 52, 11, "#94A3B8", "center");

    var dt = getInc().discoveredTiers || {};
    var cols = 3, pad = 14, gap = 8;
    var bw = Math.floor((cw - pad * 2 - gap * 2) / cols), bh = 58;
    for (var i = 0; i < ATLAS_TIERS.length; i++) {
      var t = ATLAS_TIERS[i];
      var col = i % cols, row = Math.floor(i / cols);
      var bx = cx + pad + col * (bw + gap), by = cy + 68 + row * (bh + gap);
      var got = !!dt[String(t.v)];
      host.roundRect(bx, by, bw, bh, 10);
      ctx.fillStyle = got ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.02)"; ctx.fill();
      ctx.strokeStyle = got ? t.col : "rgba(255,255,255,0.08)"; ctx.lineWidth = 1.2; ctx.stroke();
      host.text(got ? String(t.v) : "?", bx + bw / 2, by + 26, 16, got ? t.col : "#475569", "center", "bold");
      host.text(got ? t.name : "未发现", bx + bw / 2, by + 46, 10.5, got ? "#E2E8F0" : "#475569", "center");
    }
    host.text("点击任意空白处关闭", V.w / 2, cy + ch - 12, 10.5, "#64748B", "center");
  }

  /* ============ 渲染：★ 星辉军械库 (`inc_shop`) ============ */

  function drawIncShop() {
    var ctx = host.getCtx(), V = host.getV();
    var inc = getInc(), m = getMultipliers();
    host.drawBackground();

    // 顶栏
    ctx.save();
    ctx.beginPath(); ctx.arc(UI.shopBack.x + 18, UI.shopBack.y + 18, 17, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.fill();
    host.text("<", UI.shopBack.x + 17, UI.shopBack.y + 24, 17, "#EAF6FF", "center", "bold");
    ctx.restore();

    host.text("★ 星辉军械库", 58, 34, 17.5, "#FDE047", "left", "bold");
    host.drawButton(UI.shopSubBtn, "🧩 去2048赚星币", true, true, "#FBBF24");

    // 联动说明横幅
    host.roundRect(14, 58, V.w - 28, 46, 12);
    ctx.fillStyle = "rgba(251,191,36,0.10)"; ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.45)"; ctx.lineWidth = 1.2; ctx.stroke();
    host.text("可用星辉币：★ " + (inc.trialStars | 0) + "    |    2048 星数全局加成：+" + m.starPct + "%", V.w / 2, 77, 12.2, "#FDE047", "center", "bold");
    host.text("闯关每新星+1★ · 每日首通+3~5★ · 无尽每层+2★（每3层+5★）", V.w / 2, 95, 9.8, "#FDE68A", "center");

    // 标签切换：永久蓝图 vs 局内主动道具
    host.drawButton(UI.shopTabBp,   "永久增量蓝图 (5)", shopTab === "bp",    true, "#E879F9");
    host.drawButton(UI.shopTabItem, "局内主动道具 (4)", shopTab === "items", true, "#34D399");

    var list = (shopTab === "bp") ? STAR_BLUEPRINTS : STAR_ITEMS;
    UI.shopCards = [];
    var cardY = 158, gap = 8;
    var cardH = Math.max(66, Math.min(82, Math.floor((V.h - cardY - 34 - gap * (list.length - 1)) / list.length)));
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var r = { x: 14, y: cardY + i * (cardH + gap), w: V.w - 28, h: cardH };
      var btn = { x: r.x + r.w - 94, y: r.y + Math.round((cardH - 40) / 2), w: 82, h: 40 };
      UI.shopCards.push({ id: item.id, rect: r, btn: btn });

      var owned = (shopTab === "bp") ? hasBp(item.id) : false;
      var qty = (shopTab === "items") ? ((inc.items && inc.items[item.id]) | 0) : 0;
      var afford = !owned && (inc.trialStars | 0) >= item.cost;

      ctx.save();
      host.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.fillStyle = owned ? "rgba(52,211,153,0.09)" : "rgba(255,255,255,0.045)"; ctx.fill();
      ctx.strokeStyle = owned ? "#34D399" : (afford ? item.col : "rgba(255,255,255,0.12)");
      ctx.lineWidth = 1.3; ctx.stroke();

      var head = item.icon + " " + item.name + (shopTab === "items" ? ("  (持有 " + qty + ")") : "");
      host.text(head, r.x + 12, r.y + 24, 13.5, item.col, "left", "bold");
      drawWrapLine(item.desc, r.x + 12, r.y + 42, r.w - 114, 14, 10.2, "#CBD5E1");

      var bTxt = owned ? "已解锁" : ("★" + item.cost + (shopTab === "bp" ? " 解锁" : " 买+1"));
      host.drawButton(btn, bTxt, afford, afford || owned, owned ? "#34D399" : item.col);
      ctx.restore();
    }

    if (incToast && incToast.t > 0) {
      host.text(incToast.msg, V.w / 2, V.h - 20, 12, "#6EE7B7", "center", "bold");
    }
  }

  function drawWrapLine(str, x, y, maxW, lineH, size, col) {
    var ctx = host.getCtx();
    ctx.font = size + "px -apple-system,'PingFang SC','Microsoft YaHei',sans-serif";
    var line = "", row = 0;
    for (var i = 0; i < str.length; i++) {
      var test = line + str.charAt(i);
      if (ctx.measureText(test).width > maxW && line.length > 0 && row < 1) {
        host.text(line, x, y + row * lineH, size, col, "left");
        line = str.charAt(i);
        row++;
      } else {
        line = test;
      }
    }
    if (line) host.text(line, x, y + row * lineH, size, col, "left");
  }

  /* ============ 统一渲染 / 更新 / 输入派发 ============ */

  function inRect(px, py, r) {
    return !!(r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
  }

  function tick(dt) {
    if (runAnim) {
      runAnim.t += dt;
      if (runAnim.t >= runAnim.dur) runAnim = null;
    }
    if (run && run.core.shake > 0) run.core.shake = Math.max(0, run.core.shake - dt);
    if (run && run.phase === "crunch") {
      run.crunchT += dt;
      if (run.crunchT >= 0.95) {
        run.phase = "summary";
        var cc = cellCenter(run.core.x, run.core.y);
        host.spawnBurst(cc.x, cc.y, "#FDE047", 24, 180);
        host.AudioBus.play("win");
      }
    }
    for (var i = beams.length - 1; i >= 0; i--) {
      beams[i].t += dt;
      if (beams[i].t >= beams[i].max) beams.splice(i, 1);
    }
    for (var j = rings.length - 1; j >= 0; j--) {
      rings[j].t += dt;
      if (rings[j].t >= rings[j].max) rings.splice(j, 1);
    }
    if (incToast) { incToast.t -= dt; if (incToast.t <= 0) incToast = null; }
  }

  function isActive() {
    if (runAnim || beams.length || rings.length || incToast || incDrag || treeDrag) return true;
    if (run && (run.phase === "crunch" || run.core.shake > 0)) return true;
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
          var nextZ = uz[(idx + 1) % uz.length];
          host.AudioBus.play("tab");
          startMiningRun(nextZ.id);
        }
        return;
      }
      // 底部工具与道具栏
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
      if (run.placePrismMode) {
        handlePrismPlaceAt(c.x, c.y);
        return;
      }
      // 直接点击棋盘上已有棱镜即可顺手旋转方向
      var cell = run.grid[c.y][c.x];
      if (cell === INC_PRISM_S || cell === INC_PRISM_B) {
        handlePrismPlaceAt(c.x, c.y);
        return;
      }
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
      if (inRect(px, py, UI.treeBuyBtn)) {
        if (!buyNode(treeSelected)) host.AudioBus.play("hit");
        return;
      }
      // 检测是否点中某个星座节点
      for (var ni = 0; ni < TECH_NODES.length; ni++) {
        var nd = TECH_NODES[ni];
        if (!isNodeRevealed(nd)) continue;
        var np = nodeScreenPos(nd);
        var dx = px - np.x, dy = py - np.y;
        if (dx * dx + dy * dy <= (np.r + 8) * (np.r + 8)) {
          treeSelected = nd.id;
          host.AudioBus.play("select");
          return;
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
      if (incPreview && run && run.selected) {
        executeMove(run.selected.x, run.selected.y, incPreview.dir);
      } else if (incDrag.moved) {
        host.AudioBus.play("hit");
      }
      incDrag = null;
      incPreview = null;
    }
    if (sceneName === "inc_tree") treeDrag = null;
  }

  function openTree() {
    updateLayout();
    // 默认聚焦到第一个可买节点，顺手省一次点击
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
    ZONES: ZONES,
    TECH_NODES: TECH_NODES,
    STAR_BLUEPRINTS: STAR_BLUEPRINTS,
    STAR_ITEMS: STAR_ITEMS,
    ATLAS_TIERS: ATLAS_TIERS,
    SPECIALS: SPECIALS,
    INC_CORE: INC_CORE,
    INC_ORE: INC_ORE,
    INC_PRISM_S: INC_PRISM_S,
    INC_PRISM_B: INC_PRISM_B,
    fmtNum: fmtNum,
    defaultIncData: defaultIncData,
    normalizeIncData: normalizeIncData,
    compactIncForCookie: compactIncForCookie,
    expandIncFromCookie: expandIncFromCookie,
    init: init,
    updateLayout: updateLayout,
    startMiningRun: startMiningRun,
    openTree: openTree,
    openShop: openShop,
    executeMove: executeMove,
    previewSlide: previewSlide,
    pickDraftCard: pickDraftCard,
    chooseOverdrive: chooseOverdrive,
    buyNode: buyNode,
    canBuyNode: canBuyNode,
    countAffordableNodes: countAffordableNodes,
    calcPrestigeGain: calcPrestigeGain,
    triggerSupernova: triggerSupernova,
    buyBlueprint: buyBlueprint,
    buyStarItem: buyStarItem,
    useActiveItem: useActiveItem,
    togglePrismPlace: togglePrismPlace,
    handlePrismPlaceAt: handlePrismPlaceAt,
    syncCampaignStars: syncCampaignStars,
    rewardDailyStarCoins: rewardDailyStarCoins,
    rewardEndlessFloorCoins: rewardEndlessFloorCoins,
    checkOfflineEarnings: checkOfflineEarnings,
    claimOfflineEarnings: claimOfflineEarnings,
    getMultipliers: getMultipliers,
    getUnlockedZones: getUnlockedZones,
    getRun: function () { return run; },
    getOfflinePopup: function () { return offlinePopup; },
    setShopTab: function (t) { shopTab = t === "items" ? "items" : "bp"; },
    tick: tick,
    isActive: isActive,
    draw: draw,
    onDown: onDown,
    onMove: onMove,
    onUp: onUp
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.PlanetIncremental = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this));
