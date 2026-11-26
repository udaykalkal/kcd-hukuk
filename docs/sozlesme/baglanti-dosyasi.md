# Data contract — BAĞLANTI DOSYASI (connection file)

Shared rules (types, kayıt no, heading matching, format steps) are in `genel.md`; this file only adds what is
specific to the bağlantı dosyası. `MIMARI.md` wins; conflicts are listed under "Açık sorular".

## File

| Item | Rule |
|---|---|
| What | One Google Sheet that lists every other file, tab, folder and calendar of the office, plus the team and the office settings (K-073). It is a sheet, never a `.json` file |
| Name | free; found only through the pointer (below), never by name |
| Role | not listed in TABLOLAR; it is the file that holds TABLOLAR |
| Tabs | SÜRÜM · BÜROLAR · KLASÖRLER · TABLOLAR · SEKMELER · TAKVİMLER · NUMARALAR · AYARLAR · EKİP · ETKİN · E-POSTA. No tab is ever created for a new need other than AYARLAR (step 78) |
| Locale | `tr_TR`, `Europe/Istanbul` (`genel.md` §6.1) |
| Heading row · first data row | 1 · 2 in every tab; every tab is a `liste` without kayıt no (rows are keyed by the column named in each section) |
| Reading | ONE `get_spreadsheet` request with the formatted values of every tab, at every Bağlan (old: docs/tasarim/R1-MOTOR.md:222); the old per-tab reads (1 + one per tab) are not carried |
| Writing | Only `EKİP` and `AYARLAR` are written, only by the commands of `docs/spec/oturum.md` and `docs/spec/ayar.md`. Every other tab is read-only for the program: the office edits it by hand (K-071 for NUMARALAR) |
| Number | A kayıt no is never given to a row here (the rows are keyed as below), so `<büro> NO` is not a heading of this file |

The record is the row. No copy of any tab is kept outside the sheet (MIMARI §8); the store holds the parsed result of
this session only.

## Pointer (Q-01, K-055)

| Item | Rule |
|---|---|
| Where | browser storage key `kcd2:baglanti` (MIMARI §8), JSON `{id, kurulumNo, etkinAt}`; Q-01 said the old app's shared storage, MIMARI §8 puts the device pointer in browser storage: MIMARI wins (Açık sorular 1) |
| `id` | the Drive id of the bağlantı dosyası; the only way it is found |
| `kurulumNo` | `K-<uuid>` made once on first connect; identifies this copy of the program |
| `etkinAt` | ISO time of the last time this copy read ETKİN as itself; informational |
| Holds | ids only. No office data, no PIN, no name (MIMARI §9 whitelist) |
| Read | every call may throw (MIMARI §8); a throw or an empty pointer → "Bağlantı dosyasını seçin" screen (`oturum.md`), never a crash |
| Changed | only by the "Bağlantı dosyasını seç" command; a changed `id` clears the store and reads again |

---

## SÜRÜM

| Item | Value |
|---|---|
| Tab | `SÜRÜM` |
| Kind | `liste`, key = none; only the first data row is read |
| Who creates rows | `ofis` (by hand, once) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| SEMA | `ŞEMA` | `tamsayi` | evet | ofis | - | the layout version of this file; this program reads `1`. Any other value, or none → the file is refused (`baglanti_sema`), nothing is bound |

Value rules: SEMA `1` is the only value read; a newer number is refused honestly (MIMARI §6: "newer version opens read-only").

## BÜROLAR

| Item | Value |
|---|---|
| Tab | `BÜROLAR` |
| Kind | `liste`, key = KOD |
| Who creates rows | `ofis` |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| KOD | - | `metin` | evet | ofis | - | the büro code ("KCD"); the prefix of `<büro> NO` (`genel.md` §3). Unique after folding |
| AD | - | `metin` | - | ofis | ad | full name; blank → KOD |
| RENK | - | `metin` | - | ofis | - | display colour |
| ANA BÜRO | `ANA BURO` | `evetHayir` | - | ofis | - | `Evet` marks the main büro (the one this program writes for) |

