# OFİS DOSYA LİSTESİ — data contract

**Purpose.** The office's register of dosyalar. One dosya is one row in the tab of its kind: Dava → `DAVALAR`,
İcra takibi → `İCRA`, Soruşturma → `SORUŞTURMA`, Arabuluculuk → `ARABULUCULUK`. Lawyers type in this file by hand;
the program reads every tab and writes cells through plans (MIMARI §4).

**Spreadsheet.** One file per büro is the target (task scope, Q-19, K-093). The old engine bound **one** file for all
büros and kept the büro in the `BÜRO` cell — see Açık sorular 1. Every rule below holds for either layout.

**Tabs.** `DAVALAR`, `İCRA`, `SORUŞTURMA`, `ARABULUCULUK` (kind `liste`), plus `SİLİNENLER` (deleted-row log, section 6).
Tab titles are matched by normalised title once and then by sheet id, so a tab renamed by the office stays bound.
Any other tab is not read and not written.

**Whole-file rules.**
- Spreadsheet locale must be `tr_TR` and time zone `Europe/Istanbul`. If not, the file is read-only (MIMARI §6).
- Header row 1. First data row 2. A one-row merge that is 3 or more columns wide is a title row and is skipped. A
  vertical merge is read from its top-left cell and is never written.
- Columns are found by normalised heading (Turkish fold, case, spaces) plus aliases (MIMARI §6). Column order is not
  part of the contract. The order given for a new file is only the layout the program creates.
- An unknown column is kept, read as text for display, and never written.
- Formula cells are read-only everywhere (`formul`).
- There is no `AYRINTI` column in this file.

**Column table legend.** *Required* `Evet`: the heading must be present or the tab is read-only, and a row without a
value is an integrity item. `Hayır`: optional; if the heading is missing, its field is unavailable and commands that
need it refuse with `sutun_yok`. *(step)* marks a column that a format step adds (section 5 of each tab).

---

## 1. Shared by the four tabs (`sema/dosya-ortak`)

### 1.1 Kayıt no

| Item | Rule |
|---|---|
| Heading | `<ana büro kodu> NO` from the office profile, for example `KCD NO`. The connection file may give another heading per büro. Fallback: `KAYIT NO`. The same heading is used in every tab of every file. |
| Scheme | `D-` + 4+ digit counter, e.g. `D-0118`. No device tag. Max + 1 under the file lease, with a read-back uniqueness check (MIMARI §5). The counter also respects the office high-water mark and every number ever seen in `SİLİNENLER`; a number is never reused. |
| Matching | Trimmed, NFC; compared case-insensitively. |
| Position in a new file | First column of the grey app block, directly before `MÜVEKKİL NO`. |
| Row metadata | Not relied on (Y-02). The format steps `dosya.gizliKimlik` write it, but only as tamper evidence if the probe (PLAN 0.3) proves it survives. |

### 1.2 New rows and order (K-134)

- A program row is **inserted** at an explicit row: directly after the last row that has a kayıt no, inheriting
  the format of the row above. It is never appended blindly. It is read back and its number confirmed unique.
- The program never sorts a tab. The office may sort by hand. Rows are found by kayıt no, never by position.
- Who creates rows: the program (Yeni dosya, kind change, büro move) and the office (typed rows). A typed row
  without a kayıt no becomes an inbox item with "Numara ver" (MIMARI §5).

### 1.3 Common columns (A–I in the office's files)

The heading of the date, place, authority and number columns differs per kind. The table shows each variant.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `BÜRO` | — | `coklu` | Hayır | ikisi | - | Office codes from the profile, joined with `+` (joint dosya, e.g. `A+B`). Read as the same value: any order, separators `+ - / , &` and ` VE `, with or without spaces; `ORTAK` = all codes. The program writes codes in profile order joined with `+`. |
| `DURUM` | — | `secim` | Hayır | ikisi | - | `Derdest` (DERDEST) · `İstinaf` (İSTİNAF, İSTİNAFTA) · `Yargıtay` (YARGITAY, YARGITAYDA, TEMYİZ, TEMYİZDE) · `Karara çıktı` (KARARA ÇIKTI, KARARA ÇIKMIŞ, KARAR VERİLDİ) · `Kapandı` (KAPALI, KAPANDI). The first word is written. The first four are open, `Kapandı` is closed, blank or unknown = "durumu belirsiz". An unknown word is kept as typed and raises an inbox item. Only these five words are written (K-148). Onay bekliyor (Y-06, Q-67). |
| `SORUMLU AVUKAT` | `SORUMLU` | `metin` | Hayır | ikisi | - | A team member from EKİP (connection file). Matching ignores `AV.`, `AVUKAT`, `STJ`, `STAJYER` and punctuation; it matches code, full name, short name or first name, and must match exactly one member. The typed text is kept as typed. The program rewrites it only when the responsible person changes in the program. An unknown name is kept and raises an inbox item. |
| `DAVA TARİHİ` (DAVALAR) · `TAKİP TARİHİ` (İCRA) · `BAŞVURU TARİHİ` (SORUŞTURMA, ARABULUCULUK) | DAVALAR: none · others: `TARİH` | `tarih` | Hayır | ikisi | - | Opening date of the dosya. |
| `DAVA YERİ` (DAVALAR) · `ADLİYE` (others) | DAVALAR: `ADLİYE` · İCRA, SORUŞTURMA: `DAVA YERİ` · ARABULUCULUK: none | `metin` | Hayır | ikisi | - | Courthouse or city. |
| `MAHKEME` (DAVALAR) · `İCRA DAİRESİ` (İCRA) · `SAVCILIK` (SORUŞTURMA) · `ARABULUCULUK BÜROSU` (ARABULUCULUK) | İCRA: `KALEM`, `İCRA MÜDÜRLÜĞÜ` · SORUŞTURMA: `CUMHURİYET BAŞSAVCILIĞI` | `metin` | Evet | ikisi | - | The authority ("merci"). Part of the duplicate-detection key (1.5). |
| `ESAS NO` (DAVALAR, İCRA) · `SORUŞTURMA NO` (SORUŞTURMA) · `ARABULUCULUK NO` (ARABULUCULUK) | DAVALAR: `ESAS` · İCRA: `ESAS`, `DOSYA NO` · SORUŞTURMA: `SOR NO` · ARABULUCULUK: `DOSYA NO`, `BÜRO NO` (`BÜRO NO` only if the kayıt-no heading itself is not `BÜRO NO`, Q-78) | `metin` (esas rule, 1.4) | Evet | ikisi | - | The authority's file number. Written as plain text. Part of the duplicate-detection key. |
| `MÜVEKKİL` | — | `metin` | Hayır | ikisi | ad | The client label as the office writes it; several clients on separate lines. The link is `MÜVEKKİL NO`. The program rewrites the label only when the linked client changes or is renamed. In an ARABULUCU row it must stay empty (neutrality). |
| `KARŞI TARAF` (DAVALAR, SORUŞTURMA, ARABULUCULUK) · `KARŞI TARAF (BORÇLU)` (İCRA) | İCRA: `KARŞI TARAF`, `BORÇLU` | `metin` | Hayır | ikisi | ad | In an ARABULUCU row it must stay empty. |

