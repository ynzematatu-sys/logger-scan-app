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
| 3 | Klanten/hallen beheren, plattegrond-editor (incl. pdf/afbeelding als achtergrond), positievoorstel volgens regels | gepland |
| 4 | Offline (PWA) en synchronisatiewachtrij | gepland |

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
- **Posities van de voorbeeldhallen:** voorlopig een simpele verdeling (punten met elk
  laag/midden/hoog). Het positievoorstel volgens regels komt in stap 3.
- **Geen server:** alle opslag loopt via de interface `Repository` (`src/data/repository.ts`),
  nu met IndexedDB (`dexieRepository.ts`). Een server/AWS-versie implementeert dezelfde interface.
  Elke scan heeft een `syncedAt`-veld als basis voor de synchronisatiewachtrij.

## Positieregels

Komen in stap 3 in `src/config/positionRules.ts`, met **placeholder-waarden**.
Deze waarden (rasterafstand, hoogtes per stelling, extra punten bij deuren/koelunits/dak)
**moeten nog door consultancy worden vastgesteld**. Het zijn geen normwaarden.

## Werking (kort)

- **Ophangen:** logger scannen/intypen → status (online/offline) → positie intoetsen of aantikken.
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
- **Kernlogica los van de interface:** `src/domain/` (puur TypeScript) en
  `src/services/scanService.ts`. Dat is getest en kan later naar een server of Ambient.

## Mappen

```
src/
  domain/      types, scanlogica (waarschuwingen, ophangen/ophalen), CSV
  data/        Repository-interface, IndexedDB- en geheugenversie, seed-data
  status/      LoggerStatusSource-interface + nep-databron
  services/    ScanService (koppelt logica, opslag en status) + app-instellingen
  ui/          schermen en componenten
tests/         Vitest-tests
```
