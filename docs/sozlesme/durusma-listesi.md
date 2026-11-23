# DURUŞMA LİSTESİ — data contract

**Purpose.** The office's hearing list. One hearing is one row. Upcoming hearings are in `DURUŞMALAR`; past hearings
are moved each morning to `BİTEN <yıl>`. Lawyers type here by hand (new hearings, postponements, results). The
program reads every tab, writes cells through plans (MIMARI §4), and keeps Google Calendar in step through the
follow-up reconciler (MIMARI §7).

**Spreadsheet.** One file **shared by all büros**. `OFİS` says whose hearing it is. Arabuluculuk meetings are **not**
in this list.

**Tabs.** `DURUŞMALAR` and `BİTEN {yil}` (one per year, e.g. `BİTEN 2026`), both kind `liste`, plus `SİLİNENLER`
(same template as in OFİS DOSYA LİSTESİ §6; there its kayıt-no column holds `E-` numbers). A tab whose normalised title
is `BİTEN yyyy` is bound by rule when it appears. Any other unknown tab raises one inbox item and is neither read nor
written.

**Whole-file rules** (same as OFİS DOSYA LİSTESİ):
- Locale `tr_TR` and time zone `Europe/Istanbul`, else the file is read-only.
- Header row 1. Merged title rows are skipped; vertical merges are read from the top-left cell and never written.
- Columns are found by heading plus aliases. Unknown columns are kept and never written. Formula cells are read-only.
- There is no `AYRINTI` column.

**Legend.** *Required* `Evet`: the heading must be present or the tab is read-only, and a row without a value is an
integrity item. `Hayır`: optional, its fields unavailable (`sutun_yok`) when missing. *(step)* = added by a format step.

---

## 1. Shared by both tabs (`sema/durusma-ortak`)

### 1.1 Kayıt no

| Item | Rule |
|---|---|
| Heading | The office's kayıt-no heading `<ana büro kodu> NO` (same as in the other files; fallback `KAYIT NO`). |
| Scheme | `E-` + 4+ digit counter + `-` + device tag, e.g. `E-0007-k3a`. The device tag is a letter plus two base-36 characters. The `E-` counter is **shared with SÜRELER** (the same prefix). Numbering takes the max over the office high-water mark, both tabs, every record in the session and numbers held by waiting items, plus 1. |
| Matching | Case-insensitive (the old adapter wrote upper-case tags, the old engine lower-case). |
| Stability | The number never changes when the hearing is postponed. Only the date cells change. |
| Row metadata | Not relied on (Y-02). Step `durusma.gizliKimlik` writes it only as tamper evidence, if the probe passes. |

### 1.2 Where rows go (K-134)

- A new upcoming hearing is **inserted** in `DURUŞMALAR`, directly after the last row that has a kayıt no, inheriting
  the format of the row above. It is never appended blindly. It is read back and its number confirmed unique.
- A hearing entered after the fact (dated before today) goes to `BİTEN <year of its date>` at the same K-134 position
  when that tab exists. Otherwise it goes to `DURUŞMALAR` and the next morning move takes it.
- **Morning move** (first run of each day): rows of `DURUŞMALAR` dated before today move to `BİTEN <year>` (section 3.2).
- The program never sorts a tab. The office may sort by hand.
- Who creates rows: the program (Duruşma ekle, postponement of a held hearing, a date typed in DAVALAR ›
  `DURUŞMA TARİHİ`) and the office (typed rows → inbox, 1.5).

### 1.3 Columns

