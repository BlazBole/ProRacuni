# ProRačuni 0.6.0 - profil, geslo in filtri računov

Ta paket ohrani vse funkcije različice 0.5.0 in doda varno obnovitev gesla z e-poštno kodo, profil računovodje, zaščiteno spremembo gesla ter strežniško filtriranje in paginacijo računov.

- Zahteva za pozabljeno geslo ne razkrije, ali uporabnik obstaja.
- Koda velja 10 minut in dovoljuje največ pet napačnih poskusov.
- Po spremembi gesla se prekličejo vse obstoječe seje.
- Sprememba iz profila zahteva tudi trenutno geslo.
- Račune je mogoče filtrirati po številki ali stranki, statusu, letu, obdobju in izvoru.
- Nova migracija `20260916150000_password_recovery` razširi varnostne zahteve.

## Funkcije iz različice 0.5.0

Ta paket ohrani vse dosedanje funkcije in doda varen uvoz starih SQL izvozov za ProInstrukcije in Stantehniko. Uvoženi računi so arhivski, nespremenljivi in ločeni od novih računov; stanje plačila Stantehnike ne vpliva na odprte terjatve.

Paket vsebuje tudi vse funkcije različice 0.4.0: ponudbe imajo lastno številčno serijo, statuse, PDF, rok veljavnosti in sledljivo pretvorbo v osnutek računa. Obstoječi računi, PDF-ji in podatki ostanejo ohranjeni.

## Namestitev

1. Razširite ZIP.
2. Vsebino mape `proracuni` prekopirajte čez obstoječo mapo projekta.
3. Obstoječe datoteke `.env` ne brišite in je ne prepisujte. V ZIP-u ni vključena.
4. V PowerShellu v DEV mapi zaženite:

   ```powershell
   npm ci
   npm run db:generate
   npm run db:deploy
   ```

5. Navodila za pripravo in uvoz so v `docs/LEGACY-SQL-IMPORT.md`. Najprej vedno izvedite:

   ```powershell
   npm run legacy:inspect
   ```

6. Preverite stanje:

   ```powershell
   docker compose --profile development ps -a
   ```

Pravilno stanje je `database` in `app` kot `Up (healthy)`, `mailpit` kot `Up (healthy)` ter `migrate` kot `Exited (0)`.

## Preizkus

- Pozabljeno geslo: `Prijava -> Pozabljeno geslo?`
- Profil računovodje: `Moja podjetja -> Moj profil`
- Varna sprememba gesla: `Moj profil -> Sprememba gesla`
- Filtri računov: `Podjetje -> Računi -> Filtri računov`
- Nastavitve podjetja: `Podjetje -> Nastavitve podjetja`
- Pregled računa: `Podjetje -> Pregled -> Zadnji računi -> Odpri`
- Vsi računi: `Podjetje -> Računi -> Pregled`
- PDF: na pregledu računa izberite `Odpri PDF` ali `Prenesi PDF`
- Urejanje: pri osnutku izberite `Uredi osnutek`
- Izbris: na pregledu računa izberite `Izbriši račun` in vpišite prikazano številko; za osnutek vpišite `OSNUTEK`
- Ponudbe: `Podjetje -> Ponudbe`
- Izbris ponudbe: odprite ponudbo, izberite `Izbriši ponudbo` in vpišite prikazano številko, na primer `P-2026-4`
- Nova ponudba: `Podjetje -> Ponudbe -> Nova ponudba`
- Pretvorba: ponudbo označite kot odobreno in nato izberite `Pretvori v osnutek računa`

Pri postavki vrste `Material` vnesite posamezne materiale v polje za podrobnosti, vsakega v svojo vrstico. V PDF-ju bodo prikazani kot alineje pod glavno postavko. Objekt se izpiše pod naslovnikom, skupna opomba računa pa pod vsemi postavkami.

UPN QR je prikazan na izdanem računu ter poslani ali odobreni ponudbi. PDF osnutka je jasno označen in ni namenjen plačilu.

Nova migracija doda namen, število poskusov in varnostni odtis zahtevi za spremembo gesla. Docker storitev `migrate` jo ob naslednjem Docker zagonu izvede samodejno; za lokalni DEV jo namesti `npm run db:deploy`.
