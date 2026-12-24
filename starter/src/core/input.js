// 触摸输入。
//
// 小游戏没有 DOM 事件，用 wx.onTouchStart / onTouchMove / onTouchEnd。
// 拿到的 clientX / clientY 已经是逻辑像素，和 screen 里的坐标系一致，可以直接用。

var env = require('./env');

function createInput(canvas) {
  var handlers = { start: [], move: [], end: [] };

  function emit(type, x, y) {
    var list = handlers[type];
    for (var i = 0; i < list.length; i++) {
      list[i](x, y);
    }
  }

  if (env.isWx) {
    env.wx.onTouchStart(function (e) {
      var t = e.touches && e.touches[0];
      if (t) emit('start', t.clientX, t.clientY);
    });

    env.wx.onTouchMove(function (e) {
      var t = e.touches && e.touches[0];
      if (t) emit('move', t.clientX, t.clientY);
    });

    env.wx.onTouchEnd(function (e) {
      var t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
      if (t) emit('end', t.clientX, t.clientY);
      else emit('end', 0, 0);
    });

    if (env.wx.onTouchCancel) {
      env.wx.onTouchCancel(function (e) {
        var t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
        if (t) emit('end', t.clientX, t.clientY);
        else emit('end', 0, 0);
      });
    }
  } else if (canvas && canvas.addEventListener) {
    canvas.addEventListener('pointerdown', function (e) {
      emit('start', e.clientX, e.clientY);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (e.buttons) emit('move', e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', function (e) {
      emit('end', e.clientX, e.clientY);
    });
    window.addEventListener('pointercancel', function (e) {
      emit('end', e.clientX, e.clientY);
    });
  }

  return {
    on: function (type, fn) {
      if (handlers[type]) handlers[type].push(fn);
    }
  };
}

module.exports = {
  createInput: createInput
};
