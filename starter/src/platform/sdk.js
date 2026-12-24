// 平台能力封装（底座的核心）。
//
// 以后每做一个新游戏，这个小文件直接复制过去就行——
// 游戏逻辑里永远不要直接调 wx.xxx，全部走这一层。
// 好处：换引擎/换平台/写单测时只改这一处；广告没开通时也能把流程跑通。

var env = require('../core/env');

// ============ 上线前必改 ============
// 在「MP 后台 - 流量主 - 广告位管理」创建激励视频广告位后，把 ID 填到这里。
// 留空时下面会走"模拟成功"，方便你先把复活流程调通。
var REWARDED_AD_UNIT_ID = '';

// ============ 激励视频 ============

var adInstance = null;

function ensureAd() {
  if (adInstance) return adInstance;
  if (!env.isWx || !env.wx.createRewardedVideoAd || !REWARDED_AD_UNIT_ID) return null;

  adInstance = env.wx.createRewardedVideoAd({ adUnitId: REWARDED_AD_UNIT_ID });
  return adInstance;
}

/**
 * 播放激励视频广告。
 * @returns {Promise<boolean>} 用户是否完整看完（看完才该给奖励）
 */
function showRewardedAd() {
  return new Promise(function (resolve) {
    if (!env.isWx || !REWARDED_AD_UNIT_ID) {
      console.log('[sdk] 未配置广告位，模拟广告播放成功（开发期行为）');
      setTimeout(function () { resolve(true); }, 250);
      return;
    }

    var ad = ensureAd();
    if (!ad) {
      resolve(false);
      return;
    }

    var settled = false;

    function finish(ok) {
      if (settled) return;
      settled = true;
      if (ad.offClose) ad.offClose(onClose);
      if (ad.offError) ad.offError(onError);
      resolve(ok);
    }

    function onClose(res) {
      // res.isEnded === false 表示用户中途关掉，不能给奖励
      finish(!res || res.isEnded !== false);
    }

    function onError(err) {
      console.warn('[sdk] 广告加载失败', err);
      finish(false);
    }

    ad.onClose(onClose);
    ad.onError(onError);

    // 广告可能还没加载好，show 失败就 load 一次再 show
    ad.show().catch(function () {
      return ad.load().then(function () { return ad.show(); });
    }).catch(function () {
      finish(false);
    });
  });
}

// ============ 分享 ============

function share(opts) {
  if (!env.isWx || !env.wx.shareAppMessage) return;

  var o = opts || {};
  var payload = { title: o.title || '来试试你能穿过第几个？' };
  if (o.imageUrl) payload.imageUrl = o.imageUrl;

  env.wx.shareAppMessage(payload);
}

/**
 * 打开右上角"..."菜单里的转发，并自定义文案。
 * 注意：转发文案要像"朋友之间的推荐"，写"快来玩我的游戏"会被判诱导分享。
 */
function enableShareMenu(title) {
  if (!env.isWx) return;

  if (env.wx.showShareMenu) {
    env.wx.showShareMenu({ withShareTicket: false });
  }
  if (env.wx.onShareAppMessage) {
    env.wx.onShareAppMessage(function () {
      return { title: title || '来试试你能穿过第几个？' };
    });
  }
}

// ============ 震动 ============

function vibrate() {
  if (env.isWx && env.wx.vibrateShort) {
    env.wx.vibrateShort({ type: 'light' });
  }
}

// ============ 登录 ============

/**
 * wx.login 只拿到 code，必须由你的后端拿 code + appsecret 去换 openid。
 * 纯前端单机游戏用不上；要做云存档/排行榜时才需要（建议直接用云开发，免后端）。
 */
function login() {
  if (!env.isWx || !env.wx.login) return Promise.resolve(null);

  return new Promise(function (resolve) {
    env.wx.login({
      success: function (res) { resolve(res.code || null); },
      fail: function () { resolve(null); }
    });
  });
}

module.exports = {
  showRewardedAd: showRewardedAd,
  share: share,
  enableShareMenu: enableShareMenu,
  vibrate: vibrate,
  login: login
};
