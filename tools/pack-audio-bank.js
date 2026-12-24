// 将 prototype/audio/*.mp3 打包为 prototype/audio-bank.js（供双击 file:// 离线零延迟解码播放）
// 迁移微信小游戏时直接使用 prototype/audio/*.mp3，无需此脚本。
// 用法：node tools/pack-audio-bank.js

const fs = require('fs');
const path = require('path');

const AUDIO_DIR = path.join(__dirname, '..', 'prototype', 'audio');
const OUT_JS = path.join(__dirname, '..', 'prototype', 'audio-bank.js');

const KEYS = [
  'select', 'tap', 'tab', 'move', 'hit', 'undo',
  'merge', 'bounce', 'flip', 'boost', 'portal',
  'shockwave', 'shatter', 'thaw', 'decay', 'sticky',
  'superchain', 'win', 'fail', 'ambient'
];

const bank = {};
let totalRaw = 0;
for (const k of KEYS) {
  const p = path.join(AUDIO_DIR, `${k}.mp3`);
  if (!fs.existsSync(p)) throw new Error(`Missing audio file: ${p}`);
  const buf = fs.readFileSync(p);
  totalRaw += buf.length;
  bank[k] = buf.toString('base64');
}

const out =
  `// 自动生成：请勿手改；修改 prototype/audio/*.mp3 后运行 node tools/pack-audio-bank.js 更新\n` +
  `// 来源：Kenney Interface Sounds & Impact Sounds (CC0 1.0 Public Domain)\n` +
  `window.AUDIO_BANK = ${JSON.stringify(bank)};\n`;

fs.writeFileSync(OUT_JS, out, 'utf8');
console.log(`Packed ${KEYS.length} MP3s (${(totalRaw / 1024).toFixed(1)} KB raw) -> prototype/audio-bank.js (${(Buffer.byteLength(out) / 1024).toFixed(1)} KB)`);
