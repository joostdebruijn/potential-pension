// =====================================================================
//  POTENTIAL PENSION – spelerscliënt
// =====================================================================
import { ROOMS, ROOM, TEAMS, otherTeam, canEnter, roomDesc } from '/shared/world.js';
import { meta, footprint } from '/shared/catalog.js';
import { RoomView } from './room.js';
import { HotelView } from './hotelview.js';
import { avatarDataURL, headDataURL } from './avatar.js';
import { icon } from './icons.js';
import { sfx, setMusic, isMusic, setSfx, isSfx } from './audio.js';
import { h, $, openWin, closeWin, isOpen, refreshWin, closeTopWin, toast, wardrobe, avatarPreview, randomLook, confetti, fmtTime } from './ui.js';

const socket = io({ transports: ['websocket', 'polling'] });
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

const S = {
  me: null, team: null, config: { clues: {}, punten: {} },
  phase: 'lobby', remainingMs: 0, stateAt: 0, teams: null, counts: {},
  room: null, myPos: null, teamState: null, pendingInspect: null,
  chan: 'room', chatLog: [], selQ: 0, seenPost: new Set(JSON.parse(store.get('pp-seen') || '[]')),
  read: [], // vrij rondkijken: zelf gelezen infokaarten
  revealPending: false, lastScores: {}, lastTick: -1,
};

const exploring = () => S.phase === 'explore';
const cardTotal = () => Object.keys(S.config.clues || {}).length;
const roomSub = (r) => (r.zone === 'flavour' ? `Presentatie: ${r.owner}` : roomDesc(r, S.phase));

// ------------------------------------------------------------ kamerweergave
const view = new RoomView($('#room-canvas'), $('#overlay'), {
  autoZoom: true,
  onTile: (x, y) => { S.pendingInspect = null; socket.emit('move', { x, y }); },
  onFurni: (f) => clickFurni(f),
  onAvatar: (a) => showInfostand(a),
  onHover: (hit, e) => hover(hit, e),
});
const tipEl = h('div', { id: 'tip', class: 'hidden' });
document.body.append(tipEl);
function hover(hit, e) {
  let html = null;
  if (hit?.kind === 'furni') {
    const f = hit.f, m = meta(f.type);
    if (S.config.clues?.[f.key]) html = view.foundKeys.has(f.key) ? `<b>${m.name}</b> · ✅ al ${exploring() ? 'gelezen' : 'gevonden'}` : `<b>${m.name}</b> · ✨ klik om te onderzoeken`;
    else if (f.info) html = `<b>${m.name}</b> · klik om te bekijken`;
    else if (f.action === 'jukebox') html = `<b>${m.name}</b> · klik voor muziek`;
    else if (m.seat) html = `<b>${m.name}</b> · klik om te zitten`;
  } else if (hit?.kind === 'avatar') html = `<b>${hit.a.name}</b>${hit.a.team ? ` · ${TEAMS[hit.a.team].name}` : ''}`;
  else if (hit?.kind === 'door') { const acc = canEnter(hit.d.to, S.team, S.phase); html = `${acc.ok ? '🚪' : '🔒'} <b>${ROOM[hit.d.to]?.name || hit.d.label}</b>`; }
  $('#room-canvas').style.cursor = html ? 'pointer' : '';
  if (!html || !e) { tipEl.classList.add('hidden'); return; }
  tipEl.innerHTML = html; tipEl.classList.remove('hidden');
  tipEl.style.left = `${e.clientX}px`; tipEl.style.top = `${e.clientY}px`;
}
(function loop() { if (!$('#game').classList.contains('hidden')) view.render(); updateTimer(); requestAnimationFrame(loop); })();

