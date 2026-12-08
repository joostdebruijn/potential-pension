// =====================================================================
//  POTENTIAL PENSION – de wereld
//  Alle kamers, deuren en meubels. Gedeeld tussen server en client.
//
//  Coördinaten: tegel (x,y). (0,0) is de achterste hoek. De linkermuur ligt
//  langs x=0, de rechtermuur langs y=0. Deuren zitten in een muur:
//    wall:'L', t:n  -> deurtegel (0,n)      wall:'R', t:n -> deurtegel (n,0)
//  Meubels met een `id` kun je koppelen aan een infokaart in content/inhoud.js
// =====================================================================

export const TEAMS = {
  CCV: {
    id: 'CCV', name: 'Team CCV', short: 'CCV', color: '#ff8a2a', dark: '#b4501a', light: '#ffd2a8',
    learns: 'CCV', learnsFull: 'Contactcommissie Vakbekwaamheid',
    keyZone: 'ekc', keyName: 'EKC-vleugel',
  },
  EKC: {
    id: 'EKC', name: 'Team EKC', short: 'EKC', color: '#2fb4ff', dark: '#1a64a8', light: '#b8e6ff',
    learns: 'EKC', learnsFull: 'Expertisecentrum Klant Contact',
    keyZone: 'ccv', keyName: 'CCV-vleugel',
  },
};
export const otherTeam = (t) => (t === 'CCV' ? 'EKC' : 'CCV');

const F = (type, x, y, o = {}) => ({ type, x, y, ...o });
const W = (type, wall, t, z, o = {}) => ({ type, wall, t, z, ...o });

// Kleine helper voor "niet in scope"-kamers
const scopeBord = (names, unit) =>
  W('plaque', 'R', 0.3, 50, {
    id: 'bord', label: unit,
    info: {
      titel: `${unit} – vandaag niet in scope`,
      tekst: `Welkom bij ${unit}! Deze afdeling doet vandaag niet mee aan het spel, maar kijk gerust rond.\n\nDe presentatie over ${unit} wordt verzorgd door ${names}. Hou je agenda in de gaten!`,
    },
  });