Order in a new file: `TARİH`, `GÜN`, `SAAT`, `DAVACI`, `DAVALI`, `MAHKEME`, `DOSYA NO`, `DAVA KONUSU`, `OFİS`, `NOT`,
`SONUÇ`, then the app block `<büro> NO`, `DOSYA <büro> NO`, `SON GÜNCELLEME`, `KAYNAK`, then the step columns.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `TARİH` | — | `tarih` | Evet | ikisi | - | Hearing date. A time typed into this cell is ignored; the time goes in `SAAT`. Plausibility rules in 1.5. |
| `GÜN` | — | `turetilmis` | Hayır | ikisi | - | Day name of `TARİH`: `Pazartesi` … `Pazar`. Short forms read as the same word: `Paz`, `Pzr`, `Pzt`, `Pts`, `Sal`, `Çar`, `Çrş`, `Per`, `Prş`, `Cum`, `Cmt`, `Cts`. The program writes the full name when the row is created, when `TARİH` changes (unless the office typed a `GÜN` in the same edit), and when the cell is blank. A word the office typed is kept and never corrected. Never compared. |
| `SAAT` | — | `saat` | Hayır | ikisi | - | `HH:MM`. Read from a time value (day fraction) or text `10:30`, `10.30`, `10:30:00`; hour ≤ 23, minute ≤ 59. |
| `DAVACI` | — | `metin` | Hayır | ikisi | ad | Filled when the hearing is created, from its dosya: the client on the dosya's side (davalı if the client is the defendant) and `KARŞI TARAF` on the other. Updated for **future** hearings when the dosya's parties change; past rows are never rewritten (R1-ALAN-HEDEF §2 [R]). A value the office typed stays. |
| `DAVALI` | — | `metin` | Hayır | ikisi | ad | As `DAVACI`. |
| `MAHKEME` | — | `metin` | Evet | ikisi | - | Filled from the dosya's authority when the hearing is created, and updated for future hearings when the dosya's court changes. If it differs from the dosya's court, an inbox proposal asks "dosya başka mahkemeye mi geçti?". The dosya is never changed from here. |
| `DOSYA NO` | `ESAS NO`, `ESAS` | `metin` (esas rule) | Evet | ikisi | - | The office's label of the case number, filled from the dosya's `ESAS NO` when the hearing is created. Written as text. Esas rule: OFİS DOSYA LİSTESİ §1.6. |
| `DAVA KONUSU` | `KONU` | `metin` | Hayır | ikisi | serbest | Filled from the dosya's subject when the hearing is created. |
| `OFİS` | — | `metin` | Hayır | ikisi | - | The office's own words: büro code(s), a team member, `CMK`, `KEŞİF`. Read as whole words: büro codes from the profile; a team member by code, full name, or first name of 3+ letters; `CMK`; `KEŞİF`. A word that matches none of these is kept as text. On a new row the program writes the dosya's büro codes, joined with `-` for a joint dosya (Açık sorular 3). |
| `NOT` | `NOTLAR`, `AÇIKLAMA` | `metin` | Hayır | ikisi | serbest | |
| `SONUÇ` | — | `metin` | Hayır | ikisi | serbest | The result sentence, kept exactly as typed. The program writes `<tür etiketi> — <özet>`. Labels: `Ertelendi / ara karar verildi` · `Karar verildi (hüküm)` · `Bilirkişiye gönderildi` · `Tanık dinlendi` · `Keşif yapıldı` · `Duruşma yapılmadı (mazeret, tebligat eksik vb.)` · `Diğer`. Reading: if the text starts with a label (Turkish fold), that is its kind and the rest after `—`, `-`, `:` or `·` is the summary; otherwise the kind is `Diğer` and the whole text is the summary. |
| `<büro> NO` | `KAYIT NO` | `kayitNo` | Evet | program | - | 1.1. A hand edit raises an inbox item. Warning-protected. |
| `DOSYA <büro> NO` | — | `bag:D` | Hayır | program | - | The hearing's dosya. A value typed on a new row is used to find the dosya (1.5). A hand change on a known row raises an inbox item. When dosyalar are merged, the hearings of the absorbed dosya are re-pointed to the survivor. |
| `SON GÜNCELLEME` | — | `damga` | Hayır | program | ad | `dd.mm.yyyy HH:MM · <profil kısa adı>`. Never compared. Warning-protected. |
| `KAYNAK` | — | `secim` | Hayır | program | - | `uygulama` · `tablo` (typed in this sheet) · `dosya listesi` (from a date typed in DAVALAR). Written once. A hand edit is written back. Warning-protected. |
| `SONUÇ TÜRÜ` *(step `durusma.sonucTuru`)* | — | `secim` | Hayır | ikisi | - | `Ertelendi` · `Ara karar` · `Karar` · `Yapılamadı` · `İptal` · `Bilirkişi` · `Tanık` · `Keşif` · `Diğer`. A warning dropdown: an unknown word is kept and raises an inbox item. When blank, it follows `SONUÇ`: Ertelendi / Karar / Yapılamadı when the sentence names one of these. |
| `LEHE / ALEYHE` *(step `durusma.lehe`)* | — | `secim` | Hayır | ikisi | - | `Lehe` · `Kısmen` · `Aleyhe`. Only for a `Karar`. |
| `DURUŞMA ŞEKLİ` *(step `durusma.sekil`)* | — | `secim` | Hayır | ikisi | - | `Fiziki` · `e-Duruşma`. |
| `ÖNCEKİ DURUŞMA` *(step `durusma.onceki`)* | — | `bag:E` | Hayır | ikisi | - | Kayıt no of the hearing this one follows (the postponement chain). The program writes it when a held hearing gets a new date. |
| `KATILAN` *(step `durusma.katilan`)* | — | `metin` | Hayır | ikisi | - | The team member who attends. Warning dropdown of EKİP names. Defaults to the dosya's responsible lawyer. `OFİS` stays the office's own text. |
| `TAKVİM KİMLİĞİ` *(step `durusma.takvimKimligi`)* | — | `metin` | Hayır | program | - | Google Calendar event id. Written back by the follow-up reconciler after it creates the event (MIMARI §7). The reconciler finds an existing event by this id or by its `KCD-ID` marker. A hand edit is written back. Warning-protected. |

