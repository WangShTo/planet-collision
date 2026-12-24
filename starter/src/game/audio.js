// 微信小游戏真实 CC0 空灵水晶音频引擎（assets/audio/*.mp3）
// - 主路径：wx.createWebAudioContext() + FileSystemManager.readFile 直接解码本地 MP3
//   支持五声音阶动态调速连合、克制空间混响、左右立体声摆位、无缝颂钵循环底音
// - 降级路径：老基础库自动退回 wx.createInnerAudioContext() 实例池
// - 严格响应 onHide / onShow，切后台立刻静音停播，符合微信审核要求

var env = require('../core/env');

var AUDIO_KEYS = [
  'select', 'tap', 'tab', 'move', 'hit', 'undo',
  'merge', 'bounce', 'flip', 'boost', 'portal',
  'shockwave', 'shatter', 'thaw', 'decay', 'sticky',
  'superchain', 'win', 'fail', 'ambient'
];

var MERGE_RATIOS  = [1.000, 1.1225, 1.2599, 1.4983, 1.6818, 2.000, 2.2449, 2.5198];
var BOUNCE_RATIOS = [1.000, 1.0905, 1.1892, 1.3348, 1.4983, 1.6818, 1.8877];

function createAudioBus() {
  var actx = null;
  var dryBus = null, wetBus = null;
  var mode = 'all'; // 'all' | 'sfx' | 'mute'
  var unlocked = false;
  var hidden = false;
  var loading = false;
  var buffers = {};
  var decodedCount = 0;
  var samplePlays = 0;
  var ambSrc = null, ambGain = null;
  var fallbackAmb = null;
  var fallbackPool = [];
  var fallbackCursor = 0;
  var useFallback = false;

  // 遵守 iOS 物理静音拨片，同时允许和微信语音/音乐友好混音
  if (env.isWx && env.wx.setInnerAudioOption) {
    try {
      env.wx.setInnerAudioOption({ obeyMuteSwitch: true, mixWithOther: true });
    } catch (e) {}
  }

  function makeSubtleIR(a) {
    try {
      if (!a.createBuffer) return null;
      var sr = a.sampleRate || 44100;
      var len = Math.floor(sr * 0.90);
      var buf = a.createBuffer(2, len, sr);
      for (var ch = 0; ch < 2; ch++) {
        var data = buf.getChannelData(ch);
        var lp = 0;
        for (var i = 0; i < len; i++) {
          var t = i / len;
          lp = lp * 0.78 + (Math.random() * 2 - 1) * 0.22;
          data[i] = lp * Math.pow(1 - t, 2.8) * 0.42;
        }
      }
      return buf;
    } catch (e) { return null; }
  }

  function loadBufferWx(a, key) {
    try {
      var fs = env.wx.getFileSystemManager && env.wx.getFileSystemManager();
      if (!fs) { useFallback = true; return; }
      fs.readFile({
        filePath: 'assets/audio/' + key + '.mp3',
        success: function (res) {
          if (!res || !res.data || !a.decodeAudioData) return;
          var settled = false;
          var onOk = function (decoded) {
            if (settled || !decoded) return;
            settled = true;
            buffers[key] = decoded;
            decodedCount++;
            if (key === 'ambient' && unlocked && !hidden && mode === 'all') startAmbient();
          };
          try {
            var p = a.decodeAudioData(res.data, onOk, function () {});
            if (p && typeof p.then === 'function') p.then(onOk, function () {});
          } catch (e) {}
        },
        fail: function () {}
      });
    } catch (e) {}
  }

  function loadAllBuffers(a) {
    if (loading || !a || !a.decodeAudioData) return;
    loading = true;
    if (env.isWx) {
      for (var i = 0; i < AUDIO_KEYS.length; i++) loadBufferWx(a, AUDIO_KEYS[i]);
    }
  }

  function ensure() {
    if (useFallback) return null;
    if (actx) {
      try { if (unlocked && !hidden && actx.state === 'suspended' && actx.resume) actx.resume(); } catch (e) {}
      loadAllBuffers(actx);
      return actx;
    }
    try {
      if (env.isWx && env.wx.createWebAudioContext) {
        actx = env.wx.createWebAudioContext();
      } else if (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
        var AC = window.AudioContext || window.webkitAudioContext;
        actx = new AC();
      }
      if (!actx) {
        useFallback = true;
        return null;
      }

      var master = actx.createGain();
      master.gain.setValueAtTime(0.92, actx.currentTime);

      var outNode = master;
      if (actx.createDynamicsCompressor) {
        var comp = actx.createDynamicsCompressor();
        try {
          comp.threshold.setValueAtTime(-12, actx.currentTime);
          comp.knee.setValueAtTime(16, actx.currentTime);
          comp.ratio.setValueAtTime(4, actx.currentTime);
          comp.attack.setValueAtTime(0.004, actx.currentTime);
          comp.release.setValueAtTime(0.14, actx.currentTime);
        } catch (e) {}
        comp.connect(master);
        outNode = comp;
      }
      master.connect(actx.destination);

      dryBus = actx.createGain();
      dryBus.gain.setValueAtTime(0.92, actx.currentTime);
      dryBus.connect(outNode);

      wetBus = actx.createGain();
      wetBus.gain.setValueAtTime(0.25, actx.currentTime);
      if (actx.createConvolver) {
        var conv = actx.createConvolver();
        var ir = makeSubtleIR(actx);
        if (ir) {
          conv.buffer = ir;
          wetBus.connect(conv);
          conv.connect(outNode);
        } else {
          wetBus.connect(outNode);
        }
      } else {
        wetBus.connect(outNode);
      }

      loadAllBuffers(actx);
    } catch (e) {
      actx = null;
      useFallback = true;
    }
    return actx;
  }

  function panX(x) {
    if (typeof x !== 'number') return 0;
    return Math.max(-0.52, Math.min(0.52, (x - 1.5) * 0.32));
  }

  function humanize(spread) {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  function playInnerFallback(key, vol, rate) {
    if (!env.isWx || !env.wx.createInnerAudioContext) return false;
    try {
      var ctxAudio = fallbackPool[fallbackCursor];
      if (!ctxAudio) {
        ctxAudio = env.wx.createInnerAudioContext();
        fallbackPool[fallbackCursor] = ctxAudio;
      }
      fallbackCursor = (fallbackCursor + 1) % 6;
      try { ctxAudio.stop(); } catch (e) {}
      ctxAudio.src = 'assets/audio/' + key + '.mp3';
      ctxAudio.volume = Math.max(0, Math.min(1, vol != null ? vol : 0.7));
      if (rate && rate !== 1 && typeof ctxAudio.playbackRate === 'number') {
        ctxAudio.playbackRate = Math.max(0.5, Math.min(2.0, rate));
      }
      ctxAudio.play();
      samplePlays++;
      return true;
    } catch (e) { return false; }
  }

  function playBuffer(a, key, opts) {
    opts = opts || {};
    var buf = buffers[key];
    if (!buf) {
      return playInnerFallback(key, opts.vol, opts.rate);
    }
    try {
      var t0 = a.currentTime + (opts.delay || 0);
      var src = a.createBufferSource();
      src.buffer = buf;
      if (opts.rate && opts.rate !== 1 && src.playbackRate) {
        src.playbackRate.setValueAtTime(opts.rate, t0);
      }
      var g = a.createGain();
      g.gain.setValueAtTime(opts.vol != null ? opts.vol : 0.72, t0);
      src.connect(g);

      var node = g;
      if (a.createStereoPanner && (opts.pan || opts.panTo != null)) {
        try {
          var sp = a.createStereoPanner();
          var p0 = opts.pan || 0;
          sp.pan.setValueAtTime(p0, t0);
          if (opts.panTo != null && opts.panTo !== p0) {
            sp.pan.linearRampToValueAtTime(opts.panTo, t0 + (opts.panDur || 0.28));
          }
          node.connect(sp);
          node = sp;
        } catch (e) {}
      }

      node.connect(dryBus || a.destination);
      var wetAmt = opts.wet != null ? opts.wet : 0.18;
      if (wetBus && wetAmt > 0) {
        var wg = a.createGain();
        wg.gain.setValueAtTime(wetAmt, t0);
        node.connect(wg);
        wg.connect(wetBus);
      }

      src.start(t0);
      samplePlays++;
      return true;
    } catch (e) {
      return playInnerFallback(key, opts.vol, opts.rate);
    }
  }

  function startAmbient() {
    if (mode !== 'all' || !unlocked || hidden) return;
    if (actx && buffers.ambient && !ambSrc) {
      try {
        var buf = buffers.ambient;
        var t0 = actx.currentTime;
        var src = actx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = 0.06;
        src.loopEnd = Math.max(0.5, (buf.duration || 9.0) - 0.08);
        var g = actx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.24, t0 + 1.8);
        src.connect(g);
        g.connect(dryBus || actx.destination);
        src.start(t0, 0.06);
        ambSrc = src;
        ambGain = g;
        return;
      } catch (e) { ambSrc = null; ambGain = null; }
    }
    if (useFallback && env.isWx && env.wx.createInnerAudioContext && !fallbackAmb) {
      try {
        fallbackAmb = env.wx.createInnerAudioContext();
        fallbackAmb.src = 'assets/audio/ambient.mp3';
        fallbackAmb.loop = true;
        fallbackAmb.volume = 0.22;
        fallbackAmb.play();
      } catch (e) { fallbackAmb = null; }
    }
  }

  function stopAmbient() {
    if (ambSrc) {
      var oldSrc = ambSrc, oldGain = ambGain;
      ambSrc = null; ambGain = null;
      try {
        if (actx && oldGain) {
          var t0 = actx.currentTime;
          if (oldGain.gain.cancelScheduledValues) oldGain.gain.cancelScheduledValues(t0);
          oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value || 0.2), t0);
          oldGain.gain.linearRampToValueAtTime(0.0001, t0 + 0.25);
          oldSrc.stop(t0 + 0.28);
        } else {
          oldSrc.stop();
        }
      } catch (e) {}
    }
    if (fallbackAmb) {
      try { fallbackAmb.stop(); fallbackAmb.destroy(); } catch (e) {}
      fallbackAmb = null;
    }
  }

  function playEvent(name, pr) {
    if (mode === 'mute' || hidden) return;
    pr = pr || {};
    var a = ensure();
    var d = pr.delay || 0;
    var p = panX(pr.x);

    if (!a) {
      var rate = name === 'merge' ? MERGE_RATIOS[Math.min(MERGE_RATIOS.length - 1, pr.comboIdx || 0)] : 1;
      playInnerFallback(name, 0.72, rate);
      return;
    }

    if (name === 'select') {
      playBuffer(a, 'select', { vol: 0.42, rate: humanize(0.015), delay: d, pan: p, wet: 0.10 });
    } else if (name === 'tap') {
      playBuffer(a, 'tap', { vol: 0.50, rate: humanize(0.015), delay: d, pan: 0, wet: 0.10 });
    } else if (name === 'tab') {
      playBuffer(a, 'tab', { vol: 0.48, rate: 1.0, delay: d, pan: 0, wet: 0.12 });
    } else if (name === 'move') {
      playBuffer(a, 'move', { vol: 0.52, rate: humanize(0.025), delay: d, pan: p, wet: 0.08 });
    } else if (name === 'hit') {
      playBuffer(a, 'hit', { vol: 0.64, rate: humanize(0.03), delay: d, pan: p, wet: 0.08 });
    } else if (name === 'undo') {
      playBuffer(a, 'undo', { vol: 0.56, rate: 1.0, delay: d, pan: 0, wet: 0.16 });
    } else if (name === 'merge') {
      var ci = Math.max(0, Math.min(MERGE_RATIOS.length - 1, pr.comboIdx || 0));
      var r = MERGE_RATIOS[ci];
      var v = Math.min(0.96, 0.80 + ci * 0.025);
      playBuffer(a, 'merge', { vol: v, rate: r, delay: d, pan: p, wet: 0.24 + ci * 0.02 });
      if (ci >= 2) {
        playBuffer(a, 'merge', { vol: 0.22, rate: r * 0.5, delay: d + 0.012, pan: -p * 0.45, wet: 0.26 });
      }
      if (ci >= 4) {
        playBuffer(a, 'merge', { vol: 0.15, rate: r * 1.498, delay: d + 0.022, pan: p * 0.6, wet: 0.30 });
      }
    } else if (name === 'bounce') {
      var bi = Math.max(0, Math.min(BOUNCE_RATIOS.length - 1, pr.idx || 0));
      playBuffer(a, 'bounce', { vol: 0.66, rate: BOUNCE_RATIOS[bi], delay: d, pan: p, wet: 0.24 });
    } else if (name === 'flip') {
      playBuffer(a, 'flip', { vol: 0.58, rate: humanize(0.02), delay: d + 0.015, pan: p, wet: 0.10 });
    } else if (name === 'boost') {
      playBuffer(a, 'boost', { vol: 0.78, rate: 1.0, delay: d, pan: p, wet: 0.24 });
    } else if (name === 'portal') {
      playBuffer(a, 'portal', { vol: 0.78, rate: 1.0, delay: d, pan: p, panTo: panX(pr.toX), panDur: 0.30, wet: 0.28 });
    } else if (name === 'shockwave') {
      playBuffer(a, 'shockwave', { vol: 0.86, rate: 1.0, delay: d, pan: p, wet: 0.22 });
    } else if (name === 'shatter') {
      playBuffer(a, 'shatter', { vol: 0.74, rate: humanize(0.03), delay: d, pan: p, wet: 0.20 });
    } else if (name === 'thaw') {
      playBuffer(a, 'thaw', { vol: 0.78, rate: humanize(0.025), delay: d, pan: p, wet: 0.24 });
    } else if (name === 'decay') {
      playBuffer(a, 'decay', { vol: 0.74, rate: 1.0, delay: d, pan: p, wet: 0.22 });
    } else if (name === 'sticky') {
      playBuffer(a, 'sticky', { vol: 0.76, rate: humanize(0.03), delay: d, pan: p, wet: 0.10 });
    } else if (name === 'superchain') {
      playBuffer(a, 'superchain', { vol: 0.72, rate: 1.0, delay: d, pan: 0, wet: 0.28 });
    } else if (name === 'win') {
      playBuffer(a, 'win', { vol: 0.88, rate: 1.0, delay: d, pan: 0, wet: 0.30 });
    } else if (name === 'fail') {
      playBuffer(a, 'fail', { vol: 0.68, rate: 1.0, delay: d, pan: 0, wet: 0.24 });
    }
  }

  return {
    play: playEvent,
    unlock: function () {
      unlocked = true;
      var a = ensure();
      if (!hidden && mode === 'all' && (a || useFallback)) startAmbient();
    },
    setMode: function (m) {
      mode = (m === 'mute' || m === 'sfx') ? m : 'all';
      if (mode === 'all') { if (unlocked && !hidden) startAmbient(); }
      else stopAmbient();
    },
    getMode: function () { return mode; },
    cycleMode: function () {
      var next = mode === 'all' ? 'sfx' : (mode === 'sfx' ? 'mute' : 'all');
      this.setMode(next);
      return next;
    },
    isMuted: function () { return mode === 'mute'; },
    onHide: function () {
      hidden = true;
      stopAmbient();
      if (actx && actx.suspend) { try { actx.suspend(); } catch (e) {} }
    },
    onShow: function () {
      hidden = false;
      if (actx && unlocked && actx.resume) { try { actx.resume(); } catch (e) {} }
      if (unlocked && mode === 'all') startAmbient();
    },
    getStats: function () {
      return { decoded: decodedCount, plays: samplePlays, ambientOn: !!(ambSrc || fallbackAmb), fallback: useFallback };
    }
  };
}

module.exports = {
  AUDIO_KEYS: AUDIO_KEYS,
  createAudioBus: createAudioBus
};
