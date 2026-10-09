# ProRačuni 0.9.5 – samodejne varnostne kopije

Ista Docker storitev `backup` deluje na Windows z Docker Desktop in na Linux
VPS-u. Pot, interval in število kopij določite v `.env`. Nadgradnja ne spreminja
aplikacijske kode ali sheme baze in nima nove migracije.

## Vsebina kopije

Vsaka dokončana kopija je mapa s tremi datotekami:

| Datoteka | Vsebina |
| --- | --- |
| `database.dump` | Celotna trenutna PostgreSQL baza v formatu `pg_dump -Fc` |
| `uploads.tar.gz` | Datoteke, ki jih uporablja tabela `documents` v istem stanju baze |
| `manifest.json` | Okolje, baza, čas, velikosti in SHA-256 za preverjanje |

V bazi so računi, ponudbe, uporabniki, stranke, plačila, nastavitve podjetij,
številčenje in drugi podatki. Datoteke se preverijo glede na velikost in SHA-256
v bazi. Neuporabljene datoteke niso vključene. PDF-ji, ki nastanejo ob prenosu
računa, se lahko ponovno ustvarijo iz baze.

Za seznam dokumentov in `pg_dump` se uporabi isti izvoženi PostgreSQL snapshot.
Če so datoteke med backupom izbrisane, backup odpove in se pozneje ponovi.
Neuspešna kopija se ne označi kot dokončana. Aplikacije ni treba ustavljati.

V kopiji niso koda, Docker slike, PostgreSQL globalne vloge ali `.env`.
Kodo ohranite v Git-u, LIVE `.env` pa posebej varno shranite ob vsaki spremembi.
Pri obnovi Compose ustvari uporabnika in bazo iz te `.env`.

## 1. Namestitev v DEV

Razširite ZIP in vsebino njegove mape `proracuni` prekopirajte čez:

`C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni`

Obstoječo `.env` ohranite. `.env.example` je samo primer. Ne kopirajte
sprememb neposredno v LIVE.

V DEV `.env` dodajte oziroma uskladite naslednje vrstice. Ohranite obstoječe
`NODE_ENV=development`, `COMPOSE_PROJECT_NAME=proracuni-dev` in `FILE_STORAGE_PATH`.

```env
BACKUP_DIRECTORY=C:/Users/blazb/Documents/LocalProjects/ProRacuni/database-backups
BACKUP_INTERVAL_HOURS=24
BACKUP_KEEP_AUTO=30
```

V Windows poti uporabite `/`. Pot naj bo zunaj obeh projektnih map.
V DEV ne dodajajte `COMPOSE_PROFILES=backup`: DEV Next.js uporablja lokalno
mapo uploads, zato `npm run backup:*` sam vključi pravilen Compose override.

V PowerShellu z zagnanim Docker Desktop:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
npm ci
npm run backup:test
```

Test preveri izdelavo in dejansko obnovitev v dveh začasnih PostgreSQL 17 bazah.
Uporabi vse migracije, testnega uporabnika, podjetje in logotip ter preveri
snapshot ob sočasni spremembi baze. Preveri tudi obnovo datotek, napake, urnik,
zaklepanje in hrambo kopij. Ne uporablja DEV ali LIVE baze. Začasni Compose
projekt ima unikatno ime; čiščenje odstrani samo njegove testne volumne.
Prvi zagon potrebuje prenos slik in gradnjo backup slike.

Če test uspe, vključite backup DEV baze:

```powershell
npm run backup:start
npm run backup:logs
npm run backup:status
npm run backup:verify
```

DEV baza mora biti pripravljena z obstoječimi migracijami. Po zagonu počakajte
na zapis `Kopija uspešna` v logu in šele nato preverite kopijo. `latest` med
prvo izdelavo kopije še ni na voljo. DEV kopije so v
`database-backups/proracuni-dev/`.

Izvedite še običajni `npm run check:production`, nato commit in prenos v LIVE
po `LOCAL-ENVIRONMENTS.md`.

## 2. Prva namestitev v LIVE

Pred prvim prenosom nove kode naredite dosedanji ročni `.dump` backup LIVE baze,
kot je opisano v `LOCAL-ENVIRONMENTS.md`. Nova skripta v stari LIVE različici
še ne obstaja.

Po prenosu kode na `main` v LIVE `.env` dodajte:

```env
BACKUP_DIRECTORY=C:/Users/blazb/Documents/LocalProjects/ProRacuni/database-backups
BACKUP_INTERVAL_HOURS=24
BACKUP_KEEP_AUTO=30
COMPOSE_PROFILES=backup
```

Ohranite `NODE_ENV=production`, `COMPOSE_PROJECT_NAME=proracuni` in vse LIVE
skrivnosti. Če `COMPOSE_PROFILES` že obstaja, v isto vrstico z vejico dodajte
`backup`; ne ustvarite podvojene nastavitve.

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni-live
npm ci
npm run env:sync-db-urls
docker compose up --build -d
npm run backup:logs
npm run backup:status
npm run backup:verify
```

LIVE kopije so v `database-backups/proracuni/`, ločeno od DEV. Starih `.dump`
datotek sistem ne premika ali briše. Profil `backup` v LIVE `.env` vključi
storitev v običajni `docker compose up --build -d`.

Docker Desktop mora teči. Za zagon po prijavi vključite njegovo nastavitev za
samodejni zagon. Storitev se zaradi `restart: unless-stopped` znova zažene z
Dockerjem, če je niste ročno ustavili. Backup ne teče med spanjem ali izklopom.

## 3. Vsakodnevna uporaba

