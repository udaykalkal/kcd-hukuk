# Data contract — UYGULAMA KAYITLARI (app-records file)

Part of task 0.1. Shared rules (types, kayıt no, SON GÜNCELLEME, SİLİNENLER, AYRINTI, heading matching, format
steps) are in `genel.md`; this file only adds what is specific to this file. `MIMARI.md` wins; conflicts are listed
under "Açık sorular".

## File

| Item | Rule |
|---|---|
| Name | `<ana büro kodu> UYGULAMA KAYITLARI` (`UYGULAMA KAYITLARI` when no büro is known); bound by id from TABLOLAR role `uygulama kayıtları`, never found by name (old: src/app/136-tablo-kayitlar.js:79-82) |
| Tabs | GÖREVLER · NOTLAR · SÜRELER · TEBLİGAT · ÖZET · ETKİNLİK (bound by sheet id from SEKMELER) · EMSALLER · BELGE KAYITLARI · YAZIŞMALAR · HATALAR (bound by their `kcd-sekme` mark, not listed in SEKMELER) · SİLİNENLER (`genel.md` §5). KARARLAR is dropped (K-082) |
| Locale | `tr_TR`, `Europe/Istanbul` (`genel.md` §6.1) |
| Sharing | Shared with exactly the people the office tables are shared with; extra readers raise one inbox item "ofis tablolarından fazla paylaşılmış" (old: src/app/136-tablo-kayitlar.js:1479-1515) |
| Kayıt-no column | `<büro> NO` (`genel.md` §3), first column in every tab the program creates |
| New rows | Inserted after the last row that has a kayıt no (K-134); `arsiv` tabs (ETKİNLİK, HATALAR) append at the end |
| Removal | Copy to SİLİNENLER + remove the row, one batch (K-077, MIMARI §3 `sil` mod `silinenler`); ETKİNLİK and HATALAR rows are never removed by a command |

Rows are written per command (K-082: no periodic pass). The record is the row: no copy of a görev, note, süre or
tebligat is kept outside the sheet (MIMARI §8).

---

## GÖREVLER

| Item | Value |
|---|---|
| Tab | `GÖREVLER` (role `GOREVLER`) |
| Kind | `liste` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO`, prefix `G` (device-tagged) |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` (`gorevEkle` and the görev a süre or call makes); a hand-typed row becomes an inbox item with "Numara ver" (MIMARI §5) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (G) | evet | program | - | |
| DURUM | - | `secim`: `Açık` · `Tamamlandı` (syn. `Tamam`) · `İptal` | - | ikisi | - | blank reads as `Açık` |
| SON TARİH | - | `tarih` | - | ikisi | - | due day |
| SAAT | - | `saat` | - | ikisi | - | |
| GÖREV | - | `metin` | evet | ikisi | serbest | the task text |
| DOSYA | - | `turetilmis` | - | program | ad | dosya label (mahkeme + esas, else title) from DOSYA NO |
| DOSYA NO | - | `bag:D` | - | ikisi | - | blank = görev without a dosya; a merged dosya's old number reads as its survivor |
| MÜVEKKİL NO | - | `turetilmis` (`bag:M`) | - | program | - | the dosya's müvekkil |
| SORUMLU | - | `secim` over active EKİP: written as `AD`; synonyms `KISA AD`, a unique first name | - | ikisi | ad | |
| ATAYAN | - | `metin` (EKİP `AD`) | - | program | ad | who created it |
| OLUŞTURMA | - | `tarih` | - | program | - | creation day |
| TAMAMLANMA | - | `tarih` | - | program | - | written when a command completes the görev; blank otherwise |
| KAYNAK | - | `secim`: `uygulama` · `tablo` · `Müvekkil aradı` · `süre (dilekçe)` · `süre` · `Google Takvim` · `elle` | - | program | - | origin of the görev |
| NOT | - | `metin` | - | ikisi | serbest | |
| BİTİŞ | - | `tarih` | - | ikisi | - | step `kayitlar.gorevBitis` |
| TÜR | - | `metin`; known words `Geri dönüş` (value `geriDonus`), `Dilekçe` (value `dilekce`) | - | ikisi | - | step `kayitlar.gorevTur` |
| BELGE | - | `metin` (Drive link of the draft) | - | ikisi | - | step `kayitlar.gorevBelge` |
| AYRINTI | - | `json` | - | program | - | keys below |
| SON GÜNCELLEME | - | `damga` | - | program | ad | `genel.md` §4 |

AYRINTI keys (everything not carried by DURUM, SON TARİH, SAAT, GÖREV, DOSYA NO, SORUMLU, NOT; old:
src/app/136-tablo-kayitlar.js:522, src/app/170-motor-eylem.js:1887-1904):

