# Devir — values that exist only in the old app's database

Product spec, task 5.2. Code home: `alan/devir/` (a pure preview) and one command the executor runs on a **copy**.
The live office files are not this command's target. Nothing is guessed. A conflict is listed and not overwritten.
Decisions: D-4. Source behaviour re-specified from the 1.0 carry note (18.11.2026). Old code names are not used.

## 1. Purpose

Some values lived only in the old app's own database because no sheet cell held them. This run writes each one, once, into the column that now holds it. The old database is only read. A second run writes nothing.

## 2. User jobs

1. Preview the counts, with no cell values on the report.
2. Apply on a copy, after a named person confirms.
3. Read the result back. See the "evi yok" counts. Run it again and see zero writes.

## 3. What is carried

Each item is empty-cell only. Text is trimmed and inner spaces collapsed. A value that starts with `=`, `+`, `-` or `@` is `deger_gecersiz` and is not written. A date is a date cell. An amount is integer kuruş. A list is the column's own text ("a, b"). A word must be one of the column's words.

| Id | Home column | Shape |
|---|---|---|
| `etiket` | ETİKETLER | list |
| `karsiVekil` | KARŞI VEKİL | text |
| `konu` | KONU or the kind's konu column, only when that cell is empty | text |
| `teminat` | TEMİNAT TÜRÜ or TEMİNAT BİLGİSİ | text |
| `sifat` | MÜVEKKİLİN SIFATI | one listed word |
| `ozet` | ÖZET of the existing özet row | text |
| `sekil` | DURUŞMA ŞEKLİ | Fiziki or e-Duruşma |
| `sonucTuru` | SONUÇ TÜRÜ | one listed word, including Bilirkişi, Tanık, Keşif, Diğer |
| `onceki` | ÖNCEKİ DURUŞMA | kayıt no |
| `katilan` | KATILAN | text |
| `takvimKimligi` | TAKVİM KİMLİĞİ | text |
| `tahsilatMakbuz` | TAHSILAT MAKBUZ | link text |
| `tahsilatNot` | TAHSILAT NOT | text |
| `anlasmaNo` | ANLAŞMA NO | text |
| `taksitNo` | TAKSİT NO | text |
| `dovizBrut` | DÖVİZ BRÜT | kuruş |
| `anlasmaNot` | ANLAŞMA NOT | text |
| `sozlesme` | SÖZLEŞME | link text |
| `sozlesmeTarihi` | SÖZLEŞME TARİHİ | date |
| `avukataOdendi` | AVUKATA ÖDENDİ | date |
| `masrafMakbuz` | MAKBUZ | link text |

Amounts the sheet already stores (NET, BRÜT, KDV, STOPAJ, GELİR, GİDER) are never carried. `dovizBrut` is the only amount in this list.

### Evi yok

Reported with a count. Never written. Never dropped silently.

| Id | Why it has no cell |
|---|---|
| konu türü | DAVA TÜRÜ is a different column |
| özel durum words | DURUM is the one status line; a lawyer decides |
| bekleyen note | removed |
| aşama of a dava or icra | the office note stays; it is not copied by machine |
| çatışma flags | the column is one sentence; the flags are not that sentence |
| emsal list on the dosya | EMSALLER is its own rows; this run does not open rows |
| provenance flags | derived at connect |
| konu when the title cell is already filled | two texts, one column; a person decides |
| hearing title | derived from the dosya |
| old postponed dates | the ÖNCEKİ DURUŞMA chain is the history |
| karşı taraf süresi flag | a lawyer confirms the column before any write |
| instalment schedule blob | TAKSİTLER is its own rows |
| how a tahsilat was typed | recovered from NET, BRÜT, KDV, STOPAJ |
| müvekkil kaynak | KAYNAK means which table, a different value |

## 4. Commands

### 4.1 `devirOnizle`

