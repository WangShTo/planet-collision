// 本地存档封装。
//
// 小游戏的 wx.setStorageSync 有 10MB 上限，存分数、设置足够了。
// 这里的关键是：读的时候一定要给兜底值。
// getStorageSync 读不到时返回的是空字符串 ''，不是 null，
// 很多人写 `if (!value)` 会把它当成 0 而误判，这里统一处理掉。

var env = require('./env');

function read(key, fallback) {
  try {
    if (env.isWx) {
      var v = env.wx.getStorageSync(key);
      if (v === '' || v === null || v === undefined) return fallback;
      return v;
    }
    if (typeof localStorage === 'undefined') return fallback;
    var raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function write(key, value) {
  try {
    if (env.isWx) {
      env.wx.setStorageSync(key, value);
      return true;
    }
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

module.exports = {
  read: read,
  write: write
};