// ------------------------------------------------------------ inchecken
let hv = null, ciLook = null, ciPrev = null;
function checkinNote() {
  const el = $('#checkin .win-body > .ci-note');
  el.dataset.game ??= el.innerHTML;
  const html = exploring() ? 'Je kunt <b>vrij rondkijken</b>: alle deuren staan open. Klik in de kamers op objecten die glinsteren om meer te leren over CCV en EKC.' : el.dataset.game;
  if (el.innerHTML !== html) el.innerHTML = html;
}
function showCheckin() {
  checkinNote();
  $('#hotelview').classList.remove('hidden');
  $('#game').classList.add('hidden');
  if (!hv) hv = new HotelView($('#hv-canvas'), $('#neon'));
  $('#ci-ico').src = icon('hotel');
  ciLook = JSON.parse(store.get('pp-look') || 'null') || randomLook();
  const paint = () => wardrobe($('#ci-wardrobe'), ciLook, () => ciPrev.refresh());
  ciPrev = ciPrev || avatarPreview($('#ci-preview'), () => ciLook);
  paint();
  $('#ci-rot').onclick = () => ciPrev.rotate();
  $('#ci-random').onclick = () => { Object.assign(ciLook, randomLook()); paint(); ciPrev.refresh(); sfx.sparkle(); };
  const id = S.identity;
  $('#ci-name').value = id ? id.name : store.get('pp-name') || '';
  $('#ci-name').readOnly = !!id;
  $('#ci-ident').classList.toggle('hidden', !id);
  if (id) {
    $('#ci-ident').innerHTML = '';
    $('#ci-ident').append(h('span', {}, '🔐 Ingelogd met Entra ID als ', h('b', {}, id.fullName), id.email ? ` (${id.email})` : ''), h('button', { class: 'btn small', type: 'button', onclick: logout }, 'Uitloggen'));
  }
  setTimeout(() => (id ? $('#ci-motto') : $('#ci-name')).focus(), 100);
}
async function logout() {
  try {
    const r = await fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' });
    const j = await r.json();
    store.set('pp-token', null);
    location.href = j.redirect || '/';
  } catch { location.href = '/'; }
}
function doCheckin() {
  const name = $('#ci-name').value.trim();
  if (name.length < 2) { $('#ci-err').textContent = 'Vul eerst je naam in (minstens 2 tekens).'; sfx.denied(); return; }
  $('#ci-err').textContent = '';
  $('#ci-go').disabled = true;
  store.set('pp-name', name); store.set('pp-look', JSON.stringify(ciLook));
  socket.emit('checkin', { name, motto: $('#ci-motto').value, look: ciLook });
}
$('#ci-go').addEventListener('click', doCheckin);
for (const id of ['#ci-name', '#ci-motto']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') doCheckin(); });

function showReveal() {
  const T = S.team ? TEAMS[S.team] : null;
  const el = $('#reveal');
  el.classList.remove('hidden');
  el.innerHTML = '';
  if (exploring()) {
    el.append(h('div', {}, h('div', { class: 'pausebox' }, 'WELKOM!', h('small', {}, 'Alle deuren staan open. Loop vrij rond en klik op objecten die glinsteren ✨ om meer te leren over CCV en EKC.')),
      h('div', { style: { textAlign: 'center', marginTop: '20px' } }, h('button', { class: 'btn gold big', onclick: closeReveal }, 'Naar de receptie ▶'))));
    return;
  }
  if (!T) {
    el.append(h('div', {}, h('div', { class: 'pausebox' }, 'WELKOM, GAST!', h('small', {}, 'Beide teams zijn vol. Je kunt rondkijken in de openbare ruimtes.')),
      h('div', { style: { textAlign: 'center', marginTop: '20px' } }, h('button', { class: 'btn gold big', onclick: closeReveal }, 'Naar de receptie ▶'))));
    return;
  }
  const O = TEAMS[otherTeam(S.team)];
  const card = h('div', { class: 'keycard', style: { '--k1': T.color, '--k2': T.dark } },
    h('div', { class: 'kc-brand' }, 'POTENTIAL PENSION', h('small', {}, 'TOEGANGSPAS')),
    h('div', { class: 'chip' }),
    h('div', { class: 'kc-access' }, h('small', {}, 'Toegang'), T.keyName),
    h('div', { class: 'kc-team' }, T.name.toUpperCase()),
    h('div', { class: 'kc-name' }, S.me.name),
    h('div', { class: 'kc-photo' }, h('img', { class: 'kc-avatar px', src: avatarDataURL(S.me.look, S.team, 2, 'wave', 1) })),
    h('div', { class: 'kc-stripe' }),
    h('div', { class: 'stamp' }, 'STORING ICT', h('small', {}, `pas opent alleen de ${T.keyName}!`)));
  const go = h('button', { class: 'btn gold big', disabled: true, onclick: closeReveal }, 'Naar de receptie ▶');
  setTimeout(() => { go.disabled = false; }, 2600);
  el.append(h('div', {}, card,
    h('p', { class: 'reveal-text', html: `Jouw missie: leer alles over <b>${T.learns}</b>${T.learnsFull ? ` (${T.learnsFull})` : ''} en beantwoord de 10 vragen in je Opdrachtenboek.<br><br>Maar… door een computerstoring bij ICT zijn de passen verwisseld! Jouw pas opent alleen de <b>${T.keyName}</b>. Daar liggen de antwoorden voor <b>${O.name}</b>. Deel wat je vindt via de <b>Buizenpost</b> en verdien zo extra punten. Samen kom je verder!` }),
    h('div', { style: { textAlign: 'center', marginTop: '18px' } }, go)));
  setTimeout(() => sfx.fanfare(), 300);
  setTimeout(() => sfx.denied(), 1650);
}
function closeReveal() { $('#reveal').classList.add('hidden'); sfx.door(); }

// ------------------------------------------------------------ spel tonen
function enterGame() {
  $('#hotelview').classList.add('hidden');
  if (hv) { hv.stop(); hv = null; }
  if (ciPrev) { ciPrev.stop(); ciPrev = null; }
  $('#game').classList.remove('hidden');
  view.meId = S.me.id; view.myTeam = S.team;
  view.resize();
  setupToolbar();
  renderHud();
}

function setupToolbar() {
  const icons = { home: 'hotel', nav: 'nav', quest: 'quest', bag: 'bag', post: 'post', wardrobe: 'wardrobe', chatlog: 'chat', help: 'help', sound: isSfx() ? 'sound' : 'mute' };
  for (const b of document.querySelectorAll('#toolbar .tb-btn')) {
    const k = b.dataset.win || b.dataset.act;
    b.querySelector('img').src = icon(icons[k]);
    b.onclick = () => {
      if (b.dataset.win) return toggleWindow(b.dataset.win);
      if (k === 'home') return navTo('lobby');
      if (k === 'sound') { setSfx(!isSfx()); b.querySelector('img').src = icon(isSfx() ? 'sound' : 'mute'); toast(isSfx() ? 'Geluid staat aan' : 'Geluid staat uit', { icon: isSfx() ? '🔊' : '🔇' }); }
    };
  }
  document.querySelector('[data-act="zin"]').onclick = () => view.setZoom(view.zoom + 1);
  document.querySelector('[data-act="zout"]').onclick = () => view.setZoom(view.zoom - 1);
  updateBadges();
}

// ------------------------------------------------------------ HUD
const GAME_WINS = ['quest', 'post']; // vensters die alleen bij het spel horen
function applyMode() {
  const ex = exploring();
  for (const w of GAME_WINS) { document.querySelector(`#toolbar [data-win="${w}"]`).classList.toggle('hidden', ex); if (ex && isOpen(w)) closeWin(w); }
  $('#chat-chan').classList.toggle('hidden', ex);
  if (ex && S.chan === 'team') setChan('room');
  $('#toolbar [data-win="bag"] .tip').textContent = ex ? 'Gelezen infokaarten' : 'Rugzak (gevonden infokaarten)';
  $('#toolbar [data-win="help"] .tip').textContent = ex ? 'Uitleg' : 'Uitleg & spelregels';
  for (const t of ['CCV', 'EKC']) $(`#sp-${t}`)?.classList.toggle('hidden', ex);
}
function renderHud() {
  const r = S.room && ROOM[S.room];
  $('#hud-room').innerHTML = '';
  if (r) $('#hud-room').append(h('div', { class: 'room-card' }, h('div', { class: 'rn' }, r.name), h('div', { class: 'ro' }, roomSub(r))));
  const top = $('#hud-top');
  if (!top.dataset.built) {
    top.dataset.built = 1;
    top.append(
      h('div', { class: 'score-pill ccv', id: 'sp-CCV' }, h('span', {}, 'CCV'), h('span', { class: 'sc' }, '0')),
      h('div', { class: 'timer', id: 'timer' }, '--:--'),
      h('div', { class: 'score-pill ekc', id: 'sp-EKC' }, h('span', { class: 'sc' }, '0'), h('span', {}, 'EKC')));
  }
  for (const t of ['CCV', 'EKC']) $(`#sp-${t}`).classList.toggle('mine', S.team === t);
  applyMode();
  updateScores();
  const pass = $('#hud-pass');
  pass.innerHTML = '';
  const T = S.team && TEAMS[S.team];
  pass.append(h('div', { class: 'pass', style: { '--k1': T ? T.color : '#888', '--k2': T ? T.dark : '#444' }, title: 'Uitleg', onclick: () => toggleWindow('help') },
    h('img', { class: 'px', src: avatarDataURL(S.me.look, S.team, 2) }),
    h('div', {}, h('div', { class: 'pt' }, exploring() ? 'BEZOEKER' : T ? T.name.toUpperCase() : 'GAST'), h('div', { class: 'pk' }, exploring() ? '🔑 Alle deuren zijn open' : T ? `🔑 Pas: ${T.keyName}` : 'Alleen openbare ruimtes'))));
}
function updateScores() {
  if (!S.teams) return;
  for (const t of ['CCV', 'EKC']) {
    const el = $(`#sp-${t} .sc`); if (!el) continue;
    const v = S.teams[t].score;
    if (S.lastScores[t] != null && S.lastScores[t] !== v) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    S.lastScores[t] = v; el.textContent = v;
  }
}
function remaining() {
  if (S.phase === 'running') return Math.max(0, S.remainingMs - (Date.now() - S.stateAt));
  return S.remainingMs;
}
function updateTimer() {
  const el = document.getElementById('timer'); if (!el) return;
  let cls = 'timer', html;
  if (exploring()) html = `${S.read.length}/${cardTotal()}<small>INFOKAARTEN GELEZEN</small>`;
  else if (S.phase === 'lobby') { cls += ' wait'; html = 'WACHT OP<br>STARTSEIN'; }
  else if (S.phase === 'countdown') { cls += ' wait'; html = 'DAAR GAAN<br>WE…'; }
  else if (S.phase === 'paused') { cls += ' wait'; html = `⏸ ${fmtTime(S.remainingMs)}<small>PAUZE</small>`; }
  else if (S.phase === 'ended') { html = `00:00<small>AFGELOPEN</small>`; }
  else {
    const ms = remaining();
    if (ms < 60_000) cls += ' warn';
    html = `${fmtTime(ms)}<small>RESTERENDE TIJD</small>`;
    const s = Math.ceil(ms / 1000);
    if (s <= 10 && s > 0 && s !== S.lastTick) { S.lastTick = s; sfx.tick(); }
  }
  if (el.className !== cls) el.className = cls;
  if (el.innerHTML !== html) el.innerHTML = html;
}

// ------------------------------------------------------------ vensters
function toggleWindow(id) {
  if (isOpen(id)) return closeWin(id);
  const right = Math.max(20, innerWidth - 560);
  const defs = {
    nav: { title: 'Navigator', icon: icon('nav', 1), width: 360, x: 14, y: 90, render: renderNav },
    quest: { title: 'Opdrachtenboek', icon: icon('quest', 1), width: 640, x: Math.max(14, innerWidth / 2 - 320), y: 80, render: renderQuest },
    bag: { title: exploring() ? 'Gelezen infokaarten' : 'Rugzak · gevonden infokaarten', icon: icon('bag', 1), width: 420, x: right, y: 90, render: renderBag },
    post: { title: 'Buizenpost · ontvangen', icon: icon('post', 1), width: 420, x: right - 30, y: 120, render: renderPost },
    wardrobe: { title: 'Kledingkast', icon: icon('wardrobe', 1), width: 430, x: 60, y: 100, render: renderWardrobe, onClose: () => wPrev?.stop() },
    chatlog: { title: 'Chatgeschiedenis', icon: icon('chat', 1), width: 380, x: 14, y: 120, render: renderChatlog },
    help: { title: exploring() ? 'Uitleg' : 'Uitleg & spelregels', icon: icon('help', 1), width: 520, x: Math.max(14, innerWidth / 2 - 260), y: 70, render: renderHelp },
  };
  openWin(id, defs[id]);
  if (id === 'post' && S.teamState) { for (const i of S.teamState.inbox) S.seenPost.add(i.qid); store.set('pp-seen', JSON.stringify([...S.seenPost])); updateBadges(); }
}

function renderNav(b) {
  const cats = ['Openbaar', 'Divisies', 'Stafonderdelen', 'CCV-vleugel', 'EKC-vleugel'];
  S.navCat = S.navCat || ROOM[S.room]?.cat || 'Openbaar';
  b.append(h('div', { class: 'nav-tabs' }, cats.map((c) => h('button', { class: c === S.navCat ? 'on' : '', onclick: () => { S.navCat = c; refreshWin('nav'); sfx.click(); } }, c))));
  const list = h('div', { class: 'nav-list' });
  for (const r of ROOMS.filter((x) => x.cat === S.navCat)) {
    const acc = canEnter(r.id, S.team, S.phase);
    const n = S.counts[r.id] || 0;
    list.append(h('button', { class: `nav-room ${r.id === S.room ? 'here' : ''} ${acc.ok ? '' : 'locked'}`, onclick: () => navTo(r.id) },
      h('div', {}, h('div', { class: 'nr' }, `${acc.ok ? '' : '🔒 '}${r.name}`), h('div', { class: 'nd' }, roomSub(r))),
      h('span', { class: `cnt ${acc.ok ? (n ? 'some' : '') : 'lock'}` }, acc.ok ? `👤 ${n}` : '✖')));
  }
  b.append(list);
  if (S.navCat === 'CCV-vleugel' || S.navCat === 'EKC-vleugel') {
    const z = S.navCat === 'CCV-vleugel' ? 'CCV' : 'EKC';
    if (exploring()) b.append(h('p', { class: 'ci-note', style: { marginTop: '10px' } }, `✨ Zoek naar glinsterende objecten: daar vind je infokaarten over ${z}.`));
    else b.append(h('p', { class: 'ci-note', style: { marginTop: '10px' } }, S.team && TEAMS[S.team].keyZone === z.toLowerCase()
      ? `✅ Jouw pas werkt hier! Zoek naar glinsterende objecten: daar liggen infokaarten voor Team ${z}.`
      : `🔒 Jouw pas werkt hier niet. Alleen Team ${otherTeam(z)} komt hier binnen… vraag hen om hulp!`));
  }
}
function navTo(id) {
  if (id === S.room) return;
  const acc = canEnter(id, S.team, S.phase);
  if (!acc.ok) { sfx.denied(); toast(acc.reason, { icon: '🔒', color: '#e8384f' }); return; }
  socket.emit('nav', { room: id });
}

function renderQuest(b) {
  const ts = S.teamState;
  if (!S.team || !ts) { b.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, '🧳'), 'Als gast heb je geen opdrachten. Kijk lekker rond!')); return; }
  const qs = ts.questions;
  const done = qs.filter((q) => q.status === 'goed').length;
  b.append(h('div', { class: 'qsummary' }, `${TEAMS[S.team].name}: ${done} van ${qs.length} vragen goed · leer alles over ${TEAMS[S.team].learns}`));
  b.append(h('div', { class: 'progress' }, h('div', { style: { width: `${(done / qs.length) * 100}%` } })));
  const q = qs[Math.min(S.selQ, qs.length - 1)];
  const list = h('div', { class: 'qlist' }, qs.map((x, i) => h('button', { class: `qitem ${x.status} ${i === S.selQ ? 'on' : ''}`, onclick: () => { S.selQ = i; refreshWin('quest'); sfx.click(); } },
    h('span', { class: 'qn' }, x.status === 'goed' ? '✓' : x.nr), `Vraag ${x.nr}`, x.hasTip && x.status !== 'goed' ? h('span', { class: 'tipicon', title: 'Tip ontvangen' }, '📬') : null)));
  const det = h('div', { class: 'qdetail' }, h('h3', {}, `VRAAG ${q.nr}`), h('div', { class: 'qtext' }, q.vraag));
  const tip = ts.inbox.find((i) => i.qid === q.id);
  if (q.status === 'goed') {
    det.append(h('div', { class: 'qstatus goed' }, h('b', {}, `✅ Goed beantwoord door ${q.by}!`), q.given ? h('div', {}, `Antwoord: ${q.type === 'keuze' ? `${q.given}) ${q.opties?.['ABCD'.indexOf(q.given)] || ''}` : q.given}`) : null, q.uitleg ? h('div', { style: { marginTop: '6px' } }, q.uitleg) : null));
  } else {
    const blocked = q.status === 'cooldown' || S.phase !== 'running';
    if (q.type === 'keuze') {
      det.append(h('div', { class: 'qopts' }, (q.opties || []).map((o, i) => h('button', { class: 'qopt', disabled: blocked, onclick: () => sendAnswer(q, 'ABCD'[i]) }, h('span', { class: 'l' }, 'ABCD'[i]), o))));
    } else {
      const inp = h('input', { placeholder: 'Typ je antwoord…', disabled: blocked, onkeydown: (e) => { if (e.key === 'Enter') sendAnswer(q, inp.value); } });
      det.append(h('div', { class: 'qopen' }, inp, h('button', { class: 'btn green', disabled: blocked, onclick: () => sendAnswer(q, inp.value) }, 'Check')));
      setTimeout(() => !blocked && inp.focus(), 30);
    }
    if (q.status === 'cooldown') {
      const left = Math.max(0, Math.ceil((q.cooldownUntil - (ts.serverNow + (Date.now() - ts.receivedAt))) / 1000));
      det.append(h('div', { class: 'qstatus cool' }, `❌ Helaas, dat was fout. Deze vraag is nog ${left} seconden geblokkeerd.`));
    }
    if (S.phase === 'lobby' || S.phase === 'countdown') det.append(h('div', { class: 'qstatus tip' }, '⏳ Je kunt antwoorden zodra het spel begint.'));
    if (tip) det.append(h('div', { class: 'qstatus tip' }, `📬 ${tip.from} (${TEAMS[otherTeam(S.team)].name}) stuurde een infokaart bij deze vraag! Een goed antwoord is nu +${S.config.punten.goed} waard. `, h('button', { class: 'btn small gold', onclick: () => showCard({ kind: 'clue', received: true, nr: tip.nr, forTeam: S.team, card: tip.card, by: tip.from }) }, 'Bekijk')));
    else det.append(h('div', { class: 'ci-note', style: { marginTop: '12px' } }, `💡 Het antwoord ligt ergens in de ${S.team}-vleugel. Alleen ${TEAMS[otherTeam(S.team)].name} kan daar naar binnen: vraag hen om de infokaart via de Buizenpost. Met infokaart is een goed antwoord +${S.config.punten.goed} waard, zonder +${S.config.punten.goedZonderKaart ?? S.config.punten.goed}.`));
  }
  b.append(h('div', { class: 'qwrap' }, list, det));
}
function sendAnswer(q, value) {
  if (!String(value || '').trim()) return;
  socket.emit('answer', { qid: q.id, value });
}

