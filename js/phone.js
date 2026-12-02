// 手機端：風格、平面圖編輯器、3D 家具型錄、人偶、3D 導覽搖桿
import { PLAN, UNIT, setUnit, roomAt, setCuts, cutRects } from './plan.js?v=20261202b';
import { CATS, GROUPS, PEOPLE, getItem, STYLES, FLOOR_GROUPS, FLOORS, WALL_GROUPS, parseWall, FINISH, finishOf, lenRange, elevRange, resolvePeople, keepOffBeds, SIZES, CEILS } from './catalog.js?v=20261202b';
import * as ART from './planart.js?v=20261202b';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = { tab: 'style', net: 'wait', netText: '正在連線…', st: null, room: null, sel: null, drag: null, resetArm: false, group: GROUPS[0], cat: null, sheet: null };
const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
let peer = null, conn = null, fast = null, jn = 0, lastKey = '', lastTouch = 0;
// 搖桿與轉頭走不排隊的通道（連不上就退回一般通道）
function sendFast(m) { try { if (fast && fast.open) return fast.send(m); } catch (e) { /* 改走一般通道 */ } send(m); }
const pending = new Map();
function send(m) { try { if (conn && conn.open) conn.send(m); } catch (e) { /* 連線已關閉 */ } }

// ================= 連線 =================
function setNet(s, text) { S.net = s; S.netText = text; $('status').dataset.s = s; $('statusText').textContent = text; update(); }
// 連線：斷線（手機休眠、換網路、訊號不好）時自動重連，不用重新整理；畫面上的進度都會保留
const HOST_ID = () => 'myhome-a1-' + room.toLowerCase();
const cid = (() => { try { return sessionStorage.cid || (sessionStorage.cid = Math.random().toString(36).slice(2, 10)); } catch (e) { return Math.random().toString(36).slice(2, 10); } })();
let lastRx = Date.now(), retryT = 0, tries = 0, everOk = false;
function newPeer() {
  try { if (peer) peer.destroy(); } catch (e) { /* 忽略 */ }
  peer = new Peer();
  peer.on('open', openConn);
  peer.on('disconnected', () => { if (S.net !== 'ok') recover(); });   // 只跟配對伺服器斷線時，已經連上的手機不受影響
  peer.on('error', (err) => {
    if (err.type === 'peer-unavailable') { if (!everOk) setNet('bad', '找不到房間 ' + room + '，請確認大螢幕還開著（會自動重試）'); recover(); }
    else if (S.net !== 'ok') { if (!everOk) setNet('bad', '連線失敗（' + err.type + '），會自動重試'); recover(); }
  });
}
function openConn() {
  try { if (conn) conn.close(); } catch (e) { /* 忽略 */ } try { if (fast) fast.close(); } catch (e) { /* 忽略 */ }
  fast = null; if (!everOk) setNet('wait', '正在連到大螢幕…');
  const c = peer.connect(HOST_ID(), { reliable: true }); conn = c;
  c.on('open', () => {
    if (conn !== c) return; lastRx = Date.now(); tries = 0; everOk = true; setNet('ok', '已連上大螢幕 ' + room); send({ t: 'hello', cid });
    try { fast = peer.connect(HOST_ID(), { reliable: false, label: 'fast' }); } catch (e) { fast = null; }
    try { c.peerConnection.addEventListener('iceconnectionstatechange', () => { const st = c.peerConnection.iceConnectionState; if (conn === c && (st === 'failed' || st === 'closed')) recover(); }); } catch (e) { /* 忽略 */ }
  });
  c.on('data', (m) => { if (conn !== c) return; lastRx = Date.now(); if (m && m.t === 'pong') return; onData(m); });
  c.on('close', () => { if (conn === c) recover(); });
  c.on('error', () => { if (conn === c) recover(); });
  setTimeout(() => { if (conn === c && !c.open) recover(); }, 9000);   // 9 秒還沒接通就再試一次
}
function recover() {
  if (retryT) return;
  if (everOk) setNet('retry', '重新連線中…');
  retryT = setTimeout(() => {
    retryT = 0; tries++;
    if (!peer || peer.destroyed || tries % 3 === 0) return newPeer();   // 試了幾次都不行就整個重來
    if (peer.disconnected) { try { peer.reconnect(); } catch (e) { newPeer(); } return; }   // 重新登入配對伺服器後會自動 openConn
    openConn();
  }, Math.min(4000, 400 * (tries + 1)));
}
function connect() {
  if (!room) return setNet('bad', '網址缺少房間代碼，請重新掃描 QR code');
  if (typeof Peer === 'undefined') return setNet('bad', '無法載入連線元件，請檢查網路');
  newPeer();
  setInterval(() => {   // 心跳：大螢幕會回 pong；超過 8 秒什麼都沒收到，就當作斷了，自動重連
    send({ t: 'ping', cid });
    if (S.net === 'ok' && Date.now() - lastRx > 8000 && !(S.shots && S.shots.busy)) recover();
  }, 2000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && everOk && Date.now() - lastRx > 3500) recover(); });   // 手機從休眠回來
  addEventListener('online', () => { if (everOk && S.net !== 'ok') recover(); });
}
function onData(m) {
  if (m && m.t === 'pos') { S.pos = m; moveMe(); return; }
  if (m && m.t === 'shot') {   // 大螢幕拍好的設計圖（只收自己要的那一份）
    if (!S.shotTok || m.tok !== S.shotTok) return;
    if (m.err) S.shots = { err: true }; else { S.shots = S.shots && S.shots.imgs ? S.shots : { imgs: [] }; S.shots.imgs[m.i] = m.img; S.shots.n = m.n; if (S.shots.imgs.filter(Boolean).length >= m.n) delete S.shots.busy; }
    update(); return;
  }   // 導覽中：大螢幕回報目前位置
  if (!m || m.t !== 'state') return;
  const keep = S.drag && S.st ? S.st.items.find((i) => i.id === S.drag.id) : null;
  S.st = m;
  if (m.unit && m.unit !== UNIT.id && setUnit(m.unit)) { S.room = null; S.sel = null; S.selCut = null; S.view = null; S.drag = null; closeSheet(); }   // 大螢幕換了戶型
  $('unitName').textContent = m.ready ? UNIT.name : '';
  if (keep) { const i = m.items.findIndex((q) => q.id === keep.id); if (i >= 0) m.items[i] = keep; }
  for (const [id, pd] of pending) {   // 剛新增、大螢幕還沒回報的家具先留著，避免閃一下消失
    if (m.items.some((q) => q.id === id) || Date.now() - pd.t > 4000) pending.delete(id); else m.items.push(pd.it);
  }
  if (S.sel && !m.items.some((i) => i.id === S.sel)) S.sel = null;
  if (m.mode === 'tour') { S.drag = null; closeSheet(); }
  update(); warmThumbs();
}

