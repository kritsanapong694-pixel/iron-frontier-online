// Two simulated clients play through the real server with 200 ms one-way latency.
// Client B drops mid-game and rejoins with its token, replaying all turns from the start.
// Pass = both clients end with identical state hashes and the server never reports a desync.
'use strict';
const { spawn } = require('child_process');
const path = require('path');
const WebSocket = require('ws');
const SIM = require('../src/sim.js');

const PORT = 18000 + Math.floor(Math.random() * 1000);
const LAT = 200, END = 1500;
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
  env: Object.assign({}, process.env, { PORT, TICK_MS: '10', DROP_SURRENDER_MS: '60000' }), stdio: ['ignore', 'pipe', 'inherit'] });
let srvOut = ''; srv.stdout.on('data', d => { srvOut += d; });
const fail = m => { console.error('FAIL:', m); srv.kill(); process.exit(1); };
setTimeout(() => fail('timeout'), 60000).unref();

function client(name) {
  const c = { name, turns: new Map(), game: null, you: -1, desync: false, msgs: [], log: [] };
  c.connect = onOpen => {
    const ws = new WebSocket('ws://localhost:' + PORT);
    c.ws = ws;
    ws.on('open', () => onOpen(c));
    ws.on('message', d => setTimeout(() => c.onMsg(JSON.parse(d)), LAT));
  };
  c.send = m => setTimeout(() => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); }, LAT);
  c.onMsg = m => {
    c.msgs.push(m.t);
    if (m.t === 'joined') { c.code = m.code; c.token = m.token; }
    if (m.t === 'lobby') c.lobby = m;
    if (m.t === 'start') { c.you = m.you; if (!c.game) c.game = new SIM.Game({ seed: m.seed, map: m.map, factions: m.factions, bots: m.bots, headless: true }); }
    if (m.t === 'turn') c.turns.set(m.n, m.c);
    if (m.t === 'turns') m.list.forEach((cs, i) => c.turns.set(m.from + i, cs));
    if (m.t === 'desync') c.desync = true;
    if (m.t === 'err') console.log(name, 'err', m.msg);
  };
  c.pump = () => {
    const g = c.game; if (!g) return;
    while (c.turns.has(g.tick) && g.tick < END) {
      const T = g.tick, cs = c.turns.get(T); c.turns.delete(T);
      if (cs.length) { let a = g.cq.get(T); if (!a) g.cq.set(T, a = []); for (const x of cs) a.push(JSON.parse(JSON.stringify(x))); }
      g.step();
      if (g.tick % 30 === 0) c.send({ t: 'hash', n: g.tick, h: g.hashes[g.hashes.length - 1] });
      if (c.onTick) c.onTick(g);
    }
  };
  return c;
}

const A = client('A'), B = client('B');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await wait(400);
  A.connect(c => c.send({ t: 'create', name: 'Alpha', fac: 'union' }));
  await wait(900);
  A.send({ t: 'setSlot', i: 1, kind: 'open' });
  A.send({ t: 'setSlot', i: 2, kind: 'bot', diff: 2 });
  A.send({ t: 'setSlot', i: 3, kind: 'bot', diff: 0 });
  A.send({ t: 'setMap', map: 'canyon' });
  await wait(900);
  B.connect(c => c.send({ t: 'join', code: A.code, name: 'Bravo', fac: 'league' }));
  await wait(900);
  B.send({ t: 'ready', v: true });
  await wait(900);
  if (!A.lobby || A.lobby.map !== 'canyon') fail('host map choice did not reach the lobby');
  if (!A.lobby || A.lobby.slots.filter(s => s.kind === 'human').length !== 2) fail('lobby did not seat two humans: ' + JSON.stringify(A.lobby));
  A.send({ t: 'start' });

  // scripted play: A builds and places a power plant and trains rifles; B moves its rifles around.
  let placed = false;
  A.onTick = g => {
    const p = g.players[A.you];
    if (g.tick === 40) A.send({ t: 'cmd', c: { t: 'build', kind: 'power' } });
    if (p.build && p.build.ready && !placed) {
      const cc = g.ents.find(e => e.owner === A.you && e.kind === 'cc');
      outer: for (let dy = -4; dy <= 5; dy++) for (let dx = -4; dx <= 5; dx++) if (g.canPlace(A.you, 'power', cc.tx + dx, cc.ty + dy)) { A.send({ t: 'cmd', c: { t: 'place', x: cc.tx + dx, y: cc.ty + dy } }); placed = true; break outer; }
    }
    if (g.tick === 400) A.send({ t: 'cmd', c: { t: 'build', kind: 'barracks' } });
    if (g.tick === 700) { const b = g.ents.find(e => e.owner === A.you && e.kind === 'power'); if (b) A.send({ t: 'cmd', c: { t: 'repair', bid: b.id } }); }
    if (g.tick === 1300) { const b = g.ents.find(e => e.owner === A.you && e.kind === 'power'); if (b) A.send({ t: 'cmd', c: { t: 'sell', bid: b.id } }); }
    if (g.tick % 97 === 0) { const us = g.ents.filter(e => e.owner === A.you && !e.isB).map(e => e.id); A.send({ t: 'cmd', c: { t: 'move', ids: us, x: 20000 + (g.tick % 7) * 1000, y: 14000, am: true } }); }
  };
  B.onTick = g => {
    if (g.tick % 61 === 0) { const us = g.ents.filter(e => e.owner === B.you && !e.isB).map(e => e.id); B.send({ t: 'cmd', c: { t: 'move', ids: us, x: 40000 - (g.tick % 5) * 1000, y: 30000, am: false } }); }
    if (g.tick === 100) B.send({ t: 'cmd', c: { t: 'build', kind: 'power' } });
    if (g.tick === 300 && !B.dropped) { B.dropped = true; B.ws.terminate(); B.game = null; B.turns.clear(); setTimeout(() => B.connect(c => c.send({ t: 'rejoin', code: A.code, token: B.token })), 1500); }
  };

  const iv = setInterval(() => { A.pump(); B.pump(); }, 2);
  for (let i = 0; i < 400; i++) { await wait(100); if (A.game && B.game && A.game.tick >= END && B.game.tick >= END) break; }
  clearInterval(iv);
  if (!A.game || !B.game) fail('game did not start');
  if (A.game.tick < END || B.game.tick < END) fail(`did not reach tick ${END}: A=${A.game.tick} B=${B.game.tick}`);
  const ha = A.game.hashes, hb = B.game.hashes;
  const bad = ha.findIndex((h, i) => h !== hb[i]);
  if (bad >= 0) fail('hash mismatch at tick ' + (bad + 1) * 30);
  if (A.desync || B.desync) fail('server reported desync');
  if (!B.msgs.includes('turns')) fail('B never received the replay bulk after rejoin');
  const pa = A.game.players[A.you];
  const built = A.game.ents.filter(e => e.owner === A.you && e.isB).map(e => e.kind);
  console.log(`PASS: ${ha.length} hashes identical through tick ${END} with ${LAT} ms latency;` +
    ` B dropped at tick 300 and rejoined by replaying turns; A buildings: ${built.join(', ')}; credits ${pa.cr}; players ${A.game.np}; map ${A.game.map}; final hash ${ha[ha.length - 1].toString(16)}`);
  srv.kill(); process.exit(0);
})().catch(e => fail(e.stack));