Value rules: the main büro = the first row whose ANA BÜRO starts with `E`, else the first row. No row → `baglanti_buro_yok`.
The main büro's code is the kayıt-no heading prefix everywhere. Every other büro's files, folders and calendars are
read-only (K-055, Y-26: one dosya list per büro).

## KLASÖRLER

| Item | Value |
|---|---|
| Tab | `KLASÖRLER` |
| Kind | `liste`, key = (ROL, BÜRO) |
| Who creates rows | `ofis` |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| ROL | - | `secim`: `müvekkil kökü` · `uygulama` · `yedekler` · `uygulama şablonları` · `UYAP gelen` · `mali yeri (D-2)` · `dosyasız çalışmalar` · `sohbet ekleri` · `arabuluculuk kökü` | evet | ofis | - | K-073 adds the last three. The old role `anlık kopyalar` is ignored |
| BÜRO | `BURO` | `metin` | evet | ofis | - | a KOD of BÜROLAR |
| KLASÖR ID | `KLASOR ID` | `metin` | evet | ofis | - | Drive id; a row without it is skipped |
| AD BAĞLANDIĞI ANDA | `AD BAGLANDIGI ANDA` | `metin` | - | ofis | ad | the folder name when it was bound; display only, never used to find the folder |
| YAZMA | - | `secim`: `VAR` · `YOK` | - | ofis | - | `YOK` (starts with `Y`) = read-only |

Value rules: `yazma` is true when YAZMA is not `YOK` and BÜRO is the main büro. A folder that is not writable adds its id to the
read-only set; the `drive` plug refuses a write to any id in it (`salt_okunur`, K-030). Folder ids are the office's Drive
places only until Q-40's AYARLAR `driveYerleri` takes over (below).

The program writes this tab in one case only: the yönetici's choice of the office's template folder (role `uygulama şablonları`, main büro) replaces the id and name cells of that role's row, or adds that one row when none exists (`src/oturum/sablonEsleme.ts`). "Eşlemeyi kaldır" empties those two cells. No other KLASÖRLER row is written by the program.

## TABLOLAR

| Item | Value |
|---|---|
| Tab | `TABLOLAR` |
| Kind | `liste`, key = ROL |
| Who creates rows | `ofis` |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| ROL | - | `secim`: `dosya` · `duruşma` · `müvekkil` · `gelir` · `uygulama kayıtları` · `masraf:<yyyy>` | evet | ofis | - | an unknown role → `baglanti_rol_taninmiyor` |
| DOSYA ID | - | `metin` | evet | ofis | - | Drive id, 10+ characters of `A–Z a–z 0–9 _ -`; else `baglanti_dosya_id` |
| AD | - | `metin` | - | ofis | - | file name when bound; display only |
| YIL | - | `tamsayi` | - | ofis | - | for `masraf:<yyyy>` taken from the role |
| LOCALE | `YEREL AYAR` | `metin` | evet | ofis | - | must be `tr_TR`; anything else → `baglanti_locale` and the file stays unbound (MIMARI §6, `genel.md` §6.1) |

