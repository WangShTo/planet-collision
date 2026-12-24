// 运行环境探测。
// 小游戏里全局有一个 wx 对象；在浏览器/Node 里没有。
// 所有"只在微信里才存在的能力"都先过这里，避免真机报错、本地调试又跑不起来。

var wxApi = (typeof wx !== 'undefined') ? wx : null;

var isWx = !!(wxApi && (typeof wxApi.createCanvas === 'function' || typeof wxApi.getSystemInfoSync === 'function'));

module.exports = {
  wx: wxApi,
  isWx: isWx
};
