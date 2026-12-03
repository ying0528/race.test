// 以程式產生的 3D 家具模型。每件家具都依型錄的實際尺寸（cm）建模，再整體縮成公尺。
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { WOODS, FINISH, ksysLayout } from './catalog.js?v=20261203c';
import * as MT from './mats.js?v=20261203c';

function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function shade(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }
// ---------- 材質（實作在 mats.js） ----------
const PAINTED = new Set(['#F1EEE8', '#2E2F31', '#8D8D8A']);
export function M(kind, color = '#FFFFFF') {
  switch (kind) {
    case 'wood': return PAINTED.has(color.toUpperCase()) ? MT.flat(color, 0.42) : MT.wood(color);   // 白、黑、灰是烤漆，不顯示木紋
    case 'fabric': return MT.fabric(color, 4);
    case 'leather': return MT.leather(color);
    case 'marble': return MT.marble(color);
    case 'metal': return MT.metal(color, 0.32);
    case 'mirror': return MT.mirror();
    case 'ceramic': return MT.ceramic(color);
    case 'gloss': return MT.gloss(color);
    case 'glass': return MT.glass(color);
    case 'emit': return MT.emit(color);
    case 'leaf': return MT.flat(color, 0.6);
    default: return MT.flat(color, 0.62);
  }
}
// 手機上選的櫃體材質：'w#色碼' = 木紋、'p#色碼' = 烤漆
const cfin = (f) => (typeof f === 'string' && /^[wp]#/.test(f) ? [f[0], f.slice(1)] : null);
const hexOf = (f) => { const c = cfin(f); return c ? c[1] : f && f[0] === '#' ? f : WOODS[f] || WOODS.oak; };
const finish = (f) => { const c = cfin(f); if (c) return c[0] === 'w' ? M('wood', c[1]) : M('paint', c[1]); return f === 'marble' ? M('marble', '#EFEBE5') : f && f[0] === '#' ? M('paint', f) : M('wood', WOODS[f] || WOODS.oak); };
const CHROME = () => M('metal', '#D5D8DC'), STEEL = () => M('metal', '#AEB3B8'), DARK = () => M('paint', '#2B2C2E'), BRASS = () => M('metal', '#B8955A');

// ---------- 幾何小工具（單位 cm；x 寬、y 高、z 深，正面朝 +z） ----------
function box(g, w, h, d, m, x = 0, y = 0, z = 0, r = 0) {
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)) : new THREE.BoxGeometry(w, h, d);
  const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; g.add(me); return me;
}
function cyl(g, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 24) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; g.add(me); return me;
}
function legs4(g, w, d, h, m, inset = 4, t = 4, round = false) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - inset - t / 2), z = sz * (d / 2 - inset - t / 2);
    if (round) cyl(g, t / 2, t / 2.6, h, m, x, h / 2, z, 12); else box(g, t, h, t, m, x, h / 2, z);
  }
}

// ---------- 各類家具 ----------
const B = {};

B.sofa = (g, it, P) => {
  const { w, d, h, v } = it;
  const fab = v === 'leather' ? M('leather', P.fabric) : M('fabric', P.fabric);
  const leg = M('wood', WOODS[P.wood]);
  if (v === 'stool') { legs4(g, w, d, 12, leg, 5, 4, true); box(g, w, h - 12, d, fab, 0, 12 + (h - 12) / 2, 0, 6); return; }
  const isL = v === 'L' || v === 'Lr', dm = isL ? 95 : d, zo = -(d - dm) / 2;
  const arm = Math.max(12, Math.min(20, w * 0.09)), backD = 20;
  const s = new THREE.Group(); s.position.z = zo; g.add(s);
  legs4(s, w, dm, 9, leg, 5, 4.5, true);
  box(s, w, 22, dm, fab, 0, 9 + 11, 0, 3);
  box(s, w, h - 34, 14, fab, 0, 31 + (h - 34) / 2 - 3, -dm / 2 + 7, 4);
  for (const sx of [-1, 1]) box(s, arm, 50, dm, fab, sx * (w / 2 - arm / 2), 9 + 25, 0, 5);
  const inner = w - 2 * arm, n = Math.max(1, Math.round(inner / 72)), cw = inner / n;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    box(s, cw - 1, 15, dm - backD - 1, fab, x, 31 + 7, backD / 2, 5);
    const bc = box(s, cw - 2, h - 44, 16, fab, x, 44 + (h - 44) / 2 - 2, -dm / 2 + 14 + 9, 6); bc.rotation.x = -0.14;
  }
  const acc = M('fabric', P.accent);
  if (w > 140) { const c1 = box(s, 42, 42, 12, acc, -inner / 2 + 26, 62, -dm / 2 + 34, 5); c1.rotation.x = -0.3; c1.rotation.z = 0.08; }
  if (isL) {
    const cwid = 92, sx = v === 'L' ? 1 : -1, x = sx * (w / 2 - arm - cwid / 2), z = -d / 2 + dm + (d - dm) / 2;
    box(g, cwid, 22, d - dm, fab, x, 20, z, 3); box(g, cwid - 1, 15, d - dm - 1, fab, x, 38, z, 5);
  }
};

B.table = (g, it, P) => {
  const { w, d, v } = it, h = v === 'mirror' ? 75 : it.h;   // 含鏡梳妝台：桌面 75cm，其餘是鏡子
  const f = it.styled ? P.wood : it.color, top = finish(f);
  const leg = f === 'marble' ? BRASS() : f === 'black' ? DARK() : top;
  if (v === 'stoolseat') { legs4(g, w, d, h - 10, leg, 3, 3.5, true); box(g, w, 10, d, M('fabric', it.color || '#C8C2B6'), 0, h - 5, 0, 4); return; }
  if (v === 'fmirror') { box(g, w, h, 3, DARK(), 0, h / 2, 0).rotation.x = -0.12; box(g, w - 5, h - 5, 0.6, M('mirror'), 0, h / 2, 1.8).rotation.x = -0.12; return; }
  if (v === 'round') {
    const t = cyl(g, w / 2, w / 2, 4, top, 0, h - 2, 0, 48); t.scale.z = d / w;
    if (h > 62) { cyl(g, 5, 7, h - 6, leg, 0, (h - 6) / 2 + 2, 0); const b = cyl(g, w * 0.28, w * 0.3, 3, leg, 0, 1.5, 0, 36); b.scale.z = d / w; }
    else for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; cyl(g, 1.8, 1.4, h - 4, leg, Math.cos(a) * w * 0.32, (h - 4) / 2, Math.sin(a) * d * 0.32, 10); }
    return;
  }
  box(g, w, 4, d, top, 0, h - 2, 0, 0.6);
  legs4(g, w, d, h - 4, leg, 3, h > 60 ? 5 : 4);
  if (h < 50 && w > 60) box(g, w - 14, 2, d - 14, top, 0, 13, 0);
  if (it.cat === 'desk') { box(g, w * 0.32, 12, d - 12, top, w / 2 - w * 0.16 - 6, h - 10, 0); box(g, 10, 1, 1.5, STEEL(), w / 2 - w * 0.16 - 6, h - 10, d / 2 - 5.2); }
  if (it.cat === 'dresser' && w >= 70) { box(g, w * 0.3, 10, d - 8, top, -w * 0.3, h - 9, 0); box(g, w * 0.3, 10, d - 8, top, w * 0.3, h - 9, 0); }
  if (v === 'mirror') { const mh = it.h - h; box(g, w * 0.62, mh, 2.5, top, 0, h + mh / 2, -d / 2 + 2); box(g, w * 0.62 - 5, mh - 5, 0.6, M('mirror'), 0, h + mh / 2, -d / 2 + 3.5); }
};

const CELL = { tvcab: 30, chest: 40 };
B.cab = (g, it, P) => {
  const { w, d, h, v } = it;
  const f = it.styled ? (it.cat === 'ward' || it.cat === 'shoe' ? 'white' : P.wood) : it.color, fc = it.fin && it.color[0] === '#' ? it.color : null;
  const m = !fc ? finish(f) : it.fin === 'matte' ? MT.flat(fc, 0.5) : it.fin === 'stone' ? MT.marble(fc) : MT.wood(fc, it.fin === 'veneer' ? { rings: 16, gloss: 0.1, warp: 0.35, vert: true } : { rings: 10, warp: 0.8, vert: true });
  const tall = h >= 120, float = v === 'float';
  const lh = float ? 0 : tall ? 6 : (it.cat === 'shoe' || h > 70) ? 8 : 12;
  if (!float) { if (tall || lh <= 8) box(g, w - 6, lh, d - 8, DARK(), 0, lh / 2, -1); else legs4(g, w, d, lh, f === 'black' ? DARK() : m, 3, 3.5, true); }
  const bh = h - lh;
  box(g, w, bh, d - 2, m, 0, lh + bh / 2, -1);
  if (!tall) box(g, w + 1, 2, d + 0.5, m, 0, h - 1, 0);
  const hm = f === 'black' || fc === '#2E2F31' ? BRASS() : it.fin === 'veneer' || it.fin === 'stone' ? DARK() : STEEL();
  const cw = CELL[it.cat];   // 可伸縮的櫃子：每 cw 公分一格（30 公分一格、60 公分兩格…）
  if (v === 'drawer') {
    const rows = Math.max(2, Math.round(bh / 24)), rh = (bh - 3) / rows, cols = cw ? Math.max(1, Math.floor(w / cw)) : 1, cwd = (w - 1.6) / cols;
    for (let c = 0; c < cols; c++) { const x = -w / 2 + 0.8 + cwd * (c + 0.5);
      for (let i = 0; i < rows; i++) { const y = lh + 1 + rh * (i + 0.5); box(g, cwd - (cols > 1 ? 0.8 : 0), rh - 1, 2, m, x, y, d / 2 - 1); box(g, Math.min(16, cwd * 0.3), 1.2, 1.6, hm, x, y + rh * 0.2, d / 2 + 0.7); } }
    return;
  }
  const n = cw ? Math.max(1, Math.floor(w / cw)) : v === 'slide' ? Math.max(2, Math.round(w / 90)) : Math.max(1, Math.round(w / (tall ? 48 : 55))), dw = (w - 1) / n, ph = bh - (tall ? 1.5 : 3.5);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.5 + dw * (i + 0.5);
    const out = v === 'slide' && i % 2 ? 1.6 : 0; box(g, dw - 0.8, ph, 2 + out, m, x, lh + 0.8 + ph / 2, d / 2 - 1 + out / 2);
    if (it.fin === 'frame') { const y0 = lh + 0.8, fw = Math.min(8, dw * 0.16), zf = d / 2 + out + 0.2; for (const sx of [-1, 1]) box(g, fw, ph, 1, m, x + sx * (dw / 2 - 0.4 - fw / 2), y0 + ph / 2, zf); for (const yy of tall ? [fw / 2, ph * 0.42, ph - fw / 2] : [fw / 2, ph - fw / 2]) box(g, dw - 0.8, fw, 1, m, x, y0 + yy, zf); }
    const hx = n === 1 ? x + dw * 0.32 : x + (i % 2 ? -1 : 1) * (dw / 2 - 4);
    if (tall) box(g, 1.2, 22, 2, hm, hx, lh + bh * 0.48, d / 2 + 0.9 + out);
    else box(g, 1.2, 8, 1.6, hm, hx, lh + bh * 0.62, d / 2 + 0.7);
  }
};

B.shelf = (g, it, P) => {
  const { w, d, h } = it, m = finish(it.styled ? P.wood : it.color), t = 2.2;
  box(g, w, h, 1, m, 0, h / 2, -d / 2 + 0.5);
  for (const sx of [-1, 1]) box(g, t, h, d, m, sx * (w / 2 - t / 2), h / 2, 0);
  const n = Math.max(2, Math.round(h / 36)), gap = (h - t) / n, R = rnd(w * 31 + h);
  const cols = ['#B5654A', '#2F3E5C', '#E3DED4', '#7C8471', '#C8A464', '#5E6B7A', '#8E3B3B', '#F1EEE8', '#3C4047'];
  for (let i = 0; i <= n; i++) box(g, w - 2 * t, t, d - 1, m, 0, t / 2 + i * gap, 0.5);
  const nc = Math.max(1, Math.floor(w / 30)), cwid = (w - 2 * t) / nc;   // 每 30 公分一欄：30 公分一欄、60 公分兩欄…
  for (let c = 1; c < nc; c++) box(g, t, h - t, d - 1, m, -w / 2 + t + cwid * c, h / 2, 0.5);
  for (let c = 0; c < nc; c++) for (let i = 0; i < n; i++) {
    const cx0 = -w / 2 + t + cwid * c + (c ? t / 2 : 0), cx1 = -w / 2 + t + cwid * (c + 1) - (c < nc - 1 ? t / 2 : 0);
    let x = cx0 + 1.5; const y0 = t + i * gap, lim = cx1 - 1.5, fill = 0.45 + R() * 0.5;
    while (x < cx0 + (cx1 - cx0) * fill && x < lim - 2.5) {
      const bw = Math.min(lim - x, 2.5 + R() * 3.5), bh = Math.min(gap - t - 3, 18 + R() * 9);
      box(g, bw, bh, d * 0.62, M('paint', cols[Math.floor(R() * cols.length)]), x + bw / 2, y0 + bh / 2, -d * 0.08); x += bw + 0.3;
    }
  }
};

B.tv = (g, it) => {
  const { w, h } = it;
  box(g, w, h, 2.5, M('gloss', '#111214'), 0, h / 2, 0, 0.5);
  box(g, w - 2, h - 2, 0.3, M('gloss', '#07090C'), 0, h / 2, 1.35);
};

B.chair = (g, it, P) => {
  const { w, d, h, v } = it;
  const wood = finish(it.color && it.color[0] === '#' ? P.wood : it.color);
  const pad = M('fabric', it.styled ? P.fabric : (it.color && it.color[0] === '#' ? it.color : '#C8C2B6'));
  if (v === 'bench') { box(g, w, 4, d, wood, 0, h - 2, 0, 0.6); legs4(g, w, d, h - 4, wood, 6, 5); return; }
  const sh = v === 'bar' ? 72 : 45;
  legs4(g, w, d, sh - 2, wood, 1.5, 3.4, true);
  box(g, w, 4, d - 4, wood, 0, sh, 1, 1.2);
  if (v === 'bar') { box(g, w - 8, 1.5, 1.5, STEEL(), 0, 28, d / 2 - 4); }
  if (v === 'pad' || it.styled) box(g, w - 3, 4, d - 8, pad, 0, sh + 3.5, 1.5, 1.8);
  for (const sx of [-1, 1]) { const p = box(g, 3, h - sh, 3, wood, sx * (w / 2 - 3), sh + (h - sh) / 2, -d / 2 + 3.5); p.rotation.x = -0.08; }
  const br = box(g, w - 4, (h - sh) * 0.48, 2.4, v === 'pad' ? pad : wood, 0, h - (h - sh) * 0.27, -d / 2 + 2.4, 1); br.rotation.x = -0.08;
};

B.ochair = (g, it) => {
  const { w, h } = it, hc = it.color && it.color[0] === '#' ? it.color : '#2E2F31', fab = it.fin === 'leather' ? MT.leather(hc) : it.fin === 'mesh' ? MT.fabric(hc, 6, 'knit') : M('fabric', hc), dk = DARK(), st = STEEL();   // 網布／皮革／布面
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, s = box(g, w * 0.48, 2.5, 4, dk, Math.cos(a) * w * 0.24, 6, Math.sin(a) * w * 0.24); s.rotation.y = -a; cyl(g, 2.6, 2.6, 4, dk, Math.cos(a) * w * 0.47, 2.6, Math.sin(a) * w * 0.47, 10).rotation.z = Math.PI / 2; }
  const sy = Math.min(46, h * 0.5);   // 椅座中心高度：矮的兒童椅跟著降低
  cyl(g, 2.4, 2.4, sy - 10, st, 0, 7 + (sy - 10) / 2, 0, 12);
  box(g, w * 0.82, 8, w * 0.8, fab, 0, sy, 2, 3.5);
  const bh = h - sy - 9, sz = 2 - w * 0.4 + 2.5;   // sz = 椅座後緣內側
  const b = box(g, w * 0.74, bh, 6, fab, 0, sy + 9 + bh / 2, sz - 1.5, 3); b.rotation.x = -0.1;
  box(g, 5, 16, 5, dk, 0, sy + 5, sz);
  if (w >= 56) for (const sx of [-1, 1]) { box(g, 3, 20, 3, dk, sx * (w * 0.41 - 2.5), sy + 10, 0); box(g, 5, 2.5, 26, dk, sx * (w * 0.41 - 2.5), sy + 21, 2, 1); }
};

B.bed = (g, it, P) => {
  const { w, d, h, v } = it;
  const fw = finish(P.wood), soft = v === 'soft';
  const linen = M('fabric', '#F2EFE9'), duvet = M('fabric', it.styled ? '#E9E5DD' : it.color || '#E3DED4'), thr = M('fabric', it.styled ? P.accent : shade(it.color || '#B9B4AA', 0.7));
  const deck = (y0) => {
    box(g, w, 10, d, soft ? M('fabric', it.color) : fw, 0, y0 + 5, 0, 1);
    const mw = w - 8, md = d - 12;
    box(g, mw, 22, md, linen, 0, y0 + 10 + 11, 3, 5);
    box(g, mw + 2, 7, md * 0.66, duvet, 0, y0 + 30, 3 + md * 0.17 + 1, 3);
    box(g, mw + 3, 2.5, 46, thr, 0, y0 + 33.2, 3 + md / 2 - 30, 1);
    const np = w >= 140 ? 2 : 1;
    for (let i = 0; i < np; i++) { const p = box(g, np === 2 ? mw / 2 - 8 : mw - 22, 13, 40, linen, np === 2 ? (i ? 1 : -1) * mw / 4 : 0, y0 + 37, -md / 2 + 26, 5.5); p.rotation.x = 0.22; }
  };
  if (v === 'bunk') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 6, h, 6, fw, sx * (w / 2 - 3), h / 2, sz * (d / 2 - 3));
    deck(18); deck(108);
    for (const y of [150, 162]) { box(g, 3, 3, d - 12, fw, w / 2 - 2, y, 0); box(g, 3, 3, d - 12, fw, -w / 2 + 2, y, 0); }
    for (let i = 0; i < 4; i++) box(g, 36, 3, 3, fw, w / 2 - 22, 30 + i * 26, d / 2 - 2);
    return;
  }
  legs4(g, w, d, 18, DARK(), 6, 5);
  deck(18);
  box(g, w + 2, h, soft ? 12 : 6, soft ? M('fabric', it.color) : fw, 0, h / 2, -d / 2 + (soft ? 6 : 3), soft ? 5 : 0.6);
};

B.rug = (g, it) => {
  const { w, d, v } = it, m = M('fabric', it.color || '#D8D2C6'), m2 = M('fabric', shade(it.color || '#D8D2C6', 0.86));
  if (v === 'round') { cyl(g, w / 2, w / 2, 1, m, 0, 0.5, 0, 48).castShadow = false; cyl(g, w / 2 - 8, w / 2 - 8, 1.1, m2, 0, 0.56, 0, 48).castShadow = false; return; }
  box(g, w, 1, d, m, 0, 0.5, 0).castShadow = false;
  for (let i = 1; i < 6; i++) box(g, w - 16, 1.08, 1.6, m2, 0, 0.55, -d / 2 + (d * i) / 6).castShadow = false;
  box(g, 1.6, 1.08, d - 16, m2, -w / 2 + 12, 0.55, 0).castShadow = false; box(g, 1.6, 1.08, d - 16, m2, w / 2 - 12, 0.55, 0).castShadow = false;
};

B.lamp = (g, it, P) => {
  if (!it.v && it.cat === 'lamp' && P && P.sk) return styleLamp(g, it, P.sk);
  const { w, h, v } = it, shd = M('emit', it.color || '#F4EBDD'), mt = v === 'tripod' ? M('wood', WOODS.oak) : DARK();
  const sr = w / 2, sh = v === 'small' ? h * 0.42 : 28;
  if (v === 'tripod') for (let i = 0; i < 3; i++) { const a = i * 2.094, top = new THREE.Vector3(0, h - sh + 2, 0), dv = new THREE.Vector3(Math.cos(a) * w * 0.42, 0, Math.sin(a) * w * 0.42).sub(top), p = cyl(g, 1.3, 1.3, dv.length(), mt, 0, 0, 0, 8); p.position.copy(top).addScaledVector(dv, 0.5); p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); }
  else { cyl(g, sr * 0.75, sr * 0.8, 2, mt, 0, 1, 0); cyl(g, 1.1, 1.1, h - sh, mt, 0, (h - sh) / 2 + 1, 0, 10); }
  cyl(g, 1.1, 1.1, sh + 8, mt, 0, h - 1 - (sh + 8) / 2, 0, 10); cyl(g, sr * 0.72, sr * 0.72, 0.8, shd, 0, h - 0.6, 0, 28).castShadow = false; cyl(g, sr * 0.9, sr * 0.9, 0.6, shd, 0, h - sh * 0.75, 0, 28).castShadow = false;
  const s = new THREE.Mesh(new THREE.CylinderGeometry(sr * 0.72, sr, sh, 28, 1, true), shd); s.material.side = THREE.DoubleSide; s.position.y = h - sh / 2; g.add(s);
};

B.plant = (g, it) => {
  const { w, h } = it, R = rnd(w * 13 + h * 7);
  const ph = Math.min(40, h * 0.3), pr = Math.min(w * 0.32, 18);
  cyl(g, pr, pr * 0.72, ph, M('ceramic', ['#E7E2DA', '#C9B8A0', '#3C4047', '#F4F4F2'][Math.floor(R() * 4)]), 0, ph / 2, 0, 20);
  cyl(g, pr * 0.92, pr * 0.92, 1, M('paint', '#3A2E24'), 0, ph - 0.4, 0, 20);
  const tall = h > 120;
  if (tall) cyl(g, 1.6, 2.2, h * 0.5, M('paint', '#5A4632'), 0, ph + h * 0.25, 0, 8);
  const greens = ['#3F6B3B', '#4A7741', '#356034', '#588A4C'], n = tall ? 26 : 18, base = tall ? ph + h * 0.42 : ph;
  for (let i = 0; i < n; i++) {
    const r = w * (0.11 + R() * 0.1), a = R() * 6.28, rr = R() * (w / 2 - r) * 0.95;
    const me = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M('leaf', greens[Math.floor(R() * 4)]));
    me.position.set(Math.cos(a) * rr, base + r * 0.7 + R() * Math.max(4, h - base - r * 1.7), Math.sin(a) * rr); me.scale.set(1, 0.45 + R() * 0.3, 0.7 + R() * 0.3); me.rotation.set(R() * 1.2 - 0.6, R() * 6.28, R() * 1.2 - 0.6);
    me.castShadow = me.receiveShadow = true; g.add(me);
    const a0 = new THREE.Vector3(0, tall ? ph + h * 0.5 - 2 : ph - 1, 0), dv = me.position.clone().sub(a0), st = cyl(g, 0.45, 0.8, dv.length(), M('paint', tall ? '#5A4632' : '#4E6B3A'), 0, 0, 0, 5);
    st.position.copy(a0).addScaledVector(dv, 0.5); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); st.castShadow = false;
  }
};

// ---- 廚具 ----
const COUNTER = { quartz: () => M('marble', '#EDEBE7'), marble: () => MT.marble('#EFEBE5'), black: () => MT.marble('#2A2A2C'), steel: () => STEEL() };
function baseCab(g, w, d, h, f, counter = true, top = null, cw = 45) {
  const m = finish(f), ct = (COUNTER[top] || COUNTER.quartz)(), ch = counter ? 4 : 0, ph = 10, bh = h - ph - ch;
  box(g, w - 2, ph, d - 10, DARK(), 0, ph / 2, -3);
  box(g, w, bh, d - 4, m, 0, ph + bh / 2, -2);
  const n = cw === 45 ? Math.max(1, Math.round(w / 45)) : Math.max(1, Math.floor(w / cw)), dw = (w - 0.6) / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.3 + dw * (i + 0.5); box(g, dw - 0.7, bh - 1.4, 2, m, x, ph + bh / 2, d / 2 - 3); box(g, Math.min(dw - 8, 20), 1.1, 1.6, STEEL(), x, ph + bh - 5, d / 2 - 1.4); }
  if (counter) box(g, w, ch, d, ct, 0, h - ch / 2, 0, 0.5);
}
const kc = (it) => (COUNTER[it.fin] && it.color && it.color[0] === '#' ? it.color : it.styled ? 'white' : it.color);   // 廚房門板顏色（手機選的，整個廚房同步）
B.kcab = (g, it, P) => baseCab(g, it.w, it.d, it.h, kc(it), true, it.fin, 30);
B.cook = (g, it, P) => {
  const { w, d, h, v } = it; baseCab(g, w, d, h, kc(it), true, it.fin);
  const gw = Math.min(w - 8, 78), ih = typeof v === 'string';
  box(g, gw, 0.8, d - 16, M('gloss', '#0E0F11'), 0, h + 0.4, 0, 0.3);
  const n = ih ? +v.slice(2) : v || 2, pos = n === 1 ? [[0, 0]] : n === 2 ? [[-gw / 4, 0], [gw / 4, 0]] : n === 3 ? [[-gw / 3.4, 4], [gw / 3.4, 4], [0, -9]] : [[-gw / 4, 9], [gw / 4, 9], [-gw / 4, -11], [gw / 4, -11]];
  for (const [x, z] of pos) {
    if (ih) { const r = new THREE.Mesh(new THREE.RingGeometry(8, 8.6, 32), M('paint', '#8A8F95')); r.rotation.x = -Math.PI / 2; r.position.set(x, h + 0.86, z); g.add(r); }
    else { cyl(g, 5.5, 6.5, 1.6, M('paint', '#1C1D1F'), x, h + 1.4, z, 20); const t = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.7, 6, 20), M('paint', '#1C1D1F')); t.rotation.x = Math.PI / 2; t.position.set(x, h + 2.6, z); g.add(t); }
  }
  if (!ih) for (let i = 0; i < Math.min(n, 3); i++) cyl(g, 1.8, 1.8, 2, STEEL(), (i - (Math.min(n, 3) - 1) / 2) * 9, h + 1.6, d / 2 - 12, 12);
};
B.sink = (g, it) => {
  const { w, d, h, v } = it; baseCab(g, w, d, h, kc(it), true, it.fin, 30);
  const basins = v === 'double' ? [[-w / 4, w / 2 - 12], [w / 4, w / 2 - 12]] : [[0, Math.min(w - 16, 70)]];
  for (const [x, bw] of basins) { box(g, bw, 0.5, d - 22, STEEL(), x, h + 0.2, 2, 0.2); box(g, bw - 5, 0.5, d - 27, M('metal', '#7E848A'), x, h + 0.3, 2, 0.2); }
  cyl(g, 1.3, 1.5, 26, CHROME(), 0, h + 13, -d / 2 + 7, 12);
  const sp = cyl(g, 1.1, 1.1, 16, CHROME(), 0, h + 25, -d / 2 + 14, 10); sp.rotation.x = Math.PI / 2;
};
B.fridge = (g, it) => {
  const { w, d, h, v } = it, c = it.color || '#D9DBDD', m = new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.38 }), gap = M('paint', '#1A1B1D'), hd = STEEL();
  box(g, w, h, d - 3, m, 0, h / 2, -1.5, 1);
  const split = h > 150 ? h * 0.38 : h > 100 ? h * 0.7 : 0;
  const door = (x, y, ww, hh) => box(g, ww - 0.6, hh - 0.6, 3, m, x, y, d / 2 - 1.5, 0.8);
  if (v === 'side') { door(-w / 4, split + (h - split) / 2, w / 2, h - split); door(w / 4, split + (h - split) / 2, w / 2, h - split); door(0, split / 2, w, split); for (const sx of [-1, 1]) box(g, 1.4, (h - split) * 0.6, 2, hd, sx * 3, split + (h - split) / 2, d / 2 + 1); box(g, w * 0.5, 1.4, 2, hd, 0, split - 6, d / 2 + 1); }
  else if (split) { door(0, split + (h - split) / 2, w, h - split); door(0, split / 2, w, split); box(g, 1.4, (h - split) * 0.5, 2, hd, -w / 2 + 5, split + (h - split) / 2, d / 2 + 1); box(g, 1.4, split * 0.4, 2, hd, -w / 2 + 5, split * 0.62, d / 2 + 1); }
  else { door(0, h / 2, w, h); box(g, 1.4, h * 0.3, 2, hd, -w / 2 + 5, h * 0.6, d / 2 + 1); }
  box(g, w, 0.4, d - 3, gap, 0, 0.2, -1.5);
};
B.hood = (g, it) => {
  const { w, d, h, v } = it, st = it.color && it.color[0] === '#' && it.fin ? new THREE.MeshStandardMaterial({ color: it.color, metalness: 0.55, roughness: 0.35 }) : STEEL();
  if (v === 'T') { box(g, w, 6, d, st, 0, 3, 0, 0.6); box(g, 30, h - 6, 28, st, 0, 6 + (h - 6) / 2, -d / 2 + 15); }
  else { box(g, w, h * 0.45, d, st, 0, h * 0.225, 0, 0.6); box(g, w, h * 0.55, d * 0.6, M('paint', '#F1EEE8'), 0, h * 0.45 + h * 0.275, -d * 0.2); }
  box(g, w - 10, 0.5, d - 10, M('paint', '#3A3C40'), 0, -0.2, 0);
};
B.tower = (g, it) => {
  const { w, d, h, v } = it;
  if (v === 'dw') { baseCab(g, w, d, h, kc(it), true, it.fin); box(g, w - 1.5, h - 18, 1, STEEL(), 0, 10 + (h - 14) / 2, d / 2 - 1.6); return; }
  const m = finish(kc(it));
  box(g, w - 4, 8, d - 8, DARK(), 0, 4, -2); box(g, w, h - 8, d - 3, m, 0, 8 + (h - 8) / 2, -1.5);
  const ov = (y, hh) => { box(g, w - 6, hh, 2.5, M('gloss', '#101113'), 0, y, d / 2 - 1.75, 0.5); box(g, w - 16, 1.4, 2, STEEL(), 0, y + hh / 2 - 5, d / 2 + 0.4); };
  if (it.key === 'tower:0') {   // 可伸縮：烤箱＋微波固定在左邊 60 公分，其餘每 30 公分一扇高門
    const ow = Math.min(w, 60), ox = -w / 2 + ow / 2, rest = w - ow, nn = Math.floor(rest / 30), rw = nn ? rest / nn : 0;
    const ovx = (y, hh) => { box(g, ow - 6, hh, 2.5, M('gloss', '#101113'), ox, y, d / 2 - 1.75, 0.5); box(g, ow - 16, 1.4, 2, STEEL(), ox, y + hh / 2 - 5, d / 2 + 0.4); };
    ovx(105, 56); ovx(152, 34); box(g, ow - 1, 68, 2, m, ox, 8 + 35, d / 2 - 2); box(g, ow - 1, h - 174, 2, m, ox, h - (h - 172) / 2, d / 2 - 2);
    for (let i = 0; i < nn; i++) { const x = -w / 2 + ow + rw * (i + 0.5); box(g, rw - 0.8, h - 10, 2, m, x, 8 + (h - 8) / 2, d / 2 - 2); box(g, 1.2, 22, 2, STEEL(), x + (i % 2 ? -1 : 1) * (rw / 2 - 4), 8 + (h - 8) * 0.48, d / 2 + 0.2); }
  }
  else if (w <= 90 && h >= 150) { ov(105, 56); if (v === 2) ov(152, 34); box(g, w - 1, 68, 2, m, 0, 8 + 35, d / 2 - 2); box(g, w - 1, h - (v === 2 ? 174 : 138), 2, m, 0, h - (h - (v === 2 ? 172 : 136)) / 2, d / 2 - 2); }
  else { const n = Math.max(2, Math.round(w / 50)), dw = (w - 0.6) / n; for (let i = 0; i < n; i++) box(g, dw - 0.8, h - 10, 2, m, -w / 2 + 0.3 + dw * (i + 0.5), 8 + (h - 8) / 2, d / 2 - 2); }
};

