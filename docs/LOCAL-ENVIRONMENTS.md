# Razvojno in lokalno LIVE okolje

Projekt uporablja dve ločeni delovni mapi, Compose projekta, podatkovni bazi, zbirki datotek in vrata. Nobena skrivnost iz `.env` ni shranjena v Git.

| Okolje | Veja | Mapa | Aplikacija | PostgreSQL | Compose projekt |
| --- | --- | --- | --- | --- | --- |
| DEV | `develop` | `proracuni` | `http://localhost:3001` | `localhost:5433` | `proracuni-dev` |
| LOCAL LIVE | `main` | `proracuni-live` | `http://localhost:3000` | `localhost:5432` | `proracuni-live` |

## Obvezen popravek URL-jev

V vsaki delovni mapi po namestitvi odvisnosti zaženite:

```powershell
npm run env:sync-db-urls
```

Ukaz prebere `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` in `POSTGRES_PORT` iz lokalnega `.env` ter varno ustvari:

- `DATABASE_URL` za ukaze Prisma iz Windows gostitelja (`localhost`);
- `DATABASE_URL_INTERNAL` za aplikacijo in migracije v Docker omrežju (`database:5432`).

Posebni znaki v uporabniškem imenu in geslu se URL-kodirajo samodejno. Ukaz ne izpiše skrivnosti in ga lahko varno ponovno zaženete po vsaki spremembi podatkov za bazo.

## Zagon DEV

V mapi `proracuni`:

```powershell
npm run env:sync-db-urls
docker compose --profile development up -d database mailpit
npm run db:migrate
npm run dev -- --port 3001
```

## Zagon LOCAL LIVE

V mapi `proracuni-live`:

```powershell
npm run env:sync-db-urls
docker compose up --build -d
docker compose ps -a
```

Storitev `migrate` se mora končati z `Exited (0)`, aplikacija in baza pa morata biti `Up` oziroma `healthy`.

## Sprememba gesla obstoječe baze

`POSTGRES_PASSWORD` inicializira uporabnika samo ob prvi izdelavi praznega PostgreSQL podatkovnega volumna. Sprememba vrednosti v `.env` zato ne spremeni gesla uporabnika v že obstoječi bazi.

Če je volume že vseboval podatke in ste spremenili geslo samo v `.env`, ne brišite volumna in ne zaganjajte `docker compose down -v`. Najprej ugotovite, kateri Compose projekt uporablja posamezni volume. Geslo je nato mogoče uskladiti z nedestruktivnim ukazom `ALTER ROLE`; to naredite šele za potrjeno pravo bazo in uporabnika.

Varna diagnostika, ki ne prikaže skrivnosti:

```powershell
docker compose ls
docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
docker volume ls | findstr proracuni
```

## Promocija sprememb

Razvoj poteka na `develop`. Ko je sprememba preizkušena, jo združite v `main`, nato v mapi `proracuni-live` posodobite vejo in ponovno zgradite okolje. Datotek `.env` med mapama nikoli ne kopirajte.
