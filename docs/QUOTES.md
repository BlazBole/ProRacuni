# Ponudbe in predračuni

ProRačuni vodi ponudbo kot ločen poslovni dokument. Ponudba ni račun in ne uporablja številčne serije računov. Vsaka ponudba ob prvem shranjevanju dobi nespremenljivo številko oblike `P-LETO-ZAPOREDNA`, na primer `P-2026-1`.

## Potek

1. `Osnutek`: ponudbo je mogoče urejati; PDF ima vodni žig in nima UPN QR.
2. `Poslana`: dokument je namenjen stranki; po datumu veljavnosti se označi kot potekel.
3. `Odobrena` ali `Zavrnjena`: odločitev stranke se zabeleži ročno.
4. `Pretvorjena v račun`: odobrena ponudba se enkratno prekopira v urejljiv osnutek računa. Številka računa se rezervira šele ob njegovi izdaji.

Povezava med ponudbo in nastalim računom ostane shranjena. Če se tak osnutek računa izbriše, se ponudba vrne v stanje `Odobrena` in jo je mogoče ponovno pretvoriti.

Ponudbo je mogoče trajno izbrisati samo po vpisu njene točne številke. Zaradi neprekinjene številčne serije je dovoljen le izbris zadnje ponudbe posameznega leta. Če je ponudba že povezana z računom, je treba najprej izbrisati povezani račun.

## Podatki dokumenta

Predračun vsebuje številko in datum ponudbe, rok veljavnosti, podatke ponudnika in naslovnika, opis ter obseg postavk, količine, enote, cene, skupni znesek, podatek o neobračunanem DDV, objekt oziroma lokacijo, opombe in pogoje ponudbe. Pri podjetju naj bo pravna opomba nastavljena na priporočeno besedilo za malega davčnega zavezanca, na primer: `DDV ni obračunan na podlagi 1. odstavka 94. člena ZDDV-1 (nismo zavezanci za DDV).`

## Pravna zasnova

Obligacijski zakonik v 22. členu ponudbo opredeljuje kot predlog določeni osebi, ki vsebuje bistvene sestavine pogodbe. Po 25. členu ponudba ponudnika praviloma veže, 26. člen pa določa, da ponudba z določenim rokom veže do izteka roka. Sprejem ponudbe lahko po 28. členu nastane tudi s plačilom ali drugim ravnanjem, ki pomeni sprejem. Zato aplikacija hrani jasen rok veljavnosti, naslovnika, postavke, cene in status.

Predračun ne nadomesti računa. Po opravljeni dobavi oziroma storitvi je treba izdati račun z zahtevanimi podatki. Za uporabnika, ki ni identificiran za DDV, SPOT med drugim navaja datum, zaporedno identifikacijsko številko, firmo oziroma ime in sedež, prodajno ceno ter skupno vrednost brez DDV in priporoča navedbo razloga, zakaj DDV ni obračunan.

Viri:

- Obligacijski zakonik: https://pisrs.si/Pis.web/pregledPredpisa?id=ZAKO5252
- SPOT - Izdajanje računov: https://spot.gov.si/sl/teme/izdajanje-racunov/

Ta tehnična zasnova ne nadomešča individualnega pravnega ali računovodskega nasveta, posebej pri potrošniških pogodbah, predplačilih, čezmejnem poslovanju ali posebnih dejavnostih.