// ---- 裝修櫃與牆上置物架（背面在 z = -d/2，貼牆；寬度可伸縮，門片數跟著變） ----
const BCOL = ['#C96F4A', '#3F5A54', '#E8E2D4', '#2F3E5C', '#D8B35A', '#8C8F94', '#B5673A', '#EFEAE0'];
// 化妝台＋開放更衣牆：左邊化妝台固定 100 寬（鏡子、懸空檯面、燈條），其餘是更衣區（吊衣桿、小層板、上方收納層板、下方抽屜櫃與開放格）
// 鏡子：用一張「柔和反射」的貼圖假裝映出房間（真的鏡面反射太耗效能），不會閃
let mirTex = null;
function mirrorMat() {
  if (!mirTex) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#E9ECEB'); gr.addColorStop(0.55, '#C9CFCF'); gr.addColorStop(1, '#AEB4B3'); x.fillStyle = gr; x.fillRect(0, 0, 128, 256);
    x.globalAlpha = 0.22; x.fillStyle = '#FFFFFF'; x.beginPath(); x.moveTo(20, 0); x.lineTo(60, 0); x.lineTo(10, 256); x.lineTo(-30, 256); x.fill(); x.beginPath(); x.moveTo(78, 0); x.lineTo(90, 0); x.lineTo(40, 256); x.lineTo(28, 256); x.fill();
    x.globalAlpha = 0.12; x.fillStyle = '#7C6A58'; x.fillRect(0, 170, 128, 86);
    mirTex = new THREE.CanvasTexture(c); mirTex.colorSpace = THREE.SRGBColorSpace; }
  return memoMat('mirror2', () => new THREE.MeshStandardMaterial({ map: mirTex, roughness: 0.12, metalness: 0.25, envMapIntensity: 1.4 }));
}
// 燈條打在背板上的光暈（往一個方向淡出的半透明光）
let glowTex = null;
function glowMat(op) {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128); glowTex = new THREE.CanvasTexture(c); }
  return memoMat('glow' + op, () => new THREE.MeshBasicMaterial({ color: '#FFC46E', map: glowTex, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}
function dressWall(g, it, b, D, W, dec) {
  const top = it.fin === 'walnut' ? MT.wood('#6B4A33', { rings: 14, warp: 0.4 }) : it.fin === 'white' ? MT.flat('#F1EEE8', 0.4) : MT.leather('#7A4A2E');
  const c = it.color && it.color[0] === '#' ? it.color : '#EFEBE3', m = c === '#D9C2A3' ? MT.wood(c, { rings: 16, warp: 0.35, vert: true, gloss: 0.1 }) : MT.flat(c, 0.5);
  const panel = MT.fabric('#E4DACA', 6), led = MT.emit('#FFD9A0'), blk = MT.metal('#1E1E20', 0.45), bronze = MT.metal('#8C8070', 0.35), groove = MT.flat('#3A3530', 0.8);
  const X0 = -W / 2, Z = -D / 2, L = (...a) => { const x = b(...a); x.castShadow = false; return x; };
  // 光暈：dir 1 往上淡出、-1 往下淡出；橫的(h)或直的(v)
  const glow = (x, y, z, w, h, op, rot = 0) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat(op)); q.position.set(x, y, Z + z); q.rotation.z = rot; q.castShadow = false; q.renderOrder = 2; g.add(q); };
  const VW = 104, vx = X0 + VW / 2, wx = X0 + VW, ww = W - VW, cx = wx + ww / 2;
  // ── 背板：整面淺色布紋板，左邊化妝區是鏡子
  b(W, 6, 1.5, m, 0, 0, 0); b(W, 222, 1.5, panel, 0, 6, 0);
  // ── 上方：層板（雙層線板）＋燈條＋向下的光暈
  b(W + 4, 5, 42, m, 0, 228, 0); b(W + 6, 3, 3, m, 0, 233, 41); b(W + 2, 2, 2, m, 0, 226, 40); b(W, 44, 1.5, MT.flat('#EDE9E2', 0.9), 0, 236, 0);
  L(W - 8, 0.6, 1.4, led, 0, 227.4, 37); glow(0, 196, 1.62, W - 8, 62, 0.28);
  // ── 化妝區：大鏡子＋細古銅框，三邊燈條
  const mw = 92, mh = 140, my = 82;
  b(mw + 6, mh + 6, 1.2, groove, vx, my - 3, 1.5);
  for (const sx of [-1, 1]) b(1.4, mh + 6, 2.2, bronze, vx + sx * (mw / 2 + 2.3), my - 3, 1.5);
  b(mw + 6, 1.4, 2.2, bronze, vx, my + mh + 1.6, 1.5);
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mirrorMat()); mir.position.set(vx, my + mh / 2, Z + 3.4); g.add(mir);   // 鏡面比背框前面 0.7cm，不會跟背框搶畫面而閃爍
  for (const sx of [-1, 1]) { L(0.8, mh + 4, 1.2, led, vx + sx * (mw / 2 + 4.2), my - 2, 1.6); glow(vx + sx * (mw / 2 + 12), my + mh / 2, 1.62, mh, 16, 0.22, sx * Math.PI / 2); }
  L(0.8, 222, 1.2, led, X0 + 0.8, 6, 1.6); L(0.8, 150, 1.2, led, wx - 0.4, 78, 1.6);
  // 化妝台：皮革檯面＋薄抽屜（指溝）＋底部燈條
  b(VW, 4, D - 6, top, vx, 74, 0); b(VW - 2, 13, D - 10, m, vx, 61, 1); b(VW - 4, 11.6, 1.6, m, vx, 61.6, D - 8.4); b(VW - 30, 0.8, 0.5, groove, vx, 70.8, D - 6.9);
  L(VW - 8, 0.6, 1.2, led, vx, 60.4, D - 14);
  // ── 更衣區：懸空抽屜櫃（下排抽屜、發光開放格、上排抽屜）
  const n = Math.max(2, Math.round(ww / 55)), dw = ww / n;
  b(ww - 12, 9, 38, groove, cx, 0, 2); L(ww - 16, 0.6, 1.2, led, cx, 8.4, 39);
  b(ww, 18, 44, m, cx, 9, 0); b(ww, 15, 44, m, cx, 57, 0); b(ww, 30, 2, MT.flat('#F4E9D6', 0.85), cx, 27, 0);
  for (const xx of [wx + 1, wx + ww - 1, cx]) b(2, 30, 44, m, xx, 27, 0);
  L(ww - 6, 0.6, 1.2, led, cx, 56.3, 41); glow(cx, 41.5, 2.1, ww - 4, 29, 0.3);
  for (const [y, h] of [[9, 18], [57, 15]]) for (let i = 0; i < n; i++) { const x = wx + dw * (i + 0.5); b(dw - 1, h - 1, 1.6, m, x, y + 0.5, 44); b(dw * 0.45, 0.8, 0.5, groove, x, y + h - 2.2, 45.6); }
  b(ww + 2, 4, 47, top, cx, 72, 0);
  // 背板直燈條＋小層板（古銅＋燈）
  L(0.8, 222, 1.2, led, X0 + W - 0.8, 6, 1.6);
  const sx0 = wx + 34;
  if (ww >= 150) for (const y of [128, 150]) { b(48, 1.6, 12, bronze, sx0, y, 1.5); b(48, 4, 0.8, bronze, sx0, y - 2.4, 13); L(44, 0.5, 1, led, sx0, y - 0.6, 6); glow(sx0, y - 12, 1.62, 50, 22, 0.3); }
  // 吊衣桿：從上方層板吊下來的黑色細桿
  const rx1 = wx + (ww >= 150 ? 68 : 12), rx2 = wx + ww - 8; b(rx2 - rx1, 2.2, 2.2, blk, (rx1 + rx2) / 2, 206, 22);
  for (const x of [rx1 + 3, (rx1 + rx2) / 2, rx2 - 3]) b(1.2, 20, 1.2, blk, x, 208, 22.5);
  if (!dec) return;
  // ── 擺飾
  const box2 = (x, y, z, w, h, d, col) => { b(w, h, d, MT.flat(col, 0.55), x, y, z); b(5, 5, 0.8, MT.leather('#3A2A20'), x, y + h * 0.55, z + d); };
  for (const x of [-W * 0.12, W * 0.2]) box2(x, 233, 4, 44, 22, 32, '#F1ECE2');   // 上方收納盒
  box2(cx - ww * 0.24, 29, 6, 40, 20, 30, '#F3EEE4'); box2(cx + ww * 0.24, 29, 6, 36, 18, 30, '#F3EEE4');   // 開放格收納盒
  const nc = Math.max(1, Math.min(3, Math.floor((rx2 - rx1 - 10) / 36)));
  for (let i = 0; i < nc; i++) { const x = rx1 + 22 + i * 36, kind = i % 3, sh = new THREE.Shape();   // 衣架＋衣服：洋裝、荷葉邊襯衫、外套
    const P = kind === 0 ? [[-8, 0], [8, 0], [11, -6], [10, -32], [14, -40], [17, -88], [-17, -88], [-14, -40], [-10, -32], [-11, -6]]
      : kind === 1 ? [[-9, 0], [9, 0], [20, -6], [27, -40], [21, -42], [17, -20], [17, -60], [-17, -60], [-17, -20], [-21, -42], [-27, -40], [-20, -6]]
      : [[-9, 0], [9, 0], [21, -7], [25, -58], [19, -59], [17, -24], [17, -70], [-17, -70], [-17, -24], [-19, -59], [-25, -58], [-21, -7]];
    P.forEach(([px, py], k) => (k ? sh.lineTo(px, py) : sh.moveTo(px, py)));
    const cloth = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelSize: 1.4, bevelThickness: 1.4, bevelSegments: 2 }), MT.fabric(['#E8DFCF', '#F6F1E8', '#EFE7D8'][kind], 5, kind === 1 ? 'boucle' : kind === 0 ? 'herring' : 'knit'));
    cloth.position.set(x, 201, Z + 21); cloth.castShadow = true; g.add(cloth);
    if (kind === 0) { b(1.2, 52, 0.6, MT.flat('#B9AE9C', 0.7), x, 148, 25.7); for (const yy of [170, 160]) for (const s2 of [-1, 1]) b(3, 2.4, 0.6, MT.flat('#F5F0E6', 0.4), x + s2 * 8, yy, 25.7); }
    if (kind === 1) for (let k = 0; k < 12; k++) { const r2 = new THREE.Mesh(new THREE.SphereGeometry(4.2, 10, 8), MT.fabric('#FBF8F2', 4, 'boucle')); r2.scale.z = 0.45; r2.position.set(x + ((k % 3) - 1) * 9 + (k % 2 ? 1.5 : -1.5), 192 - Math.floor(k / 3) * 12, Z + 26); g.add(r2); }   // 荷葉邊
    if (kind === 2) for (let k = 0; k < 4; k++) b(1.6, 1.6, 0.6, MT.metal('#C9A35A', 0.3), x - 2, 186 - k * 12, 25.8);
    const hg = new THREE.Mesh(new THREE.TorusGeometry(11, 0.8, 6, 24, Math.PI * 0.86), MT.wood('#8A5A3A')); hg.rotation.z = Math.PI * 0.07; hg.position.set(x, 200, Z + 22.5); g.add(hg); b(0.6, 8, 0.6, MT.metal('#B8B8B8'), x, 200.5, 22.2); }
  if (ww >= 150) {   // 層板上：香氛瓶＋折好的絲巾
    cyl(g, 3, 3, 9, MT.glass('#3A2A20'), sx0 + 12, 157, Z + 7, 12); for (let k = 0; k < 5; k++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 22, 4), MT.flat('#2A2420', 0.8)); st.position.set(sx0 + 12 + (k - 2) * 0.6, 172, Z + 7); st.rotation.z = (k - 2) * 0.09; g.add(st); }
    b(10, 1.5, 9, MT.fabric('#C9B79A', 5, 'herring'), sx0 - 12, 151.6, 3); b(5, 22, 1, MT.fabric('#A88E6E', 5, 'herring'), sx0 - 12, 128, 13.2);
  }
  // 化妝台上：項鍊架、首飾盒、圓環擺飾
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 24, 20, 1, false, -Math.PI / 2, Math.PI), MT.leather('#EDE6DA')); nk.position.set(vx - 32, 90, Z + 14); g.add(nk);
  const nl = new THREE.Mesh(new THREE.TorusGeometry(6, 0.25, 4, 24, Math.PI), MT.metal('#D8B970', 0.25)); nl.rotation.z = Math.PI; nl.position.set(vx - 32, 96, Z + 21.5); g.add(nl);
  b(22, 8, 14, MT.flat('#F2EDE4', 0.5), wx + 30, 76, 14); b(22, 3, 14.4, MT.leather('#8A5A3A'), wx + 30, 79, 13.8); b(18, 6, 12, MT.flat('#F2EDE4', 0.5), wx + 32, 84, 15);
  cyl(g, 1, 4, 18, MT.wood('#8A5A3A'), wx + 12, 85, Z + 18, 16); const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 0.7, 6, 32), MT.metal('#C9A35A', 0.25)); ring.position.set(wx + 6, 100, Z + 18); g.add(ring); b(14, 0.8, 0.8, MT.metal('#C9A35A', 0.25), wx + 13, 100, 17.6);
  // 更衣區檯面：手提包、帽子、鞋、蠟燭罐
  const bx = cx + ww * 0.12, bag = new THREE.Shape(); [[-13, 0], [13, 0], [10, 20], [-10, 20]].forEach(([px, py], k) => (k ? bag.lineTo(px, py) : bag.moveTo(px, py)));
  const bg = new THREE.Mesh(new THREE.ExtrudeGeometry(bag, { depth: 10, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 2 }), MT.leather('#EDE8DF')); bg.position.set(bx, 76, Z + 14); bg.castShadow = true; g.add(bg);
  b(26.5, 4, 11.6, MT.leather('#5A3A28'), bx, 76, 13.2); const hd = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.7, 6, 18, Math.PI), MT.leather('#5A3A28')); hd.position.set(bx, 96.5, Z + 19); g.add(hd);
  const hx = rx2 - 16; cyl(g, 15, 15, 0.8, MT.fabric('#D7C3A3', 5, 'knit'), hx, 96, Z + 22, 28); cyl(g, 8, 9, 10, MT.fabric('#D7C3A3', 5, 'knit'), hx, 101.5, Z + 22, 24); cyl(g, 9.1, 9.1, 2.4, MT.fabric('#F6F2EA', 4), hx, 98.2, Z + 22, 24);
  cyl(g, 1, 1, 16, MT.metal('#C9A35A', 0.3), hx, 84, Z + 22, 8); cyl(g, 6, 6, 1, MT.metal('#C9A35A', 0.3), hx, 76.5, Z + 22, 18);
  for (const s2 of [-1, 1]) { const sh2 = new THREE.Mesh(new THREE.CapsuleGeometry(3.6, 16, 4, 10), MT.leather('#E9D6C0')); sh2.rotation.x = Math.PI / 2; sh2.scale.y = 0.55; sh2.position.set(bx + 30 + s2 * 4.5, 78, Z + 26 + s2 * 2); g.add(sh2); }
  cyl(g, 6, 6, 9, MT.flat('#E8E2D6', 0.6), cx - ww * 0.12, 80.5, Z + 20, 18); cyl(g, 6.2, 6.2, 2.6, MT.leather('#8A5A3A'), cx - ww * 0.12, 82, Z + 20, 18);
  // ── 化妝椅：白色圓凳＋橘色弧形皮椅背，黑鐵框從地面一路圍上去
  const st = new THREE.Group(), seat = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 40, 32), MT.fabric('#EAE5DC', 4, 'knit')); seat.position.y = 22; st.add(seat);
  const cush = new THREE.Mesh(new THREE.CylinderGeometry(18.6, 19, 5, 32), MT.leather('#ECE7DE')); cush.position.y = 44; st.add(cush);
  const base = new THREE.Mesh(new THREE.TorusGeometry(22, 0.9, 6, 40), blk); base.rotation.x = Math.PI / 2; base.position.y = 1; st.add(base);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(23, 23, 9, 32, 1, true, -Math.PI * 0.38, Math.PI * 0.76), memoMat('stoolBack', () => { const q = MT.leather('#C2652F').clone(); q.side = THREE.DoubleSide; return q; })); band.position.y = 66; st.add(band);   // 椅背朝房間那一側
  for (const a2 of [-Math.PI * 0.38, Math.PI * 0.38]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.8, 70, 1.8), blk); leg.position.set(Math.sin(a2) * 22, 35, Math.cos(a2) * 22); st.add(leg); }
  st.traverse((q) => { if (q.isMesh) q.castShadow = true; }); st.position.set(vx + 4, 0, Z + 70); g.add(st);
}
function builtKit(g, it) {
  const D = it.d, c = it.color && it.color[0] === '#' ? it.color : '#D9C2A3', GL = it.fin === 'glass' || it.fin === 'frost', woodC = { '#D9C2A3': 1, '#C08A52': 1, '#7A5236': 1 }[c];
  const main = it.fin === 'matte' || (GL && !woodC) ? MT.flat(c, 0.5) : MT.wood(c, { rings: 16, warp: 0.35, vert: true, gloss: 0.1 }), pane = it.fin === 'frost' ? MT.frost() : MT.glass('#CFE3E6'); const inner = MT.flat('#8A8278', 0.9);
  const dark = c === '#2E2F31' || c === '#5A5E64', hm = dark ? BRASS() : DARK(), white = MT.flat('#F3F0EA', 0.5);
  // b：x 置中、y0 為底、z0 從背牆算起
  const b = (w, h, d, mat, x, y0, z0) => box(g, w, h, d, mat, x, y0 + h / 2, -D / 2 + z0 + d / 2);
  const door = (w, h, mat, x, y0, z0, hs = 0) => {
    if (GL) {   // 玻璃門：細框（門片原本的顏色）＋玻璃，玻璃後面是比較暗的櫃內
      const f = Math.min(4, w * 0.12), iw = w - 0.8 - 2 * f, ih = h - 0.8 - 2 * f; for (const s of [-1, 1]) b(f, h - 0.8, 2, mat, x + s * (w / 2 - 0.4 - f / 2), y0 + 0.4, z0); for (const yy of [y0 + 0.4, y0 + h - 0.4 - f]) b(w - 0.8, f, 2, mat, x, yy, z0);
      b(iw, ih, 0.3, inner, x, y0 + 0.4 + f, z0 + 0.1); b(iw, ih, 0.6, pane, x, y0 + 0.4 + f, z0 + 0.7).castShadow = false;
    } else b(w - 0.8, h - 0.8, 2, mat, x, y0 + 0.4, z0);
    if (hs) b(1.2, Math.min(60, h * 0.3), 1.6, hm, x + hs * (w / 2 - 5), y0 + h / 2 - Math.min(30, h * 0.15), z0 + 2); };
  const drawer = (w, h, mat, x, y0, z0) => { b(w - 0.8, h - 0.8, 2, mat, x, y0 + 0.4, z0); b(Math.min(20, w * 0.35), 1.2, 1.6, hm, x, y0 + h - 7, z0 + 2); };
  const books = (x, y0, z0, w, n = 8, s = 1) => { let p = x - w / 2 + 2; for (let i = 0; i < n && p < x + w / 2 - 4; i++) { const t = 2.5 + ((i * 7 + s * 3) % 4), h = 18 + ((i * 5 + s) % 9); b(t, h, 14, MT.flat(BCOL[(i + s) % 8], 0.7), p + t / 2, y0, z0 + 3); p += t + 0.4; } };
  const pot = (x, y0, z0) => { cyl(g, 5, 4, 9, MT.ceramic('#EEEAE2'), x, y0 + 4.5, -D / 2 + z0, 14); const l = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 10), MT.flat('#4F7A45', 0.8)); l.position.set(x, y0 + 15, -D / 2 + z0); l.scale.y = 1.2; l.castShadow = true; g.add(l); };
  return { D, main, white, hm, b, door, drawer, books, pot };
}
B.built = (g, it, P, o) => {
  const { w: W, h: H, v } = it, K = builtKit(g, it), { D, main, white, b, door, drawer, books, pot } = K, dec = o.decor !== false, fabric = MT.fabric('#B8AC98', 4);
  if (extraBuilt(g, it, K, P, dec)) return;
  if (v === 'dress') { dressWall(g, it, b, D, W, dec); return; }
  if (v === 'ward') { const n = Math.max(2, Math.round(W / 60)), dw = W / n; b(W, H, D - 2, main, 0, 0, 0); b(W - 4, 8, D - 6, DARK(), 0, 0, 0); for (let i = 0; i < n; i++) { const x = -W / 2 + dw * (i + 0.5); door(dw, H - 58, main, x, 8, D - 2, i % 2 ? -1 : 1); door(dw, 50, main, x, H - 50, D - 2); } return; }
  if (v === 'tvwall') { const R = W - 60, cx = 30, n = Math.max(2, Math.round(R / 80)), dw = R / n;
    b(R - 4, 210, 3, main, cx, 30, 0); b(60, H, D, white, -W / 2 + 30, 0, 0); door(60, H - 8, white, -W / 2 + 30, 8, D, 1);
    b(R, 34, D, white, cx, 26, 0); for (let i = 0; i < n; i++) door(dw, 34, white, cx - R / 2 + dw * (i + 0.5), 26, D); b(R, 4, 26, white, cx, 196, 0);
    { const tw = Math.min(138, R - 30); b(tw, 80, 4, MT.flat('#0C0D0F', 0.3), cx, 92, 3); mesh(g, new THREE.PlaneGeometry(tw - 3.6, 76.4), MT.gloss('#05070A'), cx, 132, -D / 2 + 7.15).userData.screen = true; }
    if (dec) { books(cx - R * 0.28, 200, 0, 60, 7); pot(cx + R * 0.33, 200, 13); } return; }   // 上面那行：內建電視，導覽時播影片
  if (v === 'entry') { const bw = Math.min(80, W * 0.4), cw = W - bw, cx = -W / 2 + cw / 2, bx = W / 2 - bw / 2, n = Math.max(1, Math.round(cw / 60)), dw = cw / n;
    b(cw, 78, D - 2, white, cx, 20, 0); b(cw, 40, D - 4, main, cx, 98, 0); b(cw - 4, 34, D - 6, MT.flat('#8A6B4A', 0.8), cx, 101, 3); b(cw, H - 138, D - 2, white, cx, 138, 0);
    for (let i = 0; i < n; i++) { const x = cx - cw / 2 + dw * (i + 0.5), hs = n === 1 ? 1 : i % 2 ? -1 : 1; door(dw, 78, white, x, 20, D - 2, hs); door(dw, H - 138, white, x, 138, D - 2, hs); }
    b(bw, 40, D - 2, main, bx, 0, 0); b(bw - 4, 6, D - 4, fabric, bx, 40, 1); b(bw, 150, 3, main, bx, 46, 0); for (let i = 0; i < 3; i++) b(3, 3, 8, DARK(), bx - bw * 0.28 + i * bw * 0.28, 160, 3);
    b(bw, H - 196, D - 2, white, bx, 196, 0); door(bw, H - 196, white, bx, 196, D - 2, -1); if (dec) pot(cx - cw * 0.25, 101, D - 12); return; }
  if (v === 'books') { const n = Math.max(2, Math.round(W / 60)), cw = (W - 2.5) / n, rows = 5, rh = (H - 78.5 - 2.5) / rows;
    b(W, H, 2, main, 0, 0, 0); for (let i = 0; i <= n; i++) b(2.5, H, D, main, -W / 2 + 1.25 + cw * i, 0, 0); b(W, 2.5, D, main, 0, 6, 0); for (let j = 0; j <= rows; j++) b(W, 2.5, D, main, 0, 76 + j * rh, 0); b(W - 4, 6, D - 3, DARK(), 0, 0, 0);
    for (let i = 0; i < n; i++) { const x = -W / 2 + 1.25 + cw * (i + 0.5); door(cw, 67.5, main, x, 8.5, D, i % 2 ? -1 : 1); if (dec) for (let j = 0; j < rows; j++) { const y = 78.5 + j * rh, k = (i * 3 + j * 5) % 7; if (k < 4) books(x - (k % 2 ? 6 : 0), y, 8, cw - 14, 9, i + j); else if (k === 4) pot(x, y, 18); else if (k === 5) b(Math.min(30, cw - 14), 16, 22, MT.flat('#B9B4A8', 0.6), x, y, 6); } } return; }
  if (v === 'pantry') { const n = Math.max(2, Math.round(W / 60)), dw = W / n, top = MT.marble('#EFEDE8');
    b(W, 86, D - 2, main, 0, 0, 0); b(W - 4, 8, D - 6, DARK(), 0, 0, 0); for (let i = 0; i < n; i++) { const x = -W / 2 + dw * (i + 0.5); drawer(dw, 26, main, x, 58.4, D - 2); drawer(dw, 48, main, x, 8.4, D - 2); }
    b(W + 2, 4, D, top, 0, 86, 0); b(W, 60, 3, MT.wood('#D9C2A3', { rings: 16, warp: 0.35, vert: true }), 0, 90, 0); for (const s of [-1, 1]) b(3, 60, D - 2, main, s * (W / 2 - 1.5), 90, 0);
    b(W, H - 150, 40, main, 0, 150, 0); for (let i = 0; i < n; i++) door(dw, H - 150, main, -W / 2 + dw * (i + 0.5), 150, 40, i % 2 ? -1 : 1);
    if (dec) { b(46, 30, 36, DARK(), -W * 0.27, 90, 12); b(22, 26, 22, MT.flat('#C9C9C7', 0.3), 0, 90, 18); pot(W * 0.3, 90, 30); } return; }
  if (v === 'bedwall') { const mid = W - 100, n = Math.max(2, Math.round(mid / 50)), dw = mid / n;
    for (const s of [-1, 1]) { b(50, H, D, main, s * (W / 2 - 25), 0, 0); door(50, H - 8, main, s * (W / 2 - 25), 8, D, -s); }
    b(mid, 44, D, main, 0, H - 44, 0); for (let i = 0; i < n; i++) door(dw, 44, main, -mid / 2 + dw * (i + 0.5), H - 44, D);
    b(mid, 120, 6, fabric, 0, 30, 0); for (let i = 1; i < n; i++) b(0.8, 120, 0.6, MT.flat('#9C927E', 0.8), -mid / 2 + dw * i, 30, 6); b(mid, 4, 18, main, 0, 150, 0); if (dec) { books(-mid * 0.28, 154, 0, 50, 6); pot(mid * 0.3, 154, 9); } return; }
  if (v === 'desk') { const n = Math.max(2, Math.round(W / 53)), dw = W / n;
    b(W, 4, D, main, 0, 72, 0); b(40, 72, D - 4, white, W / 2 - 20, 0, 0); for (let i = 0; i < 3; i++) drawer(40, 23.6, white, W / 2 - 20, 0.6 + i * 23.8, D - 4); b(3, 72, D - 4, main, -W / 2 + 1.5, 0, 0);
    b(W, 60, 35, white, 0, H - 60, 0); for (let i = 0; i < n; i++) door(dw, 60, white, -W / 2 + dw * (i + 0.5), H - 60, 35); b(W, 3, 24, main, 0, H - 100, 0); b(W, H - 136, 2, MT.flat('#DAD4C8', 0.8), 0, 76, 0);
    if (dec) { books(-W * 0.25, H - 97, 0, 60, 8, 2); pot(W * 0.3, H - 97, 12); } return; }
  // bench：臥榻＋側邊書櫃
  { const sw = 40, bw = W - sw, cx = -W / 2 + bw / 2, n = Math.max(1, Math.round(bw / 60)), dw = bw / n, sx = W / 2 - sw / 2, rows = 7, rh = (H - 2.5) / rows;
    b(bw, 40, D, main, cx, 0, 0); b(bw - 4, 8, 2, DARK(), cx, 0, D - 4); for (let i = 0; i < n; i++) drawer(dw, 30, main, cx - bw / 2 + dw * (i + 0.5), 8, D); b(bw - 4, 7, D - 2, fabric, cx, 40, 1);
    if (dec) for (const [x, col] of [[cx - bw / 2 + 22, '#3F5A54'], [cx - bw / 2 + 58, '#DDD3C2']]) { const p = b(34, 34, 10, MT.fabric(col, 3), x, 47, 2); p.rotation.x = -0.2; }
    b(sw, H, 2, main, sx, 0, 0); for (const s of [-1, 1]) b(2.5, H, 35, main, sx + s * (sw / 2 - 1.25), 0, 0); for (let j = 0; j <= rows; j++) b(sw, 2.5, 35, main, sx, j * rh, 0);
    if (dec) for (let j = 1; j < rows; j++) (j % 3 === 0 ? pot(sx, j * rh + 2.5, 18) : books(sx, j * rh + 2.5, 8, sw - 8, 6, j)); }
};
// ===== 牆中置物格（嵌在牆壁凹陷裡）＋ 牆上置物勾架 =====
function bookRow(g, x0, y, z, len, seed, cols, lean = 0) {   // 一排直立書：x0 起往右排 len 公分
  let x = x0, k = seed; while (x < x0 + len - 2) { const bw = 2 + ((k * 7) % 4) * 0.6, bh = 19 + ((k * 5) % 5) * 1.6, bd = 14 + (k % 3); box(g, bw, bh, bd, MT.flat(cols[k % cols.length], 0.75), x + bw / 2, y + bh / 2, z).rotation.z = lean * (k === seed ? 1 : 0); x += bw + 0.25; k++; }
}
function bookPile(g, x, y, z, n, cols, rot = 0) { let yy = y; for (let k = 0; k < n; k++) { const t = 2.4 + (k % 2) * 0.8, bw = 22 - k * 1.5, m = box(g, bw, t, 15 - k, MT.flat(cols[k % cols.length], 0.7), x + (k % 2 ? 0.8 : -0.6), yy + t / 2, z); m.rotation.y = rot + (k % 2 ? 0.06 : -0.04); yy += t; } return yy; }
function mokaPot(g, x, y, z, c = '#2A2A2C') {   // 八角摩卡壺：上壺、腰身、下壺＋把手、壺蓋鈕
  const m = MT.metal(c, 0.35), oct = (r1, r2, h, yy) => { const o = cyl(g, r1, r2, h, m, x, yy, z, 8); o.rotation.y = Math.PI / 8; return o; };
  oct(4.6, 3.4, 8, y + 4); oct(3.4, 4.2, 9, y + 12.5); cyl(g, 3.2, 3.2, 1, MT.flat('#1C1C1E', 0.5), x, y + 17.4, z, 16); cyl(g, 0.7, 0.7, 1.4, MT.flat('#1C1C1E', 0.5), x, y + 18.4, z, 8);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.8, 6, 12, Math.PI * 1.1), MT.flat('#1C1C1E', 0.5)); hd.position.set(x + 4.6, y + 12, z); hd.rotation.z = -Math.PI / 2; g.add(hd);
  const sp = cyl(g, 0.8, 1.2, 3, m, x - 4.2, y + 15.5, z, 8); sp.rotation.z = 0.7;
}
function woodHead(g, x, y, z) {   // 木雕頭像擺飾（抽象卵形＋細頸＋底座）
  const w = MT.wood('#8A5A3A', { rings: 10, gloss: 0.35 }); cyl(g, 4, 4.4, 2, w, x, y + 1, z, 20); cyl(g, 1.6, 2, 7, w, x, y + 5.5, z, 12);
  const hd = mesh(g, new THREE.SphereGeometry(7, 24, 18), w, x, y + 16, z); hd.scale.set(0.82, 1.25, 0.95); hd.rotation.z = -0.25;
}
function nicheShelf(g, it, P, dec) {
  // 寬、高跟著牆壁凹陷；三片深色木層板，背牆淡色；擺飾照參考照片（左右對調、換色）
  const { w: W, d: D, h: H } = it, c = it.color && it.color[0] === '#' ? it.color : '#5A3E2B', wd = MT.wood(c, { rings: 8, gloss: 0.25 }), back = MT.flat('#DCE0D2', 0.92), side = MT.flat('#F1EEE8', 0.92), Z0 = -D / 2;
  box(g, W, H, 1, back, 0, H / 2, Z0 + 0.5); for (const sx of [-1, 1]) box(g, 1, H, D, side, sx * (W / 2 - 0.5), H / 2, 0); box(g, W, 1, D, side, 0, H - 0.5, 0); box(g, W, 1, D, side, 0, 0.5, 0);
  const n = Math.max(2, Math.min(4, Math.round(H / 42))), gap = H / (n + 0.35), T = 4, ys = []; for (let i = 0; i < n; i++) { const y = gap * (i + 0.35); box(g, W - 2, T, D - 2, wd, 0, y + T / 2, 0); ys.push(y + T); }
  if (!dec) return;
  const zc = Z0 + 10, cols = ['#E9E3D6', '#2F3A44', '#C9B79A', '#7A3B27', '#F2EFE8', '#3F5A54'];
  // 由下往上：① 白色書一排＋香氛蠟燭＋木雕頭像　② 疊書＋摩卡壺　③ 上層一排書
  if (ys[0] != null) { bookRow(g, W / 2 - Math.min(26, W * 0.32) - 4, ys[0], zc, Math.min(26, W * 0.32), 3, ['#F2EFE8', '#E6E1D6', '#2F3A44', '#F2EFE8']); cyl(g, 3.6, 3.6, 7, MT.glass('#3A2A20'), W / 2 - Math.min(26, W * 0.32) - 10, ys[0] + 3.5, zc + 2, 16); if (W > 70) woodHead(g, -W / 2 + 16, ys[0], zc); }
  if (ys[1] != null) { const top = bookPile(g, -W * 0.12, ys[1], zc + 1, 3, ['#C9B79A', '#3F5A54', '#E9E3D6'], 0.12); mokaPot(g, W * 0.18, ys[1], zc, '#B8442E'); }
  if (ys[2] != null) bookRow(g, -W / 2 + 4, ys[2], zc, Math.min(W * 0.55, 46), 1, cols);
  if (ys[3] != null) { cyl(g, 5, 4, 12, MT.ceramic('#E6E1D6'), W * 0.2, ys[3] + 6, zc, 18); }
}
const physM = new Map(), phys = (key, o) => { if (!physM.has(key)) physM.set(key, new THREE.MeshPhysicalMaterial(o)); return physM.get(key); };
function lathe2(p, pts, m, x, y, z, seg = 40) { const o = mesh(p, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), m, x, y, z); o.castShadow = true; return o; }
function hookRack(g, it, P, dec) {
  // 掛勾置物架（精緻版）：烤漆層板＋L 型托架與螺絲、厚波浪板、車製原木掛勾；擺飾照參考照片（左右對調、換色）
  const { w: W, d: D } = it, c = it.color && it.color[0] === '#' ? it.color : '#F2EFE8', Z0 = -D / 2, top = 30;
  const lac = phys('lac' + c, { color: c, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.35 }), screw = MT.metal('#C9CCCF', 0.3), knobM = MT.wood('#D2AE84', { rings: 7, gloss: 0.4 });
  rbox(g, W, 2, D, lac, 0, top + 1, 0, 0.8, 4);
  for (const sx of [-0.3, 0.3]) { const bx = sx * W; rbox(g, 2.4, 13, 1.6, lac, bx, top - 6.5, Z0 + 0.8, 0.5); rbox(g, 2.4, 1.6, D - 3, lac, bx, top - 0.8, Z0 + (D - 3) / 2, 0.5); const br = new THREE.Shape(); br.moveTo(0, 0); br.lineTo(6, 0); br.quadraticCurveTo(1.2, -1.2, 0, -6); br.closePath(); const bm = mesh(g, new THREE.ExtrudeGeometry(br, { depth: 1.2, bevelEnabled: false }), lac, bx - 0.6, top - 1.6, Z0 + 1.6); bm.rotation.y = -Math.PI / 2; for (const yy of [top - 3, top - 10]) cyl(g, 0.45, 0.45, 0.4, screw, bx, yy, Z0 + 1.8, 12).rotation.x = Math.PI / 2; }
  const L = W * 0.94, A = 1.5, N = 6, sh = new THREE.Shape(); sh.moveTo(-L / 2, 9); for (let i = 0; i <= 120; i++) sh.lineTo(-L / 2 + L * i / 120, 9 + A * Math.sin(i / 120 * Math.PI * 2 * N)); for (let i = 120; i >= 0; i--) sh.lineTo(-L / 2 + L * i / 120, 1 + A * Math.sin(i / 120 * Math.PI * 2 * N));
  mesh(g, new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 3 }), lac, 0, top - 22, Z0 + 0.6);
  const nk = 5, hx = (k) => -L / 2 + L * (k + 0.5) / nk, hy = top - 17, hz = Z0 + 3;
  for (let k = 0; k < nk; k++) { const kn = lathe2(g, [[0, 0], [1.2, 0], [1.05, 1.2], [0.9, 2.6], [1.5, 3.4], [2.3, 4.6], [2.35, 5.6], [1.8, 6.6], [0, 6.9]], knobM, hx(k), hy, hz, 28); kn.rotation.x = Math.PI / 2; }
  if (!dec) return;
  const yT = top + 2, zc = Z0 + D / 2 + 0.5;
  // 翻頁鐘（鼠尾草綠烤漆）：圓角機身、兩塊翻頁卡上下分割線、側邊旋鈕、小腳
  const cx = -W * 0.3, sage = phys('sage', { color: '#8E9A7E', roughness: 0.42, clearcoat: 0.4 }); rbox(g, 15, 8.4, 7, sage, cx, yT + 4.6, zc, 1.6, 5); for (const sx of [-5.5, 5.5]) cyl(g, 0.5, 0.5, 0.4, MT.flat('#2A2A2C', 0.6), cx + sx, yT + 0.2, zc, 8);
  rbox(g, 13, 6.2, 0.6, MT.flat('#1A1A1B', 0.5), cx, yT + 4.8, zc + 3.4, 0.6); cyl(g, 0.9, 0.9, 1.2, sage, cx + 7.9, yT + 5.4, zc - 1, 14).rotation.z = Math.PI / 2;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 112; const x2 = cv.getContext('2d'); x2.fillStyle = '#222224'; x2.fillRect(0, 0, 256, 112); for (const ox of [6, 132]) { x2.fillStyle = '#2E2E31'; x2.fillRect(ox, 6, 118, 100); } x2.fillStyle = '#F4F1EA'; x2.font = 'bold 76px Helvetica, Arial, sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText('10', 65, 58); x2.fillText('28', 191, 58); x2.fillStyle = '#111'; x2.fillRect(0, 54, 256, 3);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; mesh(g, new THREE.PlaneGeometry(12.4, 5.4), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.35 }), cx, yT + 4.8, zc + 3.75);
  // 白瓷小貓（亮釉）
  const fx = -W * 0.03, glaze = phys('glaze', { color: '#F6F4EF', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }); const body = mesh(g, new THREE.SphereGeometry(4.2, 28, 20), glaze, fx, yT + 3.9, zc); body.scale.set(1.25, 0.95, 0.85); const head = mesh(g, new THREE.SphereGeometry(3.1, 28, 20), glaze, fx + 3.6, yT + 8.6, zc + 0.4); head.scale.set(1, 0.92, 0.9);
  for (const ex of [-1.5, 1.5]) { const ear = mesh(g, new THREE.ConeGeometry(1.05, 2, 14), glaze, fx + 3.6 + ex, yT + 11.6, zc + 0.2); ear.rotation.z = -ex * 0.18; mesh(g, new THREE.SphereGeometry(0.28, 8, 6), MT.flat('#2A2A2C', 0.3), fx + 3.6 + ex * 0.6, yT + 8.9, zc + 3.1); }
  const tail = mesh(g, new THREE.TorusGeometry(3.2, 0.75, 10, 20, Math.PI * 1.1), glaze, fx - 5.2, yT + 3, zc); tail.rotation.z = Math.PI * 0.5;
  // 直紋陶瓶插小雛菊：每朵 14 片花瓣＋鼓起的黃花心＋細莖與葉
  const vx = W * 0.19, vg = new THREE.CylinderGeometry(2.4, 2.9, 13, 40, 1), vp = vg.attributes.position; for (let q = 0; q < vp.count; q++) { const a = Math.atan2(vp.getZ(q), vp.getX(q)), k = 1 + 0.05 * Math.abs(Math.cos(a * 10)); vp.setX(q, vp.getX(q) * k); vp.setZ(q, vp.getZ(q) * k); } vg.computeVertexNormals(); mesh(g, vg, phys('vase', { color: '#E9DCC6', roughness: 0.55 }), vx, yT + 6.5, zc);
  const stemM = MT.flat('#5E7A3E', 0.7), petM = twoSided(MT.flat('#FCFBF7', 0.6)), ctrM = MT.flat('#E3A92A', 0.7), pg = new THREE.PlaneGeometry(0.9, 2.6); pg.translate(0, 1.5, 0);
  [[-0.5, 13], [-0.15, 17], [0.2, 15], [0.55, 12], [0.05, 10]].forEach(([a, len], n) => { const st = cyl(g, 0.16, 0.2, len, stemM, vx + Math.sin(a) * len / 2, yT + 12 + Math.cos(a) * len / 2, zc + (n % 2 ? 0.8 : -0.6), 5); st.rotation.z = -a;
    const fx2 = vx + Math.sin(a) * len, fy = yT + 12 + Math.cos(a) * len, fz = zc + (n % 2 ? 0.8 : -0.6), fl = new THREE.Group(); fl.position.set(fx2, fy, fz); fl.rotation.set(0.9, 0, -a * 0.6); g.add(fl);
    for (let p = 0; p < 14; p++) { const pt = new THREE.Mesh(pg, petM); pt.rotation.z = p * Math.PI * 2 / 14; pt.rotation.x = 0.12; fl.add(pt); } const ce = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 8), ctrM); ce.scale.z = 0.6; fl.add(ce);
    if (n < 3) { const lf = mesh(g, new THREE.SphereGeometry(1, 8, 6), stemM, vx + Math.sin(a) * len * 0.45 + 0.8, yT + 12 + Math.cos(a) * len * 0.45, fz); lf.scale.set(0.5, 2, 0.15); lf.rotation.z = -a - 0.6; } });
  // 圓形小喇叭：亮面外框＋布面喇叭網＋底座
  const ox = W * 0.37; if (ox + 6 < W / 2) { const sp = cyl(g, 6, 6, 4.2, lac, ox, yT + 6.6, zc - 1, 40); sp.rotation.x = Math.PI / 2; const gr = cyl(g, 4.8, 4.8, 0.5, MT.fabric('#CBC4B8', 14, 'knit'), ox, yT + 6.6, zc + 1.2, 36); gr.rotation.x = Math.PI / 2; rbox(g, 6, 1.2, 4, lac, ox, yT + 0.6, zc - 1, 0.5); }
  // 大衣（燕麥色羊毛）：領口掛環、肩線、袖子與袖口、翻領、口袋蓋、牛角釦，布面加細微起伏
  const wool = MT.fabric('#CDBFA8', 12, 'flannel'), woolD = MT.fabric('#BBAB90', 12, 'flannel'), cg = new THREE.Group(); cg.position.set(hx(0), hy + 0.5, hz + 3); cg.rotation.z = 0.03; g.add(cg);
  const cb = new THREE.Shape(); cb.moveTo(-2.6, 0); cb.quadraticCurveTo(-9, -1.5, -13, -8.5); cb.lineTo(-15.5, -74); cb.quadraticCurveTo(0, -76.5, 15.5, -74); cb.lineTo(13, -8.5); cb.quadraticCurveTo(9, -1.5, 2.6, 0); cb.closePath();
  const cgeo = new THREE.ExtrudeGeometry(cb, { depth: 3, bevelEnabled: true, bevelSize: 1.8, bevelThickness: 2, bevelSegments: 4, curveSegments: 14, steps: 1 }); { const pp = cgeo.attributes.position; for (let q = 0; q < pp.count; q++) { const X = pp.getX(q), Y = pp.getY(q); pp.setZ(q, pp.getZ(q) + Math.sin(X * 0.45 + Y * 0.05) * 0.45 * Math.min(1, -Y / 30)); } cgeo.computeVertexNormals(); } mesh(cg, cgeo, wool, 0, 0, 0);
  cyl(cg, 0.25, 0.25, 4, MT.fabric('#8F8068', 4), 0, 1.4, 0.8, 6).rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) { const sl = rbox(cg, 7, 54, 6.2, wool, sx * 14.6, -37, 2.2, 3, 5); sl.rotation.z = sx * 0.05; rbox(cg, 7.6, 4, 6.8, woolD, sx * 15.8, -63.5, 2.2, 1.6, 4); }
  for (const sx of [-1, 1]) { const lp = new THREE.Shape(); lp.moveTo(sx * 2.2, -0.5); lp.lineTo(sx * 9.5, -6); lp.lineTo(sx * 7.5, -14); lp.lineTo(sx * 9, -15.5); lp.lineTo(sx * 5.5, -25); lp.lineTo(sx * 0.6, -31); lp.closePath(); mesh(cg, new THREE.ExtrudeGeometry(lp, { depth: 0.9, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 2 }), woolD, 0, 0, 5.1); }
  box(cg, 0.4, 42, 0.3, MT.fabric('#A99A80', 4), 0.3, -53, 5.6); for (const yy of [-37, -49, -61]) { const bt = cyl(cg, 1.1, 1.1, 0.7, MT.flat('#4A3726', 0.35), 2.4, yy, 5.7, 16); bt.rotation.x = Math.PI / 2; }
  for (const sx of [-1, 1]) rbox(cg, 9, 3, 0.8, woolD, sx * 8, -50, 5.3, 0.4);
  // 菱格小羊皮包：柔亮皮革＋菱格絎縫、翻蓋、金扣、皮穿鏈帶
  const bxp = hx(2), lamb = phys('lamb', { color: '#B07A4E', roughness: 0.42, clearcoat: 0.25, normalMap: MT.fabric('#ffffff', 3, 'quilt').normalMap, normalScale: new THREE.Vector2(1.4, 1.4) }), gold = MT.metal('#C9A35A', 0.22);
  const bag = rbox(g, 20, 15, 7, lamb, bxp, hy - 30, hz + 2, 2.2, 5); const flap = rbox(g, 20.4, 7.5, 7.6, lamb, bxp, hy - 26.2, hz + 2.2, 2, 5); rbox(g, 4.2, 2.4, 0.8, gold, bxp, hy - 28.4, hz + 6.1, 0.5);
  const NL = 64, links = []; for (let i = 0; i <= NL; i++) { const t = i / NL, x = bxp + (t - 0.5) * 18, y = hy - 22.5 + Math.sin(t * Math.PI) * 21.5; links.push([x, y, i]); }
  const lg = new THREE.TorusGeometry(0.55, 0.16, 6, 12), im = new THREE.InstancedMesh(lg, gold, links.length), m4 = new THREE.Object3D(); links.forEach(([x, y, i], k) => { m4.position.set(x, y, hz + 2); m4.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, Math.atan2(Math.cos((i / NL) * Math.PI) * 21.5 * Math.PI / 18, 1) + Math.PI / 2); m4.updateMatrix(); im.setMatrixAt(k, m4.matrix); }); im.castShadow = true; g.add(im);
  // 寬簷羊毛氈帽（黑）：帽簷微波浪、帽頂中間凹、焦糖羅緞帽帶＋小蝴蝶結
  const felt = MT.fabric('#2B2A2C', 10, 'flannel'), hg = new THREE.Group(); hg.position.set(hx(4), hy - 8, hz + 3); hg.rotation.x = Math.PI / 2 - 0.08; g.add(hg);
  const brim = new THREE.LatheGeometry([[7.6, 1.2], [9, 1.25], [13.4, 0.5], [13.9, 0.2], [13.6, 0], [9, 0.4], [7.6, 0.6]].map(([r, h]) => new THREE.Vector2(r, h)), 64), bp = brim.attributes.position; for (let q = 0; q < bp.count; q++) { const a = Math.atan2(bp.getZ(q), bp.getX(q)), r = Math.hypot(bp.getX(q), bp.getZ(q)); bp.setY(q, bp.getY(q) + Math.sin(a * 2) * 0.9 * Math.max(0, r - 8) / 6); } brim.computeVertexNormals(); hg.add(new THREE.Mesh(brim, twoSided(felt)));
  const crown = new THREE.LatheGeometry([[7.6, 0.6], [7.4, 4], [6.9, 8.4], [5.6, 10.2], [3, 10.6], [1.2, 9.6], [0, 9.4]].map(([r, h]) => new THREE.Vector2(r, h)), 48); hg.add(new THREE.Mesh(crown, felt));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(7.55, 7.62, 2.4, 48, 1, true), twoSided(MT.fabric('#B07A4E', 18, 'herring'))); band.position.y = 1.9; hg.add(band);
  // （蝴蝶結拿掉，帽帶就好）
}
B.wshelf = (g, it, P, o) => {
  if (it.v === 'niche') return nicheShelf(g, it, P, o.decor !== false);
  if (it.v === 'hooks') return hookRack(g, it, P, o.decor !== false);
  const { w: W, h: H, v } = it, K = builtKit(g, it), { D, main, b, books, pot } = K, dec = o.decor !== false;
  if (extraWall(g, it, K, P, dec)) return;
  if (v === 'planks') { [0, 40, 80].forEach((y, j) => { b(W, 4, D, main, 0, y, 0); if (!dec) return; if (j === 0) { books(-W * 0.25, y + 4, 0, W * 0.4, 8, 1); pot(W * 0.33, y + 4, 11); } if (j === 1) { b(Math.min(30, W * 0.25), 16, 16, MT.flat('#B9B4A8', 0.6), -W * 0.3, y + 4, 3); books(W * 0.2, y + 4, 0, W * 0.4, 7, 4); } if (j === 2 && H > 90) { pot(-W * 0.33, y + 4, 11); } }); return; }
  if (v === 'cubes') { const cube = (x, y) => { b(30, 2, D, main, x, y, 0); b(30, 2, D, main, x, y + 28, 0); b(2, 30, D, main, x - 14, y, 0); b(2, 30, D, main, x + 14, y, 0); };
    [[100, -1, 1], [50, 1, 2], [0, -1, 3]].forEach(([y, s, k]) => { const cx = s * (W / 2 - 15), px = -s * 15; cube(cx, s < 0 ? y : y + 12); b(W - 30, 3, D, main, px, y + 12, 0); if (dec) { books(px - s * W * 0.12, y + 15, 0, W * 0.3, 7, k); pot(px + s * W * 0.1, y + 15, 10); } }); return; }
  if (v === 'peg') { const dot = MT.flat('#9C927E', 0.9), wd = MT.wood('#D9C2A3', { rings: 16, warp: 0.35 }); b(W, H, 2, main, 0, 0, 0);
    const nx = Math.max(3, Math.round((W - 20) / 10)), ny = 11; for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j += 1) b(1.4, 1.4, 0.4, dot, -W / 2 + 10 + (W - 20) * i / nx, 6 + j * 10.5, 2);
    b(W * 0.5, 2, 14, wd, -W * 0.2, 80, 2); b(W * 0.34, 2, 14, wd, W * 0.28, 50, 2); b(W * 0.6, 2, 14, wd, W * 0.1, 8, 2); for (let i = 0; i < 4; i++) b(1.5, 1.5, 7, DARK(), i * 10, 22, 2);
    if (dec) { books(-W * 0.2, 82, 0, W * 0.4, 5, 3); pot(W * 0.28, 52, 9); b(Math.min(30, W * 0.3), 16, 12, MT.flat('#B9B4A8', 0.6), W * 0.1, 10, 2); } return; }
  // glassc：玻璃門展示櫃
  { const n = Math.max(1, Math.round(W / 80)), bw = (W - 3) / n, gl = MT.glass('#CFE3E6');
    b(W, H, 2, main, 0, 0, 0); b(W, 3, D, main, 0, 0, 0); b(W, 3, D, main, 0, H - 3, 0); for (let i = 0; i <= n; i++) b(3, H, D, main, -W / 2 + 1.5 + bw * i, 0, 0); for (const y of [H * 0.34, H * 0.66]) b(W - 4, 2, D - 4, main, 0, y, 2);
    for (let i = 0; i < n; i++) { const x = -W / 2 + 1.5 + bw * (i + 0.5); b(bw - 4, H - 6, 1, gl, x, 3, D - 1).castShadow = false; b(1.2, 26, 1.6, K.hm, x + (i % 2 ? -1 : 1) * (bw / 2 - 6), H / 2 - 13, D); if (dec) [3, H * 0.34 + 2, H * 0.66 + 2].forEach((y, j) => ((i + j) % 2 ? pot(x, y, D * 0.5) : books(x, y, 4, bw - 16, 6, i + j + 2))); } }
};
// ---- 牆面與拉門（寬＝長度，沿 x；厚度沿 z） ----
const WOODC = { '#D9C2A3': 1, '#C08A52': 1, '#7A5236': 1 };
const frameMat = (c) => (WOODC[c] ? MT.wood(c, { rings: 14, warp: 0.5, vert: true, gloss: 0.1 }) : MT.flat(c, 0.45));
const paneMat = (fin) => (fin === 'frost' ? MT.frost() : MT.glass('#CFE3E6'));
const WHITE_WALL = '#F1EEE8';
// 一片有外框的玻璃：x 置中、y0 為底
function glazed(g, w, h, y0, fm, pm, t = 4, d = 6, z = 0) {
  box(g, w, t, d, fm, 0, y0 + t / 2, z); box(g, w, t, d, fm, 0, y0 + h - t / 2, z);
  const n = Math.max(1, Math.round(w / 85)); for (let i = 0; i <= n; i++) box(g, i === 0 || i === n ? t : 3, h, d, fm, -w / 2 + t / 2 + (w - t) * i / n, y0 + h / 2, z);
  box(g, w - t, h - 2 * t, 1, pm, 0, y0 + h / 2, z).castShadow = false;
}
// 很多小方塊合併成一個網格（花格磚牆有幾百根小條，合併後只算一個物件，比較不吃效能）。list：[寬, 高, 深, 中心 x, y, z]（cm）
function mergedBoxes(list, mat) {
  const P = [], N = [], U = [];
  for (const [w, h, d, x, y, z] of list) { const gb = new THREE.BoxGeometry(w, h, d).toNonIndexed(); gb.translate(x, y, z); P.push(...gb.attributes.position.array); N.push(...gb.attributes.normal.array); U.push(...gb.attributes.uv.array); gb.dispose(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
const MIRROR_LIGHT = new THREE.MeshStandardMaterial({ color: '#DCE2E6', metalness: 0.85, roughness: 0.06, envMapIntensity: 2 });
// 花格磚牆：約 24 cm 一格，每格兩個直孔或兩個橫孔，左右相鄰的直行錯開半格
function latticeWall(g, w, h, d, c) {
  const m = MT.flat(c, 0.75), bar = 4.2, mid = 3, nc = Math.max(2, Math.round(w / 24)), M = w / nc, L = [];
  for (let i = 0; i <= nc; i++) L.push([bar, h, d, -w / 2 + i * M, h / 2, 0]);
  for (let i = 0; i < nc; i++) { const x = -w / 2 + i * M + M / 2, off = i % 2 ? M / 2 : 0;
    for (let y = -off, k = 0; y < h; y += M, k++) { const y0 = Math.max(0, y), y1 = Math.min(h, y + M); if (y1 - y0 < 2) continue;
      if (y > 0) L.push([M, bar, d, x, y, 0]);
      if ((k + (i % 3 === 0 ? 1 : 0)) % 2 === 0) L.push([mid, y1 - y0, d - 2, x, (y0 + y1) / 2, 0]); else { const ym = y + M / 2; if (ym > 2 && ym < h - 2) L.push([M - bar, mid, d - 2, x, ym, 0]); } } }
  L.push([w + bar, bar, d, 0, h - bar / 2, 0], [w + bar, bar, d, 0, bar / 2, 0]);
  g.add(mergedBoxes(L, m));
}
// 雙面展示櫃：正面看是大圓角的框，上層錯位開放格附燈條，中間一排皮革面抽屜（兩面都有），下層開放格
function showcase(g, W, H, D, body, drawerC, dec) {
  const m = MT.flat(body, 0.55), dm = MT.leather(drawerC), led = MT.emit('#FFD9A0'), t = 3, F = 6, bb = (w, h, d, mt, x, y, z) => box(g, w, h, d, mt, x, y + h / 2, z + d / 2);
  const rr = (sh, x0, y0, w, h, r) => { sh.moveTo(x0 + r, y0); sh.lineTo(x0 + w - r, y0); sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); sh.lineTo(x0 + w, y0 + h - r); sh.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); sh.lineTo(x0 + r, y0 + h); sh.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0); return sh; };
  const outer = rr(new THREE.Shape(), -W / 2, 0, W, H, 30); outer.holes.push(rr(new THREE.Path(), -W / 2 + F, F, W - 2 * F, H - 2 * F, 24));
  const fg = new THREE.ExtrudeGeometry(outer, { depth: D, bevelEnabled: false, curveSegments: 10 }); fg.translate(0, 0, -D / 2); const fr = new THREE.Mesh(fg, m); fr.castShadow = fr.receiveShadow = true; g.add(fr);
  const iw = W - 2 * F - 2, x0 = -iw / 2, top = H - F, l2 = 40, l3 = 78, l4 = Math.min(122, top - 30);
  for (const y of [l2, l3, l4]) bb(iw, t, D - 1, m, 0, y, -D / 2 + 0.5);
  const vs = (y0, y1, xs) => xs.forEach((f) => bb(t, y1 - y0 - t, D - 1, m, x0 + iw * f, y0 + t, -D / 2 + 0.5));
  vs(F, l2, [0.36, 0.68]); vs(l3, l4, [0.22, 0.75]); vs(l4, top - 2, [0.4, 0.82]);
  for (const y of [l4 - 0.6, top - 0.6]) { const s = bb(iw - 30, 0.6, 1.2, led, 0, y, -D / 2 + 3); s.castShadow = false; }
  bb(iw, l3 - l2 - t, D - 4.4, m, 0, l2 + t, -D / 2 + 2.2);   // 抽屜區的實心櫃身
  const n = Math.max(2, Math.round(iw / 46)), dw = iw / n, dh = (l3 - l2 - t - 1.2) / 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) for (const z of [D / 2 - 2.2, -D / 2 + 0.6]) bb(dw - 1.2, dh - 0.8, 1.6, dm, x0 + dw * (i + 0.5), l2 + t + 0.6 + j * dh, z);
  if (!dec) return;
  const deco = (x, y, k) => { const o = new THREE.Mesh(k === 0 ? new THREE.CapsuleGeometry(6, 18, 6, 14) : new THREE.CylinderGeometry(5, 6.5, 16, 18), k === 0 ? MT.metal('#C9A35A', 0.25) : k === 1 ? MT.ceramic('#E9E3D8') : MT.flat('#B8A68C', 0.7)); o.position.set(x, y + (k === 0 ? 15 : 8), 0); o.castShadow = true; g.add(o); };
  deco(x0 + iw * 0.18, l4 + t, 0); deco(x0 + iw * 0.6, l4 + t, 2); deco(x0 + iw * 0.92, l4 + t, 1); deco(x0 + iw * 0.1, l3 + t, 1); deco(x0 + iw * 0.5, l3 + t, 2);
  bb(26, 4, 18, MT.flat('#E8E2D4', 0.7), x0 + iw * 0.45, l3 + t, -9);
}
B.wall = (g, it, P, o) => {
  if (it.v === 'lattice') { latticeWall(g, it.w, it.h, it.d, it.color || '#A3A897'); return; }
  if (it.v === 'showcase') { const f = FINISH.showcase; showcase(g, it.w, it.h, it.d, it.color && it.color[0] === '#' ? it.color : '#C9C8BC', f.mcol[it.fin] || f.mcol.d1, !o || o.decor !== false); return; }
  const { w, d, h, v } = it, fin = it.fin || 'solid', c = it.color || WHITE_WALL, sol = fin === 'solid', fm = frameMat(c), wm = sol ? (WOODC[c] ? fm : MT.wallPaint(c)) : MT.wallPaint(WHITE_WALL), base = MT.flat('#E4E1DB', 0.5);
  if (v === 'full') { if (sol) { box(g, w, h, d, wm, 0, h / 2, 0); box(g, w, 8, d + 1, base, 0, 4, 0); } else glazed(g, w, h, 0, fm, paneMat(fin)); return; }
  if (v === 'open') {   // 中間 90cm 門洞，門洞兩側深咖啡色
    const dw = Math.min(90, w - 30), sw = (w - dw) / 2, dm = MT.flat('#4A3324', 0.6);
    for (const s of [-1, 1]) { const x = s * (dw / 2 + sw / 2); if (sol) { box(g, sw, h, d, wm, x, h / 2, 0); box(g, sw, 8, d + 1, base, x, 4, 0); } else { const q = new THREE.Group(); q.position.x = x; g.add(q); glazed(q, sw, h, 0, fm, paneMat(fin)); } box(g, 3, 210, d + 0.6, dm, s * (dw / 2 - 1.5), 105, 0); }
    if (sol) box(g, dw, h - 210, d, wm, 0, 210 + (h - 210) / 2, 0); else { const q = new THREE.Group(); g.add(q); glazed(q, dw, h - 210, 210, fm, paneMat(fin)); }
    box(g, dw, 3, d + 0.6, dm, 0, 208.5, 0); return;
  }
  if (v === 'hslat' || v === 'hglass') {   // 下方 110cm 實牆
    const lw = MT.wallPaint(WHITE_WALL); box(g, w, 110, d, lw, 0, 55, 0); box(g, w, 8, d + 1, base, 0, 4, 0);
    if (v === 'hglass') { glazed(g, w, h - 110, 110, fm, paneMat(fin)); return; }
    box(g, w, 4, d, fm, 0, 112, 0); box(g, w, 5, d - 2, fm, 0, h - 2.5, 0); for (const s of [-1, 1]) box(g, 5, h - 119, d - 2, fm, s * (w / 2 - 2.5), 114 + (h - 119) / 2, 0);
    const n = Math.max(2, Math.round((w - 5) / 12.5)); for (let i = 1; i < n; i++) box(g, 2.6, h - 119, 5, fm, -w / 2 + 2.5 + (w - 5) * i / n, 114 + (h - 119) / 2, 0);
    return;
  }
  const pm = paneMat(fin), top = MT.wallPaint(WHITE_WALL);
  // 門扇放在自己的群組裡，userData.leaf = { x0: 關著的位置, dx: 打開要移動的距離 }，3D 導覽時由大螢幕推動
  const leaf = (x, dx) => { const q = new THREE.Group(); q.position.x = x; q.userData.leaf = { x0: x, dx }; g.add(q); return q; };
  const still = (q) => { q.traverse((n) => { if (n.isMesh) n.castShadow = false; }); return q; };
  if (v === 'slide2') {   // 雙扇：左扇固定、右扇關著；走近時右扇滑到左扇後面
    box(g, w, h - 230, d - 2, top, 0, 230 + (h - 230) / 2, 0); box(g, w, 6, d, fm, 0, 227, 0); for (const s of [-1, 1]) box(g, 6, 224, d, fm, s * (w / 2 - 3), 112, 0);
    const lw = (w - 12) / 2 + 3, xa = -w / 2 + 6 + lw / 2, xb = w / 2 - 6 - lw / 2;
    const panel = (q, z) => { for (const s of [-1, 1]) box(q, 5, 222, 3.5, fm, s * (lw / 2 - 2.5), 113, z); box(q, lw, 5, 3.5, fm, 0, 4.5, z); box(q, lw, 5, 3.5, fm, 0, 221.5, z); box(q, lw - 10, 212, 1, pm, 0, 113, z).castShadow = false; box(q, 1.6, 24, 2, STEEL(), -(lw / 2 - 8), 105, z + 2.6 * Math.sign(z)); };
    const a = new THREE.Group(); a.position.x = xa; g.add(a); panel(a, -2.2);
    const qb = leaf(xb, xa - xb); panel(qb, 2.2); still(qb);
    return;
  }
  // slide1：單扇懸吊式。左半邊是固定的白牆，門扇關著時擋住右半邊，走近時滑到白牆前面
  box(g, w, h - 238, d, top, 0, 238 + (h - 238) / 2, 0); box(g, w, 6, d - 2, fm, 0, 235, 0); for (const s of [-1, 1]) box(g, 8, 232, d, top, s * (w / 2 - 4), 116, 0);
  const iw = w - 16, lw = iw / 2 + 4, xc = w / 2 - 8 - lw / 2, xo = -w / 2 + 8 + lw / 2, z = d / 2 + 1.5;
  box(g, iw / 2, 232, d, top, -w / 2 + 8 + iw / 4, 116, 0); box(g, iw / 2, 8, d + 1, MT.flat('#E4E1DB', 0.5), -w / 2 + 8 + iw / 4, 4, 0);
  const q = still(leaf(xc, xo - xc));
  for (const s of [-1, 1]) box(q, 2.5, 230, 3, fm, s * (lw / 2 - 1.25), 117, z); for (const y of [3.2, 117, 230.8]) box(q, lw, 2.5, 3, fm, 0, y, z); box(q, lw - 5, 226, 1, pm, 0, 117, z).castShadow = false; box(q, 1.6, 26, 2, STEEL(), -(lw / 2 - 7), 105, z + 2.4);
  still(q);
};
// ---- 衛浴 ----
B.toilet = (g, it) => {
  const { w, d, h, v } = it, c = M('ceramic', '#F6F6F4');
  if (v === 'wall' && h > 50) { box(g, w, h, d, c, 0, 40 + h / 2 - 20, 0, 6); return; }
  const y0 = v === 'wall' ? 16 : 0, bh = (v === 'wall' ? h : Math.min(40, h)) - (v === 'wall' ? 0 : 0);
  const tankD = v === 'wall' ? 0 : v === 'smart' ? 20 : 19, bd = d - tankD;
  const bowl = cyl(g, w / 2, w * 0.34, bh - y0 - 2, c, 0, y0 + (bh - y0 - 2) / 2, tankD / 2 + (v === 'wall' ? 0 : 0), 28); bowl.scale.z = bd / w;
  const seat = cyl(g, w / 2 + 0.6, w / 2 + 0.6, 3, c, 0, bh - 0.5, tankD / 2, 28); seat.scale.z = bd / w;
  const lid = cyl(g, w / 2 - 1, w / 2 - 1, 1.2, M('ceramic', '#FFFFFF'), 0, bh + 1.4, tankD / 2, 28); lid.scale.z = (bd - 2) / w;
  if (v === 'wall') return;
  if (v === 'smart') box(g, w, h, tankD, c, 0, h / 2, -d / 2 + tankD / 2, 5);
  else { box(g, w - 1, h - bh + 6, tankD - 1, c, 0, bh - 6 + (h - bh + 6) / 2, -d / 2 + tankD / 2, 3); box(g, w, 2.5, tankD, c, 0, h - 1, -d / 2 + tankD / 2, 1); cyl(g, 1.6, 1.6, 1.2, CHROME(), 0, h + 0.6, -d / 2 + tankD / 2, 12); box(g, w * 0.6, bh - 6, tankD, c, 0, (bh - 6) / 2, -d / 2 + tankD / 2, 2); }
};
B.vanity = (g, it) => {
  const { w, d, h, v } = it, c = M('ceramic', '#F6F6F4');
  if (v === 'ped') cyl(g, 9, 11, h - 6, c, 0, (h - 6) / 2, -2, 20);
  else { const m = finish('white'); box(g, w - 2, 50, d - 4, m, 0, h - 32, -2); if (h > 60) box(g, w - 8, h - 56, d - 12, m, 0, (h - 56) / 2, -3); const n = Math.max(1, Math.floor(w / 30)); for (let i = 0; i < n; i++) { const dw = (w - 2.6) / n; box(g, dw - 0.7, 48, 1.8, m, -(w - 2.6) / 2 + dw * (i + 0.5), h - 32, d / 2 - 3.1); box(g, 1.1, 12, 1.5, STEEL(), -(w - 2.6) / 2 + dw * (i + 0.5) + (i ? -1 : 1) * (n === 1 ? dw * 0.3 : dw / 2 - 4), h - 25, d / 2 - 1.5); } }
  box(g, w, 7, d, c, 0, h - 3.5, 0, 2.2);
  const xs = v === 'double' ? [-w / 4, w / 4] : [0];
  for (const x of xs) {
    const r = Math.min(w / xs.length, d) * 0.36, b = cyl(g, r, r * 0.9, 0.6, M('ceramic', '#DDE3E6'), x, h + 0.05, 2, 28); b.scale.z = Math.min(1, (d * 0.34) / r);
    cyl(g, 1.2, 1.4, 14, CHROME(), x, h + 7, -d / 2 + 5, 12); const sp = cyl(g, 1, 1, 11, CHROME(), x, h + 13, -d / 2 + 10, 10); sp.rotation.x = Math.PI / 2;
  }
};
B.tub = (g, it) => {
  const { w, d, h, v } = it, c = M('ceramic', '#F6F6F4'), wat = M('ceramic', '#D3E6EE');
  if (v === 'free') { const o = cyl(g, d / 2, d * 0.42, h, c, 0, h / 2, 0, 36); o.scale.x = w / d; const i = cyl(g, d / 2 - 5, d / 2 - 5, 0.6, wat, 0, h - 0.1, 0, 36); i.scale.x = (w - 10) / (d - 10); }
  else { box(g, w, h, d, c, 0, h / 2, 0, 3); box(g, w - 14, 0.6, d - 14, wat, 0, h + 0.05, 0, 0.3); }
  cyl(g, 1.3, 1.3, 12, CHROME(), w / 2 - 8, h + 6, 0, 12); const sp = cyl(g, 1.1, 1.1, 12, CHROME(), w / 2 - 13, h + 11, 0, 10); sp.rotation.z = Math.PI / 2;
};
B.shower = (g, it) => {
  const { w, d, h, v } = it, gl = it.fin === 'frost' ? MT.frost() : M('glass', '#CFE6F0'), ch = it.fin && it.color && it.color[0] === '#' ? MT.metal(it.color, 0.3) : CHROME();   // 清玻璃／霧面玻璃＋框色
  if (v === 'panel') { box(g, w, h, 1, gl, 0, h / 2, 0).castShadow = false; box(g, w, 2.5, 3, ch, 0, h - 1.2, 0); box(g, w, 2.5, 3, ch, 0, 1.2, 0);
    const np = w > 120 ? 2 : 1; for (let i = 1; i < np; i++) box(g, 2, h - 5, 2.5, ch, -w / 2 + w * i / np, h / 2, 0);   // 超過 120 公分變兩片
    for (let i = 0; i < np; i++) box(g, 1.4, 30, 3, ch, -w / 2 + w * (i + 1) / np - 6, h * 0.52, 2); return; }
  box(g, w, 5, d, M('ceramic', '#F1F1EF'), 0, 2.5, 0, 1);
  box(g, w, h - 5, 1, gl, 0, 5 + (h - 5) / 2, d / 2 - 0.5).castShadow = false; box(g, 1, h - 5, d, gl, w / 2 - 0.5, 5 + (h - 5) / 2, 0).castShadow = false;
  box(g, w, 2.5, 2.5, ch, 0, h - 1.2, d / 2 - 1.2); box(g, 2.5, 2.5, d, ch, w / 2 - 1.2, h - 1.2, 0); box(g, 2.5, h - 5, 2.5, ch, w / 2 - 1.2, 5 + (h - 5) / 2, d / 2 - 1.2);
  cyl(g, 1.2, 1.2, h - 17, ch, -w / 2 + 10, (h - 17) / 2 + 5, -d / 2 + 6, 10); cyl(g, 11, 11, 1.2, ch, -w / 2 + 10, h - 14, -d / 2 + 20, 20); const a = cyl(g, 1, 1, 16, ch, -w / 2 + 10, h - 13, -d / 2 + 13, 8); a.rotation.x = Math.PI / 2;
};
B.mirror = (g, it) => {
  const { w, d, h, v } = it;
  if (v === 'round') { const m = cyl(g, w / 2, w / 2, 2, DARK(), 0, h / 2, 0, 40); m.rotation.x = Math.PI / 2; const f = cyl(g, w / 2 - 1.5, w / 2 - 1.5, 0.5, M('mirror'), 0, h / 2, 1.2, 40); f.rotation.x = Math.PI / 2; return; }
  box(g, w, h, d, M('paint', '#F1EEE8'), 0, h / 2, 0); box(g, w - 1.5, h - 1.5, 0.5, M('mirror'), 0, h / 2, d / 2 + 0.2);
};
B.washer = (g, it) => {
  const { w, d, h, v } = it, wh = it.fin && it.color && it.color[0] === '#' ? new THREE.MeshStandardMaterial({ color: it.color, metalness: it.color === '#F3F3F1' ? 0 : 0.45, roughness: 0.25 }) : M('gloss', '#F3F3F1'), dk = M('gloss', '#1B1C1F');
  const bh = v === 'top' ? h - 9 : h;
  box(g, w, bh, d, wh, 0, bh / 2, 0, 1.5);
  const port = (y) => { const r = cyl(g, w * 0.3, w * 0.3, 2, STEEL(), 0, y, d / 2 + 0.6, 32); r.rotation.x = Math.PI / 2; const q = cyl(g, w * 0.24, w * 0.24, 2.4, dk, 0, y, d / 2 + 0.7, 32); q.rotation.x = Math.PI / 2; };
  if (v === 'top') { box(g, w - 8, 1.2, d - 18, dk, 0, bh + 0.3, 5, 0.4); box(g, w - 4, 9, 9, wh, 0, bh + 4.5, -d / 2 + 5, 1.5); }
  else if (v === 'stack') { port(h * 0.25); port(h * 0.75); box(g, w - 6, 5, 0.6, dk, 0, h * 0.5, d / 2 + 0.2); }
  else { port(h * 0.48); box(g, w - 6, 7, 0.6, dk, 0, h - 7, d / 2 + 0.2); }
};