export const ROOMS = [
  // ------------------------------------------------------------------ LOBBY
  {
    id: 'lobby', name: 'Receptie', cat: 'Openbaar', zone: 'lobby', owner: 'Potential Pension',
    desc: 'Check in, oefen met lopen en wacht op het startsein.',
    w: 14, h: 12,
    floor: { style: 'checker', c1: '#eadfc8', c2: '#bfa47c' },
    wall: { style: 'wainscot', c1: '#8b2d3c', c2: '#4e1a24', trim: '#e8c46a' },
    doors: [
      { id: 'naar-divisies', wall: 'R', t: 10, to: 'gang_divisies', toDoor: 'lobby', label: 'Divisies' },
      { id: 'naar-staf', wall: 'L', t: 8, to: 'gang_staf', toDoor: 'lobby', label: 'Stafonderdelen' },
    ],
    spawn: { x: 7, y: 9 },
    furni: [
      F('reception', 4, 3, { id: 'balie', info: { titel: 'Receptiebalie', tekst: 'Welkom in het Potential Pension! Hier checken alle gasten in.\n\nDe deuren naar de gangen gaan open zodra Joost & Ashley het startsein geven. Oefen tot die tijd gerust met lopen, zwaaien (typ o/) en dansen (typ /dans).' } }),
      W('plaque', 'R', 4, 48, { label: 'RECEPTIE' }),
      W('keyrack', 'R', 6.6, 30),
      W('noticeboard', 'R', 0.3, 26, { id: 'prikbord', info: { titel: 'Storingsmelding van ICT', tekst: 'Beste gasten,\n\nDoor een computerstoring is er iets misgegaan met de toegangspassen. De passen van EKC en CCV zijn omgewisseld: EKC\'ers kunnen alleen de CCV-kamers in en CCV\'ers alleen de EKC-kamers.\n\nWe lossen het op... na de presentatie. Werk dus maar samen!\n\nMet vriendelijke groet,\nICT – Servicedesk' } }),
      W('clock', 'R', 12.2, 46),
      W('window2', 'L', 1, 24),
      W('window2', 'L', 4.5, 24),
      W('painting', 'R', 8.2, 34),
      F('sofa', 0, 2, { r: 1 }),
      F('table', 1, 4),
      F('armchair', 0, 5, { r: 0 }),
      F('plant', 0, 0),
      F('palm', 13, 0),
      F('lamp', 0, 7),
      F('palm', 0, 11),
      F('arcade', 2, 0, { id: 'arcade', info: { titel: 'Potential Pong', tekst: 'INSERT COIN\n\n1 PLAYER   2 PLAYERS\n\nHIGH SCORE: 999.999 – ASHLEY\n\n(Geen muntjes? Na de presentatie mag je het nog eens proberen.)' } }),
      F('jukebox', 3, 0, { id: 'jukebox', action: 'jukebox' }),
      F('vending', 8, 0, { info: { titel: 'Snoepautomaat', tekst: 'Keuze uit: Rolletje Pepermunt, Zakje Winegums en een mysterieus Tamagotchi-ei.\n\nHelaas: de automaat accepteert alleen guldens.' } }),
      F('cooler', 9, 0),
      F('rope', 10, 1, { untilStart: true }),
      F('rope', 1, 8, { untilStart: true, r: 1 }),
      F('rug', 5, 6, { v: 'red' }),
      F('discoball', 6, 7),
      F('pedestal', 11, 7, { id: 'rare', info: { titel: 'Zeldzaam: Het Gouden L-bord', tekst: 'Een uiterst zeldzaam item. Volgens de legende kreeg de allereerste geslaagde kandidaat van het CBR dit L-bord in puur goud.\n\nWaarde: onbetaalbaar (of 3 Habbo-Credits, afhankelijk van wie je het vraagt).' } }),
      F('aquarium', 13, 4, { r: 1 }),
      F('bench', 9, 11),
      F('plant', 13, 11),
    ],
  },

  // ------------------------------------------------------------------ GANGEN
  {
    id: 'gang_divisies', name: 'Gang · Divisies', cat: 'Openbaar', zone: 'neutral', owner: 'Potential Pension',
    desc: 'Theorie, CCV, Rijgeschiktheid en Rijvaardigheid.',
    w: 18, h: 5,
    floor: { style: 'carpet', c1: '#2f4f86', c2: '#27426f' },
    wall: { style: 'stripes', c1: '#ece4cf', c2: '#ddd2b6' },
    doors: [
      { id: 'lobby', wall: 'L', t: 2, to: 'lobby', toDoor: 'naar-divisies', label: 'Receptie' },
      { id: 'theorie', wall: 'R', t: 2, to: 'theorie', toDoor: 'gang', label: 'Theorie' },
      { id: 'ccv_1', wall: 'R', t: 6, to: 'ccv_1', toDoor: 'gang', label: 'CCV', zone: 'ccv' },
      { id: 'rg', wall: 'R', t: 10, to: 'rg', toDoor: 'gang', label: 'RG' },
      { id: 'rv', wall: 'R', t: 14, to: 'rv', toDoor: 'gang', label: 'RV' },
    ],
    furni: [
      F('plant', 0, 0),
      F('plant', 4, 0), F('cooler', 8, 0), F('plant', 12, 0), F('palm', 17, 0),
      W('poster', 'R', 4, 26, { v: 'stop' }), W('poster', 'R', 8, 26, { v: 'cbr' }),
      W('poster', 'R', 12, 26, { v: 'car' }), W('clock', 'R', 16.1, 40),
      F('bench', 4, 4), F('bench', 11, 4),
      F('lamp', 17, 4),
    ],
  },
  {
    id: 'gang_staf', name: 'Gang · Stafonderdelen', cat: 'Openbaar', zone: 'neutral', owner: 'Potential Pension',
    desc: 'BBJZ, O&I, HR, I&FZ, IAD, F&C, EKC en ICT.',
    w: 24, h: 6,
    floor: { style: 'wood', c1: '#a8703f', c2: '#94602f' },
    wall: { style: 'panel', c1: '#3f7a5a', c2: '#2d5c43', trim: '#d9c48a' },
    doors: [
      { id: 'lobby', wall: 'L', t: 2, to: 'lobby', toDoor: 'naar-staf', label: 'Receptie' },
      { id: 'bbjz', wall: 'R', t: 1, to: 'bbjz', toDoor: 'gang', label: 'BBJZ' },
      { id: 'oi', wall: 'R', t: 4, to: 'oi', toDoor: 'gang', label: 'O&I' },
      { id: 'hr', wall: 'R', t: 7, to: 'hr', toDoor: 'gang', label: 'HR' },
      { id: 'ifz', wall: 'R', t: 10, to: 'ifz', toDoor: 'gang', label: 'I&FZ' },
      { id: 'iad', wall: 'R', t: 13, to: 'iad', toDoor: 'gang', label: 'IAD' },
      { id: 'fc', wall: 'R', t: 16, to: 'fc', toDoor: 'gang', label: 'F&C' },
      { id: 'ekc_1', wall: 'R', t: 19, to: 'ekc_1', toDoor: 'gang', label: 'EKC', zone: 'ekc' },
      { id: 'it', wall: 'R', t: 22, to: 'it', toDoor: 'gang', label: 'ICT' },
    ],
    furni: [
      F('plant', 3, 0), F('plant', 9, 0), F('cooler', 15, 0), F('plant', 21, 0),
      W('poster', 'R', 5.9, 28, { v: 'motiv' }), W('poster', 'R', 11.9, 28, { v: 'chart' }), W('poster', 'R', 17.9, 28, { v: 'cbr' }),
      W('window', 'L', 4, 26),
      F('bench', 5, 5), F('bench', 14, 5), F('palm', 23, 5), F('lamp', 0, 5),
      F('copier', 23, 0),
    ],
  },

  // ------------------------------------------------------------------ CCV-VLEUGEL
  {
    id: 'ccv_1', name: 'CCV · Examenzaal', cat: 'CCV-vleugel', zone: 'ccv', owner: 'Joost & Ashley',
    desc: 'Het hart van CCV. Alleen toegankelijk met een (verkeerde) EKC-pas…',
    w: 12, h: 10,
    floor: { style: 'tiles', c1: '#d5d9df', c2: '#bfc4cc' },
    wall: { style: 'wainscot', c1: '#f3b37a', c2: '#c46a2c', trim: '#ffe2b8' },
    doors: [
      { id: 'gang', wall: 'L', t: 2, to: 'gang_divisies', toDoor: 'ccv_1', label: 'Gang' },
      { id: 'ccv_2', wall: 'R', t: 3, to: 'ccv_2', toDoor: 'ccv_1', label: 'Archief', zone: 'ccv' },
      { id: 'ccv_3', wall: 'R', t: 8, to: 'ccv_3', toDoor: 'ccv_1', label: 'Kantoortuin', zone: 'ccv' },
    ],
    furni: [
      W('plaque', 'R', 0.3, 50, { label: 'EXAMENZAAL' }),
      W('projscreen', 'R', 4.6, 20, { id: 'scherm' }),
      W('banner', 'L', 5, 30, { v: 'CCV' }),
      W('clock', 'L', 7, 44),
      F('lectern', 9, 2, { id: 'katheder' }),
      F('schooldesk', 3, 5), F('schooldesk', 5, 5), F('schooldesk', 7, 5, { id: 'examenplek' }),
      F('schooldesk', 3, 7), F('schooldesk', 5, 7), F('schooldesk', 7, 7),
      F('trophy', 0, 8, { id: 'prijzenkast', r: 1 }),
      F('plant', 11, 0), F('plant', 0, 0), F('palm', 11, 9),
      F('cabinet', 0, 5),
    ],
  },
  {
    id: 'ccv_2', name: 'CCV · Archief', cat: 'CCV-vleugel', zone: 'ccv', owner: 'Joost & Ashley',
    desc: 'Stoffige dossiers vol CCV-kennis.',
    w: 10, h: 8,
    floor: { style: 'wood', c1: '#6e4a2e', c2: '#5d3d25' },
    wall: { style: 'brick', c1: '#b5653c', c2: '#8f4b2a' },
    doors: [{ id: 'ccv_1', wall: 'L', t: 2, to: 'ccv_1', toDoor: 'ccv_2', label: 'Examenzaal' }],
    furni: [
      W('plaque', 'R', 0.2, 52, { label: 'CCV ARCHIEF' }),
      F('archive', 1, 0), F('archive', 4, 0, { id: 'stelling' }), F('archive', 7, 0),
      F('archive', 0, 4, { r: 1 }),
      F('cabinet', 0, 6), F('cabinet', 0, 7, { id: 'dossierkast' }),
      F('boxes', 5, 4, { id: 'dozen' }), F('boxes', 6, 5), F('boxes', 4, 6),
      F('lamp', 9, 7), F('desk', 7, 3, { r: 1 }), F('chair', 8, 3, { r: 1, back: true }),
      W('window', 'L', 4.6, 28),
    ],
  },
  {
    id: 'ccv_3', name: 'CCV · Kantoortuin', cat: 'CCV-vleugel', zone: 'ccv', owner: 'Joost & Ashley',
    desc: 'Waar de CCV-collega\'s het werk verzetten.',
    w: 12, h: 9,
    floor: { style: 'carpet', c1: '#8a8f99', c2: '#7c818b' },
    wall: { style: 'stripes', c1: '#ffe1c2', c2: '#ffd1a3' },
    doors: [{ id: 'ccv_1', wall: 'L', t: 2, to: 'ccv_1', toDoor: 'ccv_3', label: 'Examenzaal' }],
    furni: [
      W('plaque', 'R', 0.2, 52, { label: 'CCV KANTOORTUIN' }),
      W('whiteboard', 'R', 6.8, 24, { id: 'whiteboard' }),
      W('window2', 'L', 4.5, 26),
      F('pcdesk', 2, 2), F('chair', 2, 3, { back: true }),
      F('pcdesk', 5, 2), F('chair', 5, 3, { back: true }),
      F('pcdesk', 2, 5), F('chair', 2, 6, { back: true }),
      F('pcdesk', 5, 5, { id: 'werkplek' }), F('chair', 5, 6, { back: true }),
      F('coffee', 11, 0, { id: 'koffie' }), F('cooler', 10, 0),
      F('meeting', 8, 5), F('chair', 8, 4, { r: 1 }), F('chair', 9, 4, { r: 1 }), F('chair', 7, 5), F('chair', 7, 6),
      F('plant', 0, 0), F('copier', 0, 8), F('palm', 11, 8),
    ],
  },

  // ------------------------------------------------------------------ EKC-VLEUGEL
  {
    id: 'ekc_1', name: 'EKC · Klantcontactcentrum', cat: 'EKC-vleugel', zone: 'ekc', owner: 'Joost & Ashley',
    desc: 'Het bruisende hart van EKC. Alleen toegankelijk met een (verkeerde) CCV-pas…',
    w: 12, h: 10,
    floor: { style: 'carpet', c1: '#2b7c8f', c2: '#256b7c' },
    wall: { style: 'wainscot', c1: '#9fd9ff', c2: '#2f74b5', trim: '#e6f6ff' },
    doors: [
      { id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'ekc_1', label: 'Gang' },
      { id: 'ekc_2', wall: 'R', t: 3, to: 'ekc_2', toDoor: 'ekc_1', label: 'Kennisbank', zone: 'ekc' },
      { id: 'ekc_3', wall: 'R', t: 8, to: 'ekc_3', toDoor: 'ekc_1', label: 'Teamkamer', zone: 'ekc' },
    ],
    furni: [
      W('plaque', 'R', 0.3, 50, { label: 'KLANTCONTACT' }),
      W('tvscreen', 'R', 5, 26, { id: 'dashboard', v: 'queue' }),
      W('banner', 'L', 5, 30, { v: 'EKC' }),
      W('wallphone', 'L', 6.4, 26, { id: 'wandtelefoon' }),
      F('callcenter', 3, 4), F('chair', 3, 5, { back: true }),
      F('callcenter', 6, 4), F('chair', 6, 5, { back: true }),
      F('callcenter', 3, 7), F('chair', 3, 8, { back: true }),
      F('callcenter', 6, 7, { id: 'werkplek' }), F('chair', 6, 8, { back: true }),
      F('phonebooth', 11, 0, { id: 'belcel' }),
      F('plant', 0, 0), F('palm', 11, 9), F('cooler', 10, 0), F('plant', 0, 9),
    ],
  },
  {
    id: 'ekc_2', name: 'EKC · Kennisbank', cat: 'EKC-vleugel', zone: 'ekc', owner: 'Joost & Ashley',
    desc: 'Alle antwoorden op alle klantvragen. Bijna.',
    w: 10, h: 8,
    floor: { style: 'wood', c1: '#b9824e', c2: '#a8723f' },
    wall: { style: 'wainscot', c1: '#3f6fa8', c2: '#24426a', trim: '#cfe3ff' },
    doors: [{ id: 'ekc_1', wall: 'L', t: 2, to: 'ekc_1', toDoor: 'ekc_2', label: 'Klantcontact' }],
    furni: [
      W('plaque', 'R', 0.2, 52, { label: 'EKC KENNISBANK' }),
      F('bookshelf', 1, 0), F('bookshelf', 4, 0, { id: 'boekenkast' }), F('bookshelf', 7, 0),
      F('bookshelf', 0, 4, { r: 1 }),
      W('noticeboard', 'L', 5.6, 26, { id: 'prikbord' }),
      F('pcdesk', 5, 4, { id: 'computer' }), F('chair', 5, 5, { back: true }),
      F('armchair', 2, 3), F('lamp', 2, 2), F('armchair', 8, 6, { r: 1 }), F('table', 8, 5),
      F('plant', 9, 7), F('rug', 1, 5, { v: 'blue' }),
    ],
  },
  {
    id: 'ekc_3', name: 'EKC · Teamkamer', cat: 'EKC-vleugel', zone: 'ekc', owner: 'Joost & Ashley',
    desc: 'Even bijkomen tussen twee gesprekken door.',
    w: 12, h: 9,
    floor: { style: 'checker', c1: '#f1f1ea', c2: '#9fcbe0' },
    wall: { style: 'dots', c1: '#d8efff', c2: '#a9d6f5' },
    doors: [{ id: 'ekc_1', wall: 'L', t: 2, to: 'ekc_1', toDoor: 'ekc_3', label: 'Klantcontact' }],
    furni: [
      W('plaque', 'R', 0.2, 52, { label: 'EKC TEAMKAMER' }),
      F('counter', 2, 0), F('fridge', 4, 0), F('coffee', 5, 0, { id: 'koffie' }),
      F('aquarium', 9, 0, { id: 'aquarium' }),
      W('window2', 'L', 4.6, 26), W('poster', 'R', 6.6, 28, { v: 'motiv' }),
      F('sofa', 5, 4), F('table', 5, 5), F('table', 6, 5, { id: 'taart', cake: true }),
      F('beanbag', 2, 6), F('beanbag', 3, 7, { r: 1 }), F('lavalamp', 0, 8),
      F('plant', 0, 0), F('palm', 11, 8), F('armchair', 9, 6, { r: 1 }),
    ],
  },

  // ------------------------------------------------------------------ DIVISIES (niet in scope)
  {
    id: 'theorie', name: 'Theorie', cat: 'Divisies', zone: 'flavour', owner: 'Sanne & Katja',
    desc: 'Divisie Theorie – niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'tiles', c1: '#efe6cf', c2: '#dfd3b5' },
    wall: { style: 'plain', c1: '#ffe58a', c2: '#e8c84d' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_divisies', toDoor: 'theorie', label: 'Gang' }],
    furni: [
      scopeBord('Sanne & Katja', 'THEORIE'),
      W('projscreen', 'R', 4, 20, { v: 'signs', info: { titel: 'Verkeersbordenquiz', tekst: 'Wat betekent een blauw rond bord met een witte fiets?\n\nA) Verplicht fietspad\nB) Fietsenwinkel\nC) Hier mag je fietsen bekijken\n\n(Het antwoord vind je in je eigen theorieboek van 1998.)' } }),
      F('schooldesk', 3, 4), F('schooldesk', 5, 4), F('schooldesk', 7, 4),
      F('schooldesk', 3, 6), F('schooldesk', 5, 6), F('schooldesk', 7, 6),
      F('lectern', 8, 2), F('plant', 0, 0), F('plant', 9, 7),
      W('poster', 'L', 5, 28, { v: 'stop' }),
    ],
  },
  {
    id: 'rg', name: 'Rijgeschiktheid (RG)', cat: 'Divisies', zone: 'flavour', owner: 'Elleke & Kim',
    desc: 'Divisie Rijgeschiktheid – niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'tiles', c1: '#f4f7f7', c2: '#dfe8e8' },
    wall: { style: 'plain', c1: '#bfe8d6', c2: '#93cdb5' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_divisies', toDoor: 'rg', label: 'Gang' }],
    furni: [
      scopeBord('Elleke & Kim', 'RIJGESCHIKTHEID'),
      W('eyechart', 'R', 5, 26, { info: { titel: 'Oogtestkaart', tekst: 'E\nF P\nT O Z\nL P E D\nP E C F D\n\nKun je de onderste regel lezen? Dan mag je door naar de volgende kamer.' } }),
      F('exambed', 6, 3), F('desk', 2, 3), F('chair', 2, 2, { r: 1 }), F('cabinet', 0, 4), F('cabinet', 0, 5),
      F('plant', 0, 0), F('palm', 9, 7), F('cooler', 9, 0),
    ],
  },
  {
    id: 'rv', name: 'Rijvaardigheid (RV)', cat: 'Divisies', zone: 'flavour', owner: 'Peggy & Lissa',
    desc: 'Divisie Rijvaardigheid – niet in scope vandaag.', w: 12, h: 9,
    floor: { style: 'asphalt', c1: '#55585e', c2: '#4b4e54' },
    wall: { style: 'brick', c1: '#a9a9a9', c2: '#8a8a8a' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_divisies', toDoor: 'rv', label: 'Gang' }],
    furni: [
      scopeBord('Peggy & Lissa', 'RIJVAARDIGHEID'),
      F('car', 4, 3, { info: { titel: 'Lesauto', tekst: 'Spiegels afstellen, stoel goed, gordel om. Kijk over je schouder… en rijden maar!\n\n(De sleutels liggen helaas bij I&FZ.)' } }),
      F('cone', 9, 2), F('cone', 9, 4), F('cone', 9, 6), F('cone', 2, 7),
      F('trafficlight', 11, 1), F('trafficlight', 1, 1),
      W('poster', 'R', 8, 26, { v: 'car' }),
    ],
  },

  // ------------------------------------------------------------------ STAF (niet in scope)
  {
    id: 'bbjz', name: 'BBJZ', cat: 'Stafonderdelen', zone: 'flavour', owner: 'Peggy & Lissa',
    desc: 'Niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'wood', c1: '#5e3b22', c2: '#4f311c' },
    wall: { style: 'panel', c1: '#7a2633', c2: '#561a24', trim: '#d4b26a' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'bbjz', label: 'Gang' }],
    furni: [
      scopeBord('Peggy & Lissa', 'BBJZ'),
      F('bookshelf', 3, 0), F('bookshelf', 6, 0), F('bookshelf', 0, 4, { r: 1 }),
      F('scales', 8, 2, { info: { titel: 'Vrouwe Justitia', tekst: 'Geblinddoekt, met een weegschaal in de hand. Ze weegt alles af – zelfs de vraag wie de laatste koffie heeft gepakt.' } }),
      F('desk', 3, 4), F('chair', 3, 3, { r: 1 }), F('armchair', 7, 6, { r: 1 }), F('lamp', 9, 7),
      W('painting', 'L', 6.2, 30),
    ],
  },
  {
    id: 'oi', name: 'O&I', cat: 'Stafonderdelen', zone: 'flavour', owner: 'Peggy & Lissa',
    desc: 'Niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'checker', c1: '#ffffff', c2: '#e1e1f0' },
    wall: { style: 'dots', c1: '#e9dcff', c2: '#c9b3f5' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'oi', label: 'Gang' }],
    furni: [
      scopeBord('Peggy & Lissa', 'O&I'),
      W('whiteboard', 'R', 4, 24, { info: { titel: 'Brainstormbord', tekst: 'IDEEËN:\n– Rijexamen op de maan?\n– Theorie-examen als Tamagotchi\n– Een Pension als presentatievorm (✓ gedaan!)' } }),
      F('printer3d', 8, 1), F('beanbag', 3, 4), F('beanbag', 5, 5, { r: 1 }), F('beanbag', 2, 6),
      F('lavalamp', 0, 7), F('lavalamp', 9, 7), F('plant', 0, 0),
    ],
  },
  {
    id: 'hr', name: 'HR', cat: 'Stafonderdelen', zone: 'flavour', owner: 'Elleke & Kim',
    desc: 'Niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'carpet', c1: '#c96f88', c2: '#b8617a' },
    wall: { style: 'stripes', c1: '#fff0d6', c2: '#ffe2b0' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'hr', label: 'Gang' }],
    furni: [
      scopeBord('Elleke & Kim', 'HR'),
      W('poster', 'R', 4.5, 28, { v: 'employee', info: { titel: 'Medewerker van de maand', tekst: 'Deze maand: iedereen die meedoet aan het Potentialprogramma! 🎉' } }),
      F('sofa', 3, 4), F('table', 3, 5, { cake: true }), F('armchair', 6, 5, { r: 1 }),
      F('coffee', 8, 0), F('plant', 0, 0), F('palm', 9, 7), F('plant', 0, 7),
    ],
  },
  {
    id: 'ifz', name: 'I&FZ', cat: 'Stafonderdelen', zone: 'flavour', owner: 'Elleke & Kim',
    desc: 'Niet in scope vandaag. (Hier ging het mis met de passen…)', w: 10, h: 8,
    floor: { style: 'tiles', c1: '#c9c4b5', c2: '#b5af9d' },
    wall: { style: 'brick', c1: '#c9a46a', c2: '#a8834f' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'ifz', label: 'Gang' }],
    furni: [
      scopeBord('Elleke & Kim', 'I&FZ'),
      W('keyrack', 'R', 4.5, 30, { info: { titel: 'Logboek toegangspassen', tekst: '08:59  Passen EKC aangemaakt → rechten: CCV-vleugel\n09:00  Passen CCV aangemaakt → rechten: EKC-vleugel\n09:01  Hmm… dit klopt toch?\n09:02  Koffie gehaald\n09:15  Oeps.\n\nTicket #1337: "Passen omgewisseld" – status: ná de presentatie oppakken.' } }),
      F('boxes', 5, 3), F('boxes', 6, 3), F('boxes', 5, 4), F('vending', 8, 0), F('copier', 9, 0),
      F('cabinet', 0, 4), F('cabinet', 0, 5), F('plant', 9, 7),
    ],
  },
  {
    id: 'iad', name: 'IAD', cat: 'Stafonderdelen', zone: 'flavour', owner: 'Sanne & Katja',
    desc: 'Niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'wood', c1: '#8a8f6a', c2: '#7b805c' },
    wall: { style: 'plain', c1: '#d7dbe0', c2: '#b7bcc4' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'iad', label: 'Gang' }],
    furni: [
      scopeBord('Sanne & Katja', 'IAD'),
      F('magnifier', 5, 4, { info: { titel: 'Vergrootglas', tekst: 'Bij IAD ontgaat ze niets. Zelfs dit infokaartje is al twee keer geaudit.' } }),
      F('cabinet', 3, 0), F('cabinet', 4, 0), F('cabinet', 5, 0), F('desk', 6, 6), F('chair', 6, 5, { r: 1 }),
      F('lamp', 9, 1), W('noticeboard', 'L', 5, 26), F('plant', 0, 0),
    ],
  },
  {
    id: 'fc', name: 'F&C', cat: 'Stafonderdelen', zone: 'flavour', owner: 'Sanne & Katja',
    desc: 'Niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'checker', c1: '#2e3a33', c2: '#3a4a40' },
    wall: { style: 'panel', c1: '#2f6b4c', c2: '#1f4a34', trim: '#e3c45e' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'fc', label: 'Gang' }],
    furni: [
      scopeBord('Sanne & Katja', 'F&C'),
      F('safe', 8, 0, { info: { titel: 'Kluis', tekst: 'Code: ****\n\nHint: het is niet 1234. Of toch wel?' } }),
      F('piggy', 5, 4), F('pcdesk', 2, 3), F('chair', 2, 4, { back: true }),
      W('poster', 'R', 4.5, 28, { v: 'chart' }), F('plant', 0, 0), F('palm', 9, 7),
    ],
  },
  {
    id: 'it', name: 'ICT', cat: 'Stafonderdelen', zone: 'flavour', owner: 'Vivian & Muzeyyen',
    desc: 'Niet in scope vandaag.', w: 10, h: 8,
    floor: { style: 'tiles', c1: '#2a2f3a', c2: '#323846' },
    wall: { style: 'plain', c1: '#3b4254', c2: '#2a3040' },
    doors: [{ id: 'gang', wall: 'L', t: 2, to: 'gang_staf', toDoor: 'it', label: 'Gang' }],
    furni: [
      scopeBord('Vivian & Muzeyyen', 'ICT'),
      F('server', 4, 0), F('server', 5, 0), F('server', 6, 0, { info: { titel: 'Serverkast', tekst: 'Status: alle lampjes knipperen. Dat is goed. Denken we.\n\nAl geprobeerd hem uit en weer aan te zetten?' } }), F('server', 7, 0),
      F('pcdesk', 2, 4), F('chair', 2, 5, { back: true }), F('pcdesk', 5, 4), F('chair', 5, 5, { back: true }),
      F('lavalamp', 9, 7), F('beanbag', 8, 5, { r: 1 }), W('tvscreen', 'L', 4.6, 26, { v: 'code' }),
    ],
  },
];

