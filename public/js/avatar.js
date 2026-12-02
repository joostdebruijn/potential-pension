// Pixel-avatars. Oorsprong = midden van de voeten. 4 richtingen via spiegeling:
// 1 = ZO (voorkant), 2 = ZW (voorkant gespiegeld), 0 = NO (achterkant), 3 = NW (achterkant gespiegeld)
import { makeSprite, shade } from './iso.js';
import { LOOK_OPTIONS } from '/shared/looks.js';
import { TEAMS } from '/shared/world.js';

const OUT = '#16121f';

function pal(look, team) {
  const L = LOOK_OPTIONS;
  const skin = L.skin[look.skin] || L.skin[0];
  const hair = L.hairColor[look.hairColor] || L.hairColor[0];
  const shirt = L.shirt[look.shirt] || L.shirt[0];
  return {
    skin, skinD: shade(skin, 0.82), hair, hairD: shade(hair, 0.75), hairL: shade(hair, 1.25),
    shirt, shirtD: shade(shirt, 0.78), shirtL: shade(shirt, 1.2),
    pants: L.pants[look.pants] || L.pants[0], pantsD: shade(L.pants[look.pants] || L.pants[0], 0.75),
    shoes: L.shoes[look.shoes] || L.shoes[0],
    team: team ? TEAMS[team].color : null,
  };
}

function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }

// ------------------------------------------------------------ hoofd
function drawHead(c, p, look, back, oy = 0) {
  const y0 = -39 + oy;
  // basis hoofd
  R(c, -6, y0 + 1, 12, 12, p.skin);
  R(c, -5, y0, 10, 1, p.skin);
  R(c, -5, y0 + 13, 10, 1, p.skin);
  R(c, 4, y0 + 2, 2, 11, p.skinD);
  if (!back) {
    // gezicht naar rechts gedraaid
    R(c, 0, y0 + 6, 1, 2, OUT); R(c, 3, y0 + 6, 1, 2, OUT);
    R(c, 0, y0 + 6, 1, 1, '#3a2a4a');
    R(c, 1, y0 + 10, 3, 1, shade(p.skin, 0.6));
    R(c, -5, y0 + 6, 2, 3, p.skinD); // oor
    R(c, 4, y0 + 9, 1, 1, '#f0909a');
  } else {
    R(c, 2, y0 + 6, 2, 3, p.skinD);
  }
  drawHair(c, p, look.hair, back, y0);
  drawAcc(c, p, look.acc, back, y0);
}

