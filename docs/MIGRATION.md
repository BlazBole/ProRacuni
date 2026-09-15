# Selitev stare baze

Orodje `scripts/migrate-legacy.ts` bere obstoječo MySQL bazo samo za branje in zapisuje v PostgreSQL. Izvornih tabel ne spreminja. Ponovni zagon je idempotenten, ker se zapisi povežejo z `legacyId`.

## Preslikava

| Stari model/polje | Novi model/polje |
| --- | --- |
| `Stranka` | `Client` |
| `NazivPodjetja` obstaja | `Client.type = BUSINESS` |
| `ImeInPriimek` | `Client.firstName` in `displayName` (ime se namerno ne ugiba na dva dela) |
| `DavcnaStevilka` | `Client.taxNumber` |
| `SedezPodjetja` ali združen naslov | `addressLine1`, `postalCode`, `city` |
| `RacunGlava` | `Invoice` |
| `StevilkaRacuna` | `Invoice.number`; ohrani se dobesedno |
| `Datum`, `DatumOpravljeno`, `DatumZapade` | `issueDate`, `serviceDate`, `dueDate` |
| `jePlacano` | začetni `Invoice.status`; po selitvi je treba preveriti dejanska plačila |
| `XMLPodatki` | `legacyXml`, samo za sledljivost |
| `RacunPostavka` | `InvoiceLine` vrste `SERVICE` |

Stara `RacunMaterial` vsebuje le opis in nima cene ali količine, zato je prva različica uvoznika še ne pretvarja samodejno. Pred končno selitvijo dodamo pravilo po pregledu resničnih podatkov.

## Postopek

1. Naredite varnostno kopijo stare MySQL baze in nove PostgreSQL baze.
2. V novi aplikaciji ustvarite podjetje z resničnimi podatki izdajatelja.
3. Njegov UUID vnesite kot `MIGRATION_COMPANY_ID`.
4. Za `LEGACY_DATABASE_URL` uporabite ločenega MySQL uporabnika z dovoljenjem `SELECT`.
5. Najprej zaženite na kopiji baze: `npm run migrate:legacy`.
6. Primerjajte število strank, računov in postavk ter vsote po letih.
7. Ročno preglejte starejši, novejši, plačan in neplačan račun ter fizično in pravno osebo.
8. Šele nato izvedite končni uvoz med dogovorjenim časom brez novih vnosov v staro aplikacijo.

Orodje ne spreminja številk starih računov. Za nove račune začne `InvoiceSeries.nextNumber` pri prvi prosti številki, kar nastavimo po kontrolnem poročilu.
