// Inhoud: klopt content/inhoud.js met de kamers in shared/world.js?
// Vangt o.a. infokaarten op meubels die (na een kamerverbouwing) niet meer bestaan,
// in de verkeerde vleugel liggen of onbereikbaar zijn, en meerkeuzeantwoorden buiten de opties.
import test from 'node:test';
import assert from 'node:assert/strict';
import INHOUD from '../content/inhoud.js';
import { ROOM, canEnter, otherTeam } from '../shared/world.js';
import { meta, footprint } from '../shared/catalog.js';
import { getGrid, free } from '../server/grid.js';

const TEAMS = ['CCV', 'EKC'];
const alle = TEAMS.flatMap((t) => (INHOUD.vragen[t] || []).map((v, i) => ({ ...v, team: t, id: `${t}-${i + 1}` })));

// Tegels die je vanaf de eerste deur kunt bereiken (zoals de server loopt, met het spel gestart)
function bereikbaar(roomId) {
  const room = ROOM[roomId];
  const g = getGrid(roomId, false);
  const start = room.doors[0].tile;
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [start];
  while (queue.length) {
    const { x, y } = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (free(g, nx, ny) && !seen.has(`${nx},${ny}`)) { seen.add(`${nx},${ny}`); queue.push({ x: nx, y: ny }); }
    }
  }
  return [...seen].map((k) => k.split(',').map(Number));
}

// Dezelfde regel als nearFurni() in server/index.js: waar moet je staan om te mogen klikken?
function dichtbij([x, y], f) {
  const m = meta(f.type);
  if (m.wall) {
    const t0 = Math.floor(f.t) - 1, t1 = Math.ceil(f.t + m.len);
    return f.wall === 'R' ? y <= 2 && x >= t0 && x <= t1 : x <= 2 && y >= t0 && y <= t1;
  }
  const fp = footprint(f);
  const dx = x < f.x ? f.x - x : x > f.x + fp.w - 1 ? x - (f.x + fp.w - 1) : 0;
  const dy = y < f.y ? f.y - y : y > f.y + fp.d - 1 ? y - (f.y + fp.d - 1) : 0;
  return Math.max(dx, dy) <= 1;
}

test('puntentelling is compleet', () => {
  for (const k of ['goed', 'goedZonderKaart', 'fout', 'foutPauzeSeconden', 'delen', 'assist']) {
    assert.equal(typeof INHOUD.punten?.[k], 'number', `punten.${k} ontbreekt`);
  }
  assert.ok(INHOUD.punten.goedZonderKaart < INHOUD.punten.goed, 'zonder infokaart moet minder opleveren dan met');
});

test('elk team heeft vragen', () => {
  for (const t of TEAMS) assert.ok(INHOUD.vragen[t]?.length > 0, `geen vragen voor ${t}`);
});

for (const v of alle) {
  test(`${v.id}: vraag, antwoord en infokaart kloppen`, () => {
    assert.ok(v.vraag, 'vraag ontbreekt');
    assert.ok(v.infokaart?.titel && v.infokaart?.tekst, 'infokaart heeft geen titel of tekst');
    if (v.type === 'open') {
      const antwoorden = Array.isArray(v.antwoord) ? v.antwoord : [v.antwoord];
      assert.ok(antwoorden.length && antwoorden.every((a) => String(a ?? '').trim()), 'open vraag zonder (geldig) antwoord');
    } else {
      assert.equal(v.type, 'keuze', `onbekend type '${v.type}' (gebruik 'keuze' of 'open')`);
      const n = v.opties?.length || 0;
      const idx = 'ABCDEFGH'.indexOf(String(v.antwoord).toUpperCase());
      assert.ok(n >= 2, 'meerkeuzevraag met minder dan 2 opties');
      assert.ok(idx >= 0 && idx < n, `antwoord '${v.antwoord}' valt buiten de ${n} opties`);
    }
  });

  test(`${v.id}: infokaart ligt op een bestaande, bereikbare plek in de juiste vleugel`, () => {
    const [roomId, fid] = String(v.vindplaats || '').split('/');
    const room = ROOM[roomId];
    assert.ok(room, `vindplaats '${v.vindplaats}': kamer '${roomId}' bestaat niet`);
    const f = room.furni.find((x) => x.id === fid);
    assert.ok(f, `vindplaats '${v.vindplaats}': geen meubel met id '${fid}' in ${roomId} (zie shared/world.js)`);
    assert.equal(room.zone, v.team.toLowerCase(), `infokaart hoort in de ${v.team}-vleugel, ligt in zone '${room.zone}'`);
    assert.ok(canEnter(roomId, otherTeam(v.team), 'running').ok, `${otherTeam(v.team)} kan ${roomId} niet in, dus niemand vindt deze kaart`);
    assert.ok(!canEnter(roomId, v.team, 'running').ok, `${v.team} kan zelf in ${roomId}: dan is de Buizenpost niet nodig`);
    assert.ok(bereikbaar(roomId).some((tegel) => dichtbij(tegel, f)), `je kunt niet dicht genoeg bij '${fid}' komen om erop te klikken`);
  });
}

test('geen twee infokaarten op hetzelfde meubel', () => {
  const plekken = alle.map((v) => v.vindplaats);
  const dubbel = plekken.filter((p, i) => plekken.indexOf(p) !== i);
  assert.deepEqual(dubbel, [], `dubbele vindplaatsen: ${dubbel.join(', ')}`);
});
