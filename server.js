// Iron Frontier online server: serves the game page and runs lockstep rooms over WebSocket.
// The server never simulates the game. It only orders player commands into numbered turns
// (15 per second) and every client runs the same deterministic simulation from the same seed.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = +process.env.PORT || 8080;
const TICK_MS = +process.env.TICK_MS || 1000 / 15; // lower only for tests
const DELAY = 3;                 // commands run 3 ticks after the server receives them
const DROP_SURRENDER_MS = +process.env.DROP_SURRENDER_MS || 90000; // a player gone this long surrenders
const ROOM_IDLE_MS = 10 * 60 * 1000;
const PUB = path.join(__dirname, 'public');
const DEBUG_DIR = path.join(__dirname, 'debug');
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CMD_TYPES = new Set(['move', 'attack', 'harv', 'stop', 'build', 'cancel', 'place', 'train', 'untrain', 'rally', 'repair', 'sell', 'surrender']);
const MAPS = new Set(['random', 'frontier', 'canyon', 'lakes', 'plains']);
const FACS = new Set(['union', 'league']);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };

const rooms = new Map();
const log = (...a) => console.log(new Date().toISOString(), ...a);

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/health') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
  if (p === '/') p = '/index.html';
  const f = path.join(PUB, path.normalize(p));
  if (!f.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(d);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });

function newCode() {
  for (;;) {
    let c = ''; for (let i = 0; i < 6; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
}
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const humans = r => r.slots.filter(s => s.kind === 'human');

function lobby(r) {
  const slots = r.slots.map(s => ({ kind: s.kind, name: s.name || '', fac: s.fac, ready: !!s.ready, diff: s.diff, online: !!s.conn }));
  r.slots.forEach((s, i) => { if (s.kind === 'human') send(s.conn, { t: 'lobby', code: r.code, host: r.host, you: i, slots, map: r.mapName, started: r.started }); });
}
function broadcast(r, m) { const j = JSON.stringify(m); for (const s of r.slots) if (s.kind === 'human' && s.conn && s.conn.readyState === 1) s.conn.send(j); }

function startMsg(r, slotIdx) {
  return { t: 'start', code: r.code, seed: r.seed, map: r.mapName, factions: r.factions, bots: r.bots, names: r.names, you: r.map[slotIdx], tickMs: TICK_MS };
}

function pump(r) {
  if (r.paused || r.ended) return;
  const target = Math.floor((Date.now() - r.t0) / TICK_MS);
  while (r.tick <= target) {
    const cs = r.pending.get(r.tick) || [];
    r.pending.delete(r.tick);
    r.turns.push(cs);
    broadcast(r, { t: 'turn', n: r.tick, c: cs });
    r.tick++;
  }
}

function startRoom(r) {
  const act = r.slots.map((s, i) => [s, i]).filter(([s]) => s.kind === 'human' || s.kind === 'bot');
  r.map = {}; r.factions = []; r.bots = []; r.names = [];
  act.forEach(([s, i], p) => {
    r.map[i] = p; r.factions.push(s.fac); r.names.push(s.kind === 'bot' ? `บอท (${['ง่าย', 'ปกติ', 'ยาก'][s.diff]})` : s.name);
    if (s.kind === 'bot') r.bots.push({ p, diff: s.diff });
  });
  r.seed = crypto.randomInt(1, 1e9);
  r.started = true; r.tick = 0; r.turns = []; r.pending = new Map(); r.hashes = new Map();
  r.t0 = Date.now() + 300;
  r.slots.forEach((s, i) => { if (s.kind === 'human') send(s.conn, startMsg(r, i)); });
  r.timer = setInterval(() => pump(r), Math.max(4, Math.floor(TICK_MS / 3)));
  log('room', r.code, 'started', r.names.join(' / '), 'map', r.mapName, 'seed', r.seed);
}

function endRoom(r, why) {
  if (r.timer) clearInterval(r.timer);
  r.timer = null; r.ended = true;
  log('room', r.code, 'ended:', why);
}

function queueCmd(r, p, c) {
  const t = r.tick + DELAY;
  let a = r.pending.get(t); if (!a) r.pending.set(t, a = []);
  c.p = p; a.push(c);
}

function desync(r, n, hs) {
  if (r.paused) return;
  r.paused = true; r.pausedAt = Date.now();
  broadcast(r, { t: 'desync', n });
  try {
    fs.mkdirSync(DEBUG_DIR, { recursive: true });
    const f = path.join(DEBUG_DIR, `desync-${r.code}-${n}.json`);
    fs.writeFileSync(f, JSON.stringify({ code: r.code, n, hashes: hs, seed: r.seed, factions: r.factions, bots: r.bots, turns: r.turns }));
    log('room', r.code, 'DESYNC at tick', n, '->', f);
  } catch (e) { log('debug write failed', e.message); }
}

function onMsg(ws, m) {
  if (!m || typeof m.t !== 'string') return;
  let r = ws.room ? rooms.get(ws.room) : null;
  const me = r ? r.slots[ws.slot] : null;
  switch (m.t) {
    case 'ping': return send(ws, { t: 'pong', at: m.at });
    case 'create': {
      if (r) return;
      const code = newCode();
      r = { code, host: 0, mapName: 'random', started: false, ended: false, paused: false, created: Date.now(), lastActive: Date.now(),
        slots: [0, 1, 2, 3].map(i => ({ kind: i === 1 ? 'bot' : i === 0 ? 'human' : 'closed', diff: 1, fac: i % 2 ? 'league' : 'union', ready: false })) };
      const token = crypto.randomBytes(12).toString('hex');
      Object.assign(r.slots[0], { name: clean(m.name, 20) || 'ผู้เล่น 1', fac: FACS.has(m.fac) ? m.fac : 'union', ready: true, token, conn: ws });
      rooms.set(code, r); ws.room = code; ws.slot = 0;
      send(ws, { t: 'joined', code, slot: 0, token });
      log('room', code, 'created');
      return lobby(r);
    }
    case 'join': {
      if (r) return;
      const code = clean(m.code, 6).toUpperCase();
      const room = rooms.get(code);
      if (!room) return send(ws, { t: 'err', msg: 'ไม่พบห้อง ' + code });
      if (room.started) return send(ws, { t: 'err', msg: 'ห้องนี้เริ่มเกมไปแล้ว' });
      const i = room.slots.findIndex(s => s.kind === 'open');
      if (i < 0) return send(ws, { t: 'err', msg: 'ห้องเต็ม (หัวห้องต้องเปิดช่อง "ว่าง" ไว้)' });
      const token = crypto.randomBytes(12).toString('hex');
      Object.assign(room.slots[i], { kind: 'human', name: clean(m.name, 20) || 'ผู้เล่น ' + (i + 1), fac: FACS.has(m.fac) ? m.fac : 'union', ready: false, token, conn: ws });
      ws.room = code; ws.slot = i;
      send(ws, { t: 'joined', code, slot: i, token });
      return lobby(room);
    }
    case 'rejoin': {
      if (r) return;
      const room = rooms.get(clean(m.code, 6).toUpperCase());
      const i = room ? room.slots.findIndex(s => s.kind === 'human' && s.token && s.token === m.token) : -1;
      if (i < 0) return send(ws, { t: 'err', msg: 'กลับเข้าห้องไม่ได้ (ห้องหมดอายุหรือรหัสไม่ถูก)', gone: true });
      const s = room.slots[i];
      if (s.conn && s.conn !== ws) { try { s.conn.close(); } catch (e) { /* already closed */ } }
      s.conn = ws; s.leftAt = 0; ws.room = room.code; ws.slot = i;
      send(ws, { t: 'joined', code: room.code, slot: i, token: s.token });
      if (room.started) {
        send(ws, Object.assign(startMsg(room, i), { resume: true }));
        send(ws, { t: 'turns', from: 0, list: room.turns });
        broadcast(room, { t: 'back', p: room.map[i], name: s.name });
      } else lobby(room);
      return;
    }
    case 'fac': if (r && !r.started && FACS.has(m.fac)) { me.fac = m.fac; lobby(r); } return;
    case 'ready': if (r && !r.started) { me.ready = !!m.v; lobby(r); } return;
    case 'setSlot': {
      if (!r || r.started || ws.slot !== r.host) return;
      const i = m.i | 0, s = r.slots[i];
      if (!s || i === r.host || s.kind === 'human') return;
      if (!['open', 'closed', 'bot'].includes(m.kind)) return;
      s.kind = m.kind; s.diff = Math.max(0, Math.min(2, m.diff | 0));
      if (FACS.has(m.fac)) s.fac = m.fac;
      return lobby(r);
    }
    case 'setMap': {
      if (!r || r.started || ws.slot !== r.host || !MAPS.has(m.map)) return;
      r.mapName = m.map;
      return lobby(r);
    }
    case 'kick': {
      if (!r || r.started || ws.slot !== r.host) return;
      const s = r.slots[m.i | 0];
      if (!s || s.kind !== 'human' || (m.i | 0) === r.host) return;
      send(s.conn, { t: 'err', msg: 'หัวห้องนำคุณออกจากห้อง', gone: true });
      if (s.conn) { s.conn.room = null; }
      Object.assign(s, { kind: 'open', conn: null, token: null, name: '', ready: false });
      return lobby(r);
    }
    case 'start': {
      if (!r || r.started || ws.slot !== r.host) return;
      const act = r.slots.filter(s => s.kind === 'human' || s.kind === 'bot');
      if (act.length < 2) return send(ws, { t: 'err', msg: 'ต้องมีผู้เล่นหรือบอทอย่างน้อย 2 ฝ่าย' });
      if (humans(r).some(s => !s.ready || !s.conn)) return send(ws, { t: 'err', msg: 'รอให้ทุกคนกดพร้อมก่อน' });
      return startRoom(r);
    }
    case 'cmd': {
      if (!r || !r.started || r.ended || r.paused) return;
      const c = m.c;
      if (!c || typeof c !== 'object' || !CMD_TYPES.has(c.t)) return;
      if (JSON.stringify(c).length > 4000) return;
      const now = Date.now();
      if (now - (ws.rateT || 0) > 1000) { ws.rateT = now; ws.rateN = 0; }
      if (++ws.rateN > 40) return;
      delete c.bot;
      r.lastActive = now;
      return queueCmd(r, r.map[ws.slot], c);
    }
    case 'hash': {
      if (!r || !r.started) return;
      const n = m.n | 0, p = r.map[ws.slot];
      let h = r.hashes.get(n); if (!h) r.hashes.set(n, h = {});
      h[p] = m.h >>> 0;
      const v = Object.values(h);
      if (v.some(x => x !== v[0])) desync(r, n, h);
      for (const k of r.hashes.keys()) if (k < r.tick - 900) r.hashes.delete(k);
      return;
    }
    case 'over': {
      if (!r || !r.started) return;
      me.over = true;
      if (humans(r).every(s => s.over || !s.conn)) setTimeout(() => endRoom(r, 'all players finished'), 3000);
      return;
    }
  }
}

wss.on('connection', ws => {
  ws.on('message', d => { let m; try { m = JSON.parse(d); } catch (e) { return; } try { onMsg(ws, m); } catch (e) { log('error', e.stack); } });
  ws.on('close', () => {
    const r = ws.room && rooms.get(ws.room); if (!r) return;
    const s = r.slots[ws.slot]; if (!s || s.conn !== ws) return;
    s.conn = null; s.leftAt = Date.now();
    if (!r.started) {
      if (ws.slot === r.host) {
        const next = r.slots.findIndex(x => x.kind === 'human' && x.conn);
        if (next < 0) { rooms.delete(r.code); return log('room', r.code, 'closed (lobby empty)'); }
        r.host = next; r.slots[next].ready = true;
      }
      Object.assign(s, { kind: 'open', token: null, name: '', ready: false });
      return lobby(r);
    }
    broadcast(r, { t: 'left', p: r.map[ws.slot], name: s.name });
    const slotIdx = ws.slot;
    setTimeout(() => {
      if (!r.ended && !s.conn && s.leftAt && Date.now() - s.leftAt >= DROP_SURRENDER_MS - 50) {
        queueCmd(r, r.map[slotIdx], { t: 'surrender' });
        broadcast(r, { t: 'dropped', p: r.map[slotIdx], name: s.name });
      }
    }, DROP_SURRENDER_MS);
  });
});

setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    const online = humans(r).some(s => s.conn);
    if (!online && now - Math.max(r.lastActive, ...humans(r).map(s => s.leftAt || 0)) > ROOM_IDLE_MS) {
      endRoom(r, 'idle'); rooms.delete(r.code);
    }
  }
}, 30000).unref();

server.listen(PORT, () => log(`Iron Frontier server on http://localhost:${PORT}`));
module.exports = { server, rooms };
