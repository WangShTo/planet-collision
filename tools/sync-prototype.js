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

const physicsJs = fs.readFileSync(PHYSICS_PATH, 'utf8').replace(/<\/script>/gi, '<\\/script>');
const levelsJs = fs.readFileSync(LEVELS_PATH, 'utf8').replace(/<\/script>/gi, '<\\/script>');
const audioJs = fs.readFileSync(AUDIO_PATH, 'utf8').replace(/<\/script>/gi, '<\\/script>');
let html = fs.readFileSync(HTML_PATH, 'utf8');

const phyRe = /<!-- INLINE_PHYSICS_START -->[\s\S]*?<!-- INLINE_PHYSICS_END -->/;
const lvlRe = /<!-- INLINE_LEVELS_START -->[\s\S]*?<!-- INLINE_LEVELS_END -->/;
const audRe = /<!-- INLINE_AUDIO_START -->[\s\S]*?<!-- INLINE_AUDIO_END -->/;
if (!lvlRe.test(html) || !audRe.test(html)) {
  throw new Error('Missing INLINE_LEVELS / INLINE_AUDIO markers in prototype/index.html');
}

if (phyRe.test(html)) {
  html = html.replace(phyRe, () => `<!-- INLINE_PHYSICS_START --><script>\n${physicsJs}\n</script><!-- INLINE_PHYSICS_END -->`);
}
html = html.replace(lvlRe, () => `<!-- INLINE_LEVELS_START --><script>\n${levelsJs}\n</script><!-- INLINE_LEVELS_END -->`);
html = html.replace(audRe, () => `<!-- INLINE_AUDIO_START --><script>\n${audioJs}\n</script><!-- INLINE_AUDIO_END -->`);

const STARTER_LEVELS = path.join(__dirname, '..', 'starter', 'src', 'game', 'levels.js');
const starterMod = levelsJs.replace(/\}\)\([^\n]+\);?\s*$/, '})(typeof module !== "undefined" && module.exports ? module.exports : (typeof globalThis !== "undefined" ? globalThis : window));\n');
fs.writeFileSync(STARTER_LEVELS, starterMod, 'utf8');

const DOCS_DIR = path.join(__dirname, '..', 'docs');
fs.mkdirSync(DOCS_DIR, { recursive: true });
fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), html, 'utf8');

fs.writeFileSync(HTML_PATH, html, 'utf8');
console.log(`Synced prototype/index.html + docs/index.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB) & starter/src/game/levels.js`);
