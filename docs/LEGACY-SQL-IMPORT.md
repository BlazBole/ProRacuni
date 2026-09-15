# Uvoz starih računov iz SQL izvozov

Uvoznik bere phpMyAdmin/MariaDB izvoze neposredno iz datotek. Datotek ne izvaja kot SQL in nikoli ne spreminja izvornih izvozov. Vse datoteke v `legacy-data/` so izključene iz Gita in Docker slike, ker vsebujejo osebne ter poslovne podatke.

## Kaj se prenese

- stranke kot `Client`;
- glave računov kot arhivski `Invoice`;
- storitve kot `InvoiceLine`;
- zneski in datumi;
- stanje plačila ProInstrukcije;
- material Stantehnike kot arhivski metapodatki, ker izvor nima količine ali cene;
- stari ID-ji in kontrolni SHA-256 odtisi izvornih datotek.

Arhivske račune je mogoče pregledati v aplikaciji, ni pa jih mogoče urejati, izbrisati, označiti kot plačane ali izvoziti v PDF. Novi računi ostanejo popolnoma funkcionalni. Računi Stantehnike imajo oznako `Plačilo ni znano` in niso vključeni med odprte terjatve.

Potrjena poprava: zapis ProInstrukcije `RacunGlavaID=42` se uvozi kot `2025-3`. Izvorna vrednost `2024-3` ostane shranjena v `legacyOriginalNumber`, metapodatkih in poročilu.

## Priprava DEV

1. V DEV aplikaciji ustvarite podjetji ProInstrukcije in Stantehnika.
2. UUID podjetja prekopirajte iz naslova, na primer `/companies/UUID`.
3. V korenu projekta ustvarite mapo `legacy-data` in vanjo kopirajte vseh sedem izvozov z nespremenjenimi imeni:

   - `Stranka_ProInstrukcije.sql`
   - `RacunGlava_ProInstrukcije.sql`
   - `RacunPostavka_ProInstrukcije.sql`
   - `Stranka_Stantehnika.sql`
   - `RacunGlava_Stantehnika.sql`
   - `RacunPostavka_Stantehnika.sql`
   - `RacunMaterial_Stantehnika.sql`

4. Namestite shemo:

   ```powershell
   npm ci
   npm run db:generate
   npm run db:deploy
   ```

## Obvezni dry-run

```powershell
npm run legacy:inspect
```

Ukaz ne dostopa do baze in ne zapisuje poslovnih podatkov. Pričakovani kontrolni rezultat:

| Podjetje | Stranke | Računi | Postavke | Material | 2024 | 2025 | 2026 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ProInstrukcije | 119 | 422 | 445 | 0 | 4.028,04 EUR | 13.794,10 EUR | 6.753,05 EUR |
| Stantehnika | 27 | 89 | 479 | 9 | 6.969,00 EUR | 57.600,89 EUR | 17.476,20 EUR |

Celotno poročilo se shrani v `tmp/legacy-import/inspect-report.json` in ne vsebuje imen, naslovov ali e-poštnih naslovov strank.

## Uvoz v DEV

Vsako podjetje se uvozi posebej in znotraj ene transakcije. `UUID_PROINSTRUKCIJE` in `UUID_STANTEHNIKA` zamenjajte z vrednostma iz naslovne vrstice aplikacije.

```powershell
npm run legacy:import -- --company proinstrukcije --company-id UUID_PROINSTRUKCIJE
```

```powershell
npm run legacy:import -- --company stantehnika --company-id UUID_STANTEHNIKA
```

Ponovni zagon je varen: zapisi se ujemajo po kombinaciji podjetja in starega ID-ja ter se ne podvojijo. Če ciljno podjetje že vsebuje nov račun z enako številko, se uvoz pred pisanjem ustavi.

Po uvozu ponovno zaženite aplikacijo in preverite števila, vsote po letih, nekaj fizičnih in pravnih strank, plačan ter neplačan račun ProInstrukcije in arhivski račun Stantehnike.

## LOCAL LIVE

LIVE baze ne brišite, dokler DEV kontrola ni zaključena. Pred brisanjem se izdela `pg_dump` varnostna kopija, nato se odstrani samo natančno potrjeni LIVE podatkovni volume. Po ponovni registraciji računovodje in ustvarjanju obeh podjetij se izvede isti dry-run in ista dva uvozna ukaza. Destruktivne ukaze izvedite šele po ločeni potrditvi imena volumna.