Ob zagonu in nato vsako minuto se preveri čas zadnje dokončane kopije. Če je
ni ali je starejša od 24 ur, se izdela nova. Ponovni zagon ali prebujanje ne
ponastavi urnika. Neuspešen backup se ponovi po petih minutah.

Hrani se zadnjih 30 uspešnih **samodejnih kopij**, ne 30 koledarskih dni.
Tudi uspešna ročna kopija šteje kot sveža za urnik. Ročne in predposodobitvene
kopije ostanejo, dokler jih sami ne odstranite.

| Ukaz v ustrezni projektni mapi | Namen |
| --- | --- |
| `npm run backup` | Takojšnja ročna kopija |
| `npm run backup:pre-update` | Kopija pred posodobitvijo; samodejno čiščenje je ne izbriše |
| `npm run backup:start` | Gradnja in zagon samodejne storitve |
| `npm run backup:stop` | Ustavitev storitve |
| `npm run backup:status` | Zadnja kopija, starost in število kopij |
| `npm run backup:logs` | Zadnjih 100 vrstic, tudi napake |
| `npm run backup:verify` | Preverjanje SHA-256, berljivosti `.dump` in vsebine datotek |
| `npm run backup:verify -- backup-…` | Preverjanje izbrane mape kopije |
| `npm run backup:test` | Dejanski preizkus obnove s testnimi podatki v ločenih bazah |

`backup:verify` kopije ne uvozi v bazo. `backup:test` preizkusi postopek s
testnimi podatki, ne vaše konkretne LIVE kopije. Občasno preverite tudi obnovo
svoje kopije v ločenem obnovitvenem okolju.

Po prvi namestitvi pred naslednjo posodobitvijo LIVE izvedite:

```powershell
npm run backup:pre-update
```

Po uspešni kopiji sledita obstoječi Git merge in Docker build. Če ukaz odpove,
najprej odpravite napako. Backup ne zažene migracij ali aplikacije; odvisen je
samo od baze. Skripte izberejo projekt iz `.env` trenutne projektne mape in
odstranijo podedovane Compose nastavitve drugega okolja.

Stanje spremljajte z `docker compose ps -a`. Če dalj časa ni sveže kopije,
healthcheck označi backup kot `unhealthy`. Preverite loge in prostor na disku.
E-poštna opozorila ter zunanje kopiranje v tej različici še niso nastavljeni.

## 4. Selitev na VPS

Uporabite isti projekt in Docker Compose ter svojo produkcijsko `.env`.
Za backup spremenite predvsem pot:

```env
NODE_ENV=production
COMPOSE_PROJECT_NAME=proracuni
BACKUP_DIRECTORY=/srv/proracuni-backups
BACKUP_INTERVAL_HOURS=24
BACKUP_KEEP_AUTO=30
COMPOSE_PROFILES=production,backup
```

`production` vključite pri priloženem Caddyju; pri drugem proxyju zadostuje
`backup`. Domena, SMTP in druge VPS nastavitve se uredijo po obstoječih
navodilih za gostovanje. Backup kode ni treba spremeniti.

```bash
sudo mkdir -p /srv/proracuni-backups
sudo chmod 700 /srv/proracuni-backups
docker compose up --build -d
docker compose logs --tail=100 backup
docker compose run --rm -T backup status
docker compose run --rm -T backup verify
```

Za ukaze neposredno prek Compose na VPS-u ne potrebujete lokalnega npm-a.
Za ročno kopijo: `docker compose run --rm -T backup once`.
Pred posodobitvijo: `docker compose run --rm -T backup once --kind pre-update`.
Na Linuxu so kopije praviloma v lasti root z omejenimi pravicami; za njihov
prenos uporabite ustreznega uporabnika oziroma `sudo`.

## 5. Kopija zunaj naprave

Na zunanji disk ali v zaščiteno zunanjo shrambo kopirajte celotno **dokončano
mapo**. Ne kopirajte map `.partial-*`, ki lahko ostanejo po prisilnem izklopu
med backupom. Niso uspešne kopije in ne vplivajo na urnik. Ko noben backup ne
teče, jih lahko ročno odstranite.

Ta različica hrani kopije na izbranem gostitelju. Zunanji prenos in šifriranje
se nastavita posebej za izbrano shrambo. Kopije vsebujejo osebne in poslovne
podatke ter prijavne podatke aplikacijskih uporabnikov; omejite dostop do njih.
`.env` varno shranite posebej.

## 6. Obnova

Dokončana mapa kopije, pravilna različica kode in produkcijska `.env` so osnova
za obnovo. Najprej jo preizkusite v ločenem okolju z novo prazno bazo in ločenim
uploads volumnom. Uporabite PostgreSQL 17 in `pg_restore` z
`--exit-on-error --single-transaction --no-owner --no-privileges`. Datoteke iz
arhiva razširite v ločeni uploads volume. Obnovljene datoteke in njihove mape
naj bodo v lasti aplikacijskega uporabnika UID/GID 1001 (`chown -R 1001:1001`);
mape morajo dovoljevati tudi pisanje novih datotek. Preverite prijavo, podjetja, račune, številčenje,
logotipe in PDF-je, preden preklopite na obnovljeno okolje.

Med obnovo in do končnega preverjanja ustavite aplikacijo. DEV baze ne prenašajte
čez LIVE. Paket ne dodaja ukazov za brisanje ali prepis dejanske LIVE baze.

Uradna podlaga: [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html),
[izvoz snapshotov](https://www.postgresql.org/docs/17/functions-admin.html),
[Compose profili](https://docs.docker.com/compose/how-tos/profiles/).