// =====================================================================================
// 精緻版：鼓起的墊子、滾邊、抱枕、有皺褶的棉被與毯子、收細外斜的椅腳、格柵門片
// =====================================================================================
const mesh = (p, geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; p.add(me); return me; };
const rbox = (p, w, h, d, m, x, y, z, r = 1.5, s = 4) => mesh(p, new RoundedBoxGeometry(w, h, d, s, Math.max(0.05, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01))), m, x, y, z);
function smooth(geo) {     // 位置相同的頂點共用法線，變形後表面仍然平滑
  const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, acc = new Map(), key = (i) => Math.round(p.getX(i) * 40) + '_' + Math.round(p.getY(i) * 40) + '_' + Math.round(p.getZ(i) * 40);
  for (let i = 0; i < p.count; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); acc.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
const loop = (p, pts, rad, m) => mesh(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), pts.length * 2, rad, 5, true), m);
function rrPts(w, d, r, y) { const pts = []; r = Math.min(r, w / 2 - 0.1, d / 2 - 0.1); for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 5; k++) { const a = (a0 + k / 5) * Math.PI / 2; pts.push(new THREE.Vector3(sx * (w / 2 - r) + Math.cos(a) * r, y, sz * (d / 2 - r) + Math.sin(a) * r)); } return pts; }
function cushion(p, w, h, d, m, x, y, z, { r = 5, bulge = 0.2, pipe = true, sd = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); r = Math.min(r, h / 2 - 0.01, w / 2 - 0.01, d / 2 - 0.01);
  const geo = new RoundedBoxGeometry(w, h, d, 8, r), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const X = pos.getX(i), Y = pos.getY(i), Z = pos.getZ(i), u = X / (w / 2), v = Z / (d / 2), dome = (1 - u * u) * (1 - v * v), wr = (MT.fbm(X * 0.09 + sd, Z * 0.09 + sd * 2, 3) - 0.5) * 0.9;
    pos.setXYZ(i, X, Y + (Y > 0 ? bulge * h * dome + wr * dome : 0), Z); }
  mesh(g, smooth(geo), m);
  if (pipe) loop(g, rrPts(w - r * 0.5, d - r * 0.5, r * 0.8, h / 2 - r * 0.32), 0.42, m);
  return g;
}
function pillow(p, w, h, t, m, x, y, z, { seam = true, sd = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const geo = new THREE.SphereGeometry(1, 30, 20), pos = geo.attributes.position, sg = (v) => Math.sign(v) * Math.abs(v) ** 0.4;
  for (let i = 0; i < pos.count; i++) { const sx = sg(pos.getX(i)), sy = sg(pos.getY(i)), Z = pos.getZ(i), edge = Math.max(Math.abs(sx), Math.abs(sy)), cr = (MT.fbm(sx * 2.2 + sd, sy * 2.2 + sd * 3, 3) - 0.5) * 0.22;
    pos.setXYZ(i, sx * w / 2 * (1 - 0.05 * (1 - Math.abs(sy))), sy * h / 2 * (1 - 0.05 * (1 - Math.abs(sx))), Z * t / 2 * (0.5 + 0.5 * (1 - edge ** 3) + cr * (1 - edge))); }
  geo.computeVertexNormals(); mesh(g, geo, m);
  if (seam) { const pts = []; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2, cx = sg(Math.cos(a)), cy = sg(Math.sin(a)); pts.push(new THREE.Vector3(cx * w / 2 * (1 - 0.05 * (1 - Math.abs(cy))), cy * h / 2 * (1 - 0.05 * (1 - Math.abs(cx))), 0)); } loop(g, pts, 0.38, m); }
  return g;
}
const sideCache = new Map(), twoSided = (m) => { if (!sideCache.has(m)) { const c = m.clone(); c.side = THREE.DoubleSide; sideCache.set(m, c); } return sideCache.get(m); };
function cloth(p, w, d, m, x, y, z, { amp = 1.4, droop = 6, edge = 14, sd = 3, ends = true, seg = 52 } = {}) {
  const geo = new THREE.PlaneGeometry(w, d, seg, seg); geo.rotateX(-Math.PI / 2); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const X = pos.getX(i), Z = pos.getZ(i), ex = Math.max(0, Math.abs(X) - (w / 2 - edge)) / edge, ez = ends === 'none' ? 0 : ends ? Math.max(0, Math.abs(Z) - (d / 2 - edge)) / edge : Math.max(0, Z - (d / 2 - edge)) / edge;
    const wr = (MT.fbm(X * 0.035 + sd, Z * 0.022 + sd, 4) - 0.5) * 2.4 + (MT.fbm(X * 0.11 - sd, Z * 0.09, 3) - 0.5) * 0.9 + 0.5 * Math.sin(X * 0.09 + MT.fbm(X * 0.02, Z * 0.03, 2) * 6);
    const fall = Math.min(1.15, Math.max(ex * ex, ez * ez) + 0.35 * Math.min(ex * ex, ez * ez));
    pos.setXYZ(i, X + (ex > 0 ? -Math.sign(X) * ex * ex * edge * 0.75 : 0), amp * wr * (1 - 0.5 * Math.min(1, fall)) - droop * fall, Z + (ends === true && ez > 0 ? -Math.sign(Z) * ez * ez * edge * 0.75 : 0)); }
  geo.computeVertexNormals(); return mesh(p, geo, twoSided(m), x, y, z);
}
function tleg(p, len, rt, rb, m, x, z, splay = 0.12, cap = null) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.z = -Math.sign(x) * splay; g.rotation.x = Math.sign(z) * splay; p.add(g);
  mesh(g, new THREE.CylinderGeometry(rt, rb, len, 16), m, 0, len / 2, 0);
  if (cap) mesh(g, new THREE.CylinderGeometry(rb * 1.06, rb * 0.95, len * 0.16, 16), cap, 0, len * 0.08, 0);
  return g;
}
const lathe = (p, prof, m, x, y, z, seg = 32) => mesh(p, new THREE.LatheGeometry(prof.map(([r, yy]) => new THREE.Vector2(r, yy)), seg), m, x, y, z);
const woodOf = (f) => { const c = cfin(f); if (c) return c[0] === 'w' ? MT.wood(c[1], { rings: 6, gloss: 0.35 }) : MT.gloss(c[1]); return f === 'marble' ? MT.marble('#EFEBE5') : M('wood', WOODS[f] || WOODS.oak); };
const BRASSY = () => MT.metal('#B8955A', 0.3);
const OLD = { table: B.table, chair: B.chair, bed: B.bed, cab: B.cab };

