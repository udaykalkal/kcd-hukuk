# Data contract — shared conventions (genel)

Part of task 0.1. This file holds the rules every sheet file obeys. The per-file contracts
(`uygulama-kayitlari.md`, `baglanti-dosyasi.md`, and the dosya / duruşma / müvekkil / gelir / masraf files)
only add what is specific to their tabs. `docs/MIMARI.md` wins over this file; where the old repository disagrees
with `MIMARI.md` or `KARARLAR.md`, the conflict is listed under "Açık sorular", never adapted silently.

Old code is cited as evidence only, as `old: <path>:<lines>` relative to `~/Documents/KCD Hukuk 1.0`.

## 0. Vocabulary

| Word | Meaning in every contract file |
|---|---|
| Field types | `metin` · `para` · `tarih` · `saat` · `tarihSaat` · `sayi` · `oran` · `secim` (closed list: values and synonyms given) · `coklu` (several list values in one cell) · `evetHayir` · `kayitNo` · `bag:<prefix>` (a kayıt no of another kind) · `eposta` · `telefon` · `ayrinti:<key>` (a key inside the row's AYRINTI JSON) · `turetilmis` · `formul` · `damga` · `json` (whole-cell JSON) — read and write rules in §6 |
| Writer | `ofis` (people type it; the program only reads) · `program` (the program writes it; a hand edit is reported, §8) · `ikisi` (both; a hand edit is simply the new value — the sheet is the record, MIMARI §1) |
| Privacy mark | `gelirPara` (a Gelir amount: never leaves the program) · `kimlik` (identity numbers: never leaves) · `ad` (a person's or company's name: dropped for `ictihat` queries) · `iletisim` (phone, e-mail, address) · `serbest` (free text that may hold any of these; masked by `gizlilik/hazirla`) · `-` (nothing personal). MIMARI §9 applies the marks |
| Tab kinds | `liste` (one row per record, rows found by kayıt no) · `defter` (append-mostly ledger, rows found by kayıt no, removal by a DURUM word) · `ayIzgarasi` (Gelir's month grid, found by position) · `arsiv` (SİLİNENLER, ETKİNLİK, HATALAR: append-only, never edited by the program) · `ayar` (key → value rows) |
| Required | `evet`: a row without it is unreadable as a record (inbox item); `-`: optional |

## 1. The spreadsheet files (K-055)

The set of files is fixed: no new spreadsheet file is ever created for a new need (K-055). New needs become columns or
tabs inside these files (K-056, K-057). Every file is bound by its Drive id from the bağlantı dosyası's TABLOLAR
tab, never looked up by name (K-190); the bağlantı dosyası itself is found by the pointer in browser storage
(`baglanti-dosyasi.md` §"Pointer").

| Role (TABLOLAR `ROL`) | File | Contract file | Data tabs | Notes |
|---|---|---|---|---|
| `dosya` | the one KCD dosya list (Y-26) | `dosya.md` | DAVALAR · İCRA · SORUŞTURMA · ARABULUCULUK · SİLİNENLER | One file. A BÜRO cell may name AYH. AYH's Drive folder is read-only (`baglanti-dosyasi.md`) |
| `duruşma` | hearing list | `durusma.md` | DURUŞMALAR · BİTEN <yıl> · SİLİNENLER | BİTEN <yıl> tabs appear by year (K-078) |
| `müvekkil` | client list | `muvekkil.md` | MÜVEKKİLLER · SİLİNENLER | |
| `gelir` | income | `gelir.md` | year grids `<yyyy>` · Tahsilatlar · Anlaşmalar · TAKSİTLER · SİLİNENLER | Every amount is `gelirPara` |
| `masraf:<yyyy>` (see Açık sorular 1) | expenses | `masraf.md` | MASRAF DEFTERİ + helper tabs after the conversion; client tabs before it | Conversion is a one-time tool, not a format step (§10.5) |
| `uygulama kayıtları` | app records | `uygulama-kayitlari.md` | GÖREVLER · NOTLAR · SÜRELER · TEBLİGAT · ÖZET · ETKİNLİK · EMSALLER · BELGE KAYITLARI · YAZIŞMALAR · HATALAR · SİLİNENLER | |
| — | bağlantı dosyası | `baglanti-dosyasi.md` | SÜRÜM · BÜROLAR · KLASÖRLER · TABLOLAR · SEKMELER · TAKVİMLER · NUMARALAR · AYARLAR · EKİP · ETKİN · E-POSTA | Not listed in TABLOLAR; holds the bindings of all the others |

Every bound file must have spreadsheet locale `tr_TR` and time zone `Europe/Istanbul`; TABLOLAR's `LOCALE` column
states the expected locale (§6.1).

## 2. Kayıt no — the record identity

The visible kayıt no is THE key of a row (KARARLAR Y-02, MIMARI §5). Row metadata is not relied on for identity
(§9). A kayıt no is an opaque label: nothing derives a date or a büro from it; only its prefix (the kind) and, for
`M` / `D`, its number are read (old: src/app/110-kimlik-cekirdek.js:946-953).

### 2.1 Prefixes

| Prefix | Kind | File · tab | Device tag | Form | Sources |
|---|---|---|---|---|---|
| `M` | müvekkil | müvekkil · MÜVEKKİLLER | no | `M-0118` | K-071 |
| `D` | dosya | dosya · DAVALAR / İCRA / SORUŞTURMA / ARABULUCULUK | no | `D-0118` | K-071 |
| `E` | duruşma **and** süre (one shared series) | duruşma · DURUŞMALAR / BİTEN <yıl>; uygulama kayıtları · SÜRELER | yes | `E-0508-h6o` | K-071, Q-77 |
| `G` | görev | uygulama kayıtları · GÖREVLER | yes | `G-0124-k7z` | K-071 |
| `N` | not | uygulama kayıtları · NOTLAR | yes | `N-0042-k7z` | K-071 |
| `T` | tebligat **and** tahsilat (one shared series, two files) | uygulama kayıtları · TEBLİGAT; gelir · Tahsilatlar | yes | `T-0031-k7z` | K-071 |
| `A` | anlaşma | gelir · Anlaşmalar | yes | `A-0007-k7z` | K-071 |
| `X` | masraf line | masraf · MASRAF DEFTERİ (and client tabs before the conversion) | yes | `X-0124-k7z` | K-071 |
| `EM` | emsal | uygulama kayıtları · EMSALLER | yes | `EM-0003-k7z` | K-082 (old: src/app/154-motor-yazma.js:76) |
| `BK` | belge kaydı | uygulama kayıtları · BELGE KAYITLARI | yes | `BK-0012-k7z` | K-082, K-195 |
| `YZ` | yazışma | uygulama kayıtları · YAZIŞMALAR | yes | `YZ-0009-k7z` | K-082, K-163 |
| `HT` | hata | uygulama kayıtları · HATALAR | yes | `HT-0101-k7z` | K-081 |
| `KR` | karar | uygulama kayıtları · KARARLAR (dropped tab, K-082) | — | old: `KR-<12 base-36 hash>` and `KR-NNNN-tag` both exist | see `uygulama-kayitlari.md` |
| `OZ-` | özet | uygulama kayıtları · ÖZET | no | `OZ-<dosya kayıt no>`, e.g. `OZ-D-0118` (one per dosya) | old: src/app/136-tablo-kayitlar.js:937 |
| `H-` | etkinlik line | uygulama kayıtları · ETKİNLİK | no | `H-<12 base-36 content hash>` | old: src/app/136-tablo-kayitlar.js:301 |

TAKSİTLER rows carry no kayıt no of their own: a row is identified by `ANLAŞMA NO` + `TAKSİT NO` (K-118,
`gelir.md`). The old app's other prefixes (`S` sorun, `W` çalışma, `P` e-posta, `SB` şablon) belong to kinds with no
sheet home and are not used by the rebuild.

Syntax (the `kayitNo` type): `^(M|D)-\d{4,}$` for the quoted kinds; `^(E|G|N|T|A|X|EM|BK|YZ|HT)-\d{4,}-[a-z][0-9a-z]{2}$`
for the device-tagged kinds. The number is zero-padded to at least four digits and grows past 9999 without
truncation. The office's older hand-typed numbers of another prefix in the same tab (for example `S-0001` in SÜRELER)
are kept as they are; no existing row is ever renumbered (Q-77).

Matching: trimmed, Unicode NFC, case-insensitive (`g-0124-K7Z` is `G-0124-k7z`); the program writes its canonical
form (old: src/app/130-tablo-tanim.js:371-373).

### 2.2 How a number is assigned

- **M and D** (quoted by people, no device tag): `max + 1` taken under the file's lease, from the tab as just read,
  verified by read-back; a duplicate found by the read-back renumbers the later row before its first other use
  (K-071, MIMARI §5). The lease lives in the app database (MIMARI §8; see Açık sorular 3).
- **Device-tagged kinds**: taken before the write, without a lease: `max + 1` followed by `-<tag>`. The tag is three
  characters, a lower-case letter then two base-36 characters, derived by a fixed hash from the device id held in
  browser storage (MIMARI §8) (old: src/app/110-kimlik-cekirdek.js:958-973). Two devices writing in the same second
  get different numbers.
- **"max"** is the largest number of that prefix among: the NUMARALAR ceiling of that prefix (§2.3); every row of every
  tab holding that prefix, in every file of the series (E spans duruşma and süre, T spans tebligat and tahsilat);
  the kayıt nos in the `<büro> NO` column of every bound file's SİLİNENLER tab (retired numbers, never given again);
  numbers reserved by this page and numbers held by entries of the waiting list (old: src/app/154-motor-yazma.js:1240-1263,
  1202-1231).
- A number is never reused: a deleted, merged or undone record's number stays taken.
- A hand-typed row without a kayıt no becomes an inbox item with "Numara ver" (MIMARI §5); the number is then assigned
  by the rules above and written as an ordinary plan.
- A duplicate kayıt no in a file makes every row carrying it read-only and raises one inbox item (MIMARI §5, K-066).

### 2.3 The ceiling (NUMARALAR)

The bağlantı dosyası's NUMARALAR tab holds one row per prefix: `TÜR` = the prefix letter(s) (`M`, `D`, `E` …),
`TAVAN` = a non-negative integer. It is a floor for "max": the next number is never below `TAVAN + 1`. The program
reads it at every connect and never writes or raises it (K-071); the office maintains it by hand (for example after
importing old numbers). Old: src/app/137-baglanti-kur.js:134-138.

## 3. The kayıt-no heading "<büro> NO"

The kayıt-no column's heading is `<ana büro kodu> NO` in every tab of every file, SİLİNENLER included (K-072),
for example `KCD NO`. The ana büro is the BÜROLAR row with `ANA BÜRO` = `E` (else the first row). When the
bağlantı dosyası names no büro the heading is `KAYIT NO`. No office word is written in code: the heading is
computed from BÜROLAR (old: src/app/130-tablo-tanim.js:47-55, src/app/153-motor-oturum.js:25-28). Per-tab older
headings of the same column are aliases listed in the tab's contract (for example `MÜVEKKİL NO` on MÜVEKKİLLER).
In every program-made tab the kayıt-no column is the first column.

## 4. SON GÜNCELLEME

Type `damga`, writer `program`, privacy `ad` (it names a team member by short name). Written with every row write
the program makes, as a plain text cell:

`GG.AA.YYYY SS:DD · <KISA AD>` — for example `14.11.2026 10:42 · DA1`

The time is wall-clock Europe/Istanbul from the injected clock (MIMARI §5); `<KISA AD>` is the acting profile's EKİP
short name. Old: src/app/130-tablo-tanim.js:500-525. The stamp is never compared by the conflict check (MIMARI §4)
and is never read as data; a hand edit of it is ignored and overwritten at the next program write of that row.

## 5. SİLİNENLER (every data file)

Every bound data file has one SİLİNENLER tab, kind `arsiv`, header row 1, data from row 2, writer `program`. A row
the program removes is copied here and removed from its tab in ONE batch (MIMARI §3 `sil` with mod `silinenler`;
K-077). The exceptions that keep their row with a DURUM word instead (mod `durum`) are listed in each file's
contract (Masraf ledger lines, tahsilat, deleted anlaşma; a finished hearing moves to BİTEN without a copy).

| # | Heading | Type | Privacy | Notes |
|---|---|---|---|---|
| A | SİLİNME TARİHİ | `tarih` (written as text `GG.AA.YYYY`) | - | Europe/Istanbul day of the removal |
| B | SİLEN | `metin` | `ad` | EKİP short name of the acting profile |
| C | NEDEN | `metin` | `serbest` | the reason typed or given by the command; default `Silindi` |
| D | KAYNAK SEKME | `metin` | - | the source tab's title at removal time |
| E | KAYNAK SATIR | `sayi` | - | the source row number at removal time |
| F | `<büro> NO` | `kayitNo` | - | the removed record's kayıt no; read at every connect as a retired number (§2.2) |
| G | ÖZET | `metin` | `serbest` | the first four non-program columns of the row as `HEADING: value` (each value cut at 40 characters) joined by ` · ` |
| H… | (no headings) | as copied | as the source tab | every cell of the removed row in source column order; a formula is copied as its value; number formats kept |

Old: src/app/130-tablo-yazma.js:838-846, 866-877, 1042-1088. Privacy: the SİLİNENLER tab of the Gelir file holds Gelir
amounts in columns H…; every value there is `gelirPara`. Restoring a row ("Geri al") is the stored inverse plan of
the removal (MIMARI §4), not a sheet feature; see Açık sorular 6 about column order.

## 6. Value rules common to all tabs

### 6.1 Locale and reading

- A file whose spreadsheet locale is not `tr_TR` or whose time zone is not `Europe/Istanbul` is read-only, and its
  dates and amounts are not parsed (they cannot be read safely); one inbox item names the file
  (old: src/app/130-tablo-okuma.js:261-264; MIMARI §6 says "that tab read-only", see Açık sorular 7).
- Cells are read as formatted value + effective value + entered value (formula or literal). The program never
  uses `append_values`; a new row is inserted at an explicit row after the last row that has a kayıt no (K-134),
  except in `arsiv` tabs, which append at the end.
- Empty: a blank cell, whitespace only, or one of the placeholders `-` `_` `—` `–` `--` `N/A` `NA` `#N/A`
  (case-insensitive) is empty (old: src/app/130-tablo-tanim.js:44, 391-393). The program writes empty as a blank
  cell, never a placeholder.
- A row with no non-empty, non-formula cell is blank and skipped. A one-row merge three or more columns wide is a
  title row and skipped; a vertical merge gives its top-left value to every row it covers, and its cells are never
  written (old: src/app/130-tablo-okuma.js:101-119).
- A value that cannot be parsed for its type is kept as text, the field is unavailable for that row, and one inbox
  item reports it (K-066). Nothing is guessed.

### 6.2 Per type

| Type | Cell holds | Read rule | Write rule |
|---|---|---|---|
| `metin` | text | trimmed, NFC, CRLF → LF | a literal string value (never parsed by Sheets, so a text starting with `=` `+` `-` `@` never becomes a formula) |
| `para` | a number cell formatted `#,##0.00` | effective number value → integer Kurus (× 100); text `1.234,56`, `1234,56`, `1234.56`, with optional `TL` / `₺` / spaces, is parsed but marked **not trusted** ("tutar metin olarak yazılmış": the sheet's own sums ignore it; inbox item) (old: src/app/101-kapi-cekirdek.js:1069-1079, src/app/130-tablo-tanim.js:348-358). More than two decimals is refused, never rounded (MIMARI §5; Açık sorular 8) | Kurus → number of lira with exactly two decimals, format `#,##0.00`. The only converter is `para` (MIMARI §3, §5) |
| `tarih` | a date cell formatted `dd.mm.yyyy` | a serial number `0 < n < 80000` = days after 30.12.1899; text `G.A.YYYY`, `GG.AA.YYYY`, `GG/AA/YYYY`, `GG.AA.YY` (`YY ≥ 70` → 19YY, else 20YY), `YYYY-AA-GG`; an impossible date (31.02) is unparsable. Program value: ISO `YYYY-AA-GG` (old: src/app/130-tablo-tanim.js:270-300, 323-335) | a date cell (serial) with format `dd.mm.yyyy` |
| `saat` | a time cell or text | serial fraction → the nearest second, then the seconds are dropped, so thirty seconds stays on that minute; text `S:DD`, `SS:DD`, `SS.DD`, optional `:ss`; hour ≤ 23, minute ≤ 59. Program value `SS:DD` (old: src/app/130-tablo-tanim.js:301-307, 336-347) | a time value `SS:DD` |
| `tarihSaat` | text or a date-time serial | a serial with a fraction, or text `GG.AA.YYYY SS:DD` (also `T`, `,`, a line break or `.` as the separators) | text `GG.AA.YYYY SS:DD`, Europe/Istanbul |
| `sayi` | a number cell | effective number; text digits accepted | a number |
| `oran` | a number (fraction or percent cell) | effective number; `%` text accepted | the contract of the column states the scale |
| `secim` | text from a closed list | folded comparison (Turkish fold, case-insensitive) against the values and synonyms; another word is unparsable (inbox item), never applied | the canonical sheet word |
| `coklu` | several `secim` values in one cell | split on `+` (the separator of the vocabulary; see Açık sorular 9) | joined with `+`, no spaces |
| `evetHayir` | `Evet` / `Hayır` / blank | folded: `Evet`, `E` → yes; `Hayır`, `H` → no; blank → the column's stated default | `Evet`, or the column's stated form for no (often blank) |
| `kayitNo` | the row's own number | §2 | §2 |
| `bag:<prefix>` | a kayıt no of another kind | §2 matching; a number the program does not know is unparsable (inbox item) | the canonical number |
| `eposta` | text | trimmed; one or more addresses separated by `,` | as typed |
| `telefon` | text | kept as typed (never a number cell: leading zeros) | text |
| `ayrinti:<key>` | a key inside the row's AYRINTI cell | §7 | §7 |
| `turetilmis` | a value the program computes from other fields (a mirror such as the dosya label) | never read as input; never compared (MIMARI §4) | rewritten with every program write of the row |
| `formul` | an office formula | read as its effective value, read-only | never written by the program |
| `damga` | SON GÜNCELLEME | §4 | §4 |
| `json` | a whole cell of JSON | `JSON.parse`; text that is not JSON is read as a plain string value | `JSON.stringify` |

### 6.3 Formulas

The program writes no formula in data rows. A formula a format step or the Masraf conversion writes follows the
file's locale: `;` as the argument separator, decimal comma, `\` as the array column separator (R1-TABLO-DUZENI A3),
and never uses `IMPORT*`, `HYPERLINK`, `IMAGE`, `WEBSERVICE`, `GOOGLEFINANCE`, `GOOGLETRANSLATE`
(old: src/app/101-kapi-cekirdek.js:1081-1086). A formula cell in any tab is read-only (`formul`).

## 7. The AYRINTI cell (UYGULAMA KAYITLARI tabs only)

- A column headed `AYRINTI`, type `json`, writer `program`, holding one JSON object per row: the record's fields
  that have no readable column of their own ("machine leftovers", K-057). Each key is listed in the tab's column
  table as `ayrinti:<key>`.
- Keys are sorted; empty values (`""`, `null`, `[]`) are left out; the key `_no` carries the row's own kayıt no a
  second time (a content check: a range sort that leaves the kayıt-no column behind makes `_no` differ, and that row
  becomes read-only with an inbox item). Old: src/app/136-tablo-kayitlar.js:95-139, 603-618.
- Never in AYRINTI: stamps and conflict notes, keys starting with `_` (other than `_no`), heavy content (document
  text, Claude's reading), Gelir amounts, identity numbers (old: src/app/136-tablo-kayitlar.js:53-60, 122-129).
- Size: at most 45,000 characters (the Sheets cell limit is 50,000); over that, the longest values are replaced by
  `…(kısaltıldı)` until it fits (old: src/app/136-tablo-kayitlar.js:61, 130-137). The rebuild refuses instead of
  cutting (Açık sorular 10).
- Unknown keys are kept and written back untouched. A cell that is not a JSON object makes every `ayrinti:` field of
  that row unavailable (inbox item); nothing is written into it.
- A field that has both a readable column and an AYRINTI key is read from the column once the format step that adds
  the column is recorded in the file (§10); the program then stops writing the key. Which keys stay hidden and which
  become columns is listed in each tab's "Açık sorular".

## 8. Heading matching

- The heading row and the first data row come from the bağlantı dosyası's SEKMELER row of that tab (`BAŞLIK SATIRI`,
  `VERİ BAŞLANGICI`; defaults 1 and 2). Rows above the heading row are not data.
- Normalisation: Turkish fold to upper case (`İ ı → I`, `Ş → S`, `Ğ → G`, `Ü → U`, `Ö → O`, `Ç → C`), runs of white
  space collapsed, every run of characters other than `A–Z 0–9` turned into one space, trimmed. So `E-POSTA` =
  `E POSTA` and `LEHE / ALEYHE` = `LEHE ALEYHE` (old: src/app/130-tablo-tanim.js:64-71).
- A column is found by its normalised heading or one of its aliases, anywhere in the heading row; the office's column
  order is never relied on and never changed (K-098).
- Unknown column: kept, read as text for display, never written; when the program inserts a row it leaves the cell
  blank; when it removes a row the cell is copied into SİLİNENLER (old: src/app/130-tablo-okuma.js:78-83, 141-148).
- Missing column: its fields are unavailable; commands that need them refuse with `sutun_yok`, offering the format
  step that adds it (MIMARI §6). A column a format step adds is not "missing" until that step is recorded — the screen
  shows "Bu tablo güncellenmeli" (K-100). A missing kayıt-no heading makes the whole tab read-only (no identity).
- Duplicate heading (two columns match the same field, or the same normalised heading twice): the tab is read-only
  and one inbox item names the columns (MIMARI §6; the old code froze only that field — Açık sorular 11).
- Writer `program` columns hand-edited by the office: reported as one inbox item; the program's next write of that
  row overwrites them only through the normal conflict check (MIMARI §4).
- A tab renamed by the office is still found by its sheet id from SEKMELER (or by its `kcd-sekme` mark, §9).

## 9. Metadata the program uses

| Key | Where | Value | Use |
|---|---|---|---|
| `kcd-duzen` | spreadsheet (file) developer metadata | `{"v":1,"adim":["<step id>@<tab role>", …]}`; several entries (two devices) are merged as a union | the applied format steps (KARARLAR Y-05; old: src/app/156-motor-duzen.js:191, 901-903) |
| `kcd-sekme` | sheet (tab) developer metadata | `{"rol":"<TAB_ROL>"}` | binds the tabs the format run creates (EMSALLER, BELGE_KAYITLARI, YAZISMALAR, HATALAR, TAKSITLER) without listing them in SEKMELER (old: src/app/151-motor-okuma.js:18, src/app/163-motor-sekme.js:86-101) |
| `kcd` | row developer metadata | the row's kayıt no | **optional tamper evidence only**, used only if the Phase 0 probe proves it survives sorting and paste (Y-02, MIMARI §5) |
| `kcd-masraf`, `kcd-masraf-bicim` | Masraf file: sheet marks / spreadsheet mark `defter` | see `masraf.md` | the ledger conversion's own marks (old: src/app/158-motor-masraf-defter.js:3-19) |

Protected ranges the program makes are warning-only and carry the description prefix `kcd-duzen: `.

## 10. Format steps

### 10.1 Rules

- Format changes are numbered steps with stable ids; each file records the ids it has applied in `kcd-duzen` (§9),
  one unit per step × tab: `<step id>@<tab role>` (a BİTEN tab that appears next year gets its own units). A step is
  recognised by its effect: when the effect is already present it is only recorded, never written twice (K-099,
  KARARLAR Y-05, MIMARI §6).
- The run is plan (no write) → one confirm by a named person → apply per file under that file's lease, step by step,
  each step one batch that also carries its `kcd-duzen` record → read-back proving the effect is there, no existing
  heading moved and no existing cell value changed → one ETKİNLİK line per step (K-097, K-099). Never a side effect
  of opening the app.
- No step deletes a column, a tab or a value; a new column is inserted right of its anchor or at the far right, never
  written into an empty-looking column (K-098). Dropdowns are warning-style except on `program` columns. Every created
  column gets an explicit number format: `metin` `@`, `tarih` `dd.mm.yyyy`, `para` `#,##0.00`, `sayi` `0`
  (old: src/app/156-motor-duzen.js:205-210). A step that cannot apply is "elle bakılmalı" and blocks only itself.
  A file not `tr_TR` / `Europe/Istanbul` gets no step.
- A file whose `kcd-duzen` lists a step id this program version does not know was written by a newer version and
  opens read-only (MIMARI §6).

### 10.2 Step types and how each is recognised

| Type | Effect | Recognised as present when |
|---|---|---|
| `sutunEkle` | insert a column (heading, anchor "right of <heading>" or far right, number format, optional dropdown) | the heading (normalised, or an alias) exists exactly once in the tab. Twice → elle bakılmalı |
| `sekmeEkle` | add a tab at the end with its headings, formats, dropdowns, warning protection on its `program` columns, and its `kcd-sekme` mark | a tab with that `kcd-sekme` role exists. A tab of the same title without the mark → elle bakılmalı |
| `baslikYenidenAdlandir` | rename a heading | the new heading exists once and the old one does not |
| `dogrulamaKur` | a dropdown on an existing column | the column's data range has a list validation |
| `korumaKur` | warning-only protection on the `program` columns named | a warning-only protected range with the `kcd-duzen: ` description covers each named column |
| `gizliKimlik` | the `kcd` row metadata on every row that lacks it | every non-blank data row carries it. **Conditional on the Phase 0 probe** (§9) |
| `geriDoldur` | fill blank cells of a column by a named pure rule | no blank cell for which the rule yields a value |
| `bicim` | freeze the heading row | the tab's frozen row count ≥ its heading row |

### 10.3 The ordered list

Status: **R1** = one of the 64 steps of `R1-TABLO-DUZENI-VE-MASRAF.md` (old: docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:94-164);
**eski kod** = in the old engine's list but not in the 64 (old: src/app/156-motor-duzen.js:33-187), to be adopted;
**KARARLAR** = settled by KARARLAR (Q beats K); **önerilen** = proposed here, needs the owner's yes.
"every tab" means every data tab of that file: dosya = DAVALAR, İCRA, SORUŞTURMA, ARABULUCULUK; duruşma =
DURUŞMALAR and every BİTEN <yıl>; gelir = Tahsilatlar and Anlaşmalar; uygulama kayıtları = its record tabs.

| # | Id | File · tab | Type | Effect | Status |
|---|---|---|---|---|---|
| 1 | `muvekkil.gizliKimlik` | müvekkil · every tab | gizliKimlik | row metadata on rows lacking it | R1 1 (probe) |
| 2 | `muvekkil.pasifNedeni` | müvekkil · MÜVEKKİLLER | sutunEkle | PASİF NEDENİ right of DURUM, `metin` | R1 2 |
| 3 | `muvekkil.iletisimNotu` | müvekkil · MÜVEKKİLLER | sutunEkle | İLETİŞİM NOTU far right, `metin` | R1 3 |
| 4 | `muvekkil.vergiNo` | müvekkil · MÜVEKKİLLER | sutunEkle | VERGİ NO far right, `metin` (text: leading zeros) | R1 4 |
| 5 | `muvekkil.vergiDairesi` | müvekkil · MÜVEKKİLLER | sutunEkle | VERGİ DAİRESİ right of VERGİ NO, `metin` | R1 5 |
| 6 | `muvekkil.yetkili` | müvekkil · MÜVEKKİLLER | sutunEkle | YETKİLİ far right, `metin` | R1 6 |
| 7 | `muvekkil.kaynak` | müvekkil · MÜVEKKİLLER | sutunEkle | KAYNAK far right, `metin` (program) | R1 7 |
| 8 | `muvekkil.farkliKisiler` | müvekkil · MÜVEKKİLLER | sutunEkle | FARKLI KİŞİLER far right, `metin` | eski kod |
| 9 | `muvekkil.koruma` | müvekkil · every tab | korumaKur | warning protection: `<büro> NO`, SON GÜNCELLEME, KAYNAK | R1 8 |
| 10 | `muvekkil.baslikSabit` | müvekkil · every tab | bicim | heading row frozen | R1 9 |
| 11 | `dosya.gizliKimlik` | dosya · every tab | gizliKimlik | row metadata | R1 10 (probe) |
| 12 | `dosya.etiketler` | dosya · every tab | sutunEkle | ETİKETLER far right, `metin` | R1 11 |
| 13 | `dosya.karsiVekil` | dosya · every tab | sutunEkle | KARŞI VEKİL right of KARŞI TARAF (alias İCRA `KARŞI TARAF (BORÇLU)`), `metin` | R1 12 |
| 14 | `dosya.catisma` | dosya · every tab | sutunEkle | ÇATIŞMA KONTROLÜ far right, `metin` | R1 13 |
| 15 | `dosya.kapanisNedeni` | dosya · every tab | sutunEkle | KAPANIŞ NEDENİ right of KAPANIŞ TARİHİ, `metin` | R1 14 |
| 16 | `dosya.bildirimGerekmiyor` | dosya · every tab | sutunEkle | BİLDİRİM GEREKMİYOR far right, `tarih` | eski kod |
| 17 | `dosya.alacak` | dosya · İCRA | sutunEkle | ALACAK TUTARI far right, `para` | KARARLAR (Q-04); already in eski kod |
| 18 | `dosya.davaDegeri` | dosya · DAVALAR | sutunEkle | DAVA DEĞERİ far right, `para`, field `davaDegeri` | KARARLAR (Q-14); new |
| 19 | `dosya.konuIcra` | dosya · İCRA | sutunEkle | KONU far right, `metin` | R1 15 |
| 20 | `dosya.konuArab` | dosya · ARABULUCULUK | sutunEkle | KONU far right, `metin` | R1 16 |
| 21 | `dosya.kaynak` | dosya · every tab | sutunEkle | KAYNAK far right, `metin` (program) | R1 17 |
| 22 | `dosya.durumListe` | dosya · every tab | dogrulamaKur | warning dropdown on DURUM from the tab's DURUM words | R1 18 (words: Onay bekliyor, Y-06) |
| 23 | `dosya.koruma` | dosya · every tab | korumaKur | `<büro> NO`, SON GÜNCELLEME, KAYNAK | R1 19 |
| 24 | `dosya.baslikSabit` | dosya · every tab | bicim | heading row frozen | R1 20 |
| 25 | `durusma.gizliKimlik` | duruşma · every tab | gizliKimlik | row metadata | R1 21 (probe) |
| 26 | `durusma.sonucTuru` | duruşma · every tab | sutunEkle | SONUÇ TÜRÜ far right, `secim` warning dropdown Ertelendi · Ara karar · Karar · Yapılamadı · İptal · Bilirkişi · Tanık · Keşif · Diğer | R1 22 |
| 27 | `durusma.lehe` | duruşma · every tab | sutunEkle | LEHE / ALEYHE far right, warning dropdown Lehe · Kısmen · Aleyhe | R1 23 |
| 28 | `durusma.sekil` | duruşma · every tab | sutunEkle | DURUŞMA ŞEKLİ far right, warning dropdown Fiziki · e-Duruşma | R1 24 |
| 29 | `durusma.onceki` | duruşma · every tab | sutunEkle | ÖNCEKİ DURUŞMA far right, `bag:E` | R1 25 |
| 30 | `durusma.katilan` | duruşma · every tab | sutunEkle | KATILAN far right, warning dropdown from active EKİP names | R1 26 |
| 31 | `durusma.takvimKimligi` | duruşma · every tab | sutunEkle | TAKVİM KİMLİĞİ far right, `metin` (program) | R1 27 |
| 32 | `durusma.sonucTuruDoldur` | duruşma · every tab | geriDoldur | SONUÇ TÜRÜ blanks from SONUÇ by rule `sonucTuru` (ertelendi → Ertelendi, karar → Karar, yapılmadı → Yapılamadı; else blank) | R1 28 |
| 33 | `durusma.koruma` | duruşma · every tab | korumaKur | `<büro> NO`, SON GÜNCELLEME, KAYNAK, TAKVİM KİMLİĞİ | R1 29 |
| 34 | `durusma.baslikSabit` | duruşma · every tab | bicim | heading row frozen | R1 30 |
| 35 | `kayitlar.gizliKimlik` | uygulama kayıtları · every tab | gizliKimlik | row metadata | R1 31 (probe) |
| 36 | `kayitlar.sureKural` | uygulama kayıtları · SÜRELER | sutunEkle | KURAL far right, `metin` | R1 32 |
| 37 | `kayitlar.sureKarsi` | uygulama kayıtları · SÜRELER | sutunEkle | KARŞI TARAF SÜRESİ far right, `evetHayir` | eski kod; **Onay bekliyor** (Y-06) |
| 38 | `kayitlar.sureKaynak` | uygulama kayıtları · SÜRELER | sutunEkle | SÜRE KAYNAĞI far right, strict dropdown uygulama · elle | R1 33 |
| 39 | `kayitlar.sureKim` | uygulama kayıtları · SÜRELER | sutunEkle | KİM far right, `metin` | R1 34 |
| 40 | `kayitlar.sureNeZaman` | uygulama kayıtları · SÜRELER | sutunEkle | NE ZAMAN far right, `tarihSaat` | R1 35 |
| 41 | `kayitlar.sureNeden` | uygulama kayıtları · SÜRELER | sutunEkle | NEDEN far right, `metin` | R1 36 |
| 42 | – | – | – | not carried: Soorgla is removed (Y-09); the column is never added | Y-09 |
| 43 | `kayitlar.sureUyap` | uygulama kayıtları · SÜRELER | sutunEkle | UYAP'A VERİLDİ far right, `metin` | R1 38 |
| 44 | `kayitlar.sureTamamlayan` | uygulama kayıtları · SÜRELER | sutunEkle | TAMAMLAYAN far right, `metin` | R1 39 |
| 45 | `kayitlar.sureTamamlanma` | uygulama kayıtları · SÜRELER | sutunEkle | TAMAMLANMA far right, `tarih` | R1 40 |
| 46 | `kayitlar.gorevBitis` | uygulama kayıtları · GÖREVLER | sutunEkle | BİTİŞ far right, `tarih` | R1 41 |
| 47 | `kayitlar.gorevTur` | uygulama kayıtları · GÖREVLER | sutunEkle | TÜR far right, `metin` (known words Geri dönüş · Dilekçe) | R1 42 |
| 48 | `kayitlar.gorevBelge` | uygulama kayıtları · GÖREVLER | sutunEkle | BELGE far right, `metin` | R1 43 |
| 49 | `kayitlar.tebligatBelge` | uygulama kayıtları · TEBLİGAT | sutunEkle | BELGE far right, `metin` (adopts the existing BELGE column) | R1 44 |
| 50 | `kayitlar.tebligatKontrol` | uygulama kayıtları · TEBLİGAT | sutunEkle | EVRAKTAN KONTROL far right, `metin` | R1 45 |
| 51 | `kayitlar.emsaller` | uygulama kayıtları · EMSALLER | sekmeEkle | tab EMSALLER: `<büro> NO` · DOSYA NO · KÜNYE · BAĞLANTI · LEHE / ALEYHE · NOT · SON GÜNCELLEME | R1 46 |
| 52 | `kayitlar.belgeKayitlari` | uygulama kayıtları · BELGE KAYITLARI | sekmeEkle | tab BELGE KAYITLARI: `<büro> NO` · DOSYA NO · BELGE · DURUM · GÖNDERİM TARİHİ · KANAL · SON GÜNCELLEME | R1 47 |
| 53 | `kayitlar.yazismalar` | uygulama kayıtları · YAZIŞMALAR | sekmeEkle | tab YAZIŞMALAR: `<büro> NO` · TARİH · MÜVEKKİL NO · DOSYA NO · KANAL · KONU · SON GÜNCELLEME | R1 48 |
| 54 | `kayitlar.hatalar` | uygulama kayıtları · HATALAR | sekmeEkle | tab HATALAR: `<büro> NO` · TARİH-SAAT · CİHAZ · SÜRÜM · YER · HATA | R1 49 |
| 55 | `kayitlar.belgeAd` | uygulama kayıtları · BELGE KAYITLARI | sutunEkle | AD right of DOSYA NO, `metin` | eski kod |
| 56 | `kayitlar.belgeTur` | uygulama kayıtları · BELGE KAYITLARI | sutunEkle | TÜR right of AD, `metin` | eski kod |
| 57 | `kayitlar.belgeKim` | uygulama kayıtları · BELGE KAYITLARI | sutunEkle | KİM far right, `metin` | eski kod |
| 58 | `kayitlar.belgeNeZaman` | uygulama kayıtları · BELGE KAYITLARI | sutunEkle | NE ZAMAN right of KİM, `tarihSaat` | eski kod |
| 59 | `kayitlar.yazismaYon` | uygulama kayıtları · YAZIŞMALAR | sutunEkle | YÖN right of TARİH, warning dropdown Giden · Gelen | **önerilen** (K-163); exists in eski kod (old: src/app/156-motor-duzen.js:153) |
| 60 | `kayitlar.yazismaKim` | uygulama kayıtları · YAZIŞMALAR | sutunEkle | KİM far right, `metin` | **önerilen** (K-163); exists in eski kod (old: src/app/156-motor-duzen.js:155) |
| 61 | `kayitlar.koruma` | uygulama kayıtları · every tab | korumaKur | `<büro> NO`, SON GÜNCELLEME, KAYNAK, SÜRE KAYNAĞI (the program-owned ones present) | R1 50 |
| 62 | `kayitlar.baslikSabit` | uygulama kayıtları · every tab | bicim | heading row frozen | R1 51 |
| 63 | `gelir.gizliKimlik` | gelir · every tab | gizliKimlik | row metadata | R1 52 (probe) |
| 64 | `gelir.makbuz` | gelir · Tahsilatlar | sutunEkle | MAKBUZ far right, `metin` | R1 53 |
| 65 | `gelir.tahsilatNot` | gelir · Tahsilatlar | sutunEkle | NOT far right, `metin` | R1 54 |
| 66 | `gelir.anlasmaNo` | gelir · Tahsilatlar | sutunEkle | ANLAŞMA NO far right, `bag:A` | R1 55 |
| 67 | `gelir.taksitNo` | gelir · Tahsilatlar | sutunEkle | TAKSİT NO right of ANLAŞMA NO, `sayi` | R1 56 |
| 68 | `gelir.dovizBrut` | gelir · Tahsilatlar | sutunEkle | DÖVİZ BRÜT right of DÖVİZ TUTARI, `para` (`gelirPara`) | R1 57 |
| 69 | `gelir.anlasmaNot` | gelir · Anlaşmalar | sutunEkle | NOT far right, `metin` | R1 58 |
| 70 | `gelir.sozlesme` | gelir · Anlaşmalar | sutunEkle | SÖZLEŞME far right, `metin` (Drive link) | R1 59 |
| 71 | `gelir.sozlesmeTarihi` | gelir · Anlaşmalar | sutunEkle | SÖZLEŞME TARİHİ right of SÖZLEŞME, `tarih` | R1 60 |
| 72 | `gelir.esmmGunu` | gelir · Anlaşmalar | sutunEkle | e-SMM GÜNÜ far right, `metin` | R1 61 |
| 73 | `gelir.taksitler` | gelir · TAKSİTLER | sekmeEkle | tab TAKSİTLER: ANLAŞMA NO · TAKSİT NO · VADE · TUTAR · DURUM · TAHSİLAT NO (VADE `tarih`, TUTAR `para`) | R1 62 (file: Açık sorular 12) |
| 74 | `gelir.koruma` | gelir · every tab | korumaKur | `<büro> NO`, SON GÜNCELLEME, KAYNAK | R1 63 |
| 75 | `gelir.baslikSabit` | gelir · every tab | bicim | heading row frozen | R1 64 |
| 76 | `baglanti.ekipGelirKisaltmasi` | bağlantı dosyası · EKİP | sutunEkle | GELİR KISALTMASI right of KISA AD, `metin` | **önerilen** (K-076) |
| 77 | `baglanti.ekipPinOzeti` | bağlantı dosyası · EKİP | sutunEkle | PIN ÖZETİ far right, `metin`, warning protection | **önerilen** (Q-03; today the first PIN write makes it) |
| 78 | `baglanti.ayarlar` | bağlantı dosyası · AYARLAR | sekmeEkle | tab AYARLAR with ANAHTAR · DEĞER (both `@`) when missing | **önerilen** (K-074; today the first setting write makes it) |
| 79 | `baglanti.ekipFotograf` | bağlantı dosyası · EKİP | sutunEkle | FOTOĞRAF far right, `metin` (optional column: the person's own photo) | **önerilen** (owner 26.11.2026) |

Totals: 64 R1 steps, 9 eski kod steps (8, 16, 37, 55–58; 17 is also KARARLAR), 1 new KARARLAR step (18), 5 önerilen
(59, 60, 76–78) — 78 in all. The old engine's list is these minus 18 and 76–78 (74 steps).

The bağlantı dosyası steps (76–78) need the run to treat the bağlantı dosyası as a file with its own `kcd-duzen`;
the old run touched only the bound data files (old: docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:166-168).

### 10.4 Back-fill from AYRINTI

No step back-fills a new uygulama kayıtları column from AYRINTI yet (old: docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:255,
273-275). Proposed (önerilen, after the owner's yes): one `geriDoldur` step per moved key, rule "copy the AYRINTI key into
the blank column cell", then the key is no longer written (§7).

### 10.5 Not format steps

The Masraf ledger conversion (client tabs → MASRAF DEFTERİ, MUTABAKAT, MÜVEKKİL BAKİYELERİ, MÜVEKKİL EKSTRESİ, plus
MAKBUZ and AVUKATA ÖDENDİ in the ledger) is a separate one-time tool with its own marks and its own confirm
(K-108, R1-TABLO-DUZENI Part B, PLAN Phase 3 item 6); `masraf.md` owns it.

## 11. Not in the sheets (MIMARI §8, KARARLAR Y-04)

Browser storage (`kcd2:`): the bağlantı dosyası pointer, device preferences, the chosen profile, the device id.
App database, keyed by device id: the waiting list, device presence, leases for background jobs, the follow-up dirty
set. None of these is described as a sheet anywhere in the contract; no copy of records is stored outside the sheets.
Chats, drafts, the Agent's cache and document selections are not in the sheets either (R1-ALAN-HEDEF §8).

## Açık sorular

1. **Masraf per year.** K-073 says the bağlantı dosyası "loses the per-year Masraf entries", but the old reader still
   requires a `masraf:<yyyy>` TABLOLAR row and refuses without one (old: src/app/137-baglanti-kur.js:76-95). Which
   form does the rebuild bind: one Masraf file, or one row per year?
2. **E and T are shared across files.** "max" for `E` must see DURUŞMALAR, every BİTEN tab and SÜRELER; for `T`, TEBLİGAT
   and the Gelir Tahsilatlar tab. A device that has not read one of those files could hand out a number taken there
   (the device tag keeps the full string unique, but the numeric part repeats). Accept, or split the series (needs an
   owner decision; Q-77 kept `E`)?
3. **The M / D numbering lease.** MIMARI §5 requires a file lease for M and D numbers; MIMARI §8 lists only "leases for
   background jobs" in the app database. The contract assumes the numbering lease lives there too; MIMARI §8 should say
   so.
4. **Retired numbers.** The rule "a number in SİLİNENLER is never given again" needs every SİLİNENLER tab read at connect
   (one extra read per file). Keep (old: src/app/154-motor-yazma.js:1202-1231), or rely on NUMARALAR?
5. **Device tag source.** The old tag hashes the old app's device id; the rebuild's device id (browser storage) gives
   new tags. Old rows keep their tags; confirm that a device's tag may change at cutover.
6. **SİLİNENLER restore by position.** Columns H… carry no headings; a restore after the office reordered the source tab
   would put values under the wrong headings. Proposed: one more column after ÖZET, `BAŞLIKLAR` (`json`, the source
   headings in order), and restore by heading. Needs a decision before the first write.
7. **Wrong locale: tab or file read-only.** MIMARI §6 says a wrong locale makes "that tab" read-only; locale and time zone
   are properties of the whole spreadsheet, so the contract makes the whole file read-only. MIMARI §6 should say "file".
8. **Rounding.** The old reader rounds amounts to two decimals (old: src/app/130-tablo-tanim.js:355); MIMARI §5 refuses more
   than two decimals. The contract follows MIMARI: such a cell is unparsable (inbox item). Office cells computed by
   formula (KDV, stopaj) may carry more decimals in their effective value — confirm that `formul` amount columns are
   rounded for display only and never become a planned `once` value.
9. **`coklu` separator.** The vocabulary says `+`; the old code writes list fields as `a; b` (old:
   src/app/130-tablo-tanim.js:480-482) and dosya ETİKETLER as `a, b`, while BÜRO uses `+`. Each `coklu` column must state
   its separator, or the office's existing cells must be converted by a format step.
10. **AYRINTI cut.** The old writer silently replaces long values with `…(kısaltıldı)`. The contract proposes refusing the
    write instead (no silent loss). Confirm.
11. **Duplicate heading scope.** Old: only the duplicated field is frozen (old: src/app/130-tablo-okuma.js:72-75); MIMARI §6:
    the tab is read-only. The contract follows MIMARI.
12. **TAKSİTLER's file.** K-082 puts TAKSİTLER in the app-records file; the old engine and R1 step 62 put it in the Gelir file
    (old: src/app/156-motor-duzen.js:182). Amounts are `gelirPara`, and Gelir never goes into an office-wide file (D-20
    as cited in old: src/app/136-tablo-kayitlar.js:411), so the contract keeps it in Gelir; K-082 should be corrected.
13. **YAZIŞMALAR YÖN / KİM.** KARARLAR "Still to check" says they have no format step; the old engine has both
    (old: src/app/156-motor-duzen.js:153-155). Listed here as önerilen 59–60 for adoption.
14. **Hidden row id steps.** The five `gizliKimlik` steps exist only if the Phase 0 probe proves row metadata survives
    (Y-02). If it does not, they are dropped from the list (their ids stay reserved).
