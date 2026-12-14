// Klikken op meubels: elke infokaart moet aan te klikken zijn, ook op muurobjecten die
// op een gebroken positie hangen (t: 4.6), waardoor hun sprite tussen twee pixels valt.
import test from 'node:test';
import assert from 'node:assert/strict';
import INHOUD from '../content/inhoud.js';
import { ROOM } from '../shared/world.js';
import { meta } from '../shared/catalog.js';

// iso.js maakt bij het laden een canvas aan; voor de kliktest is een lege vervanger genoeg
globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { P, spriteHit } = await import('../public/js/iso.js');

const W = 13, H = 24; // zo klein als de wandtelefoon
const dicht = { w: W, h: H, alpha: new Uint8ClampedArray(W * H * 4).fill(255) };

const muurkaarten = Object.values(INHOUD.vragen).flat().map((v) => v.vindplaats).filter((plek) => {
  const [roomId, fid] = plek.split('/');
  return meta(ROOM[roomId].furni.find((f) => f.id === fid).type).wall;
});

for (const plek of muurkaarten) {
  test(`${plek}: elke muispixel op het muurobject is raak`, () => {
    const [roomId, fid] = plek.split('/');
    const f = ROOM[roomId].furni.find((x) => x.id === fid);
    const [dx, dy] = f.wall === 'L' ? P(0, f.t, f.z) : P(f.t, 0, f.z);
    // muisposities zijn hele pixels, de sprite begint op (dx, dy)
    for (let y = Math.ceil(dy); y < Math.floor(dy + H) - 1; y++) for (let x = Math.ceil(dx); x < Math.floor(dx + W) - 1; x++) {
      assert.ok(spriteHit(dicht, x - dx, y - dy), `klik op (${x}, ${y}) mist`);
    }
  });
}

test('naast de sprite en op doorzichtige pixels is mis', () => {
  for (const [x, y] of [[-1, 5], [W, 5], [5, -1], [5, H], [W - 0.4, 5]]) assert.equal(spriteHit(dicht, x, y), false);
  assert.equal(spriteHit({ ...dicht, alpha: new Uint8ClampedArray(W * H * 4) }, 5.4, 5.2), false);
});