function drawHair(c, p, style, back, y0) {
  const H = p.hair, D = p.hairD, Lt = p.hairL;
  switch (style) {
    case 0: // kort
      R(c, -6, y0 - 1, 12, 4, H); R(c, -5, y0 - 2, 10, 1, H);
      R(c, -6, y0 + 3, 3, back ? 7 : 3, H); R(c, 4, y0 + 3, 2, 2, D);
      if (back) R(c, -6, y0 + 3, 12, 6, H);
      R(c, -3, y0 - 1, 4, 1, Lt);
      break;
    case 1: // stekels
      R(c, -6, y0, 12, 3, H);
      for (let i = 0; i < 5; i++) R(c, -6 + i * 3, y0 - 3 + (i % 2), 2, 3, i % 2 ? D : H);
      R(c, -6, y0 + 3, 2, back ? 7 : 2, H);
      if (back) R(c, -6, y0 + 3, 12, 5, H);
      break;
    case 2: // lang
      R(c, -7, y0 - 1, 14, 5, H); R(c, -5, y0 - 2, 10, 1, H);
      R(c, -7, y0 + 4, 4, 14, H); R(c, 4, y0 + 3, 3, back ? 15 : 6, D);
      if (back) R(c, -7, y0 + 3, 14, 15, H);
      R(c, -2, y0 - 1, 4, 1, Lt);
      break;
    case 3: // knot
      R(c, -6, y0 - 1, 12, 4, H); R(c, -6, y0 + 3, 3, back ? 6 : 3, H);
      R(c, -3, y0 - 6, 6, 5, H); R(c, -2, y0 - 7, 4, 1, H); R(c, -2, y0 - 5, 2, 1, Lt);
      if (back) R(c, -6, y0 + 3, 12, 5, H);
      break;
    case 4: // krullen
      for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) R(c, -8 + i * 2 + (j % 2), y0 - 3 + j * 2, 3, 3, (i + j) % 2 ? H : D);
      R(c, -8, y0 + 2, 4, 8, H); R(c, 5, y0 + 2, 3, 6, D);
      if (back) R(c, -8, y0 + 2, 16, 9, H);
      break;
    case 5: // pet
      R(c, -6, y0 - 1, 12, 5, H); R(c, -5, y0 - 2, 10, 1, H);
      if (!back) R(c, 2, y0 + 3, 7, 2, D); else R(c, -6, y0 + 3, 12, 2, D);
      R(c, -1, y0 - 1, 2, 1, Lt);
      R(c, -6, y0 + 4, 2, 3, p.hairD);
      break;
    case 6: // kaal
      if (!back) R(c, -6, y0 + 4, 2, 3, shade(p.skin, 0.7));
      R(c, -2, y0, 3, 1, shade(p.skin, 1.15));
      break;
    case 7: // matje
      R(c, -6, y0 - 1, 12, 3, H); R(c, -5, y0 - 2, 10, 1, H);
      R(c, -7, y0 + 2, 4, 13, H); R(c, -3, y0 + 11, 3, 4, H);
      if (back) R(c, -7, y0 + 2, 13, 13, H);
      R(c, -2, y0 - 1, 3, 1, Lt);
      break;
  }
}

function drawAcc(c, p, acc, back, y0) {
  switch (acc) {
    case 1: if (!back) { R(c, -1, y0 + 5, 6, 3, OUT); R(c, 0, y0 + 5, 1, 1, '#6a6aff'); R(c, 3, y0 + 5, 1, 1, '#6a6aff'); } break;
    case 2: R(c, -6, y0 - 3, 12, 2, '#3a3a44'); R(c, -8, y0 + 3, 3, 6, '#e8384f'); if (!back) R(c, 5, y0 + 3, 2, 5, '#c8343a'); break;
    case 3: for (let i = 0; i < 9; i++) { const w = 1 + Math.floor(i * 0.7) * 2; R(c, -Math.floor(w / 2), y0 - 9 + i, w, 1, i % 3 === 0 ? '#ffd23a' : i % 3 === 1 ? '#e8384f' : '#2fb4ff'); }
      R(c, -1, y0 - 11, 2, 2, '#ffffff'); break;
    case 4: if (!back) { R(c, -1, y0 + 5, 3, 1, OUT); R(c, 2, y0 + 5, 3, 1, OUT); R(c, -1, y0 + 5, 1, 3, OUT); R(c, 1, y0 + 5, 1, 3, OUT); R(c, 2, y0 + 5, 1, 3, OUT); R(c, 4, y0 + 5, 1, 3, OUT); R(c, -1, y0 + 7, 3, 1, OUT); R(c, 2, y0 + 7, 3, 1, OUT); } break;
  }
}