### 1.4 Grey app block (right of the office columns)

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `KAYIT NO` (fallback heading) | `kayitNo` | Evet | program | - | 1.1. A hand edit raises an inbox item. Warning-protected (`dosya.koruma`). |
| `MÜVEKKİL NO` | — | `bag:M` | Hayır | ikisi | - | Main client first, then extra clients, joined with `; `. Read: tokens split on spaces, `;`, `,` or new lines, upper-cased, kept when they look like `M-0012` (optionally with a device tag). A number typed by the office never re-links the dosya by itself: it is an inbox proposal. In `ARABULUCULUK` this column is program-only and stays empty in ARABULUCU rows. |
| `KAPANIŞ TARİHİ` | — | `tarih` | Hayır | ikisi | - | Written with `DURUM` = `Kapandı` (K-151); cleared on reopen. A closed row with no date gets today, from the injected clock. A date on an open row raises an inbox item and is not changed. |
| `KAPANIŞ NEDENİ` *(step `dosya.kapanisNedeni`)* | — | `metin` | Hayır | ikisi | serbest | Right of `KAPANIŞ TARİHİ`. Written on close, cleared on reopen. |
| `DRIVE KLASÖRÜ` | — | `metin` | Hayır | ikisi | - | Folder link `https://drive.google.com/drive/folders/<id>`. The binding is the folder id. Read: a `/folders/<id>` link, `?id=<id>`, or a bare id of 10+ characters. A folder pasted by the office is an inbox proposal. The program writes a new id back after the follow-up reconciler creates the folder (MIMARI §7). |
| `SON GÜNCELLEME` | — | `damga` | Hayır | program | ad | `dd.mm.yyyy HH:MM · <profil kısa adı>` in Europe/Istanbul, written with every program write to the row. Never compared. Warning-protected. |
| `KAYNAK` *(also step `dosya.kaynak`)* | — | `secim` | Hayır | program | - | Where the record came from: `liste` (typed in this sheet), `uygulama`, `Drive`. Written once when the row is created. A hand edit is written back. Warning-protected. |
| `BAĞLI DAVA` (İCRA, SORUŞTURMA, ARABULUCULUK) | — | `bag:D` | Hayır | ikisi | - | Kayıt nos of linked dosyalar (the dava opened from this takip, soruşturma or arabuluculuk), joined with `; `. Read like `MÜVEKKİL NO`. A link typed by the office is an inbox proposal; no link is made by rule. |
| `DAVA TÜRÜ` (DAVALAR) | — | `secim` | Hayır | ikisi | - | 2.3. |
| `ÖNCEKİ DOSYA` (DAVALAR) | — | `bag:D` | Hayır | ikisi | - | One kayıt no. A typed value is an inbox proposal. |

### 1.5 Columns added by format steps in every tab

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `ETİKETLER` *(step `dosya.etiketler`)* | — | `metin` | Hayır | ikisi | - | Free labels joined with `, `. Read: split on `,`, `;` or new lines, trimmed, empty ones dropped, rejoined with `, `. |
| `KARŞI VEKİL` *(step `dosya.karsiVekil`)* | — | `metin` | Hayır | ikisi | ad | Right of `KARŞI TARAF`. |
| `ÇATIŞMA KONTROLÜ` *(step `dosya.catisma`)* | — | `metin` | Hayır | ikisi | ad | Result of the conflict check, e.g. `temiz · Av. X · 18.11.2026` or `uyarı: …` (K-152). It can name parties. |
| `BİLDİRİM GEREKMİYOR` *(step `dosya.bildirimGerekmiyor`)* | — | `tarih` | Hayır | ikisi | - | The müvekkil needs no notice of developments up to this date. |

