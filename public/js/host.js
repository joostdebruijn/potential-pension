// =====================================================================
//  POTENTIAL PENSION – regiekamer / centraal scoreboard
// =====================================================================
import { ROOMS, ROOM, TEAMS, otherTeam } from '/shared/world.js';
import { RoomView } from './room.js';
import { avatarDataURL, headDataURL } from './avatar.js';
import { sfx, setMusic, isMusic } from './audio.js';
import { h, $, toast, confetti, fmtTime } from './ui.js';

const socket = io({ transports: ['websocket', 'polling'] });
const H = { st: null, at: 0, watch: 'lobby', auto: true, shown: { CCV: 0, EKC: 0 }, lastPhase: null, join: null, lastSwitch: 0 };

// ------------------------------------------------------------ pincode
const qs = new URLSearchParams(location.search);
function auth(pin) { socket.emit('host:auth', { pin }); }
$('#pin-go').onclick = () => auth($('#pin').value);
$('#pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') auth($('#pin').value); });
// Met AUTH_MODE=oidc bepaalt je Entra-rol de toegang; anders de pincode
const meP = fetch('/auth/me', { credentials: 'same-origin' }).then((r) => r.json()).catch(() => ({ mode: 'none' }));
socket.on('connect', async () => {
  const me = await meP;
  H.mode = me.mode;
  if (me.mode === 'oidc') {
    $('#pin-gate .win-body').innerHTML = `<p class="ci-note">Inloggen als ${me.user?.fullName || ''}…</p>`;
    auth(null);
    if (!$('#logout')) $('.rg-toggles').append(h('button', { class: 'btn small', id: 'logout', title: me.user?.email || '', onclick: logout }, '⏏ Uitloggen'));
    return;
  }
  const p = qs.get('pin') || sessionStorage.getItem('pp-pin'); if (p) auth(p); else $('#pin').focus();
});
socket.on('connect_error', (err) => { if (err?.message === 'unauthorized') location.href = '/auth/login?returnTo=%2Fregie'; });
socket.on('host:denied', ({ reason } = {}) => {
  sfx.denied();
  if (reason === 'role') { $('#pin-gate .win-body').innerHTML = '<p class="ci-note">Je account heeft geen regie-rechten. Vraag de beheerder om de app-rol <b>Pension.Regie</b>.</p><p><a class="btn green" href="/">Naar het spel</a></p>'; return; }
  if (reason === 'throttled') { $('#pin-err').textContent = 'Te veel pogingen. Wacht een minuut en probeer het opnieuw.'; return; }
  $('#pin-err').textContent = 'Onjuiste pincode.'; sessionStorage.removeItem('pp-pin');
});
async function logout() {
  try { const j = await (await fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' })).json(); location.href = j.redirect || '/'; } catch { location.href = '/'; }
}
socket.on('host:ok', ({ feed }) => {
  if (H.mode !== 'oidc') sessionStorage.setItem('pp-pin', $('#pin').value || qs.get('pin') || sessionStorage.getItem('pp-pin'));
  $('#pin-gate').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#feed').innerHTML = ''; feed.forEach(addFeed);
  cam.resize(); watch(H.watch, true);
  loadJoin();
});

// ------------------------------------------------------------ camera
const cam = new RoomView($('#cam-canvas'), $('#cam-overlay'), { passive: true, autoZoom: true, bg: '#0d0a18' });
(function loop() { if (cam.room) cam.render(); tickTimer(); animateScores(); requestAnimationFrame(loop); })();
const sel = $('#cam-room');
for (const cat of ['Openbaar', 'CCV-vleugel', 'EKC-vleugel', 'Divisies', 'Stafonderdelen']) {
  const g = h('optgroup', { label: cat });
  for (const r of ROOMS.filter((x) => x.cat === cat)) g.append(h('option', { value: r.id }, r.name));
  sel.append(g);
}
sel.onchange = () => { $('#cam-auto').checked = false; H.auto = false; watch(sel.value); };
$('#cam-auto').onchange = (e) => { H.auto = e.target.checked; };
function watch(id, force) {
  if (!force && id === H.watch && cam.room?.id === id) return;
  H.watch = id; sel.value = id; H.lastSwitch = Date.now();
  socket.emit('host:watch', { room: id });
}
socket.on('room:enter', ({ room, players }) => {
  cam.setRoom(ROOM[room], players);
  cam.phase = H.st?.phase || 'lobby';
  cam.disco = H.st?.phase === 'ended' && room === 'lobby';
  const n = players.filter((p) => !p.bot).length;
  const who = H.st?.phase === 'explore' ? ['bezoeker', 'bezoekers'] : ['speler', 'spelers'];
  $('#cam-name').textContent = `${ROOM[room].name} · ${n} ${who[n === 1 ? 0 : 1]}`;
});
socket.on('p:join', (p) => cam.room && cam.addPlayer(p));
socket.on('p:leave', ({ id }) => cam.removePlayer(id));
socket.on('p:move', (m) => cam.movePlayer(m));
socket.on('p:upd', (u) => cam.updPlayer(u));
function autoCam() {
  if (!H.auto || !H.st || Date.now() - H.lastSwitch < 11000) return;
  const counts = {};
  for (const p of H.st.players) if (!p.bot && p.online) counts[p.room] = (counts[p.room] || 0) + 1;
  const busy = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([r]) => r);
  if (!busy.length) return;
  const i = busy.indexOf(H.watch);
  watch(busy[(i + 1) % busy.length]);
}
setInterval(autoCam, 1500);

// ------------------------------------------------------------ bediening
for (const b of document.querySelectorAll('[data-cmd]')) b.onclick = () => socket.emit('host:cmd', { cmd: b.dataset.cmd });
for (const b of document.querySelectorAll('[data-time]')) b.onclick = () => socket.emit('host:cmd', { cmd: 'time', sec: Number(b.dataset.time) });
$('#explore').onclick = () => {
  if (H.st?.phase !== 'explore') return socket.emit('host:cmd', { cmd: 'explore' });
  if (confirm('Vrij rondkijken stoppen? Iedereen gaat terug naar de receptie.')) socket.emit('host:cmd', { cmd: 'exploreStop' });
};
const inExplore = () => H.st?.phase === 'explore';
$('#reset').onclick = () => { if (confirm(inExplore() ? 'Leesvoortgang en de stand van het vorige spel wissen? Iedereen blijft ingecheckt en het vrij rondkijken blijft aan.' : 'Spel resetten? Scores en voortgang worden gewist, spelers blijven ingecheckt.')) socket.emit('host:cmd', { cmd: 'reset' }); };
$('#reset-all').onclick = () => { if (confirm(`ALLES wissen? Iedereen wordt uitgecheckt en moet opnieuw inchecken.${inExplore() ? ' Het vrij rondkijken blijft aan.' : ''}`)) socket.emit('host:cmd', { cmd: 'resetAll' }); };
$('#alert-form').onsubmit = (e) => { e.preventDefault(); const t = $('#alert-text').value.trim(); if (!t) return; socket.emit('host:cmd', { cmd: 'alert', text: t }); $('#alert-text').value = ''; toast('Hotel alert verstuurd', { icon: '📣' }); };
$('#music').onclick = () => { setMusic(!isMusic()); $('#music').classList.toggle('gold', isMusic()); };
const beamer = () => { document.body.classList.toggle('beamer'); setTimeout(() => cam.resize(), 50); };
$('#beamer').onclick = beamer;
addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (e.key === 'b' || e.key === 'B') beamer(); if (e.key === 'f' || e.key === 'F') document.documentElement.requestFullscreen?.(); });
if (qs.has('beamer')) document.body.classList.add('beamer');

