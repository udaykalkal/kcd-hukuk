# Slice `masraf` — MASRAF DEFTERİ, balances, statement, and the one-time conversion

Architecture: `docs/MIMARI.md` (wins). Decisions: K-107…116, Q-21, Q-42, Q-74. Headings and formulas from
`old: src/app/158-motor-masraf-defter.js:30-174`, `135-tablo-masraf.js:95-194` and `old: docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md`
Part B; `docs/sozlesme/` is authoritative once frozen. Money is `Kurus` in inputs, plans and examples (`98050` =
980,50 TL); the `para` schema type converts at the cell.

## 1. Purpose and screens

One ledger tab, MASRAF DEFTERİ, holds every client's expense (Masraf) and advance (Avans) lines. Balances and the client
statement are never stored by the app: the helper tabs MÜVEKKİL BAKİYELERİ and MÜVEKKİL EKSTRESİ are sheet formulas, and the
app computes the same figures as pure queries for its screens, reporting any difference (K-107). The move from the old
one-tab-per-client format is a separate one-time tool (K-108…115), not part of the slice's daily commands.

Ledger columns (21, in order): KAYIT NO · TARİH · MÜVEKKİL NO · MÜVEKKİL · DOSYA NO · NEVİ · AÇIKLAMA · GELİR · GİDER ·
ÖDEYEN · AVUKATA ÖDENDİ · TAHSİL EDİLECEK · YARGILAMA GİDERİ · BELGE DURUMU · MAKBUZ · SORUMLU · DURUM · SON GÜNCELLEME ·
KAYNAK SEKME · KAYNAK SATIR · UYARI.

Value lists (`old: 135-tablo-masraf.js:95-144`): NEVİ Masraf | Avans (amount → GİDER | GELİR). ÖDEYEN Büro | Müvekkil |
<partner büro code> | "<EKİP ad> (şahsen)". TAHSİL EDİLECEK Müvekkil | <partner büro code> | Karşı taraf | Büro üstlenir.
YARGILAMA GİDERİ Evet | Hayır. BELGE DURUMU Var | Yok | Bekleniyor. DURUM "" (valid) | Silindi | İncelenecek. AVUKATA
ÖDENDİ = the date the lawyer who paid personally was repaid; empty = "avukata ödenecek".

Screens (old `EKRAN-GOREVLERI.md` screen 5): Mali › Masraf with **Defter · Bakiyeler · Ekstre**, Masraf ekle sheet, "Dosya
ata" bulk bar, Silindi chip with Geri al; Bağlantı ve durum › "Masraf okuma raporu" (K-115); the conversion tool lives in
Ayarlar › Tablolar, visible only while the file is not "defter biçimi".

## 2. User jobs

1. Add an expense or an advance for a client (and dosya); fix a line; remove it (it stays, struck through, K-107).
2. Mark that a lawyer who paid personally has been repaid (AVUKATA ÖDENDİ), or clear it.
3. Assign lines without a dosya to a dosya in bulk.
4. See every client's balance and a client's running statement by year; trust that they equal the sheet's own figures.
5. Once: convert the old client tabs into the ledger, with a kuruş-exact reconciliation the owner reads before typing
   "DEFTERE TAŞI".

## 3. Commands

Pure planners `(store, girdi, simdi, kim) → Plan | Red`. Masraf commands mark no row `kirli` (no follow-up). SON
GÜNCELLEME is stamped by the executor. Undo = `geriAl(komutId)`.

Every command first checks the file: not "defter biçimi" and the client's lines still in an unconverted own tab →
`masraf_eski_sekmede` (the program writes only the ledger; see §7 M-3); MASRAF DEFTERİ missing → `sekme_yok`.

### 3.1 `masrafEkle`

Input `{ muvekkil; tarih; nevi: "Masraf" | "Avans"; tutar: Kurus; dosya?; aciklama?; odeyen?; tahsil?;
yargilamaGideri?: boolean; belgeDurumu?: "Var" | "Yok" | "Bekleniyor"; makbuz? }`.

Validation (`old: 170-motor-eylem.js:2206-2222`), in order: `muvekkil` unknown → `muvekkil_yok`; `dosya` unknown →
`dosya_yok`; dosya not of this müvekkil (main or additional) → `dosya_muvekkile_ait_degil`; `tarih` blank → `tarih_bos`,
invalid → `tarih_gecersiz`; `nevi` → `nevi_gecersiz`; `tutar` not an integer → `tutar_kurus_degil`, ≤ 0 → `tutar_gecersiz`;
`odeyen` / `tahsil` / `belgeDurumu` not in the list → `odeyen_gecersiz` / `tahsil_gecersiz` / `belge_durumu_gecersiz`.