### 1.4 Value rules

- Empty cells, placeholders, `tarih`, esas: OFİS DOSYA LİSTESİ §1.6.
- `TARİH` + `SAAT` together are the hearing time. They are **not** part of any matching key, because a postponement
  is a date edit in the same row.
- Duplicate-detection key (not identity): dosya + date + time. The old content key was the esas number only, so that
  a postponed row is not seen as a new row.
- `SONUÇ` is compared as typed text. `SONUÇ TÜRÜ` is compared by its word.

### 1.5 Integrity rules

| Condition | Effect |
|---|---|
| Wrong locale or time zone; duplicate heading; kayıt-no, `TARİH`, `MAHKEME` or `DOSYA NO` heading missing | Tab (or file, for locale) read-only (MIMARI §6). |
| The same kayıt no twice, in one tab or across `DURUŞMALAR` and a `BİTEN` tab | Those rows are read-only, plus an inbox item (MIMARI §5). The same id in both tabs after a broken morning move shows "hangisi kalsın?". |
| A row typed by hand without a kayıt no | Inbox item "Numara ver" (MIMARI §5). Before numbering, its dosya must be certain: `DOSYA <büro> NO` typed, or `MAHKEME` + `DOSYA NO` matching exactly one non-arabuluculuk dosya. An esas number alone is never certain (it only lists candidates). If the dosya is not found: "yeni dosya açın, bir dosya seçin ya da yok sayın". |
| `TARİH` cannot be read on a typed row | Inbox item. No hearing is created. |
| Implausible date or time: weekend, year > current + 1 or < current − 3, hour outside 07–20 | Not applied (neither as a new hearing nor as a move). Inbox item "Uygula / Yok say". |
| Same dosya, date and time as an existing hearing | Not created (K-153; Q-17 covers only dosya / müvekkil — Açık sorular 5). |
| Date or time changed by hand on a row whose hearing is today or earlier, or has a result | The held hearing is never moved. The row's new date becomes a **new** hearing (new kayıt no written into that row, `ÖNCEKİ DURUŞMA` = old number, result cleared), and the old hearing gets its own row again. Applies too when a typed row replaces a deleted row with an earlier date. |
| Date changed by hand on a future hearing without a result | The same hearing is postponed. `GÜN` follows the date and the calendar event is updated. |
| Both the program and the sheet changed `TARİH` / `SAAT` since the last read | Per-cell conflict (MIMARI §4). |
| More than 15 rows (or more than 20 % of a tab of 20+ rows) changed at once | The change is held whole for a person. None of the hearing rules act on that tab. |
| A known row vanished | The record is never deleted. Future hearing: inbox "iptal mi, ertelendi mi?", and the calendar is unchanged until it is decided. Past hearing: noted only. |
| A future hearing's row moved by hand to a `BİTEN` tab | Inbox "iptal mi?"; that row is not written until it is decided. A past hearing moved to `BİTEN`, or a row moved from `BİTEN` back to `DURUŞMALAR`: accepted. |
| A row with a kayıt no that belongs to a cancelled hearing (copied back from `SİLİNENLER`) | Inbox item "geri al?". No second record. |
| Cancel ("İptal") or wrong entry ("Yanlış giriş") | The row goes to `SİLİNENLER` with that `NEDEN`, in one batch. The program's own calendar event is removed by the reconciler; a person's event never is. |