- **Girdi:** `{ kaynak: Kaynak }` where `Kaynak` is the old database read as plain records. No plug.
- **Doğrulama:** not connected → `bagli_degil`. A table that did not read → `tablo_hata` and the preview stops.
- **Plan:** none. The answer is counts per class: `yazilacak`, `zaten_ayni`, `cakisma`, `kayit_yok`, `sutun_yok`, `deger_gecersiz`, `tanimsiz`, `kayitli_bos`, plus `evsiz` counts. A conflict lists the kayıt no and the two lengths, never the two values.
- **kirli:** none.
- **Geri al:** none.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| V1 | D-0118 ETİKETLER empty; old value "iş, acele" | that kaynak | `yazilacak` includes `etiket` for D-0118 |
| V2 | D-0118 ETİKETLER already "iş, acele" | the same | `zaten_ayni`, not `yazilacak` |
| V3 | D-0118 ETİKETLER "başka" | old value "iş" | `cakisma` with lengths only |
| V4 | old özet for a dosya that has no özet row | that kaynak | `kayit_yok`; no row is planned |
| V5 | old value "=toplam" | that kaynak | `deger_gecersiz` |

### 4.2 `devirUygula`

- **Girdi:** `{ kaynak: Kaynak; onay: { kim: string } }`.
- **Doğrulama:** blank `kim` → `onay_yok` and nothing is read. Any `sutun_yok` or `tablo_hata` in a fresh preview → the command refuses and writes nothing. A cell that is not empty → that record is `cakisma` and is skipped. One record's refusal does not stop the others. A lost connection stops the run as `kismen`.
- **Plan:** per file, one `yaz` per record that has at least one empty target cell, listing only those cells. After a file that changed, the applied item ids are recorded in that file's `kcd-duzen` metadata. One ETKİNLİK line per file: "Veri taşıma · <dosya>: N değer, M kayıt" and the approver's short name. No amount in the line.
- **kirli:** every row written.
- **Geri al:** the inverse cells (empty again) and the metadata entry removed by writing the previous metadata. A second apply after a finished run writes nothing.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| U1 | V1 | `{onay:{kim:"AY"}}` | `yaz` D-0118 ETİKETLER "" → "iş, acele"; ETKİNLİK names the count |
| U2 | U1 done | the same | zero writes; class `zaten_ayni` |
| U3 | V1 | `{onay:{kim:""}}` | Red `onay_yok`; the cell stays empty |
| U4 | the column is missing | `{onay:{kim:"AY"}}` | Red `sutun_yok`; nothing written |
| U5 | the write stops after one of two files | the same | `kismen`; the finished file is not rewritten on the resume; the other file is written |

### 4.3 `devirDogrula`

- **Girdi:** `{ kaynak: Kaynak }`.
- **Doğrulama:** a table that did not read → `tablo_hata`.
- **Plan:** none. Re-reads the written cells. Each carried value must equal the old value under the same normaliser. A cell that was carried and is now empty is reported `bos` and is not filled again.
- **kirli:** none.
- **Geri al:** none.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| D1 | U1's cell still "iş, acele" | the same kaynak | `uyusmayan` empty |
| D2 | that cell emptied by hand after U1 | the same | one `bos` for D-0118 ETİKETLER; the cell stays empty |

## 5. Queries

`devirRaporu(onizleme) → { siniflar, evsiz }` returns counts and kayıt nos. It does not return cell text.

## 6. Inbox items produced

| Kod | Text | Buttons |
|---|---|---|
| `devir_sutun_yok` | "Taşıma için sütun yok: <dosya> · <başlık> · <adet>" | open the format step |
| `devir_evsiz` | "Evi yok: <id> · <adet>" | none; the count stays on the report |

## 7. Açık sorular

- **DV-1** Creating a missing ÖZET, EMSAL or TAKSİT row is not this run. D-4 says: if the dry count is zero, skip the run. Confirm that a missing row stays `kayit_yok`.

## 8. Codes used

| Kod | Kind | Turkish text |
|---|---|---|
| `onay_yok` | red | "Taşımayı kim onaylıyor?" |
| `tablo_hata` | red | "Tablo okunamadı. Taşıma yazılmadı." |
| `sutun_yok` | red | "Sütun yok. Önce tablo düzeni." |
| `deger_gecersiz` | red | "Değer bu sütuna yazılamaz." |
| `kayitli_bos` | info | "Bu hücre sonradan boşaltılmış. Yeniden doldurulmaz." |
