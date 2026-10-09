# DEV in LOCAL LIVE okolje

Projekt uporablja dve popolnoma ločeni delovni mapi, Git veji, Compose projekta, podatkovni bazi, zbirki naloženih datotek in vrata. Obe okolji lahko delujeta hkrati.

| Okolje | Namen | Git veja | Mapa | Aplikacija | PostgreSQL | Compose projekt |
| --- | --- | --- | --- | --- | --- | --- |
| DEV | razvoj in preizkušanje | `develop` | `C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni` | `http://localhost:3001` | `localhost:5433` | `proracuni-dev` |
| LOCAL LIVE | dejanska vsakodnevna uporaba | `main` | `C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni-live` | `http://localhost:3000` | `localhost:5432` | `proracuni` |

DEV aplikacija teče neposredno z `npm run dev`, njena PostgreSQL baza in Mailpit pa v Dockerju. LOCAL LIVE aplikacija, migracije in PostgreSQL tečejo v Dockerju.

## Najpomembnejša pravila

1. Kodo spreminjajte samo v mapi `proracuni` na veji `develop`.
2. Resnične račune in ponudbe ustvarjajte samo v LOCAL LIVE na `http://localhost:3000`.
3. `.env` datotek nikoli ne kopirajte med okoljema in jih nikoli ne dodajte v Git.
4. DEV baze ne kopirajte več čez LIVE bazo. Po začetnem prenosu se shema posodablja samo s Prisma migracijami.
5. V LIVE ne uporabljajte `prisma migrate dev`; migracije izvede Docker storitev `migrate` z ukazom `prisma migrate deploy`.
6. Nikoli ne uporabite `docker compose down -v`, ker `-v` izbriše podatkovni volume.
7. Starega uvoza `legacy:import` ne zaganjajte ponovno v LIVE.

## Preverjanje pravilne ločitve

Ukaze lahko zaženete iz katerekoli od obeh map:

```powershell
git worktree list
docker compose ls
docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
docker volume ls | findstr proracuni
```

Pričakovana Git worktree-a:

```text
...\proracuni       [develop]
...\proracuni-live  [main]
```

Pomembni Docker volumni so ločeni:

```text
proracuni-dev_postgres_data
proracuni_postgres_data
proracuni_uploads
```

## Datoteki `.env`

Vsaka mapa ima svojo lokalno `.env`, ki je Git ne spremlja.

Ključne DEV vrednosti:

```env
NODE_ENV=development
COMPOSE_PROJECT_NAME=proracuni-dev
APP_URL=http://localhost:3001
APP_PORT=3001
POSTGRES_DB=proracuni_dev
POSTGRES_USER=proracuni_dev
POSTGRES_PORT=5433
MAILPIT_SMTP_PORT=1026
MAILPIT_UI_PORT=8026
```

Ključne LOCAL LIVE vrednosti:

```env
NODE_ENV=production
COMPOSE_PROJECT_NAME=proracuni
APP_URL=http://localhost:3000
APP_PORT=3000
POSTGRES_DB=proracuni
POSTGRES_USER=proracuni
POSTGRES_PORT=5432
```

Vrednosti `POSTGRES_PASSWORD`, `SESSION_PEPPER`, `MFA_CODE_PEPPER`, `IP_HASH_PEPPER`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` in SMTP geslo morajo ostati skrivne. DEV in LIVE naj uporabljata različne skrivnosti.

Po spremembi PostgreSQL nastavitev v posamezni `.env` vedno v isti mapi zaženite:

```powershell
npm run env:sync-db-urls
```

Ukaz ustvari:

- `DATABASE_URL` za Prisma ukaze iz Windows gostitelja (`localhost`);
- `DATABASE_URL_INTERNAL` za aplikacijo in migracije znotraj Docker omrežja (`database:5432`).

Posebni znaki v uporabniku in geslu se URL-kodirajo samodejno. Ukaz skrivnosti ne izpiše.

## Vsakodnevni zagon DEV

Odprite PowerShell ali terminal VS Code in zaženite:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
git branch --show-current
docker compose --profile development up -d database mailpit
npm run dev -- --port 3001
```

Veja mora biti:

```text
develop
```

Naslovi:

- DEV aplikacija: `http://localhost:3001`
- DEV Mailpit: `http://localhost:8026`
- DEV PostgreSQL: `localhost:5433`

Ukaz `npm run dev` ostane aktiven v terminalu. Za ustavitev Next.js strežnika pritisnite `Ctrl + C`.

Docker baze in Mailpita ni treba ustaviti ob vsakem koncu dela. Če ju želite ustaviti brez izgube podatkov:

```powershell
docker compose --profile development stop database mailpit
```