// ------------------------------------------------------------ state
// De spelerslijsten worden bij elke update opnieuw opgebouwd. Niet terwijl er een muisknop
// ingedrukt is: dan zou de knop onder de muis verdwijnen en de klik verloren gaan.
let pressing = false, prevTeams = null;
function renderPeople() {
  if (pressing || !H.st) return;
  if (inExplore()) renderVisitors(); else { renderTeams(prevTeams); prevTeams = H.st; }
}
addEventListener('pointerdown', () => { pressing = true; });
for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => setTimeout(() => { if (pressing) { pressing = false; renderPeople(); } }, 50));
socket.on('host:state', (st) => {
  H.st = st; H.at = Date.now();
  cam.phase = st.phase;
  if (H.lastPhase !== st.phase) onPhase(H.lastPhase, st.phase);
  H.lastPhase = st.phase;
  renderPeople();
  if (st.phase !== 'explore') renderCoop();
  renderJoin();
  const ph = $('#phase');
  ph.textContent = { lobby: 'LOBBY · WACHT OP START', countdown: 'AFTELLEN…', running: '● SPEL LOOPT', paused: '⏸ GEPAUZEERD', ended: '🏁 AFGELOPEN', explore: '🚶 VRIJ RONDKIJKEN' }[st.phase];
  ph.className = `rg-phase ${st.phase}`;
  const ex = $('#explore');
  ex.textContent = st.phase === 'explore' ? '⏹ Stop rondkijken' : '🚶 Vrij rondkijken';
  ex.classList.toggle('red', st.phase === 'explore');
  $('#reset').textContent = st.phase === 'explore' ? '🔄 Wis voortgang' : '🔄 Reset spel';
  ex.disabled = !['lobby', 'ended', 'explore'].includes(st.phase);
  for (const b of document.querySelectorAll('[data-cmd]')) {
    const c = b.dataset.cmd;
    b.disabled = (c === 'start' && st.phase !== 'lobby') || (c === 'pause' && st.phase !== 'running') || (c === 'resume' && st.phase !== 'paused') || (c === 'stop' && !['running', 'paused'].includes(st.phase));
  }
});
function onPhase(prev, now) {
  if (now === 'running' && prev === 'countdown') { sfx.go(); }
  document.body.classList.toggle('explore', now === 'explore');
  if (now === 'explore' || prev === 'explore') setTimeout(() => cam.resize(), 50);
  if (now === 'lobby' || now === 'explore') { $('#winner').classList.add('hidden'); }
  cam.disco = now === 'ended' && cam.room?.id === 'lobby';
  if (now === 'ended') watch('lobby');
}
function remaining() { const st = H.st; if (!st) return 0; return st.phase === 'running' ? Math.max(0, st.remainingMs - (Date.now() - H.at)) : st.remainingMs; }
let lastTick = -1;
function tickTimer() {
  const el = $('#timer'); if (!H.st) return;
  const ms = remaining();
  el.textContent = H.st.phase === 'ended' ? 'EINDE' : H.st.phase === 'countdown' ? `${Math.max(1, Math.ceil((H.st.countdownEnds - H.st.serverNow - (Date.now() - H.at)) / 1000))}…` : fmtTime(ms);
  el.className = `rg-timer ${H.st.phase === 'running' && ms < 60000 ? 'warn' : ''}`;
  const s = Math.ceil(ms / 1000);
  if (H.st.phase === 'running' && s <= 10 && s !== lastTick) { lastTick = s; sfx.tick(); }
}