function renderRead(b) {
  if (!S.read.length) {
    b.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, '🔎'), 'Nog niets gelezen. Klik in de CCV- en EKC-kamers op objecten die glinsteren; alles wat je opent kun je hier teruglezen.'));
    return;
  }
  b.append(h('p', { class: 'ci-note', style: { marginTop: 0 } }, `Je hebt ${S.read.length} van de ${cardTotal()} infokaarten gelezen.`));
  for (const t of ['CCV', 'EKC']) {
    const cards = S.read.filter((c) => c.over === t);
    if (cards.length) b.append(h('div', { class: 'cards', style: { marginBottom: '10px' } }, cards.map((c) => h('div', { class: 'icard', style: { '--tc': TEAMS[t].color } },
      h('div', { class: 'ih' }, h('span', {}, c.card.titel), h('span', {}, t)),
      h('div', { class: 'ib' }, c.card.tekst)))));
  }
}
function renderBag(b) {
  if (exploring()) return renderRead(b);
  const ts = S.teamState;
  if (!S.team || !ts) { b.append(h('div', { class: 'empty' }, 'Als gast kun je geen infokaarten verzamelen.')); return; }
  const O = TEAMS[otherTeam(S.team)];
  if (!ts.found.length) {
    b.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, '🎒'), `Nog leeg! Ga naar de ${TEAMS[S.team].keyName} en klik op glinsterende objecten.`, h('br'), h('br'), `De infokaarten die je vindt helpen ${O.name}. Stuur ze door via de Buizenpost voor +${S.config.punten.delen} punten!`));
    return;
  }
  const cards = h('div', { class: 'cards' });
  for (const c of [...ts.found].sort((a, z) => a.nr - z.nr)) {
    cards.append(h('div', { class: 'icard', style: { '--tc': TEAMS[c.forTeam].color } },
      h('div', { class: 'ih' }, h('span', {}, c.card.titel), h('span', {}, `${c.forTeam}-VRAAG ${c.nr}`)),
      h('div', { class: 'ib' }, c.card.tekst),
      h('div', { class: 'if' }, `🔎 ${c.by}`, c.solved ? h('span', {}, `· ✅ opgelost door ${O.name}`) : null,
        c.shared ? h('span', { class: 'btn small', style: { marginLeft: 'auto' } }, '✓ Verstuurd') : h('button', { class: 'btn small gold', disabled: S.phase !== 'running', onclick: () => share(c.qid) }, `📮 Verstuur (+${S.config.punten.delen})`))));
  }
  b.append(h('p', { class: 'ci-note', style: { marginTop: 0 } }, `Deze kaarten bevatten antwoorden voor ${O.name}.`), cards);
}
function share(qid) { socket.emit('share', { qid }); sfx.post(); }

