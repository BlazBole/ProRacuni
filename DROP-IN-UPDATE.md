# ProRačuni 0.9.5 - samodejne varnostne kopije

Ta drop-in dodaja Docker storitev za backupe na Windows localhostu in Linux VPS-u.
Izdeluje celotno kopijo PostgreSQL baze in vseh datotek, ki jih uporablja isto
stanje baze. Privzeti interval je 24 ur, hramba pa 30 uspešnih samodejnih kopij.
Ročne in predposodobitvene kopije se ne čistijo samodejno.

- ločeni mapi za DEV in LIVE;
- isti snapshot za podatke baze in seznam datotek;
- preverjanje velikosti in SHA-256 datotek;
- objava kopije šele po uspešni izdelavi;
- urnik se ohrani po izklopu, spanju ali ponovnem zagonu;
- neuspešne kopije se ponovijo, hkratni backupa sta preprečena;
- ročni ukazi `npm run backup`, `backup:pre-update`, `backup:start`, `backup:status`, `backup:verify`;
- preizkus dejanske obnove v dveh ločenih testnih PostgreSQL bazah: `npm run backup:test`.

Ni nove Prisma migracije. `.env` ni vključena; dodajte nastavitve iz
[docs/BACKUPS.md](docs/BACKUPS.md).

Najprej prekopirajte vsebino mape `proracuni` iz ZIP-a v DEV, nato izvedite:

```powershell
npm ci
npm run backup:test
npm run check:production
```

Natančna navodila za DEV, prvo namestitev v LIVE in poznejši VPS so v
[docs/BACKUPS.md](docs/BACKUPS.md). Backup storitev se prvič vključi z
`npm run backup:start`; za vsakokratni LIVE zagon dodajte `COMPOSE_PROFILES=backup`.
V DEV uporabljajte npm ukaze, ki vključijo lokalno mapo datotek.

Kopije se shranjujejo na gostitelju. Zunanji prenos/šifriranje ter varna kopija
LIVE `.env` se uredijo posebej. Pred prvo posodobitvijo LIVE uporabite dosedanji
`.dump` postopek, nato lahko uporabljate `npm run backup:pre-update`.

# ProRačuni 0.9.4 - urejanje in varen izbris strank

Ta drop-in ohrani vse funkcije različice 0.9.3 ter zaključi produkcijsko upravljanje imenika strank.

- na seznamu strank je dodan gumb `Uredi`;
- urejati je mogoče vrsto stranke, ime oziroma naziv, davčno in matično številko, naslov, pošto, kraj, državo, e-pošto, telefon ter opombe;
- ob spremembi fizične osebe v pravno ali obratno se neveljavna polja varno počistijo;
- spremembe so vedno omejene na trenutno podjetje in ponovno avtorizirane v strežniški akciji;
- izbris zahteva ponovni vnos natančnega prikazanega imena stranke;
- stranko brez računov in ponudb je mogoče trajno izbrisati;
- izbris stranke s povezanimi računi ali ponudbami je zavrnjen, da ostaneta poslovna in revizijska zgodovina ohranjeni;
- ustvarjanje, urejanje in izbris stranke se beležijo v revizijski sledi;
- uporabnik z vlogo samo za ogled ne vidi kontrol za dodajanje ali urejanje in ne more neposredno izvesti spremembe.

Različica ne spreminja Prisma sheme in nima nove migracije. Po namestitvi v DEV izvedite:

```powershell
npm ci
npm run db:generate
npm run check:production
```

Za ročni preizkus ustvarite začasno stranko brez dokumentov, uredite vse podatke in jo izbrišite s potrditvijo imena. Nato odprite stranko z računom in preverite, da aplikacija izbris pravilno prepreči.

# ProRačuni 0.9.3 - popolnoma odziven uporabniški vmesnik

Ta drop-in ohrani vse funkcije različice 0.9.2 in izboljša uporabo na telefonu, tablici ter računalniku.

- `Zadnji računi`, glavni seznam računov, ponudbe in postavke dokumentov se na telefonu prikažejo kot berljive kartice brez vodoravnega drsenja;
- `Zahteva pozornost` in `Hitri dostop` pravilno prilagodita dolga besedila ter imata večje dotikalne površine;
- urejevalnika računa in ponudbe nimata več fiksne mobilne širine 850 px, temveč označena odzivna polja;
- glave strani, filtri, paginacija, obvestila, predogled dokumenta in navigacija se prilagodijo ozkim zaslonom;
- izbris podjetja ima na telefonu dovolj odmika, celozaslonski potrditveni gumb in vnos, ki na iOS-u ne sproži neželenega približevanja;
- dodani so regresijski testi za ključne mobilne postavitve in dotikalne kontrole.

Različica ne spreminja Prisma sheme in nima nove migracije. Po namestitvi v DEV izvedite:

```powershell
npm ci
npm run db:generate
npm run check:production
```

Za ročni pregled preverite širine približno 375 px, 768 px in običajen namizni zaslon. V brskalnikovem Device Toolbar preverite nadzorno ploščo podjetja, seznam računov, ustvarjanje računa, predogled računa ter `Nastavitve podjetja -> Izbris podjetja`.

# ProRačuni 0.9.2 - varen izbris podjetja

Popravek paketa vključuje tudi Windows združljiv zagon integracijskih testov brez `npx.cmd` in prisilno ločen Compose projekt `proracuni-integration-tests`. Testno čiščenje ne more več odstraniti DEV baze ali Mailpita kot osirotelih vsebnikov.

Ta drop-in ohrani vse funkcije različice 0.9.1 in v `Podjetje -> Nastavitve podjetja` doda varen trajni izbris podjetja.