function renderTeams(prev) {
  for (const t of ['CCV', 'EKC']) {
    const T = TEAMS[t], st = H.st, P = st.teams[t];
    const col = $(`#col-${t}`);
    const players = st.players.filter((p) => p.team === t && !p.bot);
    const detail = st.detail[t];
    col.innerHTML = '';
    col.append(
      h('div', { class: 'tc-name' }, T.name.toUpperCase(), h('span', { style: { fontSize: '14px' } }, `🔑 ${T.keyName}`)),
      h('div', { class: 'tc-learn' }, `Leert alles over ${T.learnsFull || T.learns}`),
      h('div', { class: 'tc-score', id: `score-${t}` }, Math.round(H.shown[t])),
      h('div', { class: 'tc-stats' },
        h('div', {}, h('b', {}, `${P.answered}/${P.total}`), 'goed'),
        h('div', {}, h('b', {}, P.found), 'gevonden'),
        h('div', {}, h('b', {}, P.shared), 'gedeeld')),
      h('div', { class: 'tc-q' }, detail.map((q) => h('div', { class: `qt ${q.status === 'goed' ? 'goed' : q.shared ? 'shared' : q.found ? 'found' : ''}`, title: q.vraag },
        q.status === 'goed' ? '✓' : q.nr, q.shared && q.status !== 'goed' ? h('span', { class: 'm' }, '📮') : q.found && q.status !== 'goed' ? h('span', { class: 'm' }, '🔎') : null, q.wrong ? h('span', { class: 'w' }, `✗${q.wrong}`) : null))),
      h('div', { class: 'tc-legend' }, h('span', {}, '🔎 kaart gevonden door ander team'), h('span', {}, '📮 kaart gedeeld')),
      h('div', { class: 'tc-players' }, players.length ? players.map((p) => h('div', { class: `pl ${p.online ? '' : 'off'}` },
        h('span', { class: 'dot' }), h('img', { src: headDataURL(p.look) }), h('span', { class: 'pn' }, p.name), h('span', { class: 'pr' }, ROOM[p.room]?.name || ''),
        playerActs(p, h('button', { title: 'Naar ander team', onclick: () => socket.emit('host:cmd', { cmd: 'team', id: p.id, team: otherTeam(t) }) }, '⇄')))) : h('div', { class: 'pl' }, 'Nog geen spelers…')),
      h('div', { class: 'tc-pts admin' }, [-50, -10, 10, 50].map((d) => h('button', { class: 'btn small', onclick: () => socket.emit('host:cmd', { cmd: 'points', team: t, delta: d }) }, `${d > 0 ? '+' : ''}${d}`))));
    if (prev && prev.teams[t].score !== P.score) { const el = $(`#score-${t}`); el.classList.add('bump'); }
  }
  // gasten
  const guests = H.st.players.filter((p) => !p.team && !p.bot);
  if (guests.length) $('#col-EKC').append(h('div', { class: 'pl' }, `Gasten: ${guests.map((g) => g.name).join(', ')}`, h('span', { class: 'acts admin' }, guests.map((g) => h('button', { title: 'Toevoegen aan kleinste team', onclick: () => { const n = (t) => H.st.players.filter((p) => p.team === t).length; socket.emit('host:cmd', { cmd: 'team', id: g.id, team: n('CCV') <= n('EKC') ? 'CCV' : 'EKC' }); } }, `+${g.name}`)))));
}
const playerActs = (p, ...extra) => h('span', { class: 'acts admin' }, extra,
  h('button', { title: 'Volg op camera', onclick: () => { $('#cam-auto').checked = false; H.auto = false; watch(p.room); } }, '👁'),
  h('button', { title: 'Uitchecken', onclick: () => confirm(`${p.name} uitchecken?`) && socket.emit('host:cmd', { cmd: 'kick', id: p.id }) }, '✖'));
