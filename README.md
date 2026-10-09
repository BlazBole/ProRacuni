# ProRačuni

Produkcijsko usmerjeno ogrodje računovodske aplikacije za manjša slovenska podjetja, ki niso zavezanci za DDV. Uporabniški vmesnik je slovenski, koda in podatkovni model pa sta poenotena v angleščini.

Različica 0.9.5 vsebuje delujočo registracijo in prijavo z obvezno e-poštno MFA kodo, varno obnovitev in spremembo gesla, profil računovodje, podatkovno podprte seje, delovno ploščo računovodje, urejanje in varen izbris podjetij, popolno urejanje ter varen izbris neuporabljenih strank, filtriranje računov, sledljive ponudbe, računovodska obvestila, napredno interaktivno statistiko, ločen varen administratorski center, razširjen nabor produkcijskih testov ter popolnoma odziven vmesnik za telefon, tablico in računalnik.

## Tehnologije

- Next.js 16 App Router, React 19 in TypeScript
- PostgreSQL 17 in Prisma ORM 7
- Tailwind CSS 4 ter lastni oblikovni sistem
- podatkovno podprte neprozorne seje, Argon2id in e-poštna MFA zasnova
- Docker Compose, Caddy za HTTPS in Mailpit za razvojno pošto

## Hiter začetek v VS Code

Potrebujete Node.js 24 LTS, Docker Desktop oziroma Docker Engine z dodatkom Compose in VS Code.