// ================= 畫面 =================
const curRoom = () => PLAN.rooms.find((r) => r.id === S.room);
// 平面圖旋轉（和大螢幕鳥瞰同步）：vdeg 順時針角度；rotVB 算出轉過之後要看的範圍
const vdeg = () => ((((S.st && S.st.vrot) || 0) % 4) + 4) % 4 * 90;
function rotVB([x, y, w, h], deg = vdeg()) {
  const t = deg * Math.PI / 180, c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t)), P = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => [a * c - b * s, a * s + b * c]);
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}
const vtools = () => '<div class="vtools"><button data-act="vrot">↻ 轉 90°</button><button data-act="vreset">預設視角</button></div>';
const inRoom = (r, it) => roomAt(it.x, it.y) === r || r.rs.some(([a, b, c, d]) => it.x >= a - 12 && it.x <= c + 12 && it.y >= b - 12 && it.y <= d + 12);
const isPerson = (it) => it.key.startsWith('person:');
const peopleIn = (r) => S.st.items.filter((i) => isPerson(i) && inRoom(r, i)).length;
function update() {
  const st = S.st, key = [S.shots ? (S.shots.err ? 'e' : S.shots.busy ? 'b' : (S.shots.imgs || []).filter(Boolean).length) : 0, innerWidth > innerHeight, S.tab, S.net, UNIT.id, st && st.ready, st && st.mode, st && st.tourBy, S.room, st && st.style, st && st.ceil, st && st.floor, st && JSON.stringify(st.floors), st && st.wall, st && JSON.stringify(st.walls), S.fk, S.wg, S.wo, S.walt, S.fg, S.fr, S.resetArm, st && st.vrot, S.pick, S.areaOpen, S.resetSty].join('|');
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === S.tab));
  if (key !== lastKey) { lastKey = key; renderMain(); }
  if (S.tab === 'edit' && st && st.mode !== 'tour' && curRoom() && !S.drag) { drawPlan(); updateSel(); }
}
const ROOM_COLORS = ['#E6B89C', '#9CC5E6', '#B7D9A8', '#E6D49C', '#C9B3E6', '#9CE0D6', '#E6A8C4', '#C8C8C8', '#D9C2A0'];
const cutPatch = () => (S.st.cut || []).flatMap((i) => cutRects(i)).map(([a, b, c, d]) => `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="url(#f-main)"/>`).join('');   // 拆掉的牆底下補地板
const planBase = (vb) => (setCuts(S.st.cut), ART.defs(S.st.style, S.st.floor, S.st.floors) + ART.floors(vb, S.st.floors) + cutPatch()), planWalls = () => ART.walls();
// 牆面材質選單：先選種類，石材再選亮面／霧面、木紋再選木皮／格柵，最後選顏色
function wallOpts(cur) {
  const pw = parseWall(cur), wg = S.wg ?? Math.max(0, WALL_GROUPS.findIndex((g) => pw && g === pw.group)), G = WALL_GROUPS[wg], same = pw && pw.group === G;
  const matte = S.wo ?? (same ? pw.matte : !!G.matte), kind = S.walt ?? (same ? pw.kind : G.k);
  return { pw, wg, G, matte: !!G.sheen && matte, kind: G.alt ? kind : G.k, same };
}
function setWall(k) {
  const fr = S.fr || ''; S.st.walls = S.st.walls || {};
  if (fr) { if (k) S.st.walls[fr] = k; else delete S.st.walls[fr]; } else { S.st.wall = k; S.st.walls = {}; }
  send({ t: 'wallf', k, room: fr || undefined });
}
const wallKey = (kind, c, matte) => `${kind}|${c}|${matte ? 'm' : ''}`;
function wallPicker(cur) {
  const { wg, G, matte, kind } = wallOpts(cur);
  let opt = '';
  if (G.sheen) opt = [['g', '亮面'], ['m', '霧面']].map(([k, n]) => `<button class="${(k === 'm') === matte ? 'on' : ''}" data-act="wo" data-k="${k}">${n}</button>`).join('');
  if (G.alt) opt = [[G.k, '木皮平板'], [G.alt[0], G.alt[1]]].map(([k, n]) => `<button class="${k === kind ? 'on' : ''}" data-act="walt" data-k="${k}">${n}</button>`).join('');
  return '<div class="chips">' + WALL_GROUPS.map((g, i) => `<button class="${i === wg ? 'on' : ''}" data-act="wg" data-i="${i}">${g.n}</button>`).join('') + '</div>' +
    (opt ? `<div class="chips sub">${opt}</div>` : '') +
    '<div class="fgrid">' + G.colors.map(([c, n]) => { const k = wallKey(kind, c, matte); return `<button class="fsw ${k === cur ? 'on' : ''}" data-act="wallf" data-k="${k}"><i class="wk-${kind}" style="--c:${c}"></i><span>${n}</span></button>`; }).join('') + '</div>';
}
// ===== 風格頁（方案 A）：主頁只有「地板」「牆面」兩張摘要卡，按「更換」打開選擇面板 =====
const SWV = 1;   // 色塊圖片版本（重新產生 media/swatch 時加 1）
const fImg = (id, style) => `./media/swatch/${id ? 'f_' + id : 'f_style_' + style}.jpg?v=${SWV}`;
const wImg = (pw) => `./media/swatch/w_${pw.kind}_${pw.color.slice(1)}.jpg?v=${SWV}`;
const styleFloorName = () => { const s = S.st && STYLES[S.st.style]; return s ? (FLOORS[s.floorK] ? FLOORS[s.floorK].n : s.floorN || '') : ''; };
const floorName = (id) => (FLOORS[id] ? FLOORS[id].n : styleFloorName());   // 沒另外選就顯示這個風格預設地板的名稱
const floorGroup = (id) => (FLOOR_GROUPS.find((g) => g.items.some((f) => f[0] === id)) || {}).n || '';
function wallName(k) {
  const pw = parseWall(k); if (!pw) { const d = S.st && parseWall(STYLES[S.st.style].wallf); return d ? wallName(STYLES[S.st.style].wallf) : ''; }
  const c = (pw.group.colors.find((x) => x[0] === pw.color) || [])[1] || '';
  return pw.group.n + '・' + c + (pw.group.alt && pw.kind === pw.group.alt[0] ? '・' + pw.group.alt[1] : '');
}
const wallSw = (k, st, cls = '') => { const pw = parseWall(k || STYLES[st.style].wallf); return pw ? `<img class="${cls}" src="${wImg(pw)}" alt="">` : `<i class="${cls} plainw" style="background:${STYLES[st.style].wall}"></i>`; };
const floorSw = (id, st, cls = '') => `<img class="${cls}" src="${fImg(FLOORS[id] ? id : null, st.style)}" alt="">`;
const roomName = (id) => (PLAN.rooms.find((q) => q.id === id) || {}).n || id;
function styleMain(st) {
  const fo = Object.entries(st.floors || {}).filter(([id]) => PLAN.rooms.some((q) => q.id === id)), wo = Object.entries(st.walls || {}).filter(([id]) => PLAN.rooms.some((q) => q.id === id));
  const pw = parseWall(st.wall);
  return '<div class="stysc"><h2>選擇裝修風格</h2><div class="grid2 styles">' +
    Object.entries(STYLES).map(([k, s]) => `<button class="card ${k === st.style ? 'on' : ''}" data-act="style" data-k="${k}"><div class="sw">${s.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</div><b>${s.n}</b></button>`).join('') + '</div>' +
    '<div class="sumh">地板</div>' +
    `<div class="sum">${floorSw(st.floor, st, 'big')}<div class="t"><b>${esc(floorName(st.floor))}</b><span>全戶${floorGroup(st.floor || STYLES[st.style].floorK) ? '・' + esc(floorGroup(st.floor || STYLES[st.style].floorK)) : ''}</span>` +
    (fo.length ? '<div class="ovr">' + fo.map(([id, k]) => `<em>${floorSw(k, st)}${esc(roomName(id))}：${esc(floorName(k))}</em>`).join('') + '</div>' : '') +
    '</div><button class="chg" data-act="pick" data-k="floor">更換</button></div>' +
    '<div class="sumh">牆面</div>' +
    `<div class="sum">${wallSw(st.wall, st, 'big')}<div class="t"><b>${esc(wallName(st.wall))}</b><span>全戶${pw && pw.group.sheen ? '・' + (pw.matte ? '霧面' : '亮面') : ''}（浴室、陽台除外）</span>` +
    (wo.length ? '<div class="ovr">' + wo.map(([id, k]) => `<em>${wallSw(k, st)}${esc(roomName(id))}：${esc(wallName(k))}</em>`).join('') + '</div>' : '') +
    '</div><button class="chg" data-act="pick" data-k="wall">更換</button></div>' +
    '<div class="sumh">天花板</div><div class="crow">' + Object.entries(CEILS).map(([k, n]) => { const cur = st.ceil || STYLES[st.style].ceil; return `<button class="${k === cur ? 'on' : ''}" data-act="ceil" data-k="${k}"><img src="./media/swatch/c_${k}.jpg?v=4" alt=""><span>${n}</span></button>`; }).join('') + '</div><div class="cnote">客餐廳做完整款、臥室自動做簡化版；廚房、浴室維持平頂。進 3D 導覽抬頭就看得到。</div>' +
    ((st.floor || st.wall || st.ceil || fo.length || wo.length) ? `<button class="linkb" data-act="resetsty">${S.resetSty ? '再按一次：地板、牆面、天花板全部回到風格預設' : '全部回到風格預設'}</button>` : '') + '</div>';
}
function stylePicker(st) {
  const W = S.pick === 'wall', fr = PLAN.rooms.some((q) => q.id === S.fr) ? S.fr : '', over = (W ? st.walls : st.floors) || {};
  const cur = W ? (fr ? over[fr] : st.wall) : fr ? over[fr] : st.floor, dflt = fr ? '跟著全戶' : '跟著風格';
  let h = `<div class="pk"><div class="pkh"><b>選擇${W ? '牆面' : '地板'}</b><button class="x" data-act="pick" data-k="">✕</button></div>` +
    `<button class="apply" data-act="area">套用到 <b>${fr ? esc(roomName(fr)) : '全戶'}</b><span>${S.areaOpen ? '收起' : '更改區域'} ›</span></button>` +
    (S.areaOpen ? '<div class="areas">' + [['', '全戶'], ...PLAN.rooms.map((q) => [q.id, q.n])].map(([id, n]) => `<button class="${id === fr ? 'on' : ''}" data-act="fr" data-k="${id}">${n}${id && over[id] ? '<i></i>' : ''}</button>`).join('') + '</div>' : '');
  if (!W) {
    const fg = S.fg ?? Math.max(0, FLOOR_GROUPS.findIndex((g) => g.items.some((f) => f[0] === cur)));
    h += '<div class="utabs">' + FLOOR_GROUPS.map((g, i) => `<button class="${i === fg ? 'on' : ''}" data-act="fg" data-i="${i}">${g.n}</button>`).join('') + '</div>' +
      '<div class="tgrid">' + `<button class="tile ${cur ? '' : 'on'}" data-act="floor" data-k="">${fr ? floorSw(st.floor, st) : floorSw(null, st)}<span>${dflt}</span></button>` +
      FLOOR_GROUPS[fg].items.map(([id, n]) => `<button class="tile ${id === cur ? 'on' : ''}" data-act="floor" data-k="${id}"><img src="${fImg(id)}" alt=""><span>${n}</span></button>`).join('') + '</div>';
  } else {
    const { wg, G, matte, kind } = wallOpts(cur), pw = parseWall(cur);
    h += '<div class="pkl">1　材質</div><div class="mats">' + `<button class="mt ${cur ? '' : 'on'}" data-act="wallf" data-k="">${wallSw(fr ? st.wall : '', st)}<span>${dflt}</span></button>` +
      WALL_GROUPS.map((g, i) => `<button class="mt ${cur && i === wg ? 'on' : ''}" data-act="wg" data-i="${i}"><img src="${wImg({ kind: g.k, color: g.colors[0][0] })}" alt=""><span>${g.n}</span></button>`).join('') + '</div>' +
      (G.alt ? `<div class="seg wide">${[[G.k, '木皮平板'], [G.alt[0], G.alt[1]]].map(([k, n]) => `<button class="${k === kind ? 'on' : ''}" data-act="walt" data-k="${k}">${n}</button>`).join('')}</div>` : '') +
      `<div class="pkl">2　${esc(G.n)}的顏色</div><div class="cols">` + G.colors.map(([c, n]) => { const k = wallKey(kind, c, matte); return `<button class="cl ${k === cur ? 'on' : ''}" data-act="wallf" data-k="${k}"><img src="${wImg({ kind, color: c })}" alt=""><span>${n}</span></button>`; }).join('') + '</div>' +
      (G.sheen ? `<button class="tog" data-act="wo" data-k="${matte ? 'g' : 'm'}">霧面（不反光）<i class="${matte ? 'on' : ''}"></i></button>` : '') +
      (pw ? '' : '<div class="muted" style="text-align:center">選一個顏色就會套用到大螢幕</div>');
  }
  return h + `<button class="primary done" data-act="pick" data-k="">完成</button></div>`;
}
function renderMain() {
  const el = $('main'), st = S.st;
  if (S.net !== 'ok' || !st) { el.innerHTML = S.net === 'retry' ? '<div class="shotWait"><div class="spin"></div><h2>重新連線中…</h2><div class="muted">不用重新整理，連上後會回到剛剛的畫面。</div></div>' : `<h2>連線中</h2><div class="muted">${esc(S.netText)}</div>`; return; }
  if (!st.ready) { el.innerHTML = '<h2>已連上大螢幕</h2><div class="muted">請先在大螢幕上按「開始打造」，再選擇戶型。</div>'; return; }
  const touring = st.mode === 'tour', mine = st.tourBy === st.you;
  document.body.classList.toggle('tourL', S.tab === 'tour' && touring && mine && innerWidth > innerHeight);
  if (touring && S.tab !== 'tour') {
    el.innerHTML = `<h2>編輯暫停中</h2><div class="muted">${mine ? '你正在 3D 導覽。結束導覽後就能繼續佈置。' : '另一支手機正在 3D 導覽，等他結束後就能繼續佈置。'}</div>`; return;
  }
  if (S.tab === 'style') { const sc0 = el.querySelector('.stysc'), top0 = sc0 && !S.pick ? sc0.scrollTop : 0; el.innerHTML = S.pick ? stylePicker(st) : styleMain(st); const sc1 = el.querySelector('.stysc'); if (sc1 && top0) sc1.scrollTop = top0;   // 重畫後留在原本捲到的位置
    for (const q of el.querySelectorAll('.mats .mt.on, .utabs .on')) { const p = q.parentElement; p.scrollLeft = Math.max(0, q.offsetLeft - (p.clientWidth - q.offsetWidth) / 2); }   // 選中的材質／分類捲到看得見的地方
  } else if (S.tab === 'edit') {
    const r = curRoom();
    if (!r) {
      const vb0 = [-20, -20, PLAN.W + 40, PLAN.D + 40], vb = rotVB(vb0), dg = vdeg();
      let h = planBase(vb0);
      for (const it of S.st.items) { const sp = getItem(it.key, it.st || S.st.style, it); if (sp && sp.t !== 'person') h += `<g transform="translate(${it.x} ${it.y}) rotate(${it.r})" pointer-events="none">${ART.itemArt(sp)}</g>`; }
      PLAN.rooms.forEach((q, i) => { for (const [a, b, c, d] of q.rs) h += `<rect data-act="room" data-room="${q.id}" x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="${ROOM_COLORS[i]}" fill-opacity="0.5"/>`; });
      h += planWalls();
      PLAN.rooms.forEach((q) => { const [a, b, c, d] = q.rs.reduce((m, x) => ((x[2] - x[0]) * (x[3] - x[1]) > (m[2] - m[0]) * (m[3] - m[1]) ? x : m)); const fs = Math.min(46, (c - a - 14) / q.n.length);
        h += `<text x="${(a + c) / 2}" y="${(b + d) / 2}" text-anchor="middle" dominant-baseline="central" font-size="${fs}" font-weight="800" fill="#1D2129" stroke="#fff" stroke-width="5" paint-order="stroke" pointer-events="none" transform="rotate(${-dg} ${(a + c) / 2} ${(b + d) / 2})">${q.n}</text>`; });
      el.innerHTML = `<div><h2>點選要佈置的區域</h2><div class="muted">直接點平面圖上的區域</div></div>${vtools()}<div class="planBox"><svg class="plan" viewBox="${vb.join(' ')}" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(${dg})">${h}</g></svg></div>` +
        `<button class="second" data-act="reset">${S.resetArm ? '再按一次，確定還原' : '全部還原成預設家具'}</button>`;
    } else {
      el.innerHTML = `<div class="rowb" style="align-items:center;flex:none"><button class="second" data-act="room" data-room="" style="flex:0 0 92px">← 區域</button><div style="min-width:0"><h2>${r.n}</h2><div class="muted">約 ${((r.r[2] - r.r[0]) / 100).toFixed(1)} × ${((r.r[3] - r.r[1]) / 100).toFixed(1)} m · 依實際比例</div></div></div>
        ${vtools()}<div class="planBox"><svg id="plan" class="plan" xmlns="http://www.w3.org/2000/svg"></svg></div>
        <div id="sel"></div>
        <div class="rowb"><button class="second" id="rotBtn" data-act="rot">旋轉 90°</button><button class="second" id="finBtn" data-act="fin">材質顏色</button><button class="second" id="delBtn" data-act="del">刪除</button></div>
        <div class="rowb"><button class="primary" data-act="open">＋ 家具</button><button class="primary alt" data-act="person">＋ 模擬人偶</button></div>`;
      bindPlan();
    }
  } else {
    const sh = S.shots, got = sh && sh.imgs ? sh.imgs.filter(Boolean).length : 0;
    if (!touring && sh && (sh.busy || sh.err || got < (sh.n || 2))) el.innerHTML = sh.err
      ? '<h2>設計圖沒有做成功</h2><div class="muted">請再試一次；如果大螢幕還在選戶型，先選好戶型。</div><button class="primary" data-act="shot">再試一次</button><button class="second" data-act="shotclose" style="flex:0 0 auto">返回</button>'
      : '<div class="shotWait"><div class="spin"></div><h2>正在製作設計圖…</h2><div class="muted">大螢幕正在拍攝全戶鳥瞰、客廳、客餐廳、主臥，約 5～10 秒。</div></div>';
    else if (!touring && sh && got) el.innerHTML = '<div class="rowb" style="align-items:center"><h2>設計圖完成了！</h2><button class="second" data-act="shotclose" style="flex:0 0 84px">完成</button></div>' +
      '<div class="shotList">' + sh.imgs.map((u, i) => `<img src="${u}" alt="設計圖 ${i + 1}">`).join('') + '</div>' +
      '<button class="primary" data-act="shotsave">⬇ 儲存／分享這 2 張圖</button><div class="muted" style="text-align:center;font-size:12.5px">iPhone 也可以長按圖片 →「加入照片」</div>';
    else if (!touring) el.innerHTML = '<div><h2>3D 導覽</h2><div class="muted">用第一人稱走進你的新家，大螢幕會變成你的視角。導覽期間，其他手機會暫停編輯。</div></div><button class="primary" data-act="tour" data-on="1">開始 3D 導覽</button>' +
      '<div style="height:10px"></div><div><h2>帶走我的設計</h2><div class="muted">把這次的佈置做成 2 張圖（全戶鳥瞰＋室內），存到手機或分享給家人。</div></div><button class="second dl" data-act="shot">⬇ 下載我的設計</button>';
    else if (!mine) el.innerHTML = '<h2>3D 導覽中</h2><div class="muted">另一支手機正在操作導覽，請看大螢幕。</div>';
    else if (innerWidth <= innerHeight) {   // 導覽時要橫拿
      el.innerHTML = '<div class="rotate"><div class="rot">📱</div><h2>請把手機轉橫</h2><div class="muted">轉橫後就會出現操作畫面。<br>手機有鎖住旋轉的話，請先解除。</div><button class="second" data-act="tour" data-on="" style="flex:0 0 auto;padding:0 22px">結束導覽</button></div>';
    } else {   // 橫拿：左邊走路搖桿、中間平面圖（點一下就快速走過去）、右邊轉頭搖桿
      const vb = [-20, -20, PLAN.W + 40, PLAN.D + 40];
      let h = planBase(vb);
      for (const it of S.st.items) { const sp = getItem(it.key, it.st || S.st.style, it); if (sp && sp.t !== 'person') h += `<g transform="translate(${it.x} ${it.y}) rotate(${it.r})" pointer-events="none">${ART.itemArt(sp)}</g>`; }
      h += planWalls() + '<g id="tgt" style="display:none"><circle r="46" fill="rgba(46,125,79,.18)" stroke="#2E7D4F" stroke-width="10"/><circle r="12" fill="#2E7D4F"/></g>' +
        '<g id="me"><path d="M0 0 L190 -95 A212 212 0 0 1 190 95 Z" fill="rgba(160,103,58,.24)"/><circle r="30" fill="#A0673A" stroke="#fff" stroke-width="10"/></g>';
      el.innerHTML = '<div class="tl"><div class="tlTop"><span class="tlPill">● 3D 導覽中</span><span class="goChip" id="goChip" style="display:none"></span><button class="second" data-act="tour" data-on="">結束導覽</button></div>' +
        '<div class="tlBody"><div class="zone move" id="moveZone"><b>走路</b><div class="stick rest" id="stick"><i></i></div></div>' +
        `<div class="tlPlan"><svg id="tplan" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${h}</svg><div class="tlCap">點平面圖任一處，快速走過去</div></div>` +
        '<div class="zone look" id="lookZone"><b>轉頭</b><div class="stick rest" id="lstick"><i></i></div></div></div></div>';
      bindPads(); bindTourPlan(); moveMe();
    }
  }
}