// ===== 依風格換款式 =====
// 手機沒指定材質時，各風格的預設材質與顏色
const STYLE_FIN = {
  sofa: { modern: { fin: 'leather' }, luxe: { fin: 'flannel' } },
  ksys: { nordic: { fin: 'matte', color: '#F1EEE8', color2: '#EDEBE7' }, japandi: { fin: 'wood', color: '#C9A27A', color2: '#E9E3D8' }, modern: { fin: 'matte', color: '#5A5E64', color2: '#6B655E' }, luxe: { fin: 'fluted', color: '#EFE9DD', color2: '#EFEBE5' } },
  bed: { nordic: { fin: 'fabric', color: '#D9D4CA' }, japandi: { fin: 'wood', color: '#A8784A', color2: '#E6DDCD' }, modern: { fin: 'leather', color: '#4E5156', color2: '#D6D8DA' }, luxe: { fin: 'fabric', color: '#2F3E5C', color2: '#EFEAE2' } },
};
function sofaLegs(s, sk, w, dm, wm, teak, dkm) {
  if (sk === 'japandi') { rbox(s, w - 4, 13.5, dm - 6, teak, 0, 6.75, 0, 1, 3); return; }   // 日式：實木矮座框
  if (sk === 'modern') { for (const sx of [-1, 1]) { const x = sx * (w / 2 - 16); rbox(s, 2.2, 2.2, dm - 16, dkm, x, 1.1, 0, 0.5); for (const sz of [-1, 1]) rbox(s, 2.2, 13.5, 2.2, dkm, x, 6.75, sz * (dm / 2 - 9), 0.5); } return; }   // 現代：黑色金屬雪橇腳
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tleg(s, 14, sk === 'luxe' ? 2 : 2.8, sk === 'luxe' ? 1.1 : 1.5, sk === 'luxe' ? BRASSY() : wm, sx * (w / 2 - 11), sz * (dm / 2 - 10), sk === 'luxe' ? 0.05 : 0.12, sk === 'luxe' ? null : BRASSY());
}
// 茶几：北歐白色桌面＋原木腳／日式矮實木／現代黑色＋鐵框／輕奢大理石＋黃銅
function styleCoffee(g, it, P, o) {
  const { w, d, v } = it, sk = P.sk, round = v === 'round';
  const top = (m, t, y) => { if (round) { const c = mesh(g, new THREE.CylinderGeometry(w / 2, w / 2 - 0.6, t, 56), m, 0, y + t / 2, 0); c.scale.z = d / w; return c; } return rbox(g, w, t, d, m, 0, y + t / 2, 0, Math.min(1.2, t / 2 - 0.1), 3); };
  let h = it.h;
  if (sk === 'japandi') { h = Math.min(h, 36); const wd = MT.wood(WOODS.teak, { rings: 6, gloss: 0.3 }); top(wd, 4.5, h - 4.5);
    if (round) { const b = mesh(g, new THREE.CylinderGeometry(w * 0.3, w * 0.3, h - 4.5, 40), wd, 0, (h - 4.5) / 2, 0); b.scale.z = d / w; } else for (const sx of [-1, 1]) rbox(g, 4.5, h - 4.5, d - 10, wd, sx * (w / 2 - 12), (h - 4.5) / 2, 0, 0.8); }
  else if (sk === 'modern') { const dk = MT.metal('#1E1E20', 0.45); top(MT.gloss('#2A2A2C'), 2, h - 2);
    if (round) for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; rbox(g, 1.6, h - 2, 1.6, dk, Math.cos(a) * w * 0.36, (h - 2) / 2, Math.sin(a) * d * 0.36, 0.4); }
    else for (const sx of [-1, 1]) { const x = sx * (w / 2 - 4); for (const sz of [-1, 1]) rbox(g, 1.6, h - 2, 1.6, dk, x, (h - 2) / 2, sz * (d / 2 - 4), 0.4); rbox(g, 1.6, 1.6, d - 8, dk, x, 0.8, 0, 0.4); } }
  else if (sk === 'luxe') { const br = BRASSY(); top(MT.marble('#EFEBE5'), 2.5, h - 2.5);
    if (round) { const l = lathe(g, [[0.1, 0], [w * 0.22, 0], [w * 0.2, 1.5], [4, 5], [3.2, h * 0.5], [5, h - 4], [w * 0.15, h - 2.5]], br, 0, 0, 0); l.scale.z = d / w; }
    else { for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(g, 1.4, h - 2.5, 1.4, br, sx * (w / 2 - 5), (h - 2.5) / 2, sz * (d / 2 - 5), 0.3); for (const y of [0.7, h - 3.2]) for (const sz of [-1, 1]) rbox(g, w - 10, 1.4, 1.4, br, 0, y, sz * (d / 2 - 5), 0.3); } }
  else { const wd = woodOf('oak'); top(MT.gloss('#F2F0EC'), 2.6, h - 2.6);
    if (round) for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; tleg(g, h - 2.6, 2, 1.2, wd, Math.cos(a) * w * 0.3, Math.sin(a) * d * 0.3, 0.08, null); }
    else for (const sx of [-1, 1]) for (const sz of [-1, 1]) tleg(g, h - 2.6, 2.2, 1.3, wd, sx * (w / 2 - 10), sz * (d / 2 - 9), 0.08, null); }
  if (o.decor && w >= 80) { books(g, -w * 0.16, h, d * 0.05, 2, 0.3); vase(g, w * 0.2, h, -d * 0.1, 0.5, sk === 'japandi' ? '#4A4744' : sk === 'luxe' ? '#C8A464' : sk === 'modern' ? '#8D8D8A' : '#8EA1AE'); }
}
// 4 人餐桌：日式厚實木板腳／現代深色桌面＋黑鐵框／輕奢大理石＋黃銅（北歐維持原木）
function styleDining(g, it, P, o) {
  const { w, d, h } = it, sk = P.sk;
  if (sk === 'japandi') { const wd = MT.wood(WOODS.teak, { rings: 6, gloss: 0.35 }); rbox(g, w, 4.5, d, wd, 0, h - 2.25, 0, 1.2, 3); for (const sx of [-1, 1]) rbox(g, 5, h - 4.5, d - 14, wd, sx * (w / 2 - 14), (h - 4.5) / 2, 0, 1); rbox(g, w - 28, 6, 3, wd, 0, h - 14, 0, 0.8); }
  else { const dk = MT.metal('#1E1E20', 0.45); rbox(g, w, 2.4, d, MT.marble('#4A4B4D'), 0, h - 1.2, 0, 1, 3); for (const sx of [-1, 1]) { const x = sx * (w / 2 - 8); for (const sz of [-1, 1]) rbox(g, 2.4, h - 2.4, 2.4, dk, x, (h - 2.4) / 2, sz * (d / 2 - 6), 0.4); rbox(g, 2.4, 2.4, d - 12, dk, x, h - 3.6, 0, 0.4); rbox(g, 2.4, 2.4, d - 12, dk, x, 1.2, 0, 0.4); } }
  if (!o.decor) return; mesh(g, new THREE.BoxGeometry(Math.min(38, w * 0.3), 0.25, d - 4), MT.fabric(sk === 'japandi' ? '#7D8B5F' : '#8D8D8A', 1), 0, h + 0.13, 0); vase(g, 0, h + 0.25, 0, 1, sk === 'japandi' ? '#4A4744' : '#D9D2C4', 8);
}
// 立燈：北歐原木三腳／日式紙燈籠／現代黑色弧形燈／輕奢黃銅
function styleLamp(g, it, sk) {
  const { w, h } = it, shd = M('emit', '#F6EEDF');
  if (sk === 'japandi') { const dk = MT.flat('#2A2622', 0.6); cyl(g, w * 0.32, w * 0.34, 2, dk, 0, 1, 0, 24); cyl(g, 0.9, 0.9, h - 30, dk, 0, (h - 30) / 2 + 2, 0, 8); const b = mesh(g, new THREE.SphereGeometry(w / 2 + 4, 24, 16), twoSided(shd), 0, h - 22, 0); b.scale.y = 1.15; b.castShadow = false; for (let k = -3; k <= 3; k++) { const r = (w / 2 + 4) * Math.sqrt(1 - (k / 4) ** 2) + 0.2, t = mesh(g, new THREE.TorusGeometry(r, 0.25, 4, 32), MT.flat('#CFC4B0', 0.8), 0, h - 22 + k * (w / 2 + 4) * 1.15 / 4, 0); t.rotation.x = Math.PI / 2; t.castShadow = false; } return; }
  if (sk === 'modern') { const dk = MT.metal('#1E1E20', 0.4); rbox(g, w * 0.7, 4, w * 0.7, MT.marble('#3A3B3D'), 0, 2, 0, 1); const R = 55, pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 0.62; pts.push(new THREE.Vector3((1 - Math.cos(a)) * R * 0.95, 4 + Math.sin(a) * (h - 6), 0)); }
    const tube = mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x - R * 0.95 * 0 , Math.min(p.y, h), 0))), 40, 0.9, 8), dk, 0, 0, 0); tube.castShadow = true; const e = pts[pts.length - 1];
    const sh = mesh(g, new THREE.SphereGeometry(16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), twoSided(dk), e.x, Math.min(e.y, h) - 4, 0); sh.castShadow = false; mesh(g, new THREE.CircleGeometry(14, 24), shd, e.x, Math.min(e.y, h) - 4.2, 0).rotation.x = Math.PI / 2; return; }
  const br = sk === 'luxe' ? BRASSY() : null, sr = w / 2, s = 30;
  if (br) { cyl(g, sr * 0.7, sr * 0.75, 2.4, br, 0, 1.2, 0, 32); cyl(g, 1, 1, h - s, br, 0, (h - s) / 2 + 2, 0, 10); cyl(g, 1, 1, s + 6, br, 0, h - (s + 6) / 2, 0, 10);
    const geo = new THREE.CylinderGeometry(sr * 0.7, sr, s, 48, 1, true), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.04 * Math.cos(a * 24); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals(); const m = mesh(g, geo, twoSided(shd), 0, h - s / 2, 0); m.castShadow = false;
    for (const [r, y] of [[sr * 0.7, h], [sr, h - s]]) { const t = mesh(g, new THREE.TorusGeometry(r, 0.4, 6, 40), br, 0, y, 0); t.rotation.x = Math.PI / 2; } return; }
  B.lamp(g, Object.assign({}, it, { v: 'tripod' }));   // 北歐：原木三腳
}
B.sofa = (g, it, P, o) => {
  const { w, d, h, v } = it, fin = it.fin || (v === 'leather' ? 'leather' : 'linen'), lea = fin === 'leather', kind = fin === 'flannel' ? 'flannel' : fin === 'weave' ? 'herring' : 'linen', f = lea ? MT.leather(P.fabric) : MT.fabric(P.fabric, 5, kind), fc = lea ? f : MT.fabric(P.fabric, 3, kind), wm = woodOf(P.wood);
  if (v === 'stool') { for (const sx of [-1, 1]) for (const sz of [-1, 1]) tleg(g, 12, 2.4, 1.4, wm, sx * (w / 2 - 7), sz * (d / 2 - 7), 0.1, BRASSY()); cushion(g, w, h - 11, d, fc, 0, 11 + (h - 11) / 2, 0, { r: 6, bulge: 0.12 }); return; }
  const sk = P.sk, isL = v === 'L' || v === 'Lr', dm = isL ? 95 : d, arm = sk === 'japandi' ? 7 : sk === 'modern' ? 14 : Math.max(12, Math.min(20, w * 0.09)), s = new THREE.Group(); s.position.z = -(d - dm) / 2; g.add(s);
  const teak = MT.wood(WOODS.teak, { rings: 6, gloss: 0.3 }), dkm = MT.metal('#1E1E20', 0.45);
  sofaLegs(s, sk, w, dm, wm, teak, dkm);
  rbox(s, w - 3, 14, dm - 3, f, 0, 20.5, 0, sk === 'modern' ? 1.5 : 3.5, 5);
  rbox(s, w - 2, h - 32, 16, f, 0, 14 + (h - 32) / 2 + 4, -dm / 2 + 9, sk === 'modern' ? 2.5 : 7.5, 6);
  for (const sx of [-1, 1]) {
    if (sk === 'japandi') { rbox(s, arm, h - 34, dm - 1, teak, sx * (w / 2 - arm / 2), (h - 34) / 2 + 13.5, 0, 1.6, 3); continue; }   // 日式：實木扶手
    rbox(s, arm, h - 38, dm - 1, f, sx * (w / 2 - arm / 2), 14 + (h - 38) / 2 + 3.5, 0, sk === 'modern' ? 2 : Math.min(sk === 'luxe' ? 10 : 9, arm / 2 - 0.5), 6);
  }
  const inner = w - 2 * arm, n = Math.max(1, Math.round(inner / 72)), cw = inner / n;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    cushion(s, cw - 0.6, 15, dm - 23, fc, x, 35, 10.5, { r: 5.5, sd: i * 5 + 1 });
    const b = cushion(s, cw - 2.5, 18, h - 47, fc, x, 40.5 + (h - 47) / 2, -dm / 2 + 26, { r: 7.5, bulge: 0.3, sd: i * 3 + 9 }); b.rotation.x = Math.PI / 2 - 0.22;
  }
  if (isL) { const cwid = 92, sx = v === 'L' ? 1 : -1, x = sx * (w / 2 - arm - cwid / 2), z = dm / 2 + (d - dm) / 2; rbox(s, cwid, 14, d - dm + 2, f, x, 20.5, z, 3.5, 5); cushion(s, cwid - 1, 15, d - dm, fc, x, 35, z + 0.5, { r: 5.5, sd: 21 }); for (const zz of [-1, 1]) if (sk !== 'japandi' && sk !== 'modern') tleg(s, 14, 2.8, 1.5, sk === 'luxe' ? BRASSY() : wm, x + sx * (cwid / 2 - 10), z + zz * ((d - dm) / 2 - 9) + 0.01, 0.1, BRASSY()); }
  if (o.decor && w >= 140) {
    pillow(s, 46, 46, 17, MT.fabric(P.accent, 5), -inner / 2 + 25, 64, -dm / 2 + 41, { sd: 2 }).rotation.set(-0.3, 0.28, 0.1);
    pillow(s, 42, 42, 15, MT.fabric('#EAE3D5', 2, 'boucle'), -inner / 2 + 54, 61, -dm / 2 + 45, { sd: 5 }).rotation.set(-0.34, -0.12, -0.13);
    if (w >= 190) pillow(s, 54, 30, 14, MT.fabric(shade(P.fabric, 0.62), 5), inner / 2 - 32, 58, -dm / 2 + 43, { sd: 8 }).rotation.set(-0.32, -0.22, 0.05);
    if (w >= 190 && !isL) cloth(s, arm + 22, 76, MT.fabric('#E9E2D4', 5, 'knit'), w / 2 - arm / 2 - 1, 14 + h - 38 + 5.2, 4, { amp: 0.35, droop: 22, edge: 12, sd: 11, seg: 36 });
  }
};

// 圓角矩形一圈的滾邊（車線包邊），在 XY 平面；rot 用來轉到其他平面
// 擬真枕頭：前後兩片布在周圍車縫（邊緣扁、中間鼓），四角微尖、從角往中間的放射皺褶；flange＝歐式枕的平邊，dent＝睡枕中間的頭部凹陷
function softPillow(p, w, h, t, m, x, y, z, { sd = 1, flange = 0, dent = 0, pipe = null } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const iw = w - 2 * flange, ih = h - 2 * flange;
  for (const side of [1, -1]) {
    const geo = new THREE.PlaneGeometry(iw, ih, 44, 34), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const X = pos.getX(i), Y = pos.getY(i), u = X / (iw / 2), v = Y / (ih / 2), au = Math.abs(u), av = Math.abs(v);
      const puff = Math.pow(Math.max(0, 1 - Math.pow(au, 2.2)), 0.42) * Math.pow(Math.max(0, 1 - Math.pow(av, 2.2)), 0.42);
      const corner = Math.pow(au * av, 3), ang = Math.atan2(v, u), crease = Math.pow(Math.abs(Math.sin(ang * 5 + sd)), 6) * Math.max(0, Math.min(au, av) - 0.35) * 0.9;
      const wr = (MT.fbm(u * 1.6 + sd * 3, v * 1.6 + sd + side, 3) - 0.5) * 0.1 + (MT.fbm(u * 7 + sd, v * 7 - sd, 2) - 0.5) * 0.06;
      const hd = side > 0 && dent ? dent * Math.exp(-(u * u * 2.2 + (v + 0.05) * (v + 0.05) * 3)) : 0;
      pos.setXYZ(i, X * (1 + 0.035 * corner), Y * (1 + 0.035 * corner), side * (t / 2) * Math.max(0.02, puff * (1 - crease * 0.6 + wr) - hd)); }
    if (side < 0) geo.index.array.reverse();
    geo.computeVertexNormals(); mesh(g, geo, m); }
  if (flange) { const sh = new THREE.Shape(), o = [w / 2, h / 2], ii = [iw / 2, ih / 2]; sh.moveTo(-o[0], -o[1]); sh.lineTo(o[0], -o[1]); sh.lineTo(o[0], o[1]); sh.lineTo(-o[0], o[1]); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-ii[0], -ii[1]); hole.lineTo(-ii[0], ii[1]); hole.lineTo(ii[0], ii[1]); hole.lineTo(ii[0], -ii[1]); hole.closePath(); sh.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1 }); fg.translate(0, 0, -0.12); mesh(g, fg, m); }
  if (pipe) piping(g, iw + 0.4, ih + 0.4, 2, 0.45, pipe, 0, 0, 0);
  return g;
}
// 方盒投影 UV：每一面依實際尺寸貼圖（cm 公分一張），布紋不會被拉長
function boxUV(m, cm) { const geo = m.geometry = m.geometry.clone(), p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); uv.setXY(i, (ay >= ax && ay >= az ? X : ax >= az ? Z : X) / cm, (ay >= ax && ay >= az ? Z : Y) / cm); } return m; }
function piping(g, w, h, r, rad, m, x, y, z, rot = null) {
  r = Math.min(r, w / 2 - 0.1, h / 2 - 0.1); const pts = [], cs = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI], [w / 2 - r, -h / 2 + r, Math.PI * 1.5]];
  for (const [cx, cy, a0] of cs) for (let k = 0; k <= 6; k++) { const a = a0 + (k / 6) * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0)); }
  const t = mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 220, rad, 6, true), m, x, y, z); if (rot) t.rotation.set(...rot); return t;
}
B.bed = (g, it, P, o) => {
  // 精緻版軟床：滾邊包覆床架、直條車縫軟包床頭、滾邊床墊、厚羽絨被＋反折、床尾針織毯＋流蘇毯、歐式方枕／睡枕／腰枕／圓筒枕
  const { w, d, h, v } = it; if (v === 'bunk') return OLD.bed(g, it, P);
  const pick = it.fin === 'fabric' || it.fin === 'leather' || it.fin === 'wood', hc = it.color && it.color[0] === '#' ? it.color : null, wood = it.fin === 'wood';
  const base = pick ? hc : '#E2D8C5', hb = it.fin === 'leather' ? MT.leather(base) : wood ? MT.wood(base, { rings: 6, gloss: 0.3 }) : MT.fabric(base, 3, 'boucle');
  const pipeM = it.fin === 'leather' ? MT.leather(shade(base, 0.9)) : wood ? MT.wood(shade(base, 0.85), { rings: 4 }) : MT.fabric(shade(base, 0.93), 2, 'linen');
  const mat = MT.fabric('#F7F6F2', 1, 'quilt'), sheetC = it.color2 || '#F4F2EC', duv = MT.fabric(sheetC, 10, 'sateen'), duvIn = MT.fabric(shade(sheetC, 0.96), 10, 'sateen');
  const HB = 14, hh = Math.max(70, Math.min(h, 100) - 6), fz = (HB - 4) / 2, fd = d - HB + 4, two = w >= 140, kid = w < 95;
  // 床架：內縮的深色踢腳（看起來懸浮）＋滾邊包覆框
  rbox(g, w - 16, 8, fd - 16, MT.flat('#2A2A2C', 0.7), 0, 4, fz, 0.4);
  rbox(g, w, 28, fd, hb, 0, 8 + 14, fz, 1.2, 3);
  if (!wood) for (const yy of [8.6, 35.6]) piping(g, w + 0.6, fd + 0.6, 1.2, 0.6, pipeM, 0, yy, fz, [-Math.PI / 2, 0, 0]);   // 直角床架，上下車線滾邊
  // 床頭：後層大板（滾邊）＋前層直條車縫軟包；木頭款改成實木板＋細溝
  const bz = -d / 2 + HB / 2; rbox(g, w + 12, hh, HB, hb, 0, hh / 2 + 2, bz, 1.2, 3);
  if (!wood) piping(g, w + 12.4, hh + 0.4, 1.2, 0.6, pipeM, 0, hh / 2 + 2, bz + HB / 2 - 0.4);
  const fw = w - 16, fh = hh - 34, fy = 36 + fh / 2;
  if (wood) { rbox(g, fw, fh, 4, hb, 0, fy, bz + HB / 2 + 2, 0.6); for (let k = 1; k < Math.round(fw / 14); k++) box(g, 0.5, fh - 4, 0.6, MT.flat('#3A2E24', 0.8), -fw / 2 + k * fw / Math.round(fw / 14), fy, bz + HB / 2 + 4.1); }
  else { const n = Math.max(3, Math.round(fw / 22)), cw = fw / n; for (let k = 0; k < n; k++) { const c = cushion(g, cw - 0.6, 9, fh, hb, -fw / 2 + cw * (k + 0.5), fy, bz + HB / 2 + 4, { r: 1.5, bulge: 0.3, pipe: false, sd: k + 1 }); c.rotation.x = Math.PI / 2; } }
  // 床墊：上下兩圈白色滾邊
  const mw = w - 16, md = fd - 16, mz = fz + 2, top = mz - md / 2, my = 46;
  boxUV(rbox(g, mw, 22, md, mat, 0, my, mz, 2, 3), 72);   // 菱格絎縫床墊
  for (const yy of [my + 10.6]) piping(g, mw + 0.2, md + 0.2, 2, 0.6, MT.fabric('#EDEBE6', 3), 0, yy, mz, [-Math.PI / 2, 0, 0]);
  const T = my + 11;   // 床墊上緣
  cloth(g, mw + 2, md * 0.42, MT.fabric('#F8F7F3', 10, 'sateen'), 0, T + 0.3, top + md * 0.21, { amp: 0.25, droop: 3, edge: 4, sd: 2, ends: false });   // 床頭這段露出的床單
  // 羽絨被：有厚度的被身＋往下垂的被緣＋床頭反折
  const dz0 = top + md * 0.36, dl = md * 0.64 + 6, dzc = dz0 + dl / 2;
  cloth(g, mw + 42, dl, twoSided(duv), 0, T + 4, dzc, { amp: 1.3, droop: 15, edge: 14, sd: 6, ends: false });
  cloth(g, mw + 44, 24, twoSided(duvIn), 0, T + 6.2, dz0 + 10, { amp: 1.1, droop: 15, edge: 14, sd: 7 });   // 床頭反折
  // 床尾：米白針織毯＋焦糖流蘇毯
  const ft = mz + md / 2;
  cloth(g, mw + 48, 70, twoSided(MT.fabric('#E9E2D6', 5, 'knit')), 0, T + 7.4, ft - 15, { amp: 0.6, droop: 30, edge: 16, sd: 9 });
  const tw = mw + 62, tx0 = -3, tz = ft - 46, ty = T + 8.6; cloth(g, tw, 44, twoSided(MT.fabric('#B08260', 5, 'herring')), tx0, ty, tz, { amp: 0.7, droop: 24, edge: 18, sd: 11, ends: 'none' });   // 比米白毯寬一點，兩側垂在米白毯外面
  if (o.decor) { const fr = []; for (const sx of [-1, 1]) for (let q = -20; q <= 20; q += 1.6) fr.push([tx0 + sx * (tw / 2 - 13.5), ty - 24 - 3.4, tz + q]); const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.2, 6.4, 4), MT.fabric('#9E7352', 2), fr.length), m4 = new THREE.Object3D(); fr.forEach(([x, y, z], k) => { m4.position.set(x, y, z); m4.rotation.set((k % 3 - 1) * 0.08, 0, (k % 2 ? 0.06 : -0.06)); m4.updateMatrix(); im.setMatrixAt(k, m4.matrix); }); im.castShadow = true; g.add(im); }   // 流蘇
  // 枕頭：（雙人）歐式方枕（平邊）靠床頭＋兩個緞面睡枕（頭部凹陷）＋灰色毛圈抱枕、鏽紅亞麻腰枕（滾邊）、圓筒枕
  const pz = top + 6, F = (c, k = 'linen', rp = 9) => twoSided(MT.fabric(c, rp, k));
  if (two && o.decor) for (const sx of [-1, 1]) softPillow(g, 60, 52, 20, F(sx < 0 ? '#CFC8BA' : '#C8CCD0', 'flannel', 5), sx * mw / 4.3, T + 25, pz + 1, { sd: 2 + sx, pipe: MT.fabric(sx < 0 ? '#BDB5A6' : '#B5B9BE', 4, 'flannel') }).rotation.set(-0.28, -sx * 0.06, sx * 0.03);   // 後排方枕：素面法蘭絨＋同色滾邊
  const sp = two ? mw / 2 - 8 : mw - 14;
  for (const sx of two ? [-1, 1] : [0]) softPillow(g, sp, kid ? 38 : 48, 20, F('#F8F7F4', 'sateen', 7), sx * (mw / 4), T + 15, pz + (two && o.decor ? 32 : 14), { sd: 4 + sx, dent: 0.22 }).rotation.set(-Math.PI / 2 + 0.5, 0, sx * 0.02);
  if (o.decor) {
    if (!kid) softPillow(g, two ? 45 : 40, 45, 19, F('#AEB2B6', 'boucle', 4), two ? 10 : 0, T + 19, pz + 53, { sd: 8 }).rotation.set(-0.5, 0.12, 0.06);
    softPillow(g, two ? 56 : 42, 32, 15, F('#7A3B27', 'linen', 12), two ? -36 : 0, T + 12, pz + 74, { sd: 9, pipe: MT.fabric('#5E2C1D', 4, 'linen') }).rotation.set(-0.78, 0.1, 0);   // 鏽紅腰枕
    // （圓筒枕拿掉，避免跟睡枕穿插）
  }
};

