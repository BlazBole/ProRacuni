# Samodejni testi ProRačuni

Testi so razdeljeni na dve skupini. Hitri testi ne potrebujejo baze in se izvajajo ob vsaki spremembi. Integracijski testi zaženejo svojo namensko začasno PostgreSQL bazo ter preverijo dejanske migracije in omejitve baze.

## Vsakodnevno preverjanje v DEV

```powershell
npm run check
```

Ukaz izvede ESLint, TypeScript in hitre teste. Ti med drugim preverjajo gesla, UPN QR, številčenje, filtre računov, statistiko, obvestila, revizijske podatke, administratorske pravice, seje, omejevanje prijav in popolnost migracijskih datotek.

## Integracijski testi z začasno PostgreSQL bazo

Docker Desktop mora biti zagnan. Nato izvedite:

```powershell
npm run test:integration
```

Ukaz samodejno:

1. zažene ločen PostgreSQL na `127.0.0.1:55432`;
2. izvede vse Prisma migracije na prazni bazi `proracuni_test`;
3. preveri izolacijo podjetij, unikatnost številk računov, pravila sej, deduplikacijo obvestil ter obstoj revizijske sheme;
4. testno bazo in vsebnik po koncu odstrani.

Testni Compose vedno uporablja izrecno ime projekta `proracuni-integration-tests`, tudi če ima DEV `.env` nastavljen `COMPOSE_PROJECT_NAME=proracuni-dev`. Čiščenje odstrani samo testni vsebnik in nikoli ne uporablja možnosti `--remove-orphans`, zato DEV baza in Mailpit ostaneta zagnana.

Testi imajo dodatno varnostno blokado in zavrnejo ponastavitev katerekoli baze, ki ni natančno lokalna `proracuni_test` na portu `55432`. `DATABASE_URL` ali `TEST_DATABASE_URL` nikoli ne nastavite na DEV ali LIVE bazo za neposreden zagon integracijskih testov.

## Celotno preverjanje pred prenosom v LIVE

V DEV worktree-u izvedite:

```powershell
npm run check:production
```

To zaporedno izvede hitre teste, integracijske teste in produkcijsko gradnjo. Šele po uspehu naredite commit ter sledite postopku DEV → LIVE v `docs/LOCAL-ENVIRONMENTS.md`.

## GitHub Actions

Datoteka `.github/workflows/ci.yml` izvede ista ključna preverjanja ob vsakem pushu na `develop` ali `main` ter ob pull requestu. CI uporablja lastno PostgreSQL storitev in nima dostopa do lokalnih DEV ali LIVE podatkov.

## Kaj ostaja ročno

Pred pomembno izdajo ročno preverite še dejanski prejem e-pošte prek produkcijskega SMTP, videz ključnih strani v brskalniku, PDF račun in ponudbo ter UPN QR z bančno aplikacijo. Polnega brskalniškega E2E ogrodja trenutno namenoma ni, ker bi glede na velikost aplikacije prineslo več vzdrževanja kot koristi; smiselno ga bo dodati, ko bodo glavni uporabniški tokovi stabilni.

## Preizkus backupa in obnove (0.9.5)

```powershell
npm run backup:test
```

Potreben je Docker. Test uporabi unikaten Compose projekt, dve začasni
PostgreSQL 17 bazi in svoje volumne. Preveri celotne migracije, snapshot ob
sočasni spremembi, dump, obnovo podatkov in datotek ter napake pri kopiranju.
Vključi tudi hitre teste urnika, hrambe, integritete in izolacije okolij.
DEV in LIVE baza se ne uporabljata. Test je dodan tudi v GitHub Actions.
Podrobnosti in razlika med `backup:verify` in preizkusom obnove: [BACKUPS.md](BACKUPS.md).