| Key | Type | Meaning | Also a column? |
|---|---|---|---|
| `_no` | `kayitNo` | content check (`genel.md` §7) | - |
| `bitis` | `tarih` | end day | BİTİŞ (step 46) |
| `tur` | `metin` | kind | TÜR (step 47) |
| `belge` | `metin` | draft link | BELGE (step 48) |
| `dilekce` | `json` | the petition draft the görev points to (old kind `dilekce`) | - |
| `olusturma` | `tarih` | creation day | OLUŞTURMA (mirror) |
| `atayan` | `metin` (KISA AD) | creator | ATAYAN (mirror shows AD) |
| `tamamlanma` | `tarih` | completion day | TAMAMLANMA (mirror) |
| `kaynak` | `metin` | origin code | KAYNAK (mirror shows a word) |
| `takvimKimligi` | `metin` | Google Calendar task / event id used by the follow-up reconciler (MIMARI §7; R1-MOTOR:707) | - |

Value rules: DURUM `Tamamlandı` is written by the program as `Tamamlandı`; the record value is "done". SON TARİH +
SAAT give the agenda time. A görev with DURUM `İptal` stays in the tab.

Integrity: a row with GÖREV empty is unreadable (inbox item). A DOSYA NO that names no known dosya → inbox item, the
row is read without the link. A row with DURUM `Tamamlandı` and TAMAMLANMA blank is valid (a hand completion).

Format steps: `kayitlar.gizliKimlik` (probe), `kayitlar.gorevBitis`, `kayitlar.gorevTur`, `kayitlar.gorevBelge`,
`kayitlar.koruma`, `kayitlar.baslikSabit`.

Sources: K-082, K-162, K-134; old: src/app/136-tablo-kayitlar.js:518-732, src/app/170-motor-eylem.js:1878-1970;
TAMLIK table B6 (old: docs/denetim/TAMLIK.md:1797-1800).

---

## NOTLAR

