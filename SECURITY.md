# Varnost

Obnovitev in sprememba gesla uporabljata desetminutno šestmestno e-poštno kodo. V bazi je shranjen samo njen zgoščen odtis, zahteva dovoljuje največ pet napačnih poskusov, po uspešni spremembi pa se prekličejo vse uporabnikove aktivne seje. Javni obrazec vedno vrne enak tok ne glede na to, ali e-poštni naslov obstaja.

Administratorska vloga je ločena od članstev v podjetjih. Administratorski dostop uporablja obvezno MFA, največ 8-urno sejo in 30-minutni rok neaktivnosti. Sprememba vloge prekliče vse obstoječe seje. Admin center nima povezav za dostop do računov ali dokumentov podjetij.

V revizijsko sled se ne zapisujejo gesla, MFA kode, sejni žetoni, piškotki, SMTP poverilnice, povezovalni nizi ali vsebina dokumentov. IP je shranjen samo kot odtis s skrivnim `IP_HASH_PEPPER`. Spletni admin prikazuje varen povzetek; polni strežniški dnevniki ostanejo dostopni samo neposredno na strežniku.

## Nujno pred nadaljnjim delom

V javnem repozitoriju stare aplikacije je v izvorni kodi zapisan MySQL povezovalni niz z uporabniškim imenom in geslom. To poverilnico obravnavajte kot razkrito: takoj zamenjajte geslo ali uporabnika, omejite dostop po omrežju, preglejte dnevnike in skrivnost odstranite tudi iz zgodovine Git. ProRačuni te vrednosti ne kopira.

Prav tako ne uporabljajte statičnih poti, IBAN-ov, osebnih podatkov ali logotipov iz stare predloge kot privzete produkcijske podatke. V novi aplikaciji pripadajo posameznemu podjetju.

## Prijava ranljivosti

Varnostnih težav ne objavljajte skupaj z osebnimi podatki, poverilnicami ali vsebino računov. V produkciji določite zaseben kontakt za prijavo in postopek menjave ključev.

## Znano opozorilo razvojnega orodja

Prisma CLI 7.10.0 trenutno prek svojih notranjih odvisnosti sproži opozorilo `npm audit`, za katerega npm ponuja le nezdružljiv prehod na Prisma 6. CLI zato ni v spletni Docker sliki in se uporabi samo v kratkotrajni migracijski storitvi. Različico je treba posodobiti, ko Prisma izda združljiv popravek; prisilno prepisovanje njenih notranjih odvisnosti ni vključeno.