---

## 2. DURUŞMALAR (`sema/durusma-durusmalar`)

### 2.1 Summary

| Item | Value |
|---|---|
| Tab title | `DURUŞMALAR` (normalised match) |
| Tab kind | `liste` |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | `<büro> NO`, `E-…-<cihaz>` scheme (1.1) |
| Holds | Hearings dated today or later that are not cancelled, plus past ones not moved yet |
| New rows | Inserted after the last numbered row (1.2) |
| Created by | Program; office typing → inbox |

### 2.2 Columns
All columns of 1.3.

### 2.3 Value rules / 2.4 Integrity rules
1.4 and 1.5. The file cannot be bound without a `DURUŞMALAR` tab.

### 2.5 Format steps touching this tab
`durusma.gizliKimlik` (21) hidden row id · `durusma.sonucTuru` (22) `SONUÇ TÜRÜ` with warning dropdown · `durusma.lehe`
(23) `LEHE / ALEYHE` · `durusma.sekil` (24) `DURUŞMA ŞEKLİ` · `durusma.onceki` (25) `ÖNCEKİ DURUŞMA` · `durusma.katilan`
(26) `KATILAN`, dropdown from EKİP · `durusma.takvimKimligi` (27) `TAKVİM KİMLİĞİ` · `durusma.sonucTuruDoldur` (28)
fills blank `SONUÇ TÜRÜ` from `SONUÇ` when the sentence clearly says ertelendi, karar or yapılamadı ·
`durusma.koruma` (29) warning protection on kayıt no, `SON GÜNCELLEME`, `KAYNAK`, `TAKVİM KİMLİĞİ` ·
`durusma.baslikSabit` (30) header row frozen.

### 2.6 Sources
K-101, K-134, K-153. old: `src/app/132-tablo-durusma.js:1-21` (file shape), `:26-48` (headings), `:410-418` (what the
tab holds), `:439-457` (binding).

---

## 3. BİTEN {yil} (`sema/durusma-biten`)

### 3.1 Summary

| Item | Value |
|---|---|
| Tab title pattern | `BİTEN {yil}`, four-digit year (normalised match on `BITEN yyyy`) |
| Tab kind | `liste` (rows are still written: results entered after the move, corrections) — Açık sorular 2 |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | `<büro> NO`, `E-` scheme |
| Holds | Hearings of year `{yil}` dated before today, not cancelled |
| New rows | The morning move appends at the end, sorted by date and time; a single past hearing is inserted at the K-134 position. The tab is never re-sorted. |
| Created by | Program (morning move, after-the-fact entries) |

