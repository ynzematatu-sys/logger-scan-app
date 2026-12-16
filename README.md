# Logger-scan-app (testomgeving)

Proef voor een kleine app om dataloggers bij temperatuurmappings te registreren:
ophangen (scannen + positie), ophalen en een centraal loggerregister.
**Dit is een testomgeving:** er is geen koppeling met echte systemen en alle klanten,
hallen en loggers zijn verzonnen.

## Status per stap

| Stap | Inhoud | Status |
|---|---|---|
| 1 | Register, ophangen/ophalen met handmatige invoer, mock-databron, CSV, tests | ✅ klaar |
| 2 | QR-scannen met de telefooncamera, test-QR-codes | ✅ klaar |
| 3 | Klanten/hallen beheren, plattegrond-editor (incl. pdf/afbeelding als achtergrond), positievoorstel volgens regels, posities aantikken | ✅ klaar |
| 4 | Offline (PWA) en synchronisatiewachtrij (met nep-server) | ✅ klaar |

## Toegangscode

De testsite vraagt bij het openen om een toegangscode (één keer per toestel/browser).
Alleen een PBKDF2-hash van de code staat in `src/config/accessCode.ts`, de code zelf nergens.
Nieuwe code: `node scripts/make-access-code.mjs <nieuwe code>` en plak de uitvoer in dat bestand.

> ⚠️ Dit is een **drempel tegen toevallige bezoekers, geen echte beveiliging**: de controle draait in
> de browser en is te omzeilen door wie de code van de app leest. Zet er nooit echte klantdata achter.
> Echte beveiliging hoort vóór de site (bijv. Cloudflare Access of bedrijfslogin) en op de server.

## Starten

Nodig: Node.js 20 of nieuwer.

```bash
npm install
npm run dev        # start op http://localhost:5173 (ook bereikbaar op het lokale netwerk)
npm run dev:https  # idem via https (nodig voor de camera op de telefoon)
npm test         # tests van de kernlogica
npm run build    # productieversie in dist/
```

## Op de telefoon openen

- **Testversie online (GitHub Pages):** elke push naar `main` draait de tests, bouwt de app
  en zet hem op `https://<account>.github.io/logger-scan-app/`.
  Let op: bij een **privé**-repository werkt GitHub Pages alleen met een betaald
  GitHub-abonnement (Pro of hoger). Eenmalig instellen: *Settings → Pages → Source: GitHub Actions*.
- **Lokaal netwerk:** `npm run dev:https` toont een `Network:`-adres (bijv. `https://192.168.1.20:5173`).
  Open dat op een telefoon in hetzelfde wifi-netwerk. Het certificaat is zelfondertekend: de browser
  waarschuwt eenmalig; kies *Geavanceerd → toch doorgaan*. De camera werkt in de browser
  alleen via https (of op `localhost`); zonder https kun je het nummer nog wel intypen.

## Offline en synchronisatie

- **PWA:** na het eerste bezoek met verbinding bewaart een service worker de hele app op het toestel
  (ook scanner en pdf-code). Daarna start en werkt hij zonder bereik. Tip: *Zet op beginscherm*
  (iPhone: Deel → Zet op beginscherm; Android: menu → App installeren). Op iPhone kan Safari
  gegevens van websites die je lang niet hebt gebruikt opruimen; als app op het beginscherm is dat
  voor zover bekend minder streng. Test dit voordat je erop vertrouwt.
- **Scans worden altijd eerst lokaal opgeslagen** (IndexedDB) en komen in een **wachtrij**.
  `SyncService` (`src/sync/syncService.ts`) stuurt ze, oudste eerst en in batches, naar een `SyncTarget`
  zodra er verbinding is: bij terugkeer van de verbinding, na elke scan en elke 30 s. Lukt versturen niet,
  dan blijven ze in de wachtrij; er gaat niets verloren.