function vase(g, x, y, z, s = 1, color = '#D9D2C4', stems = 0) {
  lathe(g, [[0.1, 0], [5.4 * s, 0], [7.6 * s, 5.5 * s], [7 * s, 13 * s], [3 * s, 20 * s], [2.4 * s, 25 * s], [3.4 * s, 27.5 * s]], MT.ceramic(color), x, y, z);
  for (let i = 0; i < stems; i++) { const a = i * 0.72 + 0.3, t = 0.18 + (i % 3) * 0.08, L = (34 + (i % 4) * 5) * s, st = mesh(g, new THREE.CylinderGeometry(0.18, 0.28, L, 5), MT.flat('#6B5A3E'), x + Math.cos(a) * L * t * 0.5, y + 26 * s + L * 0.48, z + Math.sin(a) * L * t * 0.5); st.rotation.set(Math.sin(a) * t, 0, -Math.cos(a) * t);
    for (let j = 0; j < 5; j++) { const yy = 0.35 + j * 0.14, lf = mesh(g, new THREE.SphereGeometry(2.4 * s, 8, 6), MT.flat(['#55803F', '#456E38', '#6C9655'][(i + j) % 3], 0.55), x + Math.cos(a) * L * t * yy * 1.05 + Math.cos(a + j * 2.4) * 2.6, y + 26 * s + L * yy, z + Math.sin(a) * L * t * yy * 1.05 + Math.sin(a + j * 2.4) * 2.6); lf.scale.set(1, 0.18, 0.5); lf.rotation.set(0.4 * Math.sin(j), a + j * 2.4, 0.5); } }
}
function books(g, x, y, z, n = 3, ry = 0) { for (let i = 0; i < n; i++) rbox(g, 26 - i * 2, 2.6, 19 - i, MT.flat(['#E9E2D6', '#5E6B7A', '#C9B8A0', '#7C8471'][i % 4], 0.85), x, y + 1.3 + i * 2.6, z, 0.5).rotation.y = ry + i * 0.13; }

// ── 岩板餐桌（參考實景）：圓角白岩板桌面＋深灰薄邊、深灰圓弧板式桌腳；桌上預設放玻璃花瓶插枝葉、托盤擺飾
function rrShape(w, d, r) { const s = new THREE.Shape(), x = w / 2, z = d / 2; r = Math.min(r, x - 0.1, z - 0.1); s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z); s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r); s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z); return s; }
function slabXZ(g, shape, t, m, y) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelSize: Math.min(0.6, t * 0.3), bevelThickness: Math.min(0.6, t * 0.3), bevelSegments: 2, curveSegments: 10 });
  // 擠出形狀的貼圖座標是公分（一張桌面會重複上百次，大理石紋就糊成一片），改成整個面只鋪一張
  geo.computeBoundingBox(); const bb = geo.boundingBox, span = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, 1), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - bb.min.x) / span, (uv.getY(i) - bb.min.y) / span);
  geo.rotateX(Math.PI / 2); return mesh(g, geo, m, 0, y + t, 0);
}
function branchTree(g, x, y, z, H, seed = 1) {
  let rs = seed * 9301 + 49297; const rnd = () => ((rs = (rs * 9301 + 49297) % 233280) / 233280);
  const bark = MT.flat('#5B4636', 0.85), up = new THREE.Vector3(0, 1, 0), leaves = [];
  const seg = (p0, dir, len, r, dep) => {
    const p1 = p0.clone().addScaledVector(dir, len), m = mesh(g, new THREE.CylinderGeometry(r * 0.72, r, len, 6), bark, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2); m.quaternion.setFromUnitVectors(up, dir); m.castShadow = true;
    if (dep <= 3) for (let k = 0; k < (dep === 0 ? 12 : dep === 1 ? 9 : 5); k++) { const t = 0.25 + rnd() * 0.75; leaves.push([p0.clone().lerp(p1, t).add(new THREE.Vector3((rnd() - 0.5) * 7, (rnd() - 0.3) * 5, (rnd() - 0.5) * 7)), rnd() * 6.28, rnd()]); }
    if (dep === 0) return;
    const n = dep >= 3 ? 2 : 3;
    for (let k = 0; k < n; k++) { const a = rnd() * 6.28, sp = 0.55 + rnd() * 0.6, nd = dir.clone().multiplyScalar(1.1).add(new THREE.Vector3(Math.cos(a) * sp, 0.25, Math.sin(a) * sp)).normalize(); seg(p1, nd, len * (0.74 + rnd() * 0.16), r * 0.64, dep - 1); }
  };
  seg(new THREE.Vector3(x, y, z), new THREE.Vector3(0.18, 1, 0.06).normalize(), H * 0.3, 1.4, 4);
  const lg = new THREE.PlaneGeometry(3.6, 1.8); lg.translate(1.8, 0, 0);
  const im = new THREE.InstancedMesh(lg, twoSided(MT.flat('#FFFFFF', 0.7)), leaves.length), o = new THREE.Object3D(), col = new THREE.Color();
  leaves.forEach(([p, a, t], i) => { o.position.copy(p); o.rotation.set((t - 0.5) * 1.6, a, -0.4 + t * 0.8); o.scale.setScalar(0.7 + t * 0.4); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.set(t > 0.6 ? '#8CC152' : t > 0.3 ? '#5E9A38' : '#4C7F2E')); });
  im.castShadow = true; g.add(im);
}
function slabTable(g, it, o) {
  const { w, d, h } = it, f = it.color && it.color[0] === '#' ? it.color : '#EFEBE5';
  const top = it.fin === 'wood' ? MT.wood(f, { rings: 6, gloss: 0.45 }) : it.fin === 'paint' ? MT.gloss(f) : MT.marble(f), base = MT.flat('#55575A', 0.42);
  slabXZ(g, rrShape(w, d, 11), 2, top, h - 2.6); slabXZ(g, rrShape(w - 1.2, d - 1.2, 10.5), 0.9, MT.flat('#3A3B3D', 0.4), h - 3.6);
  const bw = w * 0.56, bd = Math.max(26, d * 0.36); slabXZ(g, rrShape(bw, bd, bd / 2 - 0.2), h - 4.2, base, 0);
  if (!o.decor) return;
  // 玻璃花瓶＋枝葉
  const vx = -w * 0.14, vz = -d * 0.05, vh = 40;
  lathe(g, [[0, 0], [6.5, 0], [7, 2], [7, 4], [6.2, 5], [6.4, vh * 0.55], [6.6, vh - 1], [7, vh]], MT.flat('#7E4A3C', 0.12), vx, h, vz);
  cyl(g, 7.2, 7.2, 1.2, MT.flat('#7A4A3C', 0.3), vx, h + 3.2, vz, 24); cyl(g, 7.4, 7.4, 1, MT.flat('#7A4A3C', 0.3), vx, h + 6, vz, 24);
  branchTree(g, vx, h + 4, vz, 95, 7);
  // 托盤＋書＋小白公仔
  const tx = w * 0.3, tz = -d * 0.12; rbox(g, 28, 1.2, 20, MT.flat('#2A2B2D', 0.4), tx, h + 0.6, tz, 0.5).rotation.y = 0.18;
  rbox(g, 22, 2.6, 16, MT.flat('#EDE6D8', 0.8), tx, h + 2.5, tz, 0.4).rotation.y = 0.12; rbox(g, 20, 2, 14, MT.flat('#8E9AA6', 0.8), tx, h + 4.8, tz, 0.4).rotation.y = 0.24;
  const fig = MT.flat('#F2F0EC', 0.45), fy = h + 5.8; rbox(g, 5, 7, 3.6, fig, tx, fy + 3.5, tz, 1.6); mesh(g, new THREE.SphereGeometry(3.6, 18, 14), fig, tx, fy + 10, tz); for (const sx of [-1, 1]) { mesh(g, new THREE.SphereGeometry(1.4, 12, 10), fig, tx + sx * 2.8, fy + 13, tz); rbox(g, 1.8, 6, 1.8, fig, tx + sx * 3.4, fy + 3.6, tz, 0.8).rotation.z = sx * 0.3; }
}
// ── 皮革扶手餐椅（參考實景）：米白外殼包著焦糖色皮革內襯，椅背往前慢慢降低成扶手；深色細腳＋銅色腳套
function shellChair(g, it, o) {
  const { w, d, h } = it, inC = it.fin && it.color && it.color[0] === '#' ? it.color : '#B8714A', inner = it.fin === 'fabric' ? MT.fabric(inC, 2) : MT.leather(inC), outer = MT.leather('#ECE5D9'), leg = MT.flat('#2A2A2C', 0.4), sh = 46, R = w / 2 - 1, zc = -d / 2 + R + 1;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tleg(g, sh - 5, 1.7, 0.9, leg, sx * (w / 2 - 10), zc + sz * (R - 10) + (sz > 0 ? 2 : 0), 0.06, BRASSY());
  const shell = (r, mat, t0) => { const span = Math.PI * 1.22, H = h - sh + 6, geo = new THREE.CylinderGeometry(r, r * 0.9, H, 40, 8, true, Math.PI - span / 2, span), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i) + H / 2, a = Math.abs(Math.atan2(x, -z)) / (span / 2), k = 1 - 0.62 * Math.pow(a, 1.6); p.setY(i, y * k); p.setZ(i, z * (1 + 0.04 * y / H)); }
    geo.computeVertexNormals(); return mesh(g, geo, twoSided(mat), 0, sh - 6 + t0, zc); };
  shell(R, outer, 0); shell(R - 2.2, inner, 0.5);
  const sg = new THREE.CylinderGeometry(R - 1, R - 2, 5, 40, 1, false); sg.scale(1, 1, (d - 4) / (2 * R)); mesh(g, sg, outer, 0, sh - 4, zc + 1);
  const cu = new THREE.CylinderGeometry(R - 3, R - 3, 5, 40); cu.scale(1, 1, (d - 8) / (2 * R)); const c = mesh(g, cu, inner, 0, sh + 0.5, zc + 2); c.geometry = smooth(c.geometry);
}
B.table = (g, it, P, o) => {
  const { w, d, v } = it; if (v === 'stoolseat' || v === 'fmirror') return OLD.table(g, it, P);
  if (v === 'slab') return slabTable(g, it, o);
  if (P.sk && !it.fin && it.cat === 'coffee') return styleCoffee(g, it, P, o);
  if (P.sk && !it.fin && it.cat === 'dtable' && !v && P.sk !== 'nordic') { if (P.sk === 'luxe') it = Object.assign({}, it, { color: 'marble' }); else return styleDining(g, it, P, o); }
  const h = v === 'mirror' ? 75 : it.h, f = it.color, marble = f === 'marble', painted = f === 'white' || f === 'black' || f === 'gray', low = h < 62;
  let top = marble ? MT.marble('#EFEBE5') : painted ? MT.gloss(WOODS[f]) : MT.wood(WOODS[f] || WOODS.oak, { rings: 6, gloss: 0.45 }), lg = marble ? BRASSY() : f === 'black' ? MT.metal('#1E1E20', 0.45) : woodOf(f);
  if (f && f[0] === '#' && (it.fin === 'wood' || it.fin === 'paint' || it.fin === 'marble')) {   // 手機上個別選的桌面材質＋顏色
    const dark = new THREE.Color(f).getHSL({}).l < 0.3;
    top = it.fin === 'marble' ? MT.marble(f) : it.fin === 'paint' ? MT.gloss(f) : MT.wood(f, { rings: 6, gloss: 0.45 });
    lg = it.fin === 'marble' ? (dark ? MT.metal('#1E1E20', 0.45) : BRASSY()) : it.fin === 'paint' ? (dark ? MT.metal('#1E1E20', 0.45) : MT.gloss(f)) : MT.wood(f, { rings: 6, gloss: 0.3 });
  }
  if (v === 'round') {
    mesh(g, new THREE.CylinderGeometry(w / 2, w / 2 - 1.2, 3, 56), top, 0, h - 1.5, 0).scale.z = d / w;
    if (!low) { lathe(g, [[0.1, 0], [w * 0.27, 0], [w * 0.25, 2.5], [5, 6], [4, h * 0.5], [6.5, h - 5], [w * 0.16, h - 3]], lg, 0, 0, 0).scale.z = d / w; }
    else for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, L = tleg(g, h - 3, 2, 1.2, lg, Math.cos(a) * w * 0.3, Math.sin(a) * d * 0.3, 0, null); L.rotation.set(Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14); }
  } else {
    rbox(g, w, 2.8, d, top, 0, h - 1.4, 0, 1.2, 3);
    if (!low) rbox(g, w - 30, 6, d - 30, lg, 0, h - 5.8, 0, 1);
    const ix = low ? 8 : 15, iz = low ? 8 : 14, rt = low ? 2.2 : 3.3, rb = low ? 1.3 : 1.7;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) tleg(g, h - 2.8, rt, rb, lg, sx * Math.max(4, w / 2 - ix), sz * Math.max(4, d / 2 - iz), w > 60 ? 0.1 : 0.05, null);
    if (low && w > 60) rbox(g, w - 15, 1.8, d - 15, top, 0, 13, 0, 0.8);
    if (it.cat === 'desk') { rbox(g, w * 0.3, 11, d - 14, lg, w / 2 - w * 0.15 - 12, h - 8.3, 0, 0.8); rbox(g, 10, 1, 1.6, BRASSY(), w / 2 - w * 0.15 - 12, h - 8.3, d / 2 - 6.4, 0.3); }
    if (it.cat === 'dresser' && w >= 70) for (const sx of [-1, 1]) { rbox(g, w * 0.28, 9, d - 10, lg, sx * w * 0.27, h - 7.3, 0, 0.8); rbox(g, 8, 1, 1.6, BRASSY(), sx * w * 0.27, h - 7.3, d / 2 - 4.4, 0.3); }
    if (v === 'mirror') { const mh = it.h - h, mm = mesh(g, new THREE.CylinderGeometry(w * 0.3, w * 0.3, 2.2, 48), BRASSY(), 0, h + mh / 2, -d / 2 + 1.6); mm.rotation.x = Math.PI / 2; mm.scale.z = 1; mm.scale.y = 1; mm.scale.x = 1; mm.scale.set(1, 1, mh / (w * 0.6)); const mf = mesh(g, new THREE.CylinderGeometry(w * 0.3 - 1.4, w * 0.3 - 1.4, 0.5, 48), MT.mirror(), 0, h + mh / 2, -d / 2 + 2.9); mf.rotation.x = Math.PI / 2; mf.scale.set(1, 1, (mh - 2.8) / (w * 0.6 - 2.8)); }
  }
  if (!o.decor) return;
  if (it.cat === 'dtable') {
    if (v !== 'round') mesh(g, new THREE.BoxGeometry(Math.min(38, w * 0.3), 0.25, d - 4), MT.fabric('#A9A294', 1), 0, h + 0.13, 0);
    vase(g, 0, h + 0.25, 0, 1, '#D9D2C4', 8);
    if (w >= 110) for (const [x, z] of [[-w / 4, -d / 4 - 3], [w / 4, d / 4 + 3]]) { lathe(g, [[0, 0.5], [7.5, 0.5], [12.5, 2.2], [13, 2.6], [7.5, 1.1], [0, 1.1]], MT.ceramic('#EEEAE2'), x, h - 0.5, z); lathe(g, [[0, 0.5], [4.5, 0.5], [7, 3.6], [7.3, 3.8], [4.5, 1], [0, 1]], MT.ceramic('#3F5A54'), x, h + 0.1, z); }
  } else if (it.cat === 'coffee' && w >= 80) { books(g, -w * 0.16, h, d * 0.05, 2, 0.3); vase(g, w * 0.2, h, -d * 0.1, 0.5, '#3F5A54'); }
  else if (it.cat === 'side' || it.cat === 'nstand') vase(g, 0, h, 0, 0.42, '#EEEAE2');
};

B.chair = (g, it, P, o) => {
  const { w, d, h, v } = it; if (v === 'bench') return OLD.chair(g, it, P);
  if (v === 'shell') return shellChair(g, it, o);
  const sk = !it.fin && !v ? P.sk : null; if (sk === 'luxe') return shellChair(g, Object.assign({}, it, { w: 52, d: 54, fin: 'fabric', color: '#2F3E5C' }), o);
  const hexc = it.color && it.color[0] === '#', pick = hexc && (it.fin === 'wood' || it.fin === 'paint' || it.fin === 'fabric');
  let wm = hexc ? woodOf(P.wood) : woodOf(it.color), f = MT.fabric(hexc ? it.color : '#D9D3C6', 2, 'boucle'); const sh = v === 'bar' ? 71 : 44.5;
  if (sk === 'japandi') { wm = MT.wood(WOODS.teak, { rings: 6, gloss: 0.35 }); f = MT.fabric('#C4A47A', 2, 'herring'); } else if (sk === 'modern') { wm = MT.metal('#1E1E20', 0.45); f = MT.leather('#2E2F31'); }
  const pv = sk === 'japandi' || sk === 'modern' ? 'pad' : v;
  if (pick) { wm = it.fin === 'wood' ? MT.wood(it.color, { rings: 6, gloss: 0.35 }) : it.fin === 'paint' ? MT.gloss(it.color) : MT.fabric(it.color, 2, 'boucle'); f = it.fin === 'fabric' ? wm : MT.fabric(shade(it.color, 1.12), 2, 'boucle'); }   // 整張椅子同一個顏色
  for (const sx of [-1, 1]) { tleg(g, sh, 2, 1.15, wm, sx * (w / 2 - 4.5), d / 2 - 5.5, 0.07, null); const b = mesh(g, new THREE.CylinderGeometry(1.35, 1.15, h + 2, 14), wm, sx * (w / 2 - 4.5), h / 2 - 0.5, -d / 2 + 6); b.rotation.x = -0.1; b.rotation.z = -sx * 0.03; }
  rbox(g, w - 5, 3.2, d - 8, wm, 0, sh - 0.5, 0, 1.4); rbox(g, w - 12, 2.4, 2.4, wm, 0, sh * 0.62, d / 2 - 6.5, 1); for (const sx of [-1, 1]) rbox(g, 2.2, 2.4, d - 14, wm, sx * (w / 2 - 5), sh * 0.55, 0, 1);
  if (v === 'bar') rbox(g, w - 10, 1.6, 1.6, MT.metal('#AEB3B8'), 0, 26, d / 2 - 5.6, 0.6);
  if (v !== 'bar' || true) cushion(g, w - 4, pv === 'pad' ? 6 : 3.2, d - 8, pv === 'pad' || v === 'bar' ? f : wm, 0, sh + (pv === 'pad' ? 3.9 : 2.4), 0.6, { r: pv === 'pad' ? 2.7 : 1.4, bulge: pv === 'pad' ? 0.35 : 0.1, pipe: pv === 'pad' });
  const bh = Math.min(22, (h - sh) * 0.5), bend = (geo) => { const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, pos.getZ(i) + 0.013 * x * x); } return smooth(geo); };
  // 椅背柱往後斜，椅背板兩端往前彎：算出柱子在椅背高度的位置，讓板子兩端剛好嵌進柱子
  const by = h - bh / 2 - 1, postZ = -d / 2 + 6 - Math.tan(0.1) * (by - (h / 2 - 0.5)), e = 0.013 * ((w - 5) / 2 - 2) ** 2, bz = postZ - e;
  mesh(g, bend(new RoundedBoxGeometry(w - 5, bh, 2.8, 4, 1.2)), wm, 0, by, bz).rotation.x = -0.1;
  if (pv === 'pad') mesh(g, bend(new RoundedBoxGeometry(w - 9, bh - 5, 3.4, 4, 1.6)), f, 0, by, bz + 1.7).rotation.x = -0.1;
};

B.rug = (g, it) => {
  const { w, d, v } = it, pat = it.fin && it.fin !== 'plain' && it.color && it.color[0] === '#', m = pat ? MT.rugPattern(it.fin, it.color, w / d) : MT.rugPile(it.color || '#D8D2C6');   // 條紋／幾何／波斯花紋
  if (v === 'round') { const r = mesh(g, new THREE.CylinderGeometry(w / 2, w / 2, 1.2, 64), m, 0, 0.6, 0); r.castShadow = false; return; }
  rbox(g, w, 1.2, d, m, 0, 0.6, 0, 0.5, 2).castShadow = false;
};

B.tv = (g, it) => { const { w, h } = it; rbox(g, w, h, 2.2, MT.flat('#0C0D0F', 0.3), 0, h / 2, 0, 0.7); mesh(g, new THREE.PlaneGeometry(w - 3.6, h - 3.6), MT.gloss('#05070A'), 0, h / 2, 1.15).userData.screen = true; };   // 四周留 1.8cm 黑框；screen 標記給導覽播影片用

B.cab = (g, it, P, o) => {
  if (it.cat === 'ward' && WARD[it.v]) { WARD[it.v](g, it, o.decor !== false); return; }
  if (it.cat !== 'tvcab' || it.v === 'float') { OLD.cab(g, it, P); if (o.decor && it.cat === 'chest' && it.h < 110) { vase(g, -it.w * 0.22, it.h, 0, 0.55, '#3F5A54'); books(g, it.w * 0.2, it.h, 0, 2, -0.1); } return; }
  const { w, d, h } = it, f = it.color, wm = woodOf(f === 'marble' ? 'walnut' : f), top = cfin(f) ? woodOf(f) : f === 'marble' ? MT.marble('#EFEBE5') : f === 'white' || f === 'black' || f === 'gray' ? MT.gloss(WOODS[f]) : MT.wood(WOODS[f] || WOODS.oak, { rings: 5, gloss: 0.5 }), dk0 = MT.metal('#1E1E20', 0.45), L = 13, T = 2, sk = cfin(f) ? null : P.sk, dk = sk === 'luxe' ? BRASSY() : dk0, flat = sk === 'nordic' || sk === 'modern';
  if (sk === 'nordic') for (const sx of [-1, 1]) for (const sz of [-1, 1]) tleg(g, L, 2, 1.2, woodOf('oak'), sx * (w / 2 - 10), sz * (d / 2 - 6), 0.1, null);
  else for (const sx of [-1, 1]) { rbox(g, 2.4, L, 2.4, dk, sx * (w / 2 - 14), L / 2, d / 2 - 6, 0.5); rbox(g, 2.4, L, 2.4, dk, sx * (w / 2 - 14), L / 2, -d / 2 + 6, 0.5); rbox(g, 2.4, 2, d - 10, dk, sx * (w / 2 - 14), 1, 0, 0.5); }
  // 每 30 公分一格（30 公分一格、60 公分兩格…）：最右邊一格是開放格，其餘是木條門
  const bh = h - L - 2.5, by = L + bh / 2, n = Math.max(1, Math.floor(w / 30)), cw = (w - T) / n, nOpen = n >= 2 ? 1 : 0;
  rbox(g, w, T, d - 1, wm, 0, L + T / 2, -0.5, 0.5); rbox(g, w, bh, T, wm, 0, by, -d / 2 + T / 2, 0.5);
  for (let i = 0; i <= n; i++) rbox(g, T, bh, d - 1, wm, -w / 2 + T / 2 + cw * i, by, -0.5, 0.5);
  rbox(g, w + 1.6, 2.5, d + 1, top, 0, h - 1.25, 0, 1.1);
  const door = MT.flat(shade(hexOf(f), 0.4), 0.7);
  for (let i = 0; i < n - nOpen; i++) {
    const x0 = -w / 2 + T + cw * i, dw = cw - T;
    if (flat) { rbox(g, dw - 0.4, bh - 2, 1.8, top, x0 + dw / 2, by, d / 2 - 0.4, 0.3); rbox(g, dw * 0.4, 0.8, 0.6, sk === 'modern' ? MT.flat('#111', 0.6) : woodOf('oak'), x0 + dw / 2, by + bh / 2 - 4, d / 2 + 0.6, 0.2); continue; }   // 北歐／現代：平板門
    rbox(g, dw, bh - 4, 1, door, x0 + dw / 2, by, d / 2 - 1.6, 0.3);
    for (let x = 0.95; x < dw; x += 2.3) mesh(g, new THREE.CylinderGeometry(0.9, 0.9, bh - 4, 8), wm, x0 + x, by, d / 2 - 0.75);
    rbox(g, 0.9, 9, 1.6, BRASSY(), x0 + (i % 2 ? 3 : dw - 3), by + 4, d / 2 + 0.6, 0.3);
  }
  if (!nOpen) return;
  const nx = w / 2 - T / 2 - (cw - T) / 2, open = cw - T;
  rbox(g, open - 1.2, 1.4, d - 5, wm, nx, by + 0.5, 0, 0.4);
  if (!o.decor) return;
  let bx = nx - open / 2 + 3; for (const [bw, hh, c] of [[3.2, 13, '#B5654A'], [2.6, 14, '#EDE6D8'], [4, 12.5, '#2F3E5C'], [3, 14, '#7C8471'], [2.4, 12, '#C8A464']]) { if (bx + bw > nx + open / 2 - 3 || hh > bh / 2 - 3) continue; rbox(g, bw, hh, Math.min(18, d - 6), MT.flat(c, 0.8), bx + bw / 2, by + 1.2 + hh / 2, 1, 0.4); bx += bw + 0.25; }
  if (w >= 60) vase(g, -w / 2 + 16, h, 1, w >= 120 ? 1.05 : 0.8, '#3F5A54'); if (w >= 120) { vase(g, -w / 2 + 34, h, -3, 0.58, '#EEEAE2'); books(g, w / 2 - 30, h, 1, 3, -0.1); }
};