### 1.6 Value rules (all tabs)

- **Empty.** A cell is empty when it holds only spaces and dashes, or one of `-`, `_`, `—`, `–`, `--`, `N/A`, `NA`,
  `#N/A` (case-insensitive). The canonical form of a placeholder is the empty string. A program value `—` and a
  blank cell are therefore equal.
- **`tarih`.** A date value is read from its serial (0 < n < 80000, days since 1899-12-30; a fraction is the time).
  Text dates are accepted as `9.9.2024`, `09.09.2024`, `09/09/2024`, `09.09.24` (two-digit years ≥ 70 → 19xx, else
  20xx), `2024-09-09`, with an optional time (`10:50`, `10.50`, after a space, comma, `T` or new line). An impossible
  date (e.g. 31.02) cannot be read. The program writes a date value displayed `dd.mm.yyyy`.
- **`para`.** The cell holds a number in lira, displayed in tr_TR (`#.##0,00`). The `para` type converts to and from
  Kurus. Text such as `1.234,56`, `1234,56` or `₺1.234` is understood. An amount typed as text is read but raises a
  warning, because the sheet's own sums ignore it. More than two decimals is refused (MIMARI §5).
- **Esas rule** (`ESAS NO`, `SORUŞTURMA NO`, `ARABULUCULUK NO`):
  - The canonical form is `<yyyy>/<n>` with leading zeros dropped (`2024/0123` = `2024/123`); `2024-123` is
    accepted.
  - A series is part of the number: `D.İŞ`, `D. İŞ`, `DEĞİŞİK İŞ` → değişik iş; `TALİMAT`, `TLMT` → talimat.
    `2024/123 D.İŞ` ≠ `2024/123`. At a sulh ceza hakimliği the D.İŞ series is ignored.
  - With two numbers in one cell, the one marked `E.` / `ESAS` (before or after) is the esas, never the one marked
    `K.` / `KARAR`.
  - **Esas turned into a date by Sheets:** a numeric cell between 20000 and 80000 with no `/` in its text, falling on
    the 1st of a month, is read back as `<year>/<month>` (`2024/5` shown as `01.05.2024` → `2024/5`). The program
    never writes a number cell into these columns: it writes text.
- **Authority comparison** (duplicate detection only): Turkish fold; ordinals (`1.`, `1 İNCİ`, `1NCİ`) reduced to the
  digit; bracketed capacity (`(… sıfatıyla)`, `(KAPATILAN)`) ignored; the office's abbreviations normalised.
- **Duplicate-detection key** (not identity): normalised authority + esas number. A mediation without a number is
  keyed by its dispute folder (ARABULUCU) or by client + başvuru tarihi (VEKİL). Two rows with the same key raise an
  inbox item for "Veri denetimi"; they are never merged automatically.

### 1.7 Integrity rules (all tabs)

| Condition | Effect |
|---|---|
| Wrong locale or time zone | The whole file is read-only (MIMARI §6). |
| Duplicate heading (a heading or alias found twice) | The tab is read-only (MIMARI §6). |
| Kayıt-no heading or a required heading (authority, number) missing | The tab is read-only. Other missing headings: only their fields are unavailable (`sutun_yok`); the format step is offered. |
| The same kayıt no on two rows, in one tab or across tabs of the file | Those rows are read-only, plus an inbox item (MIMARI §5). |
| A row typed by hand without a kayıt no | Inbox item "Numara ver" (MIMARI §5). Rows are never adopted silently. |
| More than 15 new rows at once in a tab (a paste) | One inbox item for the batch. None is numbered without a person's confirmation. |
| A kayıt no unknown to the program (e.g. a row copied back from `SİLİNENLER`) | Inbox item. No new record; restore goes through "Geri al". |
| A known row vanished from the file | The record is never deleted or closed. It is marked "listede yok" and an inbox item asks whether it was closed. |
| A row moved by hand to another kind tab | Inbox item "türü değişti mi?". That row is not written until it is decided. |
| A cell that cannot be read (bad date, unknown `secim` word, amount as text) | The value is kept as typed, not applied, and not overwritten. Inbox item. |
| Same authority + number as another row (program create) | Allowed after a typed confirmation (Q-17, beats K-153). |
| `SÜRELİ İŞ` text contains a date | Inbox proposal "SÜRELER'e eklensin mi?". No deadline is opened by rule. |

---

## 2. DAVALAR (`sema/dosya-davalar`)

### 2.1 Summary

| Item | Value |
|---|---|
| Tab title | `DAVALAR` |
| Tab kind | `liste` |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | `<büro> NO`, `D-` scheme (1.1) |
| New rows | Inserted after the last numbered row (1.2) |
| Created by | Program (Yeni dosya › Dava, a dava opened from an İcra / Soruşturma / Arabuluculuk); office typing → inbox |

### 2.2 Columns (own)

