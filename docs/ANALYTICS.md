# Statistika

## Pomen podatkov

Statistika namenoma loči dve različni denarni metriki:

- `Vrednost izdanih računov` se razvrsti po datumu izdaje računa;
- `Evidentirana plačila` se razvrstijo po datumu zapisa plačila v tabeli `payments`.

Zato vrednosti v posameznem mesecu niso nujno enake. Račun je lahko izdan v enem mesecu in plačan v naslednjem.

## Interaktivni mesečni graf

Stolpec lahko uporabnik izbere z miško, dotikom ali tipkovnico. Izbrani mesec pokaže:

- točno vrednost izdanih računov;
- točno vrednost evidentiranih plačil;
- število izdanih računov;
- povprečno vrednost računa;
- preostali odprti znesek računov, izdanih v tem mesecu.

## Dodatni vpogledi

- primerjava izbranega leta s prejšnjim letom; za tekoče leto se primerja enako obdobje;
- povprečje in mediana vrednosti računa;
- delež plačane vrednosti med računi z znanim stanjem plačila;
- povprečno število dni od izdaje do evidentiranega celotnega plačila;
- najboljši mesec in največja stranka;
- pet največjih strank z deležem letne vrednosti;
- struktura postavk po vrstah `SERVICE`, `MATERIAL`, `EXPENSE` in `OTHER`;
- plačani, odprti, zapadli in arhivski računi z neznanim stanjem plačila.

Osnutki in preklicani računi niso vključeni v statistiko izdanih računov. Arhivski računi z neznanim stanjem plačila prispevajo k vrednosti izdanih računov, ne pa k odprtim terjatvam ali deležu plačil.