Ponovno ju zaženete z:

```powershell
docker compose --profile development up -d database mailpit
```

### DEV po `git pull` ali namestitvi drop-ina

Če so se spremenile odvisnosti ali Prisma shema, pred zagonom izvedite:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
npm ci
npm run env:sync-db-urls
docker compose --profile development up -d database mailpit
npm run db:generate
npm run db:deploy
npm run check
npm run dev -- --port 3001
```

`db:deploy` namesti že pripravljene migracije. Ko med razvojem sami ustvarjate novo spremembo `schema.prisma`, migracijo ustvarite samo v DEV:

```powershell
npm run db:migrate -- --name kratko_ime_spremembe
```

Novo mapo v `prisma/migrations/` obvezno vključite v commit.

## Vsakodnevni zagon LOCAL LIVE

LOCAL LIVE je v celoti v Dockerju:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni-live
git branch --show-current
docker compose up -d
docker compose ps -a
```

Veja mora biti:

```text
main
```

Naslovi:

- LOCAL LIVE aplikacija: `http://localhost:3000`
- LOCAL LIVE PostgreSQL: `localhost:5432`

Pričakovano stanje:

- `database`: `Up (healthy)`;
- `migrate`: `Exited (0)`;
- `app`: `Up (healthy)` oziroma kratek čas `health: starting`.

Če `app` še ni healthy, počakajte približno 30 sekund in ponovno izvedite:

```powershell
docker compose ps -a
```

LIVE okolje varno ustavite brez brisanja podatkov:

```powershell
docker compose stop
```

Za običajni ponovni zagon obstoječe slike ni potreben `--build`.

## Pregled dnevnikov in diagnostika

DEV Docker storitvi:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
docker compose --profile development ps -a
docker compose --profile development logs --no-color --tail=200 database mailpit
```

LOCAL LIVE:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni-live
docker compose ps -a
docker compose logs --no-color --tail=200 migrate
docker compose logs --no-color --tail=200 app
docker compose logs --no-color --tail=200 database
```

Preverjanje zdravja LIVE aplikacije:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

## Razvoj, preverjanje in commit na `develop`

Vse spremembe najprej naredite in preizkusite v DEV. Pred commitom:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
git branch --show-current
git status --short
npm run db:generate
npm run check:production
git diff --check
```

Veja mora biti `develop`, preverjanja pa uspešna. `git diff --check` lahko na Windows prikaže opozorila `LF will be replaced by CRLF`; to niso napake. Če se odpre pregledovalnik z znakom `:`, ga zaprite s tipko `q`.

Preglejte datoteke:

```powershell
git status --short
git diff --stat
git diff --name-only
```

Med spremembami ne smejo biti:

- `.env`;
- `data/`, `tmp/` ali `backups/`;
- `legacy-data/` in stari SQL izvozi;
- `node_modules/` ali `.next/`;
- datoteke z dejanskimi gesli, e-poštnimi podatki ali osebnimi podatki strank.

Ko je seznam pravilen:

```powershell
git add .
git status --short
git diff --cached --stat
git diff --cached --name-only
git commit -m "feat: kratek opis spremembe"
git push origin develop
```

Če `git status --short` po pushu ne izpiše ničesar, je DEV worktree čist.

Primeri imen commitov:

```text
feat: add account recovery and invoice filters
fix: correct invoice total calculation
docs: expand local environment workflow
```

## Samodejne kopije od različice 0.9.5

Nastavite jih po [BACKUPS.md](BACKUPS.md). Kopije ostanejo ločene po Compose
projektu. DEV uporablja lokalno mapo datotek, LIVE pa Docker uploads volume.

## Promocija `develop` v LOCAL LIVE

Promocijo izvedite šele, ko sprememba v DEV deluje in so vsa preverjanja uspešna.

### 1. Preverite DEV commit

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
git status --short
git log -1 --oneline
git push origin develop
```

`git status --short` mora biti prazen.

### 2. Izdelajte varnostno kopijo LIVE baze

Če je v LIVE že nameščena različica 0.9.5, najprej izvedite
`npm run backup:pre-update` in počakajte na uspešen rezultat. Ukaz kopira bazo
in njene datoteke; samodejno čiščenje te kopije ne odstrani.

