// 主循环。
//
// 为什么不用 setInterval：小游戏在后台会被冻结，setInterval 的节奏会乱；
// requestAnimationFrame 和渲染同步，且切后台自动停。
//
// 为什么固定步长：物理/碰撞在帧率不同的机器上要表现一致，
// 所以逻辑固定按 1/60 秒推进，渲染跟着走。真机掉帧时最多补 5 步，
// 超出就丢弃（防止"死亡螺旋"——越卡补得越多，越补越卡）。

function now() {
  if (typeof performance !== 'undefined' && performance.now) return performance.now();
  return Date.now();
}

function createLoop(onFrame) {
  var raf = (typeof requestAnimationFrame === 'function')
    ? function (cb) { return requestAnimationFrame(cb); }
    : function (cb) { return setTimeout(function () { cb(now()); }, 16); };

  var STEP = 1 / 60;
  var MAX_STEPS = 5;

  var running = false;
  var last = 0;
  var acc = 0;

  function frame() {
    if (!running) return;

    var t = now();
    var dt = (t - last) / 1000;
    last = t;

    // 切后台回来、或者系统卡了一下，dt 会突然很大，必须夹住
    if (dt > 0.25) dt = 0.25;

    acc += dt;

    var steps = 0;
    while (acc >= STEP && steps < MAX_STEPS) {
      onFrame(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS) acc = 0;

    raf(frame);
  }

  return {
    start: function () {
      if (running) return;
      running = true;
      last = now();
      acc = 0;
      raf(frame);
    },
    stop: function () {
      running = false;
    }
  };
}

module.exports = {
  createLoop: createLoop
};