function renderPost(b) {
  const ts = S.teamState;
  if (!S.team || !ts) { b.append(h('div', { class: 'empty' }, 'Geen post voor gasten.')); return; }
  if (!ts.inbox.length) { b.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, '📭'), `Nog geen post. ${TEAMS[otherTeam(S.team)].name} kan infokaarten uit de ${S.team}-vleugel naar jullie sturen.`)); return; }
  const cards = h('div', { class: 'cards' });
  for (const c of ts.inbox) {
    cards.append(h('div', { class: 'icard', style: { '--tc': TEAMS[S.team].color } },
      h('div', { class: 'ih' }, h('span', {}, c.card.titel), h('span', {}, `VRAAG ${c.nr}`)),
      h('div', { class: 'ib' }, c.card.tekst),
      h('div', { class: 'if' }, `📮 van ${c.from}`, c.solved ? h('span', {}, '· ✅ beantwoord') : h('button', { class: 'btn small green', onclick: () => { S.selQ = c.nr - 1; if (!isOpen('quest')) toggleWindow('quest'); else refreshWin('quest'); } }, `Naar vraag ${c.nr} ▶`))));
  }
  b.append(cards);
}

let wPrev = null;
function renderWardrobe(b) {
  const look = { ...S.me.look };
  const img = h('img', { class: 'px' });
  const stage = h('div', { class: 'avatar-stage' }, img);
  wPrev?.stop();
  wPrev = avatarPreview(img, () => look, () => S.team);
  const wd = h('div', { class: 'wardrobe' });
  wardrobe(wd, look, () => wPrev.refresh());
  const motto = h('input', { value: S.me.motto || '', maxlength: 40, placeholder: 'Jouw motto' });
  b.append(h('div', { class: 'ci-row' }, h('div', {}, stage, h('button', { class: 'btn small', style: { width: '100%', marginTop: '8px' }, onclick: () => wPrev.rotate() }, '↻ Draai')), wd),
    h('div', { class: 'field', style: { marginTop: '10px' } }, h('label', {}, 'Motto'), motto),
    h('div', { style: { marginTop: '10px', display: 'flex', gap: '8px' } },
      h('button', { class: 'btn green', onclick: () => { S.me.look = look; S.me.motto = motto.value; store.set('pp-look', JSON.stringify(look)); socket.emit('look', { look, motto: motto.value }); toast('Nieuwe look opgeslagen!', { icon: '👕' }); renderHud(); closeWin('wardrobe'); } }, 'Opslaan'),
      h('button', { class: 'btn', onclick: () => { Object.assign(look, randomLook()); wardrobe(wd, look, () => wPrev.refresh()); wPrev.refresh(); } }, '🎲 Verras me')));
}