Order in a new file: common A–I, then `DAVA KONUSU`, `HANGİ AŞAMADA`, `DURUŞMA TARİHİ`, `BAĞLI DOSYA`,
`BAĞLANTILI İCRA DOSYASI`, `TEMİNAT TÜRÜ`, `TEMİNAT TUTARI`, `NOTLAR`, `SÜRELİ İŞ`, then the app block
(`<büro> NO`, `MÜVEKKİL NO`, `KAPANIŞ TARİHİ`, `DRIVE KLASÖRÜ`, `SON GÜNCELLEME`, `KAYNAK`, `DAVA TÜRÜ`, `ÖNCEKİ DOSYA`).
The step columns come after these.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `DAVA KONUSU` | `KONU` | `metin` | Hayır | ikisi | serbest | Subject of the case. |
| `HANGİ AŞAMADA` | — | `metin` | Hayır | ikisi | serbest | The office's free-text stage note. Never parsed into a status. |
| `DURUŞMA TARİHİ` | — | `turetilmis` | Hayır | program | - | The next hearing, from DURUŞMA LİSTESİ: the earliest hearing of this dosya that is not cancelled and is dated today or later. Format `dd.mm.yyyy HH:MM` (time omitted when unknown); blank if none. Rewritten whenever a hearing of the dosya changes. Never compared. A date the office types here is a **request**: if there is no future hearing and the date is plausible, a hearing is created; otherwise it becomes an inbox item ("ertelendi mi, yeni duruşma mı?"). |
| `BAĞLI DOSYA` | — | `metin` | Hayır | ikisi | serbest | Free text about a related file. Not a link. |
| `BAĞLANTILI İCRA DOSYASI` | — | `metin` | Hayır | ikisi | serbest | Free text. |
| `TEMİNAT TÜRÜ` | — | `metin` | Hayır | ikisi | serbest | |
| `TEMİNAT TUTARI` | — | `para` | Hayır | ikisi | - | |
| `NOTLAR` | — | `metin` | Hayır | ikisi | serbest | |
| `SÜRELİ İŞ` | `SÜRELİ İŞ-DEADLINE`, `DEADLINE` | `metin` | Hayır | ikisi | serbest | The office's deadline note. The program writes `dd.mm.yyyy <süre başlığı>` for the dosya's nearest deadline, but **only** when the cell is empty or still holds a text the program itself wrote. Otherwise the office's text stands. |
| `DAVA TÜRÜ` | — | `secim` | Hayır | ikisi | - | `Hukuk davası` (HUKUK, HUKUK DAVASI) · `İş davası` (İŞ, İŞ DAVASI, İŞÇİ) · `Kira / tahliye` (KİRA, TAHLİYE, KİRA-TAHLİYE) · `Ticari dava` (TİCARİ, TİCARET) · `Aile davası` (AİLE) · `Tüketici davası` (TÜKETİCİ) · `Ceza` (CEZA DAVASI, KOVUŞTURMA, CEZA (KOVUŞTURMA)) · `İdari dava` (İDARİ, İDARE) · `İcra hukuk davası` (İCRA HUKUK, İTİRAZIN İPTALİ, MENFİ TESPİT) · `Değişik iş` (D.İŞ, D. İŞ, D İŞ). The office may add its own types (Ayarlar). When the cell is blank, the program proposes a type from the court. |
| `DAVA DEĞERİ` *(new step, Q-14)* | — | `para` | Hayır | ikisi | - | Value of the case. Both ways. No step id exists yet (Açık sorular 3). |
| `MÜVEKKİLİN SIFATI` *(optional, added by the first save that needs it)* | `SIFAT` | `secim` | Hayır | ikisi | - | `Davacı` · `Davalı` · `Müdahil`. Empty means "not said". The program adds the heading as the new last column of the tab in the write of the first value (MIMARI §6); an old file without it still reads. |

### 2.3 Value rules
Section 1.6. In addition: `DAVA TÜRÜ` synonyms above, compared with Turkish fold.

### 2.4 Integrity rules
Section 1.7. In addition: a hand-typed `DURUŞMA TARİHİ` is never applied as a cell value; it is handled as a request.

### 2.5 Format steps touching this tab
`dosya.gizliKimlik` (10) hidden row id · `dosya.etiketler` (11) `ETİKETLER` · `dosya.karsiVekil` (12) `KARŞI VEKİL`
right of `KARŞI TARAF` · `dosya.catisma` (13) `ÇATIŞMA KONTROLÜ` · `dosya.kapanisNedeni` (14) `KAPANIŞ NEDENİ` right of
`KAPANIŞ TARİHİ` · `dosya.bildirimGerekmiyor` (code only, `tarih`) `BİLDİRİM GEREKMİYOR` · `dosya.kaynak` (17) `KAYNAK`
· `dosya.durumListe` (18) warning dropdown on `DURUM` with the five words · `dosya.koruma` (19) warning protection on
kayıt no, `SON GÜNCELLEME`, `KAYNAK` · `dosya.baslikSabit` (20) header row frozen · **new** `DAVA DEĞERİ` (`para`, Q-14).

### 2.6 Sources
K-011, K-101, K-134, K-148, K-151; Q-14, Q-17, Q-67. old: `src/app/131-tablo-dosya.js:184-204` (types),
`:411-441` (columns), `:258-271` (mirror); `src/app/132-tablo-durusma.js:204-254, 1767-1797` (next hearing, typed
request); `src/app/170-motor-eylem.js:578-622` (mirror and `SÜRELİ İŞ` write rule);
`src/app/013-0-39-dosya-type-and-stage.js:11-143` (type list); TAMLIK B1.

