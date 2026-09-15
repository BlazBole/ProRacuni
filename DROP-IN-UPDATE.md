# ProRačuni 0.4.2 - varen DEV in LOCAL LIVE, drop-in nadgradnja

Ta paket ohrani vse funkcije različice 0.4.1 in doda ločena vrata ter Compose imena za DEV in LOCAL LIVE. PostgreSQL URL-ja se sestavita z namenskim ukazom, zato posebni znaki v geslu ne pokvarijo povezave.

Paket vsebuje tudi vse funkcije različice 0.4.0: ponudbe imajo lastno številčno serijo, statuse, PDF, rok veljavnosti in sledljivo pretvorbo v osnutek računa. Obstoječi računi, PDF-ji in podatki ostanejo ohranjeni.

## Namestitev

1. Razširite ZIP.
2. Vsebino mape `proracuni` prekopirajte čez obstoječo mapo projekta.
3. Obstoječe datoteke `.env` ne brišite in je ne prepisujte. V ZIP-u ni vključena.
4. V PowerShellu v vsaki delovni mapi enkrat zaženite:

   ```powershell
   npm ci
   npm run env:sync-db-urls
   ```

5. V LIVE mapi nato zaženite:

   ```powershell
   docker compose --profile development up --build -d
   ```

6. Preverite stanje:

   ```powershell
   docker compose --profile development ps -a
   ```

Pravilno stanje je `database` in `app` kot `Up (healthy)`, `mailpit` kot `Up (healthy)` ter `migrate` kot `Exited (0)`.

## Preizkus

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

Nova migracija ustvari tabele za ponudbe in povezavo ponudba-račun. Docker storitev `migrate` jo izvede samodejno. Pravilno stanje po zagonu je `migrate` kot `Exited (0)`.