$('nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.tab = b.dataset.tab; S.resetArm = false; update(); } });
$('main').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || !S.st) return;
  const a = b.dataset.act;
  if (a === 'floor') { const k = b.dataset.k || null, fr = S.fr || ''; S.st.floors = S.st.floors || {}; if (fr) { if (k) S.st.floors[fr] = k; else delete S.st.floors[fr]; } else { S.st.floor = k; S.st.floors = {}; } send({ t: 'floor', k, room: fr || undefined }); }
  if (a === 'fr') { S.fr = b.dataset.k; S.fg = undefined; S.wg = S.wo = S.walt = undefined; S.areaOpen = false; }
  if (a === 'pick') { S.pick = b.dataset.k || null; S.areaOpen = false; S.fg = undefined; S.wg = S.wo = S.walt = undefined; if (!S.pick) S.fr = ''; }
  if (a === 'area') S.areaOpen = !S.areaOpen;
  if (a === 'resetsty') { if (!S.resetSty) { S.resetSty = true; setTimeout(() => { S.resetSty = false; update(); }, 3000); } else { S.resetSty = false; S.fr = ''; S.st.floor = null; S.st.floors = {}; S.st.wall = null; S.st.walls = {}; S.st.ceil = null; send({ t: 'floor', k: null }); send({ t: 'wallf', k: null }); send({ t: 'ceil', k: null }); } }
  if (a === 'fk') { S.fk = b.dataset.k; S.wg = S.wo = S.walt = undefined; }
  if (a === 'wg') { S.wg = +b.dataset.i; S.wo = S.walt = undefined; }
  if (a === 'wo' || a === 'walt') {   // 換亮面／霧面或木皮／格柵：目前這一區已經是這種材質的話，直接套用到同一個顏色
    const fr = S.fr || '', cur = fr ? (S.st.walls || {})[fr] : S.st.wall, o0 = wallOpts(cur);
    if (a === 'wo') S.wo = b.dataset.k === 'm'; else S.walt = b.dataset.k;
    const o = wallOpts(cur); if (o0.same) setWall(wallKey(o.kind, o0.pw.color, o.matte));
  }
  if (a === 'wallf') setWall(b.dataset.k || null);
  if (a === 'ceil') { S.st.ceil = b.dataset.k === STYLES[S.st.style].ceil ? null : b.dataset.k; send({ t: 'ceil', k: S.st.ceil }); update(); }
  if (a === 'fg') S.fg = +b.dataset.i;
  if (a === 'style') { S.st.style = b.dataset.k; send({ t: 'style', k: b.dataset.k }); }
  else if (a === 'room') { S.room = b.dataset.room || null; S.sel = null; S.selCut = null; S.view = null; }
  else if (a === 'reset') { if (S.resetArm) { send({ t: 'reset' }); S.resetArm = false; } else S.resetArm = true; }
  else if (a === 'tour') {
    send({ t: 'tour', on: !!b.dataset.on });
    // 結束導覽：手機馬上回到一般畫面（上方標題、下方分頁都回來），不用等大螢幕回覆；大螢幕慢或卡住時也不會被困在導覽畫面
    if (!b.dataset.on && S.st && S.st.mode === 'tour') { S.st = Object.assign({}, S.st, { mode: 'overview', tourBy: null }); J.f = J.s = J.tn = J.p = 0; document.body.classList.remove('tourL'); }
  }
  else if (a === 'shot') { S.shots = { busy: true, imgs: [] }; S.shotTok = Math.random().toString(36).slice(2, 10); const tk = S.shotTok; send({ t: 'shot', tok: tk }); setTimeout(() => { if (S.shotTok === tk && S.shots && S.shots.busy && !(S.shots.imgs || []).some(Boolean)) { S.shots = { err: true }; update(); } }, 45000); update(); return; }
  else if (a === 'shotclose') { S.shots = null; update(); return; }
  else if (a === 'shotsave') { saveShots(); return; }
  else if (a === 'open') openSheet('furn');
  else if (a === 'fin') openSheet('fin');
  else if (a === 'person') openSheet('person');
  else if (a === 'del' && S.selCut != null) {   // 拆牆／復原牆
    const i = S.selCut, gone = (S.st.cut || []).includes(i); S.st.cut = (S.st.cut || []).filter((k) => k !== i); if (!gone) S.st.cut.push(i);
    send({ t: 'cut', i, on: !gone });
  }
  else if (a === 'len') {
    const it = S.st.items.find((i) => i.id === S.sel), s = it && getItem(it.key, it.st || S.st.style, it), R = lenRange(s); if (!R) return;
    const cap = R.wallCap ? wallSpan(it) : null, mx = cap ? Math.max(R.min, Math.min(R.max, Math.floor(cap.hi - cap.lo))) : R.max;   // 最長＝靠著的那面牆
    it.len = Math.max(R.min, Math.min(mx, s.w + (+b.dataset.d))); send({ t: 'len', id: it.id, len: it.len, exact: it.len === mx && mx % R.step !== 0 }); snapToWall(it);
    if (cap) { const c = cap.axisX ? it.x : it.y, h = it.len / 2, nc = Math.round(Math.max(cap.lo + h, Math.min(cap.hi - h, c)) * 2) / 2; if (nc !== c) { if (cap.axisX) it.x = nc; else it.y = nc; send({ t: 'move', id: it.id, x: it.x, y: it.y }); } }   // 加長後不要超出牆的兩端
  }
  else if (a === 'sz') { const it = S.st.items.find((i) => i.id === S.sel); if (!it || !SIZES[it.key]) return; it.sz = +b.dataset.d; send({ t: 'sz', id: it.id, sz: it.sz }); }   // 同款換尺寸
  else if (a === 'vrot' || a === 'vreset') { const n = a === 'vreset' ? 0 : (vdeg() / 90 + 1) % 4; S.st.vrot = n; S.view = null; send({ t: 'vrot', r: n }); }
  else if (a === 'fill') { const it = S.st.items.find((i) => i.id === S.sel); if (it && getItem(it.key, it.st || S.st.style, it).v === 'niche') fitNiche(it); else if (it && !fillWall(it)) { S.fillNo = Date.now(); setTimeout(update, 2300); } }
  else if (a === 'elev') {
    const it = S.st.items.find((i) => i.id === S.sel), s = it && getItem(it.key, it.st || S.st.style, it), R = elevRange(s); if (!R) return;
    it.el = Math.max(R.min, Math.min(R.max, s.elev + (+b.dataset.d))); send({ t: 'elev', id: it.id, el: it.el });
  }
  else if (a === 'rot' || a === 'del') {
    const it = S.st.items.find((i) => i.id === S.sel); if (!it) return;
    if (a === 'rot') { it.r = (it.r + 90) % 360; send({ t: 'rot', id: it.id, r: it.r }); }
    else { S.st.items = S.st.items.filter((i) => i.id !== it.id); send({ t: 'del', id: it.id }); S.sel = null; }
  }
  update();
});

