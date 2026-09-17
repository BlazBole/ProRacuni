# Administratorski center

Administratorski center na `/admin` je namenjen lastniku oziroma upravljavcu namestitve ProRačunov. Prikazuje zdravje aplikacije, varnostne dogodke, revizijsko sled in varne povzetke tehničnih napak. Ne omogoča odpiranja računov, ponudb, PDF-jev ali dokumentov podjetij.

## Vloge

`PlatformRole` je popolnoma ločena od članstva v podjetju:

- `USER` uporablja običajni računovodski del;
- `PLATFORM_ADMIN` sme odpreti zaščiteni `/admin`;
- `OWNER`, `ACCOUNTANT` in `VIEWER` še naprej določajo pravice znotraj posameznega podjetja.

Administratorska vloga uporabniku sama po sebi ne dodeli članstva ali dostopa do podatkov podjetij. Priporočen je ločen administratorski račun, ki se ne uporablja za vsakodnevno delo.

## Dodelitev prvega administratorja

1. Uporabnika najprej registrirajte in z MFA potrdite v aplikaciji.
2. V mapi ustreznega okolja zaženite:

   ```powershell
   npm run admin:grant -- admin@primer.si
   ```

3. Ukaz prekliče vse njegove obstoječe seje. Uporabnik se mora znova prijaviti z geslom in MFA, nato se v meniju prikaže `Administracija`.

Za odvzem vloge:

```powershell
npm run admin:revoke -- admin@primer.si
```

Zadnjega aktivnega administratorja ni mogoče odstraniti. Oba ukaza uporabljata `DATABASE_URL` trenutne mape, zato pred izvedbo vedno preverite, ali ste v DEV ali LIVE worktree-u.

## Varnost seje

- vsaka nova administratorska prijava zahteva MFA;
- absolutna veljavnost administratorske seje je največ 8 ur;
- seja poteče po 30 minutah neaktivnosti;
- sprememba administratorske vloge prekliče vse obstoječe seje uporabnika;
- strežniško preverjanje vloge se izvede za celoten `/admin` in ne le v uporabniškem vmesniku.

## Zapisani dogodki

Dogodki so razdeljeni na:

- `BUSINESS`: izdaja računov, ponudbe, podjetja in druge poslovne spremembe;
- `SECURITY`: prijave, napačne kode, gesla, omejevanje poskusov in zavrnjeni dostopi;
- `ADMIN`: dodelitve vlog in uporaba administratorskega pregleda;
- `SYSTEM`: varni povzetki napak pri e-pošti, podjetjih in izdelavi PDF-jev.

Vsak novejši dogodek lahko vsebuje čas, dejanje, rezultat, resnost, uporabnika, podjetje, zgoščen IP-odtis, ID zahteve in skrajšan uporabniški agent. Starejši dogodki ostanejo ohranjeni in so po migraciji označeni z ustreznimi privzetimi vrednostmi.

V dnevnik se ne zapisujejo gesla, MFA kode, sejni žetoni, piškotki, SMTP poverilnice, `DATABASE_URL`, zasebni ključi, celotni HTTP bodyji ali vsebina dokumentov. Metapodatki se pred zapisom dodatno očistijo po imenih občutljivih polj in omejijo po velikosti.

## Tehnični dnevniki

Admin center prikazuje namenoma omejen povzetek. Za podroben strežniški izpis uporabite neposredno na strežniku:

```powershell
docker compose logs --no-color --tail=200 app
docker compose logs --no-color --tail=100 database
docker compose logs --no-color --tail=100 migrate
```

Stack tracev in neobdelanih Docker dnevnikov ne prikazujemo v spletnem vmesniku, ker lahko vsebujejo notranje podrobnosti aplikacije.

## Vzdrževanje

Revizijskih dogodkov ne spreminjajte ali brišite skozi aplikacijo. Pred poznejšo uvedbo samodejnega čiščenja določite politiko hrambe in zagotovite, da pomembna poslovna revizijska sled ni odstranjena skupaj s kratkotrajnimi tehničnimi dogodki.

Ko bo aplikacija javno objavljena, je priporočljivo `/admin` dodatno omejiti prek zasebnega VPN-ja oziroma Tailscale povezave.