// ------------------------------------------------------------ lichaam
function drawBody(c, p, look, back, pose, f) {
  const sit = pose === 'sit';
  const walk = pose === 'walk', wave = pose === 'wave', dance = pose === 'dance';
  const bob = dance ? [0, -2, 0, -1][f] : walk ? [0, -1, 0, -1][f] : 0;
  const sy = sit ? 4 : 0; // zitten = lager
  const off = walk ? [0, 2, 0, -2][f] : dance ? [1, -1, 1, -1][f] : 0;

  // benen + schoenen
  if (sit) {
    R(c, -4, -11, 9, 4, p.pants); R(c, 2, -11, 3, 4, p.pantsD);
    if (!back) { R(c, 1, -7, 4, 5, p.pants); R(c, 4, -7, 1, 5, p.pantsD); R(c, 1, -3, 6, 2, p.shoes); }
    else { R(c, -4, -7, 3, 3, p.pants); R(c, -4, -4, 4, 2, p.shoes); }
  } else {
    const lh = 10 - Math.max(0, off), rh = 10 - Math.max(0, -off);
    R(c, -4, -13 + bob, 4, lh, p.pants);
    R(c, 1, -13 + bob, 4, rh, p.pantsD);
    R(c, -4, -3 + bob - Math.max(0, off), back ? 4 : 5, 3, p.shoes);
    R(c, 1, -3 + bob - Math.max(0, -off), back ? 4 : 5, 3, shade(p.shoes, 0.8));
  }
  const ty = -26 + bob + sy;
  // romp
  const style = look.shirtStyle;
  const sh = style === 3 ? '#f4f4f0' : p.shirt, shD = style === 3 ? '#cfcfc8' : p.shirtD;
  R(c, -5, ty, 11, 14, sh);
  R(c, 3, ty, 3, 14, shD);
  R(c, -5, ty + 12, 11, 2, p.pants); // riem/broek
  R(c, -5, ty + 12, 11, 1, shade(p.pants, 0.6));
  if (style === 1) for (let i = 0; i < 4; i++) R(c, -5, ty + 2 + i * 3, 11, 1, i % 2 ? p.shirtL : shade(p.shirt, 0.55));
  if (style === 2) { // hoodie
    R(c, -5, ty, 11, 2, shD);
    if (!back) { R(c, -2, ty + 2, 1, 4, '#f2f2f2'); R(c, 1, ty + 2, 1, 4, '#f2f2f2'); R(c, -3, ty + 8, 7, 3, shD); }
    else R(c, -4, ty - 2, 9, 4, shD);
  }
  if (style === 3 && !back) { R(c, 0, ty + 1, 2, 9, p.shirt); R(c, 0, ty + 1, 2, 1, p.shirtD); R(c, -1, ty, 4, 1, '#cfcfc8'); }
  if (style === 4 && !back) { R(c, -2, ty + 4, 2, 1, '#e8384f'); R(c, 1, ty + 4, 2, 1, '#e8384f'); R(c, -2, ty + 5, 5, 1, '#e8384f'); R(c, -1, ty + 6, 3, 1, '#e8384f'); R(c, 0, ty + 7, 1, 1, '#e8384f'); }
  // team-badge
  if (p.team && !back) { R(c, -4, ty + 3, 3, 3, p.team); R(c, -3, ty + 4, 1, 1, '#ffffff'); }
  if (p.team && back) { R(c, -2, ty + 3, 5, 4, p.team); R(c, -1, ty + 4, 3, 2, '#ffffff'); R(c, 0, ty + 4, 1, 2, p.team); }

  // armen
  const armL = (dy) => { R(c, -8, ty + 1 + dy, 3, 8, sh); R(c, -8, ty + 9 + dy, 3, 2, p.skin); };
  const armR = (dy) => { R(c, 6, ty + 1 + dy, 3, 8, shD); R(c, 6, ty + 9 + dy, 3, 2, p.skinD); };
  const armUpR = (wig) => { R(c, 6 + wig, ty - 9, 3, 10, shD); R(c, 6 + wig, ty - 11, 3, 3, p.skin); };
  const armUpL = (wig) => { R(c, -8 + wig, ty - 9, 3, 10, sh); R(c, -8 + wig, ty - 11, 3, 3, p.skin); };
  if (wave) { armL(0); armUpR(f % 2); }
  else if (dance) { if (f % 2) { armUpL(0); armR(0); } else { armL(0); armUpR(0); } }
  else if (sit) { armL(-1); armR(-1); }
  else { armL(off > 0 ? 1 : off < 0 ? -1 : 0); armR(off > 0 ? -1 : off < 0 ? 1 : 0); }

  // nek + hoofd
  R(c, -1, ty - 1, 4, 2, p.skinD);
  drawHead(c, p, look, back, bob + sy);
}