function renderChatlog(b) {
  if (!S.chatLog.length) { b.append(h('div', { class: 'empty' }, 'Nog niets gezegd. Typ iets in de chatbalk!')); return; }
  b.append(h('div', { class: 'chatlog' }, S.chatLog.slice(-120).map((m) => h('div', { class: `cl ${m.channel === 'team' ? 'team' : ''}` },
    h('time', {}, new Date(m.ts).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })),
    m.channel === 'team' ? '📻 ' : '', h('b', {}, `${m.name}: `), m.text))));
  setTimeout(() => { const w = b; w.scrollTop = w.scrollHeight; }, 0);
}

function renderHelp(b) {
  const p = S.config.punten || {};
  const T = S.team && TEAMS[S.team], O = S.team && TEAMS[otherTeam(S.team)];
  const ex = exploring();
  b.append(h('div', { class: 'help' }, ex ? [
    h('h4', {}, '🚶 Vrij rondkijken'),
    h('p', {}, 'Alle deuren staan open. Loop rond op je eigen tempo en ontdek wat CCV en EKC doen.'),
    h('h4', {}, '🔎 Infokaarten lezen'),
    h('p', {}, 'Objecten die glinsteren ✨ bevatten een infokaart. Klik erop: je avatar loopt ernaartoe en de kaart gaat open. Een groen vinkje betekent dat je die kaart al hebt gelezen. Onder "Gelezen infokaarten" in de balk lees je alles terug.'),
  ] : [
    h('h4', {}, '🎯 Het doel'),
    h('p', {}, T ? `Jij zit in ${T.name}. Jullie beantwoorden ${S.config.counts?.[S.team] || 10} vragen over ${T.learns}${T.learnsFull ? ` (${T.learnsFull})` : ''}. Het team met de meeste punten na ${Math.round((S.config.durationMs || 900000) / 60000)} minuten wint.` : 'Je bent gast: je kunt rondkijken, maar niet meespelen.'),
    h('h4', {}, '🔑 Het probleem'),
    h('p', {}, T ? `Door een computerstoring bij ICT zijn de toegangspassen verwisseld. Jouw pas opent alleen de ${T.keyName}. Daar liggen de infokaarten die ${O.name} nodig heeft – en zij hebben de jouwe.` : 'De passen van EKC en CCV zijn verwisseld. Oeps.'),
    h('h4', {}, '🔎 Infokaarten zoeken'),
    h('p', {}, 'Objecten die glinsteren ✨ bevatten informatie. Klik erop: je avatar loopt ernaartoe en de infokaart komt in de Rugzak van je hele team. Een groen vinkje betekent: al gevonden door jullie team.'),
    h('h4', {}, '📮 Delen via de Buizenpost'),
    h('p', {}, 'Stuur infokaarten uit je Rugzak naar het andere team. Natuurlijk mag je ook gewoon roepen – jullie zitten in dezelfde ruimte – maar via de Buizenpost verdienen beide teams meer punten: de delers krijgen punten voor het versturen, en het andere team krijgt de volle punten voor die vraag.'),
    h('div', { class: 'pts-table' },
      h('span', {}, 'Goed antwoord, met infokaart via de Buizenpost'), h('b', {}, `+${p.goed}`),
      h('span', {}, 'Goed antwoord, zonder infokaart'), h('b', {}, `+${p.goedZonderKaart ?? p.goed}`),
      h('span', {}, 'Fout antwoord (en de vraag is even geblokkeerd)'), h('b', {}, `${p.fout} · ${p.foutPauzeSeconden}s`),
      h('span', {}, 'Infokaart delen via Buizenpost'), h('b', {}, `+${p.delen}`),
      h('span', {}, 'Assist: het andere team beantwoordt jouw gedeelde vraag goed'), h('b', {}, `+${p.assist}`)),
  ],
    h('h4', {}, '🕹 Besturing'),
    h('ul', {},
      h('li', {}, 'Klik op de vloer om te lopen, of gebruik de ', h('kbd', {}, '←↑→↓'), ' pijltjestoetsen.'),
      h('li', {}, 'Sleep om de camera te verplaatsen, scroll of gebruik +/− om te zoomen.'),
      h('li', {}, h('kbd', {}, 'Enter'), ' om te chatten. ', h('kbd', {}, 'o/'), ' = zwaaien, ', h('kbd', {}, '/dans'), ', ', h('kbd', {}, '/zit'), '.'),
      ex ? null : h('li', {}, 'Wissel de chat naar 📻 Portofoon om alleen met je eigen team te praten.'),
      h('li', {}, 'Klik op een andere speler om zijn of haar profiel te zien.'),
      h('li', {}, ex ? 'De Navigator brengt je snel naar elke kamer.' : 'De Navigator brengt je snel naar elke kamer waar je pas werkt.')),
    h('div', { style: { marginTop: '14px', display: 'flex', gap: '8px', justifyContent: 'flex-end' } },
      S.identity ? h('button', { class: 'btn small', onclick: logout }, 'Uitloggen') : null,
      h('button', { class: 'btn small red', onclick: () => { if (confirm(`Weet je zeker dat je wilt uitchecken?${exploring() ? '' : ' Je verlaat het spel.'}`)) { socket.emit('checkout'); store.set('pp-token', null); setTimeout(() => (S.identity ? logout() : location.reload()), 150); } } }, 'Uitchecken'))));
}

