// 将 prototype/levels.js 与 prototype/audio-bank.js 内联同步进 prototype/index.html，
// 让 prototype/index.html 成为 100% 单文件自包含网页（无论双击、发手机、预览器打开都绝不因外链脚本黑屏）。
// 用法：node tools/sync-prototype.js

const fs = require('fs');
const path = require('path');

const PROTO = path.join(__dirname, '..', 'prototype');
const HTML_PATH = path.join(PROTO, 'index.html');
const PHYSICS_PATH = path.join(__dirname, '..', 'starter', 'src', 'game', 'physics.js');
const LEVELS_PATH = path.join(PROTO, 'levels.js');
const AUDIO_PATH = path.join(PROTO, 'audio-bank.js');
const INC_PATH = path.join(PROTO, 'incremental.js');

const physicsJs = fs.readFileSync(PHYSICS_PATH, 'utf8').replace(/<\/script>/gi, '<\\/script>');
const levelsJs = fs.readFileSync(LEVELS_PATH, 'utf8').replace(/<\/script>/gi, '<\\/script>');
const audioJs = fs.readFileSync(AUDIO_PATH, 'utf8').replace(/<\/script>/gi, '<\\/script>');
const incJs = fs.existsSync(INC_PATH) ? fs.readFileSync(INC_PATH, 'utf8').replace(/<\/script>/gi, '<\\/script>') : '';
let html = fs.readFileSync(HTML_PATH, 'utf8');

const phyRe = /<!-- INLINE_PHYSICS_START -->[\s\S]*?<!-- INLINE_PHYSICS_END -->/;
const lvlRe = /<!-- INLINE_LEVELS_START -->[\s\S]*?<!-- INLINE_LEVELS_END -->/;
const audRe = /<!-- INLINE_AUDIO_START -->[\s\S]*?<!-- INLINE_AUDIO_END -->/;
const incRe = /<!-- INLINE_INCREMENTAL_START -->[\s\S]*?<!-- INLINE_INCREMENTAL_END -->/;
if (!lvlRe.test(html) || !audRe.test(html)) {
  throw new Error('Missing INLINE_LEVELS / INLINE_AUDIO markers in prototype/index.html');
}

if (phyRe.test(html)) {
  html = html.replace(phyRe, () => `<!-- INLINE_PHYSICS_START --><script>\n${physicsJs}\n</script><!-- INLINE_PHYSICS_END -->`);
}
html = html.replace(lvlRe, () => `<!-- INLINE_LEVELS_START --><script>\n${levelsJs}\n</script><!-- INLINE_LEVELS_END -->`);
html = html.replace(audRe, () => `<!-- INLINE_AUDIO_START --><script>\n${audioJs}\n</script><!-- INLINE_AUDIO_END -->`);
if (incJs && incRe.test(html)) {
  html = html.replace(incRe, () => `<!-- INLINE_INCREMENTAL_START --><script>\n${incJs}\n</script><!-- INLINE_INCREMENTAL_END -->`);
}

const STARTER_LEVELS = path.join(__dirname, '..', 'starter', 'src', 'game', 'levels.js');
const starterMod = levelsJs.replace(/\}\)\([^\n]+\);?\s*$/, '})(typeof module !== "undefined" && module.exports ? module.exports : (typeof globalThis !== "undefined" ? globalThis : window));\n');
fs.writeFileSync(STARTER_LEVELS, starterMod, 'utf8');

const DOCS_DIR = path.join(__dirname, '..', 'docs');
const DOCS_AUDIO_DIR = path.join(DOCS_DIR, 'audio');
const PROTO_AUDIO_DIR = path.join(PROTO, 'audio');
const DOCS_ASSETS_DIR = path.join(DOCS_DIR, 'assets');
const PROTO_ASSETS_DIR = path.join(PROTO, 'assets');
fs.mkdirSync(DOCS_AUDIO_DIR, { recursive: true });
fs.mkdirSync(DOCS_ASSETS_DIR, { recursive: true });

// 线上 GitHub Pages 版（docs/）：把 20 个 MP3 拆到 docs/audio/ 后台异步加载，
// 并同步风格 1 深空拟真贴图（prototype/assets -> docs/assets）
let audioCopied = 0;
for (const name of fs.readdirSync(PROTO_AUDIO_DIR)) {
  if (!name.endsWith('.mp3')) continue;
  fs.copyFileSync(path.join(PROTO_AUDIO_DIR, name), path.join(DOCS_AUDIO_DIR, name));
  audioCopied++;
}
let assetsCopied = 0;
if (fs.existsSync(PROTO_ASSETS_DIR)) {
  for (const name of fs.readdirSync(PROTO_ASSETS_DIR)) {
    if (!/\.(png|jpg|jpeg|webp)$/i.test(name) || name.startsWith('raw_')) continue;
    fs.copyFileSync(path.join(PROTO_ASSETS_DIR, name), path.join(DOCS_ASSETS_DIR, name));
    assetsCopied++;
  }
}
const docsHtml = html.replace(
  audRe,
  '<!-- INLINE_AUDIO_START --><!-- online build loads audio/*.mp3 asynchronously --><!-- INLINE_AUDIO_END -->'
);
fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), docsHtml, 'utf8');

fs.writeFileSync(HTML_PATH, html, 'utf8');
console.log(
  `Synced prototype/index.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, offline single-file) + ` +
  `docs/index.html (${(Buffer.byteLength(docsHtml) / 1024).toFixed(1)} KB + ${audioCopied} MP3s + ${assetsCopied} sprites) & starter/src/game/levels.js`
);