### 3.2 Morning move and the year tab

- **Year tab creation.** Done once, under a lease, by whichever device needs it first. The program copies
  `DURUŞMALAR` row 1 (the office's own columns included; the default headings if that row has no `TARİH`), freezes
  row 1 and sizes the tab to 1000 rows × max(26, headings) columns. Title: `BİTEN {yil}`. If another device was faster,
  the existing tab is bound. A tab is never deleted (K-137).
- **The move.** Once per day:
  - Which rows: `DURUŞMALAR` rows whose kayıt no resolves, whose `TARİH` cell still equals the record's date, and
    that are dated before today.
  - One atomic batch per year: append in `BİTEN {yil}` + delete from `DURUŞMALAR`. At most 20 rows per batch; the rest
    go the next morning.
  - Cells are copied by heading (formulas as their values) with their number formats.
  - Read-back: each moved number is in `BİTEN` exactly once, gone from `DURUŞMALAR`, and every other row of
    `DURUŞMALAR` is still there. On a mismatch, writing to the file stops and an inbox item is raised.
- A row whose number is already in `BİTEN` is not moved (inbox). A row with a value in a column `BİTEN` lacks is not
  moved (inbox "sütunu BİTEN sekmesine de ekleyin"), so no value is lost.
- In this pass the morning move is the only writer that bypasses K-134 placement (Açık sorular 1).

### 3.3 Columns
All columns of 1.3. The office's extra columns copied from `DURUŞMALAR` are kept as unknown columns.

### 3.4 Value rules / 3.5 Integrity rules
1.4 and 1.5. In addition, a row in `BİTEN {yil}` whose `TARİH` is not in year `{yil}`, or is today or later, raises an
inbox item. The program does not move it back by rule.

### 3.6 Format steps touching this tab
Steps 21–30, as for `DURUŞMALAR`. Each `BİTEN` tab is its own unit (`<step>@BITEN_{yil}`). A new year's tab copies the
headings of `DURUŞMALAR`, so the column steps are usually only recorded ("zaten var").

### 3.7 Sources
K-137; old design D-29 Q4 (move each morning), Q13 (cancel → `SİLİNENLER` "İptal"). old:
`src/app/132-tablo-durusma.js:419-426` (what the tab holds), `:895-988` (year tab), `:991-1020` (new tabs),
`:1021-1221` (morning move), `:662-672` (rows moved by hand); `docs/tasarim/R1-MOTOR.md:804-806` (year tab not yet
created by the R1 engine).

---

## 4. Sources (file level)

K-019, K-101, K-134, K-137, K-153; KARARLAR Y-02, Y-05. old: `src/app/132-tablo-durusma.js:49-68` (GÜN),
`:83-114` (what is a hearing in this list, plausibility), `:116-143` (SONUÇ), `:145-202` (OFİS), `:204-254` (DAVALAR
mirror), `:257-348` (columns), `:349-366` (content key), `:460-543` (fill from dosya, numbering), `:545-568` (finding the
dosya of a typed row), `:618-672` (typed, vanished and moved rows), `:697-883` (date edits, B-3), `:1224-1306` (after
moves: GÜN, calendar, court difference), `:1517-1571` (postpone), `:1600-1716` (cancel), `:1753-1797` (merge, typed
mirror request); `src/app/005-0-65-0-review-c-7-drawing-only-what-changed.js:2889-2897` (result labels);
`src/app/154-motor-yazma.js:64-80` (`E` shared by hearings and süreler), `:1240-1263`; `src/app/156-motor-duzen.js:82-101`;
`docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:121-130`; `docs/tasarim/R1-ALAN-HEDEF.md:28-37`;
`docs/denetim/TAMLIK.md:1686-1706` (B2).

---

## Açık sorular

1. **Morning move vs K-134.** K-134 forbids blind appends: rows go after the last numbered row. The morning move
   appends at the end of `BİTEN` (old: `src/app/132-tablo-durusma.js:1150-1163`), and `SİLİNENLER` is appended too
   (old: `src/app/130-tablo-yazma.js:1039-1088`). Is the end of a log-like tab an accepted K-134 position, or should
   the move insert after the last numbered row of `BİTEN`? Note also that the move is a two-tab batch (append + delete);
   MIMARI §3 has no `Adim` for "move a row between tabs".
2. **Is `BİTEN {yil}` an `arsiv`?** MIMARI §2 lists dynamic tab names (`BİTEN {yil}`) but no tab kind. The program still
   writes `BİTEN` rows (results entered the next day, corrections), so it is classed `liste` here. Should it become
   read-only (`arsiv`) after some age, e.g. previous years?
3. **Joint büro in `OFİS`.** The old adapter writes a joint dosya's büros as `A-B` (old:
   `src/app/132-tablo-durusma.js:190-202`); the dosya list's `BÜRO` writes `A+B` (old: `src/app/131-tablo-dosya.js:76-82`).
   `OFİS` is free text, so both read back. Which joiner should the new program write?
