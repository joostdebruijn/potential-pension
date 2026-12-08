// Meubel-catalogus ("furni"). Gedeeld tussen server (looproutes, zitplekken)
// en client (tekenen). w/d = voetafdruk in tegels bij r:0. Bij r:1 wordt het
// meubel gespiegeld en wisselen w en d om.
//
//  seat:true   -> je kunt er op gaan zitten (seatDir = kijkrichting bij r:0)
//  walk:true   -> je kunt er overheen lopen (kleden, discobal)
//  wall:true   -> hangt aan de muur (wall:'L' | 'R', t = positie langs muur, z = hoogte)
//  anim:n      -> aantal animatieframes
//
// Richtingen: 0 = NO (-y), 1 = ZO (+x), 2 = ZW (+y), 3 = NW (-x)

export const CATALOG = {
  // ---------- vloer ----------
  desk:        { name: 'Bureau', w: 2, d: 1 },
  pcdesk:      { name: 'Computerbureau', w: 2, d: 1, anim: 4 },
  callcenter:  { name: 'Klantcontactplek', w: 2, d: 1, anim: 4 },
  chair:       { name: 'Bureaustoel', w: 1, d: 1, seat: true, seatDir: 1 },
  armchair:    { name: 'Fauteuil', w: 1, d: 1, seat: true, seatDir: 1 },
  sofa:        { name: 'Bank', w: 2, d: 1, seat: true, seatDir: 2 },
  bench:       { name: 'Wachtbank', w: 2, d: 1, seat: true, seatDir: 2 },
  beanbag:     { name: 'Zitzak', w: 1, d: 1, seat: true, seatDir: 1 },
  stool:       { name: 'Kruk', w: 1, d: 1, seat: true, seatDir: 1 },
  plant:       { name: 'Kamerplant', w: 1, d: 1 },
  palm:        { name: 'Palm', w: 1, d: 1 },
  bookshelf:   { name: 'Boekenkast', w: 2, d: 1 },
  archive:     { name: 'Archiefstelling', w: 2, d: 1 },
  cabinet:     { name: 'Archiefkast', w: 1, d: 1 },
  reception:   { name: 'Receptiebalie', w: 3, d: 1 },
  table:       { name: 'Bijzettafel', w: 1, d: 1 },
  meeting:     { name: 'Vergadertafel', w: 2, d: 2 },
  lamp:        { name: 'Staande lamp', w: 1, d: 1 },
  vending:     { name: 'Snoepautomaat', w: 1, d: 1, anim: 2 },
  coffee:      { name: 'Koffieautomaat', w: 1, d: 1, anim: 4 },
  cooler:      { name: 'Waterkoeler', w: 1, d: 1, anim: 4 },
  server:      { name: 'Serverkast', w: 1, d: 1, anim: 4 },
  car:         { name: 'Lesauto', w: 3, d: 2 },
  cone:        { name: 'Pion', w: 1, d: 1 },
  trafficlight:{ name: 'Verkeerslicht', w: 1, d: 1, anim: 3 },
  safe:        { name: 'Kluis', w: 1, d: 1 },
  piggy:       { name: 'Spaarvarken', w: 1, d: 1 },
  scales:      { name: 'Vrouwe Justitia', w: 1, d: 1 },
  exambed:     { name: 'Onderzoeksbank', w: 2, d: 1 },
  rope:        { name: 'Fluwelen koord', w: 1, d: 1 },
  pedestal:    { name: 'Gouden L-bord', w: 1, d: 1, anim: 6 },
  rug:         { name: 'Vloerkleed', w: 3, d: 2, walk: true },
  boxes:       { name: 'Verhuisdozen', w: 1, d: 1 },
  aquarium:    { name: 'Aquarium', w: 2, d: 1, anim: 8 },
  lavalamp:    { name: 'Lavalamp', w: 1, d: 1, anim: 6 },
  arcade:      { name: 'Arcadekast', w: 1, d: 1, anim: 4 },
  jukebox:     { name: 'Jukebox', w: 1, d: 1, anim: 4 },
  lectern:     { name: 'Katheder', w: 1, d: 1 },
  schooldesk:  { name: 'Examenplek', w: 1, d: 1, anim: 4 },
  copier:      { name: 'Kopieerapparaat', w: 1, d: 1, anim: 2 },
  magnifier:   { name: 'Vergrootglas', w: 1, d: 1 },
  cake:        { name: 'Taart', w: 1, d: 1 },
  counter:     { name: 'Pantry', w: 2, d: 1 },
  fridge:      { name: 'Koelkast', w: 1, d: 1 },
  discoball:   { name: 'Discobal', w: 1, d: 1, walk: true, anim: 4 },
  trophy:      { name: 'Prijzenkast', w: 1, d: 1 },
  printer3d:   { name: 'Uitvindmachine', w: 1, d: 1, anim: 4 },
  phonebooth:  { name: 'Belcel', w: 1, d: 1 },
  truck:       { name: 'Vrachtwagen', w: 4, d: 2 },
  bus:         { name: 'Bus', w: 4, d: 2 },
  tractor:     { name: 'Trekker', w: 2, d: 2 },
  boat:        { name: 'Boot', w: 3, d: 2, anim: 4 },
  tree:        { name: 'Boom', w: 1, d: 1 },

  // ---------- muur ----------
  window:      { name: 'Raam', wall: true, len: 1 },
  window2:     { name: 'Groot raam', wall: true, len: 2 },
  poster:      { name: 'Poster', wall: true, len: 1 },
  clock:       { name: 'Klok', wall: true, len: 1, anim: 4 },
  whiteboard:  { name: 'Whiteboard', wall: true, len: 2 },
  eyechart:    { name: 'Oogtestkaart', wall: true, len: 1 },
  noticeboard: { name: 'Prikbord', wall: true, len: 2 },
  tvscreen:    { name: 'Scherm', wall: true, len: 2, anim: 4 },
  projscreen:  { name: 'Projectiescherm', wall: true, len: 3, anim: 4 },
  painting:    { name: 'Schilderij', wall: true, len: 1 },
  banner:      { name: 'Vaandel', wall: true, len: 1 },
  keyrack:     { name: 'Sleutelbord', wall: true, len: 1 },
  shelf:       { name: 'Wandplank', wall: true, len: 1 },
  plaque:      { name: 'Naambord', wall: true, len: 2 },
  wallphone:   { name: 'Wandtelefoon', wall: true, len: 1 },
};

export function meta(type) {
  return CATALOG[type] || { name: type, w: 1, d: 1 };
}

// Voetafdruk inclusief spiegeling
export function footprint(f) {
  const m = meta(f.type);
  if (m.wall) return { w: 0, d: 0 };
  return f.r ? { w: m.d, d: m.w } : { w: m.w, d: m.d };
}

export function seatDirOf(f) {
  const m = meta(f.type);
  if (!m.seat) return null;
  if (!f.r) return m.seatDir;
  return { 0: 3, 1: 2, 2: 1, 3: 0 }[m.seatDir];
}