---

## 3. İCRA (`sema/dosya-icra`)

### 3.1 Summary

| Item | Value |
|---|---|
| Tab title | `İCRA` (normalised match, so `ICRA` also binds) |
| Tab kind | `liste` |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | `<büro> NO`, `D-` scheme |
| New rows | Inserted after the last numbered row |
| Created by | Program (Yeni dosya › İcra); office typing → inbox |

### 3.2 Columns (own)

Order in a new file: common A–I, then `TAKİP TÜRÜ`, `SAFAHAT`, `TAKİBİN MAHİYETİ`, `TAKİPTE KESİNLEŞEN MİKTAR`,
`BAĞLANTILI DOSYA (MAHKEME / ESAS)`, `TEMİNAT BİLGİSİ`, `TEMİNAT TUTARI`, `TEMİNAT SON DURUMU`,
`MEKTUP TESLİM TARİHİ / TESLİM ALAN`, `VEKALET ÜCRETİ`, `ÖDEME TARİHİ`, `MÜVEKKİLE GÖNDERİLEN / TARİHİ`, `NOTLAR`,
`SÜRELİ İŞ`, then the app block (`<büro> NO`, `MÜVEKKİL NO`, `KAPANIŞ TARİHİ`, `DRIVE KLASÖRÜ`, `SON GÜNCELLEME`,
`KAYNAK`, `BAĞLI DAVA`), then the step columns.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `TAKİP TÜRÜ` | — | `metin` | Hayır | ikisi | - | e.g. ilamsız, kambiyo. |
| `SAFAHAT` | — | `metin` | Hayır | ikisi | serbest | Free-text stage note. Never parsed into a status. The words itiraz / şikayet / menfi tespit raise an inbox proposal "dava açılsın mı?" when no `BAĞLI DAVA` exists. |
| `TAKİBİN MAHİYETİ` | — | `metin` | Hayır | ikisi | serbest | |
| `TAKİPTE KESİNLEŞEN MİKTAR` | — | `para` | Hayır | ikisi | - | |
| `ALACAK TUTARI` *(step `dosya.alacak`, Q-04)* | — | `para` | Hayır | ikisi | - | The claim of the takip, kept separate from the finalised amount. |
| `BAĞLANTILI DOSYA (MAHKEME / ESAS)` | `BAĞLANTILI DOSYA` | `metin` | Hayır | ikisi | serbest | Free text, not a link (the link is `BAĞLI DAVA`). |
| `TEMİNAT BİLGİSİ` | — | `metin` | Hayır | ikisi | serbest | |
| `TEMİNAT TUTARI` | — | `para` | Hayır | ikisi | - | |
| `TEMİNAT SON DURUMU` | — | `metin` | Hayır | ikisi | serbest | |
| `MEKTUP TESLİM TARİHİ / TESLİM ALAN` | `MEKTUP TESLİM` | `metin` | Hayır | ikisi | serbest | Date and person in one free-text cell. |
| `VEKALET ÜCRETİ` | — | `para` | Hayır | ikisi | gelirPara | The office's fee in this takip (Açık sorular 7). |
| `ÖDEME TARİHİ` | — | `tarih` | Hayır | ikisi | - | When the fee was paid. A value raises an inbox proposal "Gelir'e tahsilat eklensin mi?"; no payment is recorded by rule. |
| `MÜVEKKİLE GÖNDERİLEN / TARİHİ` | `MÜVEKKİLE GÖNDERİLEN` | `metin` | Hayır | ikisi | serbest | |
| `NOTLAR` | — | `metin` | Hayır | ikisi | serbest | |
| `SÜRELİ İŞ` | `SÜRELİ İŞ-DEADLINE` | `metin` | Hayır | ikisi | serbest | Same write rule as DAVALAR. |
| `KONU` *(step `dosya.konuIcra`)* | — | `metin` | Hayır | ikisi | serbest | Subject of the takip. |
| `MÜVEKKİLİN SIFATI` *(optional, added by the first save that needs it)* | `SIFAT` | `secim` | Hayır | ikisi | - | `Alacaklı` · `Borçlu`. Empty means "not said". The program adds the heading as the new last column of the tab in the write of the first value (MIMARI §6); an old file without it still reads. |

### 3.3 Value rules
Section 1.6. `ESAS NO` follows the esas rule (icra numbers are `yyyy/n` too).

### 3.4 Integrity rules
Section 1.7.

### 3.5 Format steps touching this tab
10, 11, 12, 13, 14, `dosya.bildirimGerekmiyor`, 17, 18, 19, 20 as in DAVALAR · `dosya.alacak` (code only; Q-04)
`ALACAK TUTARI` (`para`) · `dosya.konuIcra` (15) `KONU`.

### 3.6 Sources
K-101, K-134; Q-04. old: `src/app/131-tablo-dosya.js:442-462`; `src/app/132-tablo-dosya-sonra.js:205-233`
(proposals); `src/app/156-motor-duzen.js:68-71`; TAMLIK B1.

---

## 4. SORUŞTURMA (`sema/dosya-sorusturma`)

### 4.1 Summary

| Item | Value |
|---|---|
| Tab title | `SORUŞTURMA` |
| Tab kind | `liste` |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | `<büro> NO`, `D-` scheme |
| New rows | Inserted after the last numbered row |
| Created by | Program (Yeni dosya › Soruşturma); office typing → inbox |

