// 《星球碰撞》v0.6 · 银河多星系远征 × 深空拟真舰桥 × 攻防负反馈 × 24节点精密图标科技树
// UMD 导出（浏览器 window.PlanetIncremental + Node audit-levels.js 兼容）
(function (root) {
  "use strict";

  var INC_CORE        = -101;
  var INC_ORE         = -102;
  var INC_PRISM_S     = -103;
  var INC_PRISM_B     = -104;
  var INC_ROCK        = -105;
  var INC_PICK_SHIELD = -111;
  var INC_PICK_CHARGE = -112;
  var INC_PICK_BARREL = -113;

  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  var DIR_KEYS = ["up", "down", "left", "right"];

  // 风格 1 深空拟真色板（无霓虹，冰白 + 琥珀金 + 战术橙红）
  var COL_ICE    = "#DCEBFF";
  var COL_CYAN   = "#7CC4FA";
  var COL_GOLD   = "#E2B46A";
  var COL_DANGER = "#E56B4E";
  var COL_MINT   = "#68C4A8";
  var COL_VIOLET = "#B59CF2";
  var COL_DIM    = "rgba(202,220,244,0.62)";

  /* ============ 3 大星系 × 9 颗差异化星球 ============ */
  var GALAXIES = [
    { id: 0, code: "I",   name: "开普勒锻炉带", short: "I 开普勒",   bgKey: "bg_g1", accent: "#E2B46A", subCol: "#F2CFA0", gateWorld: 2, worlds: [0, 1, 2], unlockDesc: "初始开放" },
    { id: 1, code: "II",  name: "玄冰星环宙域", short: "II 玄冰环",  bgKey: "bg_g2", accent: "#7CC8F8", subCol: "#BAE0FF", gateWorld: 5, worlds: [3, 4, 5], unlockDesc: "解放 I-3 赫菲斯托斯熔核" },
    { id: 2, code: "III", name: "深渊奇点星团", short: "III 深渊核", bgKey: "bg_g3", accent: "#B89CF5", subCol: "#DDD0FF", gateWorld: 8, worlds: [6, 7, 8], unlockDesc: "解放 II-3 零度天文台" }
  ];

  var WORLDS = [
    // 星系 I · 开普勒锻炉带
    {
      id: 0, galaxy: 0, code: "I-1", name: "铁锈前哨", stars: 1,
      size: 5, wrap: false, bossKey: "boss_0", hasRing: false,
      trait: "奇点增幅", traitTag: "×2 奇点格", env: "base",
      bossHp: 420, atkPeriod: 3, baseFuel: 12,
      firstDust: 65, firstStars: 2, colonyPerMin: 2.5,
      relicId: "combo_charge", unlockWeapon: null, unlockGalaxy: null,
      pos: { rx: 0.27, ry: 0.34 }, color: "#DF8A56"
    },
    {
      id: 1, galaxy: 0, code: "I-2", name: "碎岩矿环", stars: 2,
      size: 5, wrap: false, bossKey: "boss_1", hasRing: true,
      trait: "陨石飘落", traitTag: "每4步落岩", env: "meteor",
      bossHp: 780, atkPeriod: 3, baseFuel: 13,
      firstDust: 120, firstStars: 2, colonyPerMin: 5,
      relicId: "shield_nova", unlockWeapon: null, unlockGalaxy: null,
      pos: { rx: 0.72, ry: 0.45 }, color: "#C8A67A"
    },
    {
      id: 2, galaxy: 0, code: "I-3", name: "赫菲斯托斯熔核", stars: 3, isGate: true,
      size: 5, wrap: false, bossKey: "boss_2", hasRing: true,
      trait: "双奇点熔炉", traitTag: "双×2·守门核", env: "dual_sing",
      bossHp: 1350, atkPeriod: 3, baseFuel: 14,
      firstDust: 240, firstStars: 3, colonyPerMin: 9,
      relicId: "forge_valve", unlockWeapon: "railgun", unlockGalaxy: 1,
      pos: { rx: 0.46, ry: 0.69 }, color: "#E59852"
    },
    // 星系 II · 玄冰星环宙域
    {
      id: 3, galaxy: 1, code: "II-1", name: "苍白冰卫星", stars: 3,
      size: 5, wrap: false, bossKey: "boss_3", hasRing: false,
      trait: "霜冻锁定", traitTag: "反击冰封", env: "frost",
      bossHp: 2100, atkPeriod: 3, baseFuel: 14,
      firstDust: 380, firstStars: 3, colonyPerMin: 15,
      relicId: "cryo_melt", unlockWeapon: null, unlockGalaxy: null,
      pos: { rx: 0.28, ry: 0.35 }, color: "#8ED0FA"
    },
    {
      id: 4, galaxy: 1, code: "II-2", name: "极光环流带", stars: 4,
      size: 5, wrap: true, bossKey: "boss_4", hasRing: true,
      trait: "外圈轨道贯通", traitTag: "外圈穿边", env: "orbit_wrap",
      bossHp: 3200, atkPeriod: 3, baseFuel: 15,
      firstDust: 580, firstStars: 3, colonyPerMin: 24,
      relicId: "twin_missile", unlockWeapon: null, unlockGalaxy: null,
      pos: { rx: 0.73, ry: 0.44 }, color: "#68C9B0"
    },
    {
      id: 5, galaxy: 1, code: "II-3", name: "零度天文台", stars: 4, isGate: true,
      size: 5, wrap: false, bossKey: "boss_5", hasRing: true,
      trait: "双轴交替预警", traitTag: "行列扫射·守门", env: "cross_warn",
      bossHp: 4900, atkPeriod: 2, baseFuel: 15,
      firstDust: 900, firstStars: 4, colonyPerMin: 38,
      relicId: "cryo_cap", unlockWeapon: "singularity_cannon", unlockGalaxy: 2,
      pos: { rx: 0.48, ry: 0.69 }, color: "#7CC8F8"
    },
    // 星系 III · 深渊奇点星团
    {
      id: 6, galaxy: 2, code: "III-1", name: "蚀日荒原", stars: 5,
      size: 5, wrap: false, bossKey: "boss_6", hasRing: false,
      trait: "虚空护甲", traitTag: "常规减伤·破防×2.4", env: "void_armor",
      bossHp: 7400, atkPeriod: 2, baseFuel: 15,
      firstDust: 1450, firstStars: 4, colonyPerMin: 60,
      relicId: "break_heal", unlockWeapon: null, unlockGalaxy: null,
      pos: { rx: 0.28, ry: 0.35 }, color: "#E06A54"
    },
    {
      id: 7, galaxy: 2, code: "III-2", name: "量子镜界", stars: 5,
      size: 6, wrap: false, bossKey: "boss_7", hasRing: true,
      trait: "6×6 折光扩盘", traitTag: "6×6·棱镜增幅", env: "prism_6x6",
      bossHp: 11200, atkPeriod: 2, baseFuel: 16,
      firstDust: 2300, firstStars: 5, colonyPerMin: 95,
      relicId: "prism_amp", unlockWeapon: null, unlockGalaxy: null,
      pos: { rx: 0.72, ry: 0.45 }, color: "#B89CF5"
    },
    {
      id: 8, galaxy: 2, code: "III-3", name: "视界母核 Ω", stars: 6, isGate: true,
      size: 6, wrap: true, bossKey: "boss_8", hasRing: true,
      trait: "引力坍缩", traitTag: "6×6·穿边·终局", env: "omega",
      bossHp: 18000, atkPeriod: 2, baseFuel: 17,
      firstDust: 4200, firstStars: 6, colonyPerMin: 160,
      relicId: "dark_engine", unlockWeapon: null, unlockGalaxy: null,
      pos: { rx: 0.48, ry: 0.69 }, color: "#E6B86C"
    }
  ];

  // 向后兼容 ZONES 映射
  var ZONES = [
    { id: 1, name: "开普勒锻炉带", size: 5, wrap: false, dustMul: 1.0,  oreCount: 2, prismCount: 1, color: "#E2B46A" },
    { id: 2, name: "玄冰星环宙域", size: 5, wrap: true,  dustMul: 2.2,  oreCount: 2, prismCount: 1, color: "#7CC8F8" },
    { id: 3, name: "深渊奇点星团", size: 6, wrap: true,  dustMul: 5.0,  oreCount: 3, prismCount: 2, color: "#B89CF5" }
  ];

  /* ============ 3 把可切换旗舰主炮 ============ */
  var WEAPONS = [
    { id: "pulse_cannon",       name: "脉冲聚焦炮", short: "聚焦炮", icon: "cannon",          col: "#E2B46A", tag: "3×3 轰炸 · 眩晕+2",  unlockText: "初始装备" },
    { id: "railgun",            name: "穿刺磁轨炮", short: "磁轨炮", icon: "railgun",         col: "#7CC8F8", tag: "十字穿透 · 必碎岩冰", unlockText: "解放星系 I 解锁" },
    { id: "singularity_cannon", name: "重力奇点炮", short: "奇点炮", icon: "singularity_gun", col: "#B89CF5", tag: "聚拢连合 · 眩晕+易伤", unlockText: "解放星系 II 解锁" }
  ];

  /* ============ 9 件星域遗物（征服星球永久掉落） ============ */
  var RELICS = [
    { id: "combo_charge", name: "连合充能器", icon: "charge",   col: "#E2B46A", brief: "2连合额外 +18% 主炮" },
    { id: "shield_nova",  name: "碎盾震荡波", icon: "shield",   col: "#7CC8F8", brief: "受损清全场岩并反伤" },
    { id: "forge_valve",  name: "熔核增压阀", icon: "crit",     col: "#E89852", brief: "破防期间伤害 +35%" },
    { id: "cryo_melt",    name: "热能破冰核", icon: "frost",    col: "#8FD0FA", brief: "合≥16解冻全场+充能" },
    { id: "twin_missile", name: "裂变追踪弹", icon: "nova",     col: "#68C4A8", brief: "合≥32追加双发追踪弹" },
    { id: "cryo_cap",     name: "极寒电容",   icon: "battery",  col: "#7CC8F8", brief: "开局主炮 +35% 充能" },
    { id: "break_heal",   name: "破防过载阀", icon: "repair",   col: "#68C4A8", brief: "BREAK 破防回复 1 盾" },
    { id: "prism_amp",    name: "棱镜共振仪", icon: "prism",    col: "#B89CF5", brief: "≥3连合双倍星尘充能" },
    { id: "dark_engine",  name: "暗物质引擎", icon: "dark",     col: "#E2B46A", brief: "殖民产尘 ×1.6" }
  ];

  /* ============ 5 种异能星 ============ */
  var SPECIALS = {
    pulse:     { id: "pulse",     name: "脉冲星", icon: "pulse",     col: "#7CC8F8", desc: "合并向整行+整列放闪电" },
    magnet:    { id: "magnet",    name: "引力子", icon: "magnet",    col: "#B89CF5", desc: "落定吸附周围 8 格聚堆" },
    nova:      { id: "nova",      name: "新星弹", icon: "nova",      col: "#E89852", desc: "引爆 3×3 清障重创 Boss" },
    wild:      { id: "wild",      name: "百搭星", icon: "wild",      col: "#E2B46A", desc: "撞任意阶直接合并升级" },
    blackhole: { id: "blackhole", name: "黑洞核", icon: "blackhole", col: "#C8A6F8", desc: "吞噬沿途星球倍率+30%" }
  };

  /* ============ 24 节点三阶段星座天赋树（按星系 I/II/III 逐步解锁） ============ */
  // 坐标基于画布中心 (0, 0)，价格按收敛后经济设定（首档 45-80，中档 180-650，终局 1200-6000）
  var TECH_NODES = [
    // T1：星系 I 基础 10 节点
    { id: "fuel_cap",      tier: 1, reqGal: 0, name: "燃料扩容",   icon: "fuel",     x:   0, y:   0, max: 5, base: 45,   mul: 1.85, req: [],               col: "#E2B46A", eff: "每级开局 +2 步燃料" },
    { id: "dust_yield",    tier: 1, reqGal: 0, name: "星尘提纯",   icon: "dust",     x: -92, y: -56, max: 5, base: 55,   mul: 1.9,  req: ["fuel_cap"],     col: "#E2B46A", eff: "每级采集产出 +22%" },
    { id: "core_crit",     tier: 1, reqGal: 0, name: "星核炮控",   icon: "crit",     x:  92, y: -56, max: 5, base: 60,   mul: 1.9,  req: ["fuel_cap"],     col: "#E89852", eff: "每级对 Boss 伤害 +25%" },
    { id: "shield_max",    tier: 1, reqGal: 0, name: "护盾矩阵",   icon: "shield",   x:   0, y: -112,max: 2, base: 110,  mul: 2.6,  req: ["fuel_cap"],     col: "#7CC8F8", eff: "每级旗舰护盾上限 +1" },
    { id: "pulse_unlock",  tier: 1, reqGal: 0, name: "脉冲星核",   icon: "pulse",    x: -158,y:  22, max: 3, base: 85,   mul: 2.1,  req: ["dust_yield"],   col: "#7CC8F8", eff: "解锁脉冲星并提升出现率" },
    { id: "sing_amp",      tier: 1, reqGal: 0, name: "奇点增幅",   icon: "sing",     x: -74, y:  92, max: 3, base: 95,   mul: 2.0,  req: ["fuel_cap"],     col: "#E2B46A", eff: "每级奇点格倍率 +0.5×" },
    { id: "cannon_rate",   tier: 1, reqGal: 0, name: "主炮电容",   icon: "cannon",   x:  74, y:  92, max: 4, base: 90,   mul: 1.95, req: ["fuel_cap"],     col: "#E2B46A", eff: "每级主炮充能效率 +20%" },
    { id: "magnet_unlock", tier: 1, reqGal: 0, name: "引力透镜",   icon: "magnet",   x:  158,y:  22, max: 3, base: 105,  mul: 2.1,  req: ["core_crit"],    col: "#B89CF5", eff: "解锁引力子聚堆吸附" },
    { id: "nova_unlock",   tier: 1, reqGal: 0, name: "新星弹头",   icon: "nova",     x:  158,y: -124,max: 3, base: 135,  mul: 2.15, req: ["core_crit"],    col: "#E89852", eff: "解锁新星弹 3×3 爆破" },
    { id: "offline_fleet", tier: 1, reqGal: 0, name: "殖民舰队",   icon: "rocket",   x: -158,y: -124,max: 4, base: 120,  mul: 2.0,  req: ["dust_yield"],   col: "#68C4A8", eff: "解放星球离线产尘 +35%" },

    // T2：解放星系 I 后解锁（8 节点）
    { id: "relic_slot3",   tier: 2, reqGal: 1, name: "第三遗物槽", icon: "slot",     x:   0, y: -210,max: 1, base: 340,  mul: 1.0,  req: ["shield_max"],   col: "#E2B46A", eff: "旗舰遗物装配槽 2 → 3" },
    { id: "break_amp",     tier: 2, reqGal: 1, name: "破防过载",   icon: "break",    x:  96, y: -210,max: 4, base: 240,  mul: 2.0,  req: ["core_crit"],    col: "#E89852", eff: "每级 BREAK 易伤 +0.25×" },
    { id: "zone_2",        tier: 2, reqGal: 1, name: "折光棱镜",   icon: "prism",    x: -96, y: -210,max: 3, base: 220,  mul: 2.1,  req: ["dust_yield"],   col: "#7CC8F8", eff: "棋盘折光镜伤尘倍率 +0.4×" },
    { id: "cannon_power",  tier: 2, reqGal: 1, name: "重炮超频",   icon: "railgun",  x: 196, y: -210,max: 4, base: 280,  mul: 2.0,  req: ["nova_unlock"],  col: "#7CC8F8", eff: "每级主炮伤害 +30%" },
    { id: "spawn_tier",    tier: 2, reqGal: 1, name: "高阶跃迁",   icon: "star",     x: -196,y: -210,max: 3, base: 260,  mul: 2.2,  req: ["offline_fleet"],col: "#E2B46A", eff: "提升补球出 4/8 阶概率" },
    { id: "pickup_rate",   tier: 2, reqGal: 1, name: "补给信标",   icon: "repair",   x: -135,y:  172,max: 3, base: 230,  mul: 2.0,  req: ["sing_amp"],     col: "#68C4A8", eff: "局内修复/充能包更频密" },
    { id: "combo_shock",   tier: 2, reqGal: 1, name: "冲击共振",   icon: "combo",    x:   0, y:  182,max: 1, base: 420,  mul: 1.0,  req: ["sing_amp", "cannon_rate"], col: "#E89852", eff: "2连合必发震荡波清邻岩" },
    { id: "overdrive",     tier: 2, reqGal: 1, name: "险境透支",   icon: "warn",     x: 135, y:  172,max: 1, base: 360,  mul: 1.0,  req: ["cannon_rate"],  col: "#E56B4E", eff: "残血时主炮伤害额外+40%" },

    // T3：解放星系 II 后解锁（6 节点）
    { id: "zone_3",        tier: 3, reqGal: 2, name: "深渊星盘",   icon: "galaxy",   x: -140,y: -305,max: 3, base: 950,  mul: 2.2,  req: ["zone_2"],       col: "#B89CF5", eff: "每级全星系产出 +40%" },
    { id: "dual_sing_t",   tier: 3, reqGal: 2, name: "双星奇点",   icon: "singularity_gun", x: -46, y: -315, max: 1, base: 1400, mul: 1.0, req: ["relic_slot3"], col: "#E2B46A", eff: "全星球常驻 2 个奇点格" },
    { id: "shield_aegis",  tier: 3, reqGal: 2, name: "旗舰圣盾",   icon: "shield",   x:  46, y: -315,max: 1, base: 1500, mul: 1.0,  req: ["relic_slot3"],  col: "#7CC8F8", eff: "每局首吃 Boss 攻击免疫" },
    { id: "cannon_stun",   tier: 3, reqGal: 2, name: "重力压制",   icon: "break",    x: 140, y: -305,max: 2, base: 1200, mul: 2.3,  req: ["break_amp"],    col: "#B89CF5", eff: "主炮额外眩晕 Boss +1步" },
    { id: "colony_boost",  tier: 3, reqGal: 2, name: "星环采矿",   icon: "rocket",   x: -95, y:  262,max: 3, base: 1100, mul: 2.2,  req: ["pickup_rate"],  col: "#68C4A8", eff: "殖民离线速率每级 ×1.5" },
    { id: "supernova",     tier: 3, reqGal: 2, name: "超新星跃迁", icon: "dark",     x:  95, y:  262,max: 1, base: 2400, mul: 1.0,  req: ["overdrive"],    col: "#B89CF5", eff: "解锁暗物质转生永久倍增" }
  ];

  /* ============ 星辉军械库（星盘试炼 ★ 联动） ============ */
  var STAR_BLUEPRINTS = [
    { id: "bp_wild",      name: "液态百搭星", cost: 8,  icon: "wild",      col: "#E2B46A", brief: "撞任意阶直接合并" },
    { id: "bp_prism",     name: "随身棱镜",   cost: 12, icon: "prism",     col: "#7CC8F8", brief: "每局初始带增幅棱镜" },
    { id: "bp_pierce",    name: "先手破甲炮", cost: 15, icon: "railgun",   col: "#E89852", brief: "开局先手轰掉 Boss 18%" },
    { id: "bp_blackhole", name: "贪食黑洞",   cost: 18, icon: "blackhole", col: "#B89CF5", brief: "沿途吞球叠全局倍率" },
    { id: "bp_turret",    name: "护航副炮",   cost: 24, icon: "cannon",    col: "#68C4A8", brief: "每步自动补射 Boss" }
  ];

  var STAR_ITEMS = [
    { id: "battery",  name: "超频电池", cost: 2, icon: "battery", col: "#E2B46A", brief: "+3 燃料 · +35% 主炮" },
    { id: "magnet",   name: "聚星磁暴", cost: 2, icon: "magnet",  col: "#B89CF5", brief: "清全场障碍 + 聚拢同阶" },
    { id: "drill",    name: "破盾钻头", cost: 3, icon: "break",   col: "#E89852", brief: "立刻 BREAK 破防 + 重伤" },
    { id: "injector", name: "修复矩阵", cost: 3, icon: "repair",  col: "#68C4A8", brief: "回满护盾 + 升级2颗星" }
  ];

  var ATLAS_TIERS = [
    { v: 2,    name: "银灰月核" }, { v: 4,    name: "铁锈火星" },
    { v: 8,    name: "蔚蓝水星" }, { v: 16,   name: "土星巨环" },
    { v: 32,   name: "耀斑恒星" }, { v: 64,   name: "翡翠气星" },
    { v: 128,  name: "极寒冰星" }, { v: 256,  name: "琥珀巨星" },
    { v: 512,  name: "蓝超巨星" }, { v: 1024, name: "量子星核" },
    { v: 2048, name: "锻炉巨构" }, { v: 4096, name: "视界黑洞" }
  ];

  /* ============ 统一精密航天线性图标渲染引擎（彻底替代杂乱 Emoji） ============ */
  function drawBridgeIcon(c, kind, cx, cy, r, col, accent) {
    col = col || COL_ICE;
    accent = accent || COL_GOLD;
    c.save();
    c.translate(cx, cy);
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = Math.max(1.3, r * 0.13);
    c.lineCap = "round";
    c.lineJoin = "round";

    if (kind === "fuel" || kind === "battery") {
      // 燃料电池 + 能量条
      c.strokeRect(-r * 0.48, -r * 0.56, r * 0.96, r * 1.18);
      c.fillRect(-r * 0.22, -r * 0.74, r * 0.44, r * 0.18);
      c.strokeStyle = accent;
      c.beginPath();
      c.moveTo(r * 0.08, -r * 0.34); c.lineTo(-r * 0.16, r * 0.04);
      c.lineTo(r * 0.16, r * 0.04); c.lineTo(-r * 0.08, r * 0.38);
      c.stroke();
    } else if (kind === "shield") {
      // 六边形航天装甲盾
      c.beginPath();
      c.moveTo(0, -r * 0.78); c.lineTo(r * 0.66, -r * 0.42);
      c.lineTo(r * 0.58, r * 0.24); c.lineTo(0, r * 0.80);
      c.lineTo(-r * 0.58, r * 0.24); c.lineTo(-r * 0.66, -r * 0.42);
      c.closePath(); c.stroke();
      c.strokeStyle = accent;
      c.beginPath(); c.moveTo(0, -r * 0.44); c.lineTo(0, r * 0.42); c.stroke();
    } else if (kind === "cannon") {
      // 聚焦主炮准星
      c.beginPath(); c.arc(0, 0, r * 0.68, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = accent;
      c.beginPath(); c.arc(0, 0, r * 0.28, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(-r * 0.88, 0); c.lineTo(-r * 0.45, 0);
      c.moveTo(r * 0.45, 0); c.lineTo(r * 0.88, 0);
      c.moveTo(0, -r * 0.88); c.lineTo(0, -r * 0.45);
      c.moveTo(0, r * 0.45); c.lineTo(0, r * 0.88);
      c.stroke();
    } else if (kind === "railgun") {
      // 双轨穿透磁轨炮
      c.beginPath();
      c.moveTo(-r * 0.30, r * 0.68); c.lineTo(-r * 0.30, -r * 0.58);
      c.moveTo(r * 0.30, r * 0.68);  c.lineTo(r * 0.30, -r * 0.58);
      c.stroke();
      c.strokeStyle = accent;
      c.beginPath();
      c.moveTo(0, r * 0.72); c.lineTo(0, -r * 0.82);
      c.moveTo(-r * 0.28, -r * 0.48); c.lineTo(0, -r * 0.82); c.lineTo(r * 0.28, -r * 0.48);
      c.stroke();
    } else if (kind === "singularity_gun" || kind === "sing" || kind === "blackhole") {
      // 引力奇点双环
      c.beginPath(); c.arc(0, 0, r * 0.30, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
      c.beginPath(); c.arc(0, 0, r * 0.58, 0.3, Math.PI * 1.45); c.stroke();
      c.strokeStyle = accent;
      c.beginPath(); c.arc(0, 0, r * 0.80, Math.PI + 0.3, Math.PI * 2.45); c.stroke();
    } else if (kind === "pulse" || kind === "charge") {
      // 高能脉冲闪电
      c.strokeStyle = accent;
      c.beginPath();
      c.moveTo(r * 0.16, -r * 0.78); c.lineTo(-r * 0.38, r * 0.04);
      c.lineTo(r * 0.06, r * 0.04); c.lineTo(-r * 0.18, r * 0.78);
      c.lineTo(r * 0.42, -r * 0.10); c.lineTo(-r * 0.02, -r * 0.10);
      c.closePath(); c.stroke();
    } else if (kind === "magnet") {
      // 磁力弧
      c.beginPath();
      c.arc(0, -r * 0.05, r * 0.54, Math.PI, 0, true);
      c.moveTo(-r * 0.54, -r * 0.05); c.lineTo(-r * 0.54, -r * 0.58);
      c.moveTo(r * 0.54, -r * 0.05);  c.lineTo(r * 0.54, -r * 0.58);
      c.stroke();
      c.strokeStyle = accent;
      c.beginPath();
      c.moveTo(-r * 0.70, -r * 0.58); c.lineTo(-r * 0.38, -r * 0.58);
      c.moveTo(r * 0.38, -r * 0.58);  c.lineTo(r * 0.70, -r * 0.58);
      c.stroke();
    } else if (kind === "nova" || kind === "crit" || kind === "dust") {
      // 八芒星核爆/星尘
      for (var i = 0; i < 4; i++) {
        var a = i * Math.PI / 4;
        var len = (i % 2 === 0) ? r * 0.82 : r * 0.50;
        c.strokeStyle = (i % 2 === 0) ? accent : col;
        c.beginPath();
        c.moveTo(-Math.cos(a) * len, -Math.sin(a) * len);
        c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        c.stroke();
      }
      c.beginPath(); c.arc(0, 0, r * 0.22, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    } else if (kind === "wild" || kind === "prism") {
      // 棱镜菱晶
      c.beginPath();
      c.moveTo(0, -r * 0.78); c.lineTo(r * 0.62, 0);
      c.lineTo(0, r * 0.78); c.lineTo(-r * 0.62, 0); c.closePath();
      c.stroke();
      c.strokeStyle = accent;
      c.beginPath(); c.moveTo(-r * 0.62, 0); c.lineTo(r * 0.62, 0); c.stroke();
    } else if (kind === "rocket") {
      // 探险星舰简影
      c.beginPath();
      c.moveTo(0, -r * 0.80); c.lineTo(r * 0.34, r * 0.25);
      c.lineTo(r * 0.64, r * 0.58); c.lineTo(r * 0.16, r * 0.44);
      c.lineTo(-r * 0.16, r * 0.44); c.lineTo(-r * 0.64, r * 0.58);
      c.lineTo(-r * 0.34, r * 0.25); c.closePath(); c.stroke();
      c.strokeStyle = accent;
      c.beginPath(); c.moveTo(0, -r * 0.40); c.lineTo(0, r * 0.12); c.stroke();
    } else if (kind === "tree") {
      // 星座连线节点
      var pts = [[0, -0.62], [-0.58, 0.38], [0.58, 0.38]];
      c.beginPath();
      c.moveTo(pts[0][0] * r, pts[0][1] * r); c.lineTo(pts[1][0] * r, pts[1][1] * r);
      c.lineTo(pts[2][0] * r, pts[2][1] * r); c.closePath(); c.stroke();
      c.fillStyle = accent;
      for (var k = 0; k < 3; k++) {
        c.beginPath(); c.arc(pts[k][0] * r, pts[k][1] * r, r * 0.18, 0, Math.PI * 2); c.fill();
      }
    } else if (kind === "shop" || kind === "star") {
      // 精密五角星徽
      c.beginPath();
      for (var s = 0; s < 10; s++) {
        var rr = (s % 2 === 0) ? r * 0.78 : r * 0.34;
        var sa = s * Math.PI / 5 - Math.PI / 2;
        if (s === 0) c.moveTo(Math.cos(sa) * rr, Math.sin(sa) * rr);
        else c.lineTo(Math.cos(sa) * rr, Math.sin(sa) * rr);
      }
      c.closePath(); c.strokeStyle = accent; c.stroke();
    } else if (kind === "trial") {
      // 2×2 星盘网格
      var g = r * 0.12, u = r * 0.52;
      c.strokeRect(-u - g, -u - g, u, u);
      c.strokeRect(g, -u - g, u, u);
      c.strokeRect(-u - g, g, u, u);
      c.strokeStyle = accent;
      c.strokeRect(g, g, u, u);
    } else if (kind === "repair") {
      // 工程十字修复
      c.strokeStyle = accent;
      c.beginPath(); c.arc(0, 0, r * 0.72, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(-r * 0.36, 0); c.lineTo(r * 0.36, 0);
      c.moveTo(0, -r * 0.36); c.lineTo(0, r * 0.36);
      c.stroke();
    } else if (kind === "break" || kind === "warn") {
      // 破防裂盾三角警告
      c.strokeStyle = accent;
      c.beginPath();
      c.moveTo(0, -r * 0.76); c.lineTo(r * 0.74, r * 0.60); c.lineTo(-r * 0.74, r * 0.60);
      c.closePath(); c.stroke();
      c.strokeStyle = col;
      c.beginPath(); c.moveTo(0, -r * 0.25); c.lineTo(0, r * 0.18); c.stroke();
      c.beginPath(); c.arc(0, r * 0.38, r * 0.08, 0, Math.PI * 2); c.fill();
    } else if (kind === "frost") {
      // 六瓣冰晶
      for (var fi = 0; fi < 3; fi++) {
        var fa = fi * Math.PI / 3;
        c.beginPath();
        c.moveTo(-Math.cos(fa) * r * 0.72, -Math.sin(fa) * r * 0.72);
        c.lineTo(Math.cos(fa) * r * 0.72, Math.sin(fa) * r * 0.72);
        c.stroke();
      }
      c.strokeStyle = accent;
      c.beginPath(); c.arc(0, 0, r * 0.26, 0, Math.PI * 2); c.stroke();
    } else if (kind === "galaxy" || kind === "dark") {
      // 螺旋星系
      c.beginPath(); c.arc(0, 0, r * 0.25, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
      c.beginPath(); c.ellipse ? c.ellipse(0, 0, r * 0.80, r * 0.36, -0.45, 0, Math.PI * 2) : c.arc(0, 0, r * 0.6, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = accent;
      c.beginPath(); c.ellipse ? c.ellipse(0, 0, r * 0.56, r * 0.24, 0.65, 0, Math.PI * 2) : c.arc(0, 0, r * 0.4, 0, Math.PI * 2); c.stroke();
    } else if (kind === "slot" || kind === "combo") {
      // 三联槽/共振双环
      c.beginPath(); c.arc(-r * 0.28, 0, r * 0.42, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = accent;
      c.beginPath(); c.arc(r * 0.28, 0, r * 0.42, 0, Math.PI * 2); c.stroke();
    } else if (kind === "lock") {
      c.strokeRect(-r * 0.46, -r * 0.08, r * 0.92, r * 0.72);
      c.beginPath(); c.arc(0, -r * 0.08, r * 0.30, Math.PI, 0); c.stroke();
    } else {
      // 默认天文星标
      c.beginPath(); c.arc(0, 0, r * 0.56, 0, Math.PI * 2); c.stroke();
      c.fillStyle = accent;
      c.beginPath(); c.arc(0, 0, r * 0.20, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  /* ============ 数值格式化与存档规范化 ============ */
  function fmtNum(n) {
    n = Math.floor(Math.max(0, Number(n) || 0));
    if (n < 1000) return String(n);
    if (n < 1e6)  return (n / 1e3).toFixed(n < 1e4 ? 2 : 1) + "K";
    if (n < 1e9)  return (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M";
    if (n < 1e12) return (n / 1e9).toFixed(2) + "B";
    return (n / 1e12).toFixed(2) + "T";
  }

  function defaultIncData() {
    return {
      v: 2,
      dust: 0,
      totalDust: 0,
      darkMatter: 0,
      prestigeCount: 0,
      trialStars: 6,
      syncedCampaignStars: 0,
      zone: 1,
      galaxyIdx: 0,
      worldIdx: 0,
      runs: 0,
      bestRunDust: 0,
      coreKills: 0,
      nodes: {},
      blueprints: {},
      items: { battery: 1, magnet: 0, drill: 1, injector: 0 },
      atlas: { "2": 1, "4": 1 },
      liberated: {},
      relicsUnlocked: {},
      relicsEquipped: [],
      weaponsUnlocked: { pulse_cannon: 1 },
      weaponEquipped: "pulse_cannon",
      lastOnlineAt: Date.now()
    };
  }

  function normalizeIncData(raw, campaignTotalStars) {
    var d = defaultIncData();
    if (raw && typeof raw === "object") {
      if (typeof raw.dust === "number" && isFinite(raw.dust)) d.dust = Math.max(0, Math.floor(raw.dust));
      if (typeof raw.totalDust === "number" && isFinite(raw.totalDust)) d.totalDust = Math.max(d.dust, Math.floor(raw.totalDust));
      if (typeof raw.darkMatter === "number" && isFinite(raw.darkMatter)) d.darkMatter = Math.max(0, Math.floor(raw.darkMatter));
      if (typeof raw.prestigeCount === "number") d.prestigeCount = Math.max(0, raw.prestigeCount | 0);
      if (typeof raw.trialStars === "number") d.trialStars = Math.max(0, Math.floor(raw.trialStars));
      if (typeof raw.syncedCampaignStars === "number") d.syncedCampaignStars = Math.max(0, raw.syncedCampaignStars | 0);
      if (typeof raw.zone === "number") d.zone = Math.max(1, Math.min(3, raw.zone | 0));
      if (typeof raw.galaxyIdx === "number") d.galaxyIdx = Math.max(0, Math.min(2, raw.galaxyIdx | 0));
      if (typeof raw.worldIdx === "number") d.worldIdx = Math.max(0, Math.min(WORLDS.length - 1, raw.worldIdx | 0));
      if (typeof raw.runs === "number") d.runs = Math.max(0, raw.runs | 0);
      if (typeof raw.bestRunDust === "number") d.bestRunDust = Math.max(0, Math.floor(raw.bestRunDust));
      if (typeof raw.coreKills === "number") d.coreKills = Math.max(0, raw.coreKills | 0);
      if (raw.nodes && typeof raw.nodes === "object") {
        for (var i = 0; i < TECH_NODES.length; i++) {
          var nd = TECH_NODES[i];
          var lv = raw.nodes[nd.id] | 0;
          if (lv > 0) d.nodes[nd.id] = Math.min(nd.max, lv);
        }
      }
      if (raw.blueprints && typeof raw.blueprints === "object") {
        for (var bi = 0; bi < STAR_BLUEPRINTS.length; bi++) {
          if (raw.blueprints[STAR_BLUEPRINTS[bi].id]) d.blueprints[STAR_BLUEPRINTS[bi].id] = 1;
        }
      }
      if (raw.items && typeof raw.items === "object") {
        for (var ii = 0; ii < STAR_ITEMS.length; ii++) {
          var ik = STAR_ITEMS[ii].id;
          d.items[ik] = Math.max(0, (raw.items[ik] | 0));
        }
      }
      if (raw.atlas && typeof raw.atlas === "object") {
        for (var ak in raw.atlas) if (raw.atlas.hasOwnProperty(ak) && raw.atlas[ak]) d.atlas[ak] = 1;
      }
      if (raw.liberated && typeof raw.liberated === "object") {
        for (var lk in raw.liberated) if (raw.liberated.hasOwnProperty(lk) && raw.liberated[lk]) d.liberated[lk] = 1;
      }
      if (raw.relicsUnlocked && typeof raw.relicsUnlocked === "object") {
        for (var rk in raw.relicsUnlocked) if (raw.relicsUnlocked.hasOwnProperty(rk) && raw.relicsUnlocked[rk]) d.relicsUnlocked[rk] = 1;
      }
      if (Array.isArray(raw.relicsEquipped)) {
        var seen = {};
        for (var re = 0; re < raw.relicsEquipped.length; re++) {
          var rid = raw.relicsEquipped[re];
          if (d.relicsUnlocked[rid] && !seen[rid]) { seen[rid] = 1; d.relicsEquipped.push(rid); }
        }
      }
      if (raw.weaponsUnlocked && typeof raw.weaponsUnlocked === "object") {
        for (var wk in raw.weaponsUnlocked) if (raw.weaponsUnlocked.hasOwnProperty(wk) && raw.weaponsUnlocked[wk]) d.weaponsUnlocked[wk] = 1;
      }
      d.weaponsUnlocked.pulse_cannon = 1;
      if (typeof raw.weaponEquipped === "string" && d.weaponsUnlocked[raw.weaponEquipped]) {
        d.weaponEquipped = raw.weaponEquipped;
      }
      if (typeof raw.lastOnlineAt === "number" && raw.lastOnlineAt > 0) d.lastOnlineAt = raw.lastOnlineAt;
    }
    var cStars = Math.max(0, campaignTotalStars | 0);
    if (cStars > d.syncedCampaignStars) {
      d.trialStars += (cStars - d.syncedCampaignStars);
      d.syncedCampaignStars = cStars;
    }
    return d;
  }

  function compactIncForCookie(inc) {
    if (!inc) return null;
    var libMask = 0;
    for (var wi = 0; wi < WORLDS.length; wi++) if (inc.liberated && inc.liberated[wi]) libMask |= (1 << wi);
    var relMask = 0;
    for (var ri = 0; ri < RELICS.length; ri++) if (inc.relicsUnlocked && inc.relicsUnlocked[RELICS[ri].id]) relMask |= (1 << ri);
    var wpnMask = 0;
    for (var pi = 0; pi < WEAPONS.length; pi++) if (inc.weaponsUnlocked && inc.weaponsUnlocked[WEAPONS[pi].id]) wpnMask |= (1 << pi);
    return {
      d: inc.dust, td: inc.totalDust, dm: inc.darkMatter, pc: inc.prestigeCount,
      ts: inc.trialStars, scs: inc.syncedCampaignStars, z: inc.zone, gi: inc.galaxyIdx, wi: inc.worldIdx,
      r: inc.runs, br: inc.bestRunDust, ck: inc.coreKills,
      n: inc.nodes, bp: inc.blueprints, it: inc.items,
      lm: libMask, rm: relMask, wm: wpnMask, we: inc.weaponEquipped, re: inc.relicsEquipped,
      at: Object.keys(inc.atlas || {}).length, lo: inc.lastOnlineAt
    };
  }

  function expandIncFromCookie(c, campaignTotalStars) {
    if (!c || typeof c !== "object") return normalizeIncData(null, campaignTotalStars);
    var atlas = { "2": 1, "4": 1 };
    var atCnt = Math.min(ATLAS_TIERS.length, Math.max(2, c.at | 0));
    for (var i = 0; i < atCnt; i++) atlas[String(ATLAS_TIERS[i].v)] = 1;
    var liberated = {}, relicsUnlocked = {}, weaponsUnlocked = { pulse_cannon: 1 };
    var lm = c.lm | 0, rm = c.rm | 0, wm = c.wm | 0;
    for (var wi = 0; wi < WORLDS.length; wi++) if (lm & (1 << wi)) liberated[wi] = 1;
    for (var ri = 0; ri < RELICS.length; ri++) if (rm & (1 << ri)) relicsUnlocked[RELICS[ri].id] = 1;
    for (var pi = 0; pi < WEAPONS.length; pi++) if (wm & (1 << pi)) weaponsUnlocked[WEAPONS[pi].id] = 1;
    return normalizeIncData({
      dust: c.d, totalDust: c.td, darkMatter: c.dm, prestigeCount: c.pc,
      trialStars: c.ts, syncedCampaignStars: c.scs, zone: c.z, galaxyIdx: c.gi, worldIdx: c.wi,
      runs: c.r, bestRunDust: c.br, coreKills: c.ck,
      nodes: c.n, blueprints: c.bp, items: c.it,
      liberated: liberated, relicsUnlocked: relicsUnlocked, relicsEquipped: c.re || [],
      weaponsUnlocked: weaponsUnlocked, weaponEquipped: c.we || "pulse_cannon",
      atlas: atlas, lastOnlineAt: c.lo
    }, campaignTotalStars);
  }

  /* ============ 宿主上下文与状态 ============ */
  var host = null;
  var run = null;
  var runAnim = null;
  var runEffects = [];
  var bolts = [];
  var dustOrbs = [];
  var cannonBeam = null;
  var bossLaser = null;
  var incDrag = null;
  var incPreview = null;
  var bossHitFlash = 0;
  var bossShake = 0;
  var bossDisplayHp = 100;
  var breakBannerT = 0;
  var lootTicksLeft = 0;
  var lootTickTimer = 0;
  var titleShipX = 0, titleShipY = 0;
  var relicDrawerOpen = false;
  var atlasOpen = false;
  var offlinePopup = null;
  var treeCam = { x: 0, y: 20 };
  var treeDrag = null;
  var treeSelected = "fuel_cap";
  var shopTab = "bp";
  var UI = {};

  function getInc() {
    var p = host && host.getProgress ? host.getProgress() : null;
    if (!p) return defaultIncData();
    if (!p.inc) {
      var cs = getCampaignStars();
      p.inc = normalizeIncData(null, cs);
    }
    return p.inc;
  }

  function getCampaignStars() {
    var p = host && host.getProgress ? host.getProgress() : null;
    if (!p || !p.stars) return 0;
    var s = 0;
    for (var k in p.stars) if (p.stars.hasOwnProperty(k)) s += (p.stars[k] | 0);
    return s;
  }

  function nLv(id) { var inc = getInc(); return (inc.nodes && inc.nodes[id]) ? (inc.nodes[id] | 0) : 0; }
  function hasBp(id) { var inc = getInc(); return !!(inc.blueprints && inc.blueprints[id]); }
  function hasRelic(id) {
    var inc = getInc();
    return Array.isArray(inc.relicsEquipped) && inc.relicsEquipped.indexOf(id) >= 0;
  }
  function getRelicSlotCap() { return 2 + (nLv("relic_slot3") > 0 ? 1 : 0); }

  function getUnlockedGalaxies() {
    var inc = getInc();
    var g = 1;
    if (inc.liberated && inc.liberated[2]) g = 2;
    if (inc.liberated && inc.liberated[5]) g = 3;
    return g;
  }

  function isWorldUnlocked(wIdx) {
    if (wIdx <= 0) return true;
    var w = WORLDS[wIdx];
    if (!w) return false;
    var inc = getInc();
    if (w.galaxy >= getUnlockedGalaxies()) return false;
    var g = GALAXIES[w.galaxy];
    var posInGal = g.worlds.indexOf(wIdx);
    if (posInGal <= 0) return true;
    var prevId = g.worlds[posInGal - 1];
    return !!(inc.liberated && inc.liberated[prevId]);
  }

  function getUnlockedZones() { return getUnlockedGalaxies(); }

  function getMultipliers() {
    var inc = getInc();
    var cStars = getCampaignStars();
    var starMul = 1 + cStars * 0.05;
    var atlasCnt = Object.keys(inc.atlas || {}).length;
    var atlasMul = 1 + Math.max(0, atlasCnt - 2) * 0.12;
    var dmMul = 1 + (inc.darkMatter | 0) * 0.50;
    var dustTech = 1 + nLv("dust_yield") * 0.22 + nLv("zone_3") * 0.40;
    return {
      starMul: starMul,
      starPct: Math.round(cStars * 5),
      atlasMul: atlasMul,
      atlasCnt: atlasCnt,
      dmMul: dmMul,
      dustTech: dustTech,
      total: starMul * atlasMul * dmMul * dustTech
    };
  }

  function getColonyDustPerMin() {
    var inc = getInc();
    var sum = 0;
    for (var i = 0; i < WORLDS.length; i++) {
      if (inc.liberated && inc.liberated[i]) sum += WORLDS[i].colonyPerMin;
    }
    var mul = (1 + nLv("offline_fleet") * 0.35) * Math.pow(1.5, nLv("colony_boost"));
    if (hasRelic("dark_engine")) mul *= 1.6;
    return sum * mul * getMultipliers().dmMul;
  }

  function nodeCost(nd, curLv) {
    var lv = curLv != null ? curLv : nLv(nd.id);
    return Math.round(nd.base * Math.pow(nd.mul || 1.8, lv));
  }

  function isNodeUnlockedByGalaxy(nd) {
    return (nd.reqGal || 0) < getUnlockedGalaxies();
  }

  function canBuyNode(nd) {
    if (!nd || !isNodeUnlockedByGalaxy(nd)) return false;
    var inc = getInc();
    var lv = nLv(nd.id);
    if (lv >= nd.max) return false;
    for (var i = 0; i < nd.req.length; i++) {
      if (nLv(nd.req[i]) <= 0) return false;
    }
    return inc.dust >= nodeCost(nd, lv);
  }

  function countAffordableNodes() {
    var cnt = 0;
    for (var i = 0; i < TECH_NODES.length; i++) if (canBuyNode(TECH_NODES[i])) cnt++;
    return cnt;
  }

  function buyNode(id) {
    var nd = null;
    for (var i = 0; i < TECH_NODES.length; i++) if (TECH_NODES[i].id === id) { nd = TECH_NODES[i]; break; }
    if (!nd || !canBuyNode(nd)) return false;
    var inc = getInc();
    var lv = nLv(nd.id);
    var cost = nodeCost(nd, lv);
    inc.dust -= cost;
    inc.nodes[nd.id] = lv + 1;
    host.AudioBus.play("boost");
    host.saveProgress(true);
    return true;
  }

  function calcPrestigeGain() {
    var inc = getInc();
    if (nLv("supernova") <= 0 && !(inc.liberated && inc.liberated[8])) return 0;
    var td = inc.totalDust || 0;
    if (td < 4000) return 0;
    var totalDM = Math.floor(Math.sqrt(td / 2000));
    return Math.max(0, totalDM - (inc.darkMatter | 0));
  }

  function triggerSupernova() {
    var gain = calcPrestigeGain();
    if (gain <= 0) return 0;
    var inc = getInc();
    inc.darkMatter = (inc.darkMatter | 0) + gain;
    inc.prestigeCount = (inc.prestigeCount | 0) + 1;
    inc.trialStars = (inc.trialStars | 0) + Math.min(8, 2 + gain);
    inc.dust = 0;
    inc.nodes = { supernova: 1 };
    host.AudioBus.play("unlock_galaxy");
    host.saveProgress(true);
    return gain;
  }

  function buyBlueprint(id) {
    var bp = null;
    for (var i = 0; i < STAR_BLUEPRINTS.length; i++) if (STAR_BLUEPRINTS[i].id === id) { bp = STAR_BLUEPRINTS[i]; break; }
    if (!bp) return false;
    var inc = getInc();
    if (inc.blueprints[bp.id] || inc.trialStars < bp.cost) return false;
    inc.trialStars -= bp.cost;
    inc.blueprints[bp.id] = 1;
    host.AudioBus.play("boost");
    host.saveProgress(true);
    return true;
  }

  function buyStarItem(id) {
    var it = null;
    for (var i = 0; i < STAR_ITEMS.length; i++) if (STAR_ITEMS[i].id === id) { it = STAR_ITEMS[i]; break; }
    if (!it) return false;
    var inc = getInc();
    if (inc.trialStars < it.cost) return false;
    inc.trialStars -= it.cost;
    inc.items[it.id] = (inc.items[it.id] | 0) + 1;
    host.AudioBus.play("tap");
    host.saveProgress(true);
    return true;
  }

  function syncCampaignStars(newTotalStars) {
    var inc = getInc();
    var raw = (typeof newTotalStars === "number") ? newTotalStars : getCampaignStars();
    var t = Math.max(0, raw | 0);
    if (t > inc.syncedCampaignStars) {
      var diff = t - inc.syncedCampaignStars;
      inc.trialStars += diff;
      inc.syncedCampaignStars = t;
      return diff;
    }
    return 0;
  }
  function rewardDailyStarCoins(dkOrPerfect, stars) {
    var inc = getInc();
    var isPerfect = (typeof dkOrPerfect === "boolean") ? dkOrPerfect : ((stars | 0) >= 3);
    var gain = isPerfect ? 5 : 3;
    inc.trialStars += gain;
    return gain;
  }
  function rewardEndlessFloorCoins(floor) {
    var inc = getInc();
    var gain = 2 + (floor % 3 === 0 ? 3 : 0);
    inc.trialStars += gain;
    return gain;
  }

  function checkOfflineEarnings(nowOverride) {
    var inc = getInc();
    var rate = getColonyDustPerMin();
    if (rate <= 0) return null;
    var now = (typeof nowOverride === "number" && nowOverride > 0) ? nowOverride : Date.now();
    var sec = Math.min(12 * 3600, Math.max(0, Math.floor((now - (inc.lastOnlineAt || now)) / 1000)));
    if (sec < 45) return null;
    var gain = Math.max(5, Math.round(rate * (sec / 60)));
    offlinePopup = { sec: sec, gain: gain, dust: gain };
    return offlinePopup;
  }

  function claimOfflineEarnings() {
    if (!offlinePopup) return 0;
    var inc = getInc();
    var g = offlinePopup.gain;
    inc.dust += g;
    inc.totalDust += g;
    inc.lastOnlineAt = Date.now();
    offlinePopup = null;
    host.AudioBus.play("loot_tick", { idx: 3 });
    host.saveProgress(true);
    return g;
  }

  function selectGalaxy(gIdx) {
    var g = Math.max(0, Math.min(GALAXIES.length - 1, gIdx | 0));
    if (g >= getUnlockedGalaxies()) return false;
    var inc = getInc();
    inc.galaxyIdx = g;
    inc.zone = g + 1;
    var gal = GALAXIES[g];
    if (WORLDS[inc.worldIdx].galaxy !== g) {
      // 选中该星系内最新解锁但未解放的星球，否则选第一颗
      var pick = gal.worlds[0];
      for (var i = 0; i < gal.worlds.length; i++) {
        var wid = gal.worlds[i];
        if (isWorldUnlocked(wid) && !(inc.liberated && inc.liberated[wid])) { pick = wid; break; }
      }
      inc.worldIdx = pick;
    }
    host.saveProgress();
    return true;
  }

  function selectWorld(wIdx) {
    if (!isWorldUnlocked(wIdx)) return false;
    var inc = getInc();
    inc.worldIdx = wIdx;
    inc.galaxyIdx = WORLDS[wIdx].galaxy;
    inc.zone = inc.galaxyIdx + 1;
    host.saveProgress();
    return true;
  }

  function equipWeapon(wId) {
    var inc = getInc();
    if (!inc.weaponsUnlocked[wId]) return false;
    inc.weaponEquipped = wId;
    host.saveProgress(true);
    return true;
  }

  function toggleRelic(rId) {
    var inc = getInc();
    if (!inc.relicsUnlocked[rId]) return false;
    var idx = inc.relicsEquipped.indexOf(rId);
    if (idx >= 0) {
      inc.relicsEquipped.splice(idx, 1);
    } else {
      var cap = getRelicSlotCap();
      if (inc.relicsEquipped.length >= cap) inc.relicsEquipped.shift();
      inc.relicsEquipped.push(rId);
    }
    host.saveProgress(true);
    return true;
  }

  function onProfileChanged() {
    run = null;
    runAnim = null;
    offlinePopup = null;
    relicDrawerOpen = false;
    atlasOpen = false;
  }

  /* ============ 5×5 / 6×6 攻防战斗核心引擎 ============ */
  function pickNextWeakness(world, prevType) {
    var pool = [
      { type: "combo2",   label: "破防: 单步2连合" },
      { type: "reach16",  label: "破防: 合出≥16" },
      { type: "sing_hit", label: "破防: 引爆×2格" }
    ];
    if (world.id >= 4) pool.push({ type: "reach32", label: "破防: 合出≥32" });
    var pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick.type === prevType) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    return pick;
  }

  function pickDangerZone(size, world, prevZone) {
    var axis = "row";
    if (world.env === "cross_warn" || world.env === "omega") {
      axis = (prevZone && prevZone.axis === "row") ? "col" : "row";
    } else if (world.id >= 2 && Math.random() < 0.42) {
      axis = "col";
    }
    var idx = Math.floor(Math.random() * size);
    if (prevZone && prevZone.axis === axis && prevZone.idx === idx) {
      idx = (idx + 1 + Math.floor(Math.random() * (size - 1))) % size;
    }
    return { axis: axis, idx: idx };
  }

  function makeEmpty2D(n, val) {
    var g = [];
    for (var y = 0; y < n; y++) {
      var row = [];
      for (var x = 0; x < n; x++) row.push(val);
      g.push(row);
    }
    return g;
  }

  function pickSpecialType() {
    var inc = getInc();
    var cands = [];
    if (nLv("pulse_unlock") > 0)  cands.push({ id: "pulse",     w: 6 + nLv("pulse_unlock") * 4 });
    if (nLv("magnet_unlock") > 0) cands.push({ id: "magnet",    w: 5 + nLv("magnet_unlock") * 4 });
    if (nLv("nova_unlock") > 0)   cands.push({ id: "nova",      w: 5 + nLv("nova_unlock") * 4 });
    if (hasBp("bp_wild"))         cands.push({ id: "wild",      w: 7 });
    if (hasBp("bp_blackhole"))    cands.push({ id: "blackhole", w: 6 });
    if (!cands.length) return null;
    if (Math.random() > 0.17) return null;
    var tot = 0;
    for (var i = 0; i < cands.length; i++) tot += cands[i].w;
    var r = Math.random() * tot;
    for (var j = 0; j < cands.length; j++) {
      r -= cands[j].w;
      if (r <= 0) return cands[j].id;
    }
    return cands[0].id;
  }

  function spawnOneTile(rObj, forceVal) {
    var n = rObj.size;
    var empties = [];
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (rObj.grid[y][x] === 0) empties.push([x, y]);
      }
    }
    if (!empties.length) return false;
    var pt = empties[Math.floor(Math.random() * empties.length)];
    var x = pt[0], y = pt[1];
    if (forceVal) {
      rObj.grid[y][x] = forceVal;
      rObj.spec[y][x] = null;
      return true;
    }
    // 低概率刷新战术拾取物（护盾修复 / 主炮充能 / 爆裂桶）
    var pickProb = 0.06 + nLv("pickup_rate") * 0.025;
    if (rObj.moves > 0 && Math.random() < pickProb) {
      var pr = Math.random();
      if (rObj.shield < rObj.maxShield && pr < 0.38) rObj.grid[y][x] = INC_PICK_SHIELD;
      else if (pr < 0.72) rObj.grid[y][x] = INC_PICK_CHARGE;
      else rObj.grid[y][x] = INC_PICK_BARREL;
      rObj.spec[y][x] = null;
      return true;
    }
    var highChance = 0.20 + nLv("spawn_tier") * 0.12 + (rObj.world.galaxy * 0.08);
    var v = Math.random() < highChance ? (Math.random() < 0.25 && nLv("spawn_tier") >= 2 ? 8 : 4) : 2;
    rObj.grid[y][x] = v;
    rObj.spec[y][x] = pickSpecialType();
    return true;
  }

  function startMiningRun(worldOrZone) {
    var inc = getInc();
    var wIdx = inc.worldIdx | 0;
    if (typeof worldOrZone === "number") {
      if (worldOrZone >= 0 && worldOrZone < WORLDS.length && isWorldUnlocked(worldOrZone)) {
        wIdx = worldOrZone;
      } else if (worldOrZone >= 1 && worldOrZone <= 3) {
        var g = Math.min(getUnlockedGalaxies() - 1, worldOrZone - 1);
        wIdx = GALAXIES[g].worlds[0];
      }
    }
    if (!isWorldUnlocked(wIdx)) wIdx = 0;
    inc.worldIdx = wIdx;
    inc.galaxyIdx = WORLDS[wIdx].galaxy;
    inc.zone = inc.galaxyIdx + 1;
    var world = WORLDS[wIdx];
    var n = world.size;
    var maxShield = Math.min(5, 3 + nLv("shield_max"));
    var maxFuel = world.baseFuel + nLv("fuel_cap") * 2;
    var hpScale = 1 + (inc.liberated && inc.liberated[wIdx] ? 0.20 : 0);
    var bossMaxHp = Math.round(world.bossHp * hpScale);

    var grid = makeEmpty2D(n, 0);
    var spec = makeEmpty2D(n, null);
    var frozen = makeEmpty2D(n, 0);
    var sing = makeEmpty2D(n, 0);

    // 奇点增幅格（默认中央偏左上 1 格；双奇点星球或 T3 科技给 2 格）
    sing[1][1] = 1;
    if (world.env === "dual_sing" || nLv("dual_sing_t") > 0 || n >= 6) {
      sing[n - 2][n - 2] = 1;
    }
    // 棱镜（量子镜界或随身棱镜蓝图）
    if (world.env === "prism_6x6" || hasBp("bp_prism") || nLv("zone_2") > 0) {
      grid[0][n - 1] = INC_PRISM_S;
      if (n >= 6) grid[n - 1][0] = INC_PRISM_B;
    }
    // 陨石星球初始带 1 块污染岩
    if (world.env === "meteor" || world.env === "void_armor") {
      grid[Math.floor(n / 2)][n - 2] = INC_ROCK;
    }

    var startCannon = (hasRelic("cryo_cap") ? 35 : 0) + (hasRelic("dark_engine") ? 30 : 0);
    if (startCannon > 100) startCannon = 100;

    run = {
      worldIdx: wIdx,
      world: world,
      zone: world.galaxy + 1,
      size: n,
      wrap: !!world.wrap,
      grid: grid,
      spec: spec,
      frozen: frozen,
      sing: sing,
      shield: maxShield,
      maxShield: maxShield,
      aegisReady: nLv("shield_aegis") > 0,
      fuel: maxFuel,
      maxFuel: maxFuel,
      bossHp: bossMaxHp,
      bossMaxHp: bossMaxHp,
      bossCd: world.atkPeriod,
      bossCdMax: world.atkPeriod,
      weakness: pickNextWeakness(world, null),
      breakTurns: 0,
      dangerZone: pickDangerZone(n, world, null),
      cannon: startCannon,
      weaponId: inc.weaponEquipped || "pulse_cannon",
      dustEarned: 0,
      moves: 0,
      mergesTotal: 0,
      chainStreak: 0,
      bhMul: 1.0,
      coreKillsRun: 0,
      feverLeft: 0,
      selected: null,
      phase: "play", // "play" | "victory" | "defeat"
      defeatReason: "",
      deadlocked: false,
      idleSec: 0,
      hintMove: null,
      guideStep: (inc.runs === 0 && wIdx === 0) ? 1 : 0,
      firstClearReward: null,
      toast: null,
      placedPrisms: 0,
      prismPlaceMode: false
    };

    // 开局布子：确保上手就有顺畅可合成的组合（首局摆好直观 2 连合教学位）
    if (run.guideStep === 1) {
      grid[1][0] = 2; grid[1][1] = 2; grid[1][2] = 4;
      grid[3][1] = 4; grid[3][3] = 2; grid[0][2] = 2;
      grid[2][4] = 8; grid[4][0] = 2; grid[4][2] = 4;
      run.weakness = { type: "combo2", label: "破防: 单步2连合" };
      run.dangerZone = { axis: "row", idx: 2 };
    } else {
      var initVals = [2, 2, 4, 4, 2, 8, 2, 4, 2];
      if (n >= 6) initVals.push(4, 8, 2);
      for (var iv = 0; iv < initVals.length; iv++) spawnOneTile(run, initVals[iv]);
    }

    // 先手破甲炮蓝图
    if (hasBp("bp_pierce")) {
      var pierceDmg = Math.round(run.bossMaxHp * 0.18);
      run.bossHp = Math.max(1, run.bossHp - pierceDmg);
      run.toast = { msg: "先手破甲炮 -" + pierceDmg, t: 2.0, col: COL_GOLD };
    }

    bossDisplayHp = run.bossHp;
    runAnim = null;
    runEffects = [];
    bolts = [];
    dustOrbs = [];
    cannonBeam = null;
    bossLaser = null;
    incDrag = null;
    incPreview = null;
    breakBannerT = 0;
    lootTicksLeft = 0;

    host.setScene("inc_game");
    updateLayout();
    host.wakeLoop(1200);
    return run;
  }

  function recordAtlas(v) {
    var inc = getInc();
    var k = String(v);
    if (!inc.atlas[k]) {
      inc.atlas[k] = 1;
      return true;
    }
    return false;
  }

  /* ---- 滑行物理预览（支持奇点格吸附、外圈穿边、棱镜折射、障碍撞停、同阶连合、百搭/黑洞） ---- */
  function previewSlide(sx, sy, dir) {
    if (!run || run.phase !== "play") return null;
    var n = run.size;
    if (sx < 0 || sx >= n || sy < 0 || sy >= n) return null;
    var startV = run.grid[sy][sx];
    if (startV <= 0) return null;
    if (run.frozen[sy][sx] > 0) return null;
    var startSpec = run.spec[sy][sx];
    var dv = DIRS[dir];
    if (!dv) return null;

    var dx = dv[0], dy = dv[1];
    var cx = sx, cy = sy;
    var curV = startV;
    var curSpec = startSpec;
    var path = [{ x: sx, y: sy }];
    var merges = [];
    var pickups = [];
    var bounces = [];
    var thaws = [];
    var singHits = 0;
    var rockHit = null;
    var swallowed = 0;
    var visited = {};
    visited[sx + "," + sy + "," + dx + "," + dy + "," + curV] = 1;

    for (var step = 0; step < 36; step++) {
      var nx = cx + dx, ny = cy + dy;
      var wrapped = false;
      if (nx < 0 || nx >= n || ny < 0 || ny >= n) {
        if (run.wrap && (cx === 0 || cx === n - 1 || cy === 0 || cy === n - 1)) {
          nx = (nx + n) % n;
          ny = (ny + n) % n;
          wrapped = true;
        } else {
          break;
        }
      }
      var cell = run.grid[ny][nx];

      // 遇到棱镜 90° 折射
      if (cell === INC_PRISM_S || cell === INC_PRISM_B) {
        var ndx, ndy;
        if (cell === INC_PRISM_S) { ndx = -dy; ndy = -dx; }
        else { ndx = dy; ndy = dx; }
        cx = nx; cy = ny; dx = ndx; dy = ndy;
        bounces.push({ x: nx, y: ny, pathIdx: path.length });
        path.push({ x: nx, y: ny, wrapEdge: wrapped });
        var bKey = cx + "," + cy + "," + dx + "," + dy + "," + curV;
        if (visited[bKey]) break;
        visited[bKey] = 1;
        continue;
      }

      // 遇到污染陨石：高阶球（≥8）或新星弹直接撞碎，否则停在前方
      if (cell === INC_ROCK) {
        if (curV >= 8 || curSpec === "nova" || curSpec === "blackhole") {
          rockHit = { x: nx, y: ny, smashed: true };
          cx = nx; cy = ny;
          path.push({ x: nx, y: ny, wrapEdge: wrapped });
          break;
        }
        break;
      }

      // 遇到战术拾取物：穿过即拾取
      if (cell === INC_PICK_SHIELD || cell === INC_PICK_CHARGE || cell === INC_PICK_BARREL) {
        pickups.push({ x: nx, y: ny, kind: cell });
        cx = nx; cy = ny;
        path.push({ x: nx, y: ny, wrapEdge: wrapped });
        if (cell === INC_PICK_BARREL) break; // 爆裂桶原地引爆
        continue;
      }

      // 空格：滑入；若为空奇点增幅格则吸附停靠
      if (cell === 0) {
        cx = nx; cy = ny;
        path.push({ x: nx, y: ny, wrapEdge: wrapped });
        if (run.sing[ny][nx] === 1 && !(sx === nx && sy === ny)) {
          break; // 吸附进奇点增幅格
        }
        var eKey = cx + "," + cy + "," + dx + "," + dy + "," + curV;
        if (visited[eKey]) break;
        visited[eKey] = 1;
        continue;
      }

      // 遇到另一颗星球
      if (cell > 0) {
        var targetSpec = run.spec[ny][nx];
        var isBlackhole = (curSpec === "blackhole" || targetSpec === "blackhole");
        var isWild = (curSpec === "wild" || targetSpec === "wild");
        if (cell === curV || isWild || isBlackhole) {
          var nextV = isBlackhole ? Math.max(curV, cell) * 2 : (isWild ? Math.max(curV, cell) * 2 : curV * 2);
          var onSing = (run.sing[ny][nx] === 1);
          if (onSing) singHits++;
          if (run.frozen[ny][nx] > 0) thaws.push({ x: nx, y: ny });
          if (isBlackhole) swallowed++;
          var mergedSpec = curSpec || targetSpec;
          if ((curSpec === "pulse" && targetSpec === "nova") || (curSpec === "nova" && targetSpec === "pulse")) {
            mergedSpec = "cross_nova";
          }
          curV = nextV;
          curSpec = mergedSpec;
          cx = nx; cy = ny;
          merges.push({ x: nx, y: ny, value: curV, onSing: onSing, spec: curSpec, pathIdx: path.length });
          path.push({ x: nx, y: ny, wrapEdge: wrapped });
          continue;
        } else {
          break;
        }
      }
      break;
    }

    // 如果最终停在棱镜上，不能停，退回前一个有效位置
    while (path.length > 1) {
      var last = path[path.length - 1];
      var lv = run.grid[last.y][last.x];
      if (lv === INC_PRISM_S || lv === INC_PRISM_B) path.pop();
      else break;
    }

    if (path.length <= 1 && !merges.length && !rockHit && !pickups.length) return null;
    var endPt = path[path.length - 1];
    return {
      from: { x: sx, y: sy },
      to: { x: endPt.x, y: endPt.y },
      dir: dir,
      path: path,
      startV: startV,
      finalV: curV,
      finalSpec: curSpec,
      merges: merges,
      pickups: pickups,
      bounces: bounces,
      thaws: thaws,
      singHits: singHits,
      rockHit: rockHit,
      swallowed: swallowed
    };
  }

  function hasAnyLegalMove() {
    if (!run || run.phase !== "play") return true;
    if (run.cannon >= 100) return true;
    var n = run.size;
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (run.grid[y][x] > 0 && run.frozen[y][x] === 0) {
          for (var di = 0; di < 4; di++) {
            if (previewSlide(x, y, DIR_KEYS[di])) return true;
          }
        }
      }
    }
    return false;
  }

  function computeHintMove() {
    if (!run || run.phase !== "play") return null;
    var n = run.size;
    var best = null, bestScore = -1e9;
    var dz = run.dangerZone;
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (run.grid[y][x] <= 0 || run.frozen[y][x] > 0) continue;
        for (var di = 0; di < 4; di++) {
          var pv = previewSlide(x, y, DIR_KEYS[di]);
          if (!pv) continue;
          var sc = pv.merges.length * 120 + pv.finalV * 2 + pv.singHits * 90 + pv.pickups.length * 60 + pv.bounces.length * 35;
          // 优先推荐达成当前弱点 BREAK 的步法
          if (run.weakness) {
            if (run.weakness.type === "combo2" && pv.merges.length >= 2) sc += 500;
            if (run.weakness.type === "reach16" && pv.finalV >= 16 && pv.merges.length > 0) sc += 500;
            if (run.weakness.type === "reach32" && pv.finalV >= 32 && pv.merges.length > 0) sc += 500;
            if (run.weakness.type === "sing_hit" && pv.singHits > 0) sc += 500;
          }
          // 优先把红区危险带里的星球滑出去
          if (dz && run.bossCd <= 1) {
            var wasIn = (dz.axis === "row" ? y === dz.idx : x === dz.idx);
            var endIn = (dz.axis === "row" ? pv.to.y === dz.idx : pv.to.x === dz.idx);
            if (wasIn && !endIn) sc += 220;
            if (!wasIn && endIn) sc -= 120;
          }
          if (sc > bestScore) { bestScore = sc; best = pv; }
        }
      }
    }
    return best;
  }

  function spawnBossBolt(gx, gy, dmg, col) {
    if (!UI.board || !UI.bossCenter) return;
    var pt = cellCenter(gx, gy);
    bolts.push({
      x0: pt.x, y0: pt.y,
      x1: UI.bossCenter.x + (Math.random() - 0.5) * 26,
      y1: UI.bossCenter.y + (Math.random() - 0.5) * 18,
      t: 0, dur: 0.24, col: col || COL_GOLD, dmg: dmg
    });
  }

  function spawnDustOrb(x, y, count) {
    if (!UI.dustAnchor) return;
    var c = Math.min(6, Math.max(1, count | 0));
    for (var i = 0; i < c; i++) {
      dustOrbs.push({
        x0: x + (Math.random() - 0.5) * 24, y0: y + (Math.random() - 0.5) * 24,
        x1: UI.dustAnchor.x, y1: UI.dustAnchor.y,
        t: -i * 0.045, dur: 0.42
      });
    }
  }

  function dealBossDamage(rawDmg, fromGx, fromGy, col) {
    if (!run || run.phase !== "play") return 0;
    var techMul = 1 + nLv("core_crit") * 0.25;
    var dmg = rawDmg * techMul;
    if (run.world.env === "void_armor" && run.breakTurns <= 0) dmg *= 0.70;
    if (run.breakTurns > 0) {
      var brkMul = (run.world.env === "void_armor" ? 2.4 : 2.0) + nLv("break_amp") * 0.25 + (hasRelic("forge_valve") ? 0.35 : 0);
      dmg *= brkMul;
    }
    dmg = Math.max(1, Math.round(dmg));
    run.bossHp = Math.max(0, run.bossHp - dmg);
    bossHitFlash = 1.0;
    bossShake = Math.max(bossShake, Math.min(10, 3 + Math.log2(dmg + 1)));
    if (fromGx != null) spawnBossBolt(fromGx, fromGy, dmg, col || COL_GOLD);
    return dmg;
  }

  function triggerBreak() {
    if (!run || run.phase !== "play") return;
    run.breakTurns = 2;
    run.bossCd = run.bossCdMax;
    run.weakness = pickNextWeakness(run.world, run.weakness && run.weakness.type);
    run.dangerZone = pickDangerZone(run.size, run.world, run.dangerZone);
    breakBannerT = 1.6;
    if (hasRelic("break_heal") && run.shield < run.maxShield) {
      run.shield++;
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y - 8, "破防过载 +1护盾", COL_MINT, 13);
    }
    host.setHitstop(0.06);
    host.setScreenShake(8);
    host.setFlash(0.75, "226,180,106");
    host.AudioBus.play("boss_break");
    if (UI.bossCenter) {
      host.spawnBurst(UI.bossCenter.x, UI.bossCenter.y, COL_GOLD, 22, 165);
      host.spawnFloat(UI.bossCenter.x, UI.bossCenter.y + 8, "BREAK 破防 · 易伤×2!", COL_GOLD, 16);
    }
  }

  function finishRunVictory() {
    if (!run || run.phase !== "play") return;
    run.phase = "victory";
    var inc = getInc();
    inc.runs = (inc.runs | 0) + 1;
    inc.coreKills = (inc.coreKills | 0) + 1;

    var w = run.world;
    var firstClear = !(inc.liberated && inc.liberated[w.id]);
    var clearBonus = Math.round(w.firstDust * (firstClear ? 1.0 : 0.35) * getMultipliers().total * 0.45);
    run.dustEarned += clearBonus;
    inc.dust += run.dustEarned;
    inc.totalDust += run.dustEarned;
    if (run.dustEarned > (inc.bestRunDust || 0)) inc.bestRunDust = run.dustEarned;

    var reward = { firstClear: firstClear, stars: 0, relic: null, weapon: null, galaxy: null };
    if (firstClear) {
      inc.liberated[w.id] = 1;
      inc.trialStars = (inc.trialStars | 0) + w.firstStars;
      reward.stars = w.firstStars;
      if (w.relicId && !inc.relicsUnlocked[w.relicId]) {
        inc.relicsUnlocked[w.relicId] = 1;
        if (inc.relicsEquipped.length < getRelicSlotCap()) inc.relicsEquipped.push(w.relicId);
        reward.relic = w.relicId;
      }
      if (w.unlockWeapon && !inc.weaponsUnlocked[w.unlockWeapon]) {
        inc.weaponsUnlocked[w.unlockWeapon] = 1;
        inc.weaponEquipped = w.unlockWeapon;
        reward.weapon = w.unlockWeapon;
      }
      if (w.unlockGalaxy != null) {
        reward.galaxy = GALAXIES[w.unlockGalaxy].name;
      }
    }
    run.firstClearReward = reward;
    inc.lastOnlineAt = Date.now();
    host.saveProgress(true);

    // 终结反馈：120ms 慢镜顿帧 + 三段连锁爆破音 + 凯旋和弦 + 战利品连响
    host.setHitstop(0.12);
    host.setScreenShake(12);
    host.setFlash(0.95, "235,200,130");
    host.AudioBus.play("boss_kill");
    if (reward.galaxy || reward.weapon) {
      host.AudioBus.play("unlock_galaxy", { delay: 0.42 });
    }
    lootTicksLeft = 6;
    lootTickTimer = 0.25;
    if (UI.bossCenter) {
      host.spawnBurst(UI.bossCenter.x, UI.bossCenter.y, COL_GOLD, 30, 195);
      host.spawnBurst(UI.bossCenter.x, UI.bossCenter.y, COL_ICE, 16, 145);
      spawnDustOrb(UI.bossCenter.x, UI.bossCenter.y, 6);
    }
  }

  function finishRunDefeat(reason) {
    if (!run || run.phase !== "play") return;
    run.phase = "defeat";
    run.defeatReason = reason || "护盾耗尽";
    var inc = getInc();
    inc.runs = (inc.runs | 0) + 1;
    // 战败惩罚：仅带回 50% 本局采集星尘，且不解放星球
    var kept = Math.floor(run.dustEarned * 0.5);
    run.dustKept = kept;
    inc.dust += kept;
    inc.totalDust += kept;
    inc.lastOnlineAt = Date.now();
    host.saveProgress(true);
    host.AudioBus.play("fail");
    host.setScreenShake(9);
    host.setFlash(0.7, "229,107,78");
  }

  function resolveBossAttack() {
    if (!run || run.phase !== "play") return;
    var dz = run.dangerZone;
    var n = run.size;
    var hitTargets = [];
    for (var i = 0; i < n; i++) {
      var gx = dz.axis === "row" ? i : dz.idx;
      var gy = dz.axis === "row" ? dz.idx : i;
      if (run.grid[gy][gx] > 0) hitTargets.push({ x: gx, y: gy, v: run.grid[gy][gx] });
    }
    bossLaser = { axis: dz.axis, idx: dz.idx, t: 0, dur: 0.45 };

    if (hitTargets.length === 0) {
      // 玩家成功把星球全滑离危险带 -> 完美闪避！
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 22, "完美规避危险带!", COL_MINT, 14);
      host.AudioBus.play("move");
    } else if (run.aegisReady) {
      run.aegisReady = false;
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 22, "旗舰圣盾抵消攻击!", COL_CYAN, 14);
      host.AudioBus.play("thaw");
    } else {
      // 负反馈惩罚：扣 1 护盾 + 击碎危险区至多 2 颗最低阶星球 + 掉落 1 块阻挡陨石
      hitTargets.sort(function (a, b) { return a.v - b.v; });
      var smashCnt = Math.min(2, hitTargets.length);
      for (var k = 0; k < smashCnt; k++) {
        var ht = hitTargets[k];
        run.grid[ht.y][ht.x] = (k === 0) ? INC_ROCK : 0;
        run.spec[ht.y][ht.x] = null;
        run.frozen[ht.y][ht.x] = 0;
        var hc = cellCenter(ht.x, ht.y);
        host.spawnBurst(hc.x, hc.y, COL_DANGER, 12, 130);
      }
      run.shield = Math.max(0, run.shield - 1);
      host.AudioBus.play("shield_hit");
      host.setScreenShake(10);
      host.setFlash(0.85, "229,107,78");
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 22, "护盾受损 -1 · 陨石坠落!", COL_DANGER, 14.5);

      // 遗物：碎盾震荡波
      if (hasRelic("shield_nova")) {
        var cleared = 0;
        for (var ry = 0; ry < n; ry++) {
          for (var rx = 0; rx < n; rx++) {
            if (run.grid[ry][rx] === INC_ROCK) { run.grid[ry][rx] = 0; cleared++; }
          }
        }
        dealBossDamage(Math.round(run.bossMaxHp * 0.10), Math.floor(n / 2), Math.floor(n / 2), COL_CYAN);
        if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 42, "碎盾震荡波清岩×" + cleared, COL_CYAN, 12.5);
      }
    }

    // 冰霜星域词条：额外冻结 1 颗随机星球 2 回合
    if (run.world.env === "frost" || run.world.env === "cross_warn") {
      var cand = [];
      for (var fy = 0; fy < n; fy++) {
        for (var fx = 0; fx < n; fx++) {
          if (run.grid[fy][fx] > 0 && run.frozen[fy][fx] === 0) cand.push([fx, fy]);
        }
      }
      if (cand.length) {
        var fp = cand[Math.floor(Math.random() * cand.length)];
        run.frozen[fp[1]][fp[0]] = 2;
        host.AudioBus.play("thaw");
      }
    }

    run.bossCd = run.bossCdMax;
    run.dangerZone = pickDangerZone(n, run.world, dz);
    if (run.bossHp <= 0) { finishRunVictory(); return; }
    if (run.shield <= 0) { finishRunDefeat("护盾耗尽 · 紧急撤退"); return; }
  }

  function applySpecialEffects(pv, totalDmgRef) {
    var n = run.size;
    var tx = pv.to.x, ty = pv.to.y;
    var sp = pv.finalSpec;
    if (!sp || pv.merges.length === 0) return;

    if (sp === "pulse" || sp === "cross_nova") {
      var mul = sp === "cross_nova" ? 2.4 : 1.0;
      for (var i = 0; i < n; i++) {
        if (run.grid[ty][i] === INC_ROCK) run.grid[ty][i] = 0;
        if (run.grid[i][tx] === INC_ROCK) run.grid[i][tx] = 0;
        if (run.frozen[ty][i] > 0) run.frozen[ty][i] = 0;
        if (run.frozen[i][tx] > 0) run.frozen[i][tx] = 0;
      }
      totalDmgRef.dmg += Math.round(pv.finalV * 2.5 * mul);
      runEffects.push({ kind: "pulse", x: tx, y: ty, t: 0, max: 0.42 });
      host.AudioBus.play("shockwave");
    } else if (sp === "nova") {
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          var nx = tx + dx, ny = ty + dy;
          if (nx >= 0 && nx < n && ny >= 0 && ny < n) {
            if (run.grid[ny][nx] === INC_ROCK) run.grid[ny][nx] = 0;
            if (run.frozen[ny][nx] > 0) run.frozen[ny][nx] = 0;
          }
        }
      }
      totalDmgRef.dmg += Math.round(pv.finalV * 3.2);
      runEffects.push({ kind: "nova", x: tx, y: ty, t: 0, max: 0.46 });
      host.AudioBus.play("shockwave");
    } else if (sp === "magnet") {
      for (var my = Math.max(0, ty - 2); my <= Math.min(n - 1, ty + 2); my++) {
        for (var mx = Math.max(0, tx - 2); mx <= Math.min(n - 1, tx + 2); mx++) {
          if ((mx === tx && my === ty) || run.grid[my][mx] <= 0 || run.frozen[my][mx] > 0) continue;
          var sx = mx + Math.sign(tx - mx), sy = my + Math.sign(ty - my);
          if (sx >= 0 && sx < n && sy >= 0 && sy < n && run.grid[sy][sx] === 0) {
            run.grid[sy][sx] = run.grid[my][mx];
            run.spec[sy][sx] = run.spec[my][mx];
            run.grid[my][mx] = 0;
            run.spec[my][mx] = null;
          }
        }
      }
      runEffects.push({ kind: "magnet", x: tx, y: ty, t: 0, max: 0.38 });
    }
  }

  function executeMove(sx, sy, dir) {
    if (!run || run.phase !== "play" || run.deadlocked) return null;
    var pv = previewSlide(sx, sy, dir);
    if (!pv) {
      // 空划负反馈：提示并令 Boss 倒计时 -1
      run.bossCd = Math.max(0, run.bossCd - 1);
      host.AudioBus.play("hit");
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 18, "无效滑动 · Boss 加速逼近!", COL_DANGER, 12.5);
      if (run.bossCd <= 0) resolveBossAttack();
      return null;
    }

    run.idleSec = 0;
    run.hintMove = null;
    run.selected = null;
    run.moves++;
    if (run.guideStep > 0) run.guideStep = 0;

    // 冻结倒计时递减
    for (var fy = 0; fy < run.size; fy++) {
      for (var fx = 0; fx < run.size; fx++) {
        if (run.frozen[fy][fx] > 0) run.frozen[fy][fx]--;
      }
    }

    // 扣减燃料（狂热态免扣）
    if (run.feverLeft > 0) run.feverLeft--;
    else run.fuel = Math.max(0, run.fuel - 1);

    // 清空起点与路径中已被合/拾取的格
    run.grid[sy][sx] = 0;
    run.spec[sy][sx] = null;
    for (var mi = 0; mi < pv.merges.length; mi++) {
      var mg = pv.merges[mi];
      run.grid[mg.y][mg.x] = 0;
      run.spec[mg.y][mg.x] = null;
      run.frozen[mg.y][mg.x] = 0;
    }
    for (var pi = 0; pi < pv.pickups.length; pi++) {
      var pk = pv.pickups[pi];
      run.grid[pk.y][pk.x] = 0;
      if (pk.kind === INC_PICK_SHIELD) {
        if (run.shield < run.maxShield) run.shield++;
        host.AudioBus.play("boost");
        var pc1 = cellCenter(pk.x, pk.y);
        host.spawnFloat(pc1.x, pc1.y - 10, "+1 护盾", COL_MINT, 13);
      } else if (pk.kind === INC_PICK_CHARGE) {
        run.cannon = Math.min(100, run.cannon + 30);
        host.AudioBus.play("boost");
        var pc2 = cellCenter(pk.x, pk.y);
        host.spawnFloat(pc2.x, pc2.y - 10, "+30% 主炮", COL_GOLD, 13);
      } else if (pk.kind === INC_PICK_BARREL) {
        for (var bdy = -1; bdy <= 1; bdy++) {
          for (var bdx = -1; bdx <= 1; bdx++) {
            var bnx = pk.x + bdx, bny = pk.y + bdy;
            if (bnx >= 0 && bnx < run.size && bny >= 0 && bny < run.size) {
              if (run.grid[bny][bnx] === INC_ROCK) run.grid[bny][bnx] = 0;
              if (run.frozen[bny][bnx] > 0) run.frozen[bny][bnx] = 0;
            }
          }
        }
        dealBossDamage(Math.round(run.bossMaxHp * 0.12), pk.x, pk.y, COL_DANGER);
        host.AudioBus.play("shockwave");
        var pc3 = cellCenter(pk.x, pk.y);
        host.spawnBurst(pc3.x, pc3.y, COL_DANGER, 18, 150);
        host.spawnFloat(pc3.x, pc3.y - 10, "爆裂桶轰炸!", COL_DANGER, 13.5);
      }
    }
    if (pv.rockHit && pv.rockHit.smashed) {
      run.grid[pv.rockHit.y][pv.rockHit.x] = 0;
      var rc = cellCenter(pv.rockHit.x, pv.rockHit.y);
      host.spawnBurst(rc.x, rc.y, "#9AA6B8", 12, 120);
      host.AudioBus.play("shatter");
    }

    // 落定终点
    run.grid[pv.to.y][pv.to.x] = pv.finalV;
    run.spec[pv.to.y][pv.to.x] = pv.finalSpec;
    if (pv.swallowed > 0) run.bhMul += pv.swallowed * 0.30;

    // 动画轨迹（保证 path >= 2）
    runAnim = {
      path: pv.path.length >= 2 ? pv.path : [pv.from, pv.to],
      val: pv.finalV,
      spec: pv.finalSpec,
      t: 0,
      dur: Math.min(0.22, 0.08 + pv.path.length * 0.022)
    };

    // 伤害、星尘（收敛后经济 ~22%）与连续合成声画反馈
    var mCount = pv.merges.length;
    var dmgBox = { dmg: 0 };
    var dustStep = 0;
    var mulInfo = getMultipliers();

    if (mCount > 0) {
      run.mergesTotal += mCount;
      run.chainStreak = Math.min(6, (run.chainStreak || 0) + 1);
      var singMul = pv.singHits > 0 ? Math.pow(2 + nLv("sing_amp") * 0.5, pv.singHits) : 1;
      var prismMul = pv.bounces.length > 0 ? Math.pow(1.4 + nLv("zone_2") * 0.4, pv.bounces.length) : 1;
      var comboMul = Math.pow(1.65, mCount - 1);

      // 连续合成错峰 55ms 播五声音阶升调 + 高连击叠重低音与震屏
      for (var ci = 0; ci < mCount; ci++) {
        var cm = pv.merges[ci];
        recordAtlas(cm.value);
        host.AudioBus.play("merge", {
          comboIdx: ci,
          chain: Math.min(3, run.chainStreak - 1),
          delay: ci * 0.055,
          x: cm.x
        });
        var mp = cellCenter(cm.x, cm.y);
        host.spawnBurst(mp.x, mp.y, cm.onSing ? COL_GOLD : COL_CYAN, 8 + ci * 3, 110 + ci * 22);
        dmgBox.dmg += cm.value * 3.8 * comboMul * singMul * prismMul * run.bhMul;
        dustStep += cm.value * 0.42 * comboMul * singMul * prismMul;
      }

      if (mCount >= 2) {
        var ep = cellCenter(pv.to.x, pv.to.y);
        host.spawnFloat(ep.x, ep.y - 16, mCount + " 连合!", mCount >= 3 ? COL_GOLD : COL_CYAN, 15 + Math.min(4, mCount));
        if (mCount >= 3) {
          host.setScreenShake(6.5);
          host.AudioBus.play("superchain", { delay: mCount * 0.055 });
        }
        // 科技：冲击共振（2连合震碎邻格陨石/冰封）
        if (nLv("combo_shock") > 0) {
          var adj = [[1,0],[-1,0],[0,1],[0,-1]];
          for (var ai = 0; ai < 4; ai++) {
            var ax = pv.to.x + adj[ai][0], ay = pv.to.y + adj[ai][1];
            if (ax >= 0 && ax < run.size && ay >= 0 && ay < run.size) {
              if (run.grid[ay][ax] === INC_ROCK) run.grid[ay][ax] = 0;
              if (run.frozen[ay][ax] > 0) run.frozen[ay][ax] = 0;
            }
          }
        }
      }

      // 异能星效果
      applySpecialEffects(pv, dmgBox);

      // 遗物联动
      if (hasRelic("cryo_melt") && pv.finalV >= 16) {
        for (var cy2 = 0; cy2 < run.size; cy2++) for (var cx2 = 0; cx2 < run.size; cx2++) run.frozen[cy2][cx2] = 0;
        run.cannon = Math.min(100, run.cannon + 15);
      }
      if (hasRelic("twin_missile") && pv.finalV >= 32) {
        var extraM = Math.round(pv.finalV * 2.4);
        dmgBox.dmg += extraM;
        spawnBossBolt(pv.to.x, pv.to.y, extraM, COL_MINT);
      }

      // 充能主炮
      var chargeAdd = (12 + mCount * 10 + pv.singHits * 10) * (1 + nLv("cannon_rate") * 0.20);
      if (hasRelic("combo_charge") && mCount >= 2) chargeAdd += 18;
      if (hasRelic("prism_amp") && mCount >= 3) { chargeAdd *= 1.6; dustStep *= 2; }
      run.cannon = Math.min(100, Math.round(run.cannon + chargeAdd));

      // 实际扣血与采集星尘
      var realDmg = dealBossDamage(dmgBox.dmg, pv.to.x, pv.to.y, pv.singHits > 0 ? COL_GOLD : COL_CYAN);
      var realDust = Math.max(1, Math.round(dustStep * mulInfo.total * (1 + run.world.galaxy * 0.45)));
      run.dustEarned += realDust;
      var ep2 = cellCenter(pv.to.x, pv.to.y);
      spawnDustOrb(ep2.x, ep2.y, Math.min(4, mCount));
      host.spawnFloat(ep2.x, ep2.y + 4, "-" + realDmg, COL_GOLD, 12.5);
    } else {
      run.chainStreak = 0;
      host.AudioBus.play("move", { x: pv.to.x });
      run.cannon = Math.min(100, run.cannon + 4);
    }

    // 护航副炮蓝图
    if (hasBp("bp_turret") && run.bossHp > 0) {
      dealBossDamage(Math.round(run.bossMaxHp * 0.03), Math.floor(run.size / 2), run.size - 1, COL_MINT);
    }

    // 记录个人统计
    var prof = host.getProgress() && host.getProgress().profile;
    if (prof) {
      prof.totalMoves = (prof.totalMoves | 0) + 1;
      prof.totalMerges = (prof.totalMerges | 0) + mCount;
    }

    // 击破 Boss 胜利检查
    if (run.bossHp <= 0) {
      finishRunVictory();
      return pv;
    }

    // 弱点 BREAK 判定
    var broke = false;
    if (run.weakness && run.breakTurns <= 0) {
      if (run.weakness.type === "combo2" && mCount >= 2) broke = true;
      else if (run.weakness.type === "reach16" && mCount > 0 && pv.finalV >= 16) broke = true;
      else if (run.weakness.type === "reach32" && mCount > 0 && pv.finalV >= 32) broke = true;
      else if (run.weakness.type === "sing_hit" && pv.singHits > 0) broke = true;
    }

    if (broke) {
      triggerBreak();
    } else {
      if (run.breakTurns > 0) {
        run.breakTurns--;
      } else {
        run.bossCd--;
        if (run.bossCd === 1) {
          host.AudioBus.play("warn_tick");
        } else if (run.bossCd <= 0) {
          resolveBossAttack();
          if (run.phase !== "play") return pv;
        }
      }
    }

    // 陨石星球词条：每 4 步空投 1 块阻挡陨石
    if (run.world.env === "meteor" && run.moves % 4 === 0) {
      spawnOneTile(run, INC_ROCK);
    }

    // 补 1 颗新星球
    spawnOneTile(run);

    // 检查燃料耗尽
    if (run.fuel <= 0 && run.feverLeft <= 0 && run.bossHp > 0) {
      finishRunDefeat("燃料耗尽 · 返航结算");
      return pv;
    }

    // 卡关检测
    if (!hasAnyLegalMove()) {
      run.deadlocked = true;
      host.AudioBus.play("warn_tick");
    }

    host.wakeLoop(800);
    return pv;
  }

  function fireMainCannon() {
    if (!run || run.phase !== "play" || run.cannon < 100) return false;
    run.cannon = 0;
    run.idleSec = 0;
    run.deadlocked = false;
    var n = run.size;
    var wId = run.weaponId || "pulse_cannon";
    var basePwr = (0.18 + nLv("cannon_power") * 0.055) * ((nLv("overdrive") > 0 && run.shield <= 1) ? 1.4 : 1.0);
    var dmg = Math.round(run.bossMaxHp * basePwr);
    var stun = 2 + nLv("cannon_stun");
    var mid = Math.floor(n / 2);

    if (wId === "railgun") {
      // 穿刺磁轨炮：整行 + 整列清全部陨石与冰封，高破甲伤
      for (var i = 0; i < n; i++) {
        if (run.grid[mid][i] === INC_ROCK) run.grid[mid][i] = 0;
        if (run.grid[i][mid] === INC_ROCK) run.grid[i][mid] = 0;
        run.frozen[mid][i] = 0;
        run.frozen[i][mid] = 0;
      }
      dmg = Math.round(dmg * 1.25);
      stun = 1 + nLv("cannon_stun");
    } else if (wId === "singularity_cannon") {
      // 重力奇点炮：3×3 聚拢同阶自动连合 + 附加 2 回合易伤
      var bestVal = 2;
      for (var sy = Math.max(0, mid - 1); sy <= Math.min(n - 1, mid + 1); sy++) {
        for (var sx = Math.max(0, mid - 1); sx <= Math.min(n - 1, mid + 1); sx++) {
          if (run.grid[sy][sx] === INC_ROCK) run.grid[sy][sx] = 0;
          run.frozen[sy][sx] = 0;
          if (run.grid[sy][sx] > 0) {
            bestVal = Math.max(bestVal, run.grid[sy][sx]);
            if (sx !== mid || sy !== mid) {
              run.grid[sy][sx] = 0;
              run.spec[sy][sx] = null;
            }
          }
        }
      }
      run.grid[mid][mid] = bestVal * 2;
      recordAtlas(bestVal * 2);
      run.breakTurns = Math.max(run.breakTurns, 2);
    } else {
      // 脉冲聚焦炮：3×3 清障轰炸 + 强眩晕
      for (var py = Math.max(0, mid - 1); py <= Math.min(n - 1, mid + 1); py++) {
        for (var px = Math.max(0, mid - 1); px <= Math.min(n - 1, mid + 1); px++) {
          if (run.grid[py][px] === INC_ROCK) run.grid[py][px] = 0;
          run.frozen[py][px] = 0;
        }
      }
    }

    run.bossCd = Math.min(run.bossCdMax + 2, run.bossCd + stun);
    var realDmg = dealBossDamage(dmg, mid, mid, wId === "railgun" ? COL_CYAN : (wId === "singularity_cannon" ? COL_VIOLET : COL_GOLD));
    cannonBeam = { t: 0, dur: 0.42, weaponId: wId };
    host.setHitstop(0.065);
    host.setScreenShake(10);
    host.setFlash(0.85, wId === "railgun" ? "124,200,248" : "226,180,106");
    host.AudioBus.play("cannon_fire");
    if (UI.bossCenter) {
      host.spawnBurst(UI.bossCenter.x, UI.bossCenter.y, COL_GOLD, 24, 180);
      host.spawnFloat(UI.bossCenter.x, UI.bossCenter.y + 12, "主炮轰击 -" + realDmg, COL_GOLD, 16);
    }
    if (run.bossHp <= 0) finishRunVictory();
    return true;
  }

  function triggerEmergencyShuffle() {
    if (!run || run.phase !== "play" || !run.deadlocked) return false;
    if (run.shield <= 1) {
      finishRunDefeat("无路可走 · 撤退结算");
      return true;
    }
    run.shield--;
    run.deadlocked = false;
    var n = run.size;
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (run.grid[y][x] === INC_ROCK) run.grid[y][x] = 0;
        run.frozen[y][x] = 0;
        if (run.grid[y][x] > 0 && run.grid[y][x] <= 4 && Math.random() < 0.5) run.grid[y][x] = 0;
      }
    }
    spawnOneTile(run, 2);
    spawnOneTile(run, 2);
    host.AudioBus.play("shield_hit");
    host.setScreenShake(7);
    if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 20, "紧急跃迁重排 (-1护盾)", COL_GOLD, 13.5);
    return true;
  }

  function useActiveItem(id) {
    if (!run || run.phase !== "play") return false;
    var inc = getInc();
    if ((inc.items[id] | 0) <= 0) return false;
    inc.items[id] = (inc.items[id] | 0) - 1;
    var n = run.size;
    if (id === "battery") {
      run.fuel += 3;
      run.cannon = Math.min(100, run.cannon + 35);
      host.AudioBus.play("boost");
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 16, "+3 燃料 · +35% 主炮", COL_GOLD, 13.5);
    } else if (id === "magnet") {
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        if (run.grid[y][x] === INC_ROCK) run.grid[y][x] = 0;
        run.frozen[y][x] = 0;
      }
      run.deadlocked = false;
      host.AudioBus.play("shockwave");
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 16, "聚星磁暴清障!", COL_VIOLET, 13.5);
    } else if (id === "drill") {
      dealBossDamage(Math.round(run.bossMaxHp * 0.22), Math.floor(n / 2), Math.floor(n / 2), COL_GOLD);
      triggerBreak();
      if (run.bossHp <= 0) finishRunVictory();
    } else if (id === "injector") {
      run.shield = run.maxShield;
      var boosted = 0;
      for (var iy = 0; iy < n && boosted < 2; iy++) {
        for (var ix = 0; ix < n && boosted < 2; ix++) {
          if (run.grid[iy][ix] > 0) { run.grid[iy][ix] *= 2; recordAtlas(run.grid[iy][ix]); boosted++; }
        }
      }
      host.AudioBus.play("boost");
      if (UI.board) host.spawnFloat(UI.board.x + UI.board.size / 2, UI.board.y + 16, "护盾回满 · 双星跃阶", COL_MINT, 13.5);
    }
    host.saveProgress();
    return true;
  }

  // 向后兼容旧接口占位
  function pickDraftCard() { return false; }
  function chooseOverdrive() { return false; }
  function togglePrismPlace() { return false; }
  function handlePrismPlaceAt() { return false; }

  /* ============ 坐标与布局辅助 ============ */
  function inRect(px, py, r) {
    return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }
  function inCircle(px, py, cx, cy, rad) {
    var dx = px - cx, dy = py - cy;
    return dx * dx + dy * dy <= rad * rad;
  }
  function cellRect(gx, gy) {
    var b = UI.board;
    var pad = b.pad, gap = b.gap, cell = b.cell;
    return { x: b.x + pad + gx * (cell + gap), y: b.y + pad + gy * (cell + gap), w: cell, h: cell };
  }
  function cellCenter(gx, gy) {
    var r = cellRect(gx, gy);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }
  function hitBoardCell(px, py) {
    if (!run || !UI.board) return null;
    var b = UI.board;
    if (px < b.x || px > b.x + b.size || py < b.y || py > b.y + b.size) return null;
    var step = b.cell + b.gap;
    var gx = Math.floor((px - b.x - b.pad + b.gap * 0.5) / step);
    var gy = Math.floor((py - b.y - b.pad + b.gap * 0.5) / step);
    if (gx < 0 || gx >= run.size || gy < 0 || gy >= run.size) return null;
    return { x: gx, y: gy };
  }

  /* ============ 响应式布局 ============ */
  function updateLayout() {
    if (!host || !host.getV) return;
    var V = host.getV();
    var w = V.w || 390, h = V.h || 740;
    UI.w = w; UI.h = h;

    // 1. 银河远征星图首页布局（适配 360×740 起）
    var padX = 14;
    var gTabW = Math.floor((w - padX * 2 - 76 - 12) / 3);
    UI.titleGalTabs = [];
    for (var gi = 0; gi < 3; gi++) {
      UI.titleGalTabs.push({ x: padX + gi * (gTabW + 4), y: 14, w: gTabW, h: 30 });
    }
    UI.titleProfBtn = { x: w - padX - 72, y: 14, w: 72, h: 30 };

    var navH = 56, navY = h - navH - 12;
    var colGap = 8, navW = Math.floor((w - padX * 2 - colGap * 2) / 3);
    UI.titleNavTree = { x: padX, y: navY, w: navW, h: navH };
    UI.titleNavShop = { x: padX + navW + colGap, y: navY, w: navW, h: navH };
    UI.titleNavSub  = { x: padX + (navW + colGap) * 2, y: navY, w: w - padX * 2 - (navW + colGap) * 2, h: navH };

    var ctaH = 48, ctaY = navY - ctaH - 10;
    UI.titleStartBtn = { x: padX, y: ctaY, w: w - padX * 2, h: ctaH };

    var loadH = 42, loadY = ctaY - loadH - 8;
    var wpnW = Math.floor((w - padX * 2 - 8) * 0.44);
    UI.titleWpnBtn   = { x: padX, y: loadY, w: wpnW, h: loadH };
    UI.titleRelicBtn = { x: padX + wpnW + 8, y: loadY, w: w - padX * 2 - wpnW - 8, h: loadH };

    var infoH = 46, infoY = loadY - infoH - 8;
    UI.titleInfoBar = { x: padX, y: infoY, w: w - padX * 2, h: infoH };

    UI.mapArea = { x: padX, y: 54, w: w - padX * 2, h: Math.max(190, infoY - 62) };

    // 2. 战局页布局（顶部 Boss 舞台 + 中部 5×5/6×6 星盘 + 底部旗舰/护盾/主炮栏）
    UI.backBtn = { x: 12, y: 12, w: 34, h: 34 };
    UI.dustAnchor = { x: w - 54, y: 28 };

    var topBossH = Math.max(162, Math.min(206, Math.round(h * 0.255)));
    var botHudH  = Math.max(118, Math.min(144, Math.round(h * 0.175)));
    var midAvailH = Math.max(210, h - topBossH - botHudH - 14);
    var boardSide = Math.floor(Math.min(w - 22, midAvailH));
    var n = (run && run.size) ? run.size : 5;
    var bPad = 8, bGap = n >= 6 ? 4 : 6;
    var bCell = (boardSide - bPad * 2 - bGap * (n - 1)) / n;
    var bX = Math.round((w - boardSide) / 2);
    var bY = topBossH + Math.round((midAvailH - boardSide) / 2) + 4;
    UI.board = { x: bX, y: bY, size: boardSide, pad: bPad, gap: bGap, cell: bCell, n: n };

    UI.bossCenter = { x: Math.round(w / 2), y: Math.round(topBossH * 0.42) };
    UI.bossHpBar  = { x: 24, y: topBossH - 22, w: w - 98, h: 11 };
    UI.bossCd     = { x: w - 42, y: topBossH - 20, r: 20 };

    // 底部旗舰栏（左护盾+燃料 / 中旗舰 / 右主炮充能仪）
    var hudTop = bY + boardSide + 8;
    UI.hudTop = hudTop;
    UI.shipCenter = { x: Math.round(w / 2), y: hudTop + Math.min(48, (h - hudTop) * 0.44) };
    UI.cannonBtn  = { x: w - 54, y: UI.shipCenter.y, r: 30 };
    UI.hintPill   = { x: Math.round(w / 2 - 58), y: bY - 14, w: 116, h: 24 };

    // 底部军械库支援道具微胶囊（最底部一行，有库存时才展示）
    UI.itemBtns = [];
    var itW = Math.floor((w - 28 - 18) / 4);
    var itY = h - 30;
    for (var ii = 0; ii < STAR_ITEMS.length; ii++) {
      UI.itemBtns.push({ id: STAR_ITEMS[ii].id, x: 14 + ii * (itW + 6), y: itY, w: itW, h: 24 });
    }

    // 结算弹窗三按钮（必含“返回星图”）
    var smW = Math.min(w - 32, 326), smH = 340;
    var smX = Math.round((w - smW) / 2), smY = Math.round((h - smH) / 2);
    UI.sumCard = { x: smX, y: smY, w: smW, h: smH };
    var sbW = Math.floor((smW - 36) / 2);
    UI.sumAgainBtn = { x: smX + 14, y: smY + smH - 102, w: sbW, h: 40 };
    UI.sumTreeBtn  = { x: smX + 22 + sbW, y: smY + smH - 102, w: smW - 36 - sbW, h: 40 };
    UI.sumHomeBtn  = { x: smX + 14, y: smY + smH - 52, w: smW - 28, h: 40 };

    // 死局紧急跃迁弹窗
    var dlW = Math.min(w - 40, 300), dlH = 178;
    var dlX = Math.round((w - dlW) / 2), dlY = Math.round((h - dlH) / 2);
    UI.dlCard    = { x: dlX, y: dlY, w: dlW, h: dlH };
    UI.dlShuffle = { x: dlX + 16, y: dlY + dlH - 96, w: dlW - 32, h: 38 };
    UI.dlRetreat = { x: dlX + 16, y: dlY + dlH - 48, w: dlW - 32, h: 36 };

    // 3. 星座树布局
    UI.treeBack     = { x: 12, y: 14, w: 34, h: 34 };
    UI.treeAtlasBtn = { x: w - 88, y: 15, w: 74, h: 30 };
    UI.treeCard     = { x: 14, y: h - 146, w: w - 28, h: 134 };
    UI.treeBuyBtn   = { x: w - 134, y: h - 66, w: 108, h: 40 };
    UI.treeMineBtn  = { x: 26, y: h - 66, w: 112, h: 40 };
    UI.treePrestige = { x: 14, y: 58, w: w - 28, h: 34 };

    // 4. 星辉军械库布局
    UI.shopBack    = { x: 12, y: 14, w: 34, h: 34 };
    UI.shopSubBtn  = { x: w - 102, y: 15, w: 88, h: 30 };
    UI.shopTabBp   = { x: 16, y: 60, w: Math.floor((w - 40) / 2), h: 34 };
    UI.shopTabItem = { x: 24 + Math.floor((w - 40) / 2), y: 60, w: w - 40 - Math.floor((w - 40) / 2), h: 34 };
    UI.shopCards   = [];
  }

  /* ============ 通用星环与贴图绘制辅助（0 shadowBlur 保移动端稳 60 FPS） ============ */
  function drawPlanetRingHalf(c, cx, cy, rx, ry, rot, isFront, colA, colB, lw) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    var s0 = isFront ? 0 : Math.PI, s1 = isFront ? Math.PI : Math.PI * 2;
    c.strokeStyle = colA; c.lineWidth = lw;
    c.beginPath(); if (c.ellipse) c.ellipse(0, 0, rx, ry, 0, s0, s1); c.stroke();
    c.strokeStyle = colB; c.lineWidth = Math.max(1, lw * 0.45);
    c.beginPath(); if (c.ellipse) c.ellipse(0, 0, rx * 0.87, ry * 0.87, 0, s0, s1); c.stroke();
    c.restore();
  }

  function drawBossBody(c, world, cx, cy, radius, hitFlash) {
    var assets = host.SPACE_ASSETS;
    var sp = assets ? assets.get(world.bossKey) : null;
    var ringA = world.galaxy === 1 ? "rgba(162,212,248,0.52)" : (world.galaxy === 2 ? "rgba(196,174,248,0.52)" : "rgba(214,198,170,0.52)");
    var ringB = world.galaxy === 1 ? "rgba(218,238,255,0.34)" : "rgba(228,186,122,0.38)";
    if (world.hasRing) drawPlanetRingHalf(c, cx, cy, radius * 1.92, radius * 0.44, -0.22, false, ringA, ringB, Math.max(2.6, radius * 0.085));

    if (sp) {
      var ds = radius * 2.76;
      c.drawImage(sp, cx - ds / 2, cy - ds / 2, ds, ds);
    } else {
      // 未加载完成时精美矢量兜底
      var g = c.createRadialGradient(cx - radius * 0.35, cy - radius * 0.35, radius * 0.08, cx, cy, radius);
      g.addColorStop(0, world.color); g.addColorStop(0.7, "#1E2A42"); g.addColorStop(1, "#070B14");
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, radius, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(220,235,255,0.35)"; c.lineWidth = 1.4; c.stroke();
    }

    if (hitFlash > 0.02) {
      c.save();
      c.globalAlpha = Math.min(0.65, hitFlash * 0.65);
      c.fillStyle = "#FFF4DD";
      c.beginPath(); c.arc(cx, cy, radius * 0.98, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    if (world.hasRing) drawPlanetRingHalf(c, cx, cy, radius * 1.92, radius * 0.44, -0.22, true, ringA, ringB, Math.max(3.0, radius * 0.095));
  }

  function drawFlagship(c, cx, cy, size, recoil) {
    var sp = host.SPACE_ASSETS ? host.SPACE_ASSETS.get("flagship") : null;
    var y = cy + (recoil || 0);
    if (sp) {
      c.drawImage(sp, cx - size / 2, y - size / 2, size, size);
      return;
    }
    // 矢量兜底
    c.save();
    c.translate(cx, y);
    var s = size * 0.42;
    c.fillStyle = "#D8E4F2";
    c.beginPath();
    c.moveTo(0, -s); c.lineTo(s * 0.35, s * 0.45); c.lineTo(s * 0.78, s * 0.78);
    c.lineTo(0, s * 0.55); c.lineTo(-s * 0.78, s * 0.78); c.lineTo(-s * 0.35, s * 0.45);
    c.closePath(); c.fill();
    c.fillStyle = COL_GOLD; c.fillRect(-s * 0.06, -s * 0.62, s * 0.12, s * 0.38);
    c.restore();
  }

  function drawBoardPlanet(c, cx, cy, cellW, val, specId, isFrozen, isSelected) {
    var sp = host.SPACE_ASSETS ? host.SPACE_ASSETS.getPlanet(val) : null;
    var rad = cellW * 0.39;
    if (isSelected) {
      c.strokeStyle = COL_GOLD;
      c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, cellW * 0.46, 0, Math.PI * 2); c.stroke();
    }
    var ringed = (val === 16 || val === 256 || val === 2048);
    if (ringed) drawPlanetRingHalf(c, cx, cy, cellW * 0.52, cellW * 0.15, -0.30, false, "rgba(222,200,158,0.62)", "rgba(182,165,138,0.4)", Math.max(1.5, cellW * 0.05));
    if (sp) {
      var ds = cellW * 1.18;
      c.drawImage(sp, cx - ds / 2, cy - ds / 2, ds, ds);
    } else {
      var ts = host.tileStyle(val);
      var gr = c.createRadialGradient(cx - rad * 0.35, cy - rad * 0.35, rad * 0.1, cx, cy, rad);
      gr.addColorStop(0, ts.t); gr.addColorStop(0.65, ts.s); gr.addColorStop(1, "#0B1220");
      c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.fill();
    }
    if (ringed) drawPlanetRingHalf(c, cx, cy, cellW * 0.52, cellW * 0.15, -0.30, true, "rgba(238,216,174,0.85)", "rgba(198,178,145,0.55)", Math.max(1.7, cellW * 0.055));

    // 异能外环 + 右上精密小徽章
    if (specId && SPECIALS[specId]) {
      var spObj = SPECIALS[specId];
      c.strokeStyle = spObj.col;
      c.lineWidth = 1.6;
      c.beginPath(); c.arc(cx, cy, rad * 1.08, 0, Math.PI * 2); c.stroke();
      c.fillStyle = "rgba(8,14,26,0.92)";
      c.beginPath(); c.arc(cx + rad * 0.72, cy - rad * 0.72, 8.5, 0, Math.PI * 2); c.fill();
      c.strokeStyle = spObj.col; c.lineWidth = 1.1; c.stroke();
      drawBridgeIcon(c, spObj.icon, cx + rad * 0.72, cy - rad * 0.72, 6, COL_ICE, spObj.col);
    }

    // 清晰高对比数字
    var dig = String(val).length;
    var fs = cellW * (dig >= 4 ? 0.25 : dig === 3 ? 0.30 : 0.36);
    c.save();
    c.font = "700 " + fs + "px -apple-system,'PingFang SC','Microsoft YaHei',sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = Math.max(2.5, fs * 0.16);
    c.strokeStyle = (val === 32) ? "rgba(92,42,8,0.82)" : "rgba(5,10,20,0.86)";
    c.strokeText(String(val), cx, cy + 1);
    c.fillStyle = "#F7FAFF";
    c.fillText(String(val), cx, cy + 1);
    c.restore();

    if (isFrozen) {
      c.save();
      host.roundRect(cx - cellW * 0.46, cy - cellW * 0.46, cellW * 0.92, cellW * 0.92, 7);
      c.fillStyle = "rgba(130,205,255,0.22)"; c.fill();
      c.strokeStyle = "rgba(170,225,255,0.82)"; c.lineWidth = 1.8; c.stroke();
      drawBridgeIcon(c, "frost", cx - cellW * 0.28, cy - cellW * 0.28, 6.5, COL_ICE, COL_CYAN);
      c.restore();
    }
  }

  /* ============ 1. 互动银河远征星图首页（60 FPS） ============ */
  function drawTitle() {
    var c = host.getCtx(), V = host.getV(), t = host.getTime();
    var inc = getInc();
    var gIdx = Math.max(0, Math.min(2, inc.galaxyIdx | 0));
    var gal = GALAXIES[gIdx];
    var unlockedGals = getUnlockedGalaxies();
    var curWorld = WORLDS[inc.worldIdx] || WORLDS[0];

    // 同步渲染当前星系 ComfyUI 深空星云底图
    host.drawBackground(gIdx);

    // 舰桥四角精密折线装饰
    c.strokeStyle = "rgba(210,228,248,0.16)"; c.lineWidth = 1;
    c.strokeRect(8, 8, V.w - 16, V.h - 16);
    c.strokeStyle = gal.accent; c.lineWidth = 1.6;
    var tks = [[8,8,1,1],[V.w-8,8,-1,1],[8,V.h-8,1,-1],[V.w-8,V.h-8,-1,-1]];
    for (var ti = 0; ti < 4; ti++) {
      c.beginPath();
      c.moveTo(tks[ti][0] + tks[ti][2] * 12, tks[ti][1]);
      c.lineTo(tks[ti][0], tks[ti][1]);
      c.lineTo(tks[ti][0], tks[ti][1] + tks[ti][3] * 12);
      c.stroke();
    }

    // 顶部星系切换标签（I / II / III）
    for (var gi = 0; gi < 3; gi++) {
      var tb = UI.titleGalTabs[gi];
      var gObj = GALAXIES[gi];
      var locked = gi >= unlockedGals;
      var active = gi === gIdx;
      host.roundRect(tb.x, tb.y, tb.w, tb.h, 8);
      c.fillStyle = active ? "rgba(22,36,60,0.88)" : "rgba(10,17,30,0.62)";
      c.fill();
      c.strokeStyle = active ? gObj.accent : (locked ? "rgba(210,228,248,0.12)" : "rgba(210,228,248,0.28)");
      c.lineWidth = active ? 1.5 : 1;
      c.stroke();
      if (locked) {
        drawBridgeIcon(c, "lock", tb.x + 14, tb.y + tb.h / 2, 6.5, "rgba(180,198,220,0.45)", "rgba(180,198,220,0.45)");
        host.text(gObj.short, tb.x + tb.w / 2 + 6, tb.y + 19, 10.5, "rgba(180,198,220,0.42)", "center", "bold");
      } else {
        host.text(gObj.short, tb.x + tb.w / 2, tb.y + 19, 11, active ? gObj.accent : COL_ICE, "center", "bold");
      }
    }

    // 右上舰长档案胶囊
    var pb = UI.titleProfBtn;
    host.roundRect(pb.x, pb.y, pb.w, pb.h, 8);
    c.fillStyle = "rgba(12,22,38,0.78)"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.30)"; c.lineWidth = 1; c.stroke();
    c.fillStyle = COL_MINT;
    c.beginPath(); c.arc(pb.x + 12, pb.y + pb.h / 2, 3, 0, Math.PI * 2); c.fill();
    host.text("档案", pb.x + pb.w / 2 + 5, pb.y + 19, 11, COL_ICE, "center", "bold");

    // 顶部星系名称与紧凑资源条（无冗余字）
    var ma = UI.mapArea;
    host.text(gal.name, V.w / 2, ma.y + 16, 15.5, COL_ICE, "center", "bold");
    var resY = ma.y + 34;
    drawBridgeIcon(c, "dust", V.w / 2 - 96, resY - 4, 6.5, COL_ICE, COL_GOLD);
    host.text(fmtNum(inc.dust), V.w / 2 - 84, resY, 11.5, COL_GOLD, "left", "bold");
    drawBridgeIcon(c, "star", V.w / 2 - 12, resY - 4, 6.5, COL_ICE, COL_CYAN);
    host.text(String(inc.trialStars | 0), V.w / 2, resY, 11.5, COL_CYAN, "left", "bold");
    drawBridgeIcon(c, "dark", V.w / 2 + 48, resY - 4, 6.5, COL_ICE, COL_VIOLET);
    host.text(String(inc.darkMatter | 0), V.w / 2 + 60, resY, 11.5, COL_VIOLET, "left", "bold");

    // 中央精密天文星图轨道环
    var mcx = ma.x + ma.w / 2, mcy = ma.y + ma.h * 0.56;
    var rMax = Math.min(ma.w, ma.h) * 0.44;
    c.save();
    c.strokeStyle = "rgba(205,224,248,0.10)"; c.lineWidth = 1;
    c.beginPath(); c.arc(mcx, mcy, rMax * 0.55, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(mcx, mcy, rMax * 0.92, 0, Math.PI * 2); c.stroke();
    c.setLineDash([3, 6]);
    c.strokeStyle = "rgba(226,180,106,0.18)";
    c.beginPath(); c.arc(mcx, mcy, rMax * 0.74, t * 0.08, t * 0.08 + Math.PI * 1.65); c.stroke();
    c.setLineDash([]);
    c.restore();

    // 计算当前星系 3 颗星球屏幕坐标并画星际航线
    UI.worldNodes = [];
    var wPts = [];
    for (var wi = 0; wi < gal.worlds.length; wi++) {
      var wObj = WORLDS[gal.worlds[wi]];
      var wx = ma.x + ma.w * wObj.pos.rx;
      var wy = ma.y + 42 + (ma.h - 46) * wObj.pos.ry;
      var wr = wObj.isGate ? 34 : 29;
      wPts.push({ world: wObj, x: wx, y: wy, r: wr });
      UI.worldNodes.push({ id: wObj.id, x: wx, y: wy, r: wr + 12 });
    }
    // 虚线航线连接 1 -> 2 -> 3
    c.save();
    c.setLineDash([4, 5]);
    c.lineWidth = 1.4;
    for (var li = 0; li < wPts.length - 1; li++) {
      var libPrev = !!(inc.liberated && inc.liberated[wPts[li].world.id]);
      c.strokeStyle = libPrev ? gal.accent : "rgba(200,218,242,0.22)";
      c.beginPath();
      c.moveTo(wPts[li].x, wPts[li].y);
      c.lineTo(wPts[li + 1].x, wPts[li + 1].y);
      c.stroke();
    }
    c.setLineDash([]);
    c.restore();

    // 绘制 3 颗高精地貌星球
    var selPt = wPts[0];
    for (var pi = 0; pi < wPts.length; pi++) {
      var wp = wPts[pi];
      var wO = wp.world;
      var unlocked = isWorldUnlocked(wO.id);
      var liberated = !!(inc.liberated && inc.liberated[wO.id]);
      var isSel = (wO.id === curWorld.id);
      if (isSel) selPt = wp;
      var bob = Math.sin(t * 1.7 + pi * 2.1) * 3.5;
      var py = wp.y + bob;

      // 选中轨道光圈 / 威胁脉冲环 / 解放殖民环
      if (isSel) {
        c.strokeStyle = gal.accent; c.lineWidth = 1.8;
        c.beginPath(); c.arc(wp.x, py, wp.r + 9 + Math.sin(t * 3.6) * 2, 0, Math.PI * 2); c.stroke();
      } else if (unlocked && !liberated) {
        c.strokeStyle = "rgba(229,107,78,0.55)"; c.lineWidth = 1.4;
        c.beginPath(); c.arc(wp.x, py, wp.r + 7 + Math.sin(t * 4.2) * 1.5, 0, Math.PI * 2); c.stroke();
      } else if (liberated) {
        c.strokeStyle = "rgba(104,196,168,0.55)"; c.lineWidth = 1.3;
        c.beginPath(); c.arc(wp.x, py, wp.r + 6, 0, Math.PI * 2); c.stroke();
      }

      c.save();
      if (!unlocked) c.globalAlpha = 0.35;
      drawBossBody(c, wO, wp.x, py, wp.r, 0);
      c.restore();

      if (!unlocked) {
        drawBridgeIcon(c, "lock", wp.x, py, 12, COL_ICE, COL_DIM);
      }

      // 星球简明标签（编号 + 名称 + 状态点）
      var lblY = py + wp.r + 16;
      host.text(wO.code + " " + wO.name, wp.x, lblY, 11.2, isSel ? COL_ICE : (unlocked ? "rgba(218,232,248,0.82)" : "rgba(170,185,205,0.45)"), "center", "bold");
      var subTxt = liberated ? ("殖民 +" + wO.colonyPerMin + "/分") : (unlocked ? (wO.size + "×" + wO.size + " · " + wO.traitTag) : "先解放前置星");
      var subCol = liberated ? COL_MINT : (unlocked ? COL_DANGER : "rgba(170,185,205,0.38)");
      host.text(subTxt, wp.x, lblY + 13, 9.6, subCol, "center");
    }

    // ComfyUI 抠图旗舰在选中星球旁平滑巡航
    var targetSX = selPt.x + (selPt.x > V.w * 0.55 ? -(selPt.r + 28) : (selPt.r + 28));
    var targetSY = selPt.y - 10 + Math.sin(t * 2.6) * 4;
    if (!titleShipX) { titleShipX = targetSX; titleShipY = targetSY; }
    titleShipX += (targetSX - titleShipX) * 0.12;
    titleShipY += (targetSY - titleShipY) * 0.12;
    drawFlagship(c, titleShipX, titleShipY, 50, 0);

    // 选中星球情报精简条
    var ib = UI.titleInfoBar;
    host.roundRect(ib.x, ib.y, ib.w, ib.h, 10);
    c.fillStyle = "rgba(11,20,36,0.82)"; c.fill();
    c.strokeStyle = "rgba(205,224,248,0.22)"; c.lineWidth = 1; c.stroke();
    var wRel = RELICS.filter(function (x) { return x.id === curWorld.relicId; })[0];
    var isCurLib = !!(inc.liberated && inc.liberated[curWorld.id]);
    host.text(curWorld.code + " · " + curWorld.name + "  (" + curWorld.size + "×" + curWorld.size + ")", ib.x + 12, ib.y + 18, 12.2, COL_ICE, "left", "bold");
    var starsStr = "";
    for (var ss = 0; ss < curWorld.stars; ss++) starsStr += "★";
    host.text(starsStr, ib.x + ib.w - 12, ib.y + 18, 11, COL_GOLD, "right", "bold");
    var dropTxt = isCurLib
      ? ("已殖民 · 词条:" + curWorld.trait + " · 产尘+" + curWorld.colonyPerMin + "/分")
      : ("首通掉遗物:" + (wRel ? wRel.name : "") + (curWorld.unlockWeapon ? " + 新主炮" : ""));
    host.text(dropTxt, ib.x + 12, ib.y + 36, 10.2, isCurLib ? COL_MINT : gal.subCol, "left");

    // 旗舰武器快切 + 遗物装配槽
    var wb = UI.titleWpnBtn;
    var curWpn = WEAPONS.filter(function (x) { return x.id === inc.weaponEquipped; })[0] || WEAPONS[0];
    host.roundRect(wb.x, wb.y, wb.w, wb.h, 10);
    c.fillStyle = "rgba(13,22,40,0.84)"; c.fill();
    c.strokeStyle = curWpn.col; c.lineWidth = 1.2; c.stroke();
    drawBridgeIcon(c, curWpn.icon, wb.x + 20, wb.y + wb.h / 2, 10, COL_ICE, curWpn.col);
    host.text(curWpn.short, wb.x + 36, wb.y + 18, 11.5, COL_ICE, "left", "bold");
    host.text("点击切换", wb.x + 36, wb.y + 33, 9.2, curWpn.col, "left");

    var rb = UI.titleRelicBtn;
    var cap = getRelicSlotCap();
    var relCnt = Object.keys(inc.relicsUnlocked || {}).length;
    host.roundRect(rb.x, rb.y, rb.w, rb.h, 10);
    c.fillStyle = "rgba(13,22,40,0.84)"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.26)"; c.lineWidth = 1.1; c.stroke();
    drawBridgeIcon(c, "slot", rb.x + 20, rb.y + rb.h / 2, 9.5, COL_ICE, COL_GOLD);
    host.text("遗物槽 " + (inc.relicsEquipped.length) + "/" + cap, rb.x + 36, rb.y + 18, 11.2, COL_ICE, "left", "bold");
    host.text(relCnt > 0 ? ("已解锁 " + relCnt + " 件 · 配置") : "征服星球掉落", rb.x + 36, rb.y + 33, 9.2, relCnt > 0 ? COL_GOLD : COL_DIM, "left");

    // 出征主按钮（琥珀金舰桥指令键）
    var sb = UI.titleStartBtn;
    host.roundRect(sb.x, sb.y, sb.w, sb.h, 12);
    var sg = c.createLinearGradient(sb.x, sb.y, sb.x + sb.w, sb.y);
    sg.addColorStop(0, "#E7C27E"); sg.addColorStop(1, "#C99346");
    c.fillStyle = sg; c.fill();
    c.strokeStyle = "rgba(255,244,218,0.55)"; c.lineWidth = 1.2; c.stroke();
    host.text((isCurLib ? "再次远征 · " : "出 征 · ") + curWorld.name, sb.x + sb.w / 2, sb.y + sb.h / 2 + 6, 16, "#09101C", "center", "bold");

    // 底部 3 枚精密线性图标入口（星座树 / 军械库 / 星盘试炼）
    var buyCnt = countAffordableNodes();
    var mulInfo = getMultipliers();
    var drawNav = function (r, icon, title, sub, col) {
      host.roundRect(r.x, r.y, r.w, r.h, 11);
      c.fillStyle = "rgba(11,20,36,0.84)"; c.fill();
      c.strokeStyle = col; c.lineWidth = 1.2; c.stroke();
      drawBridgeIcon(c, icon, r.x + 22, r.y + r.h / 2, 10.5, COL_ICE, col);
      host.text(title, r.x + 38, r.y + 24, 11.8, COL_ICE, "left", "bold");
      host.text(sub,   r.x + 38, r.y + 42, 9.8, col, "left", "bold");
    };
    drawNav(UI.titleNavTree, "tree",  "星座树",   buyCnt > 0 ? (buyCnt + " 可升") : "24 节点", buyCnt > 0 ? COL_GOLD : COL_CYAN);
    drawNav(UI.titleNavShop, "shop",  "军械库",   "★ " + (inc.trialStars | 0), COL_GOLD);
    drawNav(UI.titleNavSub,  "trial", "星盘试炼", mulInfo.starPct > 0 ? ("+" + mulInfo.starPct + "%") : "80 关", COL_VIOLET);

    // 遗物配置抽屉
    if (relicDrawerOpen) drawRelicDrawer(c, V, inc);
    // 离线殖民收益弹窗
    if (offlinePopup) drawOfflineModal(c, V);
  }

  function drawRelicDrawer(c, V, inc) {
    c.fillStyle = "rgba(4,8,16,0.84)";
    c.fillRect(0, 0, V.w, V.h);
    var dw = Math.min(V.w - 28, 336), dh = Math.min(V.h - 90, 440);
    var dx = Math.round((V.w - dw) / 2), dy = Math.round((V.h - dh) / 2);
    UI.relicBox = { x: dx, y: dy, w: dw, h: dh };
    host.roundRect(dx, dy, dw, dh, 14);
    c.fillStyle = "#0C1526"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.34)"; c.lineWidth = 1.4; c.stroke();
    host.text("旗舰遗物装配 (" + inc.relicsEquipped.length + "/" + getRelicSlotCap() + ")", dx + dw / 2, dy + 28, 15, COL_ICE, "center", "bold");

    UI.relicRows = [];
    var rowH = 38, gap = 5, startY = dy + 44;
    for (var i = 0; i < RELICS.length; i++) {
      var rl = RELICS[i];
      var ry = startY + i * (rowH + gap);
      if (ry + rowH > dy + dh - 48) break;
      var unlocked = !!(inc.relicsUnlocked && inc.relicsUnlocked[rl.id]);
      var equipped = inc.relicsEquipped.indexOf(rl.id) >= 0;
      var rRect = { id: rl.id, x: dx + 14, y: ry, w: dw - 28, h: rowH };
      UI.relicRows.push(rRect);
      host.roundRect(rRect.x, rRect.y, rRect.w, rRect.h, 8);
      c.fillStyle = equipped ? "rgba(226,180,106,0.18)" : "rgba(255,255,255,0.035)"; c.fill();
      c.strokeStyle = equipped ? COL_GOLD : (unlocked ? "rgba(210,228,248,0.22)" : "rgba(210,228,248,0.08)");
      c.lineWidth = equipped ? 1.5 : 1; c.stroke();
      drawBridgeIcon(c, unlocked ? rl.icon : "lock", rRect.x + 18, rRect.y + rowH / 2, 9, unlocked ? COL_ICE : COL_DIM, unlocked ? rl.col : COL_DIM);
      host.text(rl.name, rRect.x + 34, rRect.y + 16, 11.2, unlocked ? COL_ICE : COL_DIM, "left", "bold");
      host.text(unlocked ? rl.brief : ("解放 " + WORLDS[i].code + " 掉落"), rRect.x + 34, rRect.y + 30, 9.4, unlocked ? rl.col : "rgba(170,190,215,0.4)", "left");
      if (unlocked) {
        host.text(equipped ? "已装" : "装配", rRect.x + rRect.w - 12, rRect.y + 23, 10.5, equipped ? COL_GOLD : COL_CYAN, "right", "bold");
      }
    }
    UI.relicClose = { x: dx + 14, y: dy + dh - 44, w: dw - 28, h: 34 };
    host.drawButton(UI.relicClose, "完成装配", true, true, COL_GOLD);
  }

  function drawOfflineModal(c, V) {
    c.fillStyle = "rgba(4,8,16,0.82)"; c.fillRect(0, 0, V.w, V.h);
    var ow = Math.min(V.w - 40, 300), oh = 176;
    var ox = Math.round((V.w - ow) / 2), oy = Math.round((V.h - oh) / 2);
    UI.offClaim = { x: ox + 20, y: oy + oh - 52, w: ow - 40, h: 38 };
    host.roundRect(ox, oy, ow, oh, 14);
    c.fillStyle = "#0C1526"; c.fill();
    c.strokeStyle = COL_GOLD; c.lineWidth = 1.4; c.stroke();
    host.text("殖民舰队离线回传", ox + ow / 2, oy + 32, 15.5, COL_ICE, "center", "bold");
    var mins = Math.max(1, Math.floor(offlinePopup.sec / 60));
    host.text("离线 " + mins + " 分钟采集", ox + ow / 2, oy + 58, 11.5, COL_DIM, "center");
    host.text("+" + fmtNum(offlinePopup.gain) + " 星尘", ox + ow / 2, oy + 96, 22, COL_GOLD, "center", "bold");
    host.drawButton(UI.offClaim, "全部领取", true, true, COL_GOLD);
  }

  function onTitleDown(px, py) {
    var inc = getInc();
    if (offlinePopup) {
      if (inRect(px, py, UI.offClaim)) claimOfflineEarnings();
      return;
    }
    if (relicDrawerOpen) {
      if (UI.relicRows) {
        for (var ri = 0; ri < UI.relicRows.length; ri++) {
          if (inRect(px, py, UI.relicRows[ri])) {
            if (toggleRelic(UI.relicRows[ri].id)) host.AudioBus.play("tap");
            else host.AudioBus.play("hit");
            return;
          }
        }
      }
      if (inRect(px, py, UI.relicClose) || !inRect(px, py, UI.relicBox)) {
        relicDrawerOpen = false;
        host.AudioBus.play("tap");
      }
      return;
    }

    if (inRect(px, py, UI.titleProfBtn)) {
      host.AudioBus.play("tap");
      if (host.openProfile) host.openProfile();
      return;
    }
    for (var gi = 0; gi < 3; gi++) {
      if (inRect(px, py, UI.titleGalTabs[gi])) {
        if (selectGalaxy(gi)) host.AudioBus.play("tab");
        else {
          host.AudioBus.play("hit");
          host.spawnFloat(UI.w / 2, 76, GALAXIES[gi].unlockDesc, COL_DANGER, 12);
        }
        return;
      }
    }
    if (UI.worldNodes) {
      for (var wi = 0; wi < UI.worldNodes.length; wi++) {
        var wn = UI.worldNodes[wi];
        if (inCircle(px, py, wn.x, wn.y, wn.r)) {
          if (selectWorld(wn.id)) host.AudioBus.play("select");
          else {
            host.AudioBus.play("hit");
            host.spawnFloat(wn.x, wn.y - 24, "需先解放前置星球", COL_DANGER, 11.5);
          }
          return;
        }
      }
    }
    if (inRect(px, py, UI.titleWpnBtn)) {
      var unlockedWpns = WEAPONS.filter(function (w) { return inc.weaponsUnlocked[w.id]; });
      if (unlockedWpns.length <= 1) {
        host.AudioBus.play("hit");
        host.spawnFloat(UI.titleWpnBtn.x + UI.titleWpnBtn.w / 2, UI.titleWpnBtn.y - 8, "解放星系 I 解锁穿刺磁轨炮", COL_GOLD, 11.5);
      } else {
        var idx = 0;
        for (var k = 0; k < unlockedWpns.length; k++) if (unlockedWpns[k].id === inc.weaponEquipped) idx = k;
        var nextW = unlockedWpns[(idx + 1) % unlockedWpns.length];
        equipWeapon(nextW.id);
        host.AudioBus.play("tab");
        host.spawnFloat(UI.titleWpnBtn.x + UI.titleWpnBtn.w / 2, UI.titleWpnBtn.y - 8, "已装配: " + nextW.name, nextW.col, 12);
      }
      return;
    }
    if (inRect(px, py, UI.titleRelicBtn)) {
      host.AudioBus.play("tap");
      relicDrawerOpen = true;
      return;
    }
    if (inRect(px, py, UI.titleStartBtn)) {
      host.AudioBus.play("tap");
      startMiningRun(inc.worldIdx);
      return;
    }
    if (inRect(px, py, UI.titleNavTree)) { host.AudioBus.play("tap"); openTree(); return; }
    if (inRect(px, py, UI.titleNavShop)) { host.AudioBus.play("tap"); openShop(); return; }
    if (inRect(px, py, UI.titleNavSub))  { host.AudioBus.play("tap"); host.gotoMenu(); return; }
  }

  /* ============ 2. 战局页绘制（风格 1 深空拟真舰桥 + 真实攻防） ============ */
  function drawIncGame() {
    if (!run) return;
    var c = host.getCtx(), V = host.getV(), t = host.getTime();
    var world = run.world;
    var gal = GALAXIES[world.galaxy] || GALAXIES[0];

    host.drawBackground(world.galaxy);

    // 顶部返回按钮（任何阶段始终可见可点！）
    var bk = UI.backBtn;
    host.roundRect(bk.x, bk.y, bk.w, bk.h, 9);
    c.fillStyle = "rgba(11,20,36,0.76)"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.28)"; c.lineWidth = 1.1; c.stroke();
    host.text("<", bk.x + bk.w / 2, bk.y + 23, 17, COL_ICE, "center", "bold");

    // 顶部星体标题与采集星尘数
    host.text(world.code + " · " + world.name, 54, 26, 12.5, COL_ICE, "left", "bold");
    host.text(world.traitTag, 54, 41, 9.8, gal.accent, "left");
    drawBridgeIcon(c, "dust", V.w - 78, 26, 6.5, COL_ICE, COL_GOLD);
    host.text("+" + fmtNum(run.dustEarned), V.w - 14, 30, 12.5, COL_GOLD, "right", "bold");

    // 顶部巨型真实地貌 Boss 舞台
    var bc = UI.bossCenter;
    var bsx = bc.x + (bossShake > 0.2 ? (Math.random() - 0.5) * bossShake : 0);
    var bsy = bc.y + (bossShake > 0.2 ? (Math.random() - 0.5) * bossShake : 0);
    var bossR = Math.min(46, Math.round(UI.bossHpBar.y * 0.27));

    // 舰桥瞄准刻度细弧
    c.strokeStyle = run.breakTurns > 0 ? "rgba(226,180,106,0.55)" : "rgba(210,228,248,0.16)";
    c.lineWidth = 1.2;
    c.beginPath(); c.arc(bc.x, bc.y, bossR + 12, 0, Math.PI * 2); c.stroke();
    drawBossBody(c, world, bsx, bsy, bossR, bossHitFlash);

    // Boss 血条与弱点 BREAK 指令
    var hb = UI.bossHpBar;
    var hpPct = Math.max(0, Math.min(1, run.bossHp / Math.max(1, run.bossMaxHp)));
    var lagPct = Math.max(hpPct, Math.min(1, bossDisplayHp / Math.max(1, run.bossMaxHp)));
    host.roundRect(hb.x, hb.y, hb.w, hb.h, 5);
    c.fillStyle = "rgba(12,20,34,0.86)"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.28)"; c.lineWidth = 1; c.stroke();
    if (lagPct > hpPct) {
      host.roundRect(hb.x + 1.5, hb.y + 1.5, (hb.w - 3) * lagPct, hb.h - 3, 4);
      c.fillStyle = "rgba(245,220,175,0.45)"; c.fill();
    }
    if (hpPct > 0) {
      var hg = c.createLinearGradient(hb.x, 0, hb.x + hb.w, 0);
      hg.addColorStop(0, run.breakTurns > 0 ? "#E2B46A" : "#C9663C");
      hg.addColorStop(1, run.breakTurns > 0 ? "#FFF0C2" : "#E8A658");
      host.roundRect(hb.x + 1.5, hb.y + 1.5, Math.max(4, (hb.w - 3) * hpPct), hb.h - 3, 4);
      c.fillStyle = hg; c.fill();
    }
    // 血条刻度线
    c.fillStyle = "rgba(5,9,18,0.5)";
    for (var ti2 = 1; ti2 < 8; ti2++) c.fillRect(hb.x + (hb.w / 8) * ti2, hb.y + 1, 1.2, hb.h - 2);

    var weakStr = run.breakTurns > 0
      ? ("BREAK 易伤中 · 剩" + run.breakTurns + "步")
      : (run.weakness ? run.weakness.label : "击破星核");
    host.text(weakStr, hb.x, hb.y - 6, 10.5, run.breakTurns > 0 ? COL_GOLD : COL_ICE, "left", "bold");
    host.text(run.bossHp + " / " + run.bossMaxHp, hb.x + hb.w, hb.y - 6, 10, COL_DIM, "right");

    // 右侧 Boss 攻击倒计时圆盘
    var cd = UI.bossCd;
    var urgent = (run.bossCd <= 1 && run.breakTurns <= 0);
    c.fillStyle = urgent ? "rgba(68,22,18,0.92)" : "rgba(14,22,36,0.90)";
    c.beginPath(); c.arc(cd.x, cd.y, cd.r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = run.breakTurns > 0 ? COL_GOLD : (urgent ? COL_DANGER : "rgba(229,126,82,0.75)");
    c.lineWidth = urgent ? 2.2 : 1.6; c.stroke();
    host.text(run.breakTurns > 0 ? "晕" : String(run.bossCd), cd.x, cd.y + 6, 16, urgent ? "#FFD8C8" : COL_ICE, "center", "bold");

    // 中部 5×5 / 6×6 暗玻璃天文星盘
    var b = UI.board;
    host.roundRect(b.x, b.y, b.size, b.size, 12);
    c.fillStyle = "rgba(9,16,28,0.76)"; c.fill();
    c.strokeStyle = run.wrap ? "rgba(124,200,248,0.45)" : "rgba(205,224,248,0.24)";
    c.lineWidth = run.wrap ? 1.6 : 1.2; c.stroke();

    // 星盘淡蚀刻圆环 + 红橙斜纹危险行/列预警带
    c.save();
    host.roundRect(b.x, b.y, b.size, b.size, 12);
    c.clip();
    c.strokeStyle = "rgba(205,224,248,0.06)"; c.lineWidth = 1;
    c.beginPath(); c.arc(b.x + b.size / 2, b.y + b.size / 2, b.size * 0.32, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(b.x + b.size / 2, b.y + b.size / 2, b.size * 0.46, 0, Math.PI * 2); c.stroke();

    if (run.dangerZone && run.breakTurns <= 0 && run.phase === "play") {
      var dz = run.dangerZone;
      var warnPulse = 0.14 + (urgent ? 0.12 * (0.5 + 0.5 * Math.sin(t * 9)) : 0.04);
      var wx2, wy2, ww2, wh2;
      if (dz.axis === "row") {
        var r0 = cellRect(0, dz.idx);
        wx2 = b.x; wy2 = r0.y - 2; ww2 = b.size; wh2 = r0.h + 4;
      } else {
        var c0 = cellRect(dz.idx, 0);
        wx2 = c0.x - 2; wy2 = b.y; ww2 = c0.w + 4; wh2 = b.size;
      }
      c.fillStyle = "rgba(229,96,62," + warnPulse.toFixed(3) + ")";
      c.fillRect(wx2, wy2, ww2, wh2);
      c.strokeStyle = "rgba(238,118,78," + (urgent ? "0.78" : "0.42") + ")";
      c.lineWidth = 1.4;
      c.strokeRect(wx2 + 0.5, wy2 + 0.5, ww2 - 1, wh2 - 1);
    }
    c.restore();

    // 绘制空格、奇点增幅格、障碍、拾取物、星球
    var rockSp1 = host.SPACE_ASSETS ? host.SPACE_ASSETS.get("rock_1") : null;
    for (var y = 0; y < run.size; y++) {
      for (var x = 0; x < run.size; x++) {
        var cr = cellRect(x, y);
        var cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2;
        host.roundRect(cr.x, cr.y, cr.w, cr.h, 7);
        c.fillStyle = "rgba(16,26,44,0.58)"; c.fill();
        c.strokeStyle = "rgba(205,224,248,0.12)"; c.lineWidth = 1; c.stroke();

        // 奇点增幅格 (×2)
        if (run.sing[y][x] === 1) {
          c.save();
          c.strokeStyle = "rgba(226,180,106,0.78)"; c.lineWidth = 1.4;
          c.beginPath(); c.arc(cx, cy, cr.w * 0.36, 0, Math.PI * 2); c.stroke();
          c.setLineDash([3, 3]);
          c.beginPath(); c.arc(cx, cy, cr.w * 0.44, t * 0.8, t * 0.8 + Math.PI * 2); c.stroke();
          c.setLineDash([]);
          if (run.grid[y][x] === 0) host.text("×2", cx, cy + 4, 11, COL_GOLD, "center", "bold");
          c.restore();
        }

        var v = run.grid[y][x];
        if (v === INC_ROCK) {
          if (rockSp1) {
            var rs = cr.w * 1.02;
            c.drawImage(rockSp1, cx - rs / 2, cy - rs / 2, rs, rs);
          } else {
            c.fillStyle = "#5B6678";
            c.beginPath(); c.arc(cx, cy, cr.w * 0.36, 0, Math.PI * 2); c.fill();
          }
        } else if (v === INC_PRISM_S || v === INC_PRISM_B) {
          c.save();
          c.strokeStyle = COL_CYAN; c.lineWidth = 2.6;
          c.beginPath();
          if (v === INC_PRISM_S) { c.moveTo(cr.x + cr.w * 0.22, cr.y + cr.h * 0.78); c.lineTo(cr.x + cr.w * 0.78, cr.y + cr.h * 0.22); }
          else { c.moveTo(cr.x + cr.w * 0.22, cr.y + cr.h * 0.22); c.lineTo(cr.x + cr.w * 0.78, cr.y + cr.h * 0.78); }
          c.stroke();
          c.restore();
        } else if (v === INC_PICK_SHIELD || v === INC_PICK_CHARGE || v === INC_PICK_BARREL) {
          var pCol = v === INC_PICK_SHIELD ? COL_MINT : (v === INC_PICK_CHARGE ? COL_GOLD : COL_DANGER);
          var pIco = v === INC_PICK_SHIELD ? "repair" : (v === INC_PICK_CHARGE ? "charge" : "nova");
          c.fillStyle = "rgba(14,26,42,0.86)";
          c.beginPath(); c.arc(cx, cy, cr.w * 0.34, 0, Math.PI * 2); c.fill();
          c.strokeStyle = pCol; c.lineWidth = 1.4; c.stroke();
          drawBridgeIcon(c, pIco, cx, cy, cr.w * 0.24, COL_ICE, pCol);
        } else if (v > 0) {
          if (runAnim && runAnim.path.length >= 2) {
            var endP = runAnim.path[runAnim.path.length - 1];
            if (endP.x === x && endP.y === y) continue; // 正在滑行中由 runAnim 绘制
          }
          var isSel = !!(run.selected && run.selected.x === x && run.selected.y === y);
          drawBoardPlanet(c, cx, cy, cr.w, v, run.spec[y][x], run.frozen[y][x] > 0, isSel);
        }
      }
    }

    // 滑行动画星球
    if (runAnim && runAnim.path.length >= 2) {
      var segs = runAnim.path.length - 1;
      var f = Math.min(1, runAnim.t / Math.max(0.01, runAnim.dur)) * segs;
      var i0 = Math.min(segs - 1, Math.floor(f));
      var frac = f - i0;
      var p0 = cellCenter(runAnim.path[i0].x, runAnim.path[i0].y);
      var p1 = cellCenter(runAnim.path[i0 + 1].x, runAnim.path[i0 + 1].y);
      var ax = p0.x + (p1.x - p0.x) * frac;
      var ay = p0.y + (p1.y - p0.y) * frac;
      drawBoardPlanet(c, ax, ay, UI.board.cell, runAnim.val, runAnim.spec, false, false);
    }

    // 拖拽预览轨迹线
    if (incPreview && incPreview.path.length >= 2) {
      c.save();
      c.strokeStyle = "rgba(226,180,106,0.72)"; c.lineWidth = 2.5;
      c.setLineDash([5, 5]);
      c.beginPath();
      for (var pi2 = 0; pi2 < incPreview.path.length; pi2++) {
        var pp = cellCenter(incPreview.path[pi2].x, incPreview.path[pi2].y);
        if (pi2 === 0 || incPreview.path[pi2].wrapEdge) c.moveTo(pp.x, pp.y);
        else c.lineTo(pp.x, pp.y);
      }
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    // 首局光轨滑动指引 / 8 秒空闲提示箭头
    if (run.guideStep === 1 && run.phase === "play") {
      var gA = cellCenter(0, 1), gB = cellCenter(2, 1);
      var gp = (t * 1.4) % 1;
      var gx2 = gA.x + (gB.x - gA.x) * gp;
      c.strokeStyle = COL_GOLD; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(gA.x, gA.y); c.lineTo(gB.x, gB.y); c.stroke();
      c.fillStyle = COL_GOLD;
      c.beginPath(); c.arc(gx2, gA.y, 5, 0, Math.PI * 2); c.fill();
      host.text("向右滑 · 2连合破防", (gA.x + gB.x) / 2, gA.y - 26, 11.5, COL_GOLD, "center", "bold");
    } else if (run.hintMove && run.phase === "play") {
      var hA = cellCenter(run.hintMove.from.x, run.hintMove.from.y);
      var hB = cellCenter(run.hintMove.to.x, run.hintMove.to.y);
      c.strokeStyle = COL_GOLD; c.lineWidth = 2.8;
      c.beginPath(); c.arc(hA.x, hA.y, UI.board.cell * 0.44, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(hA.x, hA.y); c.lineTo(hB.x, hB.y); c.stroke();
      c.fillStyle = COL_GOLD;
      c.beginPath(); c.arc(hB.x, hB.y, 5.5, 0, Math.PI * 2); c.fill();
    }

    // 8 秒空闲提示胶囊
    if (run.phase === "play" && !run.deadlocked && !run.hintMove && run.idleSec >= 8 && UI.hintPill) {
      var hp = UI.hintPill;
      host.roundRect(hp.x, hp.y, hp.w, hp.h, hp.h / 2);
      c.fillStyle = "rgba(14,24,40,0.94)"; c.fill();
      c.strokeStyle = COL_GOLD; c.lineWidth = 1.2; c.stroke();
      host.text("查看建议步法", hp.x + hp.w / 2, hp.y + 16, 10.5, COL_GOLD, "center", "bold");
    }

    // 追踪能量光束 / 星尘晶球 / 主炮光束 / Boss 横扫激光
    for (var bi = 0; bi < bolts.length; bi++) {
      var bl = bolts[bi];
      var bf = Math.min(1, bl.t / bl.dur);
      var bx = bl.x0 + (bl.x1 - bl.x0) * bf, by = bl.y0 + (bl.y1 - bl.y0) * bf;
      var tx = bl.x0 + (bl.x1 - bl.x0) * Math.max(0, bf - 0.25);
      var ty = bl.y0 + (bl.y1 - bl.y0) * Math.max(0, bf - 0.25);
      c.strokeStyle = bl.col; c.lineWidth = 3;
      c.beginPath(); c.moveTo(tx, ty); c.lineTo(bx, by); c.stroke();
    }
    for (var oi = 0; oi < dustOrbs.length; oi++) {
      var ob = dustOrbs[oi];
      if (ob.t < 0) continue;
      var of = Math.min(1, ob.t / ob.dur);
      var ox = ob.x0 + (ob.x1 - ob.x0) * of, oy = ob.y0 + (ob.y1 - ob.y0) * of;
      c.fillStyle = COL_GOLD;
      c.beginPath(); c.arc(ox, oy, 3.2, 0, Math.PI * 2); c.fill();
    }
    if (cannonBeam) {
      var ca = 1 - cannonBeam.t / cannonBeam.dur;
      var sc = UI.shipCenter;
      c.save();
      c.globalAlpha = Math.max(0, ca);
      c.strokeStyle = cannonBeam.weaponId === "railgun" ? COL_CYAN : (cannonBeam.weaponId === "singularity_cannon" ? COL_VIOLET : COL_GOLD);
      c.lineWidth = 12 * ca + 2;
      c.beginPath(); c.moveTo(sc.x, sc.y - 20); c.lineTo(bc.x, bc.y); c.stroke();
      c.strokeStyle = "#FFFFFF"; c.lineWidth = 4 * ca;
      c.stroke();
      c.restore();
    }
    if (bossLaser) {
      var la = 1 - bossLaser.t / bossLaser.dur;
      c.save();
      c.globalAlpha = Math.max(0, la);
      c.fillStyle = "rgba(235,105,68,0.55)";
      if (bossLaser.axis === "row") {
        var lr = cellRect(0, bossLaser.idx);
        c.fillRect(b.x, lr.y, b.size, lr.h);
      } else {
        var lc = cellRect(bossLaser.idx, 0);
        c.fillRect(lc.x, b.y, lc.w, b.size);
      }
      c.restore();
    }

    // 底部旗舰战术栏（左护盾+燃料 / 中旗舰 / 右主炮充能仪）
    c.strokeStyle = "rgba(205,224,248,0.16)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(20, UI.hudTop); c.lineTo(V.w - 20, UI.hudTop); c.stroke();

    // 左侧：护盾条 + 燃料步数
    var shX = 20, shY = UI.hudTop + 14;
    host.text("护盾", shX, shY + 8, 10, COL_DIM, "left", "bold");
    var pipW = run.maxShield >= 5 ? 18 : 22;
    for (var sIdx = 0; sIdx < run.maxShield; sIdx++) {
      var px2 = shX + sIdx * (pipW + 4), py2 = shY + 14;
      host.roundRect(px2, py2, pipW, 10, 3);
      c.fillStyle = sIdx < run.shield ? "#8AD0FF" : "rgba(70,92,120,0.32)";
      c.fill();
      c.strokeStyle = sIdx < run.shield ? "rgba(232,244,255,0.65)" : "rgba(180,200,225,0.16)";
      c.lineWidth = 1; c.stroke();
    }
    drawBridgeIcon(c, "fuel", shX + 7, shY + 41, 6.5, COL_ICE, run.fuel <= 3 ? COL_DANGER : COL_GOLD);
    host.text("燃料 " + run.fuel + " 步", shX + 18, shY + 45, 11.2, run.fuel <= 3 ? COL_DANGER : COL_ICE, "left", "bold");

    // 中央：ComfyUI 抠图探险旗舰
    var recoil = cannonBeam ? Math.sin((cannonBeam.t / cannonBeam.dur) * Math.PI) * 8 : 0;
    drawFlagship(c, UI.shipCenter.x, UI.shipCenter.y, 68, recoil);

    // 右侧：圆形主炮充能仪（满 100% 发光可点击开火）
    var cb = UI.cannonBtn;
    var ready = run.cannon >= 100;
    c.fillStyle = ready ? "rgba(54,38,16,0.92)" : "rgba(12,20,34,0.88)";
    c.beginPath(); c.arc(cb.x, cb.y, cb.r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = ready ? COL_GOLD : "rgba(205,224,248,0.24)";
    c.lineWidth = ready ? 2.2 : 1.3; c.stroke();
    if (run.cannon > 0) {
      c.strokeStyle = ready ? "#FFE4A6" : COL_GOLD;
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(cb.x, cb.y, cb.r - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (run.cannon / 100));
      c.stroke();
    }
    var curWpn2 = WEAPONS.filter(function (x) { return x.id === run.weaponId; })[0] || WEAPONS[0];
    drawBridgeIcon(c, curWpn2.icon, cb.x, cb.y - 4, 9.5, COL_ICE, ready ? "#FFE6A8" : curWpn2.col);
    host.text(ready ? "开火!" : (run.cannon + "%"), cb.x, cb.y + 16, 9.5, ready ? "#FFE6A8" : COL_GOLD, "center", "bold");

    // 最底边：军械库已有道具快捷条（有库存才显示，绝不杂乱）
    var inc = getInc();
    for (var ii = 0; ii < UI.itemBtns.length; ii++) {
      var ib = UI.itemBtns[ii];
      var cnt = (inc.items && inc.items[ib.id]) | 0;
      if (cnt <= 0) continue;
      var itDef = STAR_ITEMS[ii];
      host.roundRect(ib.x, ib.y, ib.w, ib.h, 6);
      c.fillStyle = "rgba(13,22,38,0.88)"; c.fill();
      c.strokeStyle = itDef.col; c.lineWidth = 1; c.stroke();
      drawBridgeIcon(c, itDef.icon, ib.x + 12, ib.y + ib.h / 2, 6, COL_ICE, itDef.col);
      host.text(itDef.name.slice(0, 2) + "×" + cnt, ib.x + 22, ib.y + 15.5, 9.5, COL_ICE, "left", "bold");
    }

    if (run.toast && run.toast.t > 0) {
      host.roundRect(V.w / 2 - 96, b.y + 8, 192, 26, 13);
      c.fillStyle = "rgba(10,18,32,0.92)"; c.fill();
      c.strokeStyle = run.toast.col || COL_GOLD; c.lineWidth = 1.2; c.stroke();
      host.text(run.toast.msg, V.w / 2, b.y + 25, 11, run.toast.col || COL_GOLD, "center", "bold");
    }

    if (run.deadlocked && run.phase === "play") drawDeadlockModal(c, V);
    if (run.phase === "victory" || run.phase === "defeat") drawSummaryOverlay(c, V);
  }

  function drawDeadlockModal(c, V) {
    c.fillStyle = "rgba(4,8,16,0.78)"; c.fillRect(0, 0, V.w, V.h);
    var d = UI.dlCard;
    host.roundRect(d.x, d.y, d.w, d.h, 14);
    c.fillStyle = "#0D1628"; c.fill();
    c.strokeStyle = COL_DANGER; c.lineWidth = 1.5; c.stroke();
    host.text("星盘无有效移动", d.x + d.w / 2, d.y + 30, 16, COL_ICE, "center", "bold");
    host.text(run.shield > 1 ? "可消耗 1 格护盾执行紧急跃迁重排" : "护盾不足，仅可紧急撤退结算", d.x + d.w / 2, d.y + 54, 11, COL_DIM, "center");
    host.drawButton(UI.dlShuffle, run.shield > 1 ? "紧急重排 (-1 护盾)" : "紧急撤退 (保 50% 尘)", true, true, run.shield > 1 ? COL_GOLD : COL_DANGER);
    host.drawButton(UI.dlRetreat, "撤退返航", false, true, COL_DIM);
  }

  function drawSummaryOverlay(c, V) {
    c.fillStyle = "rgba(4,8,16,0.82)"; c.fillRect(0, 0, V.w, V.h);
    // 顶部保留返回星图左上键可见
    var bk = UI.backBtn;
    host.roundRect(bk.x, bk.y, bk.w, bk.h, 9);
    c.fillStyle = "rgba(18,30,52,0.92)"; c.fill();
    c.strokeStyle = COL_GOLD; c.lineWidth = 1.2; c.stroke();
    host.text("<", bk.x + bk.w / 2, bk.y + 23, 17, COL_ICE, "center", "bold");

    var s = UI.sumCard;
    var win = run.phase === "victory";
    host.roundRect(s.x, s.y, s.w, s.h, 16);
    c.fillStyle = "#0C1526"; c.fill();
    c.strokeStyle = win ? COL_GOLD : COL_DANGER; c.lineWidth = 1.6; c.stroke();

    host.text(win ? "星 球 解 放 !" : "远 征 撤 退", s.x + s.w / 2, s.y + 36, 20, win ? COL_GOLD : COL_DANGER, "center", "bold");
    host.text(win ? (run.world.code + " · " + run.world.name + " 已纳入殖民网络") : run.defeatReason, s.x + s.w / 2, s.y + 60, 11.5, COL_ICE, "center");

    var dustShown = win ? run.dustEarned : (run.dustKept || 0);
    host.roundRect(s.x + 18, s.y + 76, s.w - 36, 54, 10);
    c.fillStyle = "rgba(255,255,255,0.04)"; c.fill();
    host.text(win ? "本局全额收获星尘" : "紧急回收 50% 星尘", s.x + s.w / 2, s.y + 96, 10.5, COL_DIM, "center");
    host.text("+" + fmtNum(dustShown), s.x + s.w / 2, s.y + 120, 21, COL_GOLD, "center", "bold");

    var ry = s.y + 150;
    if (win && run.firstClearReward && run.firstClearReward.firstClear) {
      var rw = run.firstClearReward;
      if (rw.stars > 0) { host.text("首通星辉奖励: +" + rw.stars + " ★", s.x + s.w / 2, ry, 12, COL_CYAN, "center", "bold"); ry += 20; }
      if (rw.relic) {
        var rObj = RELICS.filter(function (x) { return x.id === rw.relic; })[0];
        host.text("掉落专属遗物: " + (rObj ? rObj.name : rw.relic), s.x + s.w / 2, ry, 12, COL_GOLD, "center", "bold"); ry += 20;
      }
      if (rw.weapon) {
        var wObj2 = WEAPONS.filter(function (x) { return x.id === rw.weapon; })[0];
        host.text("解锁新主炮: " + (wObj2 ? wObj2.name : rw.weapon), s.x + s.w / 2, ry, 12.5, COL_MINT, "center", "bold"); ry += 20;
      }
      if (rw.galaxy) {
        host.text("新星系已开放: " + rw.galaxy, s.x + s.w / 2, ry, 12.5, COL_VIOLET, "center", "bold");
      }
    } else {
      host.text("本局步数 " + run.moves + " · 连合 " + run.mergesTotal + " 次", s.x + s.w / 2, ry + 14, 11.5, COL_DIM, "center");
      host.text(win ? "可前往星座树升级或挑战下一星球" : "升级护盾/炮控或换配遗物后再战", s.x + s.w / 2, ry + 36, 11, COL_ICE, "center");
    }

    host.drawButton(UI.sumAgainBtn, "再战一局", true, true, COL_GOLD);
    host.drawButton(UI.sumTreeBtn,  "星座树",   false, true, COL_CYAN);
    host.drawButton(UI.sumHomeBtn,  "返回银河星图", false, true, COL_ICE);
  }

  /* ============ 3. 24 节点三阶段星座树绘制（全重绘精密图标） ============ */
  function drawIncTree() {
    var c = host.getCtx(), V = host.getV();
    var inc = getInc();
    host.drawBackground(inc.galaxyIdx || 0);

    // 顶栏
    var bk = UI.treeBack;
    host.roundRect(bk.x, bk.y, bk.w, bk.h, 9);
    c.fillStyle = "rgba(11,20,36,0.78)"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.28)"; c.lineWidth = 1.1; c.stroke();
    host.text("<", bk.x + bk.w / 2, bk.y + 23, 17, COL_ICE, "center", "bold");
    host.text("舰队星座天赋树", V.w / 2, 26, 15, COL_ICE, "center", "bold");
    host.text("星尘 " + fmtNum(inc.dust) + " · 暗物质 " + (inc.darkMatter | 0), V.w / 2, 44, 11, COL_GOLD, "center", "bold");

    var ab = UI.treeAtlasBtn;
    host.roundRect(ab.x, ab.y, ab.w, ab.h, 8);
    c.fillStyle = atlasOpen ? "rgba(226,180,106,0.22)" : "rgba(12,22,38,0.78)"; c.fill();
    c.strokeStyle = atlasOpen ? COL_GOLD : "rgba(210,228,248,0.26)"; c.lineWidth = 1; c.stroke();
    host.text(atlasOpen ? "返回树" : "星体图鉴", ab.x + ab.w / 2, ab.y + 19, 10.5, atlasOpen ? COL_GOLD : COL_ICE, "center", "bold");

    if (atlasOpen) {
      drawAtlasPanel(c, V, inc);
      return;
    }

    // 超新星跃迁顶条（可转生时显示）
    var pGain = calcPrestigeGain();
    if (pGain > 0) {
      var pr = UI.treePrestige;
      host.roundRect(pr.x, pr.y, pr.w, pr.h, 9);
      c.fillStyle = "rgba(56,36,88,0.88)"; c.fill();
      c.strokeStyle = COL_VIOLET; c.lineWidth = 1.3; c.stroke();
      host.text("超新星跃迁 · 立即获得 +" + pGain + " 暗物质 (永久+50%/点)", pr.x + pr.w / 2, pr.y + 21, 11, "#EDE4FF", "center", "bold");
    }

    // 树画布区域裁剪
    var topClip = pGain > 0 ? 98 : 58;
    var botClip = UI.treeCard.y - 8;
    var ox = V.w / 2 + treeCam.x;
    var oy = (topClip + botClip) / 2 + treeCam.y;

    c.save();
    c.beginPath(); c.rect(0, topClip, V.w, botClip - topClip); c.clip();

    // 分阶段星系虚线标环
    var unlockedG = getUnlockedGalaxies();
    c.strokeStyle = "rgba(205,224,248,0.08)"; c.lineWidth = 1;
    c.beginPath(); c.arc(ox, oy, 175, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(ox, oy, 265, 0, Math.PI * 2); c.stroke();

    // 节点连线
    var byId = {};
    for (var i = 0; i < TECH_NODES.length; i++) byId[TECH_NODES[i].id] = TECH_NODES[i];
    for (var j = 0; j < TECH_NODES.length; j++) {
      var nd = TECH_NODES[j];
      var galOk = (nd.reqGal || 0) < unlockedG;
      for (var r = 0; r < nd.req.length; r++) {
        var par = byId[nd.req[r]];
        if (!par) continue;
        var bought = nLv(nd.id) > 0;
        var parBought = nLv(par.id) > 0;
        c.strokeStyle = bought ? nd.col : (galOk && parBought ? "rgba(210,228,248,0.34)" : "rgba(210,228,248,0.10)");
        c.lineWidth = bought ? 2.2 : 1.2;
        c.beginPath(); c.moveTo(ox + par.x, oy + par.y); c.lineTo(ox + nd.x, oy + nd.y); c.stroke();
      }
    }

    // 24 节点渲染（精密线性图标，无系统 Emoji）
    UI.treeNodeHits = [];
    for (var k = 0; k < TECH_NODES.length; k++) {
      var node = TECH_NODES[k];
      var nx = ox + node.x, ny = oy + node.y;
      var lv = nLv(node.id);
      var galOk2 = (node.reqGal || 0) < unlockedG;
      var affordable = canBuyNode(node);
      var sel = (treeSelected === node.id);
      var nr = sel ? 24 : 20;
      UI.treeNodeHits.push({ id: node.id, x: nx, y: ny, r: 26 });

      c.fillStyle = lv > 0 ? "rgba(20,34,56,0.94)" : (galOk2 ? "rgba(11,19,34,0.88)" : "rgba(8,13,24,0.68)");
      c.beginPath(); c.arc(nx, ny, nr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = sel ? COL_ICE : (affordable ? COL_GOLD : (lv >= node.max ? COL_MINT : (lv > 0 ? node.col : "rgba(205,224,248,0.22)")));
      c.lineWidth = sel ? 2.4 : (affordable ? 2.0 : 1.3);
      c.stroke();

      drawBridgeIcon(c, galOk2 ? node.icon : "lock", nx, ny, nr * 0.56, galOk2 ? COL_ICE : "rgba(160,178,202,0.4)", galOk2 ? node.col : "rgba(160,178,202,0.4)");

      // 等级角标
      host.text(galOk2 ? (lv + "/" + node.max) : ("T" + node.tier), nx, ny + nr + 11, 9, lv > 0 ? node.col : COL_DIM, "center", "bold");
    }
    c.restore();

    // 底部选中节点详情卡
    var curN = byId[treeSelected] || TECH_NODES[0];
    var tc = UI.treeCard;
    host.roundRect(tc.x, tc.y, tc.w, tc.h, 14);
    c.fillStyle = "rgba(11,19,34,0.94)"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.28)"; c.lineWidth = 1.2; c.stroke();

    var curLv = nLv(curN.id);
    var curCost = nodeCost(curN, curLv);
    var galOpen = (curN.reqGal || 0) < unlockedG;
    drawBridgeIcon(c, galOpen ? curN.icon : "lock", tc.x + 28, tc.y + 30, 14, COL_ICE, curN.col);
    host.text(curN.name + "  (" + curLv + "/" + curN.max + ")", tc.x + 50, tc.y + 26, 14.5, COL_ICE, "left", "bold");
    host.text("T" + curN.tier + " · " + curN.eff, tc.x + 50, tc.y + 46, 11, curN.col, "left");

    var buyLbl = !galOpen ? ("解放星系" + GALAXIES[curN.reqGal - 1].code) : (curLv >= curN.max ? "已满级" : ("升 " + fmtNum(curCost)));
    host.drawButton(UI.treeMineBtn, "返回星图", false, true, COL_ICE);
    host.drawButton(UI.treeBuyBtn, buyLbl, canBuyNode(curN), canBuyNode(curN), COL_GOLD);
  }

  function drawAtlasPanel(c, V, inc) {
    var cols = 3, pad = 16, gap = 10;
    var cw = Math.floor((V.w - pad * 2 - gap * (cols - 1)) / cols);
    var ch = 84, topY = 66;
    for (var i = 0; i < ATLAS_TIERS.length; i++) {
      var ti = ATLAS_TIERS[i];
      var col = i % cols, row = Math.floor(i / cols);
      var x = pad + col * (cw + gap), y = topY + row * (ch + gap);
      var seen = !!(inc.atlas && inc.atlas[String(ti.v)]);
      host.roundRect(x, y, cw, ch, 10);
      c.fillStyle = seen ? "rgba(14,24,42,0.88)" : "rgba(9,15,26,0.58)"; c.fill();
      c.strokeStyle = seen ? "rgba(226,180,106,0.45)" : "rgba(205,224,248,0.12)"; c.lineWidth = 1; c.stroke();
      if (seen) {
        drawBoardPlanet(c, x + cw / 2, y + 32, 46, ti.v, null, false, false);
        host.text(ti.name, x + cw / 2, y + 71, 10.5, COL_ICE, "center", "bold");
      } else {
        host.text("?", x + cw / 2, y + 40, 20, "rgba(180,200,225,0.28)", "center", "bold");
        host.text(String(ti.v), x + cw / 2, y + 71, 10, "rgba(180,200,225,0.35)", "center");
      }
    }
    host.text("每解锁 1 阶天体永久全局产出 +12%", V.w / 2, V.h - 24, 11, COL_GOLD, "center");
  }

  /* ============ 4. 星辉军械库绘制（全重绘精密图标） ============ */
  function drawIncShop() {
    var c = host.getCtx(), V = host.getV();
    var inc = getInc();
    host.drawBackground(inc.galaxyIdx || 0);

    var bk = UI.shopBack;
    host.roundRect(bk.x, bk.y, bk.w, bk.h, 9);
    c.fillStyle = "rgba(11,20,36,0.78)"; c.fill();
    c.strokeStyle = "rgba(210,228,248,0.28)"; c.lineWidth = 1.1; c.stroke();
    host.text("<", bk.x + bk.w / 2, bk.y + 23, 17, COL_ICE, "center", "bold");

    host.text("星辉军械库", V.w / 2 - 12, 27, 15.5, COL_ICE, "center", "bold");
    host.text("★ " + (inc.trialStars | 0), V.w / 2 - 12, 44, 11.5, COL_GOLD, "center", "bold");

    var sb = UI.shopSubBtn;
    host.roundRect(sb.x, sb.y, sb.w, sb.h, 8);
    c.fillStyle = "rgba(18,28,48,0.84)"; c.fill();
    c.strokeStyle = COL_VIOLET; c.lineWidth = 1.1; c.stroke();
    host.text("星盘试炼", sb.x + sb.w / 2, sb.y + 19, 10.5, COL_VIOLET, "center", "bold");

    var drawTab = function (r, label, active) {
      host.roundRect(r.x, r.y, r.w, r.h, 9);
      c.fillStyle = active ? "rgba(226,180,106,0.22)" : "rgba(11,19,34,0.72)"; c.fill();
      c.strokeStyle = active ? COL_GOLD : "rgba(210,228,248,0.22)"; c.lineWidth = active ? 1.5 : 1; c.stroke();
      host.text(label, r.x + r.w / 2, r.y + 22, 12, active ? COL_GOLD : COL_ICE, "center", "bold");
    };
    drawTab(UI.shopTabBp,   "永久蓝图", shopTab === "bp");
    drawTab(UI.shopTabItem, "战术补给", shopTab === "items");

    var list = shopTab === "bp" ? STAR_BLUEPRINTS : STAR_ITEMS;
    UI.shopCards = [];
    var cardH = 74, gap = 10, startY = 108;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var cy = startY + i * (cardH + gap);
      var cr = { x: 16, y: cy, w: V.w - 32, h: cardH };
      var btn = { x: cr.x + cr.w - 86, y: cy + 19, w: 74, h: 36 };
      UI.shopCards.push({ id: item.id, btn: btn });

      host.roundRect(cr.x, cr.y, cr.w, cr.h, 12);
      c.fillStyle = "rgba(11,20,36,0.86)"; c.fill();
      c.strokeStyle = "rgba(210,228,248,0.22)"; c.lineWidth = 1; c.stroke();

      drawBridgeIcon(c, item.icon, cr.x + 28, cy + cardH / 2, 14, COL_ICE, item.col);
      var owned = shopTab === "bp" ? hasBp(item.id) : false;
      var cnt = shopTab === "items" ? ((inc.items[item.id] | 0)) : 0;
      var titleTxt = shopTab === "items" ? (item.name + " (存" + cnt + ")") : item.name;
      host.text(titleTxt, cr.x + 52, cy + 28, 13, COL_ICE, "left", "bold");
      host.text(item.brief, cr.x + 52, cy + 50, 10.5, item.col, "left");

      var canBuy = !owned && (inc.trialStars | 0) >= item.cost;
      host.drawButton(btn, owned ? "已解锁" : ("★ " + item.cost), canBuy, canBuy, owned ? COL_MINT : COL_GOLD);
    }
  }

  /* ============ 统一渲染 / 帧更新 / 输入路由 ============ */
  function draw(sceneName) {
    if (sceneName === "inc_game") drawIncGame();
    else if (sceneName === "inc_tree") drawIncTree();
    else if (sceneName === "inc_shop") drawIncShop();
  }

  function tick(dt, sceneName) {
    if (bossHitFlash > 0) bossHitFlash = Math.max(0, bossHitFlash - dt * 4.5);
    if (bossShake > 0) bossShake = Math.max(0, bossShake - dt * 28);
    if (breakBannerT > 0) breakBannerT = Math.max(0, breakBannerT - dt);
    if (run) {
      if (bossDisplayHp > run.bossHp) {
        bossDisplayHp = Math.max(run.bossHp, bossDisplayHp - Math.max(run.bossMaxHp * 0.55, 80) * dt);
      } else {
        bossDisplayHp = run.bossHp;
      }
      if (run.toast) { run.toast.t -= dt; if (run.toast.t <= 0) run.toast = null; }
      if (sceneName === "inc_game" && run.phase === "play" && !runAnim && !run.deadlocked) {
        run.idleSec = (run.idleSec || 0) + dt;
      }
    }
    if (runAnim) {
      runAnim.t += dt;
      if (runAnim.t >= runAnim.dur) runAnim = null;
    }
    if (cannonBeam) {
      cannonBeam.t += dt;
      if (cannonBeam.t >= cannonBeam.dur) cannonBeam = null;
    }
    if (bossLaser) {
      bossLaser.t += dt;
      if (bossLaser.t >= bossLaser.dur) bossLaser = null;
    }
    for (var i = bolts.length - 1; i >= 0; i--) {
      bolts[i].t += dt;
      if (bolts[i].t >= bolts[i].dur) bolts.splice(i, 1);
    }
    for (var j = dustOrbs.length - 1; j >= 0; j--) {
      dustOrbs[j].t += dt;
      if (dustOrbs[j].t >= dustOrbs[j].dur) dustOrbs.splice(j, 1);
    }
    for (var k = runEffects.length - 1; k >= 0; k--) {
      runEffects[k].t += dt;
      if (runEffects[k].t >= runEffects[k].max) runEffects.splice(k, 1);
    }
    // 击败 Boss 战利品清脆连点音
    if (lootTicksLeft > 0) {
      lootTickTimer -= dt;
      if (lootTickTimer <= 0) {
        host.AudioBus.play("loot_tick", { idx: 6 - lootTicksLeft });
        lootTicksLeft--;
        lootTickTimer = 0.085;
      }
    }
  }

  function isActive() {
    if (runAnim || bolts.length || dustOrbs.length || cannonBeam || bossLaser || lootTicksLeft > 0) return true;
    if (bossHitFlash > 0 || bossShake > 0 || breakBannerT > 0) return true;
    if (run && run.phase === "play") return true; // 战局保持流畅 60 FPS（奇点格/预警带/空闲计时）
    return false;
  }

  function onDown(sceneName, px, py) {
    if (sceneName === "inc_game" && run) {
      // 左上角 < 随时返回银河星图（含结算界面！）
      if (inRect(px, py, UI.backBtn)) {
        host.AudioBus.play("tap");
        host.gotoTitle();
        return;
      }
      if (run.phase === "victory" || run.phase === "defeat") {
        if (inRect(px, py, UI.sumAgainBtn)) { host.AudioBus.play("tap"); startMiningRun(run.worldIdx); return; }
        if (inRect(px, py, UI.sumTreeBtn))  { host.AudioBus.play("tap"); openTree(); return; }
        if (inRect(px, py, UI.sumHomeBtn))  { host.AudioBus.play("tap"); host.gotoTitle(); return; }
        return;
      }
      if (run.deadlocked) {
        if (inRect(px, py, UI.dlShuffle)) { triggerEmergencyShuffle(); return; }
        if (inRect(px, py, UI.dlRetreat)) { finishRunDefeat("主动撤退结算"); return; }
        return;
      }
      if (runAnim) return;

      // 8 秒空闲提示胶囊
      if (run.idleSec >= 8 && !run.hintMove && inRect(px, py, UI.hintPill)) {
        run.hintMove = computeHintMove();
        host.AudioBus.play(run.hintMove ? "tap" : "hit");
        return;
      }
      // 满能主炮点击开火
      if (inCircle(px, py, UI.cannonBtn.x, UI.cannonBtn.y, UI.cannonBtn.r + 6)) {
        if (!fireMainCannon()) {
          host.AudioBus.play("hit");
          host.spawnFloat(UI.cannonBtn.x - 16, UI.cannonBtn.y - 34, "主炮充能 " + run.cannon + "%", COL_GOLD, 11);
        }
        return;
      }
      // 军械库道具快捷释放
      var inc = getInc();
      for (var ii = 0; ii < UI.itemBtns.length; ii++) {
        var ib = UI.itemBtns[ii];
        if ((inc.items[ib.id] | 0) > 0 && inRect(px, py, ib)) {
          useActiveItem(ib.id);
          return;
        }
      }
      // 棋盘点选与滑动准备
      var cell = hitBoardCell(px, py);
      if (cell) {
        if (run.grid[cell.y][cell.x] > 0) {
          if (run.frozen[cell.y][cell.x] > 0) {
            host.AudioBus.play("hit");
            var fc = cellCenter(cell.x, cell.y);
            host.spawnFloat(fc.x, fc.y - 12, "冰封中·撞合解冻", COL_CYAN, 11);
            return;
          }
          run.selected = cell;
          incDrag = { ox: px, oy: py, moved: false, freeSwipe: false };
          host.AudioBus.play("select", { x: cell.x });
        } else {
          // 空白处也允许顺手轻滑：自动挑最佳该方向可动星球
          run.selected = null;
          incDrag = { ox: px, oy: py, moved: false, freeSwipe: true };
        }
      }
      return;
    }

    if (sceneName === "inc_tree") {
      if (inRect(px, py, UI.treeBack) || inRect(px, py, UI.treeMineBtn)) { host.AudioBus.play("tap"); host.gotoTitle(); return; }
      if (inRect(px, py, UI.treeAtlasBtn)) { atlasOpen = !atlasOpen; host.AudioBus.play("tab"); return; }
      if (atlasOpen) return;
      if (calcPrestigeGain() > 0 && inRect(px, py, UI.treePrestige)) { triggerSupernova(); return; }
      if (inRect(px, py, UI.treeBuyBtn)) {
        if (!buyNode(treeSelected)) host.AudioBus.play("hit");
        return;
      }
      if (UI.treeNodeHits) {
        for (var ni = 0; ni < UI.treeNodeHits.length; ni++) {
          var nh = UI.treeNodeHits[ni];
          if (inCircle(px, py, nh.x, nh.y, nh.r)) {
            treeSelected = nh.id;
            host.AudioBus.play("select");
            return;
          }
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
        if (inRect(px, py, UI.shopCards[si].btn)) {
          var ok = (shopTab === "bp") ? buyBlueprint(UI.shopCards[si].id) : buyStarItem(UI.shopCards[si].id);
          if (!ok) host.AudioBus.play("hit");
          return;
        }
      }
    }
  }

  function findBestMoveInDir(dir) {
    if (!run || run.phase !== "play") return null;
    var best = null, bestSc = -1;
    for (var y = 0; y < run.size; y++) {
      for (var x = 0; x < run.size; x++) {
        if (run.grid[y][x] <= 0 || run.frozen[y][x] > 0) continue;
        var pv = previewSlide(x, y, dir);
        if (!pv) continue;
        var sc = pv.merges.length * 100 + pv.finalV + pv.singHits * 50;
        if (sc > bestSc) { bestSc = sc; best = pv; }
      }
    }
    return best;
  }

  function onMove(sceneName, px, py) {
    if (sceneName === "inc_game" && incDrag && run && run.phase === "play" && !runAnim) {
      var dx = px - incDrag.ox, dy = py - incDrag.oy;
      if (Math.abs(dx) < 14 && Math.abs(dy) < 14) { incPreview = null; return; }
      incDrag.moved = true;
      var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      if (run.selected) incPreview = previewSlide(run.selected.x, run.selected.y, dir);
      else incPreview = findBestMoveInDir(dir);
      return;
    }
    if (sceneName === "inc_tree" && treeDrag) {
      treeCam.x = Math.max(-240, Math.min(240, treeDrag.cx + (px - treeDrag.ox)));
      treeCam.y = Math.max(-280, Math.min(340, treeDrag.cy + (py - treeDrag.oy)));
    }
  }

  function onUp(sceneName) {
    if (sceneName === "inc_game" && incDrag) {
      if (incPreview) {
        executeMove(incPreview.from.x, incPreview.from.y, incPreview.dir);
      } else if (incDrag.moved) {
        // 触发空划负反馈提示
        if (run && run.selected) executeMove(run.selected.x, run.selected.y, "right");
        else host.AudioBus.play("hit");
      }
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
    checkOfflineEarnings();
  }

  var api = {
    GALAXIES: GALAXIES, WORLDS: WORLDS, ZONES: ZONES,
    WEAPONS: WEAPONS, RELICS: RELICS,
    TECH_NODES: TECH_NODES, STAR_BLUEPRINTS: STAR_BLUEPRINTS,
    STAR_ITEMS: STAR_ITEMS, ATLAS_TIERS: ATLAS_TIERS, SPECIALS: SPECIALS,
    INC_CORE: INC_CORE, INC_ORE: INC_ORE, INC_PRISM_S: INC_PRISM_S, INC_PRISM_B: INC_PRISM_B,
    INC_ROCK: INC_ROCK, INC_PICK_SHIELD: INC_PICK_SHIELD, INC_PICK_CHARGE: INC_PICK_CHARGE, INC_PICK_BARREL: INC_PICK_BARREL,
    fmtNum: fmtNum, defaultIncData: defaultIncData, normalizeIncData: normalizeIncData,
    compactIncForCookie: compactIncForCookie, expandIncFromCookie: expandIncFromCookie,
    init: init, updateLayout: updateLayout, startMiningRun: startMiningRun,
    drawTitle: drawTitle, onTitleDown: onTitleDown, drawBridgeIcon: drawBridgeIcon,
    openTree: openTree, openShop: openShop, executeMove: executeMove, previewSlide: previewSlide,
    fireMainCannon: fireMainCannon, hasAnyLegalMove: hasAnyLegalMove,
    computeHintMove: computeHintMove, triggerEmergencyShuffle: triggerEmergencyShuffle,
    selectGalaxy: selectGalaxy, selectWorld: selectWorld, getUnlockedGalaxies: getUnlockedGalaxies,
    equipWeapon: equipWeapon, toggleRelic: toggleRelic, onProfileChanged: onProfileChanged,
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