function renderVisitors() {
  const list = H.st.players.filter((p) => !p.bot).sort((a, b) => b.online - a.online);
  const col = $('#col-visitors');
  const scroll = col.querySelector('.tc-players')?.scrollTop || 0;
  col.innerHTML = '';
  col.append(h('div', { class: 'tc-name' }, 'BEZOEKERS', h('span', { style: { fontSize: '14px' } }, `${list.filter((p) => p.online).length} online`)),
    h('div', { class: 'tc-learn' }, `Het getal toont hoeveel van de ${H.st.cardTotal} infokaarten iemand heeft gelezen.`),
    h('div', { class: 'tc-players' }, list.length ? list.map((p) => h('div', { class: `pl ${p.online ? '' : 'off'}` },
      h('span', { class: 'dot' }), h('img', { src: headDataURL(p.look) }), h('span', { class: 'pn' }, p.name), h('span', { class: 'pr' }, `${ROOM[p.room]?.name || ''} · 🔎 ${p.read}`),
      playerActs(p))) : h('div', { class: 'pl' }, 'Nog geen bezoekers…')));
  col.querySelector('.tc-players').scrollTop = scroll;
}
function animateScores() {
  if (!H.st) return;
  for (const t of ['CCV', 'EKC']) {
    const target = H.st.teams[t].score;
    if (Math.abs(H.shown[t] - target) < 0.5) H.shown[t] = target; else H.shown[t] += (target - H.shown[t]) * 0.08;
    const el = document.getElementById(`score-${t}`);
    if (el) el.textContent = Math.round(H.shown[t]);
  }
}
function renderCoop() {
  const T = H.st.teams;
  const total = T.CCV.total + T.EKC.total;
  const ans = T.CCV.answered + T.EKC.answered, sh = T.CCV.shared + T.EKC.shared;
  $('#coop-fill').style.width = `${(ans / total) * 100}%`;
  $('#coop-share').style.width = `${(sh / total) * 100}%`;
  $('#coop-txt').textContent = `${ans}/${total} vragen samen opgelost · ${sh} infokaarten gedeeld`;
}

