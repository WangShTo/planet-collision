// 画布与屏幕适配。
//
// 小游戏和网页最大的区别：没有 DOM，只有一块全屏 canvas。
// 第一次调用 wx.createCanvas() 拿到的就是屏幕上那块画布。
//
// 适配要点（新手最容易在这里翻车）：
//   1. 画布的 width/height 设成 逻辑尺寸 * 像素比，再用 ctx.scale 缩放，
//      这样你后面所有坐标都能按"逻辑像素"写，同时在高分屏上不糊。
//   2. 顶部有状态栏/刘海，底部有 Home 条，安全区要从 safeArea 里取，
//      HUD 不要贴着边画。

var env = require('./env');

function readWindowInfo() {
  if (!env.isWx) {
    var w = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 375;
    var h = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 667;
    return { windowWidth: w, windowHeight: h, pixelRatio: 2, safeArea: null };
  }

  // getWindowInfo 是新接口，老基础库只有 getSystemInfoSync
  try {
    if (env.wx.getWindowInfo) return env.wx.getWindowInfo();
  } catch (e) {
    // 忽略，走下面的兜底
  }
  try {
    return env.wx.getSystemInfoSync();
  } catch (e) {
    return { windowWidth: 375, windowHeight: 667, pixelRatio: 2, safeArea: null };
  }
}

function createScreen() {
  var info = readWindowInfo();

  var canvas;
  if (env.isWx && env.wx.createCanvas) {
    canvas = env.wx.createCanvas();
  } else {
    canvas = document.createElement('canvas');
  }

  var W = info.windowWidth;
  var H = info.windowHeight;

  // 像素比封顶到 2：兼顾清晰度并避免 3x/4x 安卓高分屏背板显存暴涨
  var dpr = Math.min(info.pixelRatio || 2, 2);

  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);

  var ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  var top = 0;
  var bottom = 0;
  if (info.safeArea) {
    top = info.safeArea.top || 0;
    bottom = Math.max(0, H - (info.safeArea.bottom || H));
  }

  // 读取微信右上角胶囊位置，避免顶部按钮/标题被胶囊挡住
  var capsule = { left: W - 96, right: W - 8, top: Math.max(top + 4, 24), bottom: Math.max(top + 36, 56), width: 87, height: 32 };
  if (env.isWx && env.wx.getMenuButtonBoundingClientRect) {
    try {
      var cb = env.wx.getMenuButtonBoundingClientRect();
      if (cb && cb.width > 0 && cb.height > 0) capsule = cb;
    } catch (e) {}
  }

  // 顶部安全可用起点（确保在刘海和右上角胶囊下方，不遮挡交互）
  var hudTop = Math.max(top + 6, capsule.top);

  return {
    canvas: canvas,
    ctx: ctx,
    width: W,
    height: H,
    dpr: dpr,
    top: top,          // 安全区顶部内边距
    bottom: bottom,    // 安全区底部内边距
    capsule: capsule,  // 微信右上角胶囊位置
    hudTop: hudTop     // 顶部导航对齐高度
  };
}

module.exports = {
  createScreen: createScreen
};
