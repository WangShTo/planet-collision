// v0.6 深空拟真舰桥风格星球/Boss/陨石精灵烘焙脚本（零外部依赖，纯 Node zlib PNG）
// 用法：node tools/build-v06-assets.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname, '..', 'prototype', 'assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const tb = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0);
  return Buffer.concat([len, tb, data, crc]);
}
function writePng(filePath, w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  fs.writeFileSync(filePath, png);
  return png.length;
}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function smoothNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, seed, oct = 5) {
  let val = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    val += amp * smoothNoise(x * freq, y * freq, seed + i * 37);
    freq *= 2.04; amp *= 0.5;
  }
  return val;
}

function renderSphere(filename, radius, style, seed) {
  const pad = Math.ceil(radius * 0.38);
  const size = (radius + pad) * 2;
  const buf = Buffer.alloc(size * size * 4);
  const cx = size * 0.5, cy = size * 0.5;
  const lx = -0.58, ly = -0.46, lz = 0.67;

  const craters = [];
  if (style === 'moon' || style === 'crater_iron' || style === 'ice_moon') {
    const r = mulberry32(seed * 97 + 13);
    for (let i = 0; i < 16; i++) {
      craters.push({ u: (r() - 0.5) * 2.1, v: (r() - 0.5) * 1.7, r: 0.08 + r() * 0.16 });
    }
  }

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / radius;
      const dy = (py - cy) / radius;
      const d2 = dx * dx + dy * dy;
      const idx = (py * size + px) * 4;

      if (d2 > 1.0) {
        const dist = Math.sqrt(d2);
        if (dist < 1.35) {
          const t = 1 - (dist - 1.0) / 0.35;
          const g = t * t * t;
          const sunSide = Math.max(0, Math.min(1, (dx * lx + dy * ly) / dist * 0.55 + 0.55));
          let hr = 140, hg = 185, hb = 240, ha = 65 * sunSide;
          if (style === 'sun' || style === 'blue_star') {
            hr = style === 'sun' ? 255 : 155;
            hg = style === 'sun' ? 202 : 215;
            hb = style === 'sun' ? 112 : 255;
            ha = 225;
          } else if (style === 'blackhole' || style === 'boss_omega') {
            hr = 245; hg = 182; hb = 96; ha = 215 * (0.45 + 0.55 * Math.pow(t, 0.5));
          } else if (style === 'mars' || style === 'boss_rust' || style === 'boss_forge' || style === 'boss_eclipse') {
            hr = 235; hg = 128; hb = 70; ha = 95 * (0.35 + 0.65 * sunSide);
          } else if (style === 'earth' || style === 'ice' || style === 'ice_moon' || style === 'boss_cryo') {
            hr = 120; hg = 198; hb = 255; ha = 115 * sunSide;
          } else if (style === 'emerald' || style === 'boss_aurora') {
            hr = 95; hg = 218; hb = 185; ha = 105 * sunSide;
          } else if (style === 'quantum' || style === 'boss_quantum' || style === 'nebula_core') {
            hr = 165; hg = 142; hb = 248; ha = 110 * (0.4 + 0.6 * sunSide);
          } else if (style === 'gas' || style === 'amber_giant') {
            hr = 228; hg = 192; hb = 138; ha = 72 * sunSide;
          } else if (style === 'moon' || style === 'crater_iron') {
            hr = 188; hg = 204; hb = 225; ha = 42 * sunSide;
          }
          buf[idx] = hr; buf[idx+1] = hg; buf[idx+2] = hb; buf[idx+3] = Math.min(255, Math.floor(g * ha));
        }
        continue;
      }

      const dz = Math.sqrt(Math.max(0, 1.0 - d2));
      const lon = Math.atan2(dx, dz) * 1.45;
      const lat = Math.asin(Math.max(-1, Math.min(1, dy))) * 1.45;

      let r = 120, g = 120, b = 120;
      let er = 0, eg = 0, eb = 0, specBoost = 0;
      let rimR = 180, rimG = 205, rimB = 235, rimStr = 0.35;

      if (style === 'sun' || style === 'blue_star') {
        const gran = fbm(lon * 5.0, lat * 5.0, seed, 5);
        const flare = fbm(lon * 2.2 + gran * 0.65, lat * 2.2, seed + 33, 4);
        const limb = Math.pow(dz, 0.42);
        const hot = Math.min(1, gran * 0.52 + flare * 0.56);
        const edgeA = d2 > 0.94 ? Math.max(0, Math.min(1, (1.0 - Math.sqrt(d2)) / 0.03)) : 1.0;
        if (style === 'sun') {
          buf[idx] = 255;
          buf[idx+1] = Math.min(255, Math.floor((145 + hot * 105) * (0.72 + 0.28 * limb)));
          buf[idx+2] = Math.min(255, Math.floor((42 + hot * 155) * limb));
        } else {
          buf[idx] = Math.min(255, Math.floor((135 + hot * 120) * limb));
          buf[idx+1] = Math.min(255, Math.floor((198 + hot * 57) * (0.76 + 0.24 * limb)));
          buf[idx+2] = 255;
        }
        buf[idx+3] = Math.floor(edgeA * 255);
        continue;
      } else if (style === 'blackhole' || style === 'boss_omega') {
        // Interstellar Gargantua style photon ring + dark event horizon
        const d = Math.sqrt(d2);
        const swirl = fbm(lon * 3.5 + d * 4, lat * 3.5, seed, 4);
        const ringBand = Math.exp(-Math.pow((d - 0.88) / 0.09, 2));
        const innerDisk = Math.exp(-Math.pow(dy / 0.14, 2)) * Math.max(0, 1 - Math.abs(dx - 0.02) * 0.65);
        const glow = Math.min(1.2, ringBand * (0.85 + swirl * 0.4) + (style === 'boss_omega' ? innerDisk * 0.85 : innerDisk * 0.55));
        const edgeA = d2 > 0.94 ? Math.max(0, Math.min(1, (1.0 - d) / 0.03)) : 1.0;
        buf[idx] = Math.min(255, Math.floor(8 + glow * 245));
        buf[idx+1] = Math.min(255, Math.floor(10 + glow * 178));
        buf[idx+2] = Math.min(255, Math.floor(18 + glow * 92 + (style === 'boss_omega' ? ringBand * 45 : 0)));
        buf[idx+3] = Math.floor(edgeA * 255);
        continue;
      } else if (style === 'moon' || style === 'crater_iron') {
        let h = fbm(lon * 2.8 + 3.0, lat * 2.8 + 1.5, seed, 5);
        for (let i = 0; i < craters.length; i++) {
          const c = craters[i];
          const cd = Math.hypot(lon - c.u, lat - c.v) / c.r;
          if (cd < 0.85) h -= (1 - cd / 0.85) * 0.22;
          else if (cd < 1.15) h += Math.sin((cd - 0.85) / 0.3 * Math.PI) * 0.11;
        }
        const v = Math.max(0.26, Math.min(1.0, 0.50 + (h - 0.48) * 0.92));
        if (style === 'moon') {
          r = 204 * v; g = 212 * v; b = 224 * v;
          rimR = 188; rimG = 210; rimB = 238; rimStr = 0.30;
        } else {
          // I-2 Cracked Iron Asteroid Ring Boss
          const vein = Math.abs(fbm(lon * 4.5, lat * 4.5, seed + 17, 4) - 0.5);
          r = 148 * v; g = 136 * v; b = 128 * v;
          if (vein < 0.035) { const gv = 1 - vein / 0.035; er = 230 * gv; eg = 165 * gv; eb = 72 * gv; }
          rimR = 220; rimG = 186; rimB = 142; rimStr = 0.40;
        }
      } else if (style === 'mars' || style === 'boss_rust') {
        const h = fbm(lon * 2.5 + 1.2, lat * 2.5 + 3.0, seed, 5);
        const ridge = fbm(lon * 6.0, lat * 6.0, seed + 55, 3);
        const ice = Math.abs(dy) > (0.80 + (h - 0.5) * 0.14);
        if (ice && style === 'mars') { r = 230; g = 226; b = 218; }
        else {
          const m = Math.max(0, Math.min(1, h * 0.82 + ridge * 0.28));
          r = 118 + m * 116; g = 50 + m * 72; b = 32 + m * 36;
          if (style === 'boss_rust') {
            const cr = Math.abs(fbm(lon * 4.0 + 2, lat * 4.0, seed + 71, 4) - 0.5);
            if (cr < 0.038) { const g2 = Math.pow(1 - cr / 0.038, 1.8); er = 255 * g2; eg = 118 * g2; eb = 36 * g2; }
          }
        }
        rimR = 238; rimG = 148; rimB = 92; rimStr = 0.45;
      } else if (style === 'earth') {
        const cont = fbm(lon * 2.1 + 2.4, lat * 2.1 + 1.7, seed, 5);
        const warp = fbm(lon * 2.0, lat * 2.0, seed + 9, 2) * 0.85;
        const clouds = fbm(lon * 3.1 + 8.5 + warp, lat * 3.8 + 4.1, seed + 19, 4);
        if (cont > 0.53) {
          const elev = (cont - 0.53) / 0.47;
          r = 50 + elev * 108; g = 92 + elev * 74; b = 60 + elev * 42;
        } else {
          const depth = cont / 0.53;
          r = 14 + depth * 30; g = 54 + depth * 72; b = 114 + depth * 82;
          specBoost = 0.36;
        }
        if (Math.abs(dy) > 0.82) { r = 228; g = 238; b = 248; specBoost = 0; }
        const cl = Math.max(0, Math.min(0.92, (clouds - 0.51) * 3.3));
        r = r * (1 - cl) + 240 * cl; g = g * (1 - cl) + 246 * cl; b = b * (1 - cl) + 254 * cl;
        rimR = 112; rimG = 192; rimB = 255; rimStr = 0.68;
      } else if (style === 'gas' || style === 'amber_giant') {
        const turb = fbm(lon * 2.2, lat * 5.2, seed, 4) * 0.28;
        const band = Math.sin((lat + turb) * 11.5) * 0.5 + 0.5;
        const band2 = Math.cos((lat * 1.7 - turb * 1.4) * 6.5) * 0.5 + 0.5;
        const storm = fbm(lon * 4.5, lat * 9.0, seed + 77, 3);
        const t = band * 0.55 + band2 * 0.30 + storm * 0.15;
        if (style === 'gas') { r = 132 + t * 108; g = 94 + t * 94; b = 62 + t * 70; }
        else { r = 165 + t * 88; g = 104 + t * 90; b = 45 + t * 55; }
        rimR = 238; rimG = 202; rimB = 148; rimStr = 0.40;
      } else if (style === 'ice' || style === 'ice_moon' || style === 'boss_cryo') {
        const h = fbm(lon * 3.2 + 2.0, lat * 3.2 + 1.1, seed, 5);
        const crack = Math.abs(fbm(lon * 5.2 + 4.1, lat * 5.2, seed + 29, 4) - 0.5);
        const v = 0.55 + h * 0.45;
        r = 152 * v; g = 202 * v; b = 236 * v;
        specBoost = 0.42;
        if (crack < 0.045) {
          const cg = 1 - crack / 0.045;
          if (style === 'boss_cryo') { er = 95 * cg; eg = 205 * cg; eb = 255 * cg; }
          else { r -= 55 * cg; g -= 25 * cg; b += 15 * cg; }
        }
        if (style === 'boss_cryo' && (Math.abs(lat) < 0.16 || Math.abs(Math.abs(lon) - 0.4) < 0.08)) {
          r = 180; g = 208; b = 228; specBoost = 0.65;
        }
        rimR = 145; rimG = 220; rimB = 255; rimStr = 0.62;
      } else if (style === 'emerald' || style === 'boss_aurora') {
        const turb = fbm(lon * 2.4, lat * 4.8, seed, 4) * 0.32;
        const band = Math.sin((lat + turb) * 9.5) * 0.5 + 0.5;
        const storm = fbm(lon * 4.0, lat * 7.5, seed + 61, 4);
        const t = band * 0.6 + storm * 0.4;
        r = 36 + t * 88; g = 112 + t * 116; b = 108 + t * 102;
        if (style === 'boss_aurora' && Math.abs(dy) < 0.18) {
          const eg2 = Math.max(0, 1 - Math.abs(dy) / 0.18) * storm;
          er = 70 * eg2; eg = 225 * eg2; eb = 195 * eg2;
        }
        rimR = 105; rimG = 228; rimB = 198; rimStr = 0.55;
      } else if (style === 'quantum' || style === 'boss_quantum' || style === 'nebula_core') {
        const h = fbm(lon * 3.0 + 1.4, lat * 3.0 + 2.2, seed, 5);
        const facet = smoothNoise(lon * 8.5, lat * 8.5, seed + 47);
        const crack = Math.abs(fbm(lon * 4.6, lat * 4.6, seed + 93, 4) - 0.5);
        const t = h * 0.65 + facet * 0.35;
        r = 72 + t * 98; g = 66 + t * 92; b = 145 + t * 95;
        specBoost = 0.52;
        if (crack < 0.042) {
          const qg = Math.pow(1 - crack / 0.042, 1.6);
          er = 195 * qg; eg = 165 * qg; eb = 255 * qg;
        }
        rimR = 175; rimG = 158; rimB = 255; rimStr = 0.60;
      } else if (style === 'boss_forge' || style === 'boss_eclipse') {
        const base = fbm(lon * 2.4 + 0.8, lat * 2.4 + 1.5, seed, 5);
        const crack = Math.abs(fbm(lon * 4.2 + 5.1, lat * 4.2 + 2.3, seed + 41, 4) - 0.5);
        const panel = smoothNoise(lon * 11.0, lat * 11.0, seed + 88);
        const armor = (Math.abs(lat) < 0.21) || (Math.abs(Math.abs(lat) - 0.54) < 0.075);
        if (armor && crack > 0.052) {
          const p = 0.50 + panel * 0.34;
          r = 82 * p; g = 94 * p; b = 112 * p; specBoost = 0.48;
        } else {
          const bt = 0.34 + base * 0.56;
          r = (style === 'boss_eclipse' ? 54 : 70) * bt;
          g = (style === 'boss_eclipse' ? 40 : 58) * bt;
          b = (style === 'boss_eclipse' ? 48 : 60) * bt;
        }
        const eyeD = Math.hypot(dx + 0.14, dy + 0.08);
        if (eyeD < 0.205) {
          if (eyeD >= 0.145) { r = 178; g = 142; b = 92; specBoost = 0.65; }
          else {
            const ec = 1 - eyeD / 0.145;
            er = 255; eg = (style === 'boss_eclipse' ? 88 : 165) + ec * 88; eb = (style === 'boss_eclipse' ? 52 : 70) + ec * 135;
          }
        } else if (crack < 0.044) {
          const fg = Math.pow(1 - crack / 0.044, 2);
          er = 255 * fg; eg = (style === 'boss_eclipse' ? 76 : 132) * fg; eb = 38 * fg;
        }
        rimR = 232; rimG = style === 'boss_eclipse' ? 115 : 168; rimB = style === 'boss_eclipse' ? 86 : 118; rimStr = 0.54;
      }

      const ndotl = dx * lx + dy * ly + dz * lz;
      const diff = Math.pow(Math.max(0, ndotl), 0.85);
      const ambient = style.startsWith('boss_') ? 0.14 : 0.13;
      const fresnel = Math.pow(1 - dz, 2.5);
      const rimF = fresnel * rimStr * (0.25 + 0.75 * Math.max(0, Math.min(1, ndotl + 0.35)));
      const hx = lx, hy = ly, hz = lz + 1.0;
      const hlen = Math.hypot(hx, hy, hz);
      const ndoth = Math.max(0, (dx * hx + dy * hy + dz * hz) / hlen);
      const spec = specBoost * Math.pow(ndoth, 28) * 185;
      const lit = ambient + diff * 1.08;

      const edgeA = d2 > 0.94 ? Math.max(0, Math.min(1, (1.0 - Math.sqrt(d2)) / 0.03)) : 1.0;
      buf[idx] = Math.max(0, Math.min(255, Math.floor(r * lit + rimR * rimF + er + spec)));
      buf[idx+1] = Math.max(0, Math.min(255, Math.floor(g * lit + rimG * rimF + eg + spec)));
      buf[idx+2] = Math.max(0, Math.min(255, Math.floor(b * lit + rimB * rimF + eb + spec)));
      buf[idx+3] = Math.floor(edgeA * 255);
    }
  }
  const bytes = writePng(path.join(OUT_DIR, filename), size, size, buf);
  return { filename, size, bytes };
}