- **Nep-server:** `src/sync/mockSyncTarget.ts` onthoudt alleen welke scans hij "ontving". In het
  *Testpaneel* kun je hem onbereikbaar maken. Een echte server (bijv. op AWS) implementeert de interface
  `SyncTarget` (`src/sync/syncTarget.ts`) en wordt ingesteld in `src/services/index.ts`. Versturen moet
  idempotent zijn: elke scan heeft een vaste id en mag dubbel aankomen.
- **Statusbolletje rechtsboven:** ✓ = alles verstuurd · ↑ n = n scans wachten · offline · n = geen verbinding ·
  ⚠ n = versturen mislukt. Tik erop voor details (Testpaneel).
- **Zonder verbinding** is de loggerstatus *onbekend* (de databron is dan niet te bereiken). Ophangen kan
  wel (na bevestiging), maar "Klaar om te vertrekken" verschijnt pas als de status weer gecontroleerd is.

**Nog niet opgelost (nodig zodra er een echte server is):** de server moet bepalen wat er gebeurt als twee
toestellen offline dezelfde logger of positie registreren, en de toestellen moeten het register van de
server terug ophalen. Nu heeft elk toestel zijn eigen register.

## QR-scannen

- Bij **Ophangen** opent *Scan QR-code* de achtercamera; na één scan gaat de app door naar de positiekeuze.
- Bij **Ophalen** blijft de camera open (doorlopend scannen): scan de loggers na elkaar, het resultaat
  verschijnt onderin beeld. Bij een vraag (bijv. "hoort bij andere mapping, toch ophalen?") sluit de camera.
- De QR bevat alleen het loggernummer. Spaties, een tekst ervoor of een URL die op het nummer eindigt
  worden ook geaccepteerd (`parseLoggerQr` in `src/domain/scanning.ts`).
- **Test-QR-codes:** *Testpaneel → QR-codes tonen / afdrukken* maakt een vel codes voor de nep-loggers.
  Open dat op een pc-scherm (of print het) en scan met de telefoon.
- Bibliotheek: `@zxing/browser` (scannen) en `qrcode` (test-codes maken). Beide worden pas geladen
  als ze nodig zijn.

Gegevens worden alleen in de browser van het apparaat opgeslagen (IndexedDB).
Telefoon en pc zien dus elk hun eigen testdata. *Testpaneel → Testdata resetten* zet alles terug.

## Wat is nep (in deze test)

- **Loggerstatus (online/offline):** `src/status/mockStatusSource.ts`. Standaard zijn alle
  loggers online behalve een vaste set (o.a. 1037, 1111). Omzetten kan in het *Testpaneel*.
  Een echte bron (Sense Anywhere-API of eigen sensoren) implementeert de interface
  `LoggerStatusSource` in `src/status/statusSource.ts` en wordt ingesteld in `src/services/index.ts`.
- **Seed-data:** `src/data/seed.ts`: loggers 1001–1400, drie verzonnen klanten, vier hallen,
  drie mappings (één half opgehangen).
- **Posities van de voorbeeldhallen:** voorgesteld met de placeholder-regels.
- **Geen server:** alle opslag loopt via de interface `Repository` (`src/data/repository.ts`),
  nu met IndexedDB (`dexieRepository.ts`). Versturen gaat naar een **nep-server** (`src/sync/mockSyncTarget.ts`).

## Positieregels (PLACEHOLDERS)

> ⚠️ De regels en hun waarden zijn **nog niet vastgesteld** en zijn **geen normwaarden**.
> Consultancy moet ze nog bepalen. Ze staan er alleen zodat de app iets kan voorstellen.

- **Standaardwaarden:** `src/config/positionRules.ts` (elke waarde is gemarkeerd met `PLACEHOLDER`).
- **Tijdelijk aanpassen in de app:** *Positieregels* op het startscherm (opgeslagen in de browser).
- **Logica:** `src/domain/positions.ts` (`proposePositions`), getest in `tests/positions.test.ts`.

Wat de regels nu doen:

