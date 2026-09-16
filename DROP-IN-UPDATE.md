# ProRačuni 0.8.0 - napredna statistika in obvestila

Ta paket ohrani vse funkcije različice 0.7.0 ter statistiko nadgradi v interaktiven poslovni pregled.

- klik ali dotik posameznega meseca pokaže točen znesek izdanih računov in evidentiranih plačil;
- mesečni pregled pokaže tudi število računov, povprečno vrednost in odprti znesek;
- letni filter omogoča pregled vseh let, ki imajo račune;
- ključne kartice ločijo vrednost izdanih računov, evidentirana plačila in odprte terjatve;
- dodani so mediana računa, primerjava z enakim obdobjem prejšnjega leta in čas do plačila;
- prikazane so največje stranke, struktura postavk ter plačani, odprti, zapadli in arhivski računi z neznanim plačilom;
- sprememba statistike ne potrebuje nove migracije baze.

## Obvestila iz različice 0.7.0

- prvi opomnik za mesečno akontacijo se ustvari 10. v mesecu;
- drugi in zadnji opomnik se ustvari 18. v mesecu za rok plačila do 20.;
- oznaka `Akontacija je opravljena` zaključi oba opomnika istega podjetja in meseca;
- zgodnje DDV opozorilo se prikaže pri 50.000 EUR ocenjenega prometa;
- zakonski opozorili se prikažeta ob preseženih 60.000 EUR in 66.000 EUR;
- nastavitvi za akontacijo in DDV je mogoče upravljati pri vsakem podjetju;
- nova migracija `20260916200000_accountant_notifications` ohrani vse obstoječe podatke.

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

5. Zaženite preverjanja:

   ```powershell
   npm run check
   npm run build
   ```

6. Preverite stanje:

   ```powershell
   docker compose --profile development ps -a
   ```

Pravilno stanje je `database` in `app` kot `Up (healthy)`, `mailpit` kot `Up (healthy)` ter `migrate` kot `Exited (0)`.

## Preizkus

- Statistika: `Podjetje -> Statistika`.
- Kliknite poljuben mesečni stolpec in preverite natančne zneske nad grafom.
- Zamenjajte leto v zgornjem desnem izbirniku.
- Zvonček: odprite zgornji desni zvonček po prijavi.
- Vsa obvestila: `Moja podjetja -> Obvestila`.
- Zaključitev akontacije: `Obvestila -> Akontacija je opravljena`.
- Nastavitve: `Podjetje -> Nastavitve podjetja -> Obvestila računovodje`.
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

DDV ocena uporablja izdane, delno plačane, plačane in zapadle račune tekočega koledarskega leta. Osnutki in preklicani računi niso vključeni. Ocena je informativna in ni nadomestilo za preverjanje uradnih evidenc ter davčne obravnave posameznega prometa.

Docker storitev `migrate` novo migracijo ob naslednjem Docker zagonu izvede samodejno; za lokalni DEV jo namesti `npm run db:deploy`.
