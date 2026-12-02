// Kledingkast: alle keuzes voor je avatar.
export const LOOK_OPTIONS = {
  skin:   ['#ffdcb1', '#f1c27d', '#d9a066', '#a8714a', '#6b4429'],
  hairColor: ['#2b1d14', '#5a3820', '#a8642a', '#e8c25a', '#f2f0e6', '#c8343a', '#3a6fd8', '#8f4bd8'],
  hair:   ['Kort', 'Stekels', 'Lang', 'Knot', 'Krullen', 'Pet', 'Kaal', 'Matje'],
  shirt:  ['#e8384f', '#ff8a2a', '#ffd23a', '#4bc46a', '#2fb4ff', '#3a4fd8', '#9a4bd8', '#f070b0', '#f2f2f2', '#2a2a2e'],
  shirtStyle: ['T-shirt', 'Streepjes', 'Hoodie', 'Overhemd + das', 'Trui met hart'],
  pants:  ['#2a3a6a', '#1e1e22', '#6a4a2a', '#4a6a3a', '#8a8a92', '#c8343a', '#e8e0c8', '#3a7ad8'],
  shoes:  ['#1e1e22', '#f2f2f2', '#c8343a', '#7a4a2a'],
  acc:    ['Geen', 'Zonnebril', 'Koptelefoon', 'Feesthoedje', 'Bril'],
};

export const LOOK_KEYS = Object.keys(LOOK_OPTIONS);

export function randomLook() {
  const l = {};
  for (const k of LOOK_KEYS) l[k] = Math.floor(Math.random() * LOOK_OPTIONS[k].length);
  if (Math.random() < 0.6) l.acc = 0;
  return l;
}

export function sanitizeLook(look) {
  const out = {};
  for (const k of LOOK_KEYS) {
    const n = Number.isInteger(look?.[k]) ? look[k] : 0;
    out[k] = Math.max(0, Math.min(LOOK_OPTIONS[k].length - 1, n));
  }
  return out;
}