function updateBadges() {
  const ts = S.teamState;
  const set = (win, n) => {
    const b = document.querySelector(`[data-win="${win}"]`); if (!b) return;
    let el = b.querySelector('.badge');
    if (!n) { el?.remove(); return; }
    if (!el) { el = h('span', { class: 'badge' }); b.append(el); }
    if (el.textContent !== String(n)) { el.textContent = n; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  };
  set('bag', ts ? ts.found.filter((f) => !f.shared).length : 0);
  set('post', ts ? ts.inbox.filter((i) => !S.seenPost.has(i.qid)).length : 0);
  set('quest', ts && S.phase === 'running' ? ts.questions.filter((q) => q.status !== 'goed').length : 0);
}

// ------------------------------------------------------------ meubels & infostand
function clickFurni(f) {
  const m = meta(f.type);
  if (f.action === 'jukebox') {
    setMusic(!isMusic());
    toast(isMusic() ? '♫ De jukebox speelt "Lobby Lounge"' : 'De jukebox is stil', { icon: '🎵' });
  }
  const isClue = !!S.config.clues[f.key];
  if (!isClue && !f.info) {
    if (!m.wall && f.action !== 'jukebox') { const t = standTile(f); if (t) socket.emit('move', t); }
    return;
  }
  const t = standTile(f);
  if (!t) return;
  if (S.myPos && t.x === S.myPos.x && t.y === S.myPos.y) return socket.emit('inspect', { key: f.key });
  if (S.myPos && isNear(S.myPos, f)) return socket.emit('inspect', { key: f.key });
  S.pendingInspect = { key: f.key, x: t.x, y: t.y };
  socket.emit('move', t);
}
function isNear(p, f) {
  const m = meta(f.type);
  if (m.wall) {
    const t0 = Math.floor(f.t) - 1, t1 = Math.ceil(f.t + m.len);
    return f.wall === 'R' ? p.y <= 2 && p.x >= t0 && p.x <= t1 : p.x <= 2 && p.y >= t0 && p.y <= t1;
  }
  const fp = footprint(f);
  const dx = p.x < f.x ? f.x - p.x : p.x > f.x + fp.w - 1 ? p.x - (f.x + fp.w - 1) : 0;
  const dy = p.y < f.y ? f.y - p.y : p.y > f.y + fp.d - 1 ? p.y - (f.y + fp.d - 1) : 0;
  return Math.max(dx, dy) <= 1;
}
function standTile(f) {
  const r = ROOM[S.room]; const m = meta(f.type);
  const cands = [];
  if (m.wall) {
    const a = Math.floor(f.t), b = Math.ceil(f.t + m.len) - 1;
    for (let u = a; u <= b; u++) for (let d = 0; d <= 1; d++) cands.push(f.wall === 'R' ? { x: u, y: d } : { x: d, y: u });
  } else {
    const fp = footprint(f);
    for (let x = f.x - 1; x <= f.x + fp.w; x++) for (let y = f.y - 1; y <= f.y + fp.d; y++) {
      if (x >= f.x && x < f.x + fp.w && y >= f.y && y < f.y + fp.d) continue;
      cands.push({ x, y });
    }
  }
  const doorSet = new Set(r.doors.map((d) => `${d.tile.x},${d.tile.y}`));
  const ok = cands.filter((c) => view.walkable(c.x, c.y) && !doorSet.has(`${c.x},${c.y}`) && !isSeat(c));
  if (!ok.length) return null;
  const me = S.myPos || { x: 0, y: 0 };
  ok.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
  return ok[0];
}
function isSeat(c) {
  return ROOM[S.room].furni.some((f) => { const m = meta(f.type); if (!m.seat) return false; const fp = footprint(f); return c.x >= f.x && c.x < f.x + fp.w && c.y >= f.y && c.y < f.y + fp.d; });
}

function showInfostand(a) {
  const el = $('#infostand');
  el.classList.remove('hidden'); el.innerHTML = '';
  const self = a.id === S.me.id;
  el.append(h('div', { class: 'istand' },
    h('button', { class: 'x', onclick: () => el.classList.add('hidden') }, 'x'),
    h('div', { class: 'row' }, h('img', { class: 'px', src: avatarDataURL(a.look || {}, a.team, 2, 'stand', 0, a.kind) }),
      h('div', {}, h('div', { class: 'in' }, a.name), a.team ? h('span', { class: 'team-chip', style: { '--tc': TEAMS[a.team].color } }, TEAMS[a.team].name) : h('span', { class: 'team-chip', style: { '--tc': a.bot ? '#a87a2a' : '#777' } }, a.bot ? 'Personeel' : exploring() ? 'Bezoeker' : 'Gast'))),
    h('div', { class: 'im' }, a.motto ? `"${a.motto}"` : ''),
    self ? h('div', { class: 'acts' },
      h('button', { class: 'btn small', onclick: () => socket.emit('action', { type: 'wave' }) }, '👋 Zwaai'),
      h('button', { class: 'btn small', onclick: () => socket.emit('action', { type: 'dance' }) }, '🕺 Dans'),
      h('button', { class: 'btn small', onclick: () => socket.emit('action', { type: 'sit' }) }, '🪑 Zit'),
      h('button', { class: 'btn small', onclick: () => toggleWindow('wardrobe') }, '👕 Kleding'))
      : h('div', { class: 'acts' }, h('button', { class: 'btn small', onclick: () => socket.emit('action', { type: 'wave' }) }, '👋 Zwaai terug'))));
}

// ------------------------------------------------------------ kaart-modal
function showCard(c) {
  const m = $('#modal');
  m.classList.remove('hidden'); m.innerHTML = '';
  const close = () => { m.classList.add('hidden'); m.innerHTML = ''; };
  m.onclick = (e) => { if (e.target === m) close(); };
  if (c.kind === 'alert') {
    m.append(h('div', { class: 'postcard alert' }, h('div', { class: 'ph' }, h('div', { class: 'k' }, 'HOTEL ALERT'), h('h2', {}, c.from || 'Bericht van de directie')), h('div', { class: 'pb' }, c.text), h('div', { class: 'pf' }, h('button', { class: 'btn gold', onclick: close }, 'Begrepen!'))));
    return;
  }
  if (c.kind === 'explore') {
    m.append(h('div', { class: 'postcard', style: { '--tc': TEAMS[c.over].color } },
      h('div', { class: 'ph' }, h('div', { class: 'k' }, `INFOKAART · ${c.over}`), h('h2', {}, c.card.titel)),
      h('div', { class: 'pb' }, c.card.tekst),
      h('div', { class: 'pf' }, h('button', { class: 'btn', onclick: close }, 'Sluiten'))));
    sfx.pop();
    return;
  }
  if (c.kind === 'clue') {
    const T = TEAMS[c.forTeam];
    const mineToShare = S.team && c.forTeam !== S.team && !c.received;
    const found = S.teamState?.found.find((x) => x.qid === c.qid);
    const shared = found?.shared || c.shared;
    const btns = [];
    if (mineToShare && !shared && S.phase === 'running') btns.push(h('button', { class: 'btn gold', onclick: () => { share(c.qid); close(); } }, `📮 Stuur naar ${T.name} (+${S.config.punten.delen})`));
    if (mineToShare && shared) btns.push(h('span', { class: 'btn small' }, '✓ Al verstuurd via Buizenpost'));
    if (c.received) btns.push(h('button', { class: 'btn green', onclick: () => { close(); S.selQ = c.nr - 1; if (!isOpen('quest')) toggleWindow('quest'); else refreshWin('quest'); } }, `Naar vraag ${c.nr} ▶`));
    btns.push(h('button', { class: 'btn', onclick: close }, mineToShare ? 'In de rugzak' : 'Sluiten'));
    m.append(h('div', { class: 'postcard', style: { '--tc': T.color } },
      h('div', { class: 'ph' }, h('div', { class: 'k' }, `INFOKAART · VOOR ${T.name.toUpperCase()}${c.showNr !== false ? ` · VRAAG ${c.nr}` : ''}`), h('h2', {}, c.card.titel), c.first ? h('span', { class: 'firstfind' }, '★ NIEUW GEVONDEN!') : null),
      h('div', { class: 'pb' }, c.card.tekst),
      h('div', { class: 'pmeta' }, c.received ? `📮 Ontvangen van ${c.by}` : `🔎 Gevonden door ${c.by}`),
      h('div', { class: 'pf' }, btns)));
    if (c.first) { sfx.find(); confetti(1800, 50); } else sfx.pop();
    return;
  }
  m.append(h('div', { class: 'postcard', style: { '--tc': '#574a8f' } },
    h('div', { class: 'ph' }, h('div', { class: 'k' }, 'INFORMATIE'), h('h2', {}, c.titel)),
    h('div', { class: 'pb' }, c.tekst),
    h('div', { class: 'pf' }, h('button', { class: 'btn', onclick: close }, 'Sluiten'))));
  sfx.pop();
}

// ------------------------------------------------------------ overlays
function bigText(text, cls = '') {
  const el = $('#bigover');
  el.classList.remove('hidden'); el.innerHTML = '';
  el.append(h('div', { class: `count ${cls}` }, text));
}
function countdown() {
  [3, 2, 1].forEach((n, i) => setTimeout(() => { bigText(String(n)); sfx.beep(); }, i * 1150));
}
function pauseOverlay(on) {
  const el = $('#bigover');
  if (on) { el.classList.remove('hidden'); el.innerHTML = ''; el.append(h('div', { class: 'pausebox' }, '⏸ PAUZE', h('small', {}, 'De directie heeft het spel even stilgezet. Kijk naar het grote scherm!'))); }
  else if (el.querySelector('.pausebox')) el.classList.add('hidden');
}
function endOverlay(d) {
  const el = $('#endover');
  el.classList.remove('hidden'); el.innerHTML = '';
  const st = S.teams || {};
  const box = (t) => h('div', { class: `endteam ${t.toLowerCase()} ${d.winner === t ? 'win' : ''}` },
    h('div', { class: 'en' }, TEAMS[t].name), h('div', { class: 'es' }, d.scores[t]),
    h('div', { class: 'ed' }, `${st[t]?.answered ?? '?'}/${st[t]?.total ?? 10} goed · ${st[t]?.shared ?? 0} kaarten gedeeld`));
  el.append(h('div', { class: 'endbox' },
    h('h1', {}, d.reason === 'tijd' ? '⏰ DE TIJD IS OM!' : d.reason === 'alles' ? '🎉 ALLES BEANTWOORD!' : '🏁 EINDE SPEL'),
    h('p', { style: { fontSize: '20px' } }, d.winner ? `${TEAMS[d.winner].name} wint het Potential Pension!` : 'Gelijkspel! Samen sterk.'),
    h('div', { class: 'endteams' }, box('CCV'), box('EKC')),
    h('p', {}, 'Bedankt voor het spelen! Iedereen is terug in de receptie voor de afterparty. 🪩'),
    h('button', { class: 'btn gold big', onclick: () => { el.classList.add('hidden'); } }, 'Naar de afterparty 🪩')));
  confetti(7000, 220); sfx.fanfare();
}

// ------------------------------------------------------------ ticker
const tickQ = [];
function ticker(item) { item.at = Date.now(); tickQ.push(item); if (tickQ.length > 5) tickQ.shift(); if (!$('#ticker').children.length) nextTick(); }
function nextTick() {
  let it = tickQ.shift();
  while (it && Date.now() - it.at > 25000) it = tickQ.shift();
  if (!it) return;
  const el = h('div', { class: 'tk' }, `${it.icon} `, it.text);
  $('#ticker').append(el);
  const w = el.offsetWidth + innerWidth;
  el.style.animationDuration = `${w / (tickQ.length > 1 ? 260 : 170)}s`;
  el.addEventListener('animationend', () => { el.remove(); nextTick(); });
}

// ------------------------------------------------------------ chat
$('#chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const i = $('#chat-input'); const text = i.value.trim();
  if (!text) { i.blur(); return; }
  socket.emit('chat', { text, channel: S.chan });
  i.value = '';
});
$('#chat-chan').addEventListener('click', () => {
  if (!S.team) return toast('Gasten hebben geen portofoon.', { icon: '📻' });
  setChan(S.chan === 'room' ? 'team' : 'room');
  $('#chat-input').focus();
});
function setChan(chan) {
  S.chan = chan;
  const b = $('#chat-chan');
  b.textContent = S.chan === 'team' ? '📻 Portofoon' : '💬 Kamer';
  b.className = `btn small ${S.chan === 'team' ? 'gold' : ''}`;
  $('#chat-input').placeholder = S.chan === 'team' ? `Alleen ${TEAMS[S.team].name} hoort dit…` : 'Klik hier om te chatten… (o/ = zwaaien, /dans)';
}