| Item | Value |
|---|---|
| Tab | `NOTLAR` (role `NOTLAR`) |
| Kind | `liste` |
| Header row · first data row | **2 · 3**. Row 1 holds one free-text line (the KVKK warning), not data |
| Kayıt no | `<büro> NO`, prefix `N` (device-tagged) |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` (`notEkle`, "Not ekle" on the dosya timeline, K-162); a hand-typed row → inbox item with "Numara ver" |

Row 1, cell A1: the KVKK line. The old text: "KVKK · Bu sekmedeki notlar kişisel veri içerebilir. Bu dosya yalnız
büro tablolarıyla aynı kişilerle paylaşılır; başka kimseyle paylaşmayın, dışarı indirmeyin." Written once when the
program creates the tab; a missing line (no `KVKK` in A1) raises one inbox item (old: src/app/136-tablo-kayitlar.js:50-52,
1498-1524). See Açık sorular 3.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (N) | evet | program | - | |
| TARİH | - | `tarihSaat` | - | program | - | when the note was written (Istanbul) |
| KİM | - | `metin` (EKİP `AD`; reads code, AD, short name or unique first name) | - | program | ad | author |
| KAYIT | - | `bag:D` or `bag:M` (a `M-` number is a müvekkil, otherwise a dosya) | evet | ikisi | - | what the note belongs to |
| KAYIT ADI | - | `turetilmis` | - | program | ad | dosya label or müvekkil name |
| NOT | - | `metin` | evet | ikisi | serbest | the note text |
| TÜR | - | `metin` (default `not`) | - | ikisi | - | |
| AYRINTI | - | `json` | - | program | - | keys below |
| SON GÜNCELLEME | - | `damga` | - | program | ad | |

AYRINTI keys (everything except `d`, `m`, `metin`, `tur`; old: src/app/136-tablo-kayitlar.js:523):

| Key | Type | Meaning | Also a column? |
|---|---|---|---|
| `_no` | `kayitNo` | content check | - |
| `kim` | `metin` (KISA AD) | author | KİM (mirror shows AD) |
| `at` | `tarihSaat` (ISO) | written at | TARİH (mirror) |
| `kaynak` | `metin` | `uygulama` / `tablo` | - |

Value rules: notes are added, not edited (TAMLIK B6 "add only by design"); a hand edit of NOT is still the record's
value (writer `ikisi`).

Integrity: KAYIT blank or unknown → inbox item; NOT blank → unreadable row.

Format steps: `kayitlar.gizliKimlik` (probe), `kayitlar.koruma`, `kayitlar.baslikSabit` (freezes rows 1–2).

Sources: K-162; old: src/app/136-tablo-kayitlar.js:733-793, 1498-1524; TAMLIK (old: docs/denetim/TAMLIK.md:1801).

---

## SÜRELER

| Item | Value |
|---|---|
| Tab | `SÜRELER` (role `SURELER`) |
| Kind | `liste` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO`, prefix `E` (device-tagged, the series shared with hearings, Q-77). The office's older `S-NNNN` rows stay as they are |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` only (`sureBelirle`, `tebligatKaydet`). A hand-typed row becomes an inbox item **without** "Numara ver": a süre is calculated and confirmed in the program (old: src/app/136-tablo-kayitlar.js:848-851) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (E) | evet | program | - | |
| DOSYA NO | - | `bag:D` | evet | ikisi | - | |
| DOSYA | - | `turetilmis` | - | program | ad | dosya label |
| SÜRE TÜRÜ | - | `metin` | evet | ikisi | - | e.g. "İstinaf", the rule's title |
| BAŞLANGIÇ | - | `tarih` | - | ikisi | - | tebliğ / tefhim day the period runs from |
| SON GÜN | - | `tarih` | evet | ikisi | - | the legal last day |
| GÜVENLİ SON GÜN | - | `tarih` | - | ikisi | - | the safe day shown before the last day; follows a hand-set SON GÜN (K-175) |
| DAYANAK | - | `metin` | - | ikisi | serbest | legal basis |
| DURUM | - | `secim`: `Onaylandı` · `Yapıldı` · `İptal` | - | ikisi | - | `Onaylandı` = open |
| SORUMLU | - | `secim` over active EKİP (written as `AD`) | - | ikisi | ad | |
| ONAYLAYAN | - | `metin` (EKİP `AD`) | - | program | ad | who confirmed the süre |
| ONAY TARİHİ | - | `tarih` | - | program | - | |
| KAYNAK | - | `bag:T` | - | program | - | the tebligat that started the süre (not the source of the date — that is SÜRE KAYNAĞI) |
| KURAL | - | `metin` | - | program | - | the rule id / text the date was calculated with; step `kayitlar.sureKural` |
| KARŞI TARAF SÜRESİ | - | `evetHayir` (`Evet` / blank) | - | ikisi | - | step `kayitlar.sureKarsi`; **Onay bekliyor** (Y-06): its practical meaning awaits a lawyer |
| SÜRE KAYNAĞI | - | `secim` (strict dropdown): `uygulama` · `Soorgla` · `elle` | - | program | - | step `kayitlar.sureKaynak` |
| KİM | - | `metin` (EKİP short name or AD, see Açık sorular 6) | - | program | ad | who set the date, every source (K-175); step `kayitlar.sureKim` |
| NE ZAMAN | - | `tarihSaat` | - | program | - | when the date was set, `GG.AA.YYYY SS:DD` (Q-77); step `kayitlar.sureNeZaman` |
| NEDEN | - | `metin` | - | program | serbest | required for SÜRE KAYNAĞI `elle` (K-175); step `kayitlar.sureNeden` |
| SOORGLA DURUMU | - | `metin` | - | program | - | result of the comparison with Soorgla; step `kayitlar.sureSoorgla` |
| UYAP'A VERİLDİ | - | `metin` (`<KISA AD> · GG.AA.YYYY`, blank = no) | - | program | ad | step `kayitlar.sureUyap` |
| TAMAMLAYAN | - | `metin` (EKİP) | - | program | ad | step `kayitlar.sureTamamlayan` |
| TAMAMLANMA | - | `tarih` | - | program | - | step `kayitlar.sureTamamlanma` |
| AYRINTI | - | `json` | - | program | - | keys below |
| SON GÜNCELLEME | - | `damga` | - | program | ad | |

AYRINTI keys (everything except `d`, `baslik`, `teblig`, `tarih`, `guvenli`, `gerekce`, `kim`; old:
src/app/136-tablo-kayitlar.js:524, src/app/170-motor-eylem.js:1683-1703, 1785-1790; R1-TASIMA:68):

| Key | Type | Meaning | Also a column? |
|---|---|---|---|
| `_no` | `kayitNo` | content check | - |
| `tur` | `metin` | always `sure` (the old shared event record) | - |
| `kural` | `metin` | rule | KURAL (step 36) |
| `kaynakTuru` | `secim` | uygulama / Soorgla / elle | SÜRE KAYNAĞI (step 38) |
| `elleKim` · `elleAt` · `elleNeden` | `metin` · ISO time · `metin` | who / when / why the date was set | KİM · NE ZAMAN · NEDEN (steps 39–41) |
| `soorglaDurumu` | `metin` | Soorgla comparison | SOORGLA DURUMU (step 42) |
| `karsi` | `evetHayir` | the other side's period | KARŞI TARAF SÜRESİ (step 37) |
| `onay` · `onayAt` | `metin` · ISO time | confirmer and time | ONAYLAYAN · ONAY TARİHİ (mirrors) |
| `tebligat` | `bag:T` | the tebligat | KAYNAK (mirror) |
| `yapildi` | `json` `{at, kim, ref, iptal?}` | done / cancelled | DURUM (derived), TAMAMLAYAN, TAMAMLANMA |
| `tamamlayan` · `tamamlanma` · `uyapVerildi` | `metin` · `tarih` · `metin` | completion | steps 43–45 |
| `takvimKimligi` | `metin` | Calendar event id for the reconciler (MIMARI §7) | - |
| `kural2` · `kaynak` · `soorgla` · `teyit` | `metin` / `json` | old-app keys with unconfirmed meaning (R1-TABLO-DUZENI open point 2) | - |

