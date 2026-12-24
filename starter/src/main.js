// 《星球碰撞》微信小游戏启动入口
// 生命周期：
//   onShow  —— 启动或从后台切回，恢复主循环与音频上下文
//   onHide  —— 切到后台/来电/锁屏，立刻停循环并静音暂停（符合微信审核要求）

var createScreen = require('./core/screen').createScreen;
var createInput = require('./core/input').createInput;
var createLoop = require('./core/loop').createLoop;
var env = require('./core/env');
var sdk = require('./platform/sdk');
var Scene = require('./game/scene');

var screen = createScreen();
var input = createInput(screen.canvas);
var scene = new Scene(screen, input);

var loop = createLoop(function (dt) {
  scene.update(dt);
  scene.render();
});

function keepScreenOn() {
  if (env.isWx && env.wx.setKeepScreenOn) {
    env.wx.setKeepScreenOn({ keepScreenOn: true });
  }
}

// 朋友口吻的自然转发文案（不写诱导分享）
sdk.enableShareMenu('这盘 5×5 冰封环面合成我推了好久，你来试试几步过？');

if (env.isWx && env.wx.onShow) {
  env.wx.onShow(function () {
    keepScreenOn();
    scene.onShow();
    loop.start();
  });
}

if (env.isWx && env.wx.onHide) {
  env.wx.onHide(function () {
    loop.stop();
    scene.onHide();
  });
}

keepScreenOn();
scene.render();
loop.start();

// 开发者工具 Console 调试入口
if (typeof GameGlobal !== 'undefined') {
  GameGlobal.__scene = scene;
}