// ------------------------------------------------------------ toetsenbord
let lastKeyMove = 0;
addEventListener('keydown', (e) => {
  if ($('#game').classList.contains('hidden')) return;
  const inInput = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
  if (e.key === 'Escape') {
    if (!$('#modal').classList.contains('hidden')) { $('#modal').classList.add('hidden'); return; }
    if (!$('#infostand').classList.contains('hidden')) { $('#infostand').classList.add('hidden'); return; }
    if (inInput) { document.activeElement.blur(); return; }
    closeTopWin(); return;
  }
  if (inInput) return;
  const dirs = { ArrowUp: [-1, -1], ArrowDown: [1, 1], ArrowLeft: [-1, 1], ArrowRight: [1, -1] };
  if (dirs[e.key] && S.myPos) {
    e.preventDefault();
    if (performance.now() - lastKeyMove < 300) return;
    lastKeyMove = performance.now();
    const [dx, dy] = dirs[e.key];
    const tries = [[dx, dy], [dx, 0], [0, dy]];
    for (const [a, b] of tries) {
      const x = S.myPos.x + a, y = S.myPos.y + b;
      if (view.walkable(x, y)) { socket.emit('move', { x, y }); break; }
    }
    return;
  }
  if (e.key === 'Enter') { e.preventDefault(); $('#chat-input').focus(); return; }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && $('#modal').classList.contains('hidden')) $('#chat-input').focus();
});

// ------------------------------------------------------------ socket
socket.on('connect', () => socket.emit('hello', { token: store.get('pp-token') }));
socket.on('connect_error', (err) => {
  // Sessie verlopen of nooit ingelogd (AUTH_MODE=oidc): terug naar de Entra-login
  if (err?.message === 'unauthorized') location.href = `/auth/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`;
});
socket.on('disconnect', () => toast('Verbinding verbroken… opnieuw verbinden', { icon: '📡', color: '#e8384f' }));

socket.on('welcome', (d) => {
  S.config = d.config || S.config;
  S.identity = d.identity || null;
  applyState(d.state);
  if (d.needCheckin) { showCheckin(); return; }
  S.me = d.me; S.team = d.me.team;
  if (!S.team) { S.teamState = null; view.foundKeys = new Set(); } // 'team' of 'explore' volgt direct hierna
  store.set('pp-token', d.me.token);
  view.clueKeys = new Set(Object.keys(S.config.clues || {}));
  enterGame();
  if (S.revealPending) { S.revealPending = false; showReveal(); }
  ['quest', 'bag', 'post', 'nav', 'help'].forEach((w) => isOpen(w) && refreshWin(w));
});
socket.on('checkin:ok', ({ token }) => { store.set('pp-token', token); S.revealPending = true; $('#ci-go').disabled = false; });
socket.on('checkin:error', ({ text }) => { $('#ci-err').textContent = text; $('#ci-go').disabled = false; sfx.denied(); });