Value rules: SON GÜN set by the program must equal the rule's calculation (`uygulama`) or Soorgla's answer of this
session (`Soorgla`), or carry NEDEN (`elle`) (old: src/app/170-motor-eylem.js:1604-1642). A hand-set date wins over the
calculation and over Soorgla (K-175). DURUM `Yapıldı` / `İptal` ⇄ `yapildi` set / `yapildi.iptal`.

Integrity (each an inbox item, never a silent fix): DOSYA NO unknown; SON GÜN unparsable; GÜVENLİ SON GÜN after SON
GÜN; SÜRE KAYNAĞI `elle` with NEDEN blank; SON GÜN differing from what KURAL + BAŞLANGIÇ give for SÜRE KAYNAĞI
`uygulama` (önerilen, see Açık sorular 2).

Format steps: `kayitlar.gizliKimlik` (probe), `kayitlar.sureKural`, `kayitlar.sureKarsi`, `kayitlar.sureKaynak`,
`kayitlar.sureKim`, `kayitlar.sureNeZaman`, `kayitlar.sureNeden`, `kayitlar.sureSoorgla`, `kayitlar.sureUyap`,
`kayitlar.sureTamamlayan`, `kayitlar.sureTamamlanma`, `kayitlar.koruma` (incl. SÜRE KAYNAĞI), `kayitlar.baslikSabit`.

Sources: K-175, K-187, Q-77, Y-06; old: src/app/136-tablo-kayitlar.js:581-602, 795-858, src/app/170-motor-eylem.js:1600-1800;
R1-ALAN-HEDEF §6 (its row "KAYNAK (uygulama · Soorgla · elle)" is stale: built as SÜRE KAYNAĞI because SÜRELER already has
KAYNAK, old: docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:249-250); TAMLIK (old: docs/denetim/TAMLIK.md:1802-1812).

---

## TEBLİGAT

| Item | Value |
|---|---|
| Tab | `TEBLİGAT` (role `TEBLIGAT`) |
| Kind | `liste` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO`, prefix `T` (device-tagged; series shared with Gelir tahsilat) |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` only (`tebligatKaydet`); a hand-typed row → inbox item without "Numara ver" (old: src/app/136-tablo-kayitlar.js:893-896) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (T) | evet | program | - | |
| DOSYA NO | - | `bag:D` | evet | ikisi | - | |
| DOSYA | - | `turetilmis` | - | program | ad | |
| TEBLİĞ TARİHİ | - | `tarih` | evet | ikisi | - | moves deadlines |
| KONU | - | `metin` | evet | ikisi | serbest | |
| KAYNAK | - | `metin`; program words `UETS` · `e-Tebligat` · `Posta` · `UYAP` · `Yükleme` | - | ikisi | - | the channel; the office types it, yet step `kayitlar.koruma` warns on every KAYNAK heading (Açık sorular 13) |
| BELGE | - | `metin` (Drive link `https://drive.google.com/file/d/<id>/view`) | - | program | - | adopted by step `kayitlar.tebligatBelge` |
| SÜRE KAYIT NO | - | `bag:E` | - | program | - | the süre this tebligat started |
| DURUM | - | `secim`: `Okunmadı` · `Okunuyor` · `Onay bekliyor` · `Onaylandı` · `Yoksayıldı` | - | program | - | |
| EVRAKTAN KONTROL | - | `metin` (who · when) | - | ikisi | ad | step `kayitlar.tebligatKontrol` |
| AYRINTI | - | `json` | - | program | - | keys below |
| SON GÜNCELLEME | - | `damga` | - | program | ad | |

AYRINTI keys (everything except `d`, `tarih`, `konu`, `kanal`; never `metin` or `okunan`, the document text; old:
src/app/136-tablo-kayitlar.js:525-526, src/app/170-motor-eylem.js:1849-1861):

