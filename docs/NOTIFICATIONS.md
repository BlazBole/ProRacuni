# Obvestila računovodje

## Vrste obvestil

### Akontacija

- prvi opomnik se prikaže 10. v mesecu;
- drugi in zadnji opomnik se prikaže 18. v mesecu;
- oba opozarjata na plačilo do 20. v mesecu za preteklo obdobje;
- gumb `Akontacija je opravljena` zaključi oba opomnika za isto podjetje in mesec;
- zaključitev je osebna za prijavljenega računovodjo in se zapiše v revizijsko sled.

FURS pojasnjuje, da obrok dospe zadnji dan obdobja in mora biti plačan v dvajsetih dneh po dospelosti. Aplikacija trenutno izvaja mesečni ritem, ki ga je zahteval uporabnik. Podjetje z drugačnim režimom lahko te opomnike izključi v nastavitvah.

### DDV

Aplikacija sešteje vrednost računov tekočega koledarskega leta s statusi `ISSUED`, `PARTIALLY_PAID`, `PAID` in `OVERDUE`. Osnutki in preklicani računi niso vključeni.

| Ocenjeni promet | Opozorilo |
| --- | --- |
| od 50.000 EUR | zgodnje opozorilo pred zakonsko mejo |
| nad 60.000 EUR do 66.000 EUR | opozorilo za pravočasno identifikacijo s prvim dnem naslednjega leta |
| nad 66.000 EUR | nujno opozorilo za identifikacijo že v mesecu preseganja |

Spremljanje je namenjeno podjetjem, ki še niso identificirana za DDV, in ga je mogoče za posamezno podjetje izklopiti.

Ocena iz računov ni davčno pravno mnenje. Pred ukrepanjem je treba preveriti uradne evidence, vrsto prometa in aktualna navodila FURS.

## Uporaba

1. Kliknite zvonček v zgornjem desnem kotu.
2. Za celoten seznam odprite `Poglej vsa obvestila`.
3. Opomnik za akontacijo zaključite šele po preverjenem plačilu.
4. Nastavitve posameznega podjetja so pod `Nastavitve podjetja -> Obvestila računovodje`.

## Tehnična izvedba

- obvestila so vezana na uporabnika in podjetje;
- isti opomnik se zaradi enoličnega ključa ne more ustvariti dvakrat;
- stanje prebrano in zaključeno se hrani v PostgreSQL;
- dostop in spremembe vedno preverijo prijavljeno sejo;
- migracija `20260916200000_accountant_notifications` doda nastavitve ter tabelo `notifications`.
