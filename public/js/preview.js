// Kamer-preview: alle kamers bekijken zonder spel (ontwerptool)
import { ROOMS, ROOM } from '/shared/world.js';
import { RoomView } from './room.js';
import { randomLook } from '/shared/looks.js';
const q = new URLSearchParams(location.search);
const view = new RoomView(document.getElementById('cv'), document.getElementById('ov'), {
  autoZoom: true,
  onFurni: (f) => { document.getElementById('info').textContent = `Meubel: ${f.key}  (${f.type})`; },
  onTile: (x, y) => { document.getElementById('info').textContent = `Tegel: x=${x}, y=${y}`; },
});
view.phase = q.get('phase') || 'running';
view.myTeam = 'EKC';
function show(id) {
  const r = ROOM[id];
  const demo = q.has('nobots') ? [] : Array.from({ length: 5 }, (_, i) => ({ id: 'd' + i, name: ['Joost', 'Ashley', 'Kim', 'Sanne', 'Pixel'][i], look: randomLook(), team: i % 2 ? 'CCV' : 'EKC', x: Math.min(r.w - 2, 2 + i * 2), y: Math.min(r.h - 2, r.h - 2 - (i % 3)), dir: [1, 2, 0, 3, 2][i], kind: i === 4 ? 'cat' : 'human', action: i === 1 ? 'wave' : i === 2 ? 'dance' : null }));
  view.setRoom(r, demo);
  view.clueKeys = new Set(r.furni.filter((f) => f.id).map((f) => f.key));
  history.replaceState(null, '', '?room=' + id + (q.has('nobots') ? '&nobots' : ''));
}
const bar = document.getElementById('bar');
for (const r of ROOMS) { const b = document.createElement('button'); b.className = 'btn small'; b.textContent = r.id; b.onclick = () => show(r.id); bar.append(b); }
show(q.get('room') || 'lobby');
(function loop() { view.render(); requestAnimationFrame(loop); })();
window.__view = view;