Za prvo namestitev 0.9.5 oziroma dosedanji ročni postopek uporabite spodnje
ukaze. Varnostne kopije hranite zunaj Git worktree-a:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni-live
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupDirectory = "C:\Users\blazb\Documents\LocalProjects\ProRacuni\database-backups"
New-Item -ItemType Directory -Force $backupDirectory
docker compose exec -T database pg_dump -U proracuni -d proracuni -Fc --no-owner --no-privileges -f "/tmp/proracuni-$stamp.dump"
docker compose cp "database:/tmp/proracuni-$stamp.dump" "$backupDirectory\proracuni-$stamp.dump"
Get-Item "$backupDirectory\proracuni-$stamp.dump" | Select-Object Name, Length, LastWriteTime
```

Datoteka mora obstajati in imeti `Length` večji od `0`.

### 3. Fast-forward merge v `main`

V LIVE worktree-u:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni-live
git status --short
git fetch origin
git merge --ff-only origin/develop
git push origin main
git log -1 --oneline
```

Pred merge-em mora biti `git status --short` prazen. Če `git merge --ff-only` ne uspe, ne uporabljajte `--force`, `reset --hard` ali ročnega kopiranja datotek; najprej ugotovite, zakaj sta se veji razšli.

### 4. Namestitev nove kode in migracij v LOCAL LIVE

```powershell
npm ci
npm run env:sync-db-urls
docker compose up --build -d
docker compose ps -a
```

Docker najprej počaka na zdravo bazo, nato storitev `migrate` izvede vse manjkajoče migracije in se konča z `Exited (0)`. Aplikacija se zažene šele po uspešnih migracijah.

Po približno 30 sekundah ponovno preverite:

```powershell
docker compose ps -a
Invoke-RestMethod http://localhost:3000/api/health
```

Če `migrate` ali `app` ne uspe:

```powershell
docker compose logs --no-color --tail=200 migrate
docker compose logs --no-color --tail=200 app
```

LIVE podatkov med tem postopkom ne kopirajte, ne uvažajte in ne brišite. Prisma migracije spreminjajo samo shemo in ohranijo obstoječe uporabnike, podjetja, stranke, račune, ponudbe in logotipe.

## Hiter povzetek celotnega toka

### Razvoj

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
docker compose --profile development up -d database mailpit
npm run dev -- --port 3001
```

### Preverjanje in commit

```powershell
npm run db:generate
npm run check:production
git add .
git commit -m "feat: opis spremembe"
git push origin develop
```

### Prenos v LIVE

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni-live
git status --short
git fetch origin
git merge --ff-only origin/develop
git push origin main
npm ci
npm run env:sync-db-urls
docker compose up --build -d
docker compose ps -a
```

## Kaj se prenaša in kaj ostane ločeno

| Element | Prenos DEV → LIVE |
| --- | --- |
| Izvorna koda | Da, prek Git `develop → main` |
| Prisma migracije | Da, kot del kode; LIVE jih izvede z `migrate deploy` |
| `package.json` in `package-lock.json` | Da, prek Git |
| `.env` | Ne, vsako okolje ima svojega |
| PostgreSQL podatki | Ne |
| Logotipi in naložene datoteke | Ne |
| Aktivne prijavne seje | Ne |
| `node_modules` in `.next` | Ne, ustvarita se lokalno oziroma v Docker sliki |

## PostgreSQL geslo obstoječega volumna

`POSTGRES_PASSWORD` inicializira uporabnika samo ob prvi izdelavi praznega PostgreSQL volumna. Sprememba vrednosti v `.env` ne spremeni gesla uporabnika v že obstoječi bazi.

Če je volume že vseboval podatke in ste spremenili geslo samo v `.env`, ne brišite volumna. Najprej potrdite pravo okolje, vsebnik, bazo in uporabnika. Geslo nato uskladite z `ALTER ROLE` ter ponovno zaženite `npm run env:sync-db-urls` v isti mapi.

Varna diagnostika brez prikaza gesla:

```powershell
docker compose ls
docker inspect --format "{{range .Config.Env}}{{println .}}{{end}}" proracuni-database-1 | Select-String "^POSTGRES_(USER|DB)="
docker inspect --format "{{range .Mounts}}{{println .Name .Destination}}{{end}}" proracuni-database-1
```

## Če je promocija kode neuspešna

Ne brišite baze in ne uporabljajte `git reset --hard`. Najprej shranite dnevnike ter ugotovite, ali je težava v buildu, migraciji ali zagonu aplikacije.

Za programski popravek naredite nov popravljalni commit na `develop`, ga preverite in ponovite običajni merge v `main`. Če je potreben Git revert, ga prav tako najprej naredite na `develop`:

```powershell
cd C:\Users\blazb\Documents\LocalProjects\ProRacuni\proracuni
git revert ID_COMMITA
npm run check
npm run build
git push origin develop
```

Nato ponovno izvedite fast-forward merge in Docker build v LIVE. Migracij baze ne odstranjujte ali ročno popravljajte brez ločene varnostne kopije in preverjenega načrta.