| Key | Type | Meaning | Also a column? |
|---|---|---|---|
| `_no` | `kayitNo` | content check | - |
| `evrakKontrol` | `metin` | check of the date against the paper | EVRAKTAN KONTROL (step 50) |
| `ad` · `fileId` · `url` | `metin` | the Drive document's name, id, link | BELGE (mirror, from `url` / `fileId`) |
| `durum` | `secim` code | `okunmadi` · `okunuyor` · `bekliyor` · `onaylandi` · `yoksay` | DURUM (mirror) |
| `sonuc` | `json` `{olay}` | the süre made from it | SÜRE KAYIT NO (mirror) |
| `kaynak` · `servis` | `metin` | where the paper came from (`drive`, `yukleme`; `uets`, `e-tebligat`, `posta`) | KAYNAK (derived when `kanal` is blank) |

Integrity: DOSYA NO unknown → inbox item; TEBLİĞ TARİHİ unparsable → inbox item (deadlines depend on it). The read text
of the paper is never copied to the sheet (R1-ALAN-HEDEF §6).

Format steps: `kayitlar.gizliKimlik` (probe), `kayitlar.tebligatBelge`, `kayitlar.tebligatKontrol`, `kayitlar.koruma`,
`kayitlar.baslikSabit`.

Sources: K-082; old: src/app/136-tablo-kayitlar.js:529-546, 859-902, src/app/170-motor-eylem.js:1803-1876; TAMLIK
(old: docs/denetim/TAMLIK.md:1813-1816; T4-12: BELGE written as a name, not the Drive id).

---

## ÖZET

| Item | Value |
|---|---|
| Tab | `ÖZET` (role `OZET`) |
| Kind | `liste` (one row per dosya) |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO` = `OZ-<dosya kayıt no>` (no device tag; derived from the dosya) |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` (the hand-edited özet of a dosya); a hand-typed row with DOSYA NO and ÖZET → inbox item with "Numara ver" (gives `OZ-<D>`) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (`OZ-D-NNNN`) | evet | program | - | |
| DOSYA NO | - | `bag:D` | evet | program | - | |
| DOSYA | - | `turetilmis` | - | program | ad | |
| ÖZET | - | `metin` (≤ 2,000 characters) | evet | ikisi | serbest | |
| DÜZENLEYEN | - | `metin` (EKİP `AD`) | - | program | ad | |
| TARİH | - | `tarihSaat` | - | program | - | |
| AYRINTI | - | `json` | - | program | - | keys below |
| SON GÜNCELLEME | - | `damga` | - | program | ad | |

AYRINTI keys (everything except `metin`): `_no`; `d` (`bag:D`, mirror of DOSYA NO); `elle` (`evetHayir`, always true:
only hand-edited özets are stored); `kim` (KISA AD, mirror of DÜZENLEYEN); `at` (ISO time, mirror of TARİH); `kaynak`.

Integrity: two rows for one dosya → both read-only, inbox item (old: src/app/136-tablo-kayitlar.js:937-939).

Format steps: `kayitlar.gizliKimlik` (probe), `kayitlar.koruma`, `kayitlar.baslikSabit`.

Sources: K-082; old: src/app/136-tablo-kayitlar.js:903-957; TAMLIK (old: docs/denetim/TAMLIK.md:1817; T4-10: no caller writes it).

---

## ETKİNLİK