Planned: `ekle` MASRAF DEFTERİ — KAYIT NO new `X-…`; TARİH; MÜVEKKİL NO; MÜVEKKİL (the müvekkil list's name); DOSYA NO;
NEVİ; AÇIKLAMA; GELİR = `tutar` for Avans, GİDER = `tutar` for Masraf (the other empty); ÖDEYEN; AVUKATA ÖDENDİ ""; TAHSİL
EDİLECEK; YARGILAMA GİDERİ ("Evet" / "Hayır" / ""); BELGE DURUMU; MAKBUZ; SORUMLU (derived: the dosya's sorumlu, else the
müvekkil's); DURUM ""; KAYNAK SEKME, KAYNAK SATIR, UYARI "". The row goes after the last row with a kayıt no.
Warning `bakiye_satiri_yok` when MÜVEKKİL BAKİYELERİ has no row for this client (the helper-tab format step adds it; Açık
sorular M-2).

Örnekler (fixture M at the end of §3):

| # | Given | Input | Expected |
|---|---|---|---|
| E1 | M | `{muvekkil:"M-0101", tarih:"2026-11-18", nevi:"Masraf", tutar:45000, dosya:"D-0118", aciklama:"Tebligat gideri", odeyen:"Büro", tahsil:"Müvekkil", yargilamaGideri:true, belgeDurumu:"Var"}` | `ekle` MASRAF DEFTERİ: KAYIT NO X-new, TARİH 2026-11-18, MÜVEKKİL NO M-0101, MÜVEKKİL Ayşe Yılmaz, DOSYA NO D-0118, NEVİ Masraf, AÇIKLAMA Tebligat gideri, GELİR "", GİDER 45000, ÖDEYEN Büro, AVUKATA ÖDENDİ "", TAHSİL EDİLECEK Müvekkil, YARGILAMA GİDERİ Evet, BELGE DURUMU Var, SORUMLU Ahmet, DURUM ""; kirli [] |
| E2 | M | `{muvekkil:"M-0101", tarih:"2026-11-18", nevi:"Avans", tutar:300000, odeyen:"Müvekkil"}` | `ekle` with NEVİ Avans, GELİR 300000, GİDER "", DOSYA NO "" |
| E3 | M | E1 with `tutar:0` | Red `tutar_gecersiz` |
| E4 | M | E1 with `tutar:450.5` | Red `tutar_kurus_degil` |
| E5 | M | E1 with `nevi:"Harç"` | Red `nevi_gecersiz` |
| E6 | M | E1 with `dosya:"D-0140"` (M-0102) | Red `dosya_muvekkile_ait_degil` |
| E7 | M | E1 without `tarih` | Red `tarih_bos` |
| E8 | M | E1 with `odeyen:"Selin"` | Red `odeyen_gecersiz` ("Selin (şahsen)" is the list word) |
| E9 | M with M-0105 still in its own old tab | E1 with `muvekkil:"M-0105", dosya:undefined` | Red `masraf_eski_sekmede` |
| E10 | M, M-0102 has no MÜVEKKİL BAKİYELERİ row | `{muvekkil:"M-0102", tarih:"2026-11-18", nevi:"Masraf", tutar:10000}` | `ekle` row; uyarilar [`bakiye_satiri_yok`] |

Sources: `old: 170-motor-eylem.js:2241-2284`; EKRAN-GOREVLERI screen 5 (c) 7, (e).

### 3.2 `masrafDuzenle`

Input `{ kayitNo; alanlar: Partial<{ tarih; nevi; tutar; aciklama; dosya; muvekkil; odeyen; tahsil; yargilamaGideri;
belgeDurumu; makbuz }> }`. Also used by "Dosya ata" (one command per selected line).

Validation: `masraf_yok`; DURUM Silindi → `masraf_silinmis`; field checks of 3.1; `muvekkil` only when the line's MÜVEKKİL
NO is empty (a person picks the client; never guessed from the name, K-107) → else `muvekkil_degistirilemez`; `dosya`: the
line has no MÜVEKKİL NO → MÜVEKKİL NO / MÜVEKKİL are filled from the dosya's müvekkil; else the dosya must be that
client's → `dosya_muvekkile_ait_degil`; nothing changes → `degisiklik_yok`.

Planned: `yaz` only the changed cells. `tutar` goes to GELİR or GİDER by the resulting NEVİ; a NEVİ change moves the
amount to the other column (the old one cleared). DURUM İncelenecek is not changed by an edit (`masrafIncelendi`).

| # | Given | Input | Expected |
|---|---|---|---|
| D1 | M | `{kayitNo:"X-0801-k1", alanlar:{tutar:175000}}` | `yaz` X-0801-k1 GİDER 150000→175000 |
| D2 | M | `{kayitNo:"X-0801-k1", alanlar:{nevi:"Avans"}}` | `yaz` NEVİ Masraf→Avans, GİDER 150000→"", GELİR ""→150000 |
| D3 | M | `{kayitNo:"X-0804-k1", alanlar:{dosya:"D-0118"}}` (no MÜVEKKİL NO) | `yaz` DOSYA NO ""→D-0118, MÜVEKKİL NO ""→M-0101, MÜVEKKİL ""→Ayşe Yılmaz |
| D4 | M | `{kayitNo:"X-0801-k1", alanlar:{muvekkil:"M-0102"}}` | Red `muvekkil_degistirilemez` |
| D5 | M, X-0801-k1 Silindi | D1 input | Red `masraf_silinmis` |
| D6 | M | `{kayitNo:"X-0801-k1", alanlar:{tutar:150000}}` | Red `degisiklik_yok` |
| D7 | M | `{kayitNo:"X-0801-k1", alanlar:{dosya:"D-0140"}}` | Red `dosya_muvekkile_ait_degil` |

Sources: `old: 170-motor-eylem.js:2286-2330`; EKRAN-GOREVLERI screen 5 (c) 7 "Dosya ata".

### 3.3 `masrafSil` (K-107)

Input `{ kayitNo; neden? }`. Validation: `masraf_yok`; already Silindi → `masraf_silinmis`.
Planned: `sil` mod `durum` — DURUM → "Silindi". No row clearing, no SİLİNENLER copy (K-107). The reason, when given, goes to
the activity line only. A removed line leaves every total (the helper formulas use `"<>Silindi"`).

| # | Given | Input | Expected |
|---|---|---|---|
| S1 | M | `{kayitNo:"X-0801-k1", neden:"Yanlış müvekkil"}` | `sil` X-0801-k1 mod durum: DURUM ""→Silindi |
| S2 | M, X-0801-k1 Silindi | S1 input | Red `masraf_silinmis` |

### 3.4 `masrafSilmeyiKaldir`

The "Geri al" of a removed line after the session's undo is gone. Input `{ kayitNo }`. Validation: `masraf_yok`; DURUM ≠
Silindi → `masraf_silinmemis`. Planned: `yaz` DURUM Silindi → "". Example: after S1 → DURUM Silindi→"". (Old: "NO ACTION
YET to un-delete", EKRAN-GOREVLERI screen 5 (d).)

### 3.5 `avukataOdendi`

Input `{ kayitNo; tarih?: string }` — empty `tarih` clears (= "Geri al"). Validation: `masraf_yok`; `masraf_silinmis`;
`tarih` given and invalid → `tarih_gecersiz`; the cell already holds that value → `degisiklik_yok`. Warning
`odeyen_avukat_degil` when ÖDEYEN is not "<ad> (şahsen)". Planned: `yaz` AVUKATA ÖDENDİ.

| # | Given | Input | Expected |
|---|---|---|---|
| P1 | M | `{kayitNo:"X-0803-k1", tarih:"2026-11-19"}` | `yaz` AVUKATA ÖDENDİ ""→2026-11-19 |
| P2 | after P1 | `{kayitNo:"X-0803-k1"}` | `yaz` AVUKATA ÖDENDİ 2026-11-19→"" |
| P3 | M | `{kayitNo:"X-0803-k1"}` | Red `degisiklik_yok` ("Zaten boş") |
| P4 | M | `{kayitNo:"X-0801-k1", tarih:"2026-11-19"}` (ÖDEYEN Büro) | `yaz` as P1; uyarilar [`odeyen_avukat_degil`] |

Sources: `old: 170-motor-eylem.js:2363-2400`; decision 40 / AH §5 (via EKRAN-GOREVLERI).

### 3.6 `masrafIncelendi`

A line the conversion copied with DURUM "İncelenecek" (K-109) is checked by a person. Input `{ kayitNo }`. Validation:
`masraf_yok`; DURUM ≠ İncelenecek → `masraf_incelenecek_degil`. Planned: `yaz` DURUM İncelenecek → ""; UYARI is kept
(history). Example: X-0805-k1 → DURUM İncelenecek→"".

### 3.7 `makbuzdanMasraf` (K-173, D-27)

The receipt is read by Claude as a proposal. The lawyer accepts it. The amount is written only when an exact money token in the receipt text is the same kuruş value. The Drive link goes in MAKBUZ. A scan with no text is `okunamadi` and is not sent (D-1).

- **Girdi:** `{ muvekkil: string; metin: string; makbuz: string; tutar: Kurus; nevi?: "Masraf" \| "Avans" }`. `metin` is the receipt text the model returned. `makbuz` is the Drive file id.
- **Doğrulama:** `muvekkil_yok`. Blank `metin` → `okunamadi`. Blank `makbuz` → `zorunlu_alan`. `tutar` fails `kurusOku` → `tutar_kurus_degil`. The receipt text has no money token equal to `tutar` (the token's own spelling, such as `250.000,00` or `250000,00`) → `makbuz_tutar_yok`. More than two decimals in a token → `tutar_kurus_degil` and that token does not count. The live ledger is written only when `masrafCanliYaz` is true; otherwise the plan is built for a copy and the screen says the live file was not written (`ayar.md`).
- **Plan:** the same cells as `masrafEkle`, plus MAKBUZ = the Drive link. The model does not write the row. The lawyer's accept does.
- **kirli:** the new MASRAF DEFTERİ row.
- **Geri al:** DURUM → Silindi, as `masrafSil`.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| K1 | M, receipt text "Toplam 250.000,00 TL" | `{muvekkil:"M-0101", metin: that text, makbuz:"drv-1", tutar:25000000}` | `ekle` GİDER 25000000, MAKBUZ the link of drv-1 |
| K2 | M | K1 with `tutar:25000001` | Red `makbuz_tutar_yok` |
| K3 | M | metin "Toplam 250.000,001 TL" and tutar 25000000 | Red `tutar_kurus_degil` |
| K4 | M, metin empty | K1 with `metin:""` | Red `okunamadi` |
| K5 | live file, `masrafCanliYaz` false | K1 | the plan is refused for the live file; a copy with the same cells is the proof |

### Fixture M

`simdi` 2026-11-20 10:00, `kim` Ahmet. Müvekkil M-0101 "Ayşe Yılmaz" (sorumlu Ahmet), M-0102 "Can Demir", M-0105 (lines
still in its own old tab). Dosya D-0118 (M-0101, sorumlu Ahmet), D-0140 (M-0102). EKİP Ahmet Kaya, Selin Ak. Masraf file
"defter biçimi" except M-0105's tab. MASRAF DEFTERİ:

| KAYIT NO | TARİH | MÜV. NO | DOSYA NO | NEVİ | AÇIKLAMA | GELİR | GİDER | ÖDEYEN | DURUM |
|---|---|---|---|---|---|---|---|---|---|
| X-0802-k1 | 2026-10-01 | M-0101 | | Avans | Masraf avansı | 500000 | | Müvekkil | |
| X-0801-k1 | 2026-11-02 | M-0101 | D-0118 | Masraf | Bilirkişi ücreti | | 150000 | Büro | |
| X-0803-k1 | 2026-11-05 | M-0101 | D-0118 | Masraf | Keşif harcı | | 98050 | Ahmet Kaya (şahsen) | |
| X-0804-k1 | 2026-11-06 | | | Masraf | Posta | | 2500 | Büro | |
| X-0805-k1 | 2025-12-20 | M-0102 | D-0140 | Masraf | "1.000 TL" (text amount, UYARI "Tutar metin olarak yazılmış") | | | Büro | İncelenecek |

MÜVEKKİL BAKİYELERİ has rows for M-0101 only.

## 4. Queries

| Query | Params | Output | Rules |
|---|---|---|---|
| `masrafDefteri` | `{ ara?; muvekkil?; dosyasiz?: boolean }` | rows + `{ sayi, gelir: Kurus, gider: Kurus }` | Silindi rows listed (struck through) but outside every total; `dosyasiz` = DOSYA NO empty |
| `muvekkilBakiyeleri` | — | `{ muvekkil, ad, avans, gider, bakiye, satir, sonHareket }[]` + `numarasiz` row + `toplam` (all Kurus) | per MÜVEKKİL NO over rows with a kayıt no, DURUM ≠ Silindi and number amounts: avans = Σ GELİR, gider = Σ GİDER, bakiye = avans − gider (negative = "müvekkilden alınacak"); text amounts count nowhere (as SUMIFS) |
| `muvekkilEkstresi` | `muvekkil`, `{ yil?: number }` | `{ satirlar: { tarih, dosya, aciklama, gider, avans, bakiye }[], devir, bakiye }` | LEDGER order (Q-21: ledger order, a date sort only on the screen); running balance; with `yil`: first row "Önceki yıllardan devir" = the balance of the earlier rows; Silindi excluded |
| `bakiyeKontrol` | the sheet's MÜVEKKİL BAKİYELERİ values as read | `{ muvekkil, uygulama, tablo }[]` differences | any difference → inbox `bakiye_farki` (K-107); not computed for a client whose rows are mid-conversion |

Examples (fixture M):

| # | Call | Expected |
|---|---|---|
| Q1 | `muvekkilBakiyeleri()` | M-0101: avans 500000, gider 248050, bakiye 251950, satir 3, sonHareket 2026-11-05; M-0102: avans 0, gider 0, bakiye 0, satir 1 (X-0805-k1, text amount); numarasiz: gider 2500, satir 1; toplam: avans 500000, gider 250550, bakiye 249450 |
| Q2 | after S1 | M-0101 gider 98050, bakiye 401950 |
| Q3 | `muvekkilEkstresi("M-0101", {yil:2026})` | devir 0; rows X-0802 (avans 500000, bakiye 500000), X-0801 (gider 150000, bakiye 350000), X-0803 (gider 98050, bakiye 251950) |
| Q4 | `masrafDefteri({dosyasiz:true})` | [X-0802-k1, X-0804-k1] |
| Q5 | `bakiyeKontrol` with the sheet's M-0101 bakiye read as 251950 | []; read as 250000 (a person edited the formula cell) → [{M-0101, uygulama 251950, tablo 250000}] and inbox `bakiye_farki` |

## 5. Pure functions — the one-time conversion tool (K-108…115)

A separate tool, run once per Masraf file, with the owner (Q-42: the dry run on a COPY of the real file, done with
Asena; never an agent alone, never the real file — Q-74). It is not a daily command. It has three pure parts and one
command per tab; the executor, undo and conflict rules are MIMARI §4's.

### 5.1 `donusumAnalizi(okuma, muvekkilListesi, baglanti) → Analiz` (no write; K-109, K-115)

From one read of the whole Masraf file:

- Each tab classified: `muvekkil` (bound by sheet id + MÜVEKKİL NO in the bağlantı dosyası) · `grup` (bound, MÜVEKKİL NO
  empty) · `bagli_degil` (masraf-shaped, not bound) · `silinenler` · `defter` · `yardimci` · `bilinmeyen`.
- Each row of the table area (rows ≥ 5, columns A–O of the old layout) classified: `satir` · `bos` (nothing but the BAKİYE
  formula) · `anlasilmayan` with reasons — `baslik_tekrari`, `ara_toplam` (explain the whole row) or any of `tarih_degil`,
  `tarih_yok`, `tutar_metin`, `iki_tutar`, `tutar_yok`, `muvekkil_no_yok`, `muvekkil_bilinmiyor`, `bakiye_elle`.
- Content outside the table: `sutun_disi`, `ust_satir`, `not`, `birlesik` — listed, never left behind silently (K-109).
- Reconciliation per tab, in Kurus: `eski` = Σ GELİR, Σ GİDER, last BAKİYE (the office's own figure) vs `yeni` = the same
  from the rows that would move (understood and not-understood rows both count: every row with content moves, there is no
  third category, K-109). Any `fark` ≠ 0 → tab `tasinmaz` (K-110).
- Tab state: `uygulanacak` · `uygulanmis` (its rows are already in the ledger by KAYNAK SEKME) · `tasinmaz` (reason) ·
  `bagli_degil`. File: `eski` · `karisik` · `defter`.

| # | Given (old tab content) | Expected |
|---|---|---|
| C1 | tab "AYŞE YILMAZ" (M-0101): row 5 2026-01-10 Avans GELİR 5.000,00 BAKİYE 5.000,00; row 6 2026-02-03 Harç GİDER 1.234,50 BAKİYE 3.765,50; row 7 blank (BAKİYE formula only) | satir 2, bos 1; eski = yeni = {gelir 500000, gider 123450, bakiye 376550}; fark 0; `uygulanacak` |
| C2 | C1 + row 7 "06.03.2026 · Posta · GİDER '1.000 TL'" (text) | row 7 `anlasilmayan [tutar_metin]`; both sums ignore text → fark 0; `uygulanacak`; the row moves with DURUM İncelenecek |
| C3 | C1 with row 6 BAKİYE typed by hand as 3.865,50 | row 6 `anlasilmayan [bakiye_elle]`; eski bakiye 386550 vs yeni 376550 → fark 10000 → `tasinmaz` ("bakiye farkı") |
| C4 | group tab (MÜVEKKİL NO empty) with a line whose MÜVEKKİL NO cell is empty | row `anlasilmayan [muvekkil_no_yok]`; moves with MÜVEKKİL NO "" (never guessed) |
| C5 | unbound masraf-shaped tab with 3 lines | `bagli_degil`, never moved; file stays `karisik` (K-113) |
| C6 | bound tab with 0 lines | `uygulanacak` with 0 rows (archived, the client's new lines go to the ledger) |
| C7 | C1 after a successful run | `uygulanmis`; the run plans nothing for it |
| C8 | row 8 "ARA TOPLAM" with a SUM | `anlasilmayan [ara_toplam]` alone |
| C9 | a value in column Q of row 2 | tabloDisi `[ {a1:"Q2", tur:"sutun_disi"} ]` |

### 5.2 `onayKontrol(onay, kim)` (K-112)

The owner reads the per-tab table (rows, totals, differences, flagged lines, outside-the-table content) and types the
word. `onay.kelime` upper-cased with Turkish rules must equal "DEFTERE TAŞI" → else `onay_kelimesi_yanlis`; `kim` must be
the active profile of this device and in EKİP → else `profil_yok`. Examples: "DEFTERE TAŞI" ok; "deftere taşı" ok (→
"DEFTERE TAŞI"); "DEFTERE TASI" Red; "" Red.

### 5.3 `masrafSekmesiTasi(store + analiz, { sekme, onay }, simdi, kim) → Plan | Red` (one command per tab)

Refusals: `onayKontrol`; tab not `uygulanacak` → `sekme_tasinamaz` (p.neden: tasinmaz reason, bagli_degil, uygulanmis).

Planned (one plan = one tab = one undo):

1. The ledger's rows are inserted at its end (never pasted over a row a person typed, K-111 / choice 7), one per row with
   content, in the tab's order.
2. Values are copied exactly as read — type kept: a date value stays a date, a number a number (Kurus at the edge), a text
   amount or a non-date stays text and is listed (K-111). No number is ever produced by a model (K-108). Column map old →
   ledger: TARİH, NEVİ, MÜVEKKİL, AÇIKLAMA, GELİR, GİDER, BELGE DURUMU, ÖDEYEN, TAHSİL EDİLECEK, YARGILAMA GİDERİ, DOSYA
   NO, MÜVEKKİL NO, KAYIT NO by heading; BAKİYE is not copied (the helper tabs compute it); AVUKATA ÖDENDİ has no source.
3. KAYIT NO kept when it looks like one (`X-…`) and no other source holds it; else a new number with UYARI
   `kayit_no_gecersiz` / `kayit_no_tekrar`. MÜVEKKİL NO from the row, else the tab's identity (one-client tab). MÜVEKKİL
   written only where the source was empty and the number is in the müvekkil list.
4. KAYNAK SEKME = the tab's title, KAYNAK SATIR = its row number; DURUM "İncelenecek" for `anlasilmayan` rows (UYARI = the
   reasons in Turkish), else "".
5. Format steps outside the plan (MIMARI §6, §7 M-1): the ledger / MUTABAKAT / helper tabs exist; after the
   post-check the old tab gets warning protection and its archive mark; the file gets "defter biçimi" only when no
   masraf-shaped tab with a line remains unconverted, bound or not (K-113).

### 5.4 `tasimaDogrula(analiz, sekme, okunanDefter, okunanSekme) → { tamam: true } | { tamam: false; fark }` (K-110, K-113)

After the plan, one read of the ledger rows of that KAYNAK SEKME and the old tab again: row count = rows read; every
copied value equal to the old tab re-read; Kurus sums equal the plan's; the old tab unchanged since the analysis. Not
`tamam` → `geriAl(komutId)` of that tab's plan; the tab is "geri alındı" and stays in the old format; the file runs mixed
until every tab reconciles (K-113).

### 5.5 `mutabakatFormulleri(analiz) → hücreler` (K-110)

MUTABAKAT, one row per converted tab (tr_TR, `;` separators): old Σ GELİR `=SUM('<tab>'!E5:E)`, Σ GİDER, last BAKİYE; ledger
Σ by KAYNAK SEKME (`SUMIFS`), their difference columns `=ROUND(x-y;2)` — every FARK must read 0,00; TOPLAM; a "TAŞINMAYAN
SEKMELER" block with reasons. Criteria built from text escape `~ * ?` with `~` and prefix a leading `= < >` with `=`
(wildcards are never read as wildcards). MÜVEKKİL BAKİYELERİ and MÜVEKKİL EKSTRESİ are generated the same way
(`old: R1-TABLO-DUZENI-VE-MASRAF.md:349-372`) and written only when different.

| # | Given | Expected |
|---|---|---|
| C10 | analysis C1, `masrafSekmesiTasi({sekme:"AYŞE YILMAZ", onay:{kelime:"DEFTERE TAŞI"}})`, ledger last row 41 | 2 `ekle` rows (blank row 7 is skipped): X-new / 2026-01-10 / M-0101 / Ayşe Yılmaz / Avans / GELİR 500000 / KAYNAK SEKME "AYŞE YILMAZ" / KAYNAK SATIR 5 / DURUM ""; X-new / 2026-02-03 / Harç … GİDER 123450 / KAYNAK SATIR 6 |
| C11 | analysis C2 | 3 rows; row 7 with GİDER "1.000 TL" (text kept), DURUM İncelenecek, UYARI "Tutar metin olarak yazılmış" |
| C12 | analysis C3 | Red `sekme_tasinamaz` (p.neden "bakiye farkı") |
| C13 | C10 input with `kelime:"DEFTERE TASI"` | Red `onay_kelimesi_yanlis` |
| C14 | C10 done, `tasimaDogrula` reads one copied GİDER as 123400 | `{tamam:false}` → `geriAl` → tab "geri alındı" |
| C15 | C10 done, MUTABAKAT read back | the tab's three FARK cells 0,00 |
| C16 | a row with KAYIT NO "X-0042" also present in the ledger | the copy gets a new X- number, UYARI "kayıt no tekrar" |

### 5.6 After the conversion (K-114)

The app's own read reproduces MUTABAKAT (`muvekkilBakiyeleri` per client = the sheet's figures), a lawyer spot-checks three
clients against the archive tabs, and only then typing in the old tabs is switched off (warning protection). The cut-over
happens with the program version that reads the ledger, at a quiet hour (K-114).

## 6. Inbox items produced

| Kod | Text | Buttons |
|---|---|---|
| `muvekkil_no_yok` | "Masraf satırında müvekkil no yok: <kayıt no> · <açıklama>" (K-107) | "Dosya ata" / "Müvekkil seç" → `masrafDuzenle` |
| `masraf_incelenecek` | "Taşımada anlaşılmayan masraf satırı: <kayıt no> · <uyarı>" | open row · "İncelendi" → `masrafIncelendi` |
| `bakiye_farki` | "<müvekkil>: uygulamanın bakiyesi tablodakinden farklı" (no amount in the text) | open Bakiyeler |
| `numarasiz_satir` | "Defterde numarasız satır (satır <n>)" (MIMARI §5) | "Numara ver" |
| `deger_okunamadi` | "Tutar sayı değil: <kayıt no>" | open row |
| `masraf_eski_sekme` | "N müvekkilin masrafı hâlâ eski sekmede" | Ayarlar › Tablolar (the conversion tool) |
| `bakiye_satiri_yok` | "MÜVEKKİL BAKİYELERİ'nde <müvekkil> satırı yok" | format step (helper tabs regenerated) |

## 7. Açık sorular

- **M-1 How values are copied (K-108).** The old tool used server-side `copyPaste PASTE_VALUES` so that no program ever
  re-typed an amount. MIMARI §3's `ekle` writes values the code read. Default: `ekle` with the exact read values (Kurus
  integers, text kept as text) — no model involved, which satisfies K-108's "never by Claude"; but the owner's words were
  "Sheets-side operations". Choose: (a) `ekle` from read values, or (b) a `kopyala` step kind in MIMARI §3.
- **M-2 Formula rows in a plan.** A new client's MÜVEKKİL BAKİYELERİ row (SUMIFS / ROUND / COUNTIFS) was inserted in the same
  batch as the line. Formula columns are read-only in `sema/`. Default: the helper tabs are regenerated by a format step;
  until then `bakiye_satiri_yok`. Confirm, or allow a formula `ekle` step.
- **M-3 Writing for an unconverted client.** K-113 lets the app run with a mixed file; the old program kept writing into
  the old tab. Default: 2.0 writes only the ledger and refuses `masraf_eski_sekmede` (the conversion comes first, K-114).
- **M-4 One ledger or a file per year.** EKRAN-GOREVLERI says per-year Masraf files are removed, yet Bugün keeps "2027 masraf
  dosyası açılsın mı?". Default: one ledger per Masraf file; the yearly question is not built.
- **M-5 Silme nedeni.** K-107 writes only DURUM; the reason has no column. Default: activity line only.
- **M-6 AVUKATA ÖDENDİ** on a line whose ÖDEYEN is not a lawyer: warning, not refusal.
- **M-7 MIMARI §3** has no step for a tab's warning protection / developer metadata marks; both are treated as format steps.

## 8. Codes used

| Kod | Kind | Turkish text |
|---|---|---|
| `muvekkil_yok` | red | "Masraf hangi müvekkilin? Müvekkil bulunamadı." |
| `dosya_yok` | red | "Dosya bulunamadı." |
| `dosya_muvekkile_ait_degil` | red | "Dosya bu müvekkile ait değil." |
| `tarih_bos` | red | "Tarih yazılmalı." |
| `tarih_gecersiz` | red | "Tarih geçersiz." |
| `nevi_gecersiz` | red | "Nevi Masraf ya da Avans olmalı." |
| `tutar_kurus_degil` | red | "Tutar kuruş olarak tam sayı olmalı." |
| `makbuz_tutar_yok` | red | "Makbuz metninde bu tutar yok." |
| `okunamadi` | red | "Makbuz okunamadı." |
| `tutar_gecersiz` | red | "Tutar sıfırdan büyük olmalı." |
| `fazla_ondalik` | red | "Tutar en çok iki ondalık (kuruş) olabilir." (at the edge, `gelir.md` §5.1) |
| `odeyen_gecersiz` / `tahsil_gecersiz` / `belge_durumu_gecersiz` | red | "Listeden seçin." |
| `masraf_yok` | red | "Masraf satırı bulunamadı." |
| `masraf_silinmis` | red | "Silinmiş satır düzenlenemez." |
| `masraf_silinmemis` | red | "Satır silinmiş değil." |
| `masraf_incelenecek_degil` | red | "Satır incelenecekler arasında değil." |
| `muvekkil_degistirilemez` | red | "Müvekkili belli satırın müvekkili değiştirilemez; satırı silip yeniden ekleyin." |
| `degisiklik_yok` | red | "Değişen bir şey yok." |
| `masraf_eski_sekmede` | red | "Bu müvekkilin masrafı eski sekmede; önce deftere taşıyın." |
| `sekme_yok` / `sutun_yok` | red | "Masraf tablosu güncellenmeli: '{baslik}' yok." |
| `onay_kelimesi_yanlis` | red | "Onay için “DEFTERE TAŞI” yazılmalı." |
| `profil_yok` | red | "Onayı bu cihazda seçili etkin profil vermeli." |
| `sekme_tasinamaz` | red | "Bu sekme taşınamaz: {neden}." |
| `bakiye_satiri_yok` | uyarı / inbox | "MÜVEKKİL BAKİYELERİ'nde bu müvekkilin satırı yok; yardımcı sekmeler güncellenecek." |
| `odeyen_avukat_degil` | uyarı | "Ödeyen bir avukat değil; 'Avukata ödendi' yine de yazıldı." |
| `kayit_no_gecersiz` / `kayit_no_tekrar` | UYARI text | "Kayıt no geçersizdi / tekrar ediyordu; yeni numara verildi." |
| `tarih_degil`, `tarih_yok`, `tutar_metin`, `iki_tutar`, `tutar_yok`, `muvekkil_no_yok`, `muvekkil_bilinmiyor`, `bakiye_elle`, `baslik_tekrari`, `ara_toplam` | UYARI text | "Tarih değil", "Tarih yok", "Tutar metin olarak yazılmış", "İki tutar", "Tutar yok", "Müvekkil no yok", "Müvekkil bilinmiyor", "Bakiye elle yazılmış", "Başlık tekrarı", "Ara toplam" |
| `muvekkil_no_yok`, `masraf_incelenecek`, `bakiye_farki`, `numarasiz_satir`, `deger_okunamadi`, `masraf_eski_sekme` | inbox | see §6 |