### 4.2 Columns (own)

Order in a new file: common A–I, then `SORUŞTURMA KONUSU`, `MÜVEKKİLİN SIFATI`, `CMK`, `AŞAMA`, `SONUÇ`,
`AÇIKLAMALAR`, then the app block (`<büro> NO`, `MÜVEKKİL NO`, `BAĞLI DAVA`, `KAPANIŞ TARİHİ`, `DRIVE KLASÖRÜ`,
`SON GÜNCELLEME`, `KAYNAK`), then the step columns.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `SORUŞTURMA KONUSU` | `KONU` | `metin` | Hayır | ikisi | serbest | |
| `MÜVEKKİLİN SIFATI` | `SIFAT` | `secim` | Hayır | ikisi | - | `Müşteki` · `Mağdur` · `Suçtan zarar gören` · `Şüpheli`. |
| `CMK` | — | `evetHayir` | Hayır | ikisi | - | `Evet` (E) · `Hayır` (H); blank = unknown. A CMK dosya gets no Drive folder question. |
| `AŞAMA` | — | `secim` | Hayır | ikisi | - | `Şikayet / ihbar` (also `Şikayet-ihbar`, `Şikayet - ihbar`, `Şikayet/ihbar`, `Şikayet ihbar`, `Şikayet`, `ihbar`) · `İfade` · `Bilirkişi / delil` (same separator variants, `Bilirkişi`, `delil`) · `İddianame` (İDDİANAME DÜZENLENDİ) · `KYOK` (TAKİPSİZLİK, KOVUŞTURMAYA YER OLMADIĞI) · `İtiraz`. The office may change the list (Ayarlar). Coupled to `DURUM`: `KYOK` → `DURUM` `Kapandı`; `İtiraz` → `DURUM` `Derdest`. `İddianame` with no `BAĞLI DAVA` raises an inbox proposal "ceza davası açılsın mı?". Onay bekliyor (Y-06, Q-67; Açık sorular 4). |
| `SONUÇ` | — | `metin` | Hayır | ikisi | serbest | Free text. If it says KYOK, takipsizlik or kovuşturmaya yer olmadığı, `DURUM` becomes `Kapandı`. If it says iddianame, it raises the same proposal as `AŞAMA`. |
| `AÇIKLAMALAR` | `NOTLAR` | `metin` | Hayır | ikisi | serbest | |

`BAĞLI DAVA` (app block, 1.4) is placed before `KAPANIŞ TARİHİ` in this tab.

### 4.3 Value rules
Section 1.6. `SORUŞTURMA NO` follows the esas rule (`yyyy/n`). Stage words are compared with Turkish fold.

### 4.4 Integrity rules
Section 1.7. A `DURUM` that contradicts `AŞAMA` (e.g. `KYOK` with `Derdest`) is not repaired silently. The
program writes the coupled pair only when it changes `AŞAMA` itself.

### 4.5 Format steps touching this tab
10, 11, 12, 13, 14, `dosya.bildirimGerekmiyor`, 17, 18, 19, 20 as in DAVALAR. There is no step for the
AŞAMA / DURUM question (it is an [S] item).

### 4.6 Sources
K-147, K-148; Q-67; R1-ALAN-HEDEF §1 row "SORUŞTURMA's own AŞAMA column" [S]. old:
`src/app/131-tablo-dosya.js:205-256, 463-496`; `src/app/013-0-39-dosya-type-and-stage.js:124-131`;
`src/app/132-tablo-dosya-sonra.js:190-204`.

---

## 5. ARABULUCULUK (`sema/dosya-arabuluculuk`)

### 5.1 Summary

| Item | Value |
|---|---|
| Tab title | `ARABULUCULUK` |
| Tab kind | `liste` |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | `<büro> NO`, `D-` scheme. In an office file whose kayıt-no heading is `BÜRO NO`, the bureau's own number column is `ARABULUCULUK NO` or `DOSYA NO` (Q-78). |
| New rows | Inserted after the last numbered row |
| Created by | Program only. A typed row is **never** numbered without a person, because of neutrality: the inbox item shows the conflict-check hits for `BAŞVURAN` and `DİĞER TARAF(LAR)`. |

### 5.2 Columns (own)