// ------------------------------------------------------------ kat
function drawCat(c, look, pose, f) {
  const fur = '#f08a3a', furD = '#c8642a', fl = '#ffd0a0';
  const walk = pose === 'walk', sit = pose === 'sit';
  const b = walk ? [0, -1, 0, -1][f] : 0;
  if (sit) {
    R(c, -5, -9, 8, 9, fur); R(c, 1, -9, 2, 9, furD); R(c, -6, -2, 3, 2, fur);
    R(c, -1, -16, 7, 7, fur); R(c, -1, -18, 2, 2, fur); R(c, 4, -18, 2, 2, fur);
    R(c, 1, -13, 1, 1, OUT); R(c, 4, -13, 1, 1, OUT); R(c, 2, -11, 2, 1, fl);
    R(c, -8, -6, 3, 2, fur); R(c, -9, -10, 2, 5, furD);
    return;
  }
  const l = walk ? [0, 1, 0, -1][f] : 0;
  R(c, -6, -3 + Math.max(0, l), 2, 3, furD); R(c, 3, -3 + Math.max(0, -l), 2, 3, furD);
  R(c, -4, -3, 2, 3, fur); R(c, 1, -3, 2, 3, fur);
  R(c, -7, -9 + b, 12, 6, fur); R(c, -7, -5 + b, 12, 2, fl);
  R(c, -3, -9 + b, 2, 3, furD); R(c, 1, -9 + b, 2, 3, furD);
  R(c, 3, -15 + b, 7, 7, fur); R(c, 3, -17 + b, 2, 2, fur); R(c, 8, -17 + b, 2, 2, fur);
  R(c, 6, -12 + b, 1, 1, OUT); R(c, 8, -12 + b, 1, 1, OUT); R(c, 7, -10 + b, 2, 1, fl);
  R(c, -9, -13 + b + (f % 2), 2, 5, furD); R(c, -10, -15 + b + (f % 2), 2, 3, fur);
}

// ------------------------------------------------------------ cache
const cache = new Map();
export function avatarSprite(look, team, dir, pose = 'stand', frame = 0, kind = 'human') {
  const f = frame % 4;
  const key = `${kind}|${JSON.stringify(look)}|${team}|${dir}|${pose}|${pose === 'stand' || pose === 'sit' ? 0 : f}`;
  let s = cache.get(key);
  if (s) return s;
  const back = dir === 0 || dir === 3;
  const mirror = dir === 2 || dir === 3;
  if (kind === 'cat') {
    s = makeSprite((c) => drawCat(c, look, pose, f), dir === 2 || dir === 3, OUT);
  } else {
    const p = pal(look, team);
    s = makeSprite((c) => drawBody(c, p, look, back, pose, f), mirror, OUT);
  }
  cache.set(key, s);
  if (cache.size > 1500) cache.delete(cache.keys().next().value);
  return s;
}

// Alleen het hoofd, voor chatballonnen en lijsten
const headCache = new Map();
export function headDataURL(look, kind = 'human') {
  const key = kind + JSON.stringify(look);
  if (headCache.has(key)) return headCache.get(key);
  let s;
  if (kind === 'cat') s = makeSprite((c) => drawCat(c, look, 'sit', 0), false, OUT);
  else { const p = pal(look, null); s = makeSprite((c) => drawHead(c, p, look, false, 0), false, OUT); }
  const url = s.canvas.toDataURL();
  headCache.set(key, url);
  return url;
}

// Groot portret (hele avatar) als dataURL
export function avatarDataURL(look, team, dir = 1, pose = 'stand', frame = 0, kind = 'human') {
  return avatarSprite(look, team, dir, pose, frame, kind).canvas.toDataURL();
}