4. **Filling `DAVACI` / `DAVALI` / `MAHKEME`.** The old adapter fills them once and never later (old:
   `src/app/132-tablo-durusma.js:475-500`). R1-ALAN-HEDEF §2 [R] refreshes them for future hearings when the dosya
   changes. This contract follows the later [R] decision. Confirm, and say how an office-typed value is told apart from
   an old program value (e.g. only rewrite a cell that still equals the previous dosya value).
5. **Duplicate hearings.** K-153 refuses a second hearing with the same dosya, date and time; Q-17 overrides K-153 only
   for dosya and müvekkil (KARARLAR "Duplicate dosya / müvekkil"). Are hearing duplicates still refused outright?
6. **`E-` prefix shared with SÜRELER.** Hearings and süreler draw from one `E-` counter (old:
   `src/app/154-motor-yazma.js:67-68`). Keep it shared, or give hearings their own prefix? Changing it later would
   leave two numbering schemes in the office's sheets.
7. **Kayıt-no case.** Old hearing numbers exist in both cases (`E-0007-K3A` from the old adapter,
   `src/app/132-tablo-durusma.js:501-504`, and lower-case tags from the old engine, `src/app/110-kimlik-cekirdek.js:958-972`).
   This contract matches case-insensitively and writes lower-case tags. Is a one-time normalisation wanted?
8. **`SONUÇ` written form.** With `SONUÇ TÜRÜ` present, should the program still prefix `SONUÇ` with the long kind
   label (`Ertelendi / ara karar verildi — …`), or write only the summary sentence? The labels also differ from the
   `SONUÇ TÜRÜ` words (`Ara karar` is its own word there, but part of `Ertelendi` in the old labels).
9. **Year tab with the R1 engine.** The old engine reported "eksik" when the new year's tab was not bound, and could
   not create it (old: `docs/tasarim/R1-MOTOR.md:804-806`). The year-tab creation in 3.2 is taken from the older
   adapter. MIMARI §6 format steps "never delete" but say nothing about creating dynamic tabs at run time: is year-tab
   creation a format step, or an ordinary plan (`Adim` "ekleSekme")?
10. **Date edits need the previous value.** Telling "the office postponed a future hearing" from "the office typed a
    new date over a held hearing" (1.5), and noticing a vanished row, needs the hearing's previous date. The old engine
    used a stored "last agreed" copy (old: `src/app/132-tablo-durusma.js:697-760`). MIMARI §8 stores none. Within one
    session the in-memory store has it; across sessions the new program needs another source, e.g. the calendar event
    found by `TAKVİM KİMLİĞİ`. See MÜVEKKİL LİSTESİ question 2.