// ================= 平面圖編輯器 =================
const PAD = 22;
function drawPlan() {
  const svg = $('plan'), r = curRoom(); if (!svg || !r) return;
  const [x1, y1, x2, y2] = r.r, vb = [x1 - PAD, y1 - PAD, x2 - x1 + 2 * PAD, y2 - y1 + 2 * PAD];
  svg.setAttribute('viewBox', (S.view || rotVB(vb)).join(' '));
  let h = planBase(vb);
  h += planWalls();
  (PLAN.cuts || []).forEach((_, i) => {   // 可拆的牆：橘色虛線框；已拆的：灰色虛線。點一下選取，再按下面的按鈕
    const gone = (S.st.cut || []).includes(i), sel = S.selCut === i;
    h += `<g data-cut="${i}">` + cutRects(i).map(([a, b, c, d]) => `<rect x="${a - 7}" y="${b - 7}" width="${c - a + 14}" height="${d - b + 14}" fill="transparent"/><rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="${sel ? '#E8742A' : gone ? 'none' : '#E8742A'}" fill-opacity="${sel ? 0.85 : 0.28}" stroke="${gone ? '#8C8F94' : '#E8742A'}" stroke-width="${sel ? 3 : 1.6}" stroke-dasharray="${sel ? '' : '6 4'}"/>`).join('') + '</g>';
  });
  const poses = resolvePeople(S.st.items);
  const order = (s) => (s.t === 'rug' ? 0 : s.t === 'person' ? 3 : s.elev > 0 ? 2 : 1);
  const list = S.st.items.map((it) => ({ it, s: getItem(it.key, it.st || S.st.style, it) })).filter((q) => q.s && q.it.x > vb[0] - 80 && q.it.x < vb[0] + vb[2] + 80 && q.it.y > vb[1] - 80 && q.it.y < vb[1] + vb[3] + 80)
    .sort((p, q) => order(p.s) - order(q.s) || (p.it.id === S.sel) - (q.it.id === S.sel));
  for (const { it, s } of list) {
    const mine = inRoom(r, it), sel = it.id === S.sel, attr = mine ? `data-id="${esc(it.id)}"` : 'pointer-events="none" opacity="0.35"';
    const stroke = sel ? '#A0673A' : '#3B3F46';
    if (s.t === 'person') {
      const p = poses.get(it.id) || { mode: 'stand', x: it.x, y: it.y, r: it.r };
      if (p.mode === 'lie') {   // 躺在床上：畫成一條與身高等長的線，圓點是頭
        h += `<g ${attr} transform="translate(${p.x} ${p.y}) rotate(${p.r})"><line x1="0" y1="${-p.len / 2}" x2="0" y2="${p.len / 2}" stroke="#fff" stroke-width="${sel ? 22 : 17}" stroke-linecap="round"/>` +
          `<line x1="0" y1="${-p.len / 2}" x2="0" y2="${p.len / 2}" stroke="${sel ? '#A0673A' : { m: '#4F6D8F', f: '#C98274', c: '#E3B23C' }[s.v]}" stroke-width="12" stroke-linecap="round"/><circle cx="0" cy="${-p.len / 2 + 6}" r="9" fill="#E6C2A6" stroke="#3B3F46" stroke-width="1.5"/></g>`;
      } else {
        h += `<g ${attr} transform="translate(${p.x} ${p.y}) rotate(${p.r})"><ellipse rx="${s.w / 2}" ry="${s.d / 2}" fill="#E6C2A6" stroke="${stroke}" stroke-width="${sel ? 4 : 1.2}"/>` +
          `<ellipse rx="${s.w * 0.36}" ry="${s.d * 0.42}" fill="${{ m: '#4F6D8F', f: '#C98274', c: '#E3B23C' }[s.v]}"/><circle r="${s.h * 0.058}" fill="${{ m: '#2E2622', f: '#4A3328', c: '#3A2A20' }[s.v]}" stroke="${stroke}" stroke-width="1"/><line x1="0" y1="${s.d / 2}" x2="0" y2="${s.d / 2 + 9}" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/></g>`;
      }
      continue;
    }
    const m = sel ? 5 : 0;
    h += `<g ${attr} transform="translate(${it.x} ${it.y}) rotate(${it.r})">${ART.itemArt(s)}` + (sel ? `<rect x="${-s.w / 2 - m}" y="${-s.d / 2 - m}" width="${s.w + 2 * m}" height="${s.d + 2 * m}" rx="5" fill="rgba(160,103,58,.12)" stroke="#A0673A" stroke-width="3" stroke-dasharray="9 6"/>` : `<rect x="${-s.w / 2}" y="${-s.d / 2}" width="${s.w}" height="${s.d}" fill="transparent"/>`) + '</g>';
  }
  svg.innerHTML = `<g id="rg" transform="rotate(${vdeg()})">${h}</g>`;
}
function updateSel() {
  const el = $('sel'); if (!el) return;
  if (S.selCut != null && (PLAN.cuts || [])[S.selCut]) {
    const gone = (S.st.cut || []).includes(S.selCut), len = Math.round(cutRects(S.selCut).reduce((t, [a, b, c, d]) => t + Math.max(c - a, d - b), 0));
    el.innerHTML = `<b>${gone ? '已拆除的牆' : '隔間牆'}</b><span>長約 ${len} cm・${gone ? '按「復原牆面」可以蓋回來' : '按「刪除」可以拆掉'}</span>`;
    $('rotBtn').disabled = $('finBtn').disabled = true; $('delBtn').disabled = false; $('delBtn').textContent = gone ? '復原牆面' : '刪除'; return;
  }
  $('delBtn').textContent = '刪除';
  const it = S.st.items.find((i) => i.id === S.sel), s = it && getItem(it.key, it.st || S.st.style, it);
  if (!s) el.innerHTML = '<span class="muted">點家具可以選取，按住拖曳就能移動。</span>';
  else if (s.t === 'person') { const p = resolvePeople(S.st.items).get(it.id); el.innerHTML = `<b>${esc(s.name)}</b><span>${p && p.mode === 'sit' ? '坐著' : '站著'}</span>`; }
  else if (lenRange(s)) { const R = lenRange(s), E = elevRange(s), bt = (act, d, txt, off) => `<button data-act="${act}" data-d="${d}" ${off ? 'disabled' : ''}>${txt}</button>`;
    el.innerHTML = `<b>${esc(s.name)}</b><span>${s.t === 'wall' ? '長' : '寬'} ${s.w}${E ? '・離地 ' + s.elev : ''}</span><span class="lenb">${bt('len', -R.step, '－' + R.step, s.w <= R.min)}${bt('len', R.step, '＋' + R.step, s.w >= (R.wallCap ? Math.min(R.max, wallMax(it) || R.max) : R.max))}${R.fill ? bt('fill', 0, Date.now() - (S.fillNo || 0) < 2200 ? (S.fillWhy || '放不下') : '填滿整面', false) : ''}${E ? bt('elev', -E.step, '↓', s.elev <= E.min) + bt('elev', E.step, '↑', s.elev >= E.max) : ''}</span>`; }
  else if (SIZES[it.key]) el.innerHTML = `<b>${esc(s.name)}</b><span class="lenb sz">${SIZES[it.key].opts.map((o, i) => `<button data-act="sz" data-d="${i}" class="${i === s.sz ? 'on' : ''}">${esc(o[4] || o[0])}</button>`).join('')}</span>`;
  else el.innerHTML = `<b>${esc(s.name)}</b><span>寬 ${s.w} × 深 ${s.d} × 高 ${s.h} cm${s.elev ? '・壁掛' : ''}</span>`;
  $('rotBtn').disabled = $('delBtn').disabled = !s; $('finBtn').disabled = !finishOf(s);
}
// 裝修櫃與牆上置物架：離牆 70cm 內就自動貼上去、背面靠牆
// 牆中置物格：貼到最近的牆，寬度量到牆凹兩側的牆、深度量到兩側牆的盡頭（沒有牆凹就維持原本深度）
function fitNiche(it) {
  const s = getItem(it.key, it.st || S.st.style, it); if (!s || s.v !== 'niche') return;
  snapToWall(it, true); const r = curRoom(); if (!r) return;
  const q = r.rs.find(([a, b, c, d]) => it.x >= a - 5 && it.x <= c + 5 && it.y >= b - 5 && it.y <= d + 5) || r.r, [x1, y1, x2, y2] = q, k = it.r;
  const W2 = (x, y) => PLAN.walls.some(([a, b, c, d]) => x > Math.min(a, c) - 0.5 && x < Math.max(a, c) + 0.5 && y > Math.min(b, d) - 0.5 && y < Math.max(b, d) + 0.5);
  const axisX = k === 0 || k === 180, back = k === 0 ? y1 : k === 180 ? y2 : k === 90 ? x2 : x1, out = k === 0 || k === 270 ? 1 : -1, P2 = (u, v) => (axisX ? [u, v] : [v, u]);
  const at = (u, dv) => W2(...P2(u, back + out * dv)), c0 = axisX ? it.x : it.y;
  let lo = c0, hi = c0; while (hi - lo < 800 && !at(lo - 1, 3)) lo -= 1; while (hi - lo < 800 && !at(hi + 1, 3)) hi += 1;
  let dp = 0; while (dp < 80 && at(lo - 1.5, dp + 1) && at(hi + 1.5, dp + 1)) dp += 1;
  if (dp < 8 || dp >= 70) return;   // 不是牆凹（平的牆或整個房間的轉角）：維持原本大小，只貼牆
  const w = Math.max(30, Math.min(400, Math.floor(hi - lo))), depth = dp, mid = (lo + hi) / 2, fixed = back + out * depth / 2;
  it.len = w; it.dp = depth; [it.x, it.y] = P2(Math.round(mid * 2) / 2, Math.round(fixed * 2) / 2);
  send({ t: 'len', id: it.id, len: w, exact: true }); send({ t: 'dp', id: it.id, dp: depth }); send({ t: 'move', id: it.id, x: it.x, y: it.y });
}
function snapToWall(it, force) {   // force：不管離牆多遠都貼到最近的牆（填滿整面用）
  const s = getItem(it.key, it.st || S.st.style, it), r = curRoom(); if (!s || !r || (s.t !== 'built' && s.t !== 'wshelf')) return;
  const q = r.rs.find(([a, b, c, d]) => it.x >= a - 5 && it.x <= c + 5 && it.y >= b - 5 && it.y <= d + 5) || r.r, [x1, y1, x2, y2] = q, hd = s.d / 2, hw = s.w / 2;
  const opts = [[it.y - y1, 0], [x2 - it.x, 90], [y2 - it.y, 180], [it.x - x1, 270]].sort((a, b) => a[0] - b[0]);
  if (opts[0][0] > 70 + hd && !force) return;
  const k = opts[0][1], cl = (v, lo, hi) => (hi < lo ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
  it.r = k;
  if (k === 0) { it.y = y1 + hd; it.x = cl(it.x, x1 + hw, x2 - hw); } else if (k === 180) { it.y = y2 - hd; it.x = cl(it.x, x1 + hw, x2 - hw); }
  else if (k === 90) { it.x = x2 - hd; it.y = cl(it.y, y1 + hw, y2 - hw); } else { it.x = x1 + hd; it.y = cl(it.y, y1 + hw, y2 - hw); }
  it.x = Math.round(it.x); it.y = Math.round(it.y);
  send({ t: 'rot', id: it.id, r: it.r }); send({ t: 'move', id: it.id, x: it.x, y: it.y });
}
// 填滿整面：裝修櫃／置物架沿著背後那面牆左右延伸到牆的盡頭（遇到門、窗、轉角就停）；隔間牆則延伸到兩邊的牆
// 已經靠著某面牆就用那面；還沒靠牆就從最近的牆開始試，找第一面放得下的
// 靠著的那面牆可以放多長（遇到門、窗、轉角就停）：回傳 { lo, hi, axisX } 或 null（沒有靠牆）
function wallSpan(it) { let out = null; fillWall(it, (sp) => { out = sp; }); return out; }
const wallMax = (it) => { const sp = wallSpan(it); return sp ? Math.floor(sp.hi - sp.lo) : null; };
function fillWall(it, dry) {
  const s = getItem(it.key, it.st || S.st.style, it), R = lenRange(s); if (!R) return false;
  const inWall = (x, y, z0, z1) => PLAN.walls.some(([a, b, c, d, lo, hi]) => x > Math.min(a, c) && x < Math.max(a, c) && y > Math.min(b, d) && y < Math.max(b, d) && lo <= z0 + 1 && hi >= z1 - 1);
  const anyWall = (x, y) => PLAN.walls.some(([a, b, c, d]) => x > Math.min(a, c) - 0.5 && x < Math.max(a, c) + 0.5 && y > Math.min(b, d) - 0.5 && y < Math.max(b, d) + 0.5);
  const others = S.st.items.filter((o) => o.id !== it.id).map((o) => { const t = getItem(o.key, o.st || S.st.style, o); if (!t || t.t === 'person' || t.t === 'rug' || t.h < 15) return null; const sw = o.r % 180 ? t.d : t.w, sd = o.r % 180 ? t.w : t.d; return [o.x - sw / 2, o.y - sd / 2, o.x + sw / 2, o.y + sd / 2]; }).filter(Boolean);
  const hitItem = (x, y) => others.some(([a, b, c, d]) => x > a && x < c && y > b && y < d);   // 不要延伸到別的家具上
  const grow = (c, ok) => { if (!ok(c)) return null; let lo = c, hi = c; while (hi - lo < 2000 && ok(lo - 2)) lo -= 2; while (hi - lo < 2000 && ok(hi + 2)) hi += 2;
    for (let k = 0; k < 8 && ok(lo - 0.25); k++) lo -= 0.25; for (let k = 0; k < 8 && ok(hi + 0.25); k++) hi += 0.25;   // 最後一點一點貼到牆面
    return [lo, hi]; };
  const apply = (axisX, c, span, r, fixed) => {
    if (dry) { dry({ lo: span[0], hi: span[1], axisX }); return true; }
    const [lo, hi] = span, w = Math.min(R.max, Math.floor(hi - lo)); if (w < R.min) return false;   // 寬度算到公分，真的填滿
    const mid = Math.max(lo + w / 2, Math.min(hi - w / 2, w >= hi - lo - 1 ? (lo + hi) / 2 : c));
    it.len = w; it.r = r; if (axisX) { it.x = Math.round(mid * 2) / 2; it.y = Math.round(fixed * 2) / 2; } else { it.y = Math.round(mid * 2) / 2; it.x = Math.round(fixed * 2) / 2; }
    send({ t: 'rot', id: it.id, r: it.r }); send({ t: 'len', id: it.id, len: it.len, exact: true }); send({ t: 'move', id: it.id, x: it.x, y: it.y }); return true;
  };
  if (s.t === 'wall') { const axisX = it.r % 180 === 0, c = axisX ? it.x : it.y, sp = grow(c, (v) => !anyWall(axisX ? v : it.x, axisX ? it.y : v)); return !!sp && apply(axisX, c, sp, it.r, axisX ? it.y : it.x); }
  const rm = curRoom(); if (!rm) return false;
  const q = rm.rs.find(([a, b, c, d]) => it.x >= a - 5 && it.x <= c + 5 && it.y >= b - 5 && it.y <= d + 5) || rm.r, [x1, y1, x2, y2] = q, hd = s.d / 2, z0 = s.elev || 0, z1 = Math.min(z0 + s.h, 235);
  const sides = [[it.y - y1, 0], [x2 - it.x, 90], [y2 - it.y, 180], [it.x - x1, 270]].sort((a, b) => a[0] - b[0]);
  const against = sides[0][0] <= 70 + hd; if (dry && !against) return false;   // 已經靠著某面牆：整面填滿，只在門、窗、轉角停；還沒靠牆：挑一面沒被家具擋住的牆
  for (const [, k, loose] of against ? [[0, sides[0][1], 1]] : sides) {
    const axisX = k === 0 || k === 180, fixed = k === 0 ? y1 + hd : k === 180 ? y2 - hd : k === 90 ? x2 - hd : x1 + hd, c = axisX ? Math.max(x1, Math.min(x2, it.x)) : Math.max(y1, Math.min(y2, it.y));
    const back = k === 0 ? [0, -hd - 6] : k === 180 ? [0, hd + 6] : k === 90 ? [hd + 6, 0] : [-hd - 6, 0];
    const ok = (v) => { const px = axisX ? v : fixed, py = axisX ? fixed : v; return inWall(px + back[0], py + back[1], z0, z1) && !anyWall(px, py) && (loose || (!hitItem(px, py) && !hitItem(px + back[0] * 0.5, py + back[1] * 0.5))); };
    // 從中間找不到牆時，沿著這面牆往兩邊找一段完整的牆（避開中間的窗或門）
    let sp = grow(c, ok); if (!sp) { const lim = axisX ? [x1, x2] : [y1, y2]; for (let d = 10; !sp && d < lim[1] - lim[0]; d += 10) sp = (c - d > lim[0] && grow(c - d, ok)) || (c + d < lim[1] && grow(c + d, ok)) || null; }
    if (sp && apply(axisX, c, sp, k, fixed)) return true;
  }
  S.fillWhy = against ? '這面有門或窗' : '先拖到牆邊'; return false;
}
function bindPlan() {
  const svg = $('plan');
  const pt = (e) => { const q = svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; return q.matrixTransform((svg.querySelector('#rg') || svg).getScreenCTM().inverse()); };
  const pts = new Map(); let lastSend = 0, pinch = null;
  const baseVB = () => { const r = curRoom().r; return rotVB([r[0] - PAD, r[1] - PAD, r[2] - r[0] + 2 * PAD, r[3] - r[1] + 2 * PAD]); };
  const endDrag = () => { const d = S.drag; if (!d) return; const it = S.st.items.find((i) => i.id === d.id); if (it) { send({ t: 'move', id: it.id, x: it.x, y: it.y }); snapToWall(it); fitNiche(it); } S.drag = null; };
  // 兩指：縮放與平移平面圖（改 viewBox，家具比例不變）
  const two = () => { const [a, b] = [...pts.values()]; return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
  const startPinch = () => { const t = two(), q = svg.createSVGPoint(); q.x = t.mx; q.y = t.my; const a = q.matrixTransform(svg.getScreenCTM().inverse()); pinch = { d0: t.d, w0: (S.view || baseVB())[2], ax: a.x, ay: a.y }; };
  const doPinch = () => {
    const t = two(), B = baseVB(), rc = svg.getBoundingClientRect(), k = Math.max(B[2] / 6, Math.min(B[2], pinch.w0 * pinch.d0 / t.d)) / B[2], w = B[2] * k, h = B[3] * k;
    const sc = Math.min(rc.width / w, rc.height / h), ox = rc.left + (rc.width - w * sc) / 2, oy = rc.top + (rc.height - h * sc) / 2;
    const x = Math.max(B[0], Math.min(B[0] + B[2] - w, pinch.ax - (t.mx - ox) / sc)), y = Math.max(B[1], Math.min(B[1] + B[3] - h, pinch.ay - (t.my - oy) / sc));
    S.view = k > 0.995 ? null : [x, y, w, h]; svg.setAttribute('viewBox', (S.view || B).join(' '));
  };
  svg.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { svg.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    if (pts.size === 2) { e.preventDefault(); endDrag(); startPinch(); return; }
    if (pts.size > 2) return;
    const g = e.target.closest('[data-id]'), cg = g ? null : e.target.closest('[data-cut]');
    S.selCut = cg ? +cg.dataset.cut : null;
    if (!g) { S.sel = null; drawPlan(); updateSel(); return; }
    const it = S.st.items.find((i) => i.id === g.dataset.id); if (!it) return;
    e.preventDefault(); const p = pt(e);
    if (isPerson(it)) { it.x = Math.round(p.x); it.y = Math.round(p.y); }     // 人偶（可能正坐著）直接跟著手指
    S.sel = it.id; drawPlan(); updateSel();
    S.drag = { id: it.id, ox: p.x - it.x, oy: p.y - it.y, pid: e.pointerId };
  });
  svg.addEventListener('pointermove', (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) { if (pts.size >= 2) doPinch(); return; }
    const d = S.drag; if (!d || e.pointerId !== d.pid) return;
    const it = S.st.items.find((i) => i.id === d.id), r = curRoom(); if (!it || !r) return;
    const p = pt(e), snap = (v) => Math.round(v / 5) * 5;
    it.x = Math.max(r.r[0], Math.min(r.r[2], snap(p.x - d.ox))); it.y = Math.max(r.r[1], Math.min(r.r[3], snap(p.y - d.oy)));
    if (isPerson(it)) keepOffBeds(it, S.st.items); else if (getItem(it.key).t === 'bed') for (const q of S.st.items) if (isPerson(q)) keepOffBeds(q, S.st.items);
    if (isPerson(it) || S.st.items.some(isPerson)) drawPlan();      // 人偶姿勢會跟著改變，整張重畫
    else { const g = svg.querySelector(`[data-id="${CSS.escape(it.id)}"]`); if (g) g.setAttribute('transform', `translate(${it.x} ${it.y}) rotate(${it.r})`); }
    const now = performance.now(); if (now - lastSend > 40) { lastSend = now; send({ t: 'move', id: it.id, x: it.x, y: it.y }); }
  });
  const end = (e) => {
    pts.delete(e.pointerId);
    if (pinch) { if (pts.size === 0) { pinch = null; drawPlan(); updateSel(); } return; }
    if (!S.drag || e.pointerId !== S.drag.pid) return;
    endDrag(); drawPlan(); updateSel();
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
}

// ================= 型錄（3D 縮圖） =================
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const thumbCache = new Map(); let thumbMod = null, thumbRun = 0;
// 預先畫好的縮圖：每個風格、每一類家具一條圖（media/thumbs）。手機只顯示圖片，不用自己算 3D
let TH = null, thDone = false;
fetch('./media/thumbs/index.json?v=20261202b').then((r) => r.json()).then((j) => { TH = j; }).catch(() => { TH = null; }).finally(() => { thDone = true; if (S.sheet) renderSheet(); warmStyle = null; warmThumbs(); });
function thumbStrip(key, sk) {
  if (!TH) return null;
  const [cat, idx] = key.split(':');
  if (cat === 'person') { const i = TH.people.indexOf(idx), n = TH.people.length; return i < 0 ? null : ['people.webp', i, n]; }
  const n = TH.cats[cat], i = +idx; if (!n || !(i < n) || !TH.styles.includes(sk)) return null;   // 之後新增、還沒畫縮圖的家具，改用手機即時畫
  return [sk + '/' + cat + '.webp', i, n];
}
async function fillThumbs() {
  const run = ++thumbRun, need = [...document.querySelectorAll('#list img[data-th]')];
  if (!need.length) return;   // 全部都有現成圖片：不用載入 3D 繪圖程式
  try { thumbMod = thumbMod || await import('./thumbs.js?v=20261202b'); } catch (e) { return; }
  for (const img of need) {
    if (run !== thumbRun) return;
    const k = img.dataset.th;
    if (!thumbCache.has(k)) {
      const [key, sk] = k.split('@');
      try { thumbCache.set(k, thumbMod.renderThumb(getItem(key, sk), sk)); } catch (e) { thumbCache.set(k, ''); }
      await new Promise((r) => setTimeout(r, 0));
    }
    const u = thumbCache.get(k); if (u && img.isConnected) { img.src = u; img.classList.add('ok'); }
  }
}
// 連上後就在背景先算好這個風格的 3D 縮圖，打開型錄時幾乎不用等
let warmList = [], warmTimer = null, warmStyle = null;
// 先在背景把目前風格所有類別的縮圖下載好，打開型錄時圖片已經在手機裡
const prefetched = new Set();
function prefetchStrips(sk) {
  if (!TH || !TH.styles.includes(sk)) return;
  const urls = ['people.webp', ...Object.keys(TH.cats).map((c) => sk + '/' + c + '.webp')].map((u) => './media/thumbs/' + u + '?v=' + TH.v).filter((u) => !prefetched.has(u));
  let i = 0; const next = () => { if (i >= urls.length) return; const u = urls[i++]; prefetched.add(u); const im = new Image(); im.onload = im.onerror = next; im.src = u; };
  next(); next(); next();   // 同時下載 3 個
}
function warmThumbs() {
  if (thDone && S.st) prefetchStrips(S.st.style);
  if (!thDone || !S.st || !S.st.ready || warmStyle === S.st.style) return;   // 先等縮圖清單載入
  warmStyle = S.st.style;
  const cats = [...CATS].sort((a, b) => (b.g === S.group) - (a.g === S.group));
  warmList = [...Object.keys(PEOPLE).map((k) => 'person:' + k), ...cats.flatMap((c) => c.items.map((_, i) => c.id + ':' + i))].filter((k) => !thumbStrip(k, warmStyle)).map((k) => k + '@' + warmStyle);   // 有現成圖片的就不用畫
  clearTimeout(warmTimer); warmTimer = setTimeout(warmStep, 600);
}
async function warmStep() {
  if (!warmList.length) return;
  if (S.drag || (S.st && S.st.mode === 'tour') || Date.now() - lastTouch < 1500) { warmTimer = setTimeout(warmStep, 600); return; }   // 手指在操作時不畫縮圖，按鈕才不會卡
  try { thumbMod = thumbMod || await import('./thumbs.js?v=20261202b'); } catch (e) { return; }
  const k = warmList.shift();
  if (!thumbCache.has(k)) { const [key, sk] = k.split('@'); try { thumbCache.set(k, thumbMod.renderThumb(getItem(key, sk), sk)); } catch (e) { thumbCache.set(k, ''); } }
  warmTimer = setTimeout(warmStep, S.sheet ? 40 : 220);   // 型錄沒打開時慢慢畫就好
}
addEventListener('pointerdown', () => { lastTouch = Date.now(); }, { capture: true, passive: true });
function closeSheet() { S.sheet = null; $('sheet').classList.add('hidden'); }
function openSheet(kind) { S.sheet = kind; $('sheet').classList.remove('hidden'); renderSheet(); }
function row(s, sk, extra = '') {
  const k = s.key + '@' + sk, m = Math.max(s.w, s.d) * 0.62 + 6, have = thumbCache.get(k), st = thumbStrip(s.key, sk);
  const icon = s.t === 'person' || st || !thDone ? '' : `<svg viewBox="${-m} ${-m} ${2 * m} ${2 * m}">${ART.itemArt(s)}</svg>`;   // 有現成圖片就不顯示俯視圖（避免先閃一下平面圖）
  const pic = st ? `<i class="th" style="background-image:url(./media/thumbs/${st[0]}?v=${TH.v});background-size:${st[2] * 100}% 100%;background-position:${st[2] > 1 ? st[1] / (st[2] - 1) * 100 : 0}% 0"></i>`
    : `<img data-th="${k}" src="${have || BLANK}" class="${have ? 'ok' : ''}" alt="">`;
  return `<button class="it" data-key="${s.key}" ${extra}><div class="pv">${icon}${pic}</div>` +
    `<div class="tx"><div class="nm">${esc(s.name)}</div><div class="dm">${s.t === 'person' ? `身高 ${s.h} cm` : `寬 ${s.w} × 深 ${s.d} × 高 ${s.h} cm`}</div></div><div class="add">加入</div></button>`;
}
function renderSheet() {
  const sk = S.st.style, r = curRoom();
  if (S.sheet === 'fin') {
    const it = S.st.items.find((i) => i.id === S.sel), s = it && getItem(it.key, it.st || sk, it), f = FINISH[finishOf(s)]; if (!f) return closeSheet();
    const cm = it.m || (s.v === 'leather' ? 'leather' : null), cc = it.c;
    $('sheetTitle').textContent = '材質與顏色・' + s.name; $('groups').innerHTML = ''; $('cats').innerHTML = '';
    const cm2 = cm || s.fin;
    $('list').innerHTML = (f.mats.length < 2 ? '' : `<h2 style="font-size:17px">${f.mlabel || '材質'}</h2><div class="grid2">` + f.mats.map(([k, n]) => `<button class="card finm ${k === cm2 ? 'on' : ''}" data-fm="${k}"><i class="fm-${k}" style="--c:${f.mcol ? f.mcol[k] : cc || s.color && s.color[0] === '#' ? cc || s.color : f.colors[0][0]}"></i><b>${n}</b></button>`).join('') + '</div>') +   // 只有一種材質（燈罩、家電）就不顯示材質這排
      `<h2 style="font-size:17px;margin-top:6px">${f.label || '顏色'}</h2><div class="fgrid" style="flex:none;overflow:visible">` + f.colors.map(([c, n]) => `<button class="fsw ${c === cc ? 'on' : ''}" data-fc="${c}"><i style="--c:${c}"></i><span>${n}</span></button>`).join('') + '</div>' +
      (f.colors2 ? `<h2 style="font-size:17px;margin-top:6px">${f.label2 || '顏色'}</h2><div class="fgrid" style="flex:none;overflow:visible">` + f.colors2.map(([c, n]) => `<button class="fsw ${c === it.c2 ? 'on' : ''}" data-fc2="${c}"><i style="--c:${c}"></i><span>${n}</span></button>`).join('') + '</div>' : '') +
      (finishOf(s) === 'kitchen' ? '<div class="muted" style="margin-top:4px">整個廚房的櫃子會一起換</div>' : '');
    return;
  }
  if (S.sheet === 'person') {
    const n = r ? peopleIn(r) : 0, full = n >= 3;
    $('sheetTitle').textContent = '新增模擬人偶';
    $('groups').innerHTML = ''; $('cats').innerHTML = `<div class="muted" style="padding:6px 0">這一區目前 ${n} / 3 人${full ? '，已達上限' : ''}。放到椅子或沙發上會坐下；人偶不能放在床上。</div>`;
    $('list').innerHTML = Object.keys(PEOPLE).map((k) => row(getItem('person:' + k), sk, full ? 'disabled' : '')).join('');
  } else {
    const cats = CATS.filter((c) => c.g === S.group);
    if (!cats.some((c) => c.id === S.cat)) S.cat = cats[0].id;
    $('sheetTitle').textContent = '新增家具・' + STYLES[sk].n + '款';
    $('groups').innerHTML = GROUPS.map((g) => `<button class="${g === S.group ? 'on' : ''}" data-g="${g}">${g}</button>`).join('');
    $('cats').innerHTML = cats.map((c) => `<button class="${c.id === S.cat ? 'on' : ''}" data-c="${c.id}">${c.n}</button>`).join('');
    const cat = CATS.find((c) => c.id === S.cat);
    $('list').innerHTML = cat.items.map((_, i) => { const key = cat.id + ':' + i, z = SIZES[key];   // 床：每個尺寸直接列一張卡片，不用加入後再選
      return cat.id === 'bed' && z ? z.opts.map((o, j) => row(getItem(key, sk, { sz: j }), sk, `data-sz="${j}"`)).join('') : row(getItem(key, sk), sk); }).join('');
  }
  $('list').scrollTop = 0; fillThumbs();
}
$('sheetClose').addEventListener('click', closeSheet);
$('groups').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.group = b.dataset.g; S.cat = null; renderSheet(); } });
$('cats').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.cat = b.dataset.c; renderSheet(); } });
$('list').addEventListener('click', (e) => {
  const fb = e.target.closest('[data-fm],[data-fc],[data-fc2]');
  if (fb && S.st) { const it = S.st.items.find((i) => i.id === S.sel), s = it && getItem(it.key, it.st || S.st.style, it), f = FINISH[finishOf(s)]; if (!f) return;
    it.m = fb.dataset.fm || it.m || (s.v === 'leather' ? 'leather' : f.mats[0][0]); it.c = fb.dataset.fc || it.c || (f.colors.find((x) => x[0] === s.color) || f.colors[0])[0];
    if (fb.dataset.fc2) it.c2 = fb.dataset.fc2;
    send({ t: 'fin', id: it.id, m: it.m, c: it.c, c2: it.c2 }); renderSheet(); update(); return; }
  const b = e.target.closest('[data-key]'), r = curRoom(); if (!b || b.disabled || !r || !S.st) return;
  const person = b.dataset.key.startsWith('person:'); if (person && peopleIn(r) >= 3) return;
  const big = r.rs.reduce((m, x) => ((x[2] - x[0]) * (x[3] - x[1]) > (m[2] - m[0]) * (m[3] - m[1]) ? x : m));
  const it = { id: 'u' + Math.random().toString(36).slice(2, 10), key: b.dataset.key, x: Math.round((big[0] + big[2]) / 10) * 5, y: Math.round((big[1] + big[3]) / 10) * 5, r: 0 };
  if (!person) it.st = S.st.style; else keepOffBeds(it, S.st.items);
  if (b.dataset.sz != null) it.sz = +b.dataset.sz;
  S.st.items.push(it); S.sel = it.id; pending.set(it.id, { it, t: Date.now() }); send({ t: 'add', id: it.id, key: it.key, x: it.x, y: it.y, st: it.st, sz: it.sz }); fitNiche(it);
  closeSheet(); update();
});

