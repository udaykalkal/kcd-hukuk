# Slice `gelir` — tahsilat ledger, year grid, anlaşmalar and taksitler

Architecture: `docs/MIMARI.md` (wins). Decisions: K-117, K-118, K-164…167, Q-05, Q-07, Q-09, Q-23, Q-27. Headings from
`old: src/app/134-tablo-gelir.js:2075-2298` and `R1-MOTOR.md` §16; `docs/sozlesme/` is authoritative once frozen.

**Money convention in this file.** Every amount in inputs, plans and examples is `Kurus` (integer). `1000000` = 10.000,00
TL. The schema type `para` is the only converter to and from the cell (MIMARI §5); a plan cell `NET (TL) = 1000000` is
written as the number 10000 in the sheet.

**Privacy (K-167, Q-07, Q-27).** No Gelir amount (tahsilat, anlaşma, taksit, grid, totals, the 12-month strip) is ever
sent to Claude: the slice exports nothing to `servis/`, and `gizlilik/hazirla` drops every Gelir money field.
The lawyer's own typed amounts in an Asistan question are not masked (Q-07). The agreed fee is never sent to `ictihat` (Y-09); the
AAÜT comparison is local (Q-27). No Gelir amount appears in a refusal's `p`, an activity line, a log, an error report or
an inbox text — the UI shows amounts it reads from the store. The waiting list may keep Gelir values on the device for
the retry (Q-09).

## 1. Purpose and screens

Mali › **Gelir**: the TAHSILAT ledger is the master; the year grid (tab `{yil}`, one block of (AD, NET) pairs per month
with a TOPLAM row whose SUM range bounds the block) is a view the app keeps filled (K-117). Mali › **Anlaşmalar**: fee
agreements (ANLAŞMA) with their instalments in TAKSİTLER (K-118). Screens per old `EKRAN-GOREVLERI.md` screen 5: the
12-month strip, the ledger grid, Tahsilat ekle sheet, Anlaşma sheet, agreement cards with "Kalanı gir" / "Ödendi olarak
işaretle" / "Hatırlat".

## 2. User jobs

1. Record a payment (optionally against an instalment) and see the month grid updated in the same save.
2. Correct or remove a payment; the grid pair and the instalment follow.
3. Record a fee agreement with an instalment plan that sums to the kuruş; change the plan later without touching paid
   instalments (K-166).
4. Resolve a value someone typed by hand into the grid: "Tahsilat olarak eklensin mi?" (K-117).
5. See totals by month, unlinked payments, overdue instalments.

## 3. Commands

Pure planners `(store, girdi, simdi, kim) → Plan | Red`. Gelir commands mark no row `kirli` (no Calendar / Drive
follow-up; a MAKBUZ is a link the user picked). SON GÜNCELLEME is stamped by the executor. Undo = `geriAl(komutId)`: the
inverse restores the ledger row, the grid cells (and an inserted grid row), the instalment, and deletes the SİLİNENLER rows
the plan added. Grid cells are positional (no kayıt no): their steps need the step kinds of §7 G-1.

### 3.1 `tahsilatKaydet`

Input `{ muvekkil; tarih; net: Kurus; dosya?; aciklama?; anlasma?; taksit?; brut?: Kurus; para?: "TL" | "EUR" | "USD";
dovizNet?: Kurus; dovizBrut?: Kurus; kur?: string; kdv?: Kurus; stopaj?: Kurus; esmm?: boolean; yontem?: "havale" |
"nakit" | "kart" | "cek"; makbuz?; not?; sorumlu? }`.

Validation, in order (`old: 170-motor-eylem.js:2474-2545`):
`muvekkil` unknown → `muvekkil_yok`; `tarih` invalid → `tarih_gecersiz`; every money field not an integer →
`tutar_kurus_degil`, ≤ 0 → `tutar_gecersiz` (alanlar names the field); `kur` not a positive decimal → `kur_gecersiz`;
`para` → `para_birimi_gecersiz`; `yontem` → `odeme_sekli_gecersiz`; `dosya` unknown → `dosya_yok`, not of this müvekkil
(main or additional) → `dosya_muvekkile_ait_degil`; `taksit` without `anlasma` → `taksit_anlasmasiz`; `anlasma` unknown →
`anlasma_yok`, other müvekkil → `anlasma_muvekkile_ait_degil`, DURUM Silindi → `anlasma_silinmis`; `taksit` not in the
plan → `taksit_yok`, DURUM Ödendi or TAHSİLAT NO filled → `taksit_odenmis`; ANLAŞMA NO / TAKSİT NO column missing while
`anlasma` given → `sutun_yok`.

Planned cells:

1. `ekle` TAHSILAT: KAYIT NO new `T-…`; TARİH; AY (month name of TARİH); MÜVEKKİL (the müvekkil's name); MÜVEKKİL NO; DOSYA
   NO; AÇIKLAMA; NET (TL) `net`; BRÜT (TL), KDV, STOPAJ, DÖVİZ TUTARI, DÖVİZ BRÜT (Kurus, when given; KDV / STOPAJ are
   values the app writes, Q-05); PARA BİRİMİ; KUR; e-SMM ("Evet" / "Hayır"); ÖDEME ŞEKLİ (label "Havale / EFT", "Nakit",
   "Kredi kartı", "Çek / senet"); SORUMLU; MAKBUZ; NOT; ANLAŞMA NO; TAKSİT NO (without a leading "t"); DURUM "Geçerli";
   AY TABLOSU HÜCRESİ = the pointer from step 2 (empty when no pair is placed).
2. The grid steps of `izgaraPlani(store, null, yeniSatir)` (§5.2), in the same plan.
3. Instalment named → `yaz` TAKSİTLER `<anlaşma>/<no>`: DURUM Bekliyor → Ödendi, TAHSİLAT NO "" → the new kayıt no.

Warnings: from `izgaraPlani` (`izgara_yil_yok`); `taksit_tutari_farkli` when `net` ≠ the instalment's TUTAR (partial or
over-payment is allowed; the instalment is still marked Ödendi).