Value rules: the roles `dosya`, `duruşma`, `müvekkil`, `gelir` and `uygulama kayıtları` must each be present, and at least one
`masraf:<yyyy>` (the old reader refused without one; K-073's "loses the per-year Masraf entries" conflicts: Açık sorular 2).
A file whose row fails stays unbound and every slice that needs it answers `dosya_yok_bagli` (the tab shows read-only).
Y-26: one `dosya` row. A second `dosya` row is refused (`baglanti_cift_rol`); the old reader binds one list (old: src/app/137-baglanti-kur.js:76-95).

## SEKMELER

| Item | Value |
|---|---|
| Tab | `SEKMELER` |
| Kind | `liste`, key = (DOSYA ROL, SHEET ID) |
| Who creates rows | `ofis` (a format step may add rows for tabs it creates, `genel.md` §6) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| DOSYA ROL | - | `metin` | evet | ofis | - | a TABLOLAR ROL |
| SHEET ID | - | `tamsayi` | evet | ofis | - | the tab's numeric sheet id; a tab is bound by it, never by name (`genel.md` §6). Blank or non-numeric → `baglanti_sekme_no` for that tab only |
| AD | - | `metin` | evet | ofis | - | tab title when bound; display only. A renamed tab is found by SHEET ID |
| TÜR | `TUR` | `metin` | evet | ofis | - | the tab kind word of `genel.md` §1 (for example `DAVALAR`, `SİLİNENLER`); normalised, spaces → `_` |
| MÜVEKKİL NO | `MUVEKKIL NO` | `bag:M` | - | ofis | - | Masraf client tabs only: which müvekkil the tab belongs to |
| BAŞLIK SATIRI | `BASLIK SATIRI` | `tamsayi` | - | ofis | - | default 1 |
| VERİ BAŞLANGICI | `VERI BASLANGICI` | `tamsayi` | - | ofis | - | default 2 |

Value rules: a TÜR of `SİLİNENLER` is the file's SİLİNENLER tab. A `duruşma` tab named `BİTEN <yıl>` is the year tab of that
year (K-078) and is bound by its title pattern as well as by SHEET ID. The `gelir` role is not listed here: the Gelir
year grids and ledger tabs bind themselves by the tab kinds of `gelir.md` (the old reader skips them). Masraf tabs of a
year are listed here under `masraf:<yyyy>`; SİLİNENLER of a Masraf year is kept apart.

## TAKVİMLER

| Item | Value |
|---|---|
| Tab | `TAKVİMLER` |
| Kind | `liste`, key = (BÜRO, ROL) |
| Who creates rows | `ofis` |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| BÜRO | `BURO` | `metin` | evet | ofis | - | a KOD of BÜROLAR |
| ROL | - | `secim`: `duruşma` · `görev` | evet | ofis | - | a role containing `görev` (folded) is `gorev`, anything else is `durusma` |
| TAKVİM ID | `TAKVIM ID` | `metin` | evet | ofis | - | Google Calendar id; a row without it is skipped |
| YAZMA | - | `secim`: `VAR` · `YOK` | - | ofis | - | as in KLASÖRLER |

Value rules: a calendar of another büro, or with YAZMA `YOK`, is read-only: the `calendar` plug refuses to write it
(`salt_okunur`). The reconciler (MIMARI §7) finds the calendar of a dosya's büro here (`durusma.md` §calendar).

## NUMARALAR

| Item | Value |
|---|---|
| Tab | `NUMARALAR` |
| Kind | `liste`, key = TÜR |
| Who creates rows | `ofis` (by hand, for example after importing old numbers) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| TÜR | `TUR` | `metin` | evet | ofis | - | the kayıt-no prefix (`M`, `D`, `E` …) |
| TAVAN | - | `tamsayi` (≥ 0) | evet | ofis | - | the floor for "max": the next number is never below `TAVAN + 1` |

Value rules: read at every connect; **the program never writes or raises it** (K-071, `genel.md` §2.3). A negative or
non-numeric TAVAN is skipped with an inbox item.

## AYARLAR

| Item | Value |
|---|---|
| Tab | `AYARLAR` |
| Kind | `liste`, key = ANAHTAR |
| Who creates rows | `program` (`ayarYaz`, `docs/spec/ayar.md`); the tab is created by step 78 or by the first setting write |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| ANAHTAR | `KEY` | `metin` | evet | program | - | the key; unique after folding. Known keys: `ayar.md` §"Anahtarlar" |
| DEĞER | `DEGER` | `json` | - | program | serbest | the value as JSON text (K-074). Plain text is read as a string |

Value rules: office-wide settings only (auto-lock `otomatikKilit`, `sablonGizli` (the Drive ids of templates hidden from the Şablonlar list, a list that only grows), `driveYerleri` (Q-40), `sureKuralOnayi.<id>` (Y-13),
the Asistan instructions, the büro style, …). An unknown ANAHTAR is kept and listed in "Bağlantı ve durum" as
`tanınmayan ayar`, never silently dropped (K-074). A DEĞER that is not valid JSON is read as text and raises an inbox item.

## EKİP

| Item | Value |
|---|---|
| Tab | `EKİP` |
| Kind | `liste`, key = KISA AD |
| Who creates rows | `program` (`ekipEkle`, `ekipDuzenle`, `ekipPasifYap`, `ayar.md`) or `ofis` by hand |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| KISA AD | - | `metin` | evet | ikisi | ad | the short name ("AY"); unique after folding; the key every other tab stores (SORUMLU, KİM) |
| GELİR KISALTMASI | - | `metin` | - | ikisi | ad | the lawyer abbreviation used in the Gelir grid (K-076, Y-20); step 76 (önerilen) |
| AD | - | `metin` | evet | ikisi | ad | full name; blank → KISA AD |
| ROL | - | `secim`: `Avukat` · `Ortak` · `Stajyer` · `Sekreter` · other text kept | - | ikisi | - | a "partner" word (Ortak, Kurucu) may confirm a PIN reset together with Y-21 |
| BÜRO | `BURO` | `metin` | - | ikisi | - | a KOD of BÜROLAR |
| E-POSTA | `E POSTA` | `metin` | - | ikisi | iletisim | the member's Google calendar address (görev, duruşma attendees) |
| AKTİF | `AKTIF` | `evetHayir` | - | ikisi | - | `H` (Hayır) = passive; blank reads as `E`. A member is never removed (K-075) |
| PIN ÖZETİ | `PIN` | `metin` | - | program | - | `<tuz>$<özet>`: a salted SHA-256, never the PIN (Q-03; step 77, önerilen); warning-protected |
| FOTOĞRAF | `FOTOGRAF`, `FOTO` | `metin` | - | ikisi | - | OPTIONAL (older files lack it; read defensively, step 79): the person's own small portrait, a `data:image/(jpeg\|png\|webp);base64,…` text of at most 45,000 characters (the cell holds 50,000); never SVG; blank = no own photo (the built-in portrait or initials show). Written only by `ekipFoto`: a person sets their own, the yönetici may clear anyone's |

Value rules (K-075, Q-03): written only by the EKİP commands; the last active member cannot be made passive
(`son_aktif_uye`); a PIN, password or key typed into any other field is refused. A YETKİLER column, if the sheet still has
one, is not read (K-021). A PIN ÖZETİ that is not `<tuz>$<özet>` reads as "PIN yok". The PIN reaches the planner only as a
hash (`oturum.md` §3.1).

## ETKİN

| Item | Value |
|---|---|
| Tab | `ETKİN` |
| Kind | `liste`, only the first data row (`A2:E2`) |
| Who creates rows | `ofis` / the old program's claim; this program only reads |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| KURULUM NO | - | `metin` | - | ofis | - | the `kurulumNo` of the copy that is active |
| UYGULAMA | - | `metin` | - | ofis | - | which program the copy is |
| OLDU | - | `metin` | - | ofis | - | claim time |
| KİM | - | `metin` | - | ofis | ad | who claimed |
| GÖRÜLME | - | `metin` | - | ofis | - | last seen |

Value rules: read at Bağlan; when KURULUM NO is another copy than this pointer's, Bağlan shows the warning
"Başka bir kopya etkin" and opens read-only (Açık sorular 3). Never written by 2.0.

## E-POSTA

| Item | Value |
|---|---|
| Tab | `E-POSTA` |
| Kind | `liste`, key = ANAHTAR |
| Who creates rows | `ofis` |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| ANAHTAR | - | `metin` | evet | ofis | - | known key: `ofis gmail adresi` (the address Gmail drafts are made from) |
| DEĞER | `DEGER` | `metin` | - | ofis | iletisim | the address |

Value rules: unknown keys are listed as `tanınmayan ayar` (K-074).

---

## Reading result (what the session gets)

`baglantiCoz(sekmeler) → Baglanti | Red`, pure. `sekmeler` is `{ [tab title]: string[][] }` (heading row first). One object:
`{ sema, anaBuro, burolar[], tablolar{ [rol]: {id, ad, yil, locale} }, sekmeler{ [dosyaRol]: { [tur]: {id, ad, baslik, veri, m?} } }, klasorler[], takvimler{ [buro]: {durusma?, gorev?} }, saltOkunur[], numaralar{ [tur]: tavan }, ayarlar{}, ekip[], eposta{}, etkin? }`.
Nothing is guessed: any error below means no file is bound from that description (nothing half-applied), and the answer
carries every error, not the first.

| Check | Code |
|---|---|
| SEMA ≠ 1 | `baglanti_sema` |
| no büro / no main büro | `baglanti_buro_yok` |
| ROL not known | `baglanti_rol_taninmiyor` |
| DOSYA ID malformed | `baglanti_dosya_id` |
| LOCALE ≠ `tr_TR` | `baglanti_locale` |
| a required role missing | `baglanti_rol_yok` |
| SHEET ID blank / not a number | `baglanti_sekme_no` |
| two `dosya` rows | `baglanti_cift_rol` |
| duplicate KISA AD / KOD / ANAHTAR | `baglanti_cift_anahtar` (the second is dropped, an inbox item) |

Integrity (each an inbox item, never a silent fix): unknown AYARLAR / E-POSTA keys; an EKİP row without KISA AD
(skipped); a folder or calendar of a büro not in BÜROLAR; ETKİN pointing at another copy.

Format steps: `baglanti.ekipGelirKisaltmasi` (76), `baglanti.ekipPinOzeti` (77), `baglanti.ayarlar` (78), `baglanti.ekipFotograf` (79) — the
bağlantı dosyası keeps its own `kcd-duzen` (`genel.md` §9, §10).

Sources: K-055, K-071, K-073, K-074, K-075, Q-01, Q-03, Q-40, Y-26; old: src/app/137-baglanti-kur.js:1-170 (`baglantiCoz`),
:173-300 (`baglantiUygula`), :473-500 (ETKİN), src/app/153-motor-oturum.js:200-240 (pointer), docs/tasarim/R1-MOTOR.md:70, :222.

## Açık sorular

1. **Pointer home.** Q-01 (accepted default) keeps the pointer in "the artifact's shared app storage"; MIMARI §8 keeps the
   connection-file pointer in browser storage (`kcd2:baglanti`) and the app db for coordination only. Built: MIMARI.
   A cleared browser asks for the file again (K-049).
2. **Masraf per year.** K-073 drops the per-year Masraf TABLOLAR rows, but the old reader needs a `masraf:<yyyy>` row to
   find a Masraf file. Built: the rows stay (`masraf.md` Y-24 read-only until the one-time conversion). Confirm.
3. **ETKİN.** The old program claimed "this copy is the active one" in this tab; 2.0 has no copy-claim step (MIMARI §4
   takes no lease for it). Built: read and warn only. Confirm that the claim is not needed after cutover (PLAN 4.3).
4. **Drive places (Q-40).** `driveYerleri` in AYARLAR wins over the KLASÖRLER roles; KLASÖRLER rows are read once to
   offer a carry-over (`ayar.md` §`driveYerleriAktar`) and then ignored for the places that have an AYARLAR entry.
5. **One dosya file.** Settled: one `dosya` row, the KCD file (`genel.md` §1, MIMARI §1). AYH is a Drive folder, not a second dosya spreadsheet.