function renderAsteroidSprite(filename, radius, seed, cracked) {
  const pad = Math.ceil(radius * 0.24);
  const size = (radius + pad) * 2;
  const buf = Buffer.alloc(size * size * 4);
  const cx = size * 0.5, cy = size * 0.5;
  const lx = -0.58, ly = -0.52, lz = 0.62;
  const crRng = mulberry32(seed * 73 + 7);
  const craters = [];
  for (let i = 0; i < 11; i++) {
    craters.push({ u: (crRng() - 0.5) * 1.25, v: (crRng() - 0.5) * 1.25, r: 0.12 + crRng() * 0.16 });
  }
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / radius;
      const dy = (py - cy) / radius;
      const ang = Math.atan2(dy, dx);
      const shape = 0.85 + 0.14 * Math.sin(ang * 3 + seed) + 0.08 * Math.cos(ang * 5 - seed * 2) + 0.05 * smoothNoise(dx * 3.5 + 5, dy * 3.5 + 5, seed);
      const dist = Math.hypot(dx, dy) / shape;
      if (dist > 1.0) continue;
      const idx = (py * size + px) * 4;
      const dz = Math.sqrt(Math.max(0, 1.0 - dist * dist));
      let h = fbm(dx * 3.8 + 4, dy * 3.8 + 2, seed + 11, 5);
      for (const c of craters) {
        const cd = Math.hypot(dx - c.u, dy - c.v) / c.r;
        if (cd < 0.85) h -= (1 - cd / 0.85) * 0.30;
        else if (cd < 1.15) h += Math.sin((cd - 0.85) / 0.3 * Math.PI) * 0.14;
      }
      const ndotl = Math.max(0, dx * lx + dy * ly + dz * lz);
      const lit = 0.24 + Math.pow(ndotl, 0.78) * 1.08;
      const tone = Math.max(0.28, Math.min(1.0, 0.52 + (h - 0.45) * 0.95));
      const edgeA = dist > 0.93 ? Math.max(0, (1 - dist) / 0.07) : 1.0;
      let rr = 142 * tone * lit, gg = 150 * tone * lit, bb = 164 * tone * lit;
      if (cracked) {
        // 炽热矿裂纹（一眼识别“可震碎的裂纹矿岩”）
        const f1 = Math.abs(dx * 0.85 - dy * 0.55 + (fbm(dx * 5, dy * 5, seed + 41, 3) - 0.5) * 0.28);
        const f2 = Math.abs(dx * 0.45 + dy * 0.92 + (fbm(dx * 5 + 9, dy * 5 + 2, seed + 53, 3) - 0.5) * 0.26);
        const f = Math.min(f1, f2);
        if (f < 0.095 && dist < 0.88) {
          const glow = Math.pow(1 - f / 0.095, 1.5);
          rr = rr * (1 - glow) + 255 * glow;
          gg = gg * (1 - glow) + 188 * glow;
          bb = bb * (1 - glow) + 86 * glow;
        }
      }
      buf[idx]   = Math.min(255, Math.floor(rr));
      buf[idx+1] = Math.min(255, Math.floor(gg));
      buf[idx+2] = Math.min(255, Math.floor(bb));
      buf[idx+3] = Math.floor(edgeA * 255);
    }
  }
  const bytes = writePng(path.join(OUT_DIR, filename), size, size, buf);
  return { filename, size, bytes };
}

