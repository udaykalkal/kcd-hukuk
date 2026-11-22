# Gelir dosyası — OFİS GELİR TABLOSU

Data contract for the Gelir spreadsheet file (task 0.1). One section per tab; each section maps onto one `sema/`
file. Vocabulary and precedence: `docs/MIMARI.md` wins, then `docs/KARARLAR.md`, then the Q answers, then the K
decisions. The shared rules of `genel.md` (kayıt no, SON GÜNCELLEME, SİLİNENLER, per-type read/write, heading
matching, format-step mechanics) apply; this file only adds what is specific to Gelir. "Required" uses `evet` / `-`
as in `genel.md` §0. Old code is evidence only and is cited as `old: <path>:<lines>` (repository
`~/Documents/KCD Hukuk 1.0`).

## File-wide rules

| Rule | Contract |
|---|---|
| Binding | One spreadsheet, bound by id in the bağlantı dosyası (role `gelir`). No new Gelir file is ever created (K-055). |
| Locale | `tr_TR` / `Europe/Istanbul`. Any other locale makes every tab of the file read-only (MIMARI §6, K-085). |
| Tabs | `TAHSILAT` (defter), `ANLASMA` (liste), `TAKSİTLER` (liste), `Y{yil}` (ayIzgarasi, one per year), `SİLİNENLER` (the file's removal log). An unknown tab is ignored. |
| Tab names | `TAHSILAT` = title `"{büro} Tahsilatlar"`, `ANLASMA` = `"{büro} Anlaşmalar"` ({büro} = the main büro code of the office profile); `Y{yil}` = title exactly the four-digit year (`"2026"`); `TAKSİTLER`, `SİLİNENLER` = those titles. Titles compare after Turkish folding. old: `src/app/057-gelir.js:2888-2889`, `src/app/134-tablo-gelir.js:85-97` |
| Kayıt-no column | Heading `"{büro} NO"`; when the profile has no büro code, `"KAYIT NO"`. old: `src/app/130-tablo-tanim.js:47-55` |
| Kayıt-no scheme | `T-0001-xyz` (tahsilat), `A-0001-xyz` (anlaşma): prefix, four or more digits, the device tag (MIMARI §5: kinds other than M and D carry a device tag). Matched case-insensitively. |
| New rows | Inserted at an explicit row right after the last row that has a kayıt no; never `append_values` (K-134). |
| SON GÜNCELLEME | `damga`, privacy `ad`, as `genel.md` §4 (`GG.AA.YYYY SS:DD · <KISA AD>`). Never compared (MIMARI §4). |
| TAKSİTLER binding | by its `kcd-sekme` mark `{"rol":"TAKSITLER"}` (`genel.md` §9), by title when unmarked. |
| Privacy | Every money field of this file is `gelirPara`: never sent to Claude or Soorgla (K-167; MIMARI §9). Q-07 only exempts amounts the lawyer types into his own question, not fields. ETKİNLİK lines never carry an amount (K-079). |
| Unknown columns | Kept, read as `ayrinti`-less extra cells, never written (MIMARI §6). |

### Money cells (`para`) in this file

- **Cell form.** A `para` cell holds a NUMBER in lira (`12500` or `12500.5`), number format `#,##0.00` (K-086).
- **Read.** Let `n` be the cell's effective number. `k = round(n × 100)`. Accepted iff `|n × 100 − k| ≤ 1e-6`; the
  value is `k` Kurus. Otherwise the field is refused with `kurus_fazla` for that row: it is unreadable, never
  rounded (K-165, MIMARI §5). The tolerance only absorbs binary floating point (a typed `0,30` is stored as
  0.29999…); a real third decimal (`12,345`) is refused. The same rule reads formula results (TOPLAM, GENEL TOPLAM).
- **Text in a `para` cell** (`1.234,56 TL`) is parsed per `genel.md` §6.2 and marked *not trusted* (inbox item
  "tutar metin olarak yazılmış"). In this file a not-trusted amount is shown but never counted in any program sum,
  never placed in or compared with the grid, and never used as a planned `once` value: the sheet's own `SUM` /
  `SUMIFS` ignore text, and the program's totals must equal the sheet's. **Boolean or error** → field unreadable.
- **Empty** = no value (not zero).
- **Write.** The number `k / 100`; every cell the program creates also gets the format `#,##0.00`. A value of
  zero in an optional amount (BRÜT, KDV, STOPAJ, DÖVİZ …) is written as an empty cell.
- **Sums** are computed in Kurus only. Comparisons are Kurus equality, never a tolerance.
- **Old engine summed or rounded floats here** (not to be repeated): `old: src/app/134-tablo-gelir.js:47`
  (`gelirSayi` rounds sheet numbers to two decimals silently), `:1559-1634` (TOPLAM check sums lira floats with a
  0.005 tolerance), `:355-484` (matching with a 0.005 tolerance), `old: src/app/164-motor-gelir.js:223-237,263`
  (instalment amounts rounded, not refused).

### Tab kinds chosen

- `defter` = a money ledger: its rows are summed (into the grid, Mali, totals) and are never physically removed;
  removal is DURUM `Silindi` (Adım `sil`, `mod: "durum"`). **TAHSILAT is a `defter`** (K-077, K-117).
- `liste` = records edited in place. **ANLASMA is a `liste`** with removal mode `durum` (a deleted anlaşma keeps
  its row, K-161): its TUTAR is never summed into Gelir. **TAKSİTLER is a `liste`** with removal mode
  `silinenler` (a dropped unpaid instalment is copied to SİLİNENLER and its row deleted, K-077, K-118).
- `ayIzgarasi` = **Y{yil}**: a view the program keeps filled from TAHSILAT (K-117), with no kayıt-no column.

---

## TAHSILAT

### Summary

| Item | Value |
|---|---|
| Tab | title `"{büro} Tahsilatlar"` |
| Kind | `defter` |
| Header row / first data row | 1 / 2 |
| Kayıt-no column / prefix | `"{büro} NO"` / `T` |
| New rows | right after the last row with a kayıt no (K-134) |
| Who creates rows | `program` (Tahsilat form, adoption of a grid proposal); `ofis` may type rows by hand → inbox "Numara ver" (MIMARI §5) |
| Removal | DURUM `Silindi`; the row stays (K-077) |

### Columns

Order shown is the order of the office file as described by the old fixture; columns are found by heading.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `{büro} NO` | `KAYIT NO` | `kayitNo` | evet | program | - | `T-nnnn-tag`. |
| TARİH | – | `tarih` | - | ikisi | - | Payment date. Empty only on a row adopted from the grid (then AY carries the month). |
| AY | – | `turetilmis` | – | program | - | `"{Ay adı} {yyyy}"`, e.g. `Mart 2026`, from TARİH. When TARİH is empty, AY is the month source (read with Turkish folding). old: `src/app/137-baglanti-kur.js:399-405` |
| MÜVEKKİL | – | `metin` | evet | ikisi | `ad` | The office's label for the payer; the source of the grid name. |
| MÜVEKKİL NO | – | `bag:M` | - | ikisi | - | Empty = not matched (inbox "Müvekkile bağlanmamış tahsilat · Eşleştir", K-157). `MÜVEKKİL DEĞİL` (synonym `YOK`; `-` is an empty placeholder per `genel.md` §6.1) = not a client. Never guessed from a name (K-117). |
| DOSYA NO | – | `bag:D` | - | ikisi | - | Valid only if the dosya belongs to MÜVEKKİL NO; otherwise a `veri` item. |
| AÇIKLAMA | – | `metin` | - | ikisi | `serbest` | Contains `ARABULUCULUK` (folded) → mediation fee (Q18 of the old design; counts as Gelir). |
| NET (TL) | `NET` | `para` | evet | ikisi | `gelirPara` | TL equivalent of the payment (old decision D-16). > 0 for every command. The grid shows this value. |
| BRÜT (TL) | `BRÜT` | `para` | - | ikisi | `gelirPara` | |
| KDV | – | `para` | - | program | `gelirPara` | Value entered in the Tahsilat form, never a formula (Q-05). |
| STOPAJ | – | `para` | - | program | `gelirPara` | Same as KDV (Q-05). |
| PARA BİRİMİ | – | `secim` | - | ikisi | - | `TL` (synonym `TRY`) · `EUR` · `USD`. Empty = TL. |
| DÖVİZ TUTARI | – | `para` | - | ikisi | `gelirPara` | Net amount in the foreign currency. |
| KUR | – | `sayi` | - | ikisi | `gelirPara` | Exchange rate; any precision (not money). Read from a number or a Turkish decimal text (`38,2541`); written as a number. Marked `gelirPara` because NET = DÖVİZ TUTARI × KUR reveals the amount. |
| e-SMM | – | `evetHayir` | - | ikisi | - | Words `Kesildi` / `Kesilmedi`; empty reads as `Kesilmedi`. |
| ÖDEME ŞEKLİ | – | `secim` | - | ikisi | - | `Havale / EFT` · `Nakit` · `Kredi kartı` · `Çek / senet`. |
| SORUMLU | – | `secim` | - | ikisi | `ad` | An EKİP name (synonym: the EKİP short code). The lawyer of a mediation fee. |
| AY TABLOSU HÜCRESİ | – | `turetilmis` | – | program | - | Pointer to the grid pair: `"{yıl}!{ad hücresi}:{net hücresi}"`, e.g. `2026!H9:I9`. Empty = no pair. See Y{yil}. |
| DURUM | – | `secim` | evet | ikisi | - | `Geçerli` · `Silindi`. Legacy word `Tabloda yok` is read (see Açık sorular), never written. |
| SON GÜNCELLEME | – | `damga` | - | program | `ad` | `genel.md` §4. |
| MAKBUZ | – | `metin` | - | ikisi | - | Drive link of the receipt. Step `gelir.makbuz`. |
| NOT | – | `metin` | - | ikisi | `serbest` | Step `gelir.tahsilatNot`. |
| ANLAŞMA NO | – | `bag:A` | - | ikisi | - | The agreement this payment settles. Step `gelir.anlasmaNo`. |
| TAKSİT NO | – | `sayi` | - | ikisi | - | Integer ≥ 1; a leading `T` before the digits is dropped on read (`T2` → 2). Step `gelir.taksitNo`. |
| DÖVİZ BRÜT | – | `para` | - | ikisi | `gelirPara` | Right of DÖVİZ TUTARI. Step `gelir.dovizBrut`. |

### Value rules

1. Month of a payment `ay(t)`: the month of TARİH if TARİH is a readable date, else the month of AY if AY reads as
   `"{Ay adı} {yyyy}"`, else none (a `veri` item "ayı belli değil"; not placed in any grid).
2. AY is rewritten by the program whenever it writes TARİH. A row whose AY disagrees with TARİH's month is read by
   TARİH (rule 1) and AY is not compared (derived).
3. A command writing NET, BRÜT, KDV, STOPAJ, DÖVİZ TUTARI, DÖVİZ BRÜT refuses more than two decimals and NET ≤ 0
   (K-165).
4. MÜVEKKİL NO is written by a command only from an explicit choice (form, "Eşleştir"); a hand-typed number that is
   not in the müvekkil list is kept as typed and reported (`muvekkil_yok`).
5. ANLAŞMA NO and TAKSİT NO are both filled or both empty.

### Integrity rules

- Kayıt no unique in the tab; a duplicate makes both rows read-only and raises an inbox item (MIMARI §5).
- A row with content but no kayıt no: inbox "Numara ver"; not placed in the grid, not counted, until numbered.
- ANLAŞMA NO + TAKSİT NO name an existing TAKSİTLER row of that anlaşma, and that row's TAHSİLAT NO is this
  row's kayıt no (or empty while the write is pending). Otherwise `veri` item `taksit_bag`.
- At most one Geçerli payment per instalment.
- DOSYA NO belongs to MÜVEKKİL NO (else `veri`).
- The grid link rules are in Y{yil} → Derivation.

### Format steps touching the tab

`genel.md` §10.3 rows 63–68, 74, 75: `gelir.gizliKimlik` (probe-conditional, Y-02), `gelir.makbuz`,
`gelir.tahsilatNot`, `gelir.anlasmaNo`, `gelir.taksitNo`, `gelir.dovizBrut`, `gelir.koruma`, `gelir.baslikSabit`.
`gelir.koruma` should also cover AY and AY TABLOSU HÜCRESİ (önerilen, see "Format steps of the Gelir file").

### Sources

old: `src/app/134-tablo-gelir.js:2043-2192` (columns), `:1995-2042` (MÜVEKKİL NO / DOSYA NO rules),
`src/app/137-baglanti-kur.js:406-447`; `docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md` steps 52–57, 63–64;
`docs/denetim/TAMLIK.md` B4; K-077, K-117, K-157, K-164–K-167, K-170; Q-05, Q-23.

---

## ANLASMA

### Summary

| Item | Value |
|---|---|
| Tab | title `"{büro} Anlaşmalar"` |
| Kind | `liste` (removal mode `durum`) |
| Header row / first data row | 1 / 2 |
| Kayıt-no column / prefix | `"{büro} NO"` / `A` |
| New rows | right after the last row with a kayıt no |
| Who creates rows | `program` (Anlaşma form); `ofis` by hand → "Numara ver" |
| Removal | DURUM `Silindi`, row stays; refused while an instalment is paid or a tahsilat names the anlaşma; its unpaid TAKSİTLER rows go to SİLİNENLER (K-161) |

### Columns

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `{büro} NO` | `KAYIT NO` | `kayitNo` | evet | program | - | `A-nnnn-tag`. |
| MÜVEKKİL | – | `metin` | evet | ikisi | `ad` | |
| MÜVEKKİL NO | – | `bag:M` | - | ikisi | - | As TAHSILAT; never guessed. |
| DOSYA NO | – | `bag:D` | - | ikisi | - | As TAHSILAT. |
| TÜR | – | `secim` | evet | ikisi | - | `Aylık danışmanlık` · `Dosya ücreti` · `Başarı / karşı vekâlet` · `Arabuluculuk / diğer`. |
| AÇIKLAMA | – | `metin` | - | ikisi | `serbest` | |
| TUTAR | – | `para` | evet | ikisi | `gelirPara` | > 0. Equals Σ of its TAKSİTLER rows when it has any (K-166). |
| PARA BİRİMİ | – | `secim` | - | ikisi | - | `TL` (`TRY`) · `EUR` · `USD`. |
| NET / BRÜT | – | `secim` | - | ikisi | - | `Net` · `Brüt`: whether TUTAR is net or gross. |
| KDV | – | `evetHayir` | - | ikisi | - | Words `Var` / `Yok`. |
| STOPAJ | – | `evetHayir` | - | ikisi | - | Words `Var` / `Yok`. |
| ÖDEME PLANI | – | `turetilmis` | – | program | `gelirPara` | Readable summary of the schedule (K-118). Rule below. Marked `gelirPara` because a single-instalment summary may carry the plan. |
| AAÜT | – | `turetilmis` | – | program | - | Label from the local AAÜT table (Resmî tablolar), e.g. "AAÜT asgarisinin altında"; empty when within or unknown. Never from Soorgla (Q-27). |
| DURUM | – | `secim` | evet | ikisi | - | `Aktif` · `Pasif` · `Silindi`. |
| SORUMLU | – | `secim` | - | ikisi | `ad` | EKİP name. |
| SON GÜNCELLEME | – | `damga` | - | program | `ad` | `genel.md` §4. |
| NOT | – | `metin` | - | ikisi | `serbest` | Step `gelir.anlasmaNot`. |
| SÖZLEŞME | – | `metin` | - | ikisi | - | Drive link of the fee contract. Step `gelir.sozlesme`. |
| SÖZLEŞME TARİHİ | – | `tarih` | - | ikisi | - | Right of SÖZLEŞME. Step `gelir.sozlesmeTarihi`. |
| e-SMM GÜNÜ | – | `metin` | - | ikisi | - | Day of the month the e-SMM is issued (normally `1`–`31`, text column per R1 step 61). Step `gelir.esmmGunu` (heading and type to be confirmed, see Açık sorular). |

### Value rules

- ÖDEME PLANI (pure function of the anlaşma and its TAKSİTLER rows, ordered by VADE then TAKSİT NO):
  0 rows → empty; 1 row → its VADE as `GG.AA.YYYY`; n > 1 rows → `"{n} taksit · {ilk VADE GG.AA.YYYY}"`.
  Derived: never compared, rewritten in the same plan as any change of the set. (The old engine wrote the first
  VADE in ISO form, old: `src/app/164-motor-gelir.js:377-391`, `src/app/134-tablo-gelir.js:2249-2259`.)
- A command that sets TUTAR on an anlaşma with instalments must keep Σ TUTAR of TAKSİTLER = TUTAR (Kurus), else
  `taksit_toplami` refusal (K-166).

### Integrity rules

- Kayıt no unique; DURUM `Silindi` row with a paid instalment or a Geçerli tahsilat naming it → `veri` item.
- Σ TAKSİTLER.TUTAR ≠ TUTAR after a hand edit → `veri` item `taksit_toplami` (never fixed by the program).

### Format steps touching the tab

`genel.md` §10.3 rows 63, 69–72, 74, 75: `gelir.gizliKimlik` (probe-conditional), `gelir.anlasmaNot`,
`gelir.sozlesme`, `gelir.sozlesmeTarihi`, `gelir.esmmGunu`, `gelir.koruma` (önerilen extension: ÖDEME PLANI,
AAÜT), `gelir.baslikSabit`.

### Sources

old: `src/app/134-tablo-gelir.js:2193-2300`, `src/app/057-gelir.js:5-10`; `docs/tasarim/R1-EYLEMLER.md:67,206-207,226`;
TAMLIK B4; K-118, K-161, K-166, K-171; Q-27.

---

## TAKSİTLER

### Summary

| Item | Value |
|---|---|
| Tab | title `TAKSİTLER` in the Gelir file (see Açık sorular: K-082 says the app-records file) |
| Kind | `liste` (removal mode `silinenler`) |
| Header row / first data row | 1 / 2 |
| Identity | composite visible key `"{ANLAŞMA NO}/{TAKSİT NO}"`, e.g. `A-0003-k2p/2` — no own kayıt-no column (see below) |
| New rows | right after the last row whose ANLAŞMA NO is filled |
| Who creates rows | `program` only (Anlaşma form / plan change); a hand-typed row is read and checked |
| Removal | an unpaid instalment dropped from the plan → SİLİNENLER copy + row deleted; a paid one is never removed |

**Identity and Y-02.** The old engine used the hidden id `<anlaşma>/<taksit>` (old: `src/app/164-motor-gelir.js:177-194`).
Here the same pair is read from the two visible cells, so the identity is visible and survives sorting, which is
the intent of Y-02. It is not a numbered kayıt no: `KayitNo` in MIMARI §3 is typed as a numbered key (`D-0118`).
The executor must accept the composite as a `RowRef.kayitNo`; a duplicate composite makes both rows read-only
like any duplicate kayıt no. Flagged under Açık sorular.

### Columns

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| ANLAŞMA NO | – | `bag:A` | evet | program | - | Part of the identity. |
| TAKSİT NO | – | `sayi` | evet | program | - | Integer ≥ 1, unique within the anlaşma; a leading `T` is dropped on read. Part of the identity. |
| VADE | – | `tarih` | evet | ikisi | - | Due date. |
| TUTAR | – | `para` | evet | ikisi | `gelirPara` | > 0. |
| DURUM | – | `secim` | evet | ikisi | - | `Bekliyor` · `Ödendi`. Empty reads as `Bekliyor`. |
| TAHSİLAT NO | – | `bag:T` | - | program | - | Kayıt no of the TAHSILAT row that settled it. |

### Value rules

1. **Paid** = DURUM `Ödendi` OR TAHSİLAT NO filled. ("Ödendi olarak işaretle" sets `Ödendi` without a TAHSİLAT NO, K-171.)
2. **Sum.** For every anlaşma: Σ TUTAR (Kurus) of its rows = ANLASMA.TUTAR (Kurus), to the kuruş (K-166).
3. **Plan change** (one plan, K-118): input = the full new list `[{no, vade, tutar}]`. Refused before any request
   (K-166) if it changes VADE or TUTAR of a paid instalment, omits a paid instalment, repeats a TAKSİT NO, has a
   non-date VADE, a TUTAR ≤ 0 or with more than two decimals, or does not sum to TUTAR. Otherwise: an unpaid row
   whose TAKSİT NO is kept → VADE/TUTAR rewritten in place; a new TAKSİT NO → new row (DURUM `Bekliyor`); an unpaid
   row whose TAKSİT NO is dropped → SİLİNENLER (NEDEN `Ödeme planı değişti`) + row deleted; ANLASMA.ÖDEME PLANI
   re-derived in the same plan.
4. **Settling.** A tahsilat written with ANLAŞMA NO + TAKSİT NO sets that row's DURUM `Ödendi` and TAHSİLAT NO in
   the same plan; refused (`taksit_odenmis`) if the instalment is already paid by another tahsilat. Its removal
   (DURUM `Silindi`) or a change of ANLAŞMA NO / TAKSİT NO sets DURUM `Bekliyor` and empties TAHSİLAT NO on the
   instalment it leaves.

### Integrity rules

- Composite key unique; TAKSİT NO unique per anlaşma.
- ANLAŞMA NO exists in ANLASMA; TAHSİLAT NO exists in TAHSILAT and names this instalment back.
- Σ rule 2 broken by a hand edit → `veri` item `taksit_toplami`.

### Format steps touching the tab

`genel.md` §10.3 rows 73–75: `gelir.taksitler` (sekmeEkle: the six headings in this order, VADE `dd.mm.yyyy`,
TUTAR `#,##0.00`, TAKSİT NO `0`, the rest `@`, mark `kcd-sekme` `TAKSITLER`), `gelir.koruma` (önerilen extension:
ANLAŞMA NO, TAKSİT NO, TAHSİLAT NO), `gelir.baslikSabit`.

### Sources

old: `src/app/164-motor-gelir.js:177-441,681-726,765-772`; `docs/tasarim/R1-MOTOR.md:547-552`;
`docs/tasarim/R1-ALAN-HEDEF.md:49`; R1-TABLO-DUZENI step 62; K-118, K-161, K-166, K-171.

---

## Y{yil} — ay tablosu (the year month grid)

### Summary

| Item | Value |
|---|---|
| Tab | title = the four-digit year (`"2026"`); one per year; dynamic name `Y{yil}` in `sema/` |
| Kind | `ayIzgarasi` |
| Header row | the first row holding at least six month names including OCAK (found, not fixed) |
| First data row (`ilk`) | header row + 1, or + 2 when the next row is the `MÜVEKKİL` / `NET` subheading |
| Kayıt-no column | none. A pair is identified by its cell address; TAHSILAT.AY TABLOSU HÜCRESİ points to it |
| Where new pairs go | first free row of the month block inside its SUM range; a full block gets ONE sheet row inserted inside the range |
| Who creates rows | `program` (placement); `ofis` types pairs by hand → proposals (K-117) |
| Who creates the tab | `program`, automatically (K-083) |

### Layout (found by reading, never assumed by position)

| Cell role | How it is found | Type | Writer | Privacy | Notes |
|---|---|---|---|---|---|
| Heading area | rows above `ilk` | `metin` | ofis | - | Title, year. Plain text / number cells holding the year are rewritten when a new year's tab is made. |
| Month name `{AY}` | header-row cell equal (folded) to OCAK … ARALIK | `metin` | ofis | - | Month k's NAME column = that cell's column; NET column = the next column. Usually a blank separator column follows. |
| MÜVEKKİL (pair name) | NAME column, rows `ilk` … TOPLAM−1 | `metin` | ikisi | `ad` | The payer as the office writes it; may end with a mediation mark `({kısaltma})`. |
| NET (pair amount) | NET column, same rows | `para` | ikisi | `gelirPara` | Kurus by the file's `para` rule. |
| TOPLAM row | first row ≥ `ilk` whose column A contains TOPLAM (not GENEL), or whose NAME cell of any month is exactly TOPLAM | `formul` | ofis | `gelirPara` | Month k's NET cell holds `=SUM({NET}{a}:{NET}{b})`; `a..b` is month k's SUM range. Any other content → the month is "toplam tanınmadı": the program never places into it. |
| GENEL TOPLAM | within 8 rows below TOPLAM, column A contains GENEL TOPLAM; the first formula cell right of A | `formul` | ofis | `gelirPara` | Never written. |
| Other cells | anything else | – | ofis | - | Kept; never written. |

A **pair** of month k at row r: NAME cell non-empty and NET readable and > 0. A NAME or NET cell with content that
is not a pair (name without amount, amount ≤ 0, unreadable amount) is an **incomplete pair**: reported, never
counted, never overwritten, and its row is not free. A NAME cell reading TOPLAM is skipped.

Reference layout of the old fixture (illustration only): column A labels; OCAK B/C, ŞUBAT E/F, … ARALIK AH/AI
(name/net, blank separator); row 1 year, row 2 month names, row 3 `MÜVEKKİL`/`NET`, rows 4–25 data with
`=SUM(C4:C25)` per month in row 30, row 33 `GENEL TOPLAM` = sum of the twelve TOPLAM cells
(old: `audit/tests/tablo-gelir071.mjs:22-30`). The real layout is only checked by the in-app read report (K-289).

### Value rules

1. **Grid name of a payment** `izgaraAdi(t)` = Turkish upper case of TAHSILAT.MÜVEKKİL with spaces collapsed (if
   empty: the müvekkil list's name for MÜVEKKİL NO), plus `" ({k})"` when the payment is a mediation fee
   (AÇIKLAMA contains ARABULUCULUK) and `k` = the GELİR KISALTMASI of SORUMLU in EKİP (K-076). A mediation fee
   whose SORUMLU has no abbreviation is written without the mark and reported.
2. **Reading a name.** `(x)` groups are stripped to get the base name; a group equal to a GELİR KISALTMASI of
   EKİP names the responsible lawyer and marks a mediation fee; other groups are notes. A base starting with
   ARABULUCULUK or İHTİYARİ is also a mediation fee. Lawyer letters are never in code (K-076).
3. **Name comparison** = Turkish fold of the base name with spaces collapsed.
4. **A new pair** is written as the NAME text and the NET number `k / 100` with `#,##0.00`.
5. **Month change** of a linked payment: the old pair is cleared (no SİLİNENLER copy: it is not a deletion) and a
   new pair is placed in the new month; the pointer is rewritten.
6. **Removal** (TAHSILAT DURUM `Silindi`): if the pointer's pair still holds the payment's NET (and its name
   compares equal), it is cleared and a SİLİNENLER row is written; otherwise nothing in the grid changes and
   `izgara_farki` is reported.
7. **A pair that differs** from its ledger row (NET Kurus ≠) is never overwritten by a command (K-117): the ledger
   is written, the grid pair is left, `izgara_farki` stays until a person resolves it.

### Integrity rules (read-only checks; formula cells are never compared for conflicts)

- Per month: TOPLAM value (Kurus) = Σ NET of the pairs inside its SUM range; else `veri` item `gelir_toplam`.
- A pair outside its month's SUM range → `veri` item (it is not in TOPLAM).
- GENEL TOPLAM (Kurus) = Σ of the twelve TOPLAM values; else `veri` item.
- Per month: Σ NET of linked pairs = Σ NET of the TAHSILAT rows of that month (Derivation, step 2); else `veri`.
- The heading has fewer than six month names, or no TOPLAM row → the tab is read-only (`ay_basligi_yok`,
  `toplam_yok`).

### Year tab creation (K-083)

- **When**: a command places a pair for year Y and no tab `"Y"` exists; or during the last seven days of December
  for Y = next year (the program says so in its answer; no hidden card). Only if Y ≤ current year + 1 and a tab
  for an earlier year exists. A mistyped far year never makes a tab: the payment stays in the ledger with
  `izgara_eksik` (old: `src/app/134-tablo-gelir.js:1866-1874`).
- **How**: the latest earlier year's tab is duplicated as `"Y"` right after itself; in the copy, every NAME and NET
  cell of every month block in rows `ilk` … TOPLAM−1 is emptied (values only; formats, headings, formulas and the
  rows the old year grew are kept); in the heading area, a text cell containing the source year as a whole number
  gets the new year in its place and a number cell equal to the source year becomes the new year. Afterwards
  every TOPLAM and GENEL TOPLAM must read 0, else the tab is reported and not used.
- The old code emptied a fixed column range starting at B (old: `src/app/134-tablo-gelir.js:1883-1919`); this
  contract empties the month blocks' own cells, which is layout-safe.

### Derivation — the grid as a view of TAHSILAT

The grid is computed in three pure steps. Only step 3 needs the current cells, because positions of pairs already
in the sheet are never moved.

**Step 1 — wanted pairs** `istenen(tahsilatlar, yil, adlar) → Map<ay 1..12, Cift[]>` where
`Cift = { kayitNo, ad, net: Kurus }`:

- include a row iff it has a unique kayıt no, DURUM ≠ `Silindi`, NET readable and > 0, and `ay(t)` (TAHSILAT
  rule 1) is in `yil`;
- `ad = izgaraAdi(t)` (rule 1 above; `adlar` supplies the müvekkil names and EKİP abbreviations);
- order within a month: TARİH ascending (rows without TARİH last), then the kayıt-no number ascending.

**Step 2 — link** `bagla(istenen, okunan) → { bagli, eksik, fazla, farkli, yanlisAy }` where `okunan` is the
parsed tab (layout + pairs):

- a row is linked to the pair its AY TABLOSU HÜCRESİ names when that address holds a pair on tab `yil`;
- else to the pair with the same month, the same name (rule 3) and the same Kurus, when exactly one such pair and
  exactly one such unlinked row exist;
- `bagli`: linked, same month, same Kurus → nothing to do;
- `farkli`: linked, Kurus differ → `izgara_farki {defter, izgara}` (Kurus), never written by itself;
- `yanlisAy`: linked but the pair is in another month than `ay(t)` → a move (rule 5);
- `eksik`: a wanted pair with no link → a placement;
- `fazla`: a pair no row claims → `izgara_onerisi` (K-117: "Tahsilat olarak eklensin mi?").

**Step 3 — cells** `yerlestir(okunan, bagla) → { hucreler, satirEkle?, isaretciler }`:

- placement in month k: rows `q` from `max(doluSon_k + 1, a)` to `b` (`doluSon_k` = last row of the block with any
  content, `a..b` = SUM range), the first `q` whose NAME and NET cells are both empty;
- if none and `a ≤ ilk ≤ b`: insert ONE whole sheet row at row `b` (the new row is `b`, the old row `b` moves to
  `b + 1`; every SUM range containing `b` widens by one), write the pair at row `b`, and rewrite +1 the pointer of
  every TAHSILAT row whose pointer names this tab at a row ≥ `b` — all in the same plan. Inserts come first in the
  plan; every later cell address is the one after the insert;
- if the SUM range is not recognised or does not contain `ilk`: no placement, `toplam_taninmadi` /
  `toplam_araligi` reported, the ledger row is still written;
- every placed or moved pair writes its pointer into TAHSILAT.AY TABLOSU HÜCRESİ.

**Who runs it.** A command that adds, edits or removes a tahsilat plans its grid cells in the SAME plan as the
ledger cells (same file, one batch). A refresh that finds `eksik`, `farkli`, `yanlisAy` or `fazla` caused by hand
edits raises inbox items with one-tap commands; nothing is written by itself (see Açık sorular on K-117 "keeps
filled").

**Proposals and their resolutions** (each is an ordinary command):

| Item | "Defterdeki doğru" | "Tablodaki doğru" |
|---|---|---|
| `izgara_onerisi` (pair without row) | the pair is cleared into SİLİNENLER (NEDEN `Öneri: defterde yok — tablodan kaldırıldı`) | a new TAHSILAT row adopts the pair: AY = its month, TARİH empty, MÜVEKKİL = pair name, MÜVEKKİL NO empty (never guessed, K-117), NET = pair Kurus, AÇIKLAMA `Ay tablosundan (öneri)`, pointer = the pair; the pair is not rewritten |
| `izgara_farki` (Kurus differ) | the pair's NET ← ledger NET | the ledger NET ← pair NET (anomaly hold below) |
| `izgara_eksik` (row without pair) | "Ay tablosuna yaz": placement as step 3 | – |

The resolving command first re-reads the pair and refuses with `degismis` if it changed since the proposal.

**Holds.**

- *Bulk*: when one read of the file yields more than 3 rows that lost their pair, more than 15 linked pairs that
  newly differ, or more than 20 unlinked pairs, the individual items are replaced by ONE item "Gelir tablosunda
  toplu değişiklik" (likely a paste or sort error); applying them requires a typed confirmation
  (old: `src/app/134-tablo-gelir.js:29-34,941-962`).
- *Amount anomaly*: "Tablodaki doğru" on an `izgara_farki` whose ratio grid/ledger is ≥ 50 or ≤ 1/50 needs a
  second explicit confirmation ("Yazım hatası olabilir") (old: `src/app/134-tablo-gelir.js:997-1014`).

### Worked examples (Kurus; layout = the reference layout above)

**E1 — a fresh 2027 tab.** TAHSILAT rows:

| kayıt no | TARİH | MÜVEKKİL | AÇIKLAMA | SORUMLU (kısaltma) | NET cell | DURUM |
|---|---|---|---|---|---|---|
| T-0101-ab | 15.01.2027 | Örnek Yapı A.Ş. | | | 41000 | Geçerli |
| T-0102-ab | 20.01.2027 | Örnek Taraf | Arabuluculuk ücreti | (A) | 7500 | Geçerli |
| T-0103-cd | 03.02.2027 | Deneme Lojistik | | | 1000 | Silindi |
| T-0104-cd | 10.02.2027 | Kurgu Tekstil | | | 12,345 | Geçerli |

Step 1: Ocak = [T-0101 `ÖRNEK YAPI A.Ş.` 4 100 000, T-0102 `ÖRNEK TARAF (A)` 750 000]; Şubat = [] (T-0103
is Silindi; T-0104's NET is refused `kurus_fazla`, a `veri` item). Step 3 cells: `B4 = "ÖRNEK YAPI A.Ş."`,
`C4 = 41000`, `B5 = "ÖRNEK TARAF (A)"`, `C5 = 7500`; pointers T-0101 → `2027!B4:C4`, T-0102 → `2027!B5:C5`.
Check: TOPLAM `C30` reads 48500 → 4 850 000 = 4 100 000 + 750 000.

**E2 — a full block.** Tab 2025, Ekim block AC/AD, `AD30 = =SUM(AD4:AD25)`, rows 4–25 all hold pairs (22 pairs,
Σ 2 223 100). New T-0140-ab 31.10.2025 `KURGU TEKSTİL` NET 1234,56 → 123 456. No free row in 4–25, `ilk` = 4 is in
4–25 → insert one sheet row at 25; write `AC25 = "KURGU TEKSTİL"`, `AD25 = 1234.56`; the old row 25 (Ekim's 22nd
pair and any other month's row-25 pair) is now row 26; TAHSILAT pointers on tab 2025 at row ≥ 25 are rewritten,
e.g. T-0131 `2025!AC25:AD25` → `2025!AC26:AD26`, and any pointer `2025!H25:I25` → `2025!H26:I26`. Ekim's SUM becomes
`=SUM(AD4:AD26)` in row 31 and reads 2 346 556 = 2 223 100 + 123 456; GENEL TOPLAM rises by 123 456.

**E3 — proposals.** Tab 2026, Mart block H/I. `H7 = "ÖRNEK GIDA"`, `I7 = 5000` and no TAHSILAT row points to H7
or matches it → `izgara_onerisi {izgara: 500 000}`. `H8 = "DENEME LOJİSTİK"`, `I8 = 12750` and T-0111-ef points to
`2026!H8:I8` with NET 12500 → `izgara_farki {defter: 1 250 000, izgara: 1 275 000}`; ratio 1.02, no anomaly hold;
nothing is written. Had `I8` held `1250000`, the ratio 100 would require the second confirmation before
"Tablodaki doğru".

### Format steps touching the tab

None (the grid's format is the office's). Year tabs are created by the rule above, not by a format step (see
Açık sorular).

### Sources

old: `src/app/134-tablo-gelir.js:1-60,151-280` (reading), `:487-526` (adoption), `:590-711` (clear / insert),
`:929-1060` (holds), `:1559-1634` (TOPLAM checks), `:1773-1990` (widening, year tab); `src/app/164-motor-gelir.js:1-175`
(link, proposals), `:443-807` (placement in the writer's batch), `:857-1014` (resolutions);
`src/app/057-gelir.js:2848-2934` (name parser, grid name); `docs/tasarim/R1-MOTOR.md:531-552`; K-076, K-083,
K-117, K-167; old design Q18 (mediation fee is Gelir).

---

## SİLİNENLER (Gelir file)

Shape, kind (`arsiv`) and columns as `genel.md` §5. Gelir-specific content only:

| Removal | NEDEN | KAYNAK SEKME | `{büro} NO` | ÖZET | H… |
|---|---|---|---|---|---|
| Grid pair cleared (rule 6, or "Defterdeki doğru" on a proposal) | `Tahsilat silindi` / `Öneri: defterde yok — tablodan kaldırıldı` | the year (`2026`) | the tahsilat's kayıt no, empty for an unlinked pair | `AY: {Ay yyyy} · MÜVEKKİL: {ad ≤ 40} · NET: {1.234,56 TL}` (the pair has no headings, so `genel.md`'s "first four columns" form does not apply) | the NAME text and the NET number |
| Unpaid instalment dropped | `Ödeme planı değişti` | `TAKSİTLER` | the composite `A-0003-k2p/2` (a `metin`, not a `kayitNo`) | per `genel.md` §5 | the six cells |

Privacy override: in this file ÖZET is `gelirPara` (it holds NET), not `serbest`; columns H… are `gelirPara` as
`genel.md` §5 already says. old: `src/app/130-tablo-yazma.js:837-846`, `src/app/164-motor-gelir.js:346-376,653-679`.

---

## Format steps of the Gelir file

The list and numbering are `genel.md` §10.3 rows 63–75 (R1 steps 52–64) and row 76
(`baglanti.ekipGelirKisaltmasi`, the EKİP column the `(A)` mark needs). This file proposes two changes (önerilen):

- `gelir.koruma` names, besides `{büro} NO` and SON GÜNCELLEME, the derived columns this contract adds: TAHSILAT
  AY and AY TABLOSU HÜCRESİ; ANLASMA ÖDEME PLANI and AAÜT; TAKSİTLER ANLAŞMA NO, TAKSİT NO and TAHSİLAT NO. The
  R1 wording ("<kayıt no>, SON GÜNCELLEME, KAYNAK") has no KAYNAK column in Gelir.
- `gelir.taksitDurum` (dogrulamaKur): warning dropdown `Bekliyor` · `Ödendi` on TAKSİTLER DURUM.

No step touches a year tab: year tabs are created by the rule in Y{yil}, not by the format run.
Source: `docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:152-164`, K-097–K-101.

---

## Açık sorular

1. **K-117 "the app keeps the grid filled" vs MIMARI.** MIMARI has no writer for a derived tab after a *hand*
   edit of the ledger: commands are pure planners and the only background writer is the Calendar / Drive
   reconciler (§7). This contract plans grid cells inside the tahsilat command's own plan and turns hand-edit
   drift into inbox items. Alternative: treat the grid as a §7 follow-up (TAHSILAT rows → dirty set → reconciler
   writes the grid as an ordinary plan). Owner to choose; MIMARI should name it either way.
2. **MIMARI §3/§4 cannot address the grid.** `Adim` writes rows found by kayıt no; the grid has none. It needs:
   a cell-address step (sheet + A1, with `once`), an "insert one row at r" step, and a "duplicate tab" step for
   K-083. The executor's snapshot (§4 step 1: heading row, kayıt-no column, target rows) must also read the whole
   year tab to resolve the layout. Without these, the grid is the one place that would need a special module
   (MIMARI §2 rows 2 and 6).
3. **Pointer cascade.** One insert rewrites the AY TABLOSU HÜCRESİ of every TAHSILAT row below it in that tab
   (possibly dozens of cells in one plan). Pointers are derived, so not compared; a hand edit of a pointer can be
   overwritten silently. Alternative: drop the pointer and link only by month + name + Kurus + occurrence (the old
   `excel:<ay>:<ad>:<net>:<n>` key) — fewer writes, but two identical payments in a month become ambiguous.
4. **TAKSİTLER identity** is the composite `ANLAŞMA NO/TAKSİT NO`, not a numbered kayıt no (KARARLAR Y-02, MIMARI §3
   `KayitNo`). Accept the composite, or add a `{büro} NO` column with its own prefix?
5. **Where TAKSİTLER lives.** K-082 puts it in the app-records file; the format list (step 62) and the old engine
   (old: `src/app/164-motor-gelir.js:12,530`) put it in the Gelir file. This contract says the Gelir file (amounts
   stay with Gelir for K-167). Confirm and correct K-082.
6. **Aylık danışmanlık schedule.** ALAN-HEDEF §4 says `gun / bas / bit` are no longer stored, but the old ÖDEME PLANI
   rule for `aylik` prints exactly them (old: `src/app/134-tablo-gelir.js:2253-2255`). Is an aylık anlaşma a set of
   TAKSİTLER rows (one per month), or does it need columns (GÜN, BAŞLANGIÇ, BİTİŞ)?
7. **The `(A)` mark.** The old reader flags any `(A)` as a mediation fee (old: `src/app/134-tablo-gelir.js:51-55`)
   while the parser maps `A`/`G`/`Ş` to lawyers (old: `src/app/057-gelir.js:2848-2856`) and the writer appends the
   lawyer's letter only for mediation fees (old: `:2923-2934`); the engine's writer appends nothing (old:
   `src/app/164-motor-gelir.js:40-44`). This contract: `({GELİR KISALTMASI})` = mediation fee + its lawyer, letters
   from EKİP (K-076; the column is `genel.md` step 76, önerilen). Confirm the office's convention (Onay bekliyor).
8. **DURUM `Tabloda yok`.** The old sync wrote it when a pair vanished and stopped counting the payment
   (old: `src/app/134-tablo-gelir.js:63-66,2167-2176`). With the ledger as master (K-117) the program never writes
   it; an existing one is read as Geçerli plus a `veri` item. Confirm.
9. **Text amounts.** `genel.md` §6.2 parses text amounts as "not trusted"; the old ledger reader parsed them as
   trusted (old: `src/app/101-kapi-cekirdek.js:1069-1079`, where `12.345` reads as 12 345 and `1.5` as 1,50). This
   file never counts a not-trusted amount (the sheet's SUM ignores it), so such a payment is missing from the
   program's Gelir totals until the cell is fixed. The dry-connect report (Phase 1) should count them first.
10. **Bulk thresholds** (3 / 15 / 20) and the ×50 anomaly come from the old two-way sync, where sheet edits were
    applied by rule. Here nothing from the grid applies by itself, so they only group items and add a
    confirmation. Keep, or drop the bulk grouping?
11. **Last week of December** creation (K-083) was never built (the old engine only created on the first entry).
    It needs a trigger; MIMARI has no scheduled writer. Default: offered as an inbox item in that week.
12. **e-SMM GÜNÜ** heading and type: R1 step 61 and `genel.md` say `metin`; a day number (`sayi`, 1–31) would let
    the program remind on that day. Never confirmed with the office.
13. **Partial payment of an instalment.** The old engine marks an instalment Ödendi for any linked payment,
    whatever its amount; "Kalanı gir" (K-171) implies partial payments. Should Ödendi require Σ linked NET ≥ TUTAR?

## Onay bekliyor

- Item 7 (mediation mark and lawyer abbreviations) — office convention, confirmed by a lawyer before cutover (Y-06).
