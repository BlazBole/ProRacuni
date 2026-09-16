# Predlagani koraki razvoja

## Faza 1 - ogrodje (ta različica)

- Next.js, TypeScript, PostgreSQL/Prisma in Docker Compose
- responsive slovenski UI z light/dark temo
- večpodjetniški podatkovni model
- varnostni model sej in e-poštne MFA
- pravilno sestavljanje podatkov UPN QR
- osnovno orodje za selitev MySQL -> PostgreSQL

## Faza 2 - prijava in podjetja (izvedeno jedro)

- registracija, potrditev e-pošte, prijava in e-poštna MFA odobritev
- podatkovne seje, omejevanje poskusov in revizijska sled prijav
- ustvarjanje podjetij, članstvo lastnika in zaseben upload logotipa
- testni SMTP prek Mailpit ter produkcijski SMTP ponudnik

Še odprto: ponastavitev gesla, odjava vseh naprav, arhiviranje podjetij in upravljanje dodatnih članstev. Urejanje podatkov in logotipa podjetja je vključeno.

## Faza 3 - stranke in računi (izvedeno jedro)

- ustvarjanje in pregled fizičnih ter pravnih oseb
- transakcijsko številčenje `2026-1` ob izdaji
- osnutek in izdaja računa
- postavke dela, materiala, stroškov, objekt/lokacija in opombe
- dinamični PDF po referenčni strukturi starega računa ter UPN QR (izvedeno)
- XML/JSON arhiv izdanega računa in pošiljanje po e-pošti

Še odprto: urejanje/arhiviranje strank, preklic in podvajanje računa, XML arhiv ter pošiljanje PDF-ja.

## Faza 4 - plačila, izpiski in statistika (delno izvedeno)

- ročno označevanje celotnega plačila; delna plačila sledijo
- CSV uvoz izpiska brez povezave z banko
- predlog ujemanja po znesku, sklicu in datumu z obvezno ročno potrditvijo
- prihodki, odprte terjatve, starost terjatev in izvoz CSV

Izvedeno: interaktivni mesečni pregled izdanih računov in evidentiranih plačil, letne primerjave, povprečje in mediana, največje stranke, struktura postavk ter pregled znanih in neznanih stanj plačil. Še odprto: CSV izpiski, napredno ujemanje plačil in izvoz analitike.

## Faza 5 - produkcija

- avtomatski testi dovoljenj med podjetji, računskih vsot in številčenja
- preverjanje UPN QR z dejanskimi bančnimi aplikacijami
- varnostne kopije z obnovitvenim preizkusom
- opazovanje, strukturirani dnevniki, posodobitve odvisnosti in varnostni pregled