const results = [];
// 12-tier HD realistic board planets (2 -> 4096, 2x supersampled)
const tiers = [
  ['p_2.png',    58, 'moon',        11],
  ['p_4.png',    60, 'mars',        22],
  ['p_8.png',    62, 'earth',       33],
  ['p_16.png',   62, 'gas',         44],
  ['p_32.png',   64, 'sun',         55],
  ['p_64.png',   64, 'emerald',     66],
  ['p_128.png',  64, 'ice',         77],
  ['p_256.png',  66, 'amber_giant', 88],
  ['p_512.png',  66, 'blue_star',   99],
  ['p_1024.png', 66, 'quantum',    111],
  ['p_2048.png', 68, 'boss_forge', 122],
  ['p_4096.png', 68, 'blackhole',  133],
];
for (const [f, r, s, seed] of tiers) results.push(renderSphere(f, r, s, seed));

// 9 distinct HD Galaxy Sector Boss Planets (3 Galaxies x 3 Worlds)
const bosses = [
  ['boss_0.png', 120, 'boss_rust',    201], // I-1 铁锈前哨
  ['boss_1.png', 120, 'crater_iron',  202], // I-2 碎岩矿环
  ['boss_2.png', 126, 'boss_forge',   203], // I-3 赫菲斯托斯熔核
  ['boss_3.png', 120, 'ice_moon',     204], // II-1 苍白冰卫星
  ['boss_4.png', 120, 'boss_aurora',  205], // II-2 极光虫洞带
  ['boss_5.png', 126, 'boss_cryo',    206], // II-3 零度天文台
  ['boss_6.png', 120, 'boss_eclipse', 207], // III-1 蚀日荒原
  ['boss_7.png', 124, 'boss_quantum', 208], // III-2 量子镜界
  ['boss_8.png', 128, 'boss_omega',   209], // III-3 视界母核 Ω
];
for (const [f, r, s, seed] of bosses) results.push(renderSphere(f, r, s, seed));

// Realistic HD cratered asteroid & cracked ore rock sprites
results.push(renderAsteroidSprite('rock_1.png', 56, 301, false));
results.push(renderAsteroidSprite('rock_2.png', 56, 309, false));
results.push(renderAsteroidSprite('rock_crack.png', 58, 317, true));

const totalKB = results.reduce((s, x) => s + x.bytes, 0) / 1024;
console.log(`Baked ${results.length} HD realistic space sprites -> ${totalKB.toFixed(1)} KB total`);