- izbris lahko sproži samo član z vlogo `OWNER`;
- uporabnik mora ponovno vpisati natančno davčno številko podjetja;
- dovoljenje in potrditev se ponovno preverita na strežniku;
- računi in ponudbe se odstranijo znotraj iste transakcije pred podjetjem;
- kaskadno se odstranijo stranke, postavke, plačila, dokumenti, izpiski, obvestila in članstva;
- po uspehu se odstrani tudi mapa naloženih datotek podjetja;
- v globalni revizijski sledi ostane zapis o izbrisu brez davčne številke in poslovne vsebine;
- ob napaki podatkovna transakcija v celoti odstopi in podjetje ostane nespremenjeno.

Različica ne spreminja Prisma sheme in nima nove migracije. Po namestitvi v DEV izvedite:

```powershell
npm ci
npm run db:generate
npm run check:production
```

Pred ročnim preizkusom ustvarite ločeno začasno podjetje z nekaj testnimi podatki. Funkcije ne preizkušajte na podjetju, katerega podatke potrebujete.

# ProRačuni 0.9.1 - nujni produkcijski testi

Ta drop-in ohrani vse funkcije različice 0.9.0 in doda manjkajoča samodejna preverjanja brez spremembe podatkovnega modela ali uporabniškega vmesnika.

- testi administratorskih in podjetniških pravic;
- testi trajanja ter poteka navadnih in administratorskih sej;
- testi omejevanja prijavnih poskusov;
- testi varnega filtriranja administratorskih dogodkov;
- preverjanje, da ima vsaka Prisma migracija datoteko `migration.sql`;
- izolirana PostgreSQL integracijska baza na portu `55432`;
- testi izolacije podjetij, unikatnosti računov, sej, revizijske sledi in obvestil;
- ukaz `npm run check:production` za preverjanje pred prenosom v LIVE;
- GitHub Actions preverjanje vej `develop` in `main`.

Namestitev v DEV:

```powershell
npm ci
npm run db:generate
npm run check:production
```

Docker Desktop mora biti zagnan. Integracijska baza je začasna, po testu se odstrani in se nikoli ne poveže z DEV ali LIVE bazo. Različica 0.9.1 nima nove Prisma migracije, zato zaradi tega drop-ina ni treba spreminjati ali ponastavljati baze. Več je opisano v `docs/TESTING.md`.

# ProRačuni 0.9.0 - varen administratorski center

Ta drop-in ohrani vse funkcije različice 0.8.0 in doda ločen, samo-za-branje administratorski prostor.

- globalna vloga `PLATFORM_ADMIN`, ločena od članstev v podjetjih;
- zaščiteni pregledi `/admin`, `/admin/security`, `/admin/audit` in `/admin/errors`;
- zdravje baze, datotečnega prostora, SMTP konfiguracije, sej in migracij;
- varnostni dogodki prijave, MFA, sprememb gesel, omejitev poskusov in zavrnjenih dostopov;
- revizijska sled poslovnih in administratorskih dejanj;
- varni povzetki ključnih sistemskih napak brez stack tracev in skrivnosti;
- filtri po obdobju, kategoriji, rezultatu, resnosti, uporabniku in podjetju;
- največ 8-urna administratorska seja in 30-minutni rok neaktivnosti;
- varen ukaz za dodelitev ali odvzem administratorja s samodejnim preklicem sej;
- odstranjen je mali lebdeči card nad stolpci statistike; izbrani mesec ostane prikazan v zgornji vrstici.

Nova migracija `20260916300000_platform_admin_audit_center` samo razširi uporabnike in obstoječo revizijsko sled. Ne briše uporabnikov, podjetij, računov ali prejšnjih dogodkov.

## Namestitev v DEV

1. Razširite ZIP in vsebino mape `proracuni` prekopirajte čez DEV projekt.
2. Datoteke `.env` ne brišite in je ne prepisujte; v ZIP-u ni vključena.
3. Preverite, da obstaja:

   ```text
   prisma/migrations/20260916300000_platform_admin_audit_center/migration.sql
   ```

4. Zaženite:

   ```powershell
   npm ci
   npm run db:generate
   npm run db:deploy
   npm run check
   npm run build
   ```

## Dodelitev administratorja

Uporabnik mora biti že registriran, aktiven in potrjen z MFA:

```powershell
npm run admin:grant -- vas-admin@email.si
```

Ukaz prekliče njegove obstoječe seje. Po novi prijavi z MFA se prikaže povezava `Administracija`. Za odvzem uporabite:

```powershell
npm run admin:revoke -- vas-admin@email.si
```

Pred ukazom preverite mapo in `DATABASE_URL`, saj ukaz spremeni samo trenutno DEV ali LIVE bazo. Podrobna navodila so v `docs/ADMIN-CENTER.md`.

## Preizkus

1. Odprite `/admin` z administratorskim računom.
2. Z navadnim uporabnikom preverite, da preusmeritev iz `/admin` vodi nazaj na `/companies`.
3. Naredite eno napačno prijavo in eno pravilno prijavo z MFA.
4. V `Administracija -> Varnostni dogodki` preverite oba dogodka.
5. Odprite `Revizijska sled` in preverite poslovne dogodke brez možnosti odpiranja računov.
6. Preverite filtre in temno temo.

## Prenos v LOCAL LIVE

Po uspešnem DEV preizkusu sledite postopku iz `docs/LOCAL-ENVIRONMENTS.md`. Pred `docker compose up --build -d` naredite backup LIVE baze, ker ta različica vsebuje migracijo. Docker storitev `migrate` jo izvede samodejno; `Exited (0)` je pravilen rezultat.

## Funkcije prejšnje različice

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

## Splošna namestitev prejšnjih funkcij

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