// ===== 廚房系統櫃（A 一字型＋玻璃吊櫃／B 含高櫃＋格柵吊櫃／C 小廚房），L＝爐在左、R＝爐在右（整組鏡射）=====
// 門板材質 it.fin（matte 霧面烤漆／wood 木紋／fluted 直紋格柵）＋顏色 it.color；檯面 it.color2
const KTOP = { '#E9E3D8': 'terrazzo', '#EDEBE7': 'quartz', '#EFEBE5': 'marble', '#6B655E': 'stone', '#2A2A2C': 'black' };
function ktop(c) { const k = KTOP[c] || 'quartz'; return k === 'terrazzo' ? MT.terrazzo('#F2EDE4') : k === 'marble' ? MT.marble('#EFEBE5') : k === 'stone' ? MT.marble('#6B655E') : k === 'black' ? MT.marble('#2A2A2C') : M('marble', '#EDEBE7'); }
let kGlowTex = null;
function kGlow() {   // 吊櫃 LED 打在壁面上的暖光（上亮下淡）
  if (!kGlowTex) { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const x = cv.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,214,150,0.55)'); gr.addColorStop(0.35, 'rgba(255,214,150,0.18)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 64); kGlowTex = new THREE.CanvasTexture(cv); kGlowTex.colorSpace = THREE.SRGBColorSpace; }
  return memoMat('kglow', () => new THREE.MeshBasicMaterial({ map: kGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
}
const tileUV = (m, w, h, cm = 80) => { m.geometry = m.geometry.clone(); const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / cm, u.getY(i) * h / cm); return m; };
function kFaucet(s, x, y, z) {
  const ch = MT.metal('#A7AAAD', 0.22); cyl(s, 2.6, 2.8, 2, ch, x, y + 1, z, 20); cyl(s, 1.4, 1.5, 24, ch, x, y + 14, z, 16);
  const pts = []; for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI; pts.push(new THREE.Vector3(0, 26 + Math.sin(a) * 9, -Math.cos(a) * 11 + 11)); }
  const sp = mesh(s, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 1.2, 10), ch, x, y, z); sp.castShadow = true;
  cyl(s, 1.7, 1.5, 8, ch, x, y + 22, z + 22, 16); const lv = cyl(s, 0.6, 0.6, 9, ch, x + 2.8, y + 20, z, 8); lv.rotation.z = -0.9;
}
function kHob(s, x, y, z, gw) {
  const gl = MT.gloss('#0C0D0F'), iron = MT.flat('#141516', 0.65), br = MT.metal('#6B6E72', 0.35);
  box(s, gw, 0.8, 50, gl, x, y + 0.4, z, 0.4);
  for (const sx of [-1, 1]) { const bx = x + sx * gw / 4.2, bz = z - 2;
    cyl(s, 6, 6.6, 1.4, br, bx, y + 1.5, bz, 24); cyl(s, 4.2, 4.2, 1, iron, bx, y + 2.6, bz, 24);
    const R = 11; for (const [dx, dz, ww, dd] of [[0, -R, 2 * R, 1.3], [0, R, 2 * R, 1.3], [-R, 0, 1.3, 2 * R], [R, 0, 1.3, 2 * R]]) box(s, ww, 1.3, dd, iron, bx + dx, y + 3.4, bz + dz, 0.3);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, arm = box(s, 7, 1.3, 1.3, iron, bx + Math.cos(a) * 7.5, y + 3.4, bz + Math.sin(a) * 7.5, 0.3); arm.rotation.y = -a; } }
  for (const sx of [-1, 1]) { cyl(s, 2.3, 2.3, 1.6, MT.metal('#9A9DA0', 0.3), x + sx * 6, y + 1.6, z + 20, 20); box(s, 0.8, 1, 3.4, MT.flat('#2A2B2D', 0.5), x + sx * 6, y + 2.8, z + 20); }
}
function kHood(s, x, y, z, hw, deep) {   // y＝底面高度
  const st = MT.metal('#B9BCBF', 0.3), gl = MT.gloss('#0E0F11');
  box(s, hw, 7, deep, st, x, y + 3.5, z, 0.6); box(s, hw, 7.4, 1.2, gl, x, y + 3.7, z + deep / 2 + 0.3, 0.5); box(s, hw * 0.5, 0.5, 0.3, MT.flat('#8A8D90', 0.5), x, y + 5, z + deep / 2 + 1);
  const n = 3, pw = (hw - 8) / n; for (let k = 0; k < n; k++) { const px = x - (hw - 8) / 2 + pw * (k + 0.5); box(s, pw - 1.5, 0.4, deep - 12, MT.flat('#2E3033', 0.55), px, y - 0.1, z - 2); for (let q = -2; q <= 2; q++) box(s, 0.3, 0.45, deep - 14, MT.flat('#55585C', 0.5), px + q * (pw / 6), y - 0.15, z - 2);
    const lt = cyl(s, 2, 2, 0.4, M('emit', '#FFE3B0'), px, y - 0.35, z + deep / 2 - 5, 16); lt.castShadow = false; }
}
// 刀具組（參考實品）：白色烤漆刀座、斜切原木頂板＋刀槽，5 把人體工學白柄刀（不鏽鋼護手）＋1 把剪刀
function kKnives(s, x, y, z) {
  const wh = new THREE.MeshStandardMaterial({ color: '#F4F3F0', roughness: 0.32, metalness: 0 }), hm = new THREE.MeshStandardMaterial({ color: '#F7F6F3', roughness: 0.22, metalness: 0 });
  const wd = MT.wood('#D9B88E', { rings: 3, gloss: 0.12, warp: 0.15 }), steel = MT.metal('#D2D5D8', 0.18), slot = MT.flat('#3B2E22', 0.9);
  const bw = 13.5, bd = 10.5, bh = 19, tb = 5.2, tf = 2.6, A = Math.atan2(tb - tf, bd);   // 頂板後高前低
  const blk = new THREE.Group(); blk.position.set(x, y, z); blk.rotation.y = 0.12; s.add(blk);
  rbox(blk, bw, bh, bd, wh, 0, bh / 2 + 0.4, 0, 1.2, 4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(blk, 0.7, 0.7, 0.4, MT.flat('#1E1E20', 0.7), sx * (bw / 2 - 1.6), 0.2, sz * (bd / 2 - 1.6), 10);
  const pr = new THREE.Shape(); pr.moveTo(-bd / 2, 0); pr.lineTo(bd / 2, 0); pr.lineTo(bd / 2, tf); pr.lineTo(-bd / 2, tb); pr.closePath();
  const tg = new THREE.ExtrudeGeometry(pr, { depth: bw, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 2 }); tg.translate(0, 0, -bw / 2); tg.rotateY(-Math.PI / 2);
  mesh(blk, tg, wd, 0, bh + 0.4, 0);   // 後高前低
  const ty = (zz) => bh + 0.4 + tb + (tf - tb) * (zz + bd / 2) / bd;   // 斜面上某個 z 的高度
  // 刀：側面輪廓擠出成扁圓柄，前端接不鏽鋼護手
  const handle = (L) => { const sh = new THREE.Shape(), w0 = 1.05, w1 = 1.35; sh.moveTo(-w0, 0); sh.bezierCurveTo(-w1, L * 0.35, -w1 * 0.95, L * 0.8, -w0 * 0.7, L); sh.quadraticCurveTo(0, L + 1.1, w0 * 0.75, L * 0.98); sh.bezierCurveTo(w1, L * 0.75, w1 * 0.9, L * 0.3, w0, 0); sh.closePath();
    const g2 = new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: true, bevelSize: 0.45, bevelThickness: 0.45, bevelSegments: 4, curveSegments: 12 }); g2.translate(0, 0, -0.55); return g2; };
  const knives = [[-4.4, 12.5, -2.4], [-1.6, 13.2, -2.4], [1.2, 12.8, -2.4], [3.9, 11.8, -2.2], [-2.2, 10.2, 1.4], [0.6, 9.6, 1.4]];
  knives.forEach(([kx, L, kz], n) => { const yy = ty(kz);
    box(blk, 0.5, 0.2, 3.4, slot, kx, yy + 0.14, kz).rotation.x = A;   // 刀槽
    if (n === 5) return;
    const k = new THREE.Group(); k.position.set(kx, yy, kz); k.rotation.set(-0.16 - A * 0.5, 0, (n - 2) * 0.03); blk.add(k);
    rbox(k, 2.3, 1.3, 1.9, steel, 0, 0.55, 0, 0.45); const hd = mesh(k, handle(L), hm, 0, 1.2, 0); hd.rotation.y = Math.PI / 2; });
  // 剪刀：一大一小兩個握圈＋中間不鏽鋼軸
  const sc = new THREE.Group(); sc.position.set(bw / 2 - 2.6, ty(1.4), 1.4); sc.rotation.set(-0.2, 0.25, -0.12); blk.add(sc);
  rbox(sc, 1.5, 3.2, 0.9, steel, 0, 1.6, 0, 0.35); cyl(sc, 0.55, 0.55, 1.4, steel, 0, 3.4, 0, 12).rotation.x = Math.PI / 2;
  [[-1.3, 1.9, 3.3, -0.12], [1.4, 1.5, 2.6, 0.15]].forEach(([dx, r, sy, rz]) => { const arm = rbox(sc, 0.9, 3, 0.8, hm, dx * 0.45, 4.6, 0, 0.35); arm.rotation.z = -dx * 0.12;
    const ring = mesh(sc, new THREE.TorusGeometry(r, 0.42, 10, 28), hm, dx, 5.6 + r * sy * 0.5, 0); ring.scale.y = sy / 2; ring.rotation.z = rz; });
}
function kitchenSys(g, it, P, o) {
  const { w, d, h, v } = it, kind = v.slice(0, -1), s = new THREE.Group(); if (v.endsWith('R')) s.scale.x = -1; g.add(s);
  const c = it.color && it.color[0] === '#' ? it.color : '#F1EEE8', fin = it.fin || 'matte', sk = P.sk;
  const dm = fin === 'wood' ? MT.wood(c, { rings: 16, gloss: 0.15, warp: 0.3, vert: true }) : MT.flat(c, 0.42), inner = MT.flat(shade(c, 0.62), 0.7), top = ktop(it.color2 || '#EDEBE7');
  const dark = new THREE.Color(c).getHSL({}).l < 0.35, prof = MT.metal(sk === 'modern' || dark ? '#232325' : sk === 'luxe' ? '#B8955A' : '#8A6A4A', 0.3), frameM = prof;
  const H0 = 90, PH = 10, CT = 3, BH = H0 - PH - CT, Z = d / 2, UD = 35, UB = 152, UZ = -Z + UD / 2, uh = h - UB, FZ = Z - 2.4;
  const L = ksysLayout(w, v), { pantry, bw, x0, segs } = L;
  // 下櫃箱體（內側深色，門縫看得出來）＋內凹踢腳＋踢腳燈
  box(s, bw - 1, PH, d - 14, MT.flat('#2A2B2D', 0.6), x0 + bw / 2, PH / 2, -5); box(s, bw - 4, 0.5, 0.8, M('emit', '#FFE3B8'), x0 + bw / 2, 0.6, Z - 12.2).castShadow = false;
  box(s, bw, BH, 1.6, inner, x0 + bw / 2, PH + BH / 2, -Z + 0.8); box(s, bw, 1.8, d - 5, inner, x0 + bw / 2, PH + 0.9, -2.5); for (const xx of [x0 + 0.9, x0 + bw - 0.9]) box(s, 1.8, BH + PH, d - 3, dm, xx, (BH + PH) / 2, -1.5);
  // 檯面下一條金屬把手溝（隱藏把手）
  box(s, bw - 3.6, 2.6, 1.6, prof, x0 + bw / 2, H0 - CT - 1.5, Z - 3.4, 0.3);
  const door = (x, y, ww, hh) => box(s, ww - 0.5, hh - 0.5, 1.9, dm, x, y, FZ, 0.25);
  let x = x0, hobX = 0, hobW = 80, sinkX = 0, sinkW = 90;
  for (const [t, sw] of segs) { const cx = x + sw / 2, dh = BH - 3.2;
    if (t === 'hob') { hobX = cx; hobW = sw; const hs = kind === 'comp' ? [0.42, 0.58] : [0.24, 0.32, 0.44]; let y = PH; hs.forEach((k, q) => { const hh = dh * k; door(cx, y + hh / 2, sw, hh - (q < hs.length - 1 ? 2.2 : 0)); if (q > 0) box(s, sw - 1.6, 1.6, 1.2, prof, cx, y - 0.6, Z - 3.6, 0.2); y += hh; }); }
    else if (t === 'dw') { const m = MT.metal('#2B2C2E', 0.38); box(s, sw - 0.6, dh - 0.5, 2.2, m, cx, PH + dh / 2, FZ, 0.3); box(s, sw - 1, 4.5, 2.4, MT.gloss('#111213'), cx, PH + dh - 2.6, FZ + 0.1, 0.3); box(s, sw - 14, 1.4, 1.6, MT.metal('#8E9196', 0.25), cx, PH + dh - 9, FZ + 1.6, 0.6); box(s, 4, 0.8, 0.3, M('emit', '#8FD3FF'), cx + sw / 2 - 8, PH + dh - 2.6, FZ + 1.35).castShadow = false; }
    else { const n = Math.max(1, Math.round(sw / 45)), ww = sw / n; for (let q = 0; q < n; q++) door(x + ww * (q + 0.5), PH + dh / 2, ww, dh); if (t === 'sink') { sinkX = cx; sinkW = sw; } }
    x += sw; }
  // 檯面＋水槽開孔（下嵌式大單槽）
  const sbw = L.sbw, sbd = 44, sz = 2, scx = L.scx;
  const sl = scx - sbw / 2, sr = scx + sbw / 2, cy = H0 - CT / 2, ov = 1.5;
  const piece = (xa, xb, za, zb) => { if (xb - xa > 0.5 && zb - za > 0.5) tileUV(box(s, xb - xa, CT, zb - za, top, (xa + xb) / 2, cy, (za + zb) / 2, 0.3), xb - xa, zb - za); };
  piece(x0, sl, -Z, Z + ov); piece(sr, x0 + bw, -Z, Z + ov); piece(sl, sr, -Z, sz - sbd / 2); piece(sl, sr, sz + sbd / 2, Z + ov);
  const bs = MT.metal('#3E4246', 0.4), bd = 20; box(s, sbw, 0.6, sbd, MT.metal('#2C2F33', 0.45), scx, H0 - CT - bd, sz); for (const sx of [-1, 1]) box(s, 0.6, bd, sbd, bs, scx + sx * sbw / 2, H0 - CT - bd / 2, sz); for (const zz of [-1, 1]) box(s, sbw, bd, 0.6, bs, scx, H0 - CT - bd / 2, sz + zz * sbd / 2);
  cyl(s, 3.2, 3.2, 0.5, MT.metal('#9A9DA0', 0.3), scx, H0 - CT - bd + 0.5, sz + 6, 20);
  kFaucet(s, scx + sbw * 0.28, H0, -Z + 7);
  // 壁面：石材背牆＋LED 暖光
  const bsM = MT.stoneTile(sk === 'modern' ? '#8E8B86' : sk === 'japandi' ? '#D6CFC2' : '#C9C6C0', 2);
  tileUV(box(s, bw, UB - H0, 1, bsM, x0 + bw / 2, H0 + (UB - H0) / 2, -Z + 0.5), bw, UB - H0, 120);
  const gl = mesh(s, new THREE.PlaneGeometry(bw - 2, 46), kGlow(), x0 + bw / 2, UB - 23, -Z + 1.15); gl.castShadow = false; gl.receiveShadow = false;
  kHob(s, hobX, H0, -1, Math.min(hobW - 8, 74));
  kHood(s, hobX, UB - 9, -Z + 26, hobW + 2, 50);
  // 吊櫃
  const uSegs = []; let ux = x0; for (const [t, sw] of segs) { uSegs.push([t === 'hob' ? 'hood' : 'u', ux, sw]); ux += sw; }
  const glassAt = kind === 'comp' ? -1 : uSegs.findIndex(([t, a, sw]) => t === 'u' && a > hobX + hobW / 2 - 1 && sw >= 60);
  box(s, bw, uh, 1.6, inner, x0 + bw / 2, UB + uh / 2, -Z + 0.8); box(s, bw, 1.8, UD - 2, dm, x0 + bw / 2, UB + 0.9, UZ - 1); box(s, bw, 1.8, UD - 2, dm, x0 + bw / 2, h - 0.9, UZ - 1); for (const xx of [x0 + 0.9, x0 + bw - 0.9]) box(s, 1.8, uh, UD, dm, xx, UB + uh / 2, UZ);
  box(s, bw - 6, 0.5, 1, M('emit', '#FFE6BC'), x0 + bw / 2, UB - 0.3, -Z + UD - 4).castShadow = false;
  const flutes = [];
  uSegs.forEach(([t, a, sw], i) => {
    const glass = i === glassAt, y0 = t === 'hood' ? UB + 14 : UB, hh = h - y0, n = glass ? Math.max(2, Math.round(sw / 40)) : Math.max(1, Math.round(sw / 45)), dw = sw / n, fz = -Z + UD + 0.4;
    if (t === 'hood') box(s, sw - 0.4, 14, UD - 2, dm, a + sw / 2, UB + 7, UZ - 1);
    for (let k = 0; k < n; k++) { const cx = a + dw * (k + 0.5);
      if (glass && k < 2) { const fw = 1.8; for (const sx of [-1, 1]) box(s, fw, hh - 0.6, 2, frameM, cx + sx * (dw / 2 - fw / 2 - 0.3), y0 + hh / 2, fz, 0.2); for (const yy of [y0 + fw / 2 + 0.3, h - fw / 2 - 0.3]) box(s, dw - 0.6, fw, 2, frameM, cx, yy, fz, 0.2);
        const gp = box(s, dw - 4, hh - 4, 0.4, MT.glass('#DCE6E4'), cx, y0 + hh / 2, fz - 0.2); gp.castShadow = false;
        box(s, dw - 1, hh - 3, 0.6, MT.flat('#F4F1EA', 0.6), cx, y0 + hh / 2, -Z + 2); box(s, 0.6, hh - 4, 0.6, M('emit', '#FFE9C4'), cx + (k ? 1 : -1) * (dw / 2 - 2.6), y0 + hh / 2, -Z + UD - 4).castShadow = false;
        [0.34, 0.67].forEach((r, q) => { const yy = y0 + hh * r; box(s, dw - 3, 0.8, UD - 5, MT.glass('#E8EEEC'), cx, yy, UZ - 1).castShadow = false;
          if (o.decor) { if ((k + q) % 2 === 0) for (let p = -1; p <= 1; p++) lathe(s, [[0, 0], [3, 0], [3, 0.4], [0.5, 0.6], [0.5, 9], [3.4, 12], [3.8, 17], [3.4, 17], [3, 12.5], [0, 10]], MT.glass('#EEF2F1'), cx + p * dw * 0.27, yy + 0.4, UZ - 3, 20);
          else { for (let p = 0; p < 4; p++) cyl(s, 7 - p * 0.2, 5 - p * 0.2, 1.6, MT.ceramic('#F3F1EC'), cx - dw * 0.15, yy + 1.2 + p * 1.7, UZ - 2, 24); lathe(s, [[0, 0], [3.5, 0], [4.5, 6], [2, 12], [1.6, 15], [2.2, 16], [0, 16]], MT.ceramic('#E6E0D4'), cx + dw * 0.25, yy + 0.4, UZ - 2, 20); } } });
        continue; }
      if (hh > 105) { const h2 = Math.round(hh * 0.3); box(s, dw - 0.5, hh - h2 - 0.5, 1.9, dm, cx, y0 + (hh - h2) / 2, fz - 0.6, 0.25); box(s, dw - 0.5, h2 - 0.5, 1.9, dm, cx, h - h2 / 2, fz - 0.6, 0.25); }   // 到頂的吊櫃分上下兩片門
      else box(s, dw - 0.5, hh - 0.5, 1.9, dm, cx, y0 + hh / 2, fz - 0.6, 0.25);
      if (fin === 'fluted' || (kind === 'tall' && t === 'hood')) for (let fx = -dw / 2 + 1.6; fx < dw / 2 - 1; fx += 2) flutes.push([cx + fx, y0 + hh / 2, hh - 1.6, fz + 0.5]); }
  });
  if (flutes.length) { const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.75, 1, 8), dm, flutes.length), m4 = new THREE.Object3D(); flutes.forEach(([fx, fy, fh, fz], i) => { m4.position.set(fx, fy, fz); m4.scale.set(1, fh, 1); m4.updateMatrix(); im.setMatrixAt(i, m4.matrix); }); im.castShadow = true; s.add(im); }
  // B 型高櫃：嵌入烤箱＋微波爐
  if (pantry) { const px = w / 2 - pantry / 2, pw = pantry - 0.6; box(s, pantry, h, d - 3, inner, px, h / 2, -1.5); for (const xx of [px - pantry / 2 + 0.9, px + pantry / 2 - 0.9]) box(s, 1.8, h, d - 1, dm, xx, h / 2, -0.5); box(s, pantry - 2, PH, d - 14, MT.flat('#2A2B2D', 0.6), px, PH / 2, -5);
    const ov = (y, hh, mw) => { box(s, pw - 1, hh, 2.2, MT.gloss('#0F1012'), px, y + hh / 2, FZ, 0.4); box(s, pw - 4, hh - 10, 0.3, MT.flat('#202225', 0.3), px, y + hh / 2 - 2, FZ + 1.2); box(s, pw - 12, 1.4, 2, MT.metal('#A7AAAD', 0.25), px, y + hh - 4, FZ + 2.4, 0.6); box(s, pw - 2, 3.5, 2.3, MT.metal('#3A3C3F', 0.4), px, y + hh - 1.8, FZ + 0.1); };
    door(px, PH + (H0 - 8 - PH) / 2, pw, H0 - 8 - PH); ov(H0 - 6, 58); ov(H0 + 54, 38); door(px, (H0 + 94 + h) / 2, pw, h - H0 - 94); }
  if (!o.decor) return;
  // 擺飾：湯鍋（含鍋蓋把手）、C 型加水壺與水果盤、檯面白色直紋花瓶插枝葉、砧板
  const st = MT.metal('#C7CACD', 0.22), px1 = hobX - Math.min(hobW - 8, 74) / 4.2;
  cyl(s, 11, 11, 13, st, px1, H0 + 4 + 6.5, -3, 28); cyl(s, 11.4, 11.4, 1.2, st, px1, H0 + 17.6, -3, 28); cyl(s, 1.6, 1.6, 2, MT.flat('#1C1D1F', 0.5), px1, H0 + 19, -3, 12); for (const sx of [-1, 1]) box(s, 4, 1.4, 2.6, st, px1 + sx * 12.6, H0 + 15, -3, 0.5);
  if (kind === 'comp') { const kx = hobX + Math.min(hobW - 8, 74) / 4.2; lathe(s, [[0, 0], [9, 0], [10, 3], [9.4, 10], [6, 15], [2, 16], [0, 16]], st, kx, H0 + 4, -3, 28); const hd = mesh(s, new THREE.TorusGeometry(6, 0.8, 8, 20, Math.PI), MT.flat('#1C1D1F', 0.5), kx, H0 + 20, -3); hd.rotation.y = Math.PI / 2;
    const fx = scx + sbw / 2 + 18; if (fx + 14 < x0 + bw) lathe(s, [[0, 0], [10, 0], [14, 3.4], [14.4, 3.8], [10.4, 1], [0, 1]], MT.ceramic('#6E6A64'), fx, H0, 4); if (fx + 14 < x0 + bw) for (let q = 0; q < 6; q++) mesh(s, new THREE.SphereGeometry(3.8, 14, 10), MT.flat('#E98A24', 0.55), fx + Math.cos(q * 1.05) * 6.5, H0 + 5 + (q === 5 ? 3.5 : 0), 4 + Math.sin(q * 1.05) * 5.5); }
  else { const cbx = (hobX + hobW / 2 + scx - sbw / 2) / 2; rbox(s, 34, 2, 24, MT.wood('#B98A58', { rings: 6 }), cbx + 14, H0 + 1, 6, 0.8).rotation.y = 0.12; }
  const vx = kind === 'comp' ? (hobX + hobW / 2 + scx - sbw / 2) / 2 : hobX + hobW / 2 + 22, vz = -Z + 13;
  kKnives(s, vx, H0, vz);
}
B.ksys = (g, it, P, o) => kitchenSys(g, it, P, o);

const CABS = { tvcab: 1, nstand: 1, chest: 1, shoe: 1, shelf: 1 };
// 建立一件家具。style = STYLES[風格]；opts.decor = 是否附上抱枕、毯子、花瓶等擺飾

