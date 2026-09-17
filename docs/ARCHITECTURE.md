# Arhitektura ProRačuni

## Meje sistema

ProRačuni je modularni monolit: Next.js App Router skrbi za slovenski uporabniški vmesnik, strežniške akcije in HTTP API, PostgreSQL pa je edini vir resnice. Ta oblika je za Raspberry Pi ali lasten manjši strežnik preprostejša od več ločenih storitev, poslovna logika pa je še vedno ločena po mapah in jo je mogoče kasneje izločiti.

```mermaid
flowchart TD
  B[Brskalnik] -->|HTTPS| P[Caddy]
  P --> N[Next.js aplikacija]
  N --> D[(PostgreSQL)]
  N --> F[(Zasebna shramba datotek)]
  N --> M[SMTP strežnik]
```

## Sloji

| Mapa | Odgovornost |
| --- | --- |
| `src/app` | strani, postavitve, route handlers in strežniške akcije |
| `src/components` | predstavitvene in interaktivne komponente |
| `src/domain` | čista poslovna pravila, npr. številčenje in UPN podatki |
| `src/server` | podatkovni dostop, avtentikacija, avtorizacija, pošta in datoteke |
| `prisma` | angleški podatkovni model in migracije PostgreSQL |
| `scripts` | enkratna orodja, predvsem selitev stare baze |

Vsak strežniški vstop mora sam preveriti prijavo, vlogo in članstvo v podjetju. ID podjetja iz URL-ja ali obrazca ni dokaz dovoljenja.

## Več podjetij

`CompanyMembership` povezuje uporabnika s podjetjem in vlogo `OWNER`, `ACCOUNTANT` ali `VIEWER`. Vse poslovne poizvedbe so omejene z `companyId`. Računi vsebujejo posnetek podatkov izdajatelja in stranke, zato poznejša sprememba naslova ne spremeni že izdanega dokumenta.

## Prijava in seje

Za spletni odjemalec je predvidena podatkovno podprta, neprozorna seja:

1. Geslo je zgoščeno z Argon2id.
2. Po pravilnem geslu se ustvari kratkotrajna e-poštna MFA zahteva.
3. Strežnik pošlje šestmestno kodo, veljavno 10 minut; v bazi je samo njen SHA-256 odtis z ločeno skrivnostjo `MFA_CODE_PEPPER`.
4. Brskalnik do potrditve hrani samo neprozoren identifikator izziva v `HttpOnly` piškotku. Po največ petih napačnih kodah se izziv prekliče.
5. Po enkratni odobritvi se ustvari 256-bitni sejni žeton.
6. Brskalnik ga dobi samo v piškotku `__Host-proracuni_session` z `HttpOnly`, `Secure`, `SameSite=Lax` in `Path=/`.
7. Baza hrani samo odtis žetona, absolutni rok, drseči rok neaktivnosti, zadnjo uporabo in preklic.
8. Odjava prekliče strežniški zapis. Prijavni poskusi in ponovno pošiljanje kod so omejeni v PostgreSQL.

Žeton ni shranjen v `localStorage`. Access/refresh JWT nista potrebna za isti spletni origin; dodata se lahko kot ločen OAuth/API podsistem za prihodnjo mobilno aplikacijo ali javni API.

## Računi

- `InvoiceSeries` hrani naslednjo številko po podjetju in letu. Dodelitev mora teči v transakciji z zaklepom vrstice, da dva uporabnika ne dobita iste številke.
- Osnutek še nima nujno dokončne številke; številka se rezervira ob izdaji.
- `InvoiceLine.type` loči storitev, material, strošek in drugo.
- Plačila so samostojni zapisi. Status `PAID` je izpeljan iz vsote plačil, ne le iz ročne kljukice.
- Bančne povezave ni. Izpiski se dodajajo ročno ali s CSV uvozom, postavke pa se lahko povežejo z računom.
- Denar je vedno `Decimal`, nikoli JavaScript `float` v podatkovni logiki.

## Dokumenti in UPN QR

Stari XSLT je referenca za razpored: izdajatelj, prejemnik, podatki računa, objekt, postavke, material, opomba, znesek, zakonska opomba in QR. Novi PDF bo dinamična predloga iz posnetkov računa; logotip in QR ne bosta vsebovala lokalnih Windows poti.

`src/domain/payments/upn.ts` že pravilno pripravi 20 vrstic UPN QR, znesek v centih in trimestno vsoto dolžin prvih 19 polj. Sam izris kode mora v naslednji fazi zagotoviti QR različico 15, ECC M, ISO-8859-2 in ECI 000004 ter biti preverjen z več slovenskimi mobilnimi bankami.

## Obvestila

Obvestila se sinhronizirajo ob uporabi prijavljenega dela aplikacije. `dedupeKey` prepreči podvajanje istega opozorila za uporabnika, podjetje in obdobje. `groupKey` poveže prvi in zadnji opomnik iste mesečne akontacije, zato zaključitev opravila zapre oba zapisa. Vsaka sprememba je omejena na prijavljenega uporabnika, zaključitev akontacije pa se zapiše tudi v `AuditEvent`.

DDV ocena se izračuna iz skupne vrednosti izdanih računov tekočega koledarskega leta. Ker računovodska aplikacija ne pozna nujno vseh davčnih izjem in poslov zunaj nje, je rezultat namenoma označen kot informativen.

## Administracija in revizijska sled

`PlatformRole` je sistemska vloga in ni povezana z `CompanyMembership`. Zaščiteni `/admin` zato ne uporablja administratorske vloge kot bližnjice do podatkov podjetij. Prikazuje samo agregate, zdravje sistema ter metapodatke dogodkov in nima poti za odpiranje poslovnih dokumentov.

`AuditEvent` združuje skupni format dogodka, namen pa ločijo kategorije `BUSINESS`, `SECURITY`, `ADMIN` in `SYSTEM`. Zapis vsebuje dejanje, rezultat, resnost, čas, morebitnega izvajalca in podjetje, zgoščen IP, ID zahteve ter omejen uporabniški agent. Tehnični logger pred shranjevanjem odstrani ključe, ki lahko označujejo gesla, žetone, kode, povezovalne nize ali druge skrivnosti. Neobdelani strežniški dnevniki ostanejo zunaj spletnega vmesnika.

Administratorska seja ima strožji življenjski cikel od običajne: največ 8 ur absolutno in 30 minut neaktivnosti. Dodelitev ali odvzem vloge poteka z namenskim ukazom, ki prekliče vse uporabnikove obstoječe seje in dejanje zabeleži.

## Produkcijska varnost

- Caddy zagotovi TLS; aplikacija ni neposredno izpostavljena internetu.
- Skrivnosti so samo v `.env`, ki ni v Git-u.
- Vse vhodne podatke validira Zod na strežniku.
- Prijava, MFA, izvoz PDF in druge dražje akcije dobijo omejevanje hitrosti.
- Datoteke se preverijo po MIME, velikosti in podpisu ter se ne strežejo neposredno javnosti.
- Varnostno pomembne spremembe se zapišejo v `AuditEvent` brez gesel, žetonov ali celotnih osebnih podatkov.
- Redne šifrirane varnostne kopije PostgreSQL in datotek se hranijo na drugi napravi.