Örnekler (fixture G at the end of §3):

| # | Given | Input | Expected |
|---|---|---|---|
| K1 | G | `{muvekkil:"M-0101", tarih:"2026-11-18", net:1000000, dosya:"D-0118", anlasma:"A-0201-k1", taksit:"2", yontem:"havale"}` | `ekle` TAHSILAT: KAYIT NO T-new, TARİH 2026-11-18, AY Kasım, MÜVEKKİL Ayşe Yılmaz, MÜVEKKİL NO M-0101, DOSYA NO D-0118, NET (TL) 1000000, ÖDEME ŞEKLİ "Havale / EFT", DURUM Geçerli, ANLAŞMA NO A-0201-k1, TAKSİT NO 2, AY TABLOSU HÜCRESİ "2026!W7:X7"; grid `2026!W7` ""→"AYŞE YILMAZ", `2026!X7` ""→1000000; `yaz` TAKSİTLER A-0201-k1/2 DURUM Bekliyor→Ödendi, TAHSİLAT NO ""→T-new; kirli [] |
| K2 | G | `{muvekkil:"M-0101", tarih:"2026-11-18", net:250000}` | `ekle` TAHSILAT (no DOSYA NO, no ANLAŞMA) + grid W7:X7 = "AYŞE YILMAZ", 250000; kirli [] |
| K3 | G | K2 with `net:0` | Red `tutar_gecersiz`, alanlar ["net"] |
| K4 | G | K2 with `net:2500.5` | Red `tutar_kurus_degil`, alanlar ["net"] |
| K5 | G | K1 with `taksit:"1"` | Red `taksit_odenmis` |
| K6 | G | K2 with `taksit:"2"` | Red `taksit_anlasmasiz` |
| K7 | G | K2 with `dosya:"D-0140"` (M-0102's) | Red `dosya_muvekkile_ait_degil` |
| K8 | G | K1 with `muvekkil:"M-0102"` | Red `dosya_muvekkile_ait_degil` (dosya checked before anlaşma) |
| K9 | G | `{muvekkil:"M-0102", tarih:"2026-11-18", net:100000, anlasma:"A-0201-k1"}` | Red `anlasma_muvekkile_ait_degil` |
| K10 | G | K1 with `net:900000` | as K1 with NET 900000 and grid X7 = 900000; uyarilar [`taksit_tutari_farkli`] |
| K11 | G | K2 with `para:"GBP"` | Red `para_birimi_gecersiz` |
| K12 | G | K2 with `tarih:"2027-01-08"`, no tab "2027" | `ekle` TAHSILAT with AY Ocak, AY TABLOSU HÜCRESİ ""; no grid step; uyarilar [`izgara_yil_yok`] (the format step opens 2027; then `izgaraYerlestir`) |
| K13 | G with KASIM rows 5–14 all used (T-0660-k1's pair at W14:X14) | K2 input | `satirAc` 2026 before row 14 (inside the SUM range; TOPLAM moves to row 16); `yaz` T-0660-k1 AY TABLOSU HÜCRESİ "2026!W14:X14"→"2026!W15:X15" (and every other ledger pointer on rows ≥ 14 of tab 2026); grid W14:X14 = "AYŞE YILMAZ", 250000; new row's pointer "2026!W14:X14" |
| K14 | G | K2 with `muvekkil:"M-0999"` | Red `muvekkil_yok` |

Sources: `old: 170-motor-eylem.js:2444-2562`, `164-motor-gelir.js:1-13`; `R1-MOTOR.md` §16 items 1, 3.

### 3.2 `tahsilatDuzenle`

Input `{ kayitNo; alanlar: Partial<{ tarih; net; muvekkil; dosya; aciklama; brut; kdv; stopaj; para; dovizNet; dovizBrut;
kur; esmm; yontem; makbuz; not; sorumlu }> }`. ANLAŞMA NO / TAKSİT NO cannot be edited (`taksit_baglantisi_degismez`:
"Silip yeniden ekleyin") — an edit would have to move the Ödendi mark (old gap, `R1-MOTOR.md` §16 "still not covered").

Validation: `tahsilat_yok`; DURUM Silindi → `tahsilat_silinmis`; the field checks of 3.1 on the resulting row (a new
müvekkil must still own the row's dosya and anlaşma); nothing changes → `degisiklik_yok`.

Planned: `yaz` the changed ledger cells (AY too when TARİH's month changes; MÜVEKKİL with MÜVEKKİL NO); then
`izgaraPlani(store, onceki, sonraki)`: amount → NET rewritten in place; client → AD rewritten; month or year → old pair
cleared (no SİLİNENLER copy: a move is not a deletion) and a new pair placed, pointer rewritten; a pair whose NET already
differs from the ledger's old NET is never overwritten (warning `izgara_farki`); a row with no pair places none (warning
`izgara_yok`).

| # | Given | Input | Expected |
|---|---|---|---|
| D1 | G | `{kayitNo:"T-0650-k1", alanlar:{net:1100000}}` | `yaz` T-0650-k1 NET (TL) 1000000→1100000; grid `2026!T5` 1000000→1100000 |
| D2 | G | `{kayitNo:"T-0650-k1", alanlar:{tarih:"2026-11-03"}}` | `yaz` TARİH 2026-10-05→2026-11-03, AY Ekim→Kasım, AY TABLOSU HÜCRESİ "2026!S5:T5"→"2026!W7:X7"; grid S5 "AYŞE YILMAZ"→"", T5 1000000→"", W7 ""→"AYŞE YILMAZ", X7 ""→1000000; no SİLİNENLER row |
| D3 | G with `2026!T5` hand-edited to 950000 | D1 input | `yaz` NET only; no grid step; uyarilar [`izgara_farki`] |
| D4 | G | `{kayitNo:"T-0650-k1", alanlar:{aciklama:"Ekim taksidi"}}` | `yaz` AÇIKLAMA only; no grid step |
| D5 | G, T-0650-k1 Silindi | D1 input | Red `tahsilat_silinmis` |
| D6 | G | `{kayitNo:"T-0650-k1", alanlar:{net:1000000}}` | Red `degisiklik_yok` |
| D7 | G | `{kayitNo:"T-0650-k1", alanlar:{anlasma:"A-0202-k1"}}` | Red `taksit_baglantisi_degismez` |
| D8 | G | `{kayitNo:"T-0650-k1", alanlar:{muvekkil:"M-0102", dosya:""}}` | Red `anlasma_muvekkile_ait_degil` (the row names A-0201-k1 of M-0101) |
| D9 | G + T-0655-k1 (2026-10-12, M-0101, no dosya, no anlaşma, NET 200000, pointer "2026!S6:T6") | `{kayitNo:"T-0655-k1", alanlar:{muvekkil:"M-0102"}}` | `yaz` MÜVEKKİL Ayşe Yılmaz→Can Demir, MÜVEKKİL NO M-0101→M-0102; grid S6 "AYŞE YILMAZ"→"CAN DEMİR" |

Sources: `R1-MOTOR.md` §16 item 1 and "Choices"; §17 / line 783 (`tahsilatDuzenle` closed in pass 3).

### 3.3 `tahsilatSil`

Input `{ kayitNo; neden }`. Validation: `tahsilat_yok`; `tahsilat_silinmis`; blank `neden` → `silme_nedeni_bos`.
Planned: `sil` mod `durum` (TAHSILAT DURUM Geçerli → Silindi; the row stays, K-107 form); grid pair cleared and copied to
SİLİNENLER with NEDEN `"Tahsilat silindi — <neden>"` (`ekle` SİLİNENLER: the pair's tab, address, AD, NET, the kayıt no);
instalment named → `yaz` DURUM Ödendi → Bekliyor, TAHSİLAT NO → "".

| # | Given | Input | Expected |
|---|---|---|---|
| S1 | G | `{kayitNo:"T-0650-k1", neden:"Mükerrer kayıt"}` | `sil` T-0650-k1 mod durum (DURUM Geçerli→Silindi); grid S5 "AYŞE YILMAZ"→"", T5 1000000→""; `ekle` SİLİNENLER (2026!S5:T5, "AYŞE YILMAZ", 1000000, T-0650-k1, "Tahsilat silindi — Mükerrer kayıt"); `yaz` TAKSİTLER A-0201-k1/1 DURUM Ödendi→Bekliyor, TAHSİLAT NO T-0650-k1→"" |
| S2 | G | `{kayitNo:"T-0650-k1", neden:""}` | Red `silme_nedeni_bos` |
| S3 | G, T-0650-k1 Silindi | S1 input | Red `tahsilat_silinmis` |
| S4 | G with T5 hand-edited to 950000 | S1 input | as S1 but the pair is NOT cleared (it is no longer the app's value); uyarilar [`izgara_farki`] |

Sources: `old: 170-motor-eylem.js:2564-2600`; EKRAN-GOREVLERI screen 5 (d).

### 3.4 `anlasmaKaydet` (new or change)

Input `{ kayitNo?; muvekkil?; tutar?: Kurus; tur?: "aylik" | "dosya" | "basari" | "diger"; aciklama?; dosya?; para?;
tutarTip?: "net" | "brut"; kdv?: boolean; stopaj?: boolean; not?; sozlesme?; sozlesmeTarihi?; esmmGunu?;
taksitler?: TaksitGirdi[] }` with `TaksitGirdi = { vade: string; tutar: Kurus; no?: string }`.

Validation (`old: 170-motor-eylem.js:2779-2850`): `kayitNo` unknown → `anlasma_yok`; DURUM Silindi → `anlasma_silinmis`;
müvekkil unknown → `muvekkil_yok`; new without `tutar` → `tutar_bos`; `tutar` → `tutar_kurus_degil` / `tutar_gecersiz`;
`tur` → `anlasma_turu_gecersiz`; `para`; `tutarTip` → `net_brut_gecersiz`; `dosya` → `dosya_yok`; `taksitler` →
`taksitPlaniKontrol` (§5.3) against the (new) tutar; TAKSİTLER tab missing → `sekme_yok`; tutar changed with no new plan
while a plan exists whose sum ≠ new tutar → `taksit_toplami_tutmuyor` (K-166); nothing changes → `degisiklik_yok`.

Planned: new → `ekle` ANLAŞMA: KAYIT NO new `A-…`, MÜVEKKİL, MÜVEKKİL NO, DOSYA NO, TÜR (label: "Aylık danışmanlık",
"Dosya ücreti", "Başarı / karşı vekâlet", "Arabuluculuk / diğer"), AÇIKLAMA, TUTAR, PARA BİRİMİ, NET / BRÜT, KDV
("Var"/"Yok"), STOPAJ, DURUM "Aktif", SORUMLU `kim`, NOT, SÖZLEŞME, SÖZLEŞME TARİHİ, e-SMM GÜNÜ, ÖDEME PLANI =
`odemePlaniOzeti` (§5.4). Change → `yaz` only the changed cells. `taksitler` → the steps of `taksitPlani` (§5.3).

| # | Given | Input | Expected |
|---|---|---|---|
| A1 | G | `{muvekkil:"M-0102", tutar:3000000, tur:"dosya", dosya:"D-0140", taksitler:[{vade:"2026-12-01",tutar:1000000},{vade:"2027-01-01",tutar:1000000},{vade:"2027-02-01",tutar:1000000}]}` | `ekle` ANLAŞMA A-new: MÜVEKKİL Can Demir, MÜVEKKİL NO M-0102, DOSYA NO D-0140, TÜR "Dosya ücreti", TUTAR 3000000, PARA BİRİMİ TL, DURUM Aktif, SORUMLU Ahmet, ÖDEME PLANI "3 taksit · 01.12.2026"; `ekle` TAKSİTLER A-new/1 (2026-12-01, 1000000, Bekliyor), /2 (2027-01-01, 1000000, Bekliyor), /3 (2027-02-01, 1000000, Bekliyor) |
| A2 | G | A1 with the last `tutar:999999` | Red `taksit_toplami_tutmuyor` |
| A3 | G | A1 with `tutar:0` | Red `tutar_gecersiz` |
| A4 | G | `{kayitNo:"A-0201-k1", tutar:3500000}` | Red `taksit_toplami_tutmuyor` (plan sums to 3000000) |
| A5 | G | A1 with `tur:"saatlik"` | Red `anlasma_turu_gecersiz` |
| A6 | G without TAKSİTLER tab | A1 input | Red `sekme_yok` |
| A7 | G | `{kayitNo:"A-0201-k1", not:"Sözleşme imzalandı"}` | `yaz` A-0201-k1 NOT ""→"Sözleşme imzalandı" |
| A8 | G | `{muvekkil:"M-0102", tutar:1000000, tur:"aylik"}` (no plan) | `ekle` ANLAŞMA, ÖDEME PLANI "" (aylık plan text needs `esmmGunu` / start; §7 G-5) |

### 3.5 `taksitDegistir` (K-118, K-166)

Input `{ anlasma; taksitler: TaksitGirdi[] }` (the whole plan, paid ones included).
Validation: `anlasma_yok`; `anlasma_silinmis`; `sekme_yok`; `taksitPlaniKontrol` against the anlaşma TUTAR; a paid
instalment (DURUM Ödendi or TAHSİLAT NO) missing from the list → `odenmis_taksit_cikarilamaz`; present with another VADE or
TUTAR → `odenmis_taksit_degisemez` (refused before any request, K-166).
Planned: `taksitPlani(store, anlasma, taksitler)` + ÖDEME PLANI.

| # | Given | Input | Expected |
|---|---|---|---|
| P1 | G | `{anlasma:"A-0201-k1", taksitler:[{no:"1",vade:"2026-10-05",tutar:1000000},{no:"2",vade:"2026-11-20",tutar:1000000},{no:"3",vade:"2026-12-20",tutar:500000},{vade:"2027-01-20",tutar:500000}]}` | `yaz` /2 VADE 2026-11-05→2026-11-20; `yaz` /3 VADE 2026-12-05→2026-12-20, TUTAR 1000000→500000; `ekle` /4 (2027-01-20, 500000, Bekliyor); /1 untouched; `yaz` ANLAŞMA ÖDEME PLANI "3 taksit · 05.10.2026"→"4 taksit · 05.10.2026" |
| P2 | G | P1 with /1 `tutar:900000` (and /4 600000) | Red `odenmis_taksit_degisemez` |
| P3 | G | plan without no "1" | Red `odenmis_taksit_cikarilamaz` |
| P4 | G | `[{no:"1",…paid},{no:"2",vade:"2026-11-05",tutar:2000000}]` | `yaz` /2 TUTAR 1000000→2000000; `sil` /3 mod silinenler; ÖDEME PLANI "3 taksit …"→"2 taksit · 05.10.2026" |
| P5 | G | two rows with `no:"2"` | Red `taksit_no_tekrar` |
| P6 | G | a row with `vade:"2026-13-01"` | Red `vade_gecersiz` |

Sources: `old: 170-motor-eylem.js:2853-2895`; `R1-MOTOR.md` §16 item 3.

### 3.6 `izgaraOnerisiUygula` (K-117)

Input `{ oneri: OneriKimligi; secim: "defter" | "izgara" }` where the proposal comes from `izgaraOnerileri` (§4) and
carries the pair's tab, address, AD and NET as read.

- `izgara_onerisi` + "izgara" → `ekle` TAHSILAT adopting the pair: TARİH "" (unknown), AY = the block's month, MÜVEKKİL =
  the pair's AD, MÜVEKKİL NO "" (never guessed from a name, K-117), NET = the pair's NET, DURUM Geçerli, AY TABLOSU HÜCRESİ
  = the pair's address; no grid step (the pair is used, never a second one).
- `izgara_onerisi` + "defter" → the pair cleared and copied to SİLİNENLER (NEDEN "Ay tablosundan kaldırıldı: defterde
  yok").
- `izgara_farki` + "defter" → grid NET = the ledger's NET. + "izgara" → `yaz` TAHSILAT NET = the pair's NET.

Validation: proposal not found any more → `oneri_eskidi`; the pair's cells differ from the proposal's read values → the
executor's `cakisma` (the `once` values are the proposal's).

| # | Given | Input | Expected |
|---|---|---|---|
| O1 | G (pair 2026!W8:X8 "CAN DEMİR" 500000, no ledger row) | `{oneri:"izgara_onerisi:2026!W8:X8", secim:"izgara"}` | `ekle` TAHSILAT T-new: TARİH "", AY Kasım, MÜVEKKİL "CAN DEMİR", MÜVEKKİL NO "", NET (TL) 500000, DURUM Geçerli, AY TABLOSU HÜCRESİ "2026!W8:X8"; no grid step |
| O2 | G | `{oneri:"izgara_onerisi:2026!W8:X8", secim:"defter"}` | grid W8 "CAN DEMİR"→"", X8 500000→""; `ekle` SİLİNENLER (2026!W8:X8, "CAN DEMİR", 500000, "Ay tablosundan kaldırıldı: defterde yok") |
| O3 | G with T5 = 950000 | `{oneri:"izgara_farki:T-0650-k1", secim:"defter"}` | grid T5 950000→1000000 |
| O4 | G with T5 = 950000 | `{oneri:"izgara_farki:T-0650-k1", secim:"izgara"}` | `yaz` T-0650-k1 NET (TL) 1000000→950000; no grid step |
| O5 | G | `{oneri:"izgara_onerisi:2026!W9:X9", secim:"izgara"}` | Red `oneri_eskidi` |

### 3.7 `izgaraYerlestir`

Input `{ kayitNo }`: places the pair of a Geçerli ledger row that has none (inbox `izgara_eksik`; closes the old gap
`R1-MOTOR.md` §16 "still not covered"). Validation: `tahsilat_yok`; `tahsilat_silinmis`; pointer already set →
`izgara_zaten_var`; year tab missing → `izgara_yil_yok`. Planned: `izgaraPlani(store, null, row)` + `yaz` AY TABLOSU
HÜCRESİ. Example: K12's row after the 2027 tab exists → grid `2027!<OCAK block first free>` = "AYŞE YILMAZ", 250000.

### 3.8 `anlasmaSil` (K-161)

The row stays. DURUM becomes Silindi. Unpaid instalments are copied to SİLİNENLER. A paid instalment, or a tahsilat that points at this anlaşma, refuses the command.

- **Girdi:** `{ kayitNo: string; neden: string }`.
- **Doğrulama:** unknown → `anlasma_yok`. Already Silindi → `anlasma_silinmis`. Blank `neden` → `zorunlu_alan`. Any TAKSİTLER row of this anlaşma with DURUM Ödendi or a TAHSİLAT NO → `odenmis_taksit_var`. Any TAHSILAT row whose ANLAŞMA NO is this kayıt → `tahsilat_bagli`.
- **Plan:** `yaz` ANLAŞMA DURUM → "Silindi". For each unpaid instalment, `sil` mod `silinenler` (the source instalment row stays; a copy goes to SİLİNENLER with NEDEN the given reason). Paid instalments are not in the plan because the command already refused.
- **kirli:** the anlaşma row and each unpaid instalment.
- **Geri al:** DURUM back to Aktif, and the SİLİNENLER copies are not a second delete; the inverse marks those copies' purpose in the activity line and does not remove them. The unpaid instalment rows stay as they were.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| L1 | G, A-0201-k1 with instalment 1 Ödendi and 2–3 Bekliyor, no tahsilat pointing at it besides the paid one | `{kayitNo:"A-0201-k1", neden:"Yanlış müvekkil"}` | Red `odenmis_taksit_var` |
| L2 | an anlaşma A-0300 with three Bekliyor instalments and no tahsilat | `{kayitNo:"A-0300", neden:"Yanlış müvekkil"}` | DURUM Aktif→Silindi; three SİLİNENLER copies; the three source rows stay |
| L3 | A-0300 already Silindi | L2 input | Red `anlasma_silinmis` |
| L4 | A-0300 and T-0700 ANLAŞMA NO A-0300 | L2 input | Red `tahsilat_bagli` |

### 3.9 Anlaşmalar buttons (K-171)

These are screen jobs. They do not add a writer. Each one calls a command that already exists.

| Button | When | What it opens |
|---|---|---|
| Ödendi olarak işaretle | instalment is Bekliyor or Gecikti, anlaşma is Aktif | `tahsilatKaydet` with müvekkil, dosya, net = the instalment tutar, anlaşma no, taksit no, tür the lawyer picks, tarih the lawyer picks. The button does not invent "Vekâlet ücreti" or today's date. |
| Kalanı gir | the same unpaid instalment | the same `tahsilatKaydet` sheet, pre-filled, so the lawyer can type a smaller net |
| Hatırlat | instalment Gecikti and the dosya exists | a Gmail draft only (`gmail.taslakOlustur`), konu "Ödeme hatırlatması", then `yazismaKaydet`. Never a send. |
| AAÜT | the anlaşma tutar is below the local Resmî tablolar minimum | the line "AAÜT altında · <asgari> · <tablo tarihi>". The comparison is local. No model call. Sample tables show "Önce resmî değerleri girin" and no minimum (D-44). |

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| N1 | instalment 2 Bekliyor, tutar 1000000 | Ödendi olarak işaretle, tarih 2026-11-23, tür "Dosya ücreti" | the `tahsilatKaydet` input carries that tarih, tür, net 1000000, taksit no 2 |
| N2 | the same instalment | Kalanı gir | the sheet opens with net empty and the instalment no filled |
| N3 | instalment Gecikti, dosya D-0118 | Hatırlat | one Gmail draft; `yazismaKaydet`; no send |
| N4 | tutar below the local minimum dated 2026-01-01 | the card | the line includes "AAÜT altında" and "01.01.2026" |
| N5 | only sample tariff rows | the card | "Önce resmî değerleri girin"; no "AAÜT altında" |

### Fixture G

`simdi` 2026-11-20 10:00, `kim` Ahmet. Müvekkil M-0101 "Ayşe Yılmaz", M-0102 "Can Demir". Dosya D-0118 (M-0101), D-0140
(M-0102). TAHSILAT: T-0650-k1 — 2026-10-05, AY Ekim, M-0101, D-0118, NET 1000000, ANLAŞMA NO A-0201-k1, TAKSİT NO 1,
AY TABLOSU HÜCRESİ "2026!S5:T5", DURUM Geçerli. Tab "2026": EKİM block columns S:T, KASIM block W:X, rows 5–14 inside each
block's SUM range, TOPLAM on row 15; `2026!S5:T5` = "AYŞE YILMAZ", 1000000; KASIM rows 5–6 hold other linked pairs, row 7
free, row 8 holds a hand-typed "CAN DEMİR", 500000 with no ledger row. ANLAŞMA A-0201-k1: M-0101, D-0118, TÜR Dosya ücreti,
TUTAR 3000000, DURUM Aktif, ÖDEME PLANI "3 taksit · 05.10.2026". TAKSİTLER: A-0201-k1/1 2026-10-05 1000000 Ödendi
T-0650-k1; /2 2026-11-05 1000000 Bekliyor; /3 2026-12-05 1000000 Bekliyor. The grid addresses are illustrative; the
layout is read from the sheet (K-116).

## 4. Queries

| Query | Params | Output | Rules |
|---|---|---|---|
| `gelirDefteri` | `{ ara?; ay?: "YYYY-MM"; baglanmamis?: boolean }` | ledger rows + `{ sayi, toplam: Kurus }` | Silindi rows excluded from totals and shown struck through; `baglanmamis` = MÜVEKKİL NO empty; default sort TARİH desc |
| `son12Ay` | `bugun` | 12 × `{ ay, toplam: Kurus }` + `{ toplam, aylikOrtalama: Kurus }` | Geçerli rows by TARİH month (AY for a row without TARİH); integer sums; average = `bol` share of the total (no float) |
| `anlasmaListesi` | `{ muvekkil? }`, `bugun` | anlaşma + taksit rows with `durum: "Ödendi" \| "Gecikti" \| "Bekliyor"`, `odenenOran` (integer percent, floor) | Gecikti = not paid and VADE < bugun; DURUM Silindi hidden |
| `siradakiTaksit` | `muvekkil`, `bugun` | the earliest unpaid instalment `{ anlasma, no, vade, tutar }` or null | the "Sıradaki taksit" hint and "Kalanı gir" prefill |
| `izgaraOnerileri` | — | `{ id, tur: "izgara_onerisi" \| "izgara_farki" \| "izgara_eksik", sekme, adres, ad, izgara?: Kurus, defter?: Kurus, kayitNo? }[]` | pair ↔ ledger link: the AY TABLOSU HÜCRESİ pointer, else month + name (Turkish fold) + kuruş unique on both sides; a Silindi row claims no pair; `izgara_eksik` = Geçerli row of a read year with no pair. Read-only, nothing applied |

Examples: G → `anlasmaListesi({muvekkil:"M-0101"})` = A-0201-k1 with /1 Ödendi, /2 Gecikti (05.11 < 20.11), /3 Bekliyor,
odenenOran 33; `siradakiTaksit("M-0101")` = A-0201-k1/2; `izgaraOnerileri()` = [`izgara_onerisi` 2026!W8:X8];
`son12Ay` for Ekim 2026 = 1000000.

## 5. Pure functions

### 5.1 Money (`cekirdek/para`, K-164, K-165)

- `kurusOku(metin) → Kurus | Red`: "12.500,50" → 1250050; "12500" → 1250000; "0,3" → 30; "12,505" → Red `fazla_ondalik`
  (refused, never rounded); "abc" / "" → Red `tutar_okunamadi`. Cell numbers from the sheet: `Math.round(x*100)` only when
  `|x*100 − round| < 1e-6`, else `fazla_ondalik`.
- `topla(a, b, …)`: integer sum (0,1 + 0,2 = 30 kuruş exactly).
- `bol(toplam, n) → Kurus[]`: n shares summing to `toplam`, the first `toplam mod n` shares one kuruş larger:
  `bol(1000000, 3)` = [333334, 333333, 333333]; `bol(100, 3)` = [34, 33, 33]. Used by the Anlaşma sheet's "Taksit sayısı".
- `oranla(tutar, bp)`: percentage in basis points, integer result rounded half-up only at the end: `oranla(1000000, 2000)`
  (20 %) = 200000.
- `paraYaz(kurus)` → "12.500,50 TL" (display only).

### 5.2 `izgaraPlani(store, once: Tahsilat | null, sonra: Tahsilat | null) → { adimlar; uyarilar }`

The grid as a derived view (K-117), planned in the same plan as the ledger row (no second write path):

1. Pair of `once` = the cells at its pointer, else the unique month + name + kuruş match.
2. Remove (`sonra` Silindi or null): pair cleared + SİLİNENLER copy — only when the pair still equals `once`'s AD and NET;
   else warning `izgara_farki`, nothing.
3. Add (`once` null): tab `{yil}` of TARİH (AY when no TARİH) missing → warning `izgara_yil_yok`, no step. Else the month
   block's first row inside its SUM range with empty AD and NET → AD = the client's name in upper case (Turkish), NET =
   net; block full → `satirAc` at the range's last row (inside the range, so SUM widens) and every ledger pointer in that
   tab on a row ≥ the inserted row rewritten +1; the ledger row's pointer = the pair's address.
4. Change: pair differs from `once` → warning `izgara_farki`, nothing. No pair → warning `izgara_yok`, nothing. Same month
   → rewrite NET (amount changed) and/or AD (client changed). Other month / year → clear the old pair (no SİLİNENLER) and
   place as in 3.
5. Undo data is the plan's inverse (cells, the inserted row, SİLİNENLER rows).

Examples: K1 (add, W7 free), K13 (block full), D1 (amount), D2 (month move), D3 (differs), S1 (remove), S4 (remove of a
differing pair). A year without a tab is opened by a numbered format step (copy of the latest earlier year tab, payments
cleared, at most next year) before the plan (§7 G-2).

### 5.3 `taksitPlaniKontrol(liste, tutar)` and `taksitPlani(store, anlasma, liste)` (K-118, K-166)

`taksitPlaniKontrol`: at least one row (else `taksit_listesi_bos`); every `vade` a valid date (`vade_gecersiz`); every
`tutar` an integer > 0 (`tutar_kurus_degil` / `tutar_gecersiz`); numbers (given or assigned 1…n after the highest existing,
compared without a leading "t") unique (`taksit_no_tekrar`); `topla(tutar…)` = anlaşma tutar exactly
(`taksit_toplami_tutmuyor`). Example: [1000000, 1000000, 1000000] vs 3000000 → ok; vs 3000001 → Red.

`taksitPlani`: replaced as a set — unpaid instalments kept in place and rewritten where VADE / TUTAR changed; new numbers
`ekle` at the tab's end (DURUM Bekliyor); unpaid numbers dropped `sil` mod silinenler; a paid one is never touched
(`taksitDegistir` refused earlier). Examples P1, P4.

### 5.4 `odemePlaniOzeti(anlasma, taksitler)` (ÖDEME PLANI, derived)

Aylık: `"Her ayın <gün>. günü · <başlangıç>[ – <bitiş> | →]"`; more than one instalment: `"<n> taksit · <ilk vade
GG.AA.YYYY>"`; one: its vade; none: "". Examples: G → "3 taksit · 05.10.2026"; P1 → "4 taksit · 05.10.2026".

## 6. Inbox items produced

Texts carry no amount (K-167); the UI shows amounts from the store when the item is opened.

| Kod | Text | Buttons |
|---|---|---|
| `izgara_onerisi` | "Ay tablosuna elle yazılmış değer (<ay> · <ad>): tahsilat olarak eklensin mi?" | "Tahsilat olarak ekle" / "Tablodan kaldır" → `izgaraOnerisiUygula` |
| `izgara_farki` | "Ay tablosundaki tutar defterdekinden farklı (<kayıt no>)" | "Defterdeki doğru" / "Tablodaki doğru" → `izgaraOnerisiUygula` |
| `izgara_eksik` | "Tahsilat ay tablosunda yok (<kayıt no>)" | "Ay tablosuna yerleştir" → `izgaraYerlestir` |
| `tahsilat_baglanmamis` | "N tahsilat bir müvekkile bağlı değil" | opens the filtered ledger (edit → `tahsilatDuzenle`) |
| `taksit_gecikti` | "<müvekkil> · <n>. taksit gecikti (vade GG.AA.YYYY)" | "Kalanı gir" → Tahsilat sheet → `tahsilatKaydet` · "Hatırlat" (Müvekkile yaz) |
| `gelir_yil_sekmesi` | "<yıl> gelir sekmesi açılsın mı?" | format step |

## 7. Açık sorular

Defaults built; Y-20, Y-23, Y-25 settle the owner rules:

- **G-1 Positional cells in a Plan.** The grid has no kayıt no: MIMARI §3 `Adim` (`yaz` by RowRef, `ekle`, `sil`) cannot
  express "cell 2026!W7", "insert a row inside the SUM range", or a SİLİNENLER copy of a pair. Needed: `{ tur: "hucre";
  sekme; adres; once; sonra }` and `{ tur: "satirAc"; sekme; satir }` with the same once/sonra conflict rule. MIMARI change.
- **G-2 Year tab creation.** Old: opened inside the write (duplicateSheet). MIMARI §6 makes it a format step; the ledger row
  is written without its pair until then (`izgara_yil_yok` → `izgaraYerlestir`). Confirm this order is acceptable for K-117
  ("the app keeps the grid filled").
- **G-3 `tahsilatDuzenle` of ANLAŞMA NO / TAKSİT NO** refused (delete and re-add). Confirm.
- **G-4 `anlasmaSil`** is §3.8. The four Anlaşmalar buttons are §3.9. "Pasifleştir" is not a separate command: DURUM Silindi is the retirement.
- **G-5 Aylık danışmanlık plan text** needs a start day / e-SMM günü not in the old action inputs.
- **G-6 AAÜT column** is derived from the Resmî tablolar (Q-26, local per Q-27); its function belongs to the `ayar` /
  Hukuk slice. This slice only calls it.
- **G-7 Kayıt no prefix.** The old program used "T-" for both tahsilat and tebligat (different files). The data contract
  decides.
- **G-8 Partial payment of an instalment** (`taksit_tutari_farkli`) still marks it Ödendi (old behaviour). Confirm or make
  "Kalanı gir" split the instalment.

## 8. Codes used

| Kod | Kind | Turkish text |
|---|---|---|
| `muvekkil_yok` | red | "Müvekkil bulunamadı." |
| `tarih_gecersiz` | red | "Tarih GG.AA.YYYY olmalı." |
| `tutar_kurus_degil` | red | "Tutar kuruş olarak tam sayı olmalı." |
| `tutar_gecersiz` | red | "{alan} sıfırdan büyük olmalı." |
| `tutar_bos` | red | "Tutarı yazın, örnek 12.500,00." |
| `fazla_ondalik` | red | "Tutar en çok iki ondalık (kuruş) olabilir." |
| `tutar_okunamadi` | red | "Tutar okunamadı." |
| `kur_gecersiz` | red | "Kur sıfırdan büyük bir sayı olmalı." |
| `para_birimi_gecersiz` | red | "Para birimi TL, EUR ya da USD olmalı." |
| `odeme_sekli_gecersiz` | red | "Ödeme şekli geçersiz." |
| `dosya_yok` | red | "Dosya bulunamadı." |
| `dosya_muvekkile_ait_degil` | red | "Dosya bu müvekkile ait değil." |
| `taksit_anlasmasiz` | red | "Taksit no yalnız bir anlaşma ile yazılır." |
| `anlasma_yok` | red | "Anlaşma bulunamadı." |
| `anlasma_muvekkile_ait_degil` | red | "Anlaşma bu müvekkilin değil." |
| `anlasma_silinmis` | red | "Anlaşma silinmiş." |
| `anlasma_turu_gecersiz` | red | "Tür: Aylık danışmanlık, Dosya ücreti, Başarı / karşı vekâlet ya da Arabuluculuk / diğer." |
| `net_brut_gecersiz` | red | "Net ya da brüt seçin." |
| `taksit_yok` | red | "Anlaşmada bu taksit yok." |
| `taksit_odenmis` | red | "Bu taksit zaten ödenmiş." |
| `taksit_baglantisi_degismez` | red | "Anlaşma / taksit bağlantısı değiştirilemez; tahsilatı silip yeniden ekleyin." |
| `taksit_listesi_bos` | red | "Ödeme planında en az bir taksit olmalı." |
| `vade_gecersiz` | red | "Vade tarihi geçersiz." |
| `taksit_no_tekrar` | red | "Aynı taksit numarası iki kez yazılmış." |
| `taksit_toplami_tutmuyor` | red | "Taksitlerin toplamı anlaşma tutarına kuruşu kuruşuna eşit olmalı." |
| `odenmis_taksit_degisemez` | red | "Ödenmiş taksitin vadesi ve tutarı değiştirilemez." |
| `odenmis_taksit_cikarilamaz` | red | "Ödenmiş taksit plandan çıkarılamaz." |
| `tahsilat_yok` | red | "Tahsilat bulunamadı." |
| `tahsilat_silinmis` | red | "Tahsilat silinmiş." |
| `silme_nedeni_bos` | red | "Silme nedeni yazılmalı." |
| `oneri_eskidi` | red | "Bu öneri artık geçerli değil; tablo yeniden okundu." |
| `izgara_zaten_var` | red | "Bu tahsilat ay tablosunda zaten var." |
| `degisiklik_yok` | red | "Değişen bir şey yok." |
| `sutun_yok` / `sekme_yok` | red | "Bu gelir tablosu güncellenmeli: '{baslik}' yok." |
| `izgara_yil_yok` | uyarı / red | "{yil} ay tablosu yok; tahsilat deftere yazıldı, ay tablosuna sonra yerleşecek." |
| `izgara_farki` | uyarı / inbox | "Ay tablosundaki tutar elle değiştirilmiş; ay tablosuna dokunulmadı." |
| `izgara_yok` | uyarı | "Bu tahsilatın ay tablosunda yeri yok; ay tablosuna dokunulmadı." |
| `taksit_tutari_farkli` | uyarı | "Tahsilat taksit tutarından farklı; taksit ödendi sayıldı." |
| `izgara_onerisi`, `izgara_eksik`, `tahsilat_baglanmamis`, `taksit_gecikti`, `gelir_yil_sekmesi` | inbox | see §6 |
