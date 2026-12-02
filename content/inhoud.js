// =====================================================================
//  POTENTIAL PENSION – INHOUD
//  Dit is HET bestand om de definitieve vragen in te zetten.
//  Alleen de server leest dit bestand: de juiste antwoorden komen dus
//  nooit in de browser van spelers terecht.
//
//  Per vraag:
//    vraag       de vraag die het team te zien krijgt
//    type        'keuze' (meerkeuze) of 'open'
//    opties      (bij keuze) lijst met antwoordopties, A t/m D
//    antwoord    (bij keuze) de letter van het juiste antwoord, bv. 'B'
//                (bij open)  lijst met goedgekeurde antwoorden; hoofdletters,
//                spaties en leestekens maken niet uit
//    uitleg      (optioneel) korte toelichting die na een goed antwoord verschijnt
//    infokaart   de informatie die het ANDERE team in een kamer kan vinden
//    vindplaats  'kamer/meubel-id' – waar de infokaart verstopt zit
//                (zie shared/world.js; ids staan bij de meubels als id:'...')
//
//  Team CCV beantwoordt de CCV-vragen, maar de infokaarten liggen in de
//  CCV-vleugel… waar alleen Team EKC naar binnen kan. En andersom.
// =====================================================================

const ph = (team, nr) => `[PLACEHOLDER] ${team}-vraag ${nr}. Hier komt straks een echte vraag over ${team === 'CCV' ? 'de Contactcommissie Vakbekwaamheid' : 'het Expertisecentrum Klant Contact'}.`;
const opties = (team, nr) => ['A', 'B', 'C', 'D'].map((l) => `${team} antwoord ${l} (vraag ${nr})`);
const kaart = (team, nr, juist, plek) => ({
  titel: `${team}-weetje #${nr}`,
  tekst: `[PLACEHOLDER] Hier staat straks informatie over ${team}, gevonden in: ${plek}.\n\nVoor het testen: het juiste antwoord op ${team}-vraag ${nr} is "${juist}".`,
});

function keuze(team, nr, letter, plek, vindplaats) {
  const o = opties(team, nr);
  return {
    vraag: ph(team, nr), type: 'keuze', opties: o, antwoord: letter,
    uitleg: `[PLACEHOLDER] Korte uitleg bij ${team}-vraag ${nr}.`,
    infokaart: kaart(team, nr, o['ABCD'.indexOf(letter)], plek), vindplaats,
  };
}
function open(team, nr, antwoorden, plek, vindplaats) {
  return {
    vraag: ph(team, nr) + ' (open vraag – typ het antwoord)', type: 'open', antwoord: antwoorden,
    uitleg: `[PLACEHOLDER] Korte uitleg bij ${team}-vraag ${nr}.`,
    infokaart: kaart(team, nr, antwoorden[0], plek), vindplaats,
  };
}

export default {
  // Maximale speelduur
  speelduurMinuten: 15,

  // Puntentelling
  punten: {
    goed: 100,              // goed antwoord
    fout: -20,              // fout antwoord (score zakt nooit onder 0)
    foutPauzeSeconden: 20,  // na een fout antwoord is die vraag even geblokkeerd voor het team
    delen: 40,              // een (nieuwe) infokaart via de Buizenpost naar het andere team sturen
    assist: 25,             // extra bonus voor de deler als het andere team die vraag daarna goed beantwoordt
  },

  // Laat op een infokaart zien bij welke vraag (van het andere team) hij hoort
  toonVraagnummerOpInfokaart: true,

  // Team-maximum. Meer spelers? Die worden 'Gast' (kunnen rondlopen, niet scoren).
  maxPerTeam: 4,

  vragen: {
    CCV: [
      keuze('CCV', 1, 'C', 'het projectiescherm in de Examenzaal', 'ccv_1/scherm'),
      keuze('CCV', 2, 'A', 'de katheder in de Examenzaal', 'ccv_1/katheder'),
      keuze('CCV', 3, 'D', 'een examenplek in de Examenzaal', 'ccv_1/examenplek'),
      keuze('CCV', 4, 'B', 'de prijzenkast in de Examenzaal', 'ccv_1/prijzenkast'),
      open('CCV', 5, ['vakbekwaamheid', 'vakbekwaam'], 'de archiefstelling in het Archief', 'ccv_2/stelling'),
      keuze('CCV', 6, 'A', 'de verhuisdozen in het Archief', 'ccv_2/dozen'),
      keuze('CCV', 7, 'C', 'de dossierkast in het Archief', 'ccv_2/dossierkast'),
      keuze('CCV', 8, 'B', 'het whiteboard in de Kantoortuin', 'ccv_3/whiteboard'),
      open('CCV', 9, ['1995', 'negentienvijfennegentig'], 'de koffieautomaat in de Kantoortuin', 'ccv_3/koffie'),
      keuze('CCV', 10, 'D', 'een computerwerkplek in de Kantoortuin', 'ccv_3/werkplek'),
    ],
    EKC: [
      keuze('EKC', 1, 'B', 'het wachtrij-dashboard in het Klantcontactcentrum', 'ekc_1/dashboard'),
      keuze('EKC', 2, 'D', 'de wandtelefoon in het Klantcontactcentrum', 'ekc_1/wandtelefoon'),
      keuze('EKC', 3, 'A', 'een klantcontactplek in het Klantcontactcentrum', 'ekc_1/werkplek'),
      open('EKC', 4, ['klantcontact', 'klant contact'], 'de belcel in het Klantcontactcentrum', 'ekc_1/belcel'),
      keuze('EKC', 5, 'C', 'de boekenkast in de Kennisbank', 'ekc_2/boekenkast'),
      keuze('EKC', 6, 'B', 'het prikbord in de Kennisbank', 'ekc_2/prikbord'),
      keuze('EKC', 7, 'A', 'de computer in de Kennisbank', 'ekc_2/computer'),
      keuze('EKC', 8, 'D', 'de koffieautomaat in de Teamkamer', 'ekc_3/koffie'),
      open('EKC', 9, ['tamagotchi'], 'de taart in de Teamkamer', 'ekc_3/taart'),
      keuze('EKC', 10, 'C', 'het aquarium in de Teamkamer', 'ekc_3/aquarium'),
    ],
  },
};