// =====================================================================================
// 參考實景補的款式：弧形抽屜玄關櫃、廚房吊櫃、壁龕書桌牆、圓形把手衣櫃、開放衣帽櫃、床頭腰牆、懸浮化妝台、
// 窗簾、毛巾架、衛生紙架、吊燈、桌上擺飾、掛畫。背面都在 z = -d/2（貼牆），單位 cm
// =====================================================================================
const SAGE = '#B7BE8C', CREAM = '#E4D9C4';
const lacquer = (c) => MT.flat(c, 0.36), EMIT = () => MT.emit('#FFE2B0');
// 手機上選的「木紋／烤漆＋顏色」：木紋用直向木皮，烤漆是半霧面
const body2 = (it, def) => { const c = it.color && it.color[0] === '#' ? it.color : def; return it.fin === 'veneer' ? MT.wood(c, { rings: 16, warp: 0.35, vert: true, gloss: 0.1 }) : lacquer(c); };
const darker = (it, def) => { const c = new THREE.Color(it.color && it.color[0] === '#' ? it.color : def), hsl = {}; c.getHSL(hsl); return hsl.l > 0.45; };
// 燈條＋打在背板上的光暈：x 置中、y 為燈條高度、z 從背牆算起；dir = -1 往下照、+1 往上照
function ledStrip(g, D, w, x, y, z0, fall = 34, dir = -1) {
  box(g, w, 0.7, 1.4, EMIT(), x, y, -D / 2 + z0).castShadow = false;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, fall), glowMat(0.55)); p.position.set(x, y + dir * fall / 2, -D / 2 + 2.3); if (dir > 0) p.rotation.z = Math.PI; g.add(p);
}
// 一束花：莖、葉、橘色球花與白色百合
function bouquet(g, x, y, z, s = 1) {
  const stem = MT.flat('#5E7A45', 0.7), leafM = [MT.flat('#55803F', 0.6), MT.flat('#6C9655', 0.6), MT.flat('#3F6B3A', 0.6)];
  const R = rnd(71);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39996, t = 0.12 + R() * 0.3, L = (26 + R() * 16) * s, dx = Math.cos(a) * Math.sin(t), dz = Math.sin(a) * Math.sin(t), dy = Math.cos(t);
    const st = mesh(g, new THREE.CylinderGeometry(0.22 * s, 0.3 * s, L, 5), stem, x + dx * L / 2, y + dy * L / 2, z + dz * L / 2); st.rotation.set(Math.atan2(dz, dy), 0, -Math.atan2(dx, Math.hypot(dy, dz)));
    const tx = x + dx * L, ty = y + dy * L, tz = z + dz * L;
    if (i % 3 === 0) { const b = mesh(g, new THREE.IcosahedronGeometry(3.6 * s, 2), MT.flat(i % 2 ? '#E8932F' : '#F0A63C', 0.75), tx, ty, tz); const p = b.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const q = 1 + 0.12 * Math.sin(p.getX(k) * 5.1) * Math.cos(p.getY(k) * 4.7 + p.getZ(k) * 3.3); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q * 0.9, p.getZ(k) * q); } b.geometry.computeVertexNormals(); }
    else if (i % 3 === 1) { for (let k = 0; k < 5; k++) { const pa = k / 5 * Math.PI * 2, pt = mesh(g, new THREE.SphereGeometry(2.3 * s, 10, 8), MT.flat('#F7F3EA', 0.6), tx + Math.cos(pa) * 2.1 * s, ty + 0.6 * s, tz + Math.sin(pa) * 2.1 * s); pt.scale.set(1, 0.22, 0.48); pt.rotation.set(0, -pa, 0.55); }
      mesh(g, new THREE.SphereGeometry(0.9 * s, 8, 6), MT.flat('#E0B84A', 0.6), tx, ty + 0.9 * s, tz); }
    else for (let k = 0; k < 4; k++) { const lf = mesh(g, new THREE.SphereGeometry(2.8 * s, 8, 6), leafM[(i + k) % 3], x + dx * L * (0.5 + k * 0.15) + Math.cos(a + k * 2) * 2.4 * s, y + dy * L * (0.5 + k * 0.15), z + dz * L * (0.5 + k * 0.15) + Math.sin(a + k * 2) * 2.4 * s); lf.scale.set(1, 0.16, 0.42); lf.rotation.set(0.5 * Math.sin(k + i), a + k * 2, 0.6); }
  }
}
// 玻璃花瓶（有水）＋花
function glassVase(g, x, y, z, s = 1) {
  const prof = [[0.1, 0], [5.2, 0], [6.2, 1.2], [6.6, 9], [5.6, 15], [4.2, 19], [4.6, 21]].map(([r, yy]) => [r * s, yy * s]);
  const gl = memoMat('vaseGlass', () => new THREE.MeshStandardMaterial({ color: '#DCEBEA', roughness: 0.05, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }));
  lathe(g, prof, gl, x, y, z).castShadow = false;
  lathe(g, [[0.1, 0.6], [5.6, 0.6], [6.1, 8], [0.1, 8]].map(([r, yy]) => [r * s, yy * s]), memoMat('vaseWater', () => new THREE.MeshStandardMaterial({ color: '#B9D6D2', roughness: 0.08, transparent: true, opacity: 0.45, depthWrite: false })), x, y, z).castShadow = false;
  bouquet(g, x, y + 4 * s, z, s);
}
// 仙人掌盆：石紋圓缽＋幾株高低不同的仙人掌
function cactusBowl(g, x, y, z, s = 1) {
  lathe(g, [[0.1, 0], [5, 0], [8.6, 2.2], [9.6, 5.6], [8.8, 8.6], [7.8, 9], [7.8, 8.2], [0.1, 8.2]].map(([r, yy]) => [r * s, yy * s]), MT.terrazzo('#E3DFD6'), x, y, z);
  mesh(g, new THREE.CylinderGeometry(7.7 * s, 7.7 * s, 0.6 * s, 20), MT.flat('#6A5A48', 0.95), x, y + 8.3 * s, z);
  for (const [dx, dz, h, r] of [[-3, 0.6, 12, 1.9], [0.4, -1.4, 16, 2.2], [3.4, 1, 10, 1.7], [1.2, 2.6, 7, 1.5], [-1.4, -2.8, 9, 1.6]]) {
    const c = mesh(g, new THREE.CapsuleGeometry(r * s, (h - 2 * r) * s, 5, 10), MT.flat('#4F7B4A', 0.75), x + dx * s, y + (8.4 + h / 2) * s, z + dz * s), p = c.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), q = 1 + 0.1 * Math.cos(a * 10); p.setX(k, p.getX(k) * q); p.setZ(k, p.getZ(k) * q); } c.geometry.computeVertexNormals();
  }
}
// 橫放的書堆（書背有燙字條）
function bookStack(g, x, y, z, n = 3, ry = 0, cols = ['#2B2C2E', '#3A3B3E', '#232426']) {
  for (let i = 0; i < n; i++) { const w = 27 - i * 1.5, d = 19 - i * 0.8, bk = new THREE.Group(); bk.position.set(x, y + 1.6 + i * 3.2, z); bk.rotation.y = ry + (i % 2 ? 0.07 : -0.05); g.add(bk);
    rbox(bk, w, 3, d, MT.flat(cols[i % cols.length], 0.7), 0, 0, 0, 0.4); box(bk, w - 1.2, 2.2, d - 0.6, MT.flat('#EFEADF', 0.9), 0.5, 0, 0.4); box(bk, w * 0.5, 0.5, 0.2, MT.flat('#D8D2C4', 0.6), -w * 0.1, 0, d / 2 + 0.05); }
  return y + n * 3.2;
}
// 畫布：用程式畫一張原創的畫（回傳材質）
function artMat(key, draw, w = 512, h = 640) {
  return memoMat('art' + key, () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); });
}
function paperGrain(x, w, h, a = 0.05) { const R = rnd(9); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${R() > 0.5 ? 255 : 90},${R() > 0.5 ? 250 : 80},${R() > 0.5 ? 240 : 70},${a * R()})`; x.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } }
// 畫框：外框＋襯紙＋畫心；回傳畫心的 z（從背牆算起）
function framed(g, W, H, D, frameM, mat, artM, y0 = 0, matW = 0) {
  const f = 2.4, z = -D / 2;
  box(g, W, H, 1, MT.flat('#D9D4CA', 0.9), 0, y0 + H / 2, z + 0.5);
  for (const s of [-1, 1]) { box(g, f, H, D, frameM, s * (W / 2 - f / 2), y0 + H / 2, 0); box(g, W - 2 * f, f, D, frameM, 0, y0 + H / 2 + s * (H / 2 - f / 2), 0); }
  if (matW) box(g, W - 2 * f, H - 2 * f, 0.4, mat, 0, y0 + H / 2, z + 1.6);
  const p = mesh(g, new THREE.PlaneGeometry(W - 2 * f - 2 * matW, H - 2 * f - 2 * matW), artM, 0, y0 + H / 2, z + (matW ? 1.85 : 1.4)); p.castShadow = false; return p;
}

// =====================================================================================
// 衣櫃四款（參考實景）：木紋開放衣櫃、滑門框格衣櫃、三門鏡面衣櫃、雙門衣櫃。背面在 z = -d/2，單位 cm
// =====================================================================================
const CLOTH_COLS = ['#EFE7D8', '#D9CBB4', '#F6F1E8', '#C9B8A0', '#B8A58A', '#E8DFCF', '#8E9AA6', '#2E2F31', '#DDD3C2', '#A89880'];
// 一排吊掛的衣服：x0~x1 之間、衣桿高度 yRod、z 為衣服中心；long = 最長長度
function hangRow(g, x0, x1, yRod, z, long, seed = 0, gap = 5.5, dw = 38) {
  const n = Math.max(2, Math.floor((x1 - x0) / gap)), st = (x1 - x0) / n;
  for (let k = 0; k < n; k++) { const hx = x0 + st * (k + 0.5), r = (k * 7 + seed * 3) % 10, len = long * (0.62 + ((k * 13 + seed * 5) % 7) * 0.06), col = CLOTH_COLS[r];
    const shp = new THREE.Shape(); shp.moveTo(-dw / 2, 0); shp.quadraticCurveTo(-dw / 4, 4, 0, 4.5); shp.quadraticCurveTo(dw / 4, 4, dw / 2, 0); shp.lineTo(dw / 2 - 2, -len); shp.lineTo(-dw / 2 + 2, -len); shp.closePath();
    const cl = mesh(g, new THREE.ExtrudeGeometry(shp, { depth: 2.4, bevelEnabled: true, bevelSize: 1.4, bevelThickness: 1.4, bevelSegments: 2 }), MT.fabric(col, 3), hx - 1.2, yRod - 6, z); cl.rotation.y = Math.PI / 2 + (((k * 5 + seed) % 5) - 2) * 0.07;
    const hk = cyl(g, 0.35, 0.35, dw - 6, MT.wood('#B98A58', { rings: 6 }), hx, yRod - 4, z, 6); hk.rotation.x = Math.PI / 2; }
}
const rattan = () => MT.fabric('#C4A47A', 2, 'herring');
function basket(g, w, h, d, x, y0, z) { rbox(g, w, h, d, rattan(), x, y0 + h / 2, z, 1.4); }
function folded(g, w, d, x, y0, z, n, cols) { for (let k = 0; k < n; k++) rbox(g, w - (k % 2) * 1.5, 4.2, d, MT.fabric(cols[k % cols.length], 3), x, y0 + 2.1 + k * 4.4, z, 1.6); }
function shoePair(g, x, y0, z, c, heel = false) { for (const t of [-1, 1]) { const sh = rbox(g, 7.5, heel ? 7 : 5, 23, MT.leather(c), x + t * 4.6, y0 + (heel ? 3.5 : 2.5), z, 2.4); sh.scale.y = 0.9; } }
// 材質：手機上選的（實木框門／烤漆／石紋／木紋）＋顏色
function wardMat(it, def) {
  const c = it.color && it.color[0] === '#' ? it.color : def;
  return it.fin === 'stone' ? MT.marble(c) : it.fin === 'veneer' ? MT.wood(c, { rings: 16, gloss: 0.12, warp: 0.35, vert: true }) : MT.flat(c, 0.5);
}
// 實木框門：門片上加一圈框條；rows = 中間橫檔位置（0~1）
function shaker(g, m, x, y0, w, h, z, rows = [], fw = 6.5) {
  for (const s of [-1, 1]) rbox(g, fw, h, 1.4, m, x + s * (w / 2 - fw / 2), y0 + h / 2, z, 0.5);
  for (const t of [0, 1, ...rows]) { const y = t === 0 ? y0 + fw / 2 : t === 1 ? y0 + h - fw / 2 : y0 + h * t; rbox(g, w - 2 * fw + 0.4, fw, 1.4, m, x, y, z, 0.5); }
}
const WARD = {
  // 木紋開放衣櫃：左邊一片大門、右邊上方開放層架＋下方四個抽屜，黑色鐵件底座
  combo(g, it, dec) {
    const { w, d, h } = it, m = wardMat(it, '#7A5236'), Z = d / 2, L = 14, bh = h - L, dk = MT.metal('#1E1E20', 0.45), dw = Math.round(w * 0.52), rw = w - dw;
    for (const sx of [-1, 1]) { rbox(g, 2.2, L, 2.2, dk, sx * (w / 2 - 6), L / 2, Z - 6, 0.4); rbox(g, 2.2, L, 2.2, dk, sx * (w / 2 - 6), L / 2, -Z + 6, 0.4); rbox(g, 2.2, 2.2, d - 12, dk, sx * (w / 2 - 6), L - 1.1, 0, 0.4); }
    rbox(g, w - 12, 2.2, 2.2, dk, 0, L - 1.1, Z - 6, 0.4); rbox(g, w - 12, 2.2, 2.2, dk, 0, L - 1.1, -Z + 6, 0.4);
    const T = 2; box(g, w, bh, T, m, 0, L + bh / 2, -Z + T / 2); for (const x of [-w / 2 + T / 2, w / 2 - T / 2, -w / 2 + dw]) box(g, T, bh, d - 1, m, x, L + bh / 2, -0.5);
    box(g, w, T, d - 1, m, 0, L + T / 2, -0.5); box(g, w, T, d, m, 0, h - T / 2, 0);
    box(g, dw - 1.6, bh - 2.4, 2, m, -w / 2 + dw / 2, L + bh / 2, Z - 1); cyl(g, 0.9, 0.9, 1.6, MT.metal('#B8955A', 0.3), -w / 2 + dw - 4, L + bh * 0.52, Z + 0.6, 12).rotation.x = Math.PI / 2;
    const rx = w / 2 - rw / 2, ndr = 4, drH = (bh * 0.47) / ndr;
    for (let i = 0; i < ndr; i++) { const y = L + T + drH * (i + 0.5); box(g, rw - 3, drH - 1, 2, m, rx, y, Z - 1); box(g, rw * 0.3, 0.6, 0.6, MT.flat('#2A211D', 0.9), rx, y + drH / 2 - 2, Z + 0.2); }
    const top0 = L + T + drH * ndr; box(g, rw - 2, T, d - 2, m, rx, top0 + T / 2, 0); box(g, rw - 2, T, d - 2, m, rx, top0 + (h - top0) * 0.48, 0);
    if (dec) { let bx = rx + rw / 2 - 6; for (const [bw, hh, c] of [[3.2, 26, '#EDE6D8'], [2.6, 27, '#B5654A'], [3.4, 25, '#EDE6D8'], [2.8, 26, '#2F3E5C'], [3, 24, '#EDE6D8']]) { box(g, bw, hh, 20, MT.flat(c, 0.8), bx - bw / 2, top0 + (h - top0) * 0.48 + T + hh / 2, 0); bx -= bw + 0.4; }
      cyl(g, 4, 4, 0.6, MT.flat('#E2B83A', 0.6), rx + rw * 0.18, top0 + T + 4, 4, 24).rotation.x = Math.PI / 2; rbox(g, 9, 13, 1.2, MT.flat('#2A2B2D', 0.4), rx - rw * 0.15, top0 + T + 8, -2, 1.5); }
  },
  // 滑門衣櫃：兩片前後錯開的滑門，每片門兩格框板、圓形深色把手，頂上有一圈小圍邊
  slide(g, it, dec) {
    const { w, d, h } = it, m = wardMat(it, '#CFC2B2'), Z = d / 2, P = 5, bh = h - P - 6;
    box(g, w - 2, P, d - 6, m, 0, P / 2, -1); box(g, w, bh, d - 4, m, 0, P + bh / 2, -2);
    box(g, w, 1.6, d - 2, m, 0, P + bh + 0.8, -1);
    box(g, w - 4, 6, 1.6, m, 0, P + bh + 4.6, -Z + 0.8); for (const s of [-1, 1]) { const sp = rbox(g, 1.6, 6, d * 0.42, m, s * (w / 2 - 0.8), P + bh + 4.6, -Z + d * 0.21, 0.7); }
    const dw = w / 2 + 2, dh = bh - 1;
    for (const [i, s] of [[0, -1], [1, 1]]) { const x = s * (w / 2 - dw / 2), z = Z - 1 + (i ? -2.4 : 0); box(g, dw, dh, 1.8, m, x, P + 0.5 + dh / 2, z);
      if (it.fin !== 'veneer' && it.fin !== 'stone') shaker(g, m, x, P + 0.5, dw, dh, z + 1.2, [0.47], 7.5);
      const k = mesh(g, new THREE.SphereGeometry(1.6, 16, 10), MT.flat('#4A4744', 0.5), x + s * (dw / 2 - 5.5), P + dh * 0.5, z + 2.6); k.scale.z = 0.7; }
  },
  // 三門衣櫃：兩側框門、中間一片長條鏡門，直條把手
  mirror(g, it, dec) {
    const { w, d, h } = it, m = wardMat(it, '#EFE9DD'), Z = d / 2, P = 7, bh = h - P, n = 3, dw = (w - 1) / n, hm = MT.flat('#F6F4EF', 0.35);
    box(g, w - 2, P, d - 6, m, 0, P / 2, -2); box(g, w, bh, d - 2, m, 0, P + bh / 2, -1);
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.5 + dw * (i + 0.5); box(g, dw - 0.8, bh - 1.2, 2, m, x, P + bh / 2, Z - 1);
      if (i === 1) { const fw = 7; for (const s of [-1, 1]) rbox(g, fw, bh - 1.2, 1.4, m, x + s * (dw / 2 - 0.4 - fw / 2), P + bh / 2, Z + 0.5, 0.5); for (const y of [P + 0.6 + fw / 2, h - 0.6 - fw / 2]) rbox(g, dw - 2 * fw, fw, 1.4, m, x, y, Z + 0.5, 0.5);
        const mr = box(g, dw - 2 * fw - 1, bh - 2 * fw - 2, 0.4, mirrorMat(), x, P + bh / 2, Z + 0.3); mr.castShadow = false; }
      else if (it.fin !== 'veneer' && it.fin !== 'stone') shaker(g, m, x, P + 0.6, dw - 0.8, bh - 1.2, Z + 0.5, [], 7);
      const hx = i === 0 ? x + dw / 2 - 6 : x - dw / 2 + 6; rbox(g, 1.8, 18, 1.8, hm, hx, P + bh * 0.52, Z + 2, 0.7); }
  },
  // 雙門衣櫃：白色平門、小圓把手、踢腳板
  plain(g, it, dec) {
    const { w, d, h } = it, m = wardMat(it, '#EFE9DD'), Z = d / 2, P = 6, bh = h - P, dw = (w - 1) / 2;
    box(g, w - 2, P, d - 6, m, 0, P / 2, -2); box(g, w, bh, d - 2, m, 0, P + bh / 2, -1);
    for (const s of [-1, 1]) { const x = s * dw / 2; box(g, dw - 0.6, bh - 1, 2, m, x, P + bh / 2, Z - 1); if (it.fin === 'frame') shaker(g, m, x, P + 0.5, dw - 0.6, bh - 1, Z + 0.5, [0.55], 6);
      const k = mesh(g, new THREE.SphereGeometry(1.2, 14, 10), MT.flat('#F6F4EF', 0.35), x - s * (dw / 2 - 4), P + bh * 0.5, Z + 0.8); k.scale.z = 0.8; }
  },
};
// 裝修櫃：整面系統衣櫃（兩側吊衣、中間層板＋抽屜、右下鞋櫃）
function walkinWall(g, it, K, dec) {
  const { w: W, h: H } = it, { D, main, b, drawer } = K, T = 2.5, P = 7, Lw = W * 0.35, Mw = W * 0.3, Rw = W - Lw - Mw, xL = -W / 2 + Lw / 2, xM = -W / 2 + Lw + Mw / 2, xR = W / 2 - Rw / 2;
  b(W, H, 1.6, main, 0, 0, 0); b(W - 4, P, D - 6, DARK(), 0, 0, 0);
  for (const x of [-W / 2 + T / 2, -W / 2 + Lw, -W / 2 + Lw + Mw, W / 2 - T / 2]) b(T, H, D, main, x, 0, 0);
  b(W, T, D, main, 0, H - T, 0); const topS = H - 52; for (const [x, ww] of [[xL, Lw], [xR, Rw]]) b(ww - T, T, D, main, x, topS, 0);
  // 左：下抽屜、雙層吊衣
  b(Lw - T, 30, D - 1, main, xL, P, 0); drawer(Lw - T - 1, 29, main, xL, P, D - 1); b(Lw - T, T, D, main, xL, P + 30, 0);
  const rodHi = topS - 8, rodLo = P + 30 + (rodHi - P - 30) * 0.47;
  // 中：下四抽、上層板與直隔板
  const nd = 4, dh = 24; for (let i = 0; i < nd; i++) drawer(Mw - T - 1, dh, main, xM, P + i * dh, D - 1); const m0 = P + nd * dh; b(Mw - T, T, D, main, xM, m0, 0);
  const shelfs = []; for (let y = m0 + 36; y < H - 20; y += 34) { b(Mw - T, T, D - 2, main, xM, y, 0); shelfs.push(y); } b(T, H - T - m0 - 36 - T, D - 2, main, xM + Mw * 0.12, m0 + 36 + T, 0);
  // 右：下三層鞋櫃（中間一道直隔板）、上方長吊衣
  const sh = [P, P + 20, P + 40], ledge = P + 60; for (const y of [P, P + 20, P + 40]) b(Rw - T, T, D - 4, main, xR, y, 0); b(Rw - T, 4, D, main, xR, ledge, 0); b(T, ledge - P, D - 4, main, xR, P, 0);
  for (const [x, ww, yy] of [[xL, Lw, rodHi], [xL, Lw, rodLo], [xR, Rw, rodHi]]) { const r = cyl(g, 0.9, 0.9, ww - T - 1, MT.metal('#9A9DA0', 0.3), x, yy, -D / 2 + D * 0.5, 10); r.rotation.z = Math.PI / 2; }
  if (!dec) return;
  const zc = -D / 2 + D * 0.5;
  hangRow(g, xL - Lw / 2 + 6, xL + Lw / 2 - 6, rodHi, zc, Math.min(70, rodHi - rodLo - 10), 1);
  hangRow(g, xL - Lw / 2 + 30, xL + Lw / 2 - 6, rodLo, zc, Math.min(48, rodLo - P - 34), 2, 7);
  basket(g, 30, 26, D - 18, xL - Lw / 2 + 22, P + 32.5, 0);
  hangRow(g, xR - Rw / 2 + 6, xR + Rw / 2 - 6, rodHi, zc, Math.min(118, rodHi - ledge - 14), 3);
  for (const [x, ww] of [[xL, Lw], [xR, Rw]]) for (const s of [-1, 1]) basket(g, Math.min(42, ww * 0.38), 20, D - 16, x + s * ww * 0.24, topS + T, 0);
  const cols = [['#F6F1E8', '#EFE7D8'], ['#E8DFCF', '#F6F1E8'], ['#DDD3C2', '#F6F1E8']];
  shelfs.forEach((y, i) => { const y0 = y + T; if (i % 2 === 0) folded(g, Mw * 0.34, D - 22, xM - Mw * 0.2, y0, 0, 3 + (i % 3), cols[i % 3]); else { b(18, 16, 14, MT.flat('#EFEADF', 0.6), xM - Mw * 0.18, y0, 10); }
    if (i === 1) { cyl(g, 4, 4, 14, MT.ceramic('#F3F0EA'), xM + Mw * 0.3, y0 + 7, 0, 14); const fl = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 10), MT.flat('#E9E4D2', 0.8)); fl.position.set(xM + Mw * 0.3, y0 + 19, 0); g.add(fl); } else if (i % 2 === 0) folded(g, Mw * 0.3, D - 24, xM + Mw * 0.3, y0, 0, 2, cols[(i + 1) % 3]); });
  folded(g, Mw * 0.34, D - 22, xM - Mw * 0.22, m0 + T, 0, 3, ['#F6F1E8', '#E8DFCF']); b(22, 14, 18, MT.flat('#EFE9DD', 0.6), xM + Mw * 0.25, m0 + T, 10);
  const sc = ['#E8DCC6', '#B88A5E', '#EFE7D8', '#6E4A33', '#D9C2A3'];
  sh.forEach((y, r) => { for (const half of [-1, 1]) { const x0 = xR + half * Rw / 4; for (let k = -1; k <= 1; k += 2) if (Rw / 2 > 40 || k < 0) shoePair(g, x0 + k * Rw * 0.1, y + T, 2, sc[(r * 2 + half + k + 4) % 5], r === 0 && k > 0); } });
  for (let k = 0; k < Math.floor(Rw / 22); k++) shoePair(g, xR - Rw / 2 + 14 + k * 22, ledge + 4, 2, sc[k % 5], k % 2 === 1);
}
// 裝修櫃：鐵件開放衣櫃（黑色細鐵架、木層板、吊衣桿、下方木抽屜、右側鏡子格）
function ironWall(g, it, K, dec) {
  const { w: W, h: H } = it, { D, main, b, drawer } = K, fr = MT.metal('#1E1E20', 0.45), pt = 1.8, nW = 52, Ww = W - nW, n = Math.max(1, Math.round(Ww / 85)), cw = Ww / n, zc = -D / 2 + D * 0.5;
  const xs = []; for (let i = 0; i <= n; i++) xs.push(-W / 2 + cw * i); xs.push(W / 2);
  for (const x of xs) { const xx = Math.max(-W / 2 + pt / 2, Math.min(W / 2 - pt / 2, x)); for (const z of [pt / 2, D - pt / 2]) b(pt, H - 14, pt, fr, xx, 0, z - pt / 2); for (let y = 30; y < H - 40; y += 30) b(0.6, 0.6, D, fr, xx, y, 0); }
  const shH = H - 40; b(W, 2, D, main, 0, shH, 0);
  for (let i = 0; i < n; i++) { const x = -W / 2 + cw * (i + 0.5), iw = cw - pt;
    b(iw, 30, D - 2, main, x, 0, 0); drawer(iw / 2, 30, main, x - iw / 4, 0, D - 2); drawer(iw / 2, 30, main, x + iw / 4, 0, D - 2); b(iw, 1.6, D, main, x, 30, 0);
    const r = cyl(g, 0.7, 0.7, iw, fr, x, shH - 8, zc, 10); r.rotation.z = Math.PI / 2;
    if (i === 0) b(iw, 1.6, D, main, x, 72, 0);
    if (dec) { if (i === 0) { hangRow(g, x - iw / 2 + 4, x + iw / 2 - 4, shH - 8, zc, Math.min(70, shH - 8 - 82), 4, 6); folded(g, iw * 0.36, D - 20, x - iw * 0.24, 73.6, 0, 4, ['#E9D2CC', '#C96F4A', '#F6F1E8']); folded(g, iw * 0.36, D - 20, x + iw * 0.24, 73.6, 0, 5, ['#2F3E5C', '#5A6B7C', '#EFE7D8']); }
      else { hangRow(g, x - iw / 2 + 4, x + iw / 2 - 4, shH - 8, zc, Math.min(115, shH - 8 - 44), 5 + i, 6.5); folded(g, iw * 0.3, D - 22, x + iw * 0.28, 31.6, 0, 3, ['#2E2F31', '#5A5E64']); }
      for (let k = 0; k < Math.max(2, Math.floor(iw / 26)); k++) rbox(g, 22, 12, D - 14, MT.flat('#D8D3CB', 0.7), x - iw / 2 + 13 + k * 25, shH + 2 + 6, 0, 1); }
  }
  // 右側窄格：鏡子＋燈、小層板、下方一個抽屜
  const xm = W / 2 - nW / 2, iw = nW - pt; b(iw, 30, D - 2, main, xm, 0, 0); drawer(iw, 30, main, xm, 0, D - 2); b(iw, 1.6, D, main, xm, 30, 0); b(iw, 1.6, D * 0.7, main, xm, 92, 0);
  const mr = b(iw - 14, 92, 0.6, mirrorMat(), xm, 100, 1); mr.castShadow = false; for (const s of [-1, 1]) b(1, 92, 1, MT.emit('#FFF1D6'), xm + s * (iw / 2 - 6.5), 100, 1.2).castShadow = false;
  b(iw, 1.6, D * 0.6, main, xm, H - 80, 0);
  if (dec) { for (let k = 0; k < 4; k++) cyl(g, 1.6, 1.6, 8 + k * 2, MT.flat(['#EFEADF', '#2A2B2D', '#C9B8A0', '#F3F0EA'][k], 0.4), xm - 12 + k * 7, 93.6 + 4 + k, -D / 2 + 8, 12);
    rbox(g, 30, 24, 16, MT.flat('#2A2B2D', 0.35), xm, H - 78.4 + 12, 0, 2); rbox(g, Math.min(70, Ww * 0.32), 30, D - 8, MT.metal('#8E9196', 0.3), -W / 2 + Math.min(70, Ww * 0.32) / 2 + 6, shH + 2 + 15 + 0.01, 0, 3); }
}
function extraBuilt(g, it, K, P, dec) {
  if (it.v === 'walkin') { walkinWall(g, it, K, dec); return true; }
  if (it.v === 'iron') { ironWall(g, it, K, dec); return true; }
  const { w: W, h: H, v } = it, { D, main, white, hm, b, door, drawer } = K, plinth = () => b(W - 4, 7, D - 6, DARK(), 0, 0, 0);
  // ── 弧形抽屜玄關櫃：奶油色烤漆、黑色檯面，抽屜面板有一道圓弧浮雕，黑色蘑菇把手
  if (v === 'curve') {
    const body = body2(it, CREAM), light = darker(it, CREAM), topM = MT.flat(light ? '#1D1D1F' : '#EFEBE5', 0.32), knob = MT.gloss(light ? '#141416' : '#B8955A');
    const n = Math.max(1, Math.round(W / 82)), cw = W / n, rows = 3, bh = H - 7 - 3.2, rh = bh / rows;
    plinth(); b(W, bh, D - 2.4, body, 0, 7, 0);
    rbox(g, W + 2.4, 3.2, D + 1.4, topM, 0, H - 1.6, 0.4, 1.2);
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const x = -W / 2 + cw * (i + 0.5), y0 = 7 + j * rh, fw = cw - 1, fh = rh - 1, flip = (i + j) % 2 ? -1 : 1, zf = -D / 2 + D - 2.4;
      box(g, fw, fh, 1.6, body, x, y0 + rh / 2, zf + 0.8);
      // 浮雕：一片厚一點的面板，尾端收成大圓弧
      const r = fh / 2 - 0.2, len = fw * 0.56, sh = new THREE.Shape(); sh.moveTo(-fw / 2, -r); sh.lineTo(-fw / 2 + len - r, -r); sh.absarc(-fw / 2 + len - r, 0, r, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(-fw / 2, r); sh.closePath();
      const rg = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 4, curveSegments: 28 }), rm = mesh(g, rg, body, x, y0 + rh / 2, zf + 1.6); rm.scale.x = flip;
      const kx = x + flip * (-fw / 2 + len - r * 0.2 + 7.5);
      cyl(g, 1, 1.3, 2.4, knob, kx, y0 + rh / 2, zf + 2.8, 14).rotation.x = Math.PI / 2;
      const kb = mesh(g, new THREE.SphereGeometry(3.3, 22, 16), knob, kx, y0 + rh / 2, zf + 4.6); kb.scale.z = 0.62;
    }
    if (dec) { glassVase(g, -W * 0.3, H, 0, 1); const ty = bookStack(g, W * 0.12, H, 2, 3, 0.08); cactusBowl(g, W * 0.12, ty, 2, 0.92);
      if (W >= 150) { const fr = new THREE.Group(); fr.position.set(W * 0.37, H + 23, -D / 2 + 5.5); fr.rotation.x = -0.11; g.add(fr); framed(fr, 34, 46, 2.4, MT.wood('#B98A58', { rings: 10 }), MT.flat('#F4F0E8', 0.9), ART.poster(), -23, 4); } }
    return true;
  }
  // ── 壁龕書桌展示牆：上方白色吊櫃、開心果綠壁龕層格（每層有燈條）、懸浮桌面與圓弧抽屜
  if (v === 'niche') {
    const green = body2(it, SAGE), topH = 46, sh0 = 132, shD = 30, nw = Math.min(46, W * 0.28), mx = nw / 2, mw = W - nw, n = Math.max(2, Math.round(W / 55)), dw = W / n;
    b(W, H, 2, green, 0, 0, 0);
    b(W, topH, 36, white, 0, H - topH, 0); for (let i = 0; i < n; i++) door(dw, topH, white, -W / 2 + dw * (i + 0.5), H - topH, 36);
    for (const s of [-1, 1]) b(2.6, H - topH - sh0, shD, green, s * (W / 2 - 1.3), sh0, 2);
    b(2.6, H - topH - sh0, shD, green, -W / 2 + nw, sh0, 2); b(W, 3, shD + 2, green, 0, sh0 - 3, 2);
    const mid = sh0 + (H - topH - sh0) * 0.52; b(mw - 2.6, 2.6, shD, green, mx, mid, 2); b(nw - 2.6, 2.6, shD, green, -W / 2 + nw / 2, sh0 + (H - topH - sh0) * 0.36, 2);
    ledStrip(g, D, mw - 10, mx, H - topH - 0.5, shD - 2, 30); ledStrip(g, D, mw - 10, mx, mid - 0.5, shD - 2, 30); ledStrip(g, D, W - 12, 0, sh0 - 3.6, shD - 1, 40);
    // 桌面：前緣收圓；抽屜箱懸在桌面下，正面一片圓弧絨布面板
    rbox(g, W, 4.4, D, green, 0, 74.2, 0, 2);
    const dwid = Math.min(96, W * 0.6), dx = W / 2 - dwid / 2 - 14; rbox(g, dwid, 13, D - 8, lacquer('#F3EFE7'), dx, 65.4, -1, 5.5); rbox(g, dwid * 0.5, 9, 2, MT.fabric('#D6CDBD', 3, 'boucle'), dx, 65.4, D / 2 - 4.6, 4);
    b(3, 72, D - 6, green, -W / 2 + 1.5, 0, 0);
    if (dec) {
      const cy = 76.4, zc = -D / 2;
      // 一體式電腦（原創外型：黑色螢幕、白色下巴、L 形腳架）
      const mxp = mx - 6; rbox(g, 56, 34, 1.6, MT.flat('#101113', 0.25), mxp, cy + 28, zc + 20, 0.8); mesh(g, new THREE.PlaneGeometry(53, 31), ART.clock(), mxp, cy + 28.4, zc + 20.9).castShadow = false; rbox(g, 56, 7, 1.6, lacquer('#E9E9E6'), mxp, cy + 8.6, zc + 20, 0.8);
      const st = box(g, 12, 9, 1.2, MT.metal('#C9CCD0', 0.35), mxp, cy + 4.2, zc + 17.6); st.rotation.x = 0.28; rbox(g, 18, 0.8, 14, MT.metal('#C9CCD0', 0.35), mxp, cy + 0.4, zc + 19, 0.3);
      rbox(g, 30, 1.2, 10.5, MT.flat('#2A2B2D', 0.5), mxp, cy + 0.6, zc + 36, 0.5); const ms = mesh(g, new THREE.SphereGeometry(2.6, 14, 10), lacquer('#E9E9E6'), mxp + 24, cy + 0.9, zc + 36); ms.scale.set(1, 0.42, 1.5);
      // 幾本直立的書＋書擋
      let px = mx - mw / 2 + 12; for (let i = 0; i < 5; i++) { const t = 2.2 + (i * 7 % 3), hh = 19 + (i * 5 % 6); box(g, t, hh, 14, MT.flat(['#EFEADF', '#1F2022', '#EFEADF', '#8E9AA6', '#1F2022'][i], 0.75), px + t / 2, cy + hh / 2, zc + 12); px += t + 0.3; }
      // 層格上的擺飾：木紋小音箱、坐姿雕像、抽象雕塑、書
      const r1 = sh0 + 0.2, r2 = mid + 2.6, rx = mx + mw * 0.22;
      rbox(g, 22, 16, 11, MT.wood('#8A5A3A', { rings: 10 }), rx, r1 + 8, zc + 14, 1.6); box(g, 17, 11, 0.5, MT.flat('#2A211D', 0.9), rx, r1 + 8, zc + 19.6); for (let i = 0; i < 6; i++) box(g, 17, 0.5, 0.4, MT.flat('#B98A58', 0.6), rx, r1 + 3.6 + i * 1.8, zc + 19.9);
      const fig = MT.flat('#F2F0EB', 0.5), fx = mx - mw * 0.18; mesh(g, new THREE.SphereGeometry(2.6, 16, 12), fig, fx, r1 + 21.5, zc + 14); rbox(g, 4.6, 10, 4, fig, fx, r1 + 13.5, zc + 14, 1.8); const lg = rbox(g, 3.4, 12, 3.6, MT.flat('#1F2022', 0.5), fx + 1.6, r1 + 5.4, zc + 15, 1.5); lg.rotation.z = -0.5; rbox(g, 8, 3, 6, fig, fx, r1 + 1.5, zc + 14, 1);
      const sc = MT.metal('#B9B2A6', 0.45), sx = -W / 2 + nw / 2; cyl(g, 4.4, 5, 2.4, MT.marble('#3A3A3C'), sx, r2 + 28, zc + 15, 18);   // 窄格：抽象雕塑
      const tw = mesh(g, new THREE.TorusKnotGeometry(4.2, 1.1, 60, 8, 2, 3), sc, sx, r2 + 40, zc + 15); tw.scale.set(0.8, 1.5, 0.8);
      bookStack(g, sx, sh0 + 0.2, zc + 15, 3, 0.3, ['#C96F4A', '#EFEADF', '#2F3E5C']); bookStack(g, mx + mw * 0.1, r2, zc + 14, 2, -0.1, ['#EFEADF', '#C9B8A0']);
    }
    return true;
  }
  // ── 圓形把手衣櫃：白色平門，每兩片門共用一個內凹的圓形把手（開心果綠）
  if (v === 'circ') {
    const n = Math.max(2, Math.round(W / 50) + (Math.round(W / 50) % 2)), dw = W / n, topH = 52, lowH = H - 8 - topH, zf = -D / 2 + D, main = body2(it, '#F3EFE7'), acc = lacquer(it.color === SAGE ? '#F3EFE7' : SAGE);
    b(W, H, D - 2, main, 0, 0, 0); b(W - 4, 8, D - 6, DARK(), 0, 0, 0);
    for (let i = 0; i < n; i++) { const x = -W / 2 + dw * (i + 0.5); b(dw - 0.8, lowH - 0.8, 2, main, x, 8.4, D - 2); b(dw - 0.8, topH - 0.8, 2, main, x, H - topH + 0.4, D - 2); }
    const half = (x, y, r, s) => {   // 半圓把手：內凹的色盤＋外圈一道細溝
      const disc = mesh(g, new THREE.CylinderGeometry(r, r, 0.5, 40, 1, false, s > 0 ? 0 : Math.PI, Math.PI), acc, x + s * 0.4, y, zf + 0.26); disc.rotation.x = Math.PI / 2; disc.castShadow = false;
      const ring = mesh(g, new THREE.TorusGeometry(r, 0.38, 6, 40, Math.PI), MT.flat('#8E956A', 0.6), x + s * 0.4, y, zf + 0.4); ring.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2; ring.castShadow = false;
      box(g, 0.5, r * 1.3, 2.2, MT.flat('#7F865E', 0.5), x + s * 2.4, y, zf - 0.2); };
    for (let i = 0; i + 1 < n; i += 2) { const x = -W / 2 + dw * (i + 1); half(x, 8 + lowH * 0.5, Math.min(23, dw * 0.46), -1); half(x, 8 + lowH * 0.5, Math.min(23, dw * 0.46), 1); half(x, H - topH + 18, Math.min(13, dw * 0.26), -1); half(x, H - topH + 18, Math.min(13, dw * 0.26), 1); }
    return true;
  }
  // ── 開放衣帽櫃：深色細框、吊衣桿、上方收納層板與收納箱、下方抽屜
  if (v === 'openw') {
    const fr = body2(it, '#2E2F31'), wd = MT.wood('#7A5236', { rings: 14, warp: 0.35, vert: true, gloss: 0.1 }), n = Math.max(1, Math.round(W / 85)), cw = (W - 3) / n, dh = 44;
    b(W, H, 1.6, wd, 0, 0, 0); for (let i = 0; i <= n; i++) b(3, H, D, fr, -W / 2 + 1.5 + cw * i, 0, 0);
    for (const y of [0, dh, H - 76, H - 40, H - 3]) b(W, 3, D, fr, 0, y, 0);
    for (let i = 0; i < n; i++) { const x = -W / 2 + 1.5 + cw * (i + 0.5), iw = cw - 3;
      drawer(iw, 20, wd, x, 3, D - 2); drawer(iw, 21, wd, x, 23, D - 2);
      const rod = cyl(g, 1.1, 1.1, iw, BRASS(), x, H - 82, -D / 2 + D * 0.5, 12); rod.rotation.z = Math.PI / 2;
      ledStrip(g, D, iw - 8, x, H - 76.6, D - 6, 46);
      if (dec) { const cols = ['#EFE7D8', '#C9B8A0', '#8E9AA6', '#F6F1E8', '#B5673A', '#3F5A54', '#DDD3C2'], m = Math.max(3, Math.floor(iw / 11));
        for (let k = 0; k < m; k++) { const hx = x - iw / 2 + 7 + k * (iw - 14) / Math.max(1, m - 1), len = 62 + (k * 13 % 5) * 9, col = cols[(k + i * 3) % cols.length];
          const hk = mesh(g, new THREE.TorusGeometry(1.5, 0.22, 5, 12, Math.PI * 1.4), CHROME(), hx, H - 84.2, -D / 2 + D * 0.5); hk.rotation.y = Math.PI / 2;
          const shp = new THREE.Shape(); shp.moveTo(-19, 0); shp.quadraticCurveTo(-8, 5, 0, 5.5); shp.quadraticCurveTo(8, 5, 19, 0); shp.lineTo(17.5, -len); shp.lineTo(-17.5, -len); shp.closePath();
          const cl = mesh(g, new THREE.ExtrudeGeometry(shp, { depth: 2.6, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 1.2, bevelSegments: 2 }), MT.fabric(col, 3), hx - 1.3, H - 91, -D / 2 + D * 0.5); cl.rotation.y = Math.PI / 2; }
        // 上層：收納箱與摺好的衣物
        rbox(g, Math.min(36, iw * 0.42), 24, D - 14, MT.fabric('#CFC6B5', 3, 'linen'), x - iw * 0.24, H - 73 + 12 + 24 - 24, 0, 1.6); box(g, 8, 1, 0.6, MT.leather('#8A5A3A'), x - iw * 0.24, H - 61, D / 2 - 6.6);
        for (let k = 0; k < 4; k++) rbox(g, 30, 4.2, 26, MT.fabric(['#E8DFCF', '#8E9AA6', '#F6F1E8', '#C96F4A'][k], 3), x + iw * 0.22, H - 73 + 2.1 + k * 4.3, 0, 1.6);
        rbox(g, Math.min(40, iw * 0.46), 26, D - 12, MT.fabric('#B8AC98', 3, 'linen'), x + iw * 0.2, H - 37 + 13, 0, 1.6); rbox(g, Math.min(30, iw * 0.34), 20, D - 16, MT.flat('#EFEADF', 0.8), x - iw * 0.24, H - 37 + 10, 0, 1.2);
        // 下層開放格：兩雙鞋
        for (const s of [-1, 1]) for (const t of [-1, 1]) { const sh = rbox(g, 9, 6, 25, MT.leather(s < 0 ? '#EDE8DF' : '#5A4636'), x + s * iw * 0.24 + t * 5.6, dh + 6, 2, 2.6); sh.scale.y = 0.9; } }
    }
    return true;
  }
  // ── 床頭半高腰牆：木皮飾板（細溝分割）＋上緣平台與往下打的燈條
  if (v === 'wains') {
    const n = Math.max(2, Math.round(W / 60)), pw = W / n, ven = it.fin === 'matte' ? lacquer(it.color && it.color[0] === '#' ? it.color : '#D9C2A3') : MT.wood(it.color && it.color[0] === '#' ? it.color : '#D9C2A3', { rings: 22, warp: 0.12, vert: true, gloss: 0.12 });
    b(W, H - 3, 3, ven, 0, 0, 0); for (let i = 1; i < n; i++) b(0.5, H - 3, 0.5, MT.flat('#6E5A43', 0.9), -W / 2 + pw * i, 0, 2.8);
    b(W, 9, 4.2, ven, 0, 0, 0); rbox(g, W, 3, D, ven, 0, H - 1.5, 0, 0.9); ledStrip(g, D, W - 10, 0, H - 3.6, D - 2, 26);
    if (dec) { const fr = new THREE.Group(); fr.position.set(-W * 0.3, H + 13, -D / 2 + 4.2); fr.rotation.x = -0.1; g.add(fr); framed(fr, 20, 26, 1.8, MT.metal('#B8955A', 0.3), MT.flat('#F4F0E8', 0.9), ART.poster(), -13, 2.6);
      lathe(g, [[0.1, 0], [3.2, 0], [4.4, 5], [3.4, 11], [1.5, 15], [1.9, 17]], MT.flat('#2A2B2D', 0.55), W * 0.32, H, 0); for (let k = 0; k < 5; k++) { const st = cyl(g, 0.14, 0.2, 30 + k * 3, MT.flat('#9A8466', 0.8), W * 0.32 + (k - 2) * 1.5, H + 30, (k % 2) * 1.2 - 0.6, 5); st.rotation.z = (k - 2) * -0.09; } }
    return true;
  }
  // ── 懸浮化妝台：白色桌面與雙抽屜、金色把手、斜板桌腳，牆上是環形燈鏡，前面一張皮革圓凳
  if (v === 'vanity2') {
    const wh = body2(it, '#F3EFE7'), Z = -D / 2, tw = W;
    rbox(g, tw, 4, D, wh, 0, 76, 0, 1.6); rbox(g, tw - 14, 13, D - 5, wh, 0, 67.5, -1, 1.2);
    for (const s of [-1, 1]) { const dx = s * (tw - 14) / 4; rbox(g, (tw - 14) / 2 - 1.2, 11, 1.6, wh, dx, 67.5, D / 2 - 2.6, 0.5); rbox(g, 15, 1.1, 1.3, BRASS(), dx, 67.5, D / 2 - 1.4, 0.5); for (const e of [-1, 1]) cyl(g, 0.45, 0.45, 1.6, BRASS(), dx + e * 6, 67.5, D / 2 - 2.2, 8).rotation.x = Math.PI / 2; }
    for (const s of [-1, 1]) { const lg = rbox(g, 3, 76, D - 8, wh, s * (tw / 2 - 8), 37, -1, 1); lg.rotation.z = s * 0.075; }
    // 環形燈鏡
    const my = Math.min(H - 30, 128), r = Math.min(27, W * 0.26);
    const mr = mesh(g, new THREE.CylinderGeometry(r, r, 1.6, 56), mirrorMat(), 0, my, Z + 1.6); mr.rotation.x = Math.PI / 2;
    mesh(g, new THREE.TorusGeometry(r, 0.9, 10, 64), BRASS(), 0, my, Z + 2).castShadow = false;
    const ring = mesh(g, new THREE.TorusGeometry(r * 0.8, 0.7, 8, 48, Math.PI * 1.1), EMIT(), 0, my, Z + 2.6); ring.rotation.z = -Math.PI * 0.55; ring.castShadow = false;
    const gl = new THREE.Mesh(new THREE.RingGeometry(r * 0.62, r * 0.98, 48, 1, -Math.PI * 0.55, Math.PI * 1.1), memoMat('ringGlow', () => new THREE.MeshBasicMaterial({ color: '#FFD9A0', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }))); gl.position.set(0, my, Z + 2.5); g.add(gl);
    // 圓凳：上下收圓的皮革墩，中間一圈縫線
    const st = new THREE.Group(); st.position.set(tw * 0.08, 0, D / 2 + 32); g.add(st); const lm = MT.leather('#EFE6D6');
    lathe(st, [[0.1, 0], [17, 0], [19.6, 2.5], [20.6, 12], [20.6, 30], [19.4, 39], [15, 43], [0.1, 44]], lm, 0, 0, 0, 40);
    const seam = mesh(st, new THREE.TorusGeometry(20.7, 0.35, 5, 48), lm, 0, 21, 0); seam.rotation.x = Math.PI / 2; const s2 = mesh(st, new THREE.TorusGeometry(17.6, 0.3, 5, 48), lm, 0, 41.4, 0); s2.rotation.x = Math.PI / 2;
    if (dec) { const ty = 78, R2 = rnd(5);
      rbox(g, 26, 1.4, 16, MT.marble('#EFEBE5'), -tw * 0.24, ty + 0.7, -2, 0.6);
      for (const [dx, hh, rr, col] of [[-6, 14, 2.4, '#D8C8A8'], [0, 9, 3, '#E9D2C0'], [6.5, 11, 2, '#CFE3E6']]) { const bt = cyl(g, rr, rr, hh, memoMat('perf' + col, () => new THREE.MeshStandardMaterial({ color: col, roughness: 0.08, transparent: true, opacity: 0.7 })), -tw * 0.24 + dx, ty + 1.4 + hh / 2, -2 + (R2() - 0.5) * 4, 14); cyl(g, rr * 0.5, rr * 0.5, 2.4, BRASS(), bt.position.x, ty + 1.4 + hh + 1.2, bt.position.z, 10); }
      lathe(g, [[0.1, 0], [4.6, 0], [5.4, 2.4], [5.2, 5], [0.1, 5.4]], MT.ceramic('#F4F1EA'), tw * 0.16, ty, 4); lathe(g, [[0.1, 0], [3.6, 0], [4.2, 2], [4, 4], [0.1, 4.4]], MT.ceramic('#F4F1EA'), tw * 0.3, ty, 1); mesh(g, new THREE.SphereGeometry(1, 8, 6), BRASS(), tw * 0.16, ty + 5.8, 4); mesh(g, new THREE.SphereGeometry(0.9, 8, 6), BRASS(), tw * 0.3, ty + 4.8, 1);
      const pf = new THREE.Group(); pf.position.set(tw * 0.38, ty + 8, -D / 2 + 9); pf.rotation.x = -0.14; g.add(pf); framed(pf, 11, 15, 1.2, BRASS(), MT.flat('#F4F0E8', 0.9), ART.poster(), -7.5, 1.6); }
    return true;
  }
  // ── 窗簾：軌道＋兩側亞麻簾（有打褶）＋內側白紗；寬度可伸縮
  if (v === 'curtain') {
    const col = it.color && it.color[0] === '#' ? it.color : '#8D8377', lin = twoSided(MT.fabric(col, 5, { linen: 'linen', flannel: 'flannel', weave: 'herring' }[it.fin] || 'linen')), sheer = memoMat('sheer', () => new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    const top = H - 4, sheet = (len, mat, amp, pleat, sd) => { const nx = Math.max(12, Math.round(len / 1.4)), geo = new THREE.PlaneGeometry(len, top, nx, 14), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), t = (Y + top / 2) / top, k = 0.72 + 0.28 * (1 - t);   // 越往下褶子越開
        p.setZ(i, amp * k * Math.sin(X / pleat * Math.PI * 2 + sd) + amp * 0.35 * (MT.fbm(X * 0.05 + sd, Y * 0.01, 2) - 0.5)); p.setX(i, X * (0.93 + 0.07 * (1 - t))); }
      geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = mat !== sheer; m.receiveShadow = true; return m; };
    const dw = Math.min(62, W * 0.2), sw = Math.min(80, W * 0.27);
    for (const s of [-1, 1]) { const d1 = sheet(dw, lin, 3.6, 10.5, s * 2); d1.position.set(s * (W / 2 - dw / 2), top / 2, 2); g.add(d1); const s1 = sheet(sw, sheer, 2.2, 8, s * 5); s1.position.set(s * (W / 2 - dw - sw / 2 + 5), top / 2, -3); g.add(s1); }
    box(g, W + 6, 3.4, 6, lacquer('#F3EFE7'), 0, H - 1.7, 0); box(g, W + 2, 1.2, 9, MT.flat('#3A3A3C', 0.4), 0, H - 3.8, 0);
    return true;
  }
  return false;
}

// 牆上與吊掛的小物、擺飾、掛畫（y = 0 是這件東西的底；實際離地高度由型錄的 elev 決定）
function extraWall(g, it, K, P, dec) {
  const { w: W, h: H, v } = it, { D, main, white, hm, b, door } = K, Z = -D / 2;
  // ── 廚房吊櫃：白色平門、門下緣內凹的手把溝、底部一整條層板燈
  if (v === 'kupper') {
    const n = Math.max(2, Math.round(W / 45)), dw = W / n, body = it.fin === 'veneer' ? main : lacquer(it.color && it.color[0] === '#' ? it.color : '#F3EFE7');
    b(W, H - 2, D - 2, body, 0, 2, 0); b(W - 1, 2, D - 6, MT.flat('#CFC8BB', 0.6), 0, 0, 0);
    for (let i = 0; i < n; i++) { const x = -W / 2 + dw * (i + 0.5); b(dw - 0.7, H - 3.4, 2, body, x, 3, D - 2); }
    b(W, 1.4, 1.6, MT.flat('#2A2B2D', 0.5), 0, 1.7, D - 3.4);
    ledStrip(g, D, W - 6, 0, -0.4, D - 9, 52); box(g, W - 4, 0.8, 3, MT.metal('#D5D8DC', 0.4), 0, -0.4, Z + D - 9);
    return true;
  }
  // ── 電熱毛巾架：一支支獨立的橫桿固定在牆上（圓形固定座），掛一條摺好的毛巾
  if (v === 'towel') {
    const st = MT.metal('#A9A39A', 0.34), n = Math.max(3, Math.round(H / 14));
    for (let i = 0; i < n; i++) { const y = 3 + i * (H - 6) / (n - 1), tilt = 0.5;
      const bar = cyl(g, 1.1, 1.1, W, st, 0, y, Z + D - 3, 14); bar.rotation.z = Math.PI / 2; for (const s of [-1, 1]) mesh(g, new THREE.SphereGeometry(1.1, 10, 8), st, s * W / 2, y, Z + D - 3);
      const arm = cyl(g, 0.9, 0.9, D - 3, st, -W / 2 + 5, y, Z + (D - 3) / 2, 10); arm.rotation.x = Math.PI / 2; const fl = cyl(g, 3.6, 3.6, 1.2, st, -W / 2 + 5, y, Z + 0.6, 22); fl.rotation.x = Math.PI / 2; void tilt; }
    if (dec) { const tw = W * 0.62, tm = twoSided(MT.fabric('#F4F1EA', 4, 'knit')), top = 3 + (n - 1) * (H - 6) / (n - 1);
      const geo = new THREE.PlaneGeometry(tw, H * 0.86, 20, 30), p = geo.attributes.position, L = H * 0.86;
      for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), s = (L / 2 - Y), fr = L * 0.34;   // 前面垂得長、後面短，披在最上面那支桿子上
        const back = s < fr, d = back ? fr - s : s - fr, zz = (back ? -1 : 1) * Math.min(2.2, d * 0.9) + 0.5 * (MT.fbm(X * 0.08, Y * 0.05, 2) - 0.5), yy = top + 1.6 - Math.max(0, d - 1.2);
        p.setXYZ(i, X, yy, zz); }
      geo.computeVertexNormals(); mesh(g, geo, tm, W * 0.12, 0, Z + D - 3);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(tw + 0.2, 5), twoSided(MT.fabric('#D9B8A8', 4, 'knit'))); band.position.set(W * 0.12, top - L * 0.66 + 9, Z + D - 3 + 2.75); g.add(band); }
    return true;
  }
  // ── 捲筒衛生紙架：圓筒蓋＋紙捲
  if (v === 'tp') {
    const st = MT.metal('#A9A39A', 0.34); const arm = cyl(g, 1.2, 1.2, D - 5, st, 0, H / 2, Z + (D - 5) / 2, 12); arm.rotation.x = Math.PI / 2; const fl = cyl(g, 3.4, 3.4, 1.2, st, 0, H / 2, Z + 0.6, 20); fl.rotation.x = Math.PI / 2;
    const roll = cyl(g, 5.4, 5.4, 10.5, MT.flat('#F7F5F0', 0.95), 0, H / 2, Z + D - 6, 26); roll.rotation.z = Math.PI / 2; const core = cyl(g, 2, 2, 10.7, MT.flat('#C9B8A0', 0.9), 0, H / 2, Z + D - 6, 14); core.rotation.z = Math.PI / 2;
    const cap = mesh(g, new THREE.CylinderGeometry(6.1, 6.1, 11.6, 28, 1, true, Math.PI * 0.15, Math.PI * 1.05), twoSided(st), 0, H / 2, Z + D - 6); cap.rotation.z = Math.PI / 2;
    box(g, 9.6, 5, 0.25, MT.flat('#F7F5F0', 0.95), 0, H / 2 - 7.6, Z + D - 1.2);
    for (const s of [-1, 1]) { const e = cyl(g, 6.1, 6.1, 0.6, MT.flat('#4E5A52', 0.5), s * 5.9, H / 2, Z + D - 6, 26); e.rotation.z = Math.PI / 2; }
    return true;
  }
  // ── 床邊玻璃吊燈：細線從天花板垂下，霧面玻璃燈罩（葫蘆形）
  if (v === 'pendA') {
    const cord = MT.flat('#1F1F21', 0.6), sh = 34; cyl(g, 4.5, 4.5, 1.6, cord, 0, H - 0.8, 0, 20); cyl(g, 0.22, 0.22, H - sh - 1, cord, 0, sh + (H - sh - 1) / 2, 0, 6);
    cyl(g, 1.8, 2.2, 3.4, BRASS(), 0, sh + 1.2, 0, 14);
    const glass = memoMat('pendGlass', () => new THREE.MeshStandardMaterial({ color: '#FFF4E2', emissive: '#FFD9A0', emissiveIntensity: 0.55, roughness: 0.7, transparent: true, opacity: 0.92 }));
    lathe(g, [[2.2, sh], [6.4, sh - 2], [8, sh - 8], [5.6, sh - 15], [4.6, sh - 18], [5.8, sh - 21], [8.4, sh - 27], [7, sh - 33], [2.4, sh - 34], [0.1, sh - 34]], glass, 0, 0, 0, 36).castShadow = false;
    return true;
  }
  // ── 線型吊燈：兩條細線吊一支金屬長桿，底面整條發光，另外垂三顆小吊燈
  if (v === 'pendL') {
    const cord = MT.flat('#1F1F21', 0.6), by = 0;
    box(g, W * 0.5, 1.6, 5, cord, 0, H - 0.8, 0); for (const s of [-1, 1]) cyl(g, 0.16, 0.16, H - 4, cord, s * W * 0.38, 4 + (H - 4) / 2, 0, 5);
    rbox(g, W, 2.6, 3.2, BRASS(), 0, by + 2.7, 0, 1.1); box(g, W - 4, 0.6, 2, EMIT(), 0, by + 1.2, 0).castShadow = false;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(W - 4, 26), glowMat(0.3)); gl.position.set(0, by - 12, 0); g.add(gl);
    return true;
  }
  // ── 桌上擺飾
  if (v === 'decoA') { glassVase(g, 0, 0, 0, 1.15); return true; }
  if (v === 'decoB') { const ty = bookStack(g, 0, 0, 0, 3, 0.06); cactusBowl(g, 0, ty, 0, 0.95); return true; }
  // ── 掛畫（都是原創圖樣）
  if (v === 'art1') { framed(g, W, H, D, MT.flat('#1F1F21', 0.45), null, ART.lines()); return true; }
  if (v === 'art3') { framed(g, W, H, D, MT.wood('#C08A52', { rings: 10 }), MT.flat('#F4F0E8', 0.9), ART.arches(), 0, Math.min(7, W * 0.09)); return true; }
  if (v === 'art2') {   // 立體畫：左半是一排實木圓棒，右上陶土色塊、下半米白亞麻
    const f = 2.2, oak = MT.wood('#D9C2A3', { rings: 12, vert: true }), iw = W - 2 * f, ih = H - 2 * f, lw = iw * 0.56, n = Math.max(6, Math.round(lw / 4.6)), pw = lw / n, sh = ih * 0.56;
    box(g, W, H, 1, MT.flat('#CFC8BB', 0.9), 0, H / 2, Z + 0.5); for (const s of [-1, 1]) { box(g, f, H, D, oak, s * (W / 2 - f / 2), H / 2, 0); box(g, iw, f, D, oak, 0, H / 2 + s * (H / 2 - f / 2), 0); }
    box(g, iw, ih - sh, 1.2, MT.fabric('#EFE9DD', 3, 'linen'), 0, f + (ih - sh) / 2, Z + 1.6);
    box(g, iw - lw, sh, 1.6, MT.flat('#B9774F', 0.85), -iw / 2 + lw + (iw - lw) / 2, f + ih - sh / 2, Z + 1.8);
    for (let i = 0; i < n; i++) { const c = cyl(g, pw * 0.44, pw * 0.44, sh, MT.wood(i % 3 === 1 ? '#C9B08C' : '#D9C2A3', { rings: 10, vert: true }), -iw / 2 + pw * (i + 0.5), f + ih - sh / 2, Z + 1 + pw * 0.44, 14); c.scale.z = 0.8; }
    return true;
  }
  return false;
}
// 原創圖樣（用 canvas 畫）
const ART = {
  // 大色塊＋一筆到底的黑線：橘、磚紅、米白
  lines: () => artMat('lines', (x, w, h) => {
    x.fillStyle = '#EFE6D6'; x.fillRect(0, 0, w, h);
    const blob = (col, pts) => { x.fillStyle = col; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 6) x.bezierCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], pts[i + 4], pts[i + 5]); x.closePath(); x.fill(); };
    blob('#E0872F', [-20, h * 0.1, w * 0.3, -h * 0.05, w * 0.62, h * 0.1, w * 0.56, h * 0.4, w * 0.5, h * 0.7, w * 0.2, h * 0.86, -20, h * 0.8]);
    blob('#A8351E', [w * 0.62, -10, w * 0.9, -10, w * 1.05, h * 0.2, w * 1.05, h * 0.46, w * 0.86, h * 0.4, w * 0.7, h * 0.24, w * 0.62, -10]);
    blob('#D9B58A', [w * 0.5, h * 0.64, w * 0.76, h * 0.52, w * 1.05, h * 0.62, w * 1.05, h * 1.02, w * 0.8, h * 1.03, w * 0.46, h * 0.98, w * 0.5, h * 0.64]);
    blob('#F6EFE2', [w * 0.16, h * 0.3, w * 0.34, h * 0.2, w * 0.44, h * 0.36, w * 0.36, h * 0.5, w * 0.26, h * 0.6, w * 0.12, h * 0.48, w * 0.16, h * 0.3]);
    x.strokeStyle = '#1B1A18'; x.lineWidth = w * 0.007; x.lineCap = 'round'; x.beginPath(); x.moveTo(w * 0.08, h * 0.96); x.bezierCurveTo(w * 0.3, h * 0.5, w * 0.1, h * 0.2, w * 0.46, h * 0.12); x.bezierCurveTo(w * 0.86, h * 0.04, w * 0.9, h * 0.5, w * 0.6, h * 0.56); x.bezierCurveTo(w * 0.34, h * 0.62, w * 0.5, h * 0.9, w * 0.94, h * 0.8); x.stroke();
    x.beginPath(); x.moveTo(w * 0.7, h * 0.06); x.bezierCurveTo(w * 0.62, h * 0.3, w * 0.86, h * 0.34, w * 0.8, h * 0.6); x.stroke(); paperGrain(x, w, h, 0.07);
  }),
  // 幾何拱門與圓：陶土、鼠尾草綠、芥末黃
  arches: () => artMat('arches', (x, w, h) => {
    x.fillStyle = '#F3EDE1'; x.fillRect(0, 0, w, h);
    const arch = (cx, by, r, hh, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx - r, by); x.lineTo(cx - r, by - hh); x.arc(cx, by - hh, r, Math.PI, 0); x.lineTo(cx + r, by); x.closePath(); x.fill(); };
    x.fillStyle = '#E3B04B'; x.beginPath(); x.arc(w * 0.7, h * 0.24, w * 0.15, 0, Math.PI * 2); x.fill();
    arch(w * 0.36, h * 0.9, w * 0.24, h * 0.36, '#B9654A'); arch(w * 0.36, h * 0.9, w * 0.15, h * 0.3, '#F3EDE1'); arch(w * 0.36, h * 0.9, w * 0.075, h * 0.24, '#8E9A78');
    arch(w * 0.72, h * 0.9, w * 0.16, h * 0.18, '#3F5A54'); x.fillStyle = '#2A2B2D'; x.fillRect(w * 0.1, h * 0.9, w * 0.8, h * 0.006);
    x.strokeStyle = '#2A2B2D'; x.lineWidth = w * 0.005; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(w * (0.12 + i * 0.02), h * 0.14); x.lineTo(w * (0.12 + i * 0.02), h * 0.3); x.stroke(); } paperGrain(x, w, h, 0.06);
  }),
  // 小幅海報：柔和的山丘與太陽（放在櫃上的小相框用）
  poster: () => artMat('poster', (x, w, h) => {
    x.fillStyle = '#F1E7D6'; x.fillRect(0, 0, w, h); x.fillStyle = '#D9824A'; x.beginPath(); x.arc(w * 0.62, h * 0.34, w * 0.17, 0, Math.PI * 2); x.fill();
    for (const [y, col, a] of [[0.56, '#C9B08C', 0.9], [0.68, '#8E9A78', 1.3], [0.8, '#3F5A54', 0.7]]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * y); for (let i = 0; i <= 20; i++) x.lineTo(w * i / 20, h * (y + 0.05 * Math.sin(i / 20 * Math.PI * 2 * a + y * 9))); x.lineTo(w, h); x.fill(); } paperGrain(x, w, h, 0.06);
  }, 256, 340),
  // 螢幕上的時鐘畫面
  clock: () => memoMat('artclock', () => { const c = document.createElement('canvas'); c.width = 512; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#0B0C0E'; x.fillRect(0, 0, 512, 300);
    x.fillStyle = '#F2F0EB'; x.font = '700 150px "Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('10:24', 256, 156);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.5, roughness: 0.2 }); }),
};


export function buildItem(it, style, opts = {}) {
  const g = new THREE.Group(), o = Object.assign({ decor: true }, opts);
  const hex = it.color && it.color[0] === '#';
  const sk = style.sk, P = { wood: style.woods[0] === 'marble' ? 'walnut' : style.woods[0], fabric: hex ? it.color : style.fabrics[0], accent: style.accent, sk };
  const spec = Object.assign({}, it, { styled: false });
  if (!it.fin && STYLE_FIN[it.cat] && STYLE_FIN[it.cat][sk] && (it.v == null || it.cat === 'sofa' || it.cat === 'ksys')) Object.assign(spec, STYLE_FIN[it.cat][sk]);   // 風格預設材質（手機沒指定時）
  if (CABS[it.cat] && hex && (it.fin === 'wood' || it.fin === 'paint')) spec.color = it.fin[0] + it.color;   // 櫃子：木紋或烤漆＋顏色
  (B[it.t] || ((gg) => box(gg, it.w, it.h, it.d, M('paint', '#CCCCCC'), 0, it.h / 2, 0)))(g, spec, P, o);
  g.scale.setScalar(0.01);
  return g;
}

const mm = new Map(), memoMat = (k, f) => (mm.has(k) ? mm.get(k) : (mm.set(k, f()), mm.get(k)));
// ---------- 模擬人偶：穿衣服、有五官（簡約可愛臉），會站、坐、躺 ----------
const HT = {
  m: { head: 0.130, sh: 0.128, hip: 0.090, waist: 0.080, chest: 0.105, crotch: 0.47, shY: 0.815, limb: 1.0, c: ['#DDB493', '#4F6D8F', '#3A3F4A', '#2A2B2D', '#2E2622'] },
  f: { head: 0.132, sh: 0.112, hip: 0.098, waist: 0.068, chest: 0.095, crotch: 0.47, shY: 0.812, limb: 0.88, c: ['#E6C2A6', '#C98274', '#E9E2D6', '#8A6A4F', '#4A3328'] },
  c: { head: 0.185, sh: 0.115, hip: 0.095, waist: 0.088, chest: 0.100, crotch: 0.42, shY: 0.765, limb: 1.05, c: ['#E8C5A8', '#E3B23C', '#5E7FA3', '#F2F2F0', '#3A2A20'] },
};
// 把人偶校正成剛好等於標示身高（含頭髮與鞋底），腳底貼地
const PK = {};
export function buildPerson(spec, pose) {
  if (!PK[spec.v]) { const b = new THREE.Box3().setFromObject(rawPerson(spec, { mode: 'stand' })); PK[spec.v] = { k: spec.h * 0.01 / (b.max.y - b.min.y), y0: b.min.y * 100 }; }
  const g = rawPerson(spec, pose), { k, y0 } = PK[spec.v];
  g.scale.multiplyScalar(k); if (pose.mode === 'stand') g.children[0].position.y -= y0;
  return g;
}
function rawPerson(spec, pose) {
  const type = spec.v, T = HT[type], H = spec.h, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const skin = MT.flat(T.c[0], 0.6), topM = MT.fabric(T.c[1], 3), bot = MT.fabric(T.c[2], 3), shoe = MT.flat(T.c[3], 0.7), hair = MT.flat(T.c[4], 0.8);
  const add = (p, geo, m, x = 0, y = 0, z = 0) => mesh(p, geo, m, x, y, z), sph = (p, r, m, x, y, z) => add(p, new THREE.SphereGeometry(r, 18, 12), m, x, y, z);
  const seg = (p, r1, r2, len, m) => add(p, new THREE.CylinderGeometry(r1, r2, len, 16), m, 0, -len / 2, 0);
  const L = T.limb, crotch = T.crotch * H, torsoH = T.shY * H - crotch, sit = pose.mode === 'sit', base = sit ? pose.seat + 0.045 * H : crotch;
  const prof = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * H, y * torsoH)), 24);
  add(body, prof([[0.001, -0.10], [T.hip * 0.75, -0.07], [T.hip, 0.02], [T.hip * 0.98, 0.14], [T.waist * 1.05, 0.30]]), bot, 0, base, 0).scale.z = 0.66;
  add(body, prof([[T.waist * 1.05, 0.30], [T.waist, 0.42], [T.chest, 0.70], [T.sh * 0.92, 0.90], [T.sh * 0.80, 0.985], [0.034, 1.04], [0.03, 1.06]]), topM, 0, base, 0).scale.z = type === 'f' ? 0.66 : 0.62;
  const hh = T.head * H, headY = H - hh / 2 + (sit ? base - crotch : 0);
  add(body, new THREE.CylinderGeometry(0.027 * H, 0.031 * H, 0.06 * H, 14), skin, 0, base + torsoH * 1.06, 0);
  const hg = new THREE.Group(); hg.position.set(0, headY, 0.004 * H); body.add(hg);
  const r = hh / 2, ea = 0.78 * r, ec = 0.9 * r, kid = type === 'c', surf = (x, y) => ec * Math.sqrt(Math.max(0, 1 - (x / ea) ** 2 - (y / r) ** 2));
  const part = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const me = add(hg, geo, m, x, y, z); me.scale.set(sx, sy, sz); me.castShadow = false; return me; }, S = (rad) => new THREE.SphereGeometry(rad, 16, 10);
  part(new THREE.SphereGeometry(r, 24, 18), skin, 0, 0, 0, 0.78, 1, 0.9).castShadow = true;
  const dark = MT.flat('#2A211D', 0.25), lip = MT.flat(type === 'm' ? '#B8766A' : '#C96A66', 0.5), blush = memoMat('blush', () => new THREE.MeshStandardMaterial({ color: '#F0A79B', roughness: 0.8, transparent: true, opacity: 0.55 }));
  const ey = kid ? -0.10 * r : -0.02 * r, ex = 0.38 * ea, es = kid ? 1.25 : 1, ny = ey - 0.22 * r, my = ny - 0.26 * r;
  for (const sx of [-1, 1]) {
    part(S(0.13 * r), skin, sx * ea * 0.97, ey - 0.05 * r, -0.06 * r, 0.4, 1, 0.7);
    part(S(0.085 * r * es), dark, sx * ex, ey, surf(ex, ey) - 0.01 * r, 1, 1.25, 0.5);
    const b = part(new THREE.BoxGeometry(0.24 * r, 0.035 * r, 0.035 * r), hair, sx * ex, ey + 0.23 * r * es, surf(ex, ey + 0.2 * r) - 0.005 * r); b.rotation.z = -sx * 0.1; b.rotation.y = sx * 0.3;
    part(S(0.09 * r), blush, sx * 0.55 * ea, ny - 0.02 * r, surf(0.55 * ea, ny) - 0.06 * r, 1.2, 0.8, 0.3);
  }
  part(S(0.06 * r), skin, 0, ny, surf(0, ny) + 0.02 * r);
  const arc = Math.PI * 0.62; part(new THREE.TorusGeometry(0.15 * r, 0.02 * r, 6, 14, arc), lip, 0, my + 0.13 * r, surf(0, my) - 0.01 * r).rotation.z = -Math.PI / 2 - arc / 2;
  const cap = (th, rx, sc = 1.07) => { const h = part(new THREE.SphereGeometry(r * sc, 24, 14, 0, Math.PI * 2, 0, th), hair, 0, 0.03 * r, -0.03 * r, 0.8, 1, 0.93); h.rotation.x = rx; h.castShadow = true; };
  if (type === 'm') { cap(Math.PI * 0.5, -0.42); part(S(0.3 * r), hair, 0.12 * r, 0.82 * r, 0.52 * r, 1.9, 0.5, 0.9).rotation.z = -0.15; }
  else if (type === 'f') { cap(Math.PI * 0.52, -0.5, 1.09); part(S(r), hair, 0, -0.35 * r, -0.5 * r, 0.82, 1.2, 0.5); for (const sx of [-1, 1]) part(S(0.3 * r), hair, sx * 0.66 * r, -0.2 * r, 0.02 * r, 0.4, 2.2, 0.75); part(S(0.4 * r), hair, -0.2 * r, 0.72 * r, 0.5 * r, 1.5, 0.5, 0.8).rotation.z = 0.35; }
  else { cap(Math.PI * 0.5, -0.36, 1.08); part(S(0.42 * r), hair, 0, 0.62 * r, 0.56 * r, 1.55, 0.55, 0.7); }
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * T.sh * H * 0.84, base + torsoH * 0.93, 0); sh.rotation.z = sx * 0.09; sh.rotation.x = sit ? -0.35 : 0.04; body.add(sh);
    sph(sh, 0.036 * H * L, topM, 0, 0, 0); const ua = 0.165 * H, fa = 0.145 * H;
    seg(sh, 0.033 * H * L, 0.027 * H * L, ua, skin); add(sh, new THREE.CylinderGeometry(0.036 * H * L, 0.034 * H * L, ua * (type === 'm' ? 0.62 : 0.4), 16), topM, 0, -ua * (type === 'm' ? 0.31 : 0.2), 0);
    const el = new THREE.Group(); el.position.y = -ua; el.rotation.x = sit ? -1.0 : -0.12; sh.add(el);
    sph(el, 0.027 * H * L, skin, 0, 0, 0); seg(el, 0.026 * H * L, 0.019 * H * L, fa, skin); sph(el, 0.03 * H, skin, 0, -fa - 0.025 * H, 0).scale.set(0.45, 1, 0.8);
    const th = crotch * 0.50, shn = crotch * 0.50 - 0.035 * H, hip = new THREE.Group(); hip.position.set(sx * T.hip * H * 0.55, base, 0); hip.rotation.x = sit ? -Math.PI / 2 : 0; body.add(hip);
    seg(hip, 0.052 * H * L, 0.038 * H * L, th, bot);
    const knee = new THREE.Group(); knee.position.y = -th; knee.rotation.x = sit ? Math.PI / 2 : 0; hip.add(knee);
    sph(knee, 0.038 * H * L, bot, 0, 0, 0); seg(knee, 0.037 * H * L, 0.024 * H * L, shn, type === 'f' ? skin : bot);
    sph(knee, 0.04 * H, shoe, 0, -shn - 0.012 * H, 0.03 * H).scale.set(0.62, 0.5, 1.55);
  }
  if (pose.mode === 'lie') { body.rotation.x = -Math.PI / 2; body.position.set(0, 0.075 * H, H / 2); }
  g.scale.setScalar(0.01);
  return g;
}

// ===== 沙發（模型屋精緻版）：獨立包布坐墊＋上下滾邊＋針腳、兩層貴妃凳、毛氈布 =====
// 絨面布：細絨毛凹凸＋側光下的柔和光澤（sheen），像模型屋的麂皮絨
const velvet = (c, rep = 3, kind = 'flannel') => { const k = 'vel' + kind + c + rep; if (!physM.has(k)) { const f = MT.fabric(c, rep, kind); f.map.repeat.set(1, 1); f.normalMap.repeat.set(1, 1); physM.set(k, new THREE.MeshPhysicalMaterial({ map: f.map, normalMap: f.normalMap, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.97, sheen: 0.45, sheenRoughness: 0.45, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#FFFFFF'), 0.3) })); } return physM.get(k); };
// 塞飽的軟墊塊：圓角＋頂面微鼓＋四面中間微微外凸＋極淡的布面起伏
// crease：靠扶手那一端（-1 左、1 右）的頂面帶幾道淺皺褶；pipe：上下緣各一圈滾邊＋頂面一圈針腳
function contour(w, d, r, y, step = 1.2) {   // 圓角矩形輪廓（點很密，滾邊才會貼著走、轉角跟著弧度）
  const pts = [], a = w / 2 - r, b = d / 2 - r, seg = (x1, z1, x2, z2) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / step)); for (let k = 0; k < n; k++) pts.push(new THREE.Vector3(x1 + (x2 - x1) * k / n, y, z1 + (z2 - z1) * k / n)); };
  const arc = (cx, cz, a0) => { const n = Math.max(4, Math.round(r * Math.PI / 2 / step)); for (let k = 0; k < n; k++) { const q = a0 + k / n * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(q) * r, y, cz + Math.sin(q) * r)); } };
  seg(a + r, -b, a + r, b); arc(a, b, 0); seg(a, b + r, -a, b + r); arc(-a, b, Math.PI / 2); seg(-a - r, b, -a - r, -b); arc(-a, -b, Math.PI); seg(-a, -b - r, a, -b - r); arc(a, -b, Math.PI * 1.5); return pts;
}
const pipeMats = new Map();
function pipeMat(c, len) {   // 滾邊布：同色略深，沿長度方向的細斜紋（包布繩）
  const k = c + Math.round(len / 10); if (!pipeMats.has(k)) { const b = velvet(shade(c, 0.84), 1, 'felt'), m2 = b.clone(); m2.map = b.map.clone(); m2.normalMap = b.normalMap.clone(); for (const tx of [m2.map, m2.normalMap]) { tx.repeat.set(len / 2.2, 0.25); tx.needsUpdate = true; } m2.normalScale = new THREE.Vector2(1.6, 1.6); pipeMats.set(k, m2); } return pipeMats.get(k);
}
function stitches(g, pts, y, m) {   // 沿輪廓一排細針腳（小短線，每 0.8 cm 一針）
  const curve = new THREE.CatmullRomCurve3(pts, true), L = curve.getLength(), n = Math.floor(L / 0.9), im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.5, 0.17), m, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const t = i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t); o.position.set(p.x, y, p.z); o.rotation.set(0, -Math.atan2(tg.z, tg.x), 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } g.add(im);
}
function plump(p, w, h, d, m, x, y, z, { r = 6, crown = 0.1, side = 0.9, front = 0, sd = 1, crease = 0, pipe = null, pipeBot = true, sideX = null } = {}) {
  if (sideX === null) sideX = side;
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); r = Math.min(r, h / 2 - 0.01, w / 2 - 0.01, d / 2 - 0.01);
  const geo = new RoundedBoxGeometry(w, h, d, 10, r), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { let X = pos.getX(i), Y = pos.getY(i), Z = pos.getZ(i); const u = X / (w / 2), yv = Y / (h / 2), v = Z / (d / 2), cu = Math.max(0, 1 - u * u), cv = Math.max(0, 1 - v * v), cy = Math.max(0, 1 - yv * yv);
    const wr = (MT.fbm(X * 0.07 + sd, Z * 0.07 + Y * 0.05 + sd * 2, 3) - 0.5) * 0.7;
    if (Y > 0) { Y += crown * h * cu * cv + wr * cu * cv;
      if (crease && u * crease > 0.55) { const k = (u * crease - 0.55) / 0.45, rip = Math.pow(Math.abs(Math.sin(Z * 0.32 + MT.fbm(Z * 0.05, sd, 2) * 4 + sd)), 3); Y -= 0.55 * k * rip * cv; } }
    const ss = (e) => { const q = Math.min(1, Math.max(0, (e - 0.7) / 0.28)); return q * q * (3 - 2 * q); }; X += Math.sign(X) * sideX * cy * cv * ss(Math.abs(u)); Z += Math.sign(Z) * side * cy * cu * ss(Math.abs(v)) + (Z > 0 ? front * cy * cu : 0);
    pos.setXYZ(i, X, Y, Z); }
  boxUV(mesh(g, smooth(geo), m), m.sheen ? 11 : 40);
  if (pipe) {   // 滾邊放在上下緣圓角的 45 度位置，比布面略凸
    const ins = r * 0.293 - 0.2, pr = 0.68, ptsT = contour(w - 2 * ins, d - 2 * ins, Math.max(0.5, r - ins), h / 2 - ins), pm = pipeMat(pipe, (w + d) * 2);
    for (const yy of pipeBot ? [h / 2 - ins, -h / 2 + ins] : [h / 2 - ins]) { const pts = ptsT.map((q) => new THREE.Vector3(q.x, yy, q.z)); mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), pts.length * 2, pr, 8, true), pm); }
    const si = 1.6; stitches(g, contour(w - 2 * (r + si), d - 2 * (r + si), Math.max(0.5, r * 0.6), 0, 0.8), h / 2 + 0.05, MT.flat(shade(pipe, 0.66), 0.9));
  }
  return g;
}
let houndTex = null;
function hound() {   // 千鳥格（黑白）
  if (!houndTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), c = 4; x.fillStyle = '#F2EFEA'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#1F1F21';
    for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const a = i % 8, b = j % 8, on = a < 4 && b < 4 ? 1 : a >= 4 && b >= 4 ? 0 : ((a - b + 16) % 4) < 2 ? (a < 4 ? 1 : 0) : (a < 4 ? 0 : 1); if (on) x.fillRect(i * c, j * c, c, c); }
    const im = x.getImageData(0, 0, 256, 256), dd = im.data; for (let k = 0; k < dd.length; k += 4) { const n = (Math.random() - 0.5) * 26; dd[k] += n; dd[k + 1] += n; dd[k + 2] += n; } x.putImageData(im, 0, 0);
    houndTex = new THREE.CanvasTexture(cv); houndTex.wrapS = houndTex.wrapT = THREE.RepeatWrapping; houndTex.repeat.set(2, 2); houndTex.colorSpace = THREE.SRGBColorSpace; houndTex.anisotropy = 8; }
  const f = MT.fabric('#808080', 6, 'linen'); return phys('hound', { map: houndTex, normalMap: f.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.9, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFFFFF') });
}
B.sofa = ((old) => (g, it, P, o) => {
  // 依模型屋照片：低矮貼地的厚實布沙發、兩側粗圓扶手、三顆獨立包布坐墊（上下滾邊）、整片厚靠背、右前方兩層的貴妃凳，五顆不同布料抱枕
  const { w, d, h, v } = it, fin = it.fin || 'flannel';
  if (v === 'stool' || fin === 'leather') return old(g, it, P, o);
  const isL = v === 'L' || v === 'Lr', dm = isL ? 92 : d, side = v === 'Lr' ? -1 : 1, kind = fin === 'weave' ? 'herring' : fin === 'linen' ? 'linen' : 'felt';
  const f = velvet(P.fabric, 4, kind), fc = velvet(P.fabric, 3, kind), toe = MT.flat(shade(P.fabric, 0.35), 0.9), C = P.fabric;
  const s = new THREE.Group(); s.position.z = -(d - dm) / 2; g.add(s);
  const y0 = 3, baseT = 24, seatT = 45, armT = 60, aw = 24, bt = 24, top = Math.min(h, 76), gap = 1.4;
  rbox(s, w - 8, y0 + 0.5, dm - 8, toe, 0, (y0 + 0.5) / 2, 0, 0.4, 2);
  plump(s, w - 4, baseT - y0, dm - 4, f, 0, y0 + (baseT - y0) / 2, -0.5, { r: 4, crown: 0, side: 0.4, front: 0.4, sd: 2 });   // 底座（比坐墊內縮，坐墊前緣會蓋出來）
  plump(s, w - 2, top - y0, bt, f, 0, y0 + (top - y0) / 2, -dm / 2 + bt / 2, { r: 10, crown: 0.025, side: 0.6, front: 1.8, sd: 3 });
  for (const sx of [-1, 1]) plump(s, aw, armT - y0, dm, f, sx * (w / 2 - aw / 2), y0 + (armT - y0) / 2, 0.6, { r: 10, crown: 0.03, side: 0.9, front: 1.2, sd: 7 + sx });
  const inner = w - 2 * aw - 1, n = Math.max(1, Math.round(inner / 72)), cw = inner / n, sdp = dm - bt + 1, sz = -dm / 2 + bt + sdp / 2 + 0.6, sy = (baseT + seatT) / 2 + 0.2;
  const cav = MT.flat(shade(P.fabric, 0.14), 1);   // 坐墊縫裡的暗部（縫很窄，光進不去）
  for (let i = 1; i < n; i++) rbox(s, gap + 0.4, seatT - baseT - 3, sdp - 10, cav, -inner / 2 + cw * i, baseT + (seatT - baseT - 3) / 2, sz - 3, 0.2, 1);
  for (let i = 0; i < n; i++) plump(s, cw - gap, seatT - baseT, sdp, fc, -inner / 2 + cw * (i + 0.5), sy, sz, { r: 5.5, crown: 0.13, side: 1.1, sideX: 0.15, front: 0.7, sd: i * 5 + 1, crease: i === 0 ? -1 : i === n - 1 ? 1 : 0, pipe: C });
  if (isL) {   // 貴妃凳：下層底座內縮一圈，上層獨立軟墊（上下滾邊），交界有一道陰影
    const cwid = cw + aw, ext = d - dm, x = side * (w / 2 - cwid / 2), z = dm / 2 + ext / 2 + 0.8, ins = 1.6;
    rbox(s, cwid - 10, y0 + 0.5, ext - 10, toe, x, (y0 + 0.5) / 2, z, 0.4, 2);
    plump(s, cwid - 2 * ins, baseT - y0 + 0.4, ext - 2 * ins, f, x, y0 + (baseT - y0) / 2, z, { r: 3.5, crown: 0, side: 0.35, sd: 4 });
    plump(s, cwid - 0.6, seatT - baseT, ext - 0.6, fc, x, sy, z, { r: 5.5, crown: 0.1, side: 1.1, front: 0.7, sd: 21, crease: side, pipe: C });
  }
  if (o.decor && w >= 140) {
    const py = seatT + 19, pz = -dm / 2 + bt + 8, x0 = -inner / 2, x1 = inner / 2;
    const set = [[velvet(shade(C, 0.86), 2, 'felt'), x0 + 18, 0.32, -0.12, 44, 0], [MT.fabric('#BDBBB8', 2, 'quilt'), x0 + 50, 0.12, 0.06, 43, 3.5], [MT.fabric('#F6F4F0', 3, 'boucle'), 4, 0.02, 0.0, 41, 1],
      [hound(), x1 - 52, -0.12, 0.08, 43, 3.5], [velvet('#BFC4CC', 3, 'boucle'), x1 - 18, -0.34, 0.1, 44, 0]];
    if (w < 200) set.splice(2, 2);
    set.forEach(([m2, x, ry, rz, sz2, dz], i) => { const p2 = softPillow(s, sz2, sz2, 16, m2, x, py - (44 - sz2) / 2, pz + dz, { sd: i * 3 + 2 }); p2.rotation.set(-0.26, ry, rz); pressPillow(p2, 16, sz2); });
  }
})(B.sofa);
function pressPillow(g, t, hgt) {   // 抱枕背面靠著椅背的地方壓扁，底部坐在坐墊上也略壓平
  g.traverse((me) => { if (!me.isMesh) return; const pos = me.geometry.attributes.position; let neg = 0; for (let i = 0; i < pos.count; i++) neg += pos.getZ(i) < 0 ? 1 : 0; const back = neg > pos.count / 2;
    for (let i = 0; i < pos.count; i++) { let Y = pos.getY(i), Z = pos.getZ(i); const lim = t * 0.2, bot = -hgt / 2 + 5;
      if (back && Z < -lim) Z = -lim - (-Z - lim) * 0.25 - 0.4 * Math.max(0, Math.sin(Y * 0.6)) * 0.3;
      if (Y < bot) { const k = (bot - Y) / 5; Z *= 1 - 0.35 * k; Y = bot - (bot - Y) * 0.7; }
      pos.setY(i, Y); pos.setZ(i, Z); }
    me.geometry.computeVertexNormals(); });
}
