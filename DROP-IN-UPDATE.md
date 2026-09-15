# ProRačuni 0.4.1 - brisanje ponudb, drop-in nadgradnja

Ta paket nadgradi različico 0.4.0 z varnim izbrisom ponudbe. Na pregledu ponudbe je treba ponovno vpisati njeno točno številko. Izbrisati je mogoče samo zadnjo ponudbo posameznega leta, zato se njena številka pravilno vrne v serijo in pri naslednji ponudbi ni preskoka. Ponudbo s povezanim računom je mogoče izbrisati šele po izbrisu tega računa.

Paket vsebuje tudi vse funkcije različice 0.4.0: ponudbe imajo lastno številčno serijo, statuse, PDF, rok veljavnosti in sledljivo pretvorbo v osnutek računa. Obstoječi računi, PDF-ji in podatki ostanejo ohranjeni.

## Namestitev

1. Razširite ZIP.
2. Vsebino mape `proracuni` prekopirajte čez obstoječo mapo projekta.
3. Obstoječe datoteke `.env` ne brišite in je ne prepisujte. V ZIP-u ni vključena.
4. V PowerShellu v mapi projekta zaženite:

   ```powershell
   docker compose --profile development up --build -d
   ```

5. Preverite stanje:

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