| Item | Value |
|---|---|
| Tab | `ETKİNLİK` — **one tab, not one per year** (K-079); the year is in each line's date |
| Kind | `arsiv` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO` = `H-<12 base-36 characters>`, a content hash of time, record, text and person (old: src/app/136-tablo-kayitlar.js:301) |
| New rows | appended at the end |
| Who creates rows | `program` only: one line per committed command (K-079, K-303), per format step (K-099), per resolved conflict and per "değişiklikten vazgeçildi" (K-080). A hand-typed row is never taken in (inbox item) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (`H-`) | evet | program | - | |
| TARİH-SAAT | - | `tarihSaat` | evet | program | - | Istanbul |
| KİM | - | `metin` (EKİP `AD`) | evet | program | ad | the profile is always named (K-079) |
| CİHAZ | - | `metin` | - | program | - | the device id (browser storage, MIMARI §8) |
| KAYIT | - | `kayitNo` of any kind | - | program | - | the record (or dosya) the line is about |
| OLAY | - | `metin` | evet | program | - | what happened: kayıt nos, field names, words — **never an amount** (K-079, K-290) |

Value rules: lines are never edited or removed by a command. A refused command writes no line (K-079).

Integrity: a hand edit of a line → one inbox item; the program does not rewrite it. A line with an amount is a defect
(checked by a test on the command record, K-290).

Format steps: `kayitlar.gizliKimlik` (probe), `kayitlar.koruma`, `kayitlar.baslikSabit`.

Sources: K-079, K-080, K-099, K-290, K-303; old: src/app/136-tablo-kayitlar.js:299-324, 959-992. R1-ALAN-HEDEF §6 row
"ETKİNLİK one tab per year" and TAMLIK's "ETKİNLİK <yıl>" are stale (K-079, X-30).

---

## EMSALLER

| Item | Value |
|---|---|
| Tab | `EMSALLER`, bound by its `kcd-sekme` mark `{"rol":"EMSALLER"}` |
| Kind | `liste` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO`, prefix `EM` (device-tagged) |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` ("Dosyaya kaydet" from case-law search, K-214); a hand-typed row → inbox item with "Numara ver" |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (EM) | evet | program | - | |
| DOSYA NO | - | `bag:D` | evet | ikisi | - | |
| KÜNYE | - | `metin` | evet | ikisi | - | citation of the decision |
| BAĞLANTI | - | `metin` (URL) | - | ikisi | - | |
| LEHE / ALEYHE | - | `secim` (warning dropdown): `Lehe` · `Aleyhe` | - | ikisi | - | see Açık sorular 8 |
| NOT | - | `metin` | - | ikisi | serbest | |
| SON GÜNCELLEME | - | `damga` | - | program | ad | |

No AYRINTI column. Removal ("emsalCikar") → SİLİNENLER (K-077).

Format steps: `kayitlar.emsaller` (creates the tab), `kayitlar.gizliKimlik` (probe), `kayitlar.koruma`, `kayitlar.baslikSabit`.

Sources: K-082, K-214, K-077; old: src/app/163-motor-sekme.js:26-33, src/app/156-motor-duzen.js:136.

---

## BELGE KAYITLARI

| Item | Value |
|---|---|
| Tab | `BELGE KAYITLARI`, bound by its mark `{"rol":"BELGE_KAYITLARI"}` |
| Kind | `liste` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO`, prefix `BK` (device-tagged) |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` (`belgeKaydet`, `belgeGonderildi`); a hand-typed row → inbox item with "Numara ver" |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (BK) | evet | program | - | |
| DOSYA NO | - | `bag:D` | evet | ikisi | - | |
| AD | - | `metin` | - | ikisi | ad | document name; step `kayitlar.belgeAd` |
| TÜR | - | `metin` | - | ikisi | - | kind (dilekçe, ihtarname …); step `kayitlar.belgeTur` |
| BELGE | - | `metin` | evet | program | - | the Drive file id (K-195) |
| DURUM | - | `secim` (warning dropdown): `Taslak` · `Gönderildi` | evet | ikisi | - | K-195 |
| GÖNDERİM TARİHİ | - | `tarih` | - | ikisi | - | set with `Gönderildi` |
| KANAL | - | `metin` | - | ikisi | - | how it was sent (UYAP, e-posta, posta …) |
| KİM | - | `metin` (EKİP) | - | program | ad | step `kayitlar.belgeKim` |
| NE ZAMAN | - | `tarihSaat` | - | program | - | step `kayitlar.belgeNeZaman` |
| SON GÜNCELLEME | - | `damga` | - | program | ad | |

Value rules: removal is allowed only for `Taslak` rows ("Taslağı sil") and never deletes the Drive file (K-195).
Unsaved drafts are not in the sheet (R1-ALAN-HEDEF §8).

Format steps: `kayitlar.belgeKayitlari` (creates the tab), `kayitlar.belgeAd`, `kayitlar.belgeTur`, `kayitlar.belgeKim`,
`kayitlar.belgeNeZaman`, `kayitlar.gizliKimlik` (probe), `kayitlar.koruma`, `kayitlar.baslikSabit`.

Sources: K-082, K-195; old: src/app/163-motor-sekme.js:34-46, src/app/156-motor-duzen.js:138, 145-151; TAMLIK (old:
docs/denetim/TAMLIK.md:1820-1821).

---

## YAZIŞMALAR

| Item | Value |
|---|---|
| Tab | `YAZIŞMALAR`, bound by its mark `{"rol":"YAZISMALAR"}` |
| Kind | `liste` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO`, prefix `YZ` (device-tagged) |
| New rows | after the last row with a kayıt no |
| Who creates rows | `program` ("Yazışma ekle", K-162); a hand-typed row → inbox item with "Numara ver" |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (YZ) | evet | program | - | |
| TARİH | - | `tarih` | evet | ikisi | - | |
| YÖN | - | `secim` (warning dropdown): `Giden` · `Gelen`; blank reads as `Giden` | - | ikisi | - | step `kayitlar.yazismaYon` (önerilen) |
| MÜVEKKİL NO | - | `bag:M` | evet | ikisi | - | |
| DOSYA NO | - | `bag:D` | - | ikisi | - | |
| KANAL | - | `metin` | - | ikisi | - | e-posta, telefon, … |
| KONU | - | `metin` | - | ikisi | serbest | the text itself stays in Gmail (K-163) |
| KİM | - | `metin` (EKİP `AD`) | - | ikisi | ad | step `kayitlar.yazismaKim` (önerilen) |
| SON GÜNCELLEME | - | `damga` | - | program | ad | |