Order in a new file: common A–I, then `ROL`, `UYUŞMAZLIK TÜRÜ`, `DAVA ŞARTI / İHTİYARİ`, `BAŞVURAN`,
`DİĞER TARAF(LAR)`, `TOPLANTI TARİHLERİ`, `SONUÇ`, `SON TUTANAK TARİHİ`, `NOTLAR`, then the app block
(`<büro> NO`, `MÜVEKKİL NO`, `BAĞLI DAVA`, `KAPANIŞ TARİHİ`, `DRIVE KLASÖRÜ`, `SON GÜNCELLEME`, `KAYNAK`), then the
step columns.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `ROL` | — | `secim` | Hayır | ikisi | - | `ARABULUCU` · `VEKİL`. A blank cell reads as `VEKİL` when a client is linked, else `ARABULUCU`. A change typed by the office is an inbox proposal, because it changes neutrality. |
| `UYUŞMAZLIK TÜRÜ` | — | `secim` | Hayır | ikisi | - | `İş` · `Ticari` (TİCARET) · `Tüketici` · `Kira` · `Diğer`. |
| `DAVA ŞARTI / İHTİYARİ` | `DAVA ŞARTI` | `secim` | Hayır | ikisi | - | `Dava şartı` (ZORUNLU) · `İhtiyari`. |
| `BAŞVURAN` | — | `metin` | Hayır | ikisi | ad | Applicant party. |
| `DİĞER TARAF(LAR)` | `DİĞER TARAF`, `DİĞER TARAFLAR` | `metin` | Hayır | ikisi | ad | The other parties. |
| `TOPLANTI TARİHLERİ` | — | `turetilmis` | Hayır | program | - | `sonraki dd.mm.yyyy HH:MM · N toplantı yapıldı` from the dosya's meetings (Açık sorular 6). A typed value is not applied. |
| `SONUÇ` | — | `secim` | Hayır | ikisi | - | `ANLAŞMA` · `ANLAŞAMAMA` (ANLAŞMAMA) · `KISMEN ANLAŞMA` · `BAŞVURU GERİ ALINDI` (GERİ ALINDI). `ANLAŞAMAMA` in a VEKİL row with no `BAĞLI DAVA` raises an inbox proposal "dava açıldı mı?". |
| `SON TUTANAK TARİHİ` | — | `tarih` | Hayır | ikisi | - | |
| `NOTLAR` | — | `metin` | Hayır | ikisi | serbest | |
| `KONU` *(step `dosya.konuArab`)* | — | `metin` | Hayır | ikisi | serbest | |

In this tab `MÜVEKKİL NO` (1.4) is program-only. In an ARABULUCU row, `MÜVEKKİL`, `KARŞI TARAF` and `MÜVEKKİL NO`
stay empty: the program never fills them.

### 5.3 Value rules
Section 1.6. `ARABULUCULUK NO` follows the esas rule where it has the `yyyy/n` shape; any other text is kept as typed.
The duplicate key of a mediation without a number: dispute folder (ARABULUCU) or client + `BAŞVURU TARİHİ` (VEKİL).

### 5.4 Integrity rules
Section 1.7. In addition:
- An ARABULUCU row with a value in `MÜVEKKİL`, `KARŞI TARAF` or `MÜVEKKİL NO` raises an inbox item "satır vekil olarak
  mı tutulmalı?".
- The parties of an ARABULUCU row are never matched to clients.

### 5.5 Format steps touching this tab
10, 11, 12, 13, 14, `dosya.bildirimGerekmiyor`, 17, 18, 19, 20 as in DAVALAR · `dosya.konuArab` (16) `KONU`.

### 5.6 Sources
K-019 (no Toplantı records; `TOPLANTI TARİHLERİ` derived), Q-78. old: `src/app/131-tablo-dosya.js:272-284, 497-552,
555-566, 592-610`; `src/app/132-tablo-dosya-sonra.js:139-150, 234-249`; TAMLIK B1 (ARABULUCULUK row).

---

## 6. SİLİNENLER (`sema/silinenler`, the same template in every file)

| Item | Value |
|---|---|
| Tab title | `SİLİNENLER` |
| Tab kind | `arsiv` (append-only log written by the program; `genel.md` §5) |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | `<büro> NO` (6th column), the deleted record's number. Not unique: a record deleted, restored and deleted again has two rows. |
| New rows | Appended at the end, in the same batch that deletes the source row (MIMARI §3 `sil` with `mod: "silinenler"`). |
| Created by | Program only |

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `SİLİNME TARİHİ` | — | `tarih` | Evet | program | - | `dd.mm.yyyy`. |
| `SİLEN` | — | `metin` | Evet | program | ad | Profile short name. |
| `NEDEN` | — | `metin` | Evet | program | serbest | e.g. `Yanlış giriş`, `İptal`, `BİRLEŞTİ → M-0012`, `Tür değişti`. |
| `KAYNAK SEKME` | — | `metin` | Evet | program | - | Title of the source tab. "Geri al" uses it to find where the row goes back. |
| `KAYNAK SATIR` | — | `sayi` | Evet | program | - | Row number at deletion (information only). |
| `<büro> NO` | — | `kayitNo` | Evet | program | - | Kayıt no of the deleted row (any record kind, so never a `bag`). |
| `ÖZET` | — | `metin` | Evet | program | serbest | `HEADING: value · …` of the first columns. |
| (copied cells) | — | `metin` | Hayır | program | serbest | The source row's cells follow, in source order. A formula is copied as its value. |

Rules: a deletion is never a bare row delete; the copy and the delete are one batch, read back. "Geri al" (undo)
puts the last `SİLİNENLER` row of that kayıt no back into its source tab at the K-134 position and removes the log row
in the same batch. A tab is never deleted (K-137). old: `src/app/130-tablo-yazma.js:12-13, 838-846, 1039-1088,
1097-1137`.

---

## 7. Sources (file level)

