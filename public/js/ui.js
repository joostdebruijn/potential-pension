// Kleine UI-hulpjes: DOM-builder, vensters, toasts, garderobe, confetti.
import { LOOK_OPTIONS, randomLook } from '/shared/looks.js';
import { avatarDataURL } from './avatar.js';
import { sfx } from './audio.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    // CSS-variabelen (--naam) kunnen niet via Object.assign, alleen via setProperty
    else if (k === 'style' && typeof v === 'object') for (const [p, pv] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, pv); else el.style[p] = pv; }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);

// ------------------------------------------------------------ vensters
const wins = new Map();
let zTop = 20;
export function openWin(id, { title, icon, width = 360, x, y, render, onClose }) {
  let w = wins.get(id);
  if (w) { w.el.style.zIndex = ++zTop; w.render = render; refreshWin(id); return w; }
  const body = h('div', { class: 'win-body' });
  const close = h('button', { class: 'win-close', title: 'Sluiten', onclick: () => closeWin(id) }, 'x');
  const bar = h('div', { class: 'win-title' }, icon ? h('img', { class: 'ico px', src: icon, alt: '' }) : null, h('span', { class: 't' }, title), close);
  const el = h('div', { class: 'win', style: { width: `${Math.min(width, innerWidth - 20)}px`, zIndex: ++zTop } }, bar, body);
  const W = Math.min(width, innerWidth - 20);
  el.style.left = `${Math.max(10, Math.min(innerWidth - W - 10, x ?? 90 + wins.size * 30))}px`;
  el.style.top = `${Math.max(10, y ?? 80 + wins.size * 26)}px`;
  el.addEventListener('pointerdown', () => { el.style.zIndex = ++zTop; });
  // slepen
  bar.addEventListener('pointerdown', (e) => {
    if (e.target === close) return;
    const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
    const mv = (ev) => { el.style.left = `${Math.max(0, Math.min(innerWidth - 80, ev.clientX - ox))}px`; el.style.top = `${Math.max(0, Math.min(innerHeight - 40, ev.clientY - oy))}px`; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  document.getElementById('windows').append(el);
  w = { el, body, render, onClose };
  wins.set(id, w);
  refreshWin(id);
  sfx.pop();
  document.querySelectorAll(`[data-win="${id}"]`).forEach((b) => b.classList.add('on'));
  return w;
}
export function closeWin(id) {
  const w = wins.get(id); if (!w) return;
  w.el.remove(); wins.delete(id); w.onClose?.();
  document.querySelectorAll(`[data-win="${id}"]`).forEach((b) => b.classList.remove('on'));
}
export const isOpen = (id) => wins.has(id);
export function refreshWin(id) {
  const w = wins.get(id); if (!w) return;
  const st = w.body.scrollTop;
  w.body.innerHTML = '';
  w.render(w.body);
  w.body.scrollTop = st;
}
export function closeTopWin() {
  let top = null;
  for (const [id, w] of wins) if (!top || Number(w.el.style.zIndex) > Number(top[1].el.style.zIndex)) top = [id, w];
  if (top) { closeWin(top[0]); return true; }
  return false;
}

// ------------------------------------------------------------ toasts
export function toast(text, { icon = '✨', color, points } = {}) {
  const el = h('div', { class: 'toast', style: color ? { '--tc': color } : null },
    h('span', { class: 'ti' }, icon), h('span', {}, text), points ? h('span', { class: 'pts', style: points < 0 ? { color: 'var(--red)' } : null }, `${points > 0 ? '+' : ''}${points}`) : null);
  if (color) el.style.setProperty('--tc', color);
  const box = document.getElementById('toasts');
  box.append(el);
  while (box.children.length > 5) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 4800);
}

// ------------------------------------------------------------ garderobe
const LABELS = { skin: 'Huid', hair: 'Kapsel', hairColor: 'Haarkleur', shirt: 'Shirt', shirtStyle: 'Model', pants: 'Broek', shoes: 'Schoenen', acc: 'Extra' };
const COLOR_KEYS = new Set(['skin', 'hairColor', 'shirt', 'pants', 'shoes']);
export function wardrobe(container, look, onChange) {
  container.innerHTML = '';
  for (const k of Object.keys(LABELS)) {
    const opts = LOOK_OPTIONS[k];
    const val = h('div', { class: 'val' });
    const paint = () => {
      val.innerHTML = '';
      if (COLOR_KEYS.has(k)) val.append(h('span', { class: 'sw', style: { background: opts[look[k]] } }), `${look[k] + 1}/${opts.length}`);
      else val.append(opts[look[k]]);
    };
    const step = (d) => { look[k] = (look[k] + d + opts.length) % opts.length; paint(); sfx.click(); onChange(look); };
    container.append(h('div', { class: 'wd-row' }, h('span', {}, LABELS[k]), h('button', { type: 'button', onclick: () => step(-1) }, '◀'), val, h('button', { type: 'button', onclick: () => step(1) }, '▶')));
    paint();
  }
}
export function avatarPreview(img, getLook, getTeam) {
  let dir = 1, t = 0;
  const poses = ['stand', 'stand', 'wave', 'wave', 'stand', 'dance', 'dance', 'stand'];
  const tick = () => {
    t++;
    const pose = poses[Math.floor(t / 12) % poses.length];
    img.src = avatarDataURL(getLook(), getTeam?.() || null, dir, pose, Math.floor(t / 2));
  };
  const iv = setInterval(tick, 110); tick();
  return { rotate() { dir = [1, 2, 3, 0][[1, 2, 3, 0].indexOf(dir) + 1] ?? 1; tick(); }, refresh: tick, stop: () => clearInterval(iv) };
}
export { randomLook };

// ------------------------------------------------------------ confetti
export function confetti(duration = 5000, count = 160) {
  const cv = document.getElementById('confetti');
  const ctx = cv.getContext('2d');
  cv.width = Math.ceil(innerWidth / 3); cv.height = Math.ceil(innerHeight / 3);
  cv.style.width = '100vw'; cv.style.height = '100vh';
  ctx.imageSmoothingEnabled = false;
  const cols = ['#ff4aa8', '#2fb4ff', '#ffcf4a', '#6aff6a', '#ff8a2a', '#ffffff', '#9a7aff'];
  const ps = Array.from({ length: count }, () => ({ x: Math.random() * cv.width, y: -Math.random() * cv.height, vx: (Math.random() - 0.5) * 20, vy: 20 + Math.random() * 40, c: cols[Math.floor(Math.random() * cols.length)], s: Math.random() < 0.3 ? 2 : 1, w: Math.random() * 6 }));
  const t0 = performance.now(); let last = t0;
  (function loop(now) {
    const dt = (now - last) / 1000; last = now;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const p of ps) {
      p.x += (p.vx + Math.sin(now / 300 + p.w) * 10) * dt; p.y += p.vy * dt;
      if (p.y > cv.height && now - t0 < duration - 1500) { p.y = -4; p.x = Math.random() * cv.width; }
      ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s + (Math.sin(now / 120 + p.w) > 0 ? 1 : 0), p.s);
    }
    if (now - t0 < duration) requestAnimationFrame(loop); else ctx.clearRect(0, 0, cv.width, cv.height);
  })(t0);
}

export const fmtTime = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
