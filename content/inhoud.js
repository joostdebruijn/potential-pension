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
//
//  Bronnen: gespreksverslagen CCV binnendienst, CCV buitendienst,
//  EKC communicatie en EKC klantenservice, het Naslagwerk CCV en EKC
//  (december 2026) en de presentatie Divisie CCV (18 november 2026).
// =====================================================================

export default {
  // Maximale speelduur
  speelduurMinuten: 15,

  // Puntentelling
  punten: {
    goed: 100,              // goed antwoord, nadat het team de infokaart via de Buizenpost kreeg
    goedZonderKaart: 50,    // goed antwoord zonder (ontvangen) infokaart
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
    // =================================================================
    //  CCV-vragen (infokaarten liggen in de CCV-vleugel)
    // =================================================================
    CCV: [
      {
        vraag: 'Iedereen denkt bij CCV aan vrachtwagens en bussen. Toch staat er bij de theorie-examens van 2025 iets heel anders op de TWEEDE plek. Welk theorie-examen werd na Vrachtauto/Bus het vaakst afgenomen?',
        type: 'keuze',
        opties: ['Taxi', 'Gevaarlijke stoffen (ADR)', 'Recreatievaart', 'Ondernemers in het transport'],
        antwoord: 'C',
        uitleg: 'Recreatievaart: bijna 32.000 theorie-examens (vaarbewijs!). Alleen Vrachtauto/Bus (ruim 61.000) scoort hoger. In totaal nam CCV in 2025 ruim 156.000 theorie- en ruim 55.000 praktijkexamens af.',
        infokaart: {
          titel: 'Top 5 theorie-examens CCV (2025)',
          tekst: 'Afgenomen theorie-examens in 2025:\n\n1. Vrachtauto/Bus: 61.988\n2. Recreatievaart: 31.967\n3. Taxi: 15.838\n4. Gevaarlijke stoffen: 13.514\n5. Ondernemers: 11.650\n\nTotaal: ruim 156.000 theorie-examens. Daarnaast ruim 55.000 praktijkexamens.',
        },
        vindplaats: 'ccv_1/scherm',
      },
      {
        vraag: 'CCV stond ooit voor "Contactcommissie Chauffeurs Vakbekwaamheid". Waarom communiceert het CBR die betekenis niet meer naar buiten?',
        type: 'keuze',
        opties: [
          'Om verwarring met het Centrum voor Criminaliteitspreventie en Veiligheid (ook CCV) te voorkomen',
          'De commissie is opgeheven, dus de naam is juridisch niet meer toegestaan',
          'CCV is een merk geworden en "Chauffeurs" dekt de lading niet meer: er zijn ook examens voor schippers, vliegers en radiozendamateurs',
          'Het ministerie wil niet dat de naam CBR naast een andere organisatienaam wordt gebruikt',
        ],
        antwoord: 'C',
        uitleg: 'De afkorting is behouden omdat CCV in de branche een sterk en herkenbaar merk is. De letters zelf hebben geen waarde meer: het portfolio is veel breder dan chauffeurs alleen.',
        infokaart: {
          titel: 'Waar komt CCV vandaan?',
          tekst: 'CCV is ontstaan uit een voormalige overheidscommissie die de examenpakketten voor chauffeurs samenstelde: de Contactcommissie Chauffeurs Vakbekwaamheid. Rond 2009 werd CCV geïntegreerd in het CBR.\n\nDe naam bleef, want CCV is in de branche een herkenbaar MERK. Maar de afkorting zelf zegt niets meer: CCV examineert nu ook schippers, vliegers, maritieme radiocommunicatie, radiozendamateurs en ondernemers in het transport.',
        },
        vindplaats: 'ccv_4/boot',
      },
      {
        vraag: 'Een B-examinator van Rijvaardigheid neemt zo\'n acht examens per dag af. Hoe ziet de dag van een CCV-examinator eruit?',
        type: 'keuze',
        opties: [
          '8 examens van 55 minuten, met een tablet op schoot',
          '5 examens van 85 minuten, waarvan 60 minuten rijden, zonder tablet of schrift',
          '6 examens van 75 minuten, waarvan 50 minuten rijden, met een digitaal beoordelingsformulier',
          '4 examens van 2 uur, inclusief een theoriedeel in de cabine',
        ],
        antwoord: 'B',
        uitleg: 'Vijf examens van 85 minuten, waarvan 60 minuten rijden. Er gaat geen tablet of schrift mee: alles moet onthouden worden. Of zoals een collega zei: "Een examinator gaat vijf keer per dag over mensenlevens."',
        infokaart: {
          titel: 'Een dag op pad met een CCV-examinator',
          tekst: 'Een CCV-examinator neemt VIJF examens per dag af. Elk examen duurt 85 minuten, waarvan 60 minuten rijden (een B-examinator bij RV doet er acht).\n\nEr gaan geen tablets of schriften mee: alles moet onthouden worden. Dat vraagt continue alertheid.\n\nDe examens vinden vaak plaats op een POL (praktijk op locatie): een "mini-CBR voor één dag", bijvoorbeeld bij een wegrestaurant. Sommige examinatoren rijden op tientallen locaties, elk met eigen routekennis.\n\nNieuwe examinatoren vinden is lastig: je hebt technische én communicatieve vaardigheden nodig, en de arbeidsmarkt is krap.',
        },
        vindplaats: 'ccv_4/vrachtwagen',
      },
      {
        vraag: 'Je wilt CCV-examinator worden en taxi\'s, bussen en trekker-opleggers beoordelen. Welke route moet je afleggen?',
        type: 'keuze',
        opties: [
          'Minstens vijf jaar ervaring als beroepschauffeur, daarna direct de CCV-opleiding',
          'Een rijbewijs CE en Code 95, plus een assessment bij de LTP Raad',
          'Twee jaar rijinstructeur voor het groot rijbewijs, daarna een stage bij een opleider',
          'Vier maanden basisopleiding, dan een jaar B-examinator (auto), pas daarna de CCV-opleiding',
        ],
        antwoord: 'D',
        uitleg: 'Iedereen begint als B-examinator, en daarna blijven CCV-examinatoren zo\'n tien dagen per jaar reguliere B-examens rijden. Daar loopt nu een inhaalslag. Tijdens corona ontstonden grote achterstanden en kregen beroepsexamens voorrang, waardoor sommige collega\'s jarenlang geen B-examen meer reden. Tot 2027 worden alle CCV-examinatoren daarom opnieuw bevoegd gemaakt voor B/BE, met drie coachingsdagen per persoon. Die dagen gaan wel van de examencapaciteit af.',
        infokaart: {
          titel: 'Zo word je CCV-examinator',
          tekst: '1. Je start met VIER MAANDEN opleiding: alles om het examenproces soepel en rechtvaardig te laten verlopen.\n2. Daarna werk je EEN JAAR als B-examinator (auto).\n3. Pas dan kun je doorstromen naar de specifieke opleiding tot CCV-examinator.\n\nWie eenmaal CCV-examinator is, moet blijven bijleren: stages per voertuig (tractor, LZV, taxi, directiechauffeur), intervisie en een jaarlijkse controle. Elke CCV-collega rijdt tractor, taxi, bus met aanhanger én trekker-oplegger.',
        },
        vindplaats: 'ccv_4/trekker',
      },
      {
        vraag: 'Code 95 halen is één ding, Code 95 houden is een ander. Hoeveel UUR nascholing moet een beroepschauffeur elke vijf jaar volgen om zijn Code 95 te behouden? (typ een getal)',
        type: 'open',
        antwoord: ['35', '35 uur', 'vijfendertig', 'vijfendertig uur'],
        uitleg: '35 uur nascholing per vijf jaar. Die nascholing wordt verzorgd door erkende opleiders, en CCV certificeert die opleidingen en houdt er toezicht op. Code 95 laat zien hoe sterk Europa het werk van CCV stuurt. De volgende verandering komt er al aan: de 4e Europese Rijbewijsrichtlijn heeft gevolgen voor de examens. En wat moet je nog toetsen als vrachtwagens steeds meer rijhulpsystemen krijgen?',
        infokaart: {
          titel: 'Code 95: halen en houden',
          tekst: 'Code 95 is de aantekening op het rijbewijs van beroepschauffeurs (Europese richtlijn).\n\nHALEN (basiskwalificatie): theorie-examens, praktijktoetsen en een praktijkexamen.\n\nHOUDEN: elke 5 jaar 35 uur nascholing, via praktijktrainingen en theoriecursussen.\n\nDe examens neemt het CBR zelf af. De nascholing wordt verzorgd door erkende opleiders, onder toezicht van het CBR.\n\nOp komst: de 4e Europese Rijbewijsrichtlijn, met gevolgen voor de examens.',
        },
        vindplaats: 'ccv_2/stelling',
      },
      {
        vraag: 'Het CCV-Serviceteam kromp de afgelopen jaren van 19 naar 9 medewerkers. Welke taak is daarbij "verhuisd" naar de RDW?',
        type: 'keuze',
        opties: [
          'Het printen en versturen van passen',
          'De eerstelijns telefonische klantenservice',
          'Het registreren van Code 95 op het rijbewijs',
          'Het toezicht op nascholingscursussen',
        ],
        antwoord: 'A',
        uitleg: 'Het printen en versturen van passen ging naar de RDW. De eerstelijns telefonie verhuisde ook, maar naar de CBR-Klantenservice in Arnhem. Het Serviceteam doet nu vooral tweede- en derdelijns support.',
        infokaart: {
          titel: 'Het CCV-Serviceteam',
          tekst: 'Het Serviceteam is gekrompen van 19 naar 9 medewerkers. Waarom?\n\n• De eerstelijns telefonische ondersteuning is overgegaan naar de Klantenservice in Arnhem.\n• Door digitalisering is er minder administratief werk.\n• Het printen en versturen van passen is overgegaan naar de RDW.\n\nNu doet het team vooral tweede- en derdelijns support, verzoeken rond examens, certificaten en vrijstellingen, en het onderhoud van de kennisbank.',
        },
        vindplaats: 'ccv_2/dozen',
      },
      {
        vraag: 'De externe LTP Raad (Logistiek, Transport en Personenvervoer) adviseert CCV en bestaat uit vijf "kamers". Welke kamer bestaat NIET?',
        type: 'keuze',
        opties: ['Kamer Water', 'Kamer T', 'Kamer Spoor', 'Kamer Luchtvaart'],
        antwoord: 'C',
        uitleg: 'Een Kamer Spoor is er (nog) niet. De vijf kamers zijn Weg, Water, Luchtvaart, T en Recreatievaart. Examens over veiligheid op het spoor komen er misschien wél bij als nieuw product.',
        infokaart: {
          titel: 'De LTP Raad',
          tekst: 'CCV heeft een externe raad met sociale partners: de Logistiek, Transport en Personenvervoer Raad (LTP Raad).\n\nDe LTP Raad heeft vijf kamers:\n• Kamer Weg\n• Kamer Water\n• Kamer Luchtvaart\n• Kamer T (tractor)\n• Kamer Recreatievaart\n\nToekomstmuziek: examens over veiligheid op het spoor komen mogelijk als nieuw product. Een eigen kamer is daar nog niet voor.',
        },
        vindplaats: 'ccv_2/dossierkast',
      },
      {
        vraag: 'Het sneeuwt flink en het CBR annuleert alle B-examens. Wat doet CCV met de taxi-examens van die dag?',
        type: 'keuze',
        opties: [
          'Ook annuleren: veiligheid gaat voor, overal hetzelfde beleid',
          'Laten doorgaan: juist bij sneeuw is er veel vraag naar taxi\'s',
          'Omzetten naar een examen in de rijsimulator',
          'Alleen het theoriedeel laten doorgaan, het rijden verplaatsen',
        ],
        antwoord: 'B',
        uitleg: 'Taxi-examens gaan door: bij sneeuw worden taxi\'s juist veel gebruikt. CCV heeft de naam eigenwijs te zijn, maar dit soort verschillen zijn uitlegbaar door productvariatie, wetgeving en de praktijk van de branche.',
        infokaart: {
          titel: 'Eigenwijs? Of gewoon anders?',
          tekst: 'CCV staat binnen het CBR bekend als eigenwijs en eigenzinnig. Maar wie van binnenuit meekijkt, ziet dat de verschillen uitlegbaar zijn.\n\nVoorbeeld: bij flinke sneeuwval worden B-examens geannuleerd, maar taxi-examens gaan WEL door. Die diensten worden dan juist veel gebruikt.\n\nDe samenwerking met Rijvaardigheid wordt steeds natuurlijker ("één CBR"). Het werkt vooral omdat het iets oplevert, niet omdat het moet.',
        },
        vindplaats: 'ccv_3/whiteboard',
      },
      {
        vraag: 'Op de tactische agenda van CCV staan onder meer beeldbrieven, nieuwe uitslagformulieren, datagedreven dashboards en risicogestuurd toezicht. Van welke schaarse factor BUITEN de divisie hangt het tempo daarvan vooral af?',
        type: 'keuze',
        opties: [
          'Goedkeuring door de LTP Raad',
          'IV-capaciteit',
          'Budget van het ministerie van IenW',
          'Het aantal beschikbare freelancers',
        ],
        antwoord: 'B',
        uitleg: 'IV-capaciteit. CCV schakelt daarvoor niet rechtstreeks, maar via Demand/Supply. Dat geldt voor EKC net zo: bij beide onderdelen zijn IV-capaciteit, prioritering en duidelijke rollen voorwaarden voor vernieuwing. Wie over de grenzen van het eigen onderdeel kijkt, ziet dat iedereen om dezelfde schaarse capaciteit vraagt.',
        infokaart: {
          titel: 'De tactische agenda van CCV (2026-2027)',
          tekst: '• Klantreizen uitwerken voor de belangrijkste producten\n• AI inzetten bij het opstellen van examens en vraagvarianten\n• Verbeterde uitslagformulieren\n• Beeldbrieven voor betere klantcommunicatie\n• Vernieuwde dashboards (datagedreven werken)\n• De impact van de 4e Europese Rijbewijsrichtlijn\n• Risicogestuurd toezicht\n\nDe realisatie hangt sterk af van de beschikbare IV-capaciteit. CCV schakelt daarvoor niet rechtstreeks, maar via Demand/Supply.',
        },
        vindplaats: 'ccv_3/koffie',
      },
      {
        vraag: 'CCV certificeert de opleiders die Code 95-nascholing geven en houdt er toezicht op. Eerstelijns toezicht kijkt naar de procesaspecten. Waar richt het tweedelijns toezicht zich op?',
        type: 'keuze',
        opties: [
          'De financiële administratie van de opleider',
          'De rijvaardigheid van de instructeurs',
          'De klanttevredenheid van de cursisten',
          'De didactische aspecten van de nascholing',
        ],
        antwoord: 'D',
        uitleg: 'Tweedelijns toezicht kijkt naar de didactiek: hoe goed wordt er lesgegeven? Waarnemingen worden getoetst aan een Raamwerk (revisie in 2027) en altijd schriftelijk bevestigd aan de opleider, met een mogelijke sanctieladder. Een leuk extraatje: er bestaat ook een complimentenbrief.',
        infokaart: {
          titel: 'Certificering & Toezicht (C&T)',
          tekst: 'C&T certificeert opleidingen en praktijktoetsen en houdt toezicht op de uitvoering.\n\nToezicht op nascholing gebeurt in twee lijnen:\n• EERSTELIJNS: focus op de procesaspecten\n• TWEEDELIJNS: focus op de didactische aspecten\n\nWaarnemingen worden getoetst aan een Raamwerk en altijd schriftelijk bevestigd aan de opleider. Er is een sanctieladder, maar ook een complimentenbrief.',
        },
        vindplaats: 'ccv_3/werkplek',
      },
    ],

    // =================================================================
    //  EKC-vragen (infokaarten liggen in de EKC-vleugel)
    // =================================================================
    EKC: [
      {
        vraag: 'Op een drukke dag laat het dashboard van de Klantenservice een piek zien. Hoeveel telefoongesprekken per UUR verwerkt de Klantenservice op zo\'n piekmoment?',
        type: 'keuze',
        opties: ['Ongeveer 120', 'Ongeveer 200', 'Ongeveer 350', 'Ongeveer 600'],
        antwoord: 'C',
        uitleg: 'Ongeveer 350 gesprekken per uur. Ongeveer 160 medewerkers verwerken samen 12.000 tot 13.000 telefoontjes per week. Elk probleem elders in het CBR is hier vrijwel direct te merken.',
        infokaart: {
          titel: 'De Klantenservice in cijfers',
          tekst: '• Ongeveer 160 medewerkers\n• 12.000 tot 13.000 telefoontjes per WEEK\n• Pieken van circa 350 gesprekken per UUR\n\nDe Klantenservice is de seismograaf van het CBR: problemen of veranderingen in processen en systemen leiden vrijwel direct tot extra klantcontact.',
        },
        vindplaats: 'ekc_1/dashboard',
      },
      {
        vraag: 'Een belangrijke KPI van de Klantenservice heet AHT. Waar staat AHT voor? (typ het volledig uit, in het Engels)',
        type: 'open',
        antwoord: ['average handling time', 'average handle time'],
        uitleg: 'Average Handling Time: de gemiddelde afhandeltijd van een gesprek, iets meer dan 8 minuten. Maar een cijfer vraagt altijd om duiding. Ligt het aan gedrag, kennis, complexere vragen of haperende systemen?',
        infokaart: {
          titel: 'Sturen op AHT',
          tekst: 'De Klantenservice is sterk datagedreven. Een belangrijke KPI is de AHT: de Average Handling Time, oftewel de gemiddelde afhandeltijd van een gesprek. Die ligt rond de 8 minuten.\n\nWeek- en maandrapportages maken ontwikkelingen zichtbaar. Maar een aanhoudende afwijking kan veel oorzaken hebben: gedrag, kennis, complexere klantvragen of problemen in systemen. Tactisch leiderschap = sturen op het cijfer zónder de mens erachter te vergeten.',
        },
        vindplaats: 'ekc_1/wandtelefoon',
      },
      {
        vraag: 'Haperende systemen en storingen kosten de Klantenservice elke dag capaciteit. Hoeveel inzet gaat er naar schatting DAGELIJKS verloren door storingen?',
        type: 'keuze',
        opties: ['0,2 fte', '1,8 fte', '5 fte', '12 fte'],
        antwoord: 'B',
        uitleg: 'Ongeveer 1,8 fte per dag. Binnen het project Verbind, dat op de Jigseye-roadmap staat, wordt daarom gewerkt aan vervanging van software. Daarbij wordt onderzocht hoe AI kan helpen: antwoorden voorstellen tijdens het telefoongesprek, een klantkaart opbouwen en een samenvatting van het gesprek maken.',
        infokaart: {
          titel: 'Technologie op de werkplek',
          tekst: 'Storingen kosten de Klantenservice naar schatting dagelijks 1,8 fte aan inzet.\n\nBinnen het project Verbind, dat op de Jigseye-roadmap staat, wordt gewerkt aan vervanging van software. Daarbij wordt onderzocht hoe AI kan ondersteunen:\n• antwoorden voorstellen tijdens het telefoongesprek\n• een klantkaart opbouwen\n• een samenvatting van het gesprek maken\n\nDat kan afhandeltijd schelen, mits betrouwbaarheid, gebruiksgemak en vakmanschap leidend blijven.',
        },
        vindplaats: 'ekc_1/werkplek',
      },
      {
        vraag: 'Hoe vaak per jaar peilt de Klantenservice met een pulsemeting hoe het met de medewerkers gaat? Denk aan hoe ze hun werk ervaren, hoe de interne communicatie loopt en of ze zich gehoord voelen.',
        type: 'keuze',
        opties: ['Eén keer per jaar', 'Drie keer per jaar', 'Elk kwartaal', 'Elke maand'],
        antwoord: 'B',
        uitleg: 'Drie pulsemetingen per jaar. Bij verzuim en prestaties is "tijd voor aandacht" belangrijk: leidinggevenden moeten kunnen sturen én het gesprek voeren over wat medewerkers nodig hebben. Die aandacht loont. Sinds de Klantenservice medewerkers in interne dienst neemt, is het verloop gedaald naar ongeveer 25%.',
        infokaart: {
          titel: 'Tijd voor aandacht',
          tekst: 'Het werk aan de telefoon is intensief. Via DRIE pulsemetingen per jaar volgt de Klantenservice hoe het met de medewerkers gaat: hoe ze hun werk ervaren, hoe de interne communicatie loopt en of ze zich gehoord voelen.\n\nBij verzuim en prestaties staat "tijd voor aandacht" centraal: sturen én het goede gesprek voeren.\n\nKlantenservice is een vak. Nieuwe collega\'s krijgen zes tot acht weken opleiding bij KC Opleidingen. Sinds de keuze voor interne dienst daalde het verloop naar ongeveer 25%.',
        },
        vindplaats: 'ekc_1/belcel',
      },
      {
        vraag: 'De klantbelofte van het CBR bestaat uit vier woorden: duidelijk, makkelijk, inlevend en … ? (typ het vierde woord)',
        type: 'open',
        antwoord: ['helpend'],
        uitleg: 'Duidelijk, makkelijk, inlevend en helpend. EKC maakt die belofte concreet met interactiemetingen (hoe was dit ene contactmoment?) en klantreismetingen (hoe voelt de hele reis langs verschillende afdelingen?).',
        infokaart: {
          titel: 'De klantbelofte',
          tekst: 'De klantbelofte van het CBR: onze dienstverlening is DUIDELIJK, MAKKELIJK, INLEVEND en HELPEND.\n\nEKC maakt die belofte meetbaar:\n• Interactiemetingen: hoe wordt één contactmoment ervaren?\n• Klantreismetingen: hoe vormen verschillende stappen en afdelingen samen één ervaring?',
        },
        vindplaats: 'ekc_3/klantbelofte',
      },
      {
        vraag: 'Communicatie binnen EKC rust op vier peilers. Welke van deze vier hoort daar NIET bij?',
        type: 'keuze',
        opties: ['Reputatie', 'Merk', 'Woordvoering', 'Intern'],
        antwoord: 'C',
        uitleg: 'Woordvoering hoort er niet bij. De vier peilers zijn reputatie, projecten, intern en merk. Externe woordvoering ligt bij BBJZ, niet bij Communicatie. Wel is er wekelijks overleg met de communicatieadviseurs, woordvoering en de directie.',
        infokaart: {
          titel: 'Communicatie: vier peilers',
          tekst: 'Communicatie binnen EKC rust op vier peilers:\n1. Reputatie\n2. Projecten\n3. Intern\n4. Merk\n\nLet op: externe woordvoering ligt NIET bij Communicatie, maar bij BBJZ. Bij grote onderwerpen zoals Code Rood wordt wel direct geschakeld, en er is wekelijks overleg tussen communicatieadviseurs, woordvoering en de directie.',
        },
        vindplaats: 'ekc_2/prikbord',
      },
      {
        vraag: 'Wat is het doel van het project Verbind?',
        type: 'keuze',
        opties: [
          'Eén klantbeeld voor het hele CBR, vastgelegd in één klantcontactsysteem (CRM)',
          'De klantenservices van CCV en het CBR samenvoegen in Arnhem',
          'Alle divisies een eigen communicatieadviseur geven',
          'Een nieuwe CBR-website die ChatGPT kan uitlezen',
        ],
        antwoord: 'A',
        uitleg: 'Verbind moet één klantbeeld opleveren, vastgelegd in één klantcontactsysteem (CRM). Zo\'n totaalbeeld is er nu nog niet. Ook belangrijk: ChatGPT en andere crawlers vinden betrouwbare CBR-informatie lastig, dus vindbaarheid (SEO/SEA) is een opgave.',
        infokaart: {
          titel: 'Project Verbind',
          tekst: 'Klanten willen persoonlijk contact. Maar het CBR heeft nu geen ÉÉN KLANTBEELD: iedere afdeling ziet een stukje van de klant.\n\nHet project Verbind moet daar verandering in brengen, met één klantcontactsysteem (CRM) als basis, waarin alle contacten met een klant samenkomen.\n\nOok de manier van zoeken verandert: ChatGPT en andere crawlers vinden betrouwbare CBR-informatie lastig. Als overheid wil je juist dáár goed vindbaar zijn.',
        },
        vindplaats: 'ekc_3/computer',
      },
      {
        vraag: 'Een divisie start een groot verandertraject, bijvoorbeeld een nieuw proces of systeem. Op welk moment levert het betrekken van EKC de meeste waarde op?',
        type: 'keuze',
        opties: [
          'Zodra er een campagne of nieuwsbericht gemaakt moet worden',
          'Na de livegang, om de klanttevredenheid te meten',
          'Aan het begin, als de opgave nog vorm krijgt',
          'Pas als de Klantenservice meer telefoontjes krijgt',
        ],
        antwoord: 'C',
        uitleg: 'Aan het begin, want dan kunnen klantsignalen nog meewegen in proceskeuzes, digitale ontwikkeling en besluiten. In de praktijk zoekt EKC die aansluiting nog vaak zelf. Worden de gevolgen voor klantcontact pas laat zichtbaar, dan lopen voorbereiding, capaciteit en klantcommunicatie achter, en de Klantenservice merkt dat als eerste. Optie D is dus helaas vaak de praktijk.',
        infokaart: {
          titel: 'Samenwerken met EKC',
          tekst: 'EKC werkt voor en met alle divisies. De divisies blijven eigenaar van hun dienstverlening en processen; EKC brengt klantinzichten, communicatie, content en servicedesign in.\n\nIn de MT\'s zitten tegenwoordig EKC Business Partners, niet meer de communicatieadviseurs.\n\nDe waarde is het grootst als EKC VROEG wordt betrokken, niet pas als er een boodschap nodig is. In de praktijk moet EKC die aansluiting nog vaak zelf zoeken.\n\nWat helpt: vooraf duidelijk maken wie eigenaar is, wie beslist en welke capaciteit er is. Lastig blijft de prioritering: welke divisie is het urgentst als er veel campagnes tegelijk lopen?',
        },
        vindplaats: 'ekc_2/overleg',
      },
      {
        // Startdatum EKC gecheckt door Ashley: 1 oktober 2023
        vraag: 'Taart! Volgend jaar viert het CBR zijn 100ste verjaardag. Maar hoeveel jaar bestaat het EKC? (typ een getal)',
        type: 'open',
        antwoord: ['3', 'drie'],
        uitleg: 'Het EKC bestaat pas drie jaar: het startte op 1 oktober 2023. In die korte tijd moest het vaak uitleggen wat het oplevert ("dat weten de divisies toch zelf?"). Intussen werkt het EKC aan een modern CBR-merk, op tijd voor de 100ste verjaardag.',
        infokaart: {
          titel: 'Jong expertisecentrum, oud merk',
          tekst: 'Het EKC (Expertisecentrum Klant en Communicatie) bestaat pas DRIE jaar: het startte op 1 oktober 2023. Het CBR viert volgend jaar zijn 100ste verjaardag.\n\nHet team is verjongd (merkstrateeg, marketingadviseur) en wil van het CBR een modern merk maken, met voor het eerst een echte campagne. Leg de uitnodiging voor 95 jaar CBR maar eens naast de vormgeving van nu!\n\nEen veelgehoorde misvatting: "Waarom moet EKC uitzoeken wat klanten willen? Dat weten de divisies toch zelf?"',
        },
        vindplaats: 'ekc_2/campagne',
      },
      {
        vraag: 'EKC heeft klantreisregisseurs. Wat doet een klantreisregisseur?',
        type: 'keuze',
        opties: [
          'De reisroutes en examenlocaties van examinatoren zo slim mogelijk plannen',
          'Als tweede lijn de lastigste vragen van de Klantenservice beantwoorden',
          'De klachtenprocedure beheren en beslissen over compensatie voor klanten',
          'De dienstverlening bekijken door de ogen van de klant, over afdelingen heen, en samen met divisies verbeteringen ontwerpen',
        ],
        antwoord: 'D',
        uitleg: 'De klantreisregisseur volgt de hele reis van de klant: van de eerste zoektocht op de website tot de uitslag, langs alle afdelingen die de klant onderweg tegenkomt. De rijscholenzoeker is daar een geslaagd voorbeeld van. En klantgericht geldt niet alleen voor externe klanten: ook je collega\'s zijn klanten. Daarom de oproep van het EKC aan iedereen: "EKC, dat ben jij!"',
        infokaart: {
          titel: 'De klantreisregisseur',
          tekst: 'Stel: je bent 18 en wilt afrijden. Is de website duidelijk? Snap je welke stap je moet zetten? Klantreisregisseurs kijken door de ogen van de klant, over afdelingen heen, en ontwerpen samen met de divisies verbeteringen. Een succes: de rijscholenzoeker.\n\nDe klantreis verandert ook. Door vergrijzing verschuift de aandacht van het rijbewijs HALEN naar het rijbewijs HOUDEN.\n\nKlantgericht betekent: serieus luisteren naar wat de klant nodig heeft, iedereen eerlijk en gelijk behandelen, en meedenken over wat wél kan. En dat geldt niet alleen voor externe klanten: collega\'s zijn interne klanten. Daarom: "EKC, dat ben jij!"',
        },
        vindplaats: 'ekc_3/klantreis',
      },
    ],
  },
};