Value rules: a müvekkil's "Son bildirim" is its latest `Giden` row — derived, never stored (K-158).

Format steps: `kayitlar.yazismalar` (creates the tab), `kayitlar.yazismaYon`, `kayitlar.yazismaKim`,
`kayitlar.gizliKimlik` (probe), `kayitlar.koruma`, `kayitlar.baslikSabit`.

Sources: K-082, K-158, K-162, K-163, X-32; old: src/app/163-motor-sekme.js:47-56, src/app/156-motor-duzen.js:140, 153-155.

---

## HATALAR

| Item | Value |
|---|---|
| Tab | `HATALAR`, bound by its mark `{"rol":"HATALAR"}` |
| Kind | `arsiv` |
| Header row · first data row | 1 · 2 |
| Kayıt no | `<büro> NO`, prefix `HT` (device-tagged) |
| New rows | appended at the end, in batches of at most 20 rows |
| Who creates rows | `program` only, from any device; a row may appear twice, never lost (K-081) |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` | `kayitNo` (HT) | evet | program | - | |
| TARİH-SAAT | - | `tarihSaat` | evet | program | - | |
| CİHAZ | - | `metin` | - | program | - | device id |
| SÜRÜM | - | `metin` | - | program | - | program version |
| YER | - | `metin` (lower-case code) | - | program | - | where, e.g. `veri.yazma` |
| HATA | - | `metin`: a lower-case code, optionally followed by a JSON object of numbers, booleans and lower-case codes | evet | program | - | dropped free-text keys are only counted (`(+n metin alanı yazılmadı)`) |

No SON GÜNCELLEME, no AYRINTI. Privacy: no client data, no names, no amounts, no error messages (they may carry a
name) — only codes and numbers (K-081, K-290; old: src/app/163-motor-sekme.js:115-133, 203-221).

Format steps: `kayitlar.hatalar` (creates the tab), `kayitlar.gizliKimlik` (probe), `kayitlar.koruma`, `kayitlar.baslikSabit`.

Sources: K-081, K-290; old: src/app/163-motor-sekme.js:57-64, 110-226.

---

## KARARLAR (dropped)

The KARARLAR mirror is dropped (K-082; R1-ALAN-HEDEF §6: "decision memory disappears with the three-way compare").
The rebuild neither binds, reads nor writes it. An existing `KARARLAR` tab in the office's file is left untouched
(no format step deletes a tab, K-098) and is an unknown tab for the program.

For reference, the old tab (old: src/app/136-tablo-kayitlar.js:326-473, 993-1035): header row 1; `<büro> NO`
(`KR-<hash>`) · ANAHTAR · TÜR · KARAR · PARMAK İZİ · HEDEF · KİM · TARİH · AYRINTI (`veri` JSON). The old code still
writes it, against K-082. What it mirrored and where that goes now: card decisions of the three-way compare (gone
with MIMARI §4); "farklı kişiler" (müvekkil FARKLI KİŞİLER column, step 8); Resmî tablo approvals (AYARLAR
`resmiTablo.<ad>`); merges, import skips, saved views and Masraf manual links — see Açık sorular 9.

---

## SİLİNENLER

As `genel.md` §5. Removed GÖREVLER, NOTLAR, SÜRELER, TEBLİGAT, ÖZET, EMSALLER, BELGE KAYITLARI (drafts) and
YAZIŞMALAR rows land here. The SEKMELER row of this tab has `TÜR` = `SİLİNENLER`.

---

## Açık sorular

1. **AYRINTI keys that duplicate a column.** GÖREVLER `bitis` / `tur` / `belge`, SÜRELER `kural`, `kaynakTuru`,
   `elleKim` / `elleAt` / `elleNeden`, `soorglaDurumu`, `karsi`, `tamamlayan`, `tamamlanma`, `uyapVerildi`, TEBLİGAT
   `evrakKontrol`: once their step is recorded, the column is the only home and the key is no longer written
   (genel §7). The old reader lets AYRINTI win when both are filled (old: docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:273-275).
   Proposed: column wins; one back-fill step per key (genel §10.4). Decide.
   Mirrored keys (`olusturma`, `atayan`, `tamamlanma`, `kaynak` of GÖREVLER; `kim`, `at` of NOTLAR; `onay`, `onayAt`,
   `tebligat`, `yapildi` of SÜRELER; `ad` / `fileId` / `url`, `durum`, `sonuc` of TEBLİGAT; `d`, `kim`, `at` of ÖZET):
   proposed to become real columns (the mirror columns already exist; store the value there in a parseable form —
   EKİP short name, ISO-free `tarihSaat` — and drop the key). Keys that stay hidden JSON: `_no`, `takvimKimligi`,
   `dilekce`, TEBLİGAT `kaynak` / `servis`. Unknown meaning, kept untouched until a lawyer explains them: `kural2`,
   SÜRELER `kaynak`, `soorgla`, `teyit`.
2. **"Öneri" columns have no home in MIMARI.** The old SÜRELER (SÜRE TÜRÜ, BAŞLANGIÇ, SON GÜN, GÜVENLİ SON GÜN, DAYANAK,
   DOSYA NO) and TEBLİGAT (TEBLİĞ TARİHİ, DOSYA NO) columns turned a hand edit into a proposal a person had to accept
   (old: src/app/136-tablo-kayitlar.js:807-813, 871-873), which needs a stored last-seen value. MIMARI keeps no copy of
   records (§8), so a hand edit simply is the new value. The contract marks them `ikisi` and proposes an integrity check
   instead (SON GÜN ≠ the calculation for SÜRE KAYNAĞI `uygulama` → inbox item). A lawyer should accept that a hand-typed
   deadline in the sheet is trusted.
3. **KVKK line.** K-292 says "no separate KVKK note in the app", yet the NOTLAR tab keeps its row-1 KVKK line and the old
   program raises an inbox item when it is missing. Keep the row-1 line and the check (the contract does), or drop both?
4. **Hand-typed GÖREVLER / NOTLAR rows.** The old program adopted a hand-typed görev or note by rule and numbered it
   (old: src/app/136-tablo-kayitlar.js:693-725, 764-787); MIMARI §5 makes it an inbox item with "Numara ver". The
   contract follows MIMARI. Confirm the office accepts one tap per typed row.
5. **ETKİNLİK and undo.** K-079 says "undo removes the line"; K-127 says undo undoes the ETKİNLİK line too; MIMARI §4 runs
   undo as a normal command, which writes its own line. Proposed: the arsiv is never edited; undo adds a line "geri alındı"
   naming the command. The kayıt no of a line: keep `H-<content hash>`, or use the command id (`komutId`)? The command id
   would let undo name what it undid.
6. **Who-columns use two forms.** SORUMLU, ATAYAN, ONAYLAYAN, KİM (NOTLAR, ETKİNLİK) show the EKİP `AD`; TAMAMLAYAN,
   UYAP'A VERİLDİ, SÜRELER KİM and SON GÜNCELLEME carry the KISA AD (old: src/app/170-motor-eylem.js:1694, 1786-1789).
   Proposed: one rule — `AD` in columns people read, KISA AD only in SON GÜNCELLEME and SİLİNENLER SİLEN.
7. **ETKİNLİK OLAY and names.** K-290 allows numbers and field names only, but old lines carry client names
   ("Müvekkil eklendi — <name>", old: docs/denetim/kanit/RT-A-calisma.md:42). The contract marks OLAY `-` and forbids
   names; confirm, since the Denetim kaydı screen reads OLAY.
8. **LEHE / ALEYHE words.** EMSALLER uses `Lehe` · `Aleyhe` (old step 46); K-214's flow uses Lehimize / Aleyhimize / Diğer.
   Which words go in the sheet?
9. **Decisions KARARLAR used to keep.** Merge history (an old M- / D- number must keep resolving to its survivor, old:
   src/app/110-kimlik-cekirdek.js:944-945), Masraf manual links ("Müvekkil geneline al", "Dosyaya bağla"), import skips
   and saved grid views have no sheet home after K-082, and MIMARI §8 allows no record copy elsewhere. Proposed homes:
   merges → the merged row's SİLİNENLER NEDEN (`birleşti → D-0118`) read at connect; Masraf links → a MASRAF DEFTERİ
   column (masraf.md); saved views → device preferences. Needs a decision.
10. **HATALAR queue.** Old: unsent error rows live only in the page. MIMARI §8 persists the waiting list; should unsent
    HATALAR rows join it (they would survive a reload)?
11. **SÜRELER old `S-` rows.** Rows numbered `S-NNNN` by the office are valid kayıt nos of kind süre (Q-77: no renumbering),
    but `S` is not in the prefix table. Contract: a SÜRELER row with any well-formed kayıt no is a süre; new numbers use `E`.
12. **ÖZET identity.** `OZ-<dosya no>` breaks when the dosya is merged or renumbered (the özet keeps the old number).
    Proposed: on a dosya merge, the özet row is rewritten to `OZ-<survivor>` in the same plan.
13. **KAYNAK protection.** Step `kayitlar.koruma` puts warning protection on every heading named KAYNAK (old:
    src/app/156-motor-duzen.js:157). In GÖREVLER and SÜRELER KAYNAK is program-written, but in TEBLİGAT it is the channel
    the office types. Proposed: the step's KAYNAK protection skips TEBLİGAT (the step recognises its effect per tab).