1. Odprite mapo `proracuni` v VS Code.
2. Kopirajte `.env.example` v `.env`.
3. V `.env` zamenjajte vse vrednosti `CHANGE_ME`. Vsaka vrednost `SESSION_PEPPER`, `MFA_CODE_PEPPER` in `IP_HASH_PEPPER` mora biti drugačna. Naključno vrednost lahko v PowerShellu ustvarite z:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```
4. Samodejno ustvarite oba pravilno kodirana PostgreSQL URL-ja:

   ```powershell
   npm run env:sync-db-urls
   ```

5. Zaženite PostgreSQL in razvojni poštni predal:

   ```bash
   docker compose --profile development up -d database mailpit
   ```

6. Namestite odvisnosti in pripravite bazo:

   ```bash
   npm ci
   npm run db:generate
   npm run db:migrate
   ```

7. Zaženite aplikacijo:

   ```bash
   npm run dev
   ```

8. Odprite naslov, določen z `APP_URL`, in ustvarite račun računovodje. Razvojna MFA e-pošta se prikaže na vratih `MAILPIT_UI_PORT`. Prisma Studio zaženete z `npm run db:studio`.

## Kaj je v tej različici že povezano

- registracija računovodje in potrditev e-pošte s šestmestno kodo;
- prijava z geslom in obvezno MFA kodo ob vsaki novi seji;
- samostojna obnovitev pozabljenega gesla z enkratno e-poštno kodo;
- profil računovodje in sprememba gesla s trenutnim geslom ter e-poštno kodo;
- preklic vseh aktivnih sej po uspešni spremembi gesla;
- neprozoren `HttpOnly` sejni piškotek, zgoščen žeton in preklic seje v PostgreSQL;
- omejevanje prijavnih poskusov, pet poskusov kode in desetminutna veljavnost;
- nadzorna plošča računovodje z vsemi podjetji;
- dodajanje podjetja, zasebni logotip in članstvo `OWNER`;
- pogled podjetja z dejanskimi statistikami, strankami in računi;
- strežniško iskanje, filtriranje in paginacija računov;
- dodajanje fizične ali pravne osebe;
- urejanje vseh poslovnih in kontaktnih podatkov stranke ter varen izbris s potrditvijo imena;
- zaščita strank, povezanih z računi ali ponudbami, pred izbrisom poslovne zgodovine;
- shranjevanje osnutka računa z delom, materialom, stroški, lokacijo in opombo;
- naknadno urejanje vseh podatkov in postavk shranjenega osnutka;
- posamezni materiali oziroma dodatni opisi kot alineje pod pripadajočo postavko;
- transakcijska izdaja s številčenjem `2026-1` ter ročna označitev plačila;
- urejanje naziva, davčne in matične številke, TRR-ja, naslova, kontaktov, roka plačila, pravne opombe in logotipa;
- varen trajni izbris podjetja samo za lastnika, potrjen s ponovnim vnosom davčne številke;
- transakcijski izbris strank, računov, ponudb, plačil, dokumentov in naloženih datotek podjetja z ohranjeno revizijsko sledjo;
- pregled posameznega računa iz osnovne plošče ali seznama računov;
- dinamični PDF v klasični Letter predlogi stare aplikacije za osnutke in izdane račune;
- objekt pod podatki naslovnika in skupna opomba pod vsemi postavkami;
- barvni poudarki PDF-ja, povzeti iz logotipa podjetja;
- UPN QR z ISO-8859-2 ECI, ki se prikaže po izdaji računa;
- odpiranje PDF-ja v novem zavihku in neposreden prenos;
- zgodovinski posnetek podatkov izdajatelja in logotipa ob izdaji računa;
- potrjen trajni izbris osnutka ali zadnjega izdanega računa v letu;
- varna vrnitev števca po izbrisu zadnjega izdanega računa, brez preskočene številke;
- ločena letna serija ponudb v obliki `P-2026-1`;
- statusi ponudbe: osnutek, poslana, odobrena, zavrnjena, potekla in pretvorjena;
- ustvarjanje, urejanje, pregled in PDF predračuna z rokom veljavnosti;
- samodejna označitev poslane ponudbe kot potekle po roku;
- enkratna pretvorba odobrene ponudbe v urejljiv osnutek računa;
- trajna povezava med ponudbo in računom ter zapisa v revizijski sledi.
- dry-run in transakcijski uvoz starih strank, računov, postavk ter materiala iz SQL datotek;
- arhivska zaščita uvoženih računov pred urejanjem, brisanjem, spremembo plačila in PDF-izvozom;
- oznaka neznanega plačila za Stantehniko brez napačnega povečevanja odprtih terjatev;
- revizijsko ohranjena poprava starega računa ID 42 iz `2024-3` v `2025-3`.
- osebni predal obvestil in števec neprebranih opozoril v zvončku;
- opomnika za mesečno akontacijo 10. in 18. v mesecu z možnostjo zaključitve opravila;
- ocena letnega prometa iz izdanih računov ter opozorila pri 50.000 EUR, nad 60.000 EUR in nad 66.000 EUR;
- ločeni nastavitvi opomnikov za akontacijo in spremljanja DDV mej za vsako podjetje.
- interaktivni mesečni graf z natančnim zneskom ob kliku, dotiku ali fokusu tipkovnice;
- ločen prikaz izdanih računov in dejansko evidentiranih plačil;
- letni filter, primerjava s prejšnjim letom, povprečje in mediana računa;
- največje stranke, struktura postavk, odprte in zapadle terjatve ter stanje arhivskih plačil.
- globalna sistemska vloga `PLATFORM_ADMIN`, ločena od vlog v podjetjih;
- zaščiten administratorski center za zdravje sistema, varnostne dogodke, revizijsko sled in varne povzetke napak;
- krajše administratorske seje, obvezna MFA in preklic sej ob spremembi administratorske vloge;
- filtri administratorskih dogodkov brez možnosti vpogleda v vsebino računov ali dokumentov;
- čiščenje občutljivih metapodatkov pred zapisom dnevnika.

## Preverjanje

```bash
npm run check
npm run test:integration
npm run build
```

`npm run check` izvede ESLint, TypeScript in hitre teste poslovnih ter varnostnih pravil. `npm run test:integration` v Dockerju zažene ločeno začasno PostgreSQL bazo in preveri migracije, izolacijo podjetij ter ključne omejitve baze. Celoten predprodukcijski pregled izvedete z enim ukazom `npm run check:production`. Podrobnosti so v [navodilih za testiranje](docs/TESTING.md).

Vzorec PDF-ja za vizualno preverjanje lahko ustvarite z `npm run pdf:sample`; shrani se v `tmp/pdfs/` in ni del produkcijskih podatkov. Vzorec ponudbe ustvarite z `npm run pdf:sample-quote`.

## Zagon celotnega okolja v Dockerju

```bash
docker compose --profile development up --build -d
```

Aplikacija je lokalno na `http://localhost:3000`. Za javni strežnik nastavite pravo domeno v `APP_DOMAIN`, `APP_URL=https://vasa-domena.si`, produkcijski SMTP in nato zaženite:

```bash
docker compose --profile production up --build -d
```

DNS zapis domene mora kazati na strežnik, vrata 80 in 443 morajo biti odprta, aplikacijskih vrat 3000 pa ne izpostavljajte internetu. Caddy sam pridobi in obnavlja TLS certifikat. Za Raspberry Pi uporabite 64-bitni Raspberry Pi OS; uporabljene slike imajo `arm64` različice.

## Samodejne varnostne kopije

Različica 0.9.5 dodaja prenosljivo Docker backup storitev za localhost in VPS,
ločene kopije DEV/LIVE, preverjanje datotek in preizkus obnove. Namestitev in
ukazi so v [navodilih za backupe](docs/BACKUPS.md).

## Struktura in naslednji koraki

- [Arhitektura](docs/ARCHITECTURE.md)
- [DEV in LOCAL LIVE okolje](docs/LOCAL-ENVIRONMENTS.md)
- [Samodejne varnostne kopije](docs/BACKUPS.md)
- [Obvestila računovodje](docs/NOTIFICATIONS.md)
- [Statistika in pomen metrik](docs/ANALYTICS.md)
- [Administratorski center](docs/ADMIN-CENTER.md)
- [Samodejni testi](docs/TESTING.md)
- [Selitev stare baze](docs/MIGRATION.md)
- [Uvoz priloženih SQL izvozov](docs/LEGACY-SQL-IMPORT.md)
- [Načrt po fazah](docs/ROADMAP.md)
- [Varnostno opozorilo](SECURITY.md)
- Podatkovni model: `prisma/schema.prisma`
- Migrator: `scripts/migrate-legacy.ts`
- UPN podatki: `src/domain/payments/upn.ts`

Najbolj smiselna naslednja faza je urejanje strank, delna plačila, preklic/podvajanje računa in pošiljanje PDF-ja po e-pošti.

### Drop-in nadgradnja iz različice 0.7.0

1. Razširite ZIP in vsebino mape `proracuni` prekopirajte čez obstoječo mapo. Datoteka `.env` ni vključena in ostane nespremenjena.
2. Zaženite `docker compose --profile development up --build -d`.
3. Preverite stanje z `docker compose --profile development ps -a`.

Prenova statistike ne dodaja nove migracije. Paket še vedno vsebuje migracijo obvestil iz različice 0.7.0, zato jo bo storitev `migrate` namestila, če še ni bila izvedena. Obstoječi uporabniki, podjetja, računi in podatki ostanejo ohranjeni.

## Pomembne meje te faze

- Urejanje podjetij je vključeno; urejanje in arhiviranje strank sledi v naslednji fazi.
- Račun je mogoče shraniti, izdati in v celoti označiti kot plačan; delna plačila in preklic sledijo.
- UPN QR se izriše v PDF-ju z ECI ISO-8859-2. Pred produkcijsko uporabo ga je treba preizkusiti v več slovenskih mobilnih bankah.
- Migrator se najprej požene na kopiji stare baze in po kontrolnem poročilu dopolni za dejansko shemo.