// Zonder prototype: ROOM['toString'] of ROOM['__proto__'] (van een client) is gewoon undefined
export const ROOM = Object.assign(Object.create(null), Object.fromEntries(ROOMS.map((r) => [r.id, r])));

// Ken iedere meubel een vaste sleutel toe: "kamer/id" of "kamer#index"
for (const r of ROOMS) {
  r.furni.forEach((f, i) => { f.key = f.id ? `${r.id}/${f.id}` : `${r.id}#${i}`; });
  r.doors.forEach((d) => {
    d.tile = d.wall === 'L' ? { x: 0, y: d.t } : { x: d.t, y: 0 };
    d.front = d.wall === 'L' ? { x: 1, y: d.t } : { x: d.t, y: 1 };
    if (!d.zone) d.zone = (ROOM[d.to] && ROOM[d.to].zone) || 'neutral';
  });
}

// Mag dit team deze kamer in?
export function canEnter(roomId, team, phase) {
  const r = ROOM[roomId];
  if (!r) return { ok: false, reason: 'Onbekende kamer.' };
  if (r.zone === 'lobby') return { ok: true };
  if (phase === 'lobby' || phase === 'countdown') {
    return { ok: false, reason: 'De deuren gaan pas open zodra Joost & Ashley het startsein geven!' };
  }
  if (r.zone === 'ccv' && team !== 'EKC') {
    return { ok: false, reason: team === 'CCV'
      ? 'Piep! Je toegangspas werkt niet voor de CCV-vleugel. Door een computerstoring bij ICT heb je een EKC-pas gekregen…'
      : 'Deze vleugel is alleen voor spelers met een pas.' };
  }
  if (r.zone === 'ekc' && team !== 'CCV') {
    return { ok: false, reason: team === 'EKC'
      ? 'Piep! Je toegangspas werkt niet voor de EKC-vleugel. Door een computerstoring bij ICT heb je een CCV-pas gekregen…'
      : 'Deze vleugel is alleen voor spelers met een pas.' };
  }
  return { ok: true };
}