// ------------------------------------------------------------ lobby: QR + gastenlijst
async function loadJoin() {
  try { H.join = await (await fetch('/api/join')).json(); } catch { H.join = null; }
  renderJoin(true);
}
function joinUrl() {
  const lan = H.join.lan?.[0];
  return location.hostname === 'localhost' && lan ? lan : H.join.url;
}
function renderJoin(force) {
  const ex = $('#col-join');
  if (H.join && (force || !ex.children.length)) {
    ex.innerHTML = '';
    ex.append(h('div', { class: 'tc-name' }, 'KOM BINNEN!'), h('div', { class: 'qr', html: H.join.qr }), h('div', { class: 'url' }, joinUrl()),
      h('div', { class: 'tc-learn', style: { marginTop: 0 } }, 'Alle deuren staan open. Loop rond en klik op glinsterende objecten om meer te leren over CCV en EKC.'));
  }
  const el = $('#join');
  const show = H.st && H.st.phase === 'lobby';
  el.classList.toggle('hidden', !show);
  if (!show || !H.join) return;
  const roster = H.st.players.filter((p) => !p.bot);
  const key = roster.map((p) => p.id + p.team + JSON.stringify(p.look)).join();
  if (!force && el.dataset.key === key) return;
  el.dataset.key = key;
  const url = joinUrl();
  el.innerHTML = '';
  el.append(h('div', { class: 'qr', html: H.join.qr }),
    h('div', {}, h('h2', {}, 'CHECK IN BIJ HET PENSION!'),
      h('div', {}, 'Open op je laptop of telefoon:'), h('div', { class: 'url' }, url),
      h('div', { style: { margin: '6px 0 8px', fontSize: '15px' } }, `${roster.length} ${roster.length === 1 ? 'gast is' : 'gasten zijn'} ingecheckt`),
      h('div', { class: 'roster' }, roster.map((p) => h('div', { class: 'ra', style: { '--tc': p.team ? TEAMS[p.team].color : '#aaa' } }, h('img', { src: avatarDataURL(p.look, p.team, 2, 'wave', 1) }), h('span', {}, p.name))))));
}
// Als de QR naar localhost wijst, verwijs naar het LAN-adres
socket.on('state', () => {});

// ------------------------------------------------------------ feed & chat
function addFeed(it) {
  const el = h('div', { class: `fi ${it.explore ? 'vrij' : ''}`, style: { '--tc': it.team ? TEAMS[it.team].color : '#ffcf4a' } }, h('time', {}, new Date(it.ts).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })), `${it.icon} ${it.text}`);
  $('#feed').prepend(el);
  while ($('#feed').children.length > 120) $('#feed').lastChild.remove();
}
socket.on('feed', (it) => {
  addFeed(it);
  if (it.icon === '✅') sfx.correct();
  else if (it.icon === '📮') sfx.post();
  else if (it.icon === '🔎') sfx.find();
  else if (it.icon === '🛎') sfx.pop();
});
socket.on('chat', (m) => {
  if (!m.hostOnly && m.channel === 'room' && m.room === H.watch) cam.bubble(m);
  if (m.hostOnly || m.channel === 'team') {
    const el = h('div', { class: m.channel === 'team' ? 'team' : '' }, `${m.channel === 'team' ? `📻 [${m.team}] ` : `[${ROOM[m.room]?.name || m.room}] `}`, h('b', {}, `${m.name}: `), m.text);
    $('#chatmon').prepend(el);
    while ($('#chatmon').children.length > 80) $('#chatmon').lastChild.remove();
  }
});
socket.on('fx', (fx) => {
  if (fx.type === 'countdown') { sfx.beep(); setTimeout(() => sfx.beep(), 1150); setTimeout(() => sfx.beep(), 2300); }
  if (fx.type === 'end') showWinner(fx);
  if (fx.type === 'reset') $('#winner').classList.add('hidden');
});
function showWinner(fx) {
  const el = $('#winner');
  el.classList.remove('hidden'); el.innerHTML = '';
  const team = fx.winner;
  const players = (H.st?.players || []).filter((p) => !p.bot && (!team || p.team === team));
  el.append(h('div', {},
    h('h1', {}, fx.reason === 'tijd' ? '⏰ TIJD IS OM!' : fx.reason === 'alles' ? '🎉 ALLES OPGELOST!' : '🏁 EINDE SPEL'),
    h('div', { class: 'wt', style: { color: team ? TEAMS[team].color : '#fff' } }, team ? `${TEAMS[team].name} wint!` : 'Gelijkspel!'),
    h('div', { style: { fontSize: '22px', marginBottom: '14px' } }, `CCV ${fx.scores.CCV}  –  ${fx.scores.EKC} EKC`),
    h('div', { class: 'podium' }, players.map((p, i) => h('img', { src: avatarDataURL(p.look, p.team, i % 2 ? 2 : 1, 'dance', i) })))));
  let f = 0;
  const iv = setInterval(() => {
    f++;
    const imgs = el.querySelectorAll('.podium img');
    imgs.forEach((im, i) => { const p = players[i]; im.src = avatarDataURL(p.look, p.team, i % 2 ? 2 : 1, 'dance', f + i); });
    if (el.classList.contains('hidden')) clearInterval(iv);
  }, 180);
  confetti(9000, 260); sfx.fanfare();
}