| Regel | Placeholder | Betekenis |
|---|---|---|
| Meetpunten langs een stelling | max. 10 m uit elkaar | Punten gelijk verdeeld over de lange kant; korte stelling = 1 punt |
| Hoogtes per stellingpunt | laag, midden, hoog | Elke hoogte is een eigen positie (= eigen logger) |
| Raster open vloer | max. 10 m, 1 m van de muur | Gelijk verdeeld; vervalt in/bij stellingen |
| Hoogtes per rasterpunt | midden | |
| Min. afstand rasterpunt tot ander punt | 3 m | Voorkomt dubbele punten vlak naast elkaar |
| Vaste punten | deur: midden · koelunit: midden · dak: hoog · overig: midden | Leeg = geen positie |

Nummering: van voor naar achter, links naar rechts, per punt laag → midden → hoog (P01, P02 …;
vanaf 100 posities P001 …). Het aantal posities is het aantal benodigde loggers.

## Hallen en plattegrond (consultant)

- *Klanten en hallen* → klant toevoegen → *+ Hal* (naam en buitenmaten) → hal-editor.
- **Achtergrond:** afbeelding of pdf. Een pdf wordt bij het uploaden omgezet naar een afbeelding
  (eerste pagina, via pdf.js), zodat de telefoon van de monteur geen pdf hoeft te openen.
  De afbeelding wordt uitgerekt over de buitenmaten van de hal: zorg dat de maten kloppen.
- **Tekenen:** *+ Stelling*, *+ Vast punt* (deur/koelunit/dak/overig) of *+ Positie*, en tik op de plek.
  Slepen verplaatst; tik op een item om maten, hoogtes enz. aan te passen of te verwijderen.
- *Posities voorstellen* vervangt alle posities door een voorstel volgens de regels.
  *Hernummeren* sluit gaten na verwijderen.
- Een mapping krijgt bij het aanmaken een **kopie** van de posities van de hal. Later de hal aanpassen
  verandert bestaande mappingen niet.

## Werking (kort)

- **Ophangen:** logger scannen/intypen → status (online/offline) → positie intoetsen, of aantikken
  op de plattegrond (bij meerdere hoogtes op één punt kies je daarna de hoogte) of in de lijst.
  Waarschuwingen: logger hangt al elders (doorgaan meldt hem daar af), positie bezet
  (doorgaan zet de vorige logger op vrij), logger offline. Dubbele scan op dezelfde positie
  en onbekende loggers/posities worden geweigerd. Elke afwijking vraagt eerst om bevestiging.
- **Overzicht per mapping:** gevuld / leeg / offline. "Klaar om te vertrekken" verschijnt pas
  als alle posities gevuld en online zijn.
- **Ophalen:** elke logger scannen → staat weer op vrij. Lijst van nog niet opgehaalde loggers.
- **Register:** alle loggers met status en locatie, scanlog, export naar CSV
  (puntkomma-gescheiden, opent direct in Nederlandse Excel).

## Keuzes

- **Vite + React + TypeScript:** gangbaar, snel, makkelijk over te dragen.
- **Dexie (IndexedDB):** betrouwbare lokale opslag die offline werkt.
- **HashRouter:** werkt op GitHub Pages zonder serverinstellingen.
- **vite-plugin-pwa (Workbox):** standaardmanier om een Vite-app offline te laten werken.
- **Kernlogica los van de interface:** `src/domain/` (puur TypeScript) en
  `src/services/scanService.ts`. Dat is getest en kan later naar een server of Ambient.

## Mappen

```
src/
  config/      positionRules.ts – positieregels (PLACEHOLDERS)
  domain/      types, scanlogica, positievoorstel, CSV
  data/        Repository-interface, IndexedDB- en geheugenversie, seed-data
  status/      LoggerStatusSource-interface + nep-databron
  services/    ScanService (koppelt logica, opslag en status) + app-instellingen
  sync/        SyncTarget-interface, nep-server, SyncService (wachtrij)
  ui/          schermen en componenten
tests/         Vitest-tests
```