K-093, K-099, K-101, K-134, K-137, K-148, K-151, K-152; Q-04, Q-14, Q-17, Q-19, Q-67, Q-78; KARARLAR Y-02, Y-05, Y-06.
old: `src/app/131-tablo-dosya.js:1-19` (file shape), `:286-373` (common columns and app block), `:374-405` (step
columns), `:571-715` (typed, vanished and moved rows), `:754-767` (new-file headings);
`src/app/130-tablo-tanim.js:38-47, 268-388, 391-435, 474-515` (types, placeholders, dates, canonical forms, stamp);
`src/app/130-tablo-okuma.js:50-85, 90-197` (heading match, merges, unknown columns);
`src/app/153-motor-oturum.js:25-28` (kayıt-no heading); `src/app/154-motor-yazma.js:64-80, 1240-1263, 1338-1383`
(prefixes, numbering, insert position); `src/app/110-kimlik-cekirdek.js:274-340, 958-991` (esas, authority, device tag);
`src/app/034-import-from-the-buro-s-drive-client-folders-dava.js:23-31` (esas turned into a date);
`src/app/132-tablo-dosya-sonra.js:92-308` (derived cells, proposals, duplicates, kind moves);
`src/app/156-motor-duzen.js:55-81` (steps); `docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:110-120`;
`docs/tasarim/R1-ALAN-HEDEF.md:9-26`; `docs/denetim/TAMLIK.md:1634-1684` (B1).

---

## Açık sorular

1. **One file for all büros, or one per büro?** The old adapter binds ONE spreadsheet for every office, with the büro
   in `BÜRO` (`A+B` for a joint dosya). Q-19, K-093 and R1-MOTOR §19.1 item 1 describe moving a dosya **between büro files**, which the old engine never
   built. The task scope says "one per büro". To decide: the layout, what `BÜRO` means in a per-büro file (still
   `A+B` for joint dosyalar? in which file does a joint dosya live?), and whether the `D-` counter is shared across
   files. The counter must be shared, because a dosya keeps its kayıt no when it moves.
2. **Hidden row id steps vs Y-02.** Steps 10 (and 1, 21) write row metadata on every row. Y-02 makes the visible kayıt
   no the only identity and allows metadata only as tamper evidence if the probe passes. Keep the steps, make them
   conditional on PLAN 0.3, or drop them?
3. **`DAVA DEĞERİ` has no step.** Q-14 adds it to DAVALAR; neither the 64-step table nor the old code has a step. Proposed: a new step `dosya.davaDegeri` (DAVALAR, `para`, far right).
   Also, the code has two Dosya steps that are not in the doc's 64-step table: `dosya.bildirimGerekmiyor` and
   `dosya.alacak`.
   The step register needs one authoritative numbering.
4. **SORUŞTURMA AŞAMA vs DURUM.** Default (Q-67, R1-ALAN-HEDEF [S]): `AŞAMA` stays the kind's status column, and
   `DURUM` is only Derdest / Kapandı, following `KYOK` / `İtiraz`. The alternative is to move the status into
   `DURUM` like the other kinds. Settled: Y-12. Similarly, the five `DURUM` words for all kinds versus the
   per-kind chains of K-147: settled, Y-11.
5. **Typed rows.** The old engine created a dosya from a typed row **by rule** when the client was certain (old:
   `src/app/131-tablo-dosya.js:571-699`). MIMARI §5 says a hand-typed row without a number becomes an inbox item with
   "Numara ver". This contract follows MIMARI. Confirm that no typed row is ever numbered without a person.
6. **`TOPLANTI TARİHLERİ` source.** K-019 drops arabuluculuk "Toplantı" records and calls this column derived, but
   the old derivation reads meeting events. With no meeting records,
   what is it derived from? Calendar events of the dosya, or is it frozen as office text?
7. **Privacy of `VEKALET ÜCRETİ` / `ÖDEME TARİHİ`.** MIMARI §9 drops "every Gelir money field". The İCRA fee lives in
   the dosya list, not in Gelir. Marked `gelirPara` here; the other amounts (`TEMİNAT TUTARI`,
   `TAKİPTE KESİNLEŞEN MİKTAR`, `ALACAK TUTARI`, `DAVA DEĞERİ`) are case amounts, marked `-`. Confirm.
8. **`DURUŞMA TARİHİ` only in DAVALAR?** The old adapter defines it only in DAVALAR,
   but the old writer lists DAVALAR, İCRA and SORUŞTURMA as mirror targets "where the column exists" (old:
   `src/app/170-motor-eylem.js:734`), and TAMLIK B1 says "dava, icra, sor.". Should İCRA / SORUŞTURMA get the column
   (a step), or is it DAVALAR only?
9. **Duplicate heading.** The old reader froze only the doubled field and read the rest of the tab (old:
   `src/app/130-tablo-okuma.js:66-77`). MIMARI §6 makes the whole tab read-only. This contract follows MIMARI.
10. **Amount precision.** The old reader rounded amounts to two decimals.
    MIMARI §5 refuses more than two decimals. This contract follows MIMARI: such a cell is unreadable and becomes an
    inbox item.
11. **Esas cells already turned into dates.** The contract reads them back as `yyyy/m`. Should the program also repair
    the cell (rewrite it as text) as a format step or on the next write of that row? The old engine only read it.
12. **Vanished rows, moved rows and "typed by the office" need a previous value.** The old engine detected a vanished
    row, a row moved between kind tabs and an office edit by comparing with a stored "last agreed" copy of every row. MIMARI §8 stores no copy of records. Without it, a row deleted by hand
    between two sessions is not noticed unless something still refers to its kayıt no (a hearing's
    `DOSYA <büro> NO`, a süre). MÜVEKKİL LİSTESİ question 2 proposes a rule; MIMARI should state it.
