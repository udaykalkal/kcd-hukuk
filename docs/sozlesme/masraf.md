# Masraf dosyası — MASRAF DEFTERİ

Data contract for the Masraf spreadsheet file (task 0.1). One section per tab; each section maps onto one `sema/`
file. `docs/MIMARI.md` wins, then `docs/KARARLAR.md`, then the Q answers, then the K decisions. The shared rules of
`genel.md` apply (kayıt no, SON GÜNCELLEME, SİLİNENLER, per-type read/write, heading matching, metadata, format-step
mechanics); "Required" uses `evet` / `-`. Old code is evidence only, cited as `old: <path>:<lines>` (repository
`~/Documents/KCD Hukuk 1.0`).

## File-wide rules

| Rule | Contract |
|---|---|
| Binding | TABLOLAR role `masraf:<yyyy>` (one file or one per year: `genel.md` Açık sorular 1). The ledger is ONE tab for all clients and all years (K-104), so exactly one bound Masraf file holds it (Açık sorular 1). |
| Locale | `tr_TR` / `Europe/Istanbul`, else the file is read-only (`genel.md` §6.1). Every formula in this file uses `;` (no `QUERY`, no array formulas). |
| Tabs and kinds | `MASRAF DEFTERİ` (`defter`) · `MÜVEKKİL BAKİYELERİ`, `MÜVEKKİL EKSTRESİ`, `MUTABAKAT` (read-only formula tabs, see Açık sorular 2) · old per-client and group tabs (`arsiv`, source of the conversion only) · `SİLİNENLER` (`arsiv`, the old tabs' removal log; the ledger never writes to it, K-107) |
| Finding tabs | By the sheet mark `kcd-masraf` `{"rol": "defter" \| "bakiyeler" \| "ekstre" \| "mutabakat" \| "kopya" \| "arsiv", …}`; an unmarked tab with the exact title (folded) is adopted for the first four. The spreadsheet mark `kcd-masraf-bicim` = `defter` says the conversion is complete (`genel.md` §9; old: `src/app/158-motor-masraf-defter.js:64-104`). |
| Kayıt no | Heading `{büro} NO` (`genel.md` §3); prefix `X`, device-tagged (`X-0124-k7z`); older numbers of other forms kept as they are (`genel.md` §2.1). |
| Privacy | Masraf amounts are NOT `gelirPara` (K-167 covers Gelir only); they are `-`. Names (`MÜVEKKİL`, `SORUMLU`, the tab titles in `KAYNAK SEKME` / MUTABAKAT `SEKME`, which are client names) are `ad`; free text is `serbest`. |
| Formulas | The program writes no formula in ledger rows (K-105). Formulas exist only in the helper tabs and in the archive tabs' BAKİYE column. Formula cells are never compared for conflicts (MIMARI §4). |

### Money cells (`para`)

- **Cell form**: a number in lira, format `#,##0.00`.
- **Read**: effective number `n` → `k = round(n × 100)`, accepted iff `|n × 100 − k| ≤ 1e-6`, else refused
  (`kurus_fazla`, the field unreadable, never rounded: K-164/165, MIMARI §5). Text amounts are parsed but *not
  trusted* (`genel.md` §6.2) and are never counted in any program sum, because the sheet's `SUMIFS` ignore them
  and the program's balance must equal the sheet's. Boolean / error → unreadable. Empty = no amount.
- **Write**: `k / 100` with `#,##0.00`.
- **Sums**: Kurus only; equality to the kuruş, no tolerance.
- **Old engine floats (not repeated)**: the ledger reader rounds sheet numbers to two decimals silently
  (old: `src/app/158-motor-masraf-defter.js:253`); conversion and balance checks convert with an unchecked
  `Math.round(v × 100)` (old: `src/app/157-motor-masraf-donusum.js:109`, `src/app/158-motor-masraf-defter.js:56`), so
  a sub-kuruş source amount passed the Kurus check while MUTABAKAT's `ROUND(…;2)` hid it; the sheet-side differences
  are `ROUND(…;2)` of lira floats (old: `src/app/157-motor-masraf-donusum.js:1110-1113`), kept only as the sheet's
  own display.

---

## MASRAF DEFTERİ

### Summary

| Item | Value |
|---|---|
| Tab | `MASRAF DEFTERİ` (mark `kcd-masraf` `{rol: "defter"}`) |
| Kind | `defter` (removal mode `durum`: DURUM `Silindi`, the row stays, no SİLİNENLER copy — K-107) |
| Header row / first data row | 1 / 2 |
| Kayıt-no column / prefix | `{büro} NO`, column A / `X` |
| New rows | inserted right after the last row with a kayıt no (K-134). The old writer used `appendCells` (old: `src/app/158-motor-masraf-defter.js:168`): not adopted |
| Who creates rows | `program` (masraf form, the conversion tool); `ofis` may type rows → "Numara ver" (MIMARI §5) |
| Order | ledger order = insertion order; never sorted by the program (MÜVEKKİL EKSTRESİ depends on it) |

### Columns (K-105; created by the conversion tool in this order)

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `{büro} NO` | `KAYIT NO` | `kayitNo` | evet | program | - | `X-nnnn-tag`, or an older number kept by the conversion. |
| TARİH | – | `tarih` | evet | ikisi | - | |
| MÜVEKKİL NO | – | `bag:M` | evet | ikisi | - | `YOK` (synonym `MÜVEKKİL DEĞİL`) = a line of no client. Empty → `veri` item `muvekkil_no_yok`, never guessed from the name (K-107). |
| MÜVEKKİL | – | `metin` | - | ikisi | `ad` | Written from the müvekkil list for MÜVEKKİL NO on program rows; a copied name is kept. |
| DOSYA NO | – | `bag:D` | - | ikisi | - | Must belong to MÜVEKKİL NO, else `veri`. |
| NEVİ | – | `metin` | - | ikisi | - | Office word (Harç, Tebligat, Bilirkişi, Avans, DEVİR …). |
| AÇIKLAMA | – | `metin` | - | ikisi | `serbest` | |
| GELİR | – | `para` | - | ikisi | - | Money received (avans). |
| GİDER | – | `para` | - | ikisi | - | Money spent. |
| ÖDEYEN | – | `secim` | - | ikisi | `ad` | `Büro` · `Müvekkil` · each BÜROLAR code other than the ana büro · `{EKİP AD} (şahsen)` per EKİP member. Folded comparison; another word is kept as text and reported. |
| AVUKATA ÖDENDİ | – | `tarih` | - | ikisi | - | Right of ÖDEYEN (K-106): when ÖDEYEN is a lawyer, the day that lawyer was paid; empty = "avukata ödenecek". Never filled by the conversion. |
| TAHSİL EDİLECEK | `TAHSİL` | `secim` | - | ikisi | - | `Müvekkil` · the other büro codes · `Karşı taraf` · `Büro üstlenir`. |
| YARGILAMA GİDERİ | – | `evetHayir` | - | ikisi | - | `Evet` / `Hayır`; blank = not stated. |
| BELGE DURUMU | – | `metin` | - | ikisi | - | |
| MAKBUZ | – | `metin` | - | ikisi | - | Drive link. |
| SORUMLU | – | `secim` | - | ikisi | `ad` | EKİP name (synonym: short code). |
| DURUM | – | `secim` | - | ikisi | - | blank (= geçerli) · `İncelenecek` (a converted line with reasons in UYARI, K-109) · `Silindi` (K-107). |
| SON GÜNCELLEME | – | `damga` | - | program | `ad` | `genel.md` §4. |
| KAYNAK SEKME | – | `metin` | - | program | `ad` | Title of the old tab a converted line came from (K-111); blank on lines entered after the conversion. |
| KAYNAK SATIR | – | `sayi` | - | program | - | Its row number in that tab. |
| UYARI | – | `metin` | - | program | - | The conversion's reasons in plain Turkish, joined by `; ` (see the reason table). |

### Value rules

1. A line has exactly one amount: GELİR xor GİDER, a trusted number > 0. A command refuses anything else
   (`tutar_iki`, `tutar_yok`, K-165). A hand or converted line breaking this is read, counted as the sheet counts
   it, and reported (`veri`).
2. **Counted line** (in every program sum and balance) = has a kayıt no, DURUM ≠ `Silindi`, and its amount is a
   trusted number. `İncelenecek` lines ARE counted: their amounts were in the office's old BAKİYE (K-109).
3. **Client balance** `bakiye(m)` = Σ GELİR − Σ GİDER (Kurus) over counted lines with MÜVEKKİL NO = `m`.
   Positive = avans not yet spent; negative = the client owes the office.
4. **Removal** = DURUM `Silindi` (Adım `sil`, mod `durum`); undo restores the previous DURUM word. No row is deleted
   or cleared (K-107).
5. **Editing a converted line** is allowed (it is an ordinary ledger row); KAYNAK SEKME / KAYNAK SATIR / UYARI are
   never rewritten by commands. Clearing the reasons of an `İncelenecek` line ("İncelendi") sets DURUM blank and
   keeps UYARI as history.

### Integrity rules

- Kayıt no unique; duplicates read-only + inbox item (MIMARI §5). A row without one: inbox "Numara ver" (MIMARI §5;
  K-107 said "gets its kayıt no" automatically — MIMARI wins). Until numbered it is not counted by the program but
  IS counted by the sheet's `SUMIFS`, so its client shows `bakiye_farki` (reported, never fixed silently).
- MÜVEKKİL NO not in the müvekkil list (and not `YOK`) → `muvekkil_yok`.
- UYARI non-empty and DURUM ≠ `Silindi` → `veri` item `masraf_incelenecek` (one per line).
- **Sheet vs program, at every read**: for every row of MÜVEKKİL BAKİYELERİ, its BAKİYE (read as `para`) =
  `bakiye(m)`, else `veri` item `bakiye_farki {program, tablo}` in Kurus (K-107). The `MÜVEKKİL NO'SUZ SATIR` and
  `TOPLAM` rows are compared the same way with the blank-number and all-lines sums.
- **Masraf okuma raporu** (K-115) is a pure function of the read: per client lines read, lines not understood
  (row + reason), program total vs sheet figure, masraf-shaped tabs not bound, content outside the table; a tab
  not fully understood is shown as such.

### Format steps touching the tab

None in the `genel.md` list (§10.5: the conversion is not a format step). The conversion tool creates the tab
with: the 21 headings above; formats TARİH and AVUKATA ÖDENDİ `dd.mm.yyyy`, GELİR / GİDER `#,##0.00`, KAYNAK SATIR
`0`, the rest `@`; warning-only protection (`kcd-duzen: ` description) on `{büro} NO`, SON GÜNCELLEME, KAYNAK SEKME,
KAYNAK SATIR, UYARI; the heading row frozen (önerilen: the old tool did not freeze it); warning dropdowns on DURUM,
ÖDEYEN, TAHSİL EDİLECEK, YARGILAMA GİDERİ (önerilen). Every formula range and copy destination takes its column
from the heading list, never a hand-written letter (K-105).

### Sources

old: `src/app/158-motor-masraf-defter.js:16-175,200-330`; `src/app/135-tablo-masraf.js:79-194` (ÖDEYEN / TAHSİL
words); `docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md` Part B choices 13, 16 and "The ledger adapter as built";
K-104–K-107, K-134, K-164–K-165.

---

## MÜVEKKİL BAKİYELERİ

### Summary

| Item | Value |
|---|---|
| Tab | `MÜVEKKİL BAKİYELERİ` (mark `{rol: "bakiyeler"}`) |
| Kind | read-only formula tab (generated; Açık sorular 2) |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | none; column A holds the client's `bag:M` |
| Rows | one per client (see derivation), then `MÜVEKKİL NO'SUZ SATIR`, then `TOPLAM` |
| Who creates rows | `program` (the conversion tool's generation; Açık sorular 3 for later clients) |

### Columns

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| MÜVEKKİL NO | – | `bag:M` | evet | program | - | Plain text cell. |
| MÜVEKKİL | – | `metin` | - | program | `ad` | Name from the müvekkil list at generation. |
| AVANS | – | `formul` | - | program | - | `=SUMIFS(G;M;"<m>";D;"<>Silindi")` |
| MASRAF | – | `formul` | - | program | - | `=SUMIFS(Gİ;M;"<m>";D;"<>Silindi")` |
| BAKİYE | – | `formul` | - | program | - | `=ROUND(C{r}-D{r};2)` — the sheet's figure compared with `bakiye(m)`. |
| SATIR | – | `formul` | - | program | - | `=COUNTIFS(M;"<m>";D;"<>Silindi")` |

`G`, `Gİ`, `M`, `D`, `K` stand for `'MASRAF DEFTERİ'!$<col>$2:$<col>` of GELİR, GİDER, MÜVEKKİL NO, DURUM, `{büro} NO`,
the column letters resolved from the ledger's heading row at generation.

### Derivation rule — `bakiyeHucreleri(muvekkiller, defterBasliklari) → cells`

- Client rows: every client of the müvekkil list plus every other non-blank MÜVEKKİL NO found in the ledger
  (`YOK` included), ordered by MÜVEKKİL NO ascending; row `r` = 2, 3, ….
- Criterion text: every `~ * ?` in the number is escaped with `~`, a leading `= < >` gets a leading `=`, `"` doubled
  (Sheets criteria are patterns; old: `src/app/157-motor-masraf-donusum.js:1053-1058`).
- `MÜVEKKİL NO'SUZ SATIR`: AVANS / MASRAF with criterion `""`; SATIR `=COUNTIFS(M;"";K;"<>";D;"<>Silindi")`.
- `TOPLAM`: AVANS `=SUMIFS(G;D;"<>Silindi")`, MASRAF likewise, BAKİYE `=ROUND(C-D;2)`, SATIR `=COUNTIFS(K;"<>";D;"<>Silindi")`.
- Formats: AVANS, MASRAF, BAKİYE `#,##0.00`; SATIR `0`; A, B `@`. Written only when the generated cells differ
  from the tab's (values and formats).

**Expected values** (what the program computes and compares; Kurus):

| Ledger (counted unless stated) | Client row values |
|---|---|
| X-1 M-0101 GELİR 5000 · X-2 M-0101 GİDER 1234,56 · X-3 M-0101 GİDER 300 DURUM Silindi | M-0101: AVANS 500 000, MASRAF 123 456, BAKİYE 376 544, SATIR 2 |
| X-4 M-0102 GİDER 85,50 DURUM İncelenecek | M-0102: AVANS 0, MASRAF 8 550, BAKİYE −8 550, SATIR 1 |
| X-5 (MÜVEKKİL NO blank) GİDER 10 | MÜVEKKİL NO'SUZ SATIR: 0, 1 000, −1 000, SATIR 1 (+ `muvekkil_no_yok`) |
| all of the above | TOPLAM: AVANS 500 000, MASRAF 133 006, BAKİYE 366 994, SATIR 4 |
| X-6 M-0101 GİDER cell holds text `"50,00"` | M-0101 unchanged (SUMIFS ignores text; the program does not count it) + "tutar metin" item; SATIR becomes 3 (COUNTIFS counts the row) |

### Sources

old: `src/app/157-motor-masraf-donusum.js:1036,1061-1079,1147-1167`; R1-TABLO-DUZENI Part B "The formulas
generated"; K-104, K-107.

---

## MÜVEKKİL EKSTRESİ

### Summary

| Item | Value |
|---|---|
| Tab | `MÜVEKKİL EKSTRESİ` (mark `{rol: "ekstre"}`) |
| Kind | read-only formula tab, except cell B1 |
| Layout | rows 1–2 the selection block, row 3 blank, row 4 headings, rows 5 … 4+N statement lines |
| Who edits | `ofis` picks the client in B1; everything else `program` (generated) |

### Cells

| Cell / heading | Type | Writer | Privacy | Content |
|---|---|---|---|---|
| A1 | `metin` | program | - | `MÜVEKKİL NO` |
| B1 | `bag:M` | ofis | - | The client shown. Dropdown (not strict) over MÜVEKKİL BAKİYELERİ's A column. Kept across regenerations; never compared. |
| C1 / D1 | `metin` / `formul` | program | `ad` | `MÜVEKKİL` / the name looked up in MÜVEKKİL BAKİYELERİ by D2. |
| A2 / B2 | `metin` / `formul` | program | - | `BAKİYE` / the client's BAKİYE from MÜVEKKİL BAKİYELERİ. |
| C2 / D2 | `metin` / `formul` | program | - | `ARAMA METNİ` / B1 with `~ * ?` escaped (MATCH has no literal form). |
| SATIR (A, hidden) | `formul` | program | - | Ledger row of the client's next line: `A5 = IFERROR(1+MATCH($D$2;OFFSET(C1;1;0;ROWS(C)-1;1);0);"")`, `A{r} = IFERROR(A{r-1}+MATCH($D$2;OFFSET(C1;A{r-1};0;ROWS(C)-A{r-1};1);0);"")` (C = the ledger's MÜVEKKİL NO column). |
| TARİH · `{büro} NO` · DOSYA NO · NEVİ · AÇIKLAMA · GELİR · GİDER · DURUM | `formul` | program | AÇIKLAMA `serbest` | `=IF($A{r}="";"";INDEX(<ledger column>;$A{r}))`. |
| BAKİYE | `formul` | program | - | Running balance `=IF($A{r}="";"";ROUND(SUMIFS($G$5:$G{r};$J$5:$J{r};"<>Silindi")-SUMIFS($H$5:$H{r};$J$5:$J{r};"<>Silindi");2))` (G, H, J = this tab's GELİR, GİDER, DURUM). |

N = the largest client's line count + 50, rounded up to a multiple of 50; regenerated larger when a client
outgrows it. The heading of the kayıt-no column is `{büro} NO` (the old tool wrote the literal `KAYIT NO`; old:
`src/app/157-motor-masraf-donusum.js:1037-1047`).

### Derivation rule — `ekstre(defter, m) → rows` (what the formulas must show; the program uses it to test them)

Lines = every ledger row with MÜVEKKİL NO = `m` (Silindi included, shown with its DURUM), in ledger order. For line
`i`: BAKİYE_i = Σ_{j ≤ i, DURUM_j ≠ Silindi} (GELİR_j − GİDER_j). The last BAKİYE = MÜVEKKİL BAKİYELERİ's BAKİYE of `m`.

| Lines of M-0101 (ledger order) | Expected BAKİYE (Kurus) |
|---|---|
| X-1 GELİR 5000 | 500 000 |
| X-2 GİDER 1234,56 | 376 544 |
| X-3 GİDER 300, Silindi | 376 544 (shown, not counted) |

### Sources

old: `src/app/157-motor-masraf-donusum.js:1037-1047,1168-1212`; R1-TABLO-DUZENI Part B choice 11 (ledger order,
not date order: open point), K-104.

---

## MUTABAKAT

### Summary

| Item | Value |
|---|---|
| Tab | `MUTABAKAT` (mark `{rol: "mutabakat"}`) |
| Kind | read-only formula tab; the conversion's proof (K-110) |
| Header row / first data row | 1 / 2 |
| Rows | one per converted tab (in conversion order), then `TOPLAM`; after a blank row a `TAŞINMAYAN SEKMELER` block |
| Who creates rows | `program` (the conversion tool only) |

### Columns (A–P)

| Heading | Type | Content (row `r`, old tab `S`, criterion = S's title escaped) |
|---|---|---|
| SEKME | `metin` | The old tab's title (= KAYNAK SEKME). Privacy `ad`. |
| MÜVEKKİL NO | `metin` | The tab's client number, or `(grup)`. |
| ESKİ Σ GELİR | `formul` | `=SUM('S'!E5:E)` |
| ESKİ Σ GİDER | `formul` | `=SUM('S'!F5:F)` |
| ESKİ SON BAKİYE | `formul` | `='S'!G{last content row}` (`=0` for a tab without lines) |
| DEFTER Σ GELİR | `formul` | `=SUMIFS(G;KS;"<S>")` (KS = ledger KAYNAK SEKME; no DURUM filter) |
| DEFTER Σ GİDER | `formul` | `=SUMIFS(Gİ;KS;"<S>")` |
| DEFTER BAKİYE | `formul` | `=ROUND(F{r}-G{r};2)` |
| FARK GELİR | `formul` | `=ROUND(F{r}-C{r};2)` |
| FARK GİDER | `formul` | `=ROUND(G{r}-D{r};2)` |
| FARK BAKİYE | `formul` | `=ROUND(H{r}-E{r};2)` |
| ESKİ DOLU SATIR | `sayi` | The content rows the conversion counted (a value). |
| DEFTER SATIR | `formul` | `=COUNTIFS(KS;"<S>")` |
| FARK SATIR | `formul` | `=M{r}-L{r}` |
| İŞARETLİ SATIR | `formul` | `=COUNTIFS(KS;"<S>";U;"<>")` (U = ledger UYARI) |
| TABLO DIŞI DOLU HÜCRE | `sayi` | Count of content outside the table the conversion listed (a value). |

TOPLAM row: `=ROUND(SUM(X2:X{n+1});2)` for C–K, `SUM` for L–P. TAŞINMAYAN SEKMELER block: SEKME · NEDEN · ESKİ Σ GELİR
· ESKİ Σ GİDER · ESKİ SON BAKİYE (formulas as above), for every masraf-shaped tab not converted.

### Acceptance rule (K-110)

A converted tab is accepted iff, read as `para` (Kurus) after the copy: FARK GELİR = FARK GİDER = FARK BAKİYE = 0
and FARK SATIR = 0. The program also checks the same in Kurus from its own reading of the old tab and the ledger
(not from the ROUND results). After acceptance MUTABAKAT is a historical proof: a later legitimate correction of a
converted line's amount makes its FARK non-zero (Açık sorular 6).

### Sources

old: `src/app/157-motor-masraf-donusum.js:1018-1035,1097-1146`; R1-TABLO-DUZENI Part B "The formulas generated"; K-110.

---

## Old per-client tabs (archive) — source of the one-time conversion

### Summary

| Item | Value |
|---|---|
| Tabs | every tab bound in the bağlantı dosyası SEKMELER to the Masraf file: a one-client tab (bound to one MÜVEKKİL NO) or a group tab (bound with an empty MÜVEKKİL NO; each row carries its own) |
| Kind | `arsiv` — the program never writes a cell (Açık sorular 4 for the mixed period). Only the conversion tool adds a mark and warning-only protection |
| Header area | rows 1–3: D1 the client's name, D2 the tab's title text, I1 `MÜVEKKİL NO`, I2 the client number. Never data |
| Header row / first data row | 4 / 5 |
| Kayıt-no column | I (`{büro} NO`), may be blank or hold older numbers |
| Removal in the old app | the row's cells A–F and H–O were cleared, G kept: removed lines are blank rows, never deleted rows (old: `src/app/135-tablo-masraf.js:19-20,1404`) |

### Columns (row 4, fixed positions A–O)

| Col | Heading | Aliases | Type | Privacy | Notes |
|---|---|---|---|---|---|
| A | TARİH | – | `tarih` | - | |
| B | NEVİ | – | `metin` | - | |
| C | MÜVEKKİL | – | `metin` | `ad` | Often blank on one-client tabs. |
| D | AÇIKLAMA | – | `metin` | `serbest` | |
| E | GELİR | – | `para` | - | |
| F | GİDER | – | `para` | - | |
| G | BAKİYE | – | `formul` | - | Chain `G5 = E5-F5`, `G{r} = E{r}-F{r}+G{r-1}`; a typed number here is a reason (`bakiye_elle`). |
| H | BELGE DURUMU | – | `metin` | - | Often pre-filled on empty rows. |
| I | `{büro} NO` | `KAYIT NO` | `kayitNo` | - | |
| J | SON GÜNCELLEME | – | `damga` | `ad` | Not carried. |
| K | ÖDEYEN | – | `secim` | `ad` | Same words as the ledger. |
| L | TAHSİL EDİLECEK | `TAHSİL` | `secim` | - | |
| M | YARGILAMA GİDERİ | – | `evetHayir` | - | |
| N | DOSYA NO | – | `bag:D` | - | |
| O | MÜVEKKİL NO | – | `bag:M` | - | Required on group tabs. |

A tab whose row 4 is not these 15 headings in these positions (folded; `TAHSİL` accepted for L) is not converted.
Content right of O, above row 4 (other than D1, D2, I1, I2), cell notes and merged cells are "outside the table":
listed, never carried (K-109).

### Row classification — `satirSinifi(tab, satir) → bos | satir{nedenler}` (pure)

- **Blank** (skipped): no non-empty cell in A–F, H–O and G empty or a formula; or the only content is H.
- **Content row**: anything else. Every content row becomes exactly one ledger row (K-109: no third category).
- **Reasons** (any number; the first two explain the whole row alone):

| Code | UYARI text | When |
|---|---|---|
| `baslik_tekrari` | Başlık satırı tekrarı | A = TARİH and (E = GELİR or F = GİDER or B = NEVİ) |
| `ara_toplam` | Ara toplam satırı | A–D starts with ARA TOPLAM / ARATOPLAM / GENEL TOPLAM / TOPLAM |
| `tarih_yok` | TARİH boş | A blank |
| `tarih_degil` | TARİH bir tarih değil | A is not a date serial `1 ≤ n < 80000` (a text date too) |
| `tutar_metin` | Tutar metin olarak yazılmış (sayı değil) | E or F holds a non-number |
| `iki_tutar` | GELİR ve GİDER ikisi de dolu | both numbers |
| `tutar_yok` | Tutar yok (GELİR ve GİDER boş) | neither |
| `kurus_fazla` | Tutar iki ondalıktan fazla | E or F has more than two decimals — **new** (the old tool rounded, K-165) |
| `muvekkil_no_yok` | Müvekkil no yok (grup sekmesi): addan tahmin edilmedi | group tab, O blank |
| `muvekkil_bilinmiyor` | MÜVEKKİL NO müvekkil listesinde yok | the row's number not in the list (and not `YOK`) |
| `bakiye_elle` | BAKİYE elle yazılmış (formül değil) | G holds a typed value |
| `kayit_no_tekrar` | Kayıt no başka bir satırda da var: yeni numara verildi | I is held by another source tab or the ledger |
| `kayit_no_gecersiz` | Kayıt no geçersiz: yeni numara verildi | I does not look like `LETTERS-digits` |

### Tab state — `sekmeDurumu(tab) → uygulanacak | taşınmaz{engeller} | sürüyor | uygulanmış` (pure)

`uygulanmış` = mark `arsiv`; `sürüyor` = mark `kopya` (a move started, not finished); else `taşınmaz` when any of:
headings not in place; a one-client tab whose I2 ≠ its bound MÜVEKKİL NO; the last content row's G not a number;
a row with `kurus_fazla` (after conversion the program would refuse that amount while the sheet's `SUMIFS` counts it,
a permanent `bakiye_farki`; the office corrects the cell first); **Σ E − Σ F ≠ last G** (Kurus, number cells only,
rows 5…last content row); else `uygulanacak`. A masraf-shaped tab
not bound to a client is never moved and is listed as "bağlı değil — önce müvekkile bağlanmalı" (K-113).

### Conversion mapping — content row of tab `S` → one ledger row (K-108, K-111)

| Ledger column | Value | How |
|---|---|---|
| `{büro} NO` | I when it looks like a kayıt no and no other source holds it; else a new `X` number | written |
| TARİH, NEVİ, AÇIKLAMA, GELİR, GİDER, BELGE DURUMU, ÖDEYEN, TAHSİL EDİLECEK, YARGILAMA GİDERİ, DOSYA NO | A, B, D, E, F, H, K, L, M, N | server-side copy of values (`PASTE_VALUES`): no amount, date or text is ever retyped by the program or a model (K-108) |
| MÜVEKKİL | C; when C is blank and the number is in the müvekkil list, the list name | copied / written |
| MÜVEKKİL NO | O; when O is blank on a one-client tab, the tab's bound number; blank on a group tab (+ reason) | copied / written |
| AVUKATA ÖDENDİ, MAKBUZ, SORUMLU | blank | never invented (K-106) |
| DURUM | `İncelenecek` if the row has reasons, else blank | written |
| SON GÜNCELLEME | the conversion's stamp | written |
| KAYNAK SEKME / KAYNAK SATIR | S's title / the source row number | written |
| UYARI | the reasons' texts joined by `; ` | written |

Not carried: G (BAKİYE) and J (SON GÜNCELLEME). Tabs in the file's tab order, rows in source order, inserted after
the ledger's last kayıt-no row. Formats are set explicitly (PASTE_VALUES drops them). DEVİR / opening-balance lines
are ordinary lines (K-111).

**Post-check per tab** (all in Kurus, from a fresh read): ledger rows with KAYNAK SEKME = S equal S's content rows
in number; every copied cell's effective value equals its source cell's; every row has a kayıt no; KAYNAK SATIR
matches; ledger Σ GELİR / Σ GİDER over those rows = the plan's; the old tab is unchanged since the plan; then
MUTABAKAT's acceptance rule. A tab failing any check has its ledger rows removed again (the tool's rollback: the one
case where ledger rows are deleted, as they were never live) and stays in the old format (K-113).

**After acceptance**: S gets the mark `{rol: "arsiv"}` and a whole-tab warning-only protection; when no masraf-shaped
tab with a content row remains unconverted (bound or not), the file gets `kcd-masraf-bicim = defter` (K-113). The
run is confirmed by the typed words `DEFTERE TAŞI` after the per-tab table (rows, totals, differences, flagged
lines, outside-the-table content) has been read (K-112). The first run on the real file follows a dry run on a COPY
with Asena (Q-42; AGENTS.md: real sheets only through copies until Phase 4). The tool's records in `kcd-duzen`:
`masraf.sekmeler@DOSYA`, `masraf.kopya@T<id>`, `masraf.kimlik@T<id>` (only if the row-metadata probe passes),
`masraf.tasindi@T<id>`, `masraf.defterBicimi@DOSYA`.

### Worked examples (Kurus)

**C1 — accepted.** Tab `ÖRNEK YAPI` (bound to M-0101; C blank everywhere):

| Row | A | B | D | E | F | G (formula → value) | I |
|---|---|---|---|---|---|---|---|
| 5 | 02.01.2026 | DEVİR | Devir bakiyesi | 1000 | | 1000 | X-0007-ab |
| 6 | 05.01.2026 | Harç | Başvuru harcı | | 427,60 | 572,40 | |
| 7 | (cleared) | | | | | 572,40 | |
| 8 | text `10.01.26` | Tebligat | | | 85,50 | 486,90 | |

Row 7 is blank. Σ E = 100 000, Σ F = 42 760 + 8 550 = 51 310, last G = 48 690 = 100 000 − 51 310 → `uygulanacak`.
Ledger: X-0007-ab (row 5, kept), a new X number for row 6, a new X number for row 8 with DURUM `İncelenecek` and
UYARI `TARİH bir tarih değil`; all three MÜVEKKİL NO = M-0101, MÜVEKKİL = the list name. MUTABAKAT row: C 1000 · D
513,10 · E 486,90 · F 1000 · G 513,10 · H 486,90 · I–K 0,00 · L 3 · M 3 · N 0 · O 1 → accepted.

**C2 — not converted.** Same tab, but G8 holds a typed `500` → reason `bakiye_elle` on row 8 and last G = 50 000 ≠
48 690 → `taşınmaz` ("Satırların toplamı sekmenin son BAKİYE'siyle tutmuyor"); listed under TAŞINMAYAN SEKMELER with
ESKİ Σ GELİR 1000, ESKİ Σ GİDER 513,10, ESKİ SON BAKİYE 500; the office fixes the tab first.

**C3 — group tab.** Tab `A VE B ŞİRKETLERİ` (bound, empty MÜVEKKİL NO): row 5 O = M-0201, F = 250 → ledger MÜVEKKİL NO
M-0201; row 6 O blank, F = 100 → MÜVEKKİL NO blank, DURUM `İncelenecek`, UYARI `Müvekkil no yok (grup sekmesi): addan
tahmin edilmedi`. Both are counted in MUTABAKAT (KAYNAK SEKME), row 6 then shows in MÜVEKKİL NO'SUZ SATIR until
the office fills the number.

### Sources

old: `src/app/135-tablo-masraf.js:1-30,141-194,600-610`; `src/app/157-motor-masraf-donusum.js:1-20,21-102,325-494,
793-1014`; R1-TABLO-DUZENI Part B (choices 1–16, "What a dry run … must check"); K-108–K-116; Q-42, Q-74.

---

## SİLİNENLER (Masraf file)

`genel.md` §5, kind `arsiv`. It holds the old app's removed client-tab lines and is read only for retired kayıt
numbers. The ledger never writes to it (K-107). Not carried into the ledger by the conversion.

---

## Açık sorular

1. **Which file holds the ledger.** K-104 wants one ledger for all clients and all years "in the SAME Masraf
   file"; the old binding is one file per year (`masraf:<yyyy>`; `genel.md` Açık sorular 1) and the old tool
   converted one year's file at a time (old: `src/app/157-motor-masraf-donusum.js:184-192`). If several year files
   exist: are the older files' client tabs converted into the one ledger, or left as archive only?
2. **Formula tabs are not a kind.** `genel.md` §0 has `liste`, `defter`, `ayIzgarasi`, `arsiv`, `ayar`; MIMARI §2
   row 2 speaks of "derived and formula columns (read-only)" but not of whole generated formula tabs. MÜVEKKİL
   BAKİYELERİ, MÜVEKKİL EKSTRESİ and MUTABAKAT need a kind (proposed `formulSekmesi`: read-only, generated whole by a
   pure function, written only when different, never conflict-checked).
3. **A new client after the conversion** has no MÜVEKKİL BAKİYELERİ row (and is missing from EKSTRESİ's dropdown)
   until the helper tabs are regenerated. The old writer added the row in its own batch (R1 gap §16). Options:
   (a) a masraf command plans the extra helper row (formula cells) in the same plan — needs MIMARI §3 to allow a
   command to write formulas into a helper tab; (b) "Yardımcı sekmeleri yenile" as an explicit command; (c)
   open-ended formula design (one row per client produced by the sheet itself, e.g. `UNIQUE`/`FILTER`) — array
   formulas, which the old design avoided. Default proposed: (a), with the comparison of row sets in the read.
4. **The mixed period vs `arsiv`.** K-113/K-114 allow a MIXED file and keep the client tabs as master until
   cutover; the old engine read and wrote both formats. MIMARI's kinds give old tabs no writer. This contract:
   the rebuild never reads old tabs as live data and never writes them; until `kcd-masraf-bicim = defter`, Masraf
   is read-only in the rebuild and the conversion tool is the only way forward. Confirm (it makes the conversion
   a precondition of using Masraf in 2.0).
5. **K-104 helper columns not built.** K-104 asks for "last movement" in MÜVEKKİL BAKİYELERİ and a client / YEAR
   choice in MÜVEKKİL EKSTRESİ; the old tool built neither. Add SON HAREKET (`=MAXIFS(TARİH;M;"<m>";D;"<>Silindi")`)
   and a YIL cell (B3)?
6. **MUTABAKAT after cutover** counts converted rows by KAYNAK SEKME with no DURUM filter, so `Silindi` keeps it at
   0,00 but any later amount correction of a converted line shows a FARK. Freeze MUTABAKAT to values at acceptance,
   or leave it live and stop checking it after `defter`?
7. **Third-party lawyers in ÖDEYEN.** K-106 says the lawyer "is often a third-party one", but the ÖDEYEN words are
   only EKİP members `(şahsen)`, Büro, Müvekkil and partner büro codes. How is a third-party lawyer written
   (free text after `Avukat: `?), and is it `ad`?
8. **Negative and zero amounts.** The old tool accepted any number in GELİR / GİDER; commands refuse ≤ 0. Should a
   negative hand or converted amount be a reason (`İncelenecek`) or an ordinary correction line?
9. **EKSTRESİ order.** Ledger order reproduces the old BAKİYE line by line; a date order needs SORT/FILTER array
   formulas (R1-TABLO-DUZENI choice 11, open point). The rebuild's screen can sort by date itself; the sheet stays
   in ledger order unless the owner wants otherwise.
10. **K-107 vs MIMARI §5** on hand-typed ledger rows: K-107 numbers them automatically; MIMARI raises "Numara ver".
    The contract follows MIMARI; until numbered the client's balance shows `bakiye_farki`.
11. **Ledger rows deleted by the rollback.** A `defter` is never physically shortened; the conversion's rollback
    deletes the rows it just inserted for a failed tab. Accept as the tool's own exception (the rows were never
    read as live data), or roll back by DURUM `Silindi`?
12. **ÖDEYEN / TAHSİL words depend on BÜROLAR and EKİP**, so a closed list changes when the team changes; old
    words of a departed member become unparsable. Keep departed members' words as synonyms (EKİP rows with DURUM
    pasif)?

## Onay bekliyor

- The ÖDEYEN and TAHSİL EDİLECEK word lists and their meaning (Açık sorular 7, 12) — confirmed by a lawyer (Y-06).
- The conversion's reason texts (UYARI) are shown to the office; wording confirmed with Asena during the dry run.
