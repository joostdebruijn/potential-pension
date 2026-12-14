# 🏨 Potential Pension

Een educatieve multiplayer browsergame in Habbo-stijl voor het **CBR Potentialprogramma**.
Twee teams van vier leren in 15 minuten alles over **EKC** (Expertisecentrum Klant en Communicatie) en
**CCV** (Contactcommissie Chauffeurs Vakbekwaamheid), met en tegen elkaar.

> Door een computerstoring bij ICT zijn de toegangspassen verwisseld: Team EKC komt alleen in de CCV-kamers en Team CCV
> alleen in de EKC-kamers. De antwoorden die jij nodig hebt liggen dus precies daar waar jij níét
> naar binnen kunt…

---

## Snel starten

Vereist: **Node.js 26 of nieuwer**.

```bash
npm install
npm start
```

| Wat | Adres |
|---|---|
| Spelers | `http://<jouw-ip>:3000` (wordt bij het opstarten in de console getoond) |
| Regiekamer / scoreboard | `http://<jouw-ip>:3000/regie`, pincode **`pension`** |
| Kamer-preview (ontwerptool) | `http://localhost:3000/preview.html` |

Zonder verdere configuratie draait het spel **zonder login** (`AUTH_MODE=none`) en is de regiekamer
beveiligd met een pincode. Voor productie: zie [Inloggen met Entra ID](#inloggen-met-microsoft-entra-id)
en [Docker](#docker-en-github-actions). Alle instellingen staan met uitleg in **`.env.example`**.

| Variabele | Standaard | Betekenis |
|---|---|---|
| `PORT` | `3000` | Poort van de server |
| `PUBLIC_URL` | (automatisch) | Publiek adres, bv. `https://pension.intranet.cbr.nl`. Verplicht bij Entra-login |
| `TRUST_PROXY` | uit | Achter een reverse proxy: `1` of het IP/subnet van de proxy |
| `DATA_DIR` | `./data` | Waar de spelstatus wordt bewaard |
| `AUTH_MODE` | `none` | `none` of `oidc` (Entra ID) |
| `HOST_PIN` | `pension` | Pincode voor de regiekamer, **alleen** bij `AUTH_MODE=none`. In productie (`NODE_ENV=production`, zoals in de Docker-image) verplicht: minstens 8 tekens en niet `pension`. Na 10 foute pogingen is de PIN-invoer een minuut geblokkeerd |

Windows (PowerShell): `$env:HOST_PIN="geheim"; npm start`

---

## Op de dag zelf

1. Start de server op een laptop die in **hetzelfde netwerk** zit als de spelers.
   Let op: veel bedrijfs-wifi's blokkeren verkeer tussen apparaten (*client isolation*).
   Werkt dat niet, gebruik dan een mobiele hotspot of zet de server op een eigen (V)PS
   achter nginx/Caddy. Websockets moeten dan doorgegeven worden (`Upgrade`-headers).
2. Open `/regie` op de beamer-laptop. Toets **B** = beamer-modus (verbergt de knoppen),
   **F** = volledig scherm. De knop **♫ Muziek** speelt lobby-muziek via de beamer.
3. In de lobbyfase toont het scoreboard een **QR-code + adres** en iedereen die incheckt
   verschijnt als avatar op het scherm.
4. Spelers checken in (naam + avatar), krijgen hun team en toegangspas, en kunnen in de
   receptie alvast oefenen met lopen, chatten, zwaaien en dansen. De deuren zijn nog dicht
   (fluwelen koorden).
5. Klik op **▶ Start**: 3-2-1, de koorden verdwijnen en de klok loopt (15 min).
6. Tijdens het spel: pauzeren, tijd erbij of eraf, punten handmatig geven, spelers van team
   wisselen, een **Hotel Alert** sturen naar alle schermen, iedereen naar de receptie roepen.
   De **live camera** springt automatisch naar de drukste kamers (of kies er zelf een).
7. Bij 0:00 (of als alle 20 vragen beantwoord zijn, of na **⏹ Stop**) gaat iedereen naar de
   receptie, verschijnt de winnaar op het scoreboard en draait de discobal.
8. **🔄 Reset spel** wist scores en voortgang (spelers blijven ingecheckt).
   **🧹 Alles wissen** checkt ook iedereen uit.

De spelstatus wordt elke paar seconden bewaard in `data/state.json`. Crasht of herstart de server,
dan pakt hij het spel weer op. Liep het spel, dan komt het **gepauzeerd** terug met de tijd die er
nog over was: klik in de regie op Hervatten. Spelers die hun pagina verversen komen terug als zichzelf.

### Vrij rondkijken (zonder spel)

Met **🚶 Vrij rondkijken** in de regiekamer zet je het spel uit: alle deuren gaan open en iedereen
kan op eigen tempo rondlopen en **alle** infokaarten van CCV en EKC lezen. Er zijn dan geen teams,
vragen, punten of klok. Bezoekers zien een groen vinkje bij kaarten die ze zelf al hebben gelezen
en kunnen die teruglezen; de regie ziet per bezoeker hoeveel kaarten gelezen zijn.

- Aanzetten kan in de lobby of na afloop van een spel, niet terwijl er een spel loopt.
- ⚠ Op de infokaarten staan de antwoorden op de quizvragen. Wil je nog spelen, zet het rondkijken
  dan pas **na** het spel aan.
- Met `AUTH_MODE=oidc` moeten ook bezoekers inloggen met hun CBR-account.
- De modus blijft aan, ook na een herstart van de server, tot je op **⏹ Stop rondkijken** klikt.
  Iedereen gaat dan terug naar de receptie. Teams en de stand van een eerder spel blijven bewaard;
  wie tijdens het rondkijken incheckte krijgt alsnog een team (zolang er plek is).
- **🔄 Wis voortgang** wist de leesvoortgang én de stand van het vorige spel; **🧹 Alles wissen**
  checkt iedereen uit. In beide gevallen blijft het rondkijken aan.
- Het aantal bezoekers is niet begrensd zoals bij de teams. Wie geen team heeft en langer dan 24 uur
  weg is, wordt opgeruimd (bij het stoppen van de modus al na 10 minuten) en checkt daarna opnieuw in.
- Teksten die over het spel gaan hebben in `shared/world.js` een eigen variant voor deze modus:
  `infoVrij` (naast `info`) en `descVrij` (naast `desc`).

---

## Spelregels en punten

| Actie | Punten |
|---|---|
| Goed antwoord, nadat je team de infokaart via de Buizenpost kreeg | **+100** |
| Goed antwoord zonder infokaart | **+50** |
| Fout antwoord | **−20** en die vraag is 20 seconden geblokkeerd voor het team (tegen gokken) |
| Infokaart delen via de Buizenpost (eerste keer per kaart) | **+40** voor het delende team |
| Assist: het andere team beantwoordt die vraag daarna goed | **+25** extra voor de deler |

- Meubels die **glinsteren** ✨ bevatten een infokaart. Klik erop: je avatar loopt ernaartoe en de
  kaart komt in de **Rugzak** van je hele team. Groen vinkje = al gevonden door je team.
- Infokaarten in de CCV-vleugel horen bij de vragen van Team CCV (en worden gevonden door Team EKC),
  en andersom. Delen gaat via de **📮 Buizenpost** (dat levert punten op) of gewoon door te roepen
  (dat levert geen punten op 😉). Je mag elke vraag ook zonder infokaart beantwoorden, maar dan
  is een goed antwoord maar de helft waard.
- Open vragen zijn tolerant voor hoofdletters, leestekens en één tikfout bij langere woorden.
- Het **Opdrachtenboek** toont de 10 vragen van je eigen team en laat zien wanneer er een tip binnen is.
- **Portofoon**: zet de chat op 📻 om alleen met je eigen team te praten.

Alle getallen staan in `content/inhoud.js` en zijn aan te passen.

---

## De vragen invullen ✏️

Alles staat in **`content/inhoud.js`**. Alleen de server leest dit bestand; de juiste antwoorden
komen dus nooit in de browser van spelers terecht.

```js
{
  vraag: 'Waar staat de afkorting CCV voor?',
  type: 'keuze',                       // of 'open'
  opties: ['…', '…', '…', '…'],        // A t/m D
  antwoord: 'B',                       // bij 'open': ['antwoord', 'variant']
  uitleg: 'Verschijnt na een goed antwoord.',
  infokaart: { titel: 'CCV in het kort', tekst: 'De informatie die het andere team vindt…' },
  vindplaats: 'ccv_2/stelling',        // kamer/meubel-id waar de infokaart verstopt zit
}
```

Per team precies zoveel vragen als je wilt (nu 10). De placeholders zijn nu met helpers
(`keuze(...)`, `open(...)`) gemaakt, maar je kunt ze gewoon vervangen door losse objecten zoals
hierboven.

**Waar kan een infokaart liggen?** Elk meubel met een `id` in `shared/world.js`. Open
`/preview.html`, kies een kamer en klik op een meubel: onderin zie je de sleutel (bijv.
`ccv_4/boot`). Bij het opstarten waarschuwt de server als een vindplaats niet bestaat.

Beschikbare vindplaatsen nu:

| CCV-vleugel (gevonden door Team EKC) | EKC-vleugel (gevonden door Team CCV) |
|---|---|
| Examenzaal: `ccv_1/scherm` | Klantenservice: `ekc_1/dashboard`, `ekc_1/wandtelefoon`, `ekc_1/werkplek`, `ekc_1/belcel` |
| Archief: `ccv_2/stelling`, `ccv_2/dozen`, `ccv_2/dossierkast` | Communicatie: `ekc_2/prikbord`, `ekc_2/overleg`, `ekc_2/campagne` |
| Kantoortuin: `ccv_3/whiteboard`, `ccv_3/koffie`, `ccv_3/werkplek` | Klantreislab: `ekc_3/klantreis`, `ekc_3/klantbelofte`, `ekc_3/computer` |
| Examenterrein (buiten): `ccv_4/vrachtwagen`, `ccv_4/trekker`, `ccv_4/boot` | |

Wil je meer vindplaatsen: geef een meubel in `shared/world.js` een `id`.

---

## Kamers aanpassen 🛋

`shared/world.js` beschrijft alle 20 kamers: receptie, twee gangen, 4 CCV-kamers (waarvan één buiten), 3 EKC-kamers en
de niet-in-scope afdelingen (Theorie, RG, RV, BBJZ, O&I, HR, I&FZ, IAD, F&C, ICT), elk met de
namen van het presentatieduo. Per kamer stel je in:

- `w`, `h`: afmetingen in tegels
- `floor` / `wall`: stijl (`checker`, `wood`, `tiles`, `carpet`, `asphalt`, `terrain` / `plain`, `stripes`,
  `wainscot`, `brick`, `dots`, `panel`, `sky`) en kleuren. Voor een buitenkamer: `terrain` met
  `areas` (`asphalt`, `water`, `planks`; de rest is gras, water is niet beloopbaar) en `sky` (hek met lucht),
  zie `ccv_4`
- `doors`: deuren in de linker- (`L`) of rechtermuur (`R`) met bestemming
- `furni`: meubels. `F(type, x, y, opties)` voor de vloer, `W(type, muur, positie, hoogte)` voor aan de muur.
  Opties: `r: 1` (spiegelen), `back: true` (stoel met rug naar je toe), `id`, `info: { titel, tekst }`
  (klikbaar weetje), `label` (tekst op een naambord), `untilStart: true` (verdwijnt bij de start).

Alle beschikbare meubeltypes staan in `shared/catalog.js`, de tekeningen in `public/js/furni.js`.
Alles is procedureel getekend als pixel-art: er zijn geen afbeeldingen nodig. Met
`/preview.html?room=ccv_1` zie je direct het resultaat.

---

## Inloggen met Microsoft Entra ID

Met `AUTH_MODE=oidc` logt iedereen in met zijn CBR-account. De naam in het spel komt uit Entra
(standaard de voornaam), en je bent op elk apparaat dezelfde speler. De regiekamer is alleen
toegankelijk voor accounts met de app-rol **`Pension.Regie`**; de pincode vervalt dan.

### App-registratie (eenmalig, in het Entra-beheercentrum)

1. **App registrations → New registration**
   - Naam: `Potential Pension`
   - Supported account types: *Accounts in this organizational directory only* (single tenant)
   - Redirect URI: platform **Web**, `https://<jouw-host>/auth/callback`
2. **Certificates & secrets → New client secret**. Noteer de waarde (en de verloopdatum!).
3. **App roles → Create app role**
   - Display name `Pension regie`, Allowed member types *Users/Groups*, Value **`Pension.Regie`**
   - Optioneel: een rol `Pension.Speler` als je spelen wilt beperken (zie `OIDC_PLAYER_ROLES`)
4. **Enterprise applications → Potential Pension → Users and groups**: wijs Joost en Ashley de rol
   `Pension.Regie` toe. Wil je dat alleen toegewezen mensen kunnen inloggen? Zet dan onder
   *Properties* **Assignment required** op *Yes* en wijs de deelnemers (of een groep) toe.
5. **API permissions**: de standaard `openid`, `profile` en `email` (Microsoft Graph, delegated)
   zijn genoeg. Optionele claims zijn niet nodig: het spel gebruikt `name`, `preferred_username`,
   `oid`, `tid` en `roles` uit het ID-token.
6. Optioneel: **Front-channel logout URL** `https://<jouw-host>/auth/logged-out`.

Vul daarna in `.env` in: `AUTH_MODE=oidc`, `PUBLIC_URL`, `OIDC_TENANT_ID`, `OIDC_CLIENT_ID`,
`OIDC_CLIENT_SECRET` en `SESSION_SECRET` (genereer met `openssl rand -base64 48`).
Bij een ontbrekende of onveilige instelling (bv. `common` als tenant, http in plaats van https,
een te kort sessiegeheim) weigert de server te starten met een duidelijke melding.

### Hoe de OIDC-implementatie werkt

Gebouwd op **[`jose`](https://github.com/panva/jose)** (JWT/JWKS/JWE); de flow zelf staat in
`server/auth/oidc.js`, de koppeling met Express en Socket.io in `server/auth/index.js`.

| Onderdeel | Implementatie |
|---|---|
| Flow | Authorization Code Flow, `response_mode=query`, confidential client (`client_secret_post`) |
| PKCE | `code_verifier` van 256 bit, `code_challenge_method=S256` |
| state | 256 bit, eenmalig, gebonden aan de browser via een versleutelde transactiecookie (10 min, `HttpOnly`, `SameSite=Lax`), constant-time vergeleken |
| nonce | 256 bit, in dezelfde transactie, constant-time vergeleken met de `nonce`-claim |
| Discovery | `/.well-known/openid-configuration` wordt gecachet (`OIDC_DISCOVERY_TTL`, standaard 1 uur), gelijktijdige verzoeken delen één fetch, bij een storing blijft de laatst bekende versie in gebruik. De `issuer` moet exact gelijk zijn aan de verwachte tenant-issuer en alle endpoints moeten https zijn |
| JWKS | `createRemoteJWKSet` van jose: sleutels gecachet, automatisch herladen bij een onbekende `kid` (sleutelrotatie), met cooldown tegen fetch-stormen |
| ID-token | Alleen `RS256` (geen `none`/`HS256`), `iss`, `aud`, `exp`, `nbf`, `iat` (max. 1 uur oud, 2 min klokmarge), verplichte claims, `azp` bij meerdere audiences, `tid` moet jouw tenant zijn, `oid` verplicht |
| Callback | Ook RFC 9207 (`iss`-parameter) en IdP-foutmeldingen worden afgehandeld; de code is eenmalig |
| Sessie | Versleutelde cookie (JWE `dir`/`A256GCM`, sleutel via HKDF uit `SESSION_SECRET`), `__Host-`-prefix, `HttpOnly`, `Secure`, `SameSite=Lax`, standaard 12 uur. Bij uitloggen wordt de sessie ook server-side ingetrokken |
| Uitloggen | `POST /auth/logout` (alleen vanaf de eigen origin) → Entra `end_session_endpoint` |
| Redirects | `returnTo` alleen naar relatieve paden binnen de site (geen open redirect); de redirect-URI komt uit `PUBLIC_URL`, nooit uit de `Host`-header |
| WebSockets | Socket.io accepteert alleen verbindingen met een geldige sessie en vanaf de eigen origin (tegen Cross-Site WebSocket Hijacking) |
| Headers | `helmet` met een strikte Content-Security-Policy (`script-src 'self'`, `frame-ancestors 'none'`), HSTS bij https |
| Proxy | Uitgaand verkeer naar Entra volgt `HTTPS_PROXY`/`NO_PROXY`; een eigen root-CA via `NODE_EXTRA_CA_CERTS` |

### Lokaal uitproberen zonder Entra

Er zit een test-IdP bij die zich gedraagt als Entra ID (zelfde discovery, claims en PKCE-controle):

```bash
npm install
npm run mock-idp          # toont het commando om het spel ernaast te starten
```

Kies op het nep-inlogscherm *Joost* of *Ashley* (regie) of *Kim*/*Sanne* (speler).
**Alleen voor lokaal gebruik**: hij staat bewust niet in de Docker-image.

### Tests

```bash
npm test
```

46 tests: de happy flow, discovery-caching en stale-if-error, sleutelrotatie, en aanvallen die
geweigerd moeten worden: vervalste of ontbrekende state, login-CSRF vanuit een andere browser,
replay van de callback, verkeerde PKCE-verifier, `alg: none`, HS256-key-confusion, vervalste
handtekening, verkeerde `iss`/`aud`/`tid`/`nonce`/`azp`, verlopen of te oude tokens, open redirects,
gemanipuleerde en ingetrokken sessiecookies, WebSocket zonder sessie of vanaf een vreemde origin,
en een onveilige configuratie. Daarnaast: kwaadaardige of kapotte Socket.io-berichten laten de
server niet crashen, de regie-PIN is beschermd tegen raden, en een herstart midden in het spel
bewaart de status atomair en zet het spel op pauze.

---

## Docker en GitHub Actions

**Image**: `Dockerfile` (Node 26 Alpine, multi-stage, alleen productie-dependencies, draait als
gebruiker `node`, `tini` als init, healthcheck op `/healthz`, spelstatus in het volume `/app/data`).

**Workflow**: `.github/workflows/docker.yml` draait op een native **arm64-runner**
(`ubuntu-24.04-arm`): eerst `npm audit` en `npm test`, dan bouwt hij `linux/arm64` en pusht naar
**GHCR** als `ghcr.io/<owner>/<repo>` met tags voor de branch, `latest`, de korte commit-SHA en
semver-tags (`v1.2.3`). Met SBOM en provenance-attestatie, en een rooktest van de gebouwde image.
Pull requests bouwen wel, maar pushen niet. Voor maximale supply-chain-hygiëne kun je de actions
nog vastpinnen op een commit-SHA in plaats van een versietag.

**Op de server**:

```bash
cp .env.example .env              # en invullen
# in docker-compose.yml: OWNER vervangen door je GitHub-organisatie
docker login ghcr.io              # alleen nodig als de package privé is (PAT met read:packages)
docker compose up -d
docker compose logs -f
```

De compose-file draait de container met een alleen-lezen bestandssysteem, zonder Linux-capabilities
en met `no-new-privileges`, en luistert alleen op `127.0.0.1:3000`. Zet er een reverse proxy met
TLS voor, en vergeet de WebSocket-headers niet. Voorbeeld voor nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 1h;
}
```

**Vragen aanpassen zonder nieuwe image**: de compose-file mount `./content` alleen-lezen over
`/app/content`. Pas `content/inhoud.js` aan en doe `docker compose restart`.

---

## Techniek

```
server/index.js      Express + Socket.io: spelstatus, teams, looproutes, chat, vragen, scores, regie
server/config.js     Configuratie via omgevingsvariabelen + validatie
server/auth/oidc.js  OIDC-client (discovery, PKCE, state, nonce, id_token-validatie) op basis van jose
server/auth/index.js Login-routes, sessies, pagina-guards, Socket.io-authenticatie
tests/               Automatische tests en de mock-IdP
server/grid.js       Looptegels en A*-padvinden
shared/world.js      Kamers, deuren, meubels, teams, toegangsregels   (server + browser)
shared/catalog.js    Meubelcatalogus (afmetingen, zitplekken)          (server + browser)
shared/looks.js      Avatar-opties                                     (server + browser)
content/inhoud.js    Vragen, antwoorden, infokaarten, punten           (alleen server!)
public/index.html    Het spel
public/regie.html    Regiekamer / centraal scoreboard
public/preview.html  Kamer-preview voor ontwerpen
public/js/iso.js     Isometrische pixel-primitieven
public/js/room.js    Kamer-renderer (vloer, muren, diepte-sortering, ballonnen, klikken)
public/js/furni.js   Alle meubels
public/js/avatar.js  Avatars (4 richtingen, lopen, zwaaien, dansen, zitten)
public/js/game.js    Spelerscliënt (UI, vensters, chat, toetsenbord)
public/js/host.js    Regiekamer
public/js/audio.js   Chiptune-geluid en lobby-muziek, gesynthetiseerd met WebAudio
```

- Geen build-stap: gewone ES-modules in de browser. Bewerken, browser verversen, klaar.
- Server-authoritatief: de server bepaalt looproutes (A*, 8 richtingen), toegang tot deuren,
  afstand tot meubels (je moet er echt naartoe lopen) en controleert antwoorden.
- Opslag: in het geheugen met een JSON-snapshot. Redis of SQLite is voor 8 spelers niet nodig;
  wordt het ooit groter, dan kan de Socket.io Redis-adapter erbij.
- Lokaal testen met meerdere spelers: open een paar incognitovensters of verschillende browsers.
  Voeg `?debug` toe aan de URL voor `window.__pp` in de console.

## Ideeën voor de volgende stap

- Inloggen met een certificaat (`private_key_jwt`) in plaats van een client secret.
- Afbeeldingen of mini-filmpjes in infokaarten (veld `afbeelding` toevoegen, tonen in `showCard`).
- Per kamer een eigen achtergrondgeluid; een "typen…"-ballon; Habbo-achtige handel tussen spelers
  in een neutrale kamer als alternatieve manier om kaarten te delen.
- Een korte quiz-finale op het grote scherm met alle 20 vragen.

## Licenties en credits

- Alle graphics, geluiden en muziek zijn origineel en procedureel gegenereerd in code.
  Er worden **geen** assets van Habbo Hotel gebruikt (Habbo is een merk van Sulake).
- Lettertypes: [Silkscreen](https://fonts.google.com/specimen/Silkscreen) (grote titels, timer,
  scores) en [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) onder de SIL Open Font
  License, en [Ubuntu](https://design.ubuntu.com/font) (alle overige tekst) onder de Ubuntu Font
  Licence. Allemaal lokaal meegeleverd in `public/fonts`, zodat het spel ook zonder internet werkt.
- Gebouwd met Express, Socket.io, jose, helmet, undici, cookie en qrcode (allemaal MIT).

## Screenshots

Zie `docs/screenshots/`: inchecken, toegangspas, receptie, infokaart, buizenpost & kledingkast,
en het regiescherm in de lobby-, spel- en eindfase.