function applyState(st) {
  if (!st) return;
  const prev = S.phase;
  S.phase = st.phase; S.remainingMs = st.remainingMs; S.stateAt = Date.now();
  S.teams = st.teams; S.counts = st.counts || {};
  view.phase = st.phase;
  if (prev !== st.phase) checkinNote();
  if (prev !== st.phase && S.me) onPhase(prev, st.phase);
  updateScores();
  if (isOpen('nav')) refreshWin('nav');
}
socket.on('state', (st) => { applyState(st); updateBadges(); });

function onPhase(prev, now) {
  if (now === 'paused') pauseOverlay(true);
  if (prev === 'paused' && now === 'running') { pauseOverlay(false); toast('Het spel gaat weer verder!', { icon: '▶' }); }
  if (now === 'explore' || prev === 'explore') {
    // vensters en kaarten van de vorige modus horen hier niet meer thuis
    ['bag', 'help'].forEach((w) => isOpen(w) && closeWin(w));
    if (!$('#modal .postcard.alert')) $('#modal').classList.add('hidden'); // berichten van de directie laten staan
    $('#reveal').classList.add('hidden');
    tickQ.length = 0; $('#ticker').innerHTML = '';
    toast(now === 'explore' ? 'Alle deuren staan open. Kijk vrij rond!' : 'Het vrij rondkijken is afgelopen.', { icon: now === 'explore' ? '🚶' : '🛎' });
  }
  if (now === 'lobby' || now === 'explore') { $('#endover').classList.add('hidden'); $('#bigover').classList.add('hidden'); view.disco = false; }
  if (now === 'ended') view.disco = S.room === 'lobby';
  ['quest', 'bag', 'nav'].forEach((w) => isOpen(w) && refreshWin(w));
  renderHud();
}

socket.on('room:enter', ({ room, players }) => {
  S.room = room;
  view.setRoom(ROOM[room], players);
  view.disco = S.phase === 'ended' && room === 'lobby';
  const me = players.find((p) => p.id === S.me?.id);
  if (me) S.myPos = { x: me.x, y: me.y };
  S.pendingInspect = null;
  $('#fade').classList.remove('on');
  $('#infostand').classList.add('hidden');
  renderHud();
  if (isOpen('nav')) refreshWin('nav');
});
socket.on('p:join', (p) => view.addPlayer(p));
socket.on('p:leave', ({ id }) => view.removePlayer(id));
socket.on('p:move', (m) => {
  view.movePlayer(m);
  if (m.id === S.me?.id) {
    S.myPos = { x: m.x, y: m.y };
    const pi = S.pendingInspect;
    if (pi && pi.x === m.x && pi.y === m.y) { S.pendingInspect = null; setTimeout(() => socket.emit('inspect', { key: pi.key }), 120); }
  }
});
socket.on('p:upd', (u) => view.updPlayer(u));
socket.on('door', () => { sfx.door(); $('#fade').classList.add('on'); setTimeout(() => $('#fade').classList.remove('on'), 1500); });
socket.on('denied', ({ door, text }) => { sfx.denied(); if (door) view.flashDoor(door); toast(text, { icon: '🔒', color: '#e8384f' }); });

socket.on('chat', (m) => {
  S.chatLog.push(m); if (S.chatLog.length > 300) S.chatLog.shift();
  if (m.channel === 'team' || m.room === S.room) { view.bubble(m); sfx.blip(); }
  if (isOpen('chatlog')) refreshWin('chatlog');
});

socket.on('team', (ts) => {
  ts.receivedAt = Date.now();
  const prevFound = S.teamState ? S.teamState.found.length : 0;
  S.teamState = ts;
  view.foundKeys = keysOf(new Set(ts.found.map((f) => f.qid)));
  ['quest', 'bag', 'post'].forEach((w) => isOpen(w) && refreshWin(w));
  updateBadges();
  if (prevFound && ts.found.length > prevFound) sfx.sparkle();
});
const keysOf = (qids) => new Set(Object.entries(S.config.clues || {}).filter(([, q]) => qids.has(q)).map(([k]) => k));
socket.on('explore', ({ read }) => {
  S.read = read;
  view.foundKeys = keysOf(new Set(read.map((c) => c.qid)));
  if (isOpen('bag')) refreshWin('bag');
  updateBadges();
});
socket.on('card', (c) => showCard(c));
socket.on('toast', (t) => { toast(t.text, { icon: t.icon, color: t.team ? TEAMS[t.team].color : undefined, points: t.points }); sfx.pop(); });
socket.on('post', (p) => {
  sfx.post();
  toast(`Buizenpost! ${p.from} stuurde jullie een infokaart voor vraag ${p.nr}.`, { icon: '📬', color: TEAMS[p.fromTeam].color });
  const b = document.querySelector('[data-win="post"]'); b?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 600, iterations: 2 });
});
socket.on('answer:result', (r) => {
  if (r.already) return;
  if (r.ok) { sfx.correct(); toast(`Vraag ${r.qid.split('-')[1]} goed! (${r.by})${r.metKaart === false ? ' · zonder infokaart, dus halve punten' : ''}`, { icon: '✅', color: '#3fbf5a', points: r.points }); confetti(1600, 60); }
  else if (r.cooldown || r.text) { sfx.denied(); toast(r.text, { icon: '⏳' }); }
  else { sfx.wrong(); toast(`Helaas, vraag ${r.qid.split('-')[1]} is fout (${r.by}). Even geblokkeerd.`, { icon: '❌', color: '#e8384f', points: r.points }); }
});
socket.on('ticker', (it) => ticker(it));
socket.on('alert', (a) => { sfx.alarm(); showCard({ kind: 'alert', ...a }); });
socket.on('fx', (fx) => {
  if (fx.type === 'countdown') countdown(fx.until);
  if (fx.type === 'go') { bigText('OPEN!', 'go'); sfx.go(); setTimeout(() => $('#bigover').classList.add('hidden'), 1100); toast('De deuren zijn open! Op ontdekkingstocht!', { icon: '🔑' }); }
  if (fx.type === 'end') endOverlay(fx);
  if (fx.type === 'reset') { $('#endover').classList.add('hidden'); $('#bigover').classList.add('hidden'); toast(exploring() ? 'De directie heeft de leesvoortgang gewist.' : 'Het spel is gereset door de directie.', { icon: '🔄' }); }
});
socket.on('kicked', ({ text }) => {
  store.set('pp-token', null);
  showCard({ kind: 'alert', from: 'Uitgecheckt', text });
  setTimeout(() => location.reload(), 3500);
});
socket.on('teamchange', ({ team }) => {
  S.team = team ? team.id : null; S.me.team = S.team; view.myTeam = S.team;
  toast(team ? `Je bent verplaatst naar ${team.name}!` : 'Je bent nu gast.', { icon: '🔁', color: team?.color });
  renderHud(); updateBadges();
});

// startscherm alvast klaarzetten als we nog niet verbonden zijn
setTimeout(() => { if (!S.me && $('#hotelview').classList.contains('hidden')) showCheckin(); }, 1500);

// Debug-haakje voor tests: open het spel met ?debug
if (location.search.includes('debug')) window.__pp = { socket, S, view, clickFurni, toggleWindow, navTo };