// ================= 導覽搖桿 =================
const J = { f: 0, s: 0, tn: 0, p: 0 }, LOOK = { dx: 0, dy: 0 }; let jDirty = false;
function bindPads() {
  // 左右兩塊都是「按在哪裡，搖桿就出現在哪裡」：左邊走路、右邊轉頭（推得越遠轉得越快），放開就回到中間
  const pad = (zone, stick, onSet, onStop) => {
    const knob = stick.firstElementChild, R = 56; let id = null, ox = 0, oy = 0;
    const set = (x, y) => { knob.style.transform = `translate(${x * R}px, ${y * R}px)`; onSet(x, y); jDirty = true; flushInput(); };
    zone.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; zone.setPointerCapture(id); const b = zone.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; stick.style.left = (ox - b.left) + 'px'; stick.style.top = (oy - b.top) + 'px'; stick.classList.remove('rest'); zone.classList.add('on'); });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } set(x, y); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; stick.classList.add('rest'); stick.style.left = stick.style.top = ''; zone.classList.remove('on'); set(0, 0); lastJoy = 0; flushInput(); onStop(); };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  };
  // 放開時再用可靠通道送一次「停」（只停自己這一邊，另一手還按著的話不受影響）
  pad($('moveZone'), $('stick'), (x, y) => { J.f = -y; J.s = x; }, () => send({ t: 'joy', n: ++jn, f: 0, s: 0, tn: J.tn, p: J.p }));
  pad($('lookZone'), $('lstick'), (x, y) => { J.tn = x; J.p = -y; }, () => send({ t: 'joy', n: ++jn, f: J.f, s: J.s, tn: 0, p: 0 }));
}
// 平面圖：點一下就請大螢幕快速走過去；大螢幕每 0.1 秒回報位置，畫成圓點＋面向的扇形
function bindTourPlan() {
  const svg = $('tplan'); if (!svg) return;
  svg.addEventListener('pointerdown', (e) => { e.preventDefault(); const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse());
    const x = Math.round(Math.max(0, Math.min(PLAN.W, q.x))), y = Math.round(Math.max(0, Math.min(PLAN.D, q.y))); send({ t: 'goto', x, y }); S.pos = Object.assign({}, S.pos || {}, { go: [x, y] }); moveMe(); });
}
function moveMe() {
  const me = document.getElementById('me'), tg = document.getElementById('tgt'), chip = document.getElementById('goChip'), p = S.pos; if (!me || !p) return;
  if (p.x != null) me.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${(p.yaw * 180 / Math.PI).toFixed(1)})`);
  const go = p.go && p.go.length ? p.go : null; tg.style.display = go ? '' : 'none'; chip.style.display = go ? '' : 'none';
  if (go) { tg.setAttribute('transform', `translate(${go[0]} ${go[1]})`); const r = roomAt(go[0], go[1], 0); chip.textContent = r ? `前往${r.n}中…` : '前往中…'; }
}
addEventListener('resize', () => { if (scrollX || scrollY) scrollTo(0, 0); update(); });   // iPhone 轉向後畫面偶爾會偏移，點不到按鈕：轉完拉回原位
setInterval(() => {   // 等設計圖時，每 4 秒問一次大螢幕（拍照時大螢幕畫面會停住，手機可能因此重新連線而錯過）
  const sh = S.shots; if (sh && S.shotTok && !sh.err && (sh.imgs || []).filter(Boolean).length < (sh.n || 2) && S.net === 'ok') send({ t: 'shotget', tok: S.shotTok });
}, 4000);
async function saveShots() {   // 手機支援分享檔案就打開分享選單（可存到相簿、傳 LINE），不支援就直接下載
  const imgs = (S.shots && S.shots.imgs || []).filter(Boolean); if (!imgs.length) return;
  const name = (i) => `我的家設計_${UNIT.name.replace(/\s+/g, '')}_${i + 1}.jpg`;
  try {
    const files = await Promise.all(imgs.map(async (u, i) => new File([await (await fetch(u)).blob()], name(i), { type: 'image/jpeg' })));
    if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, title: '我的家・設計成果' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  imgs.forEach((u, i) => { const a = document.createElement('a'); a.href = u; a.download = name(i); document.body.appendChild(a); a.click(); a.remove(); });
}
const myTour = () => S.st && S.st.mode === 'tour' && S.st.tourBy === S.st.you;
let lastJoy = 0;
function flushInput() {   // 手指一動就送（最快每 25 毫秒一次），不等固定的時鐘
  if (!myTour()) return;
  const now = performance.now(); if (now - lastJoy < 25) return; lastJoy = now;
  if (jDirty) { jDirty = false; sendFast({ t: 'joy', n: ++jn, f: J.f, s: J.s, tn: J.tn, p: J.p }); }
  if (LOOK.dx || LOOK.dy) { sendFast({ t: 'look', dx: LOOK.dx, dy: LOOK.dy }); LOOK.dx = LOOK.dy = 0; }
}
setInterval(() => { if (myTour() && (J.f || J.s || J.tn || J.p)) jDirty = true; flushInput(); }, 120);   // 按住不動時定期補送，避免封包遺失後停不下來或走不動
// 在電腦上測試：WASD 走路、Q／E 或 ←／→ 轉頭
const KEYS = {};
const keyUpd = () => { J.f = (KEYS.KeyW || KEYS.ArrowUp ? 1 : 0) - (KEYS.KeyS || KEYS.ArrowDown ? 1 : 0); J.s = (KEYS.KeyD ? 1 : 0) - (KEYS.KeyA ? 1 : 0); J.tn = (KEYS.KeyE || KEYS.ArrowRight ? 1 : 0) - (KEYS.KeyQ || KEYS.ArrowLeft ? 1 : 0); jDirty = true; };
addEventListener('keydown', (e) => { if (myTour()) { KEYS[e.code] = true; keyUpd(); } });
addEventListener('keyup', (e) => { if (KEYS[e.code]) { KEYS[e.code] = false; keyUpd(); } });

window.S_sel = () => S.sel;   // 給測試用
// 防止手機不小心放大畫面（雙指縮放、連點兩下）
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
update(); connect();
