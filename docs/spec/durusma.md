# Slice `durusma` — Takvim and hearings

Architecture: `docs/MIMARI.md` (wins). Decisions: K-078, K-150, K-221…227, K-310, Q-20, Q-37 (old repo
`docs/URUN-KARARLARI.md`, `docs/codex/05-KARAR-ISTEYEN-SORULAR.md`; a Q answer beats a K decision). Headings below are the
old sources' (`old: src/app/132-tablo-durusma.js:257-347`); `docs/sozlesme/` is authoritative once frozen. `KAYIT NO` stands
for the office profile's kayıt-no heading (e.g. "KCD NO").

## 1. Purpose and screens

One calendar of hearings, süreler, görevler and toplantılar (Takvim), and the hearing records behind it. Hearings live in
the Duruşma file: upcoming ones in DURUŞMALAR, past ones in `BİTEN {yil}` (one rule, K-078). Google Calendar is the third
side: the sheet wins; Calendar changes are only reported (K-221, K-222). Screens (old `docs/denetim/EKRAN-GOREVLERI.md`
screen 4):

- **Takvim** — Hafta / Ay / Liste; kind chips Duruşma · Süre · Görev · Toplantı; Benim / Herkes; büro chip; sync chip
  "Google Takvim ile eşit" / "Takvim'e ulaşılamıyor"; a past hearing without result is marked "Sonucu gir".
- **Takvim kaydı sheet** — new / edit hearing (Tür segmented Duruşma / Toplantı; Toplantı is a görev row, see `kayitlar.md`).
- **Duruşma sonucu sheet** — three steps "Ne oldu? · Ayrıntı · Sonraki adım" (K-150), one command on save.
- Dosya page › İş tab and Bugün read the same queries.

Fixed values: DURUŞMA ŞEKLİ = Fiziki | e-Duruşma (Q-37: no SEGBİS). SONUÇ TÜRÜ written by the app = Ertelendi | Ara karar |
Karar | Yapılamadı; read-only words also accepted from the sheet: İptal, Bilirkişi, Tanık, Keşif, Diğer
(`old: 132-tablo-durusma.js:295`). LEHE / ALEYHE = Lehe | Kısmen | Aleyhe.

## 2. User jobs

1. See this week's / month's / next 28 days' hearings, deadlines, tasks and meetings, filtered by kind, person, büro.
2. Add a hearing to a dosya; move it (date / time); fix its other fields; cancel it with a reason.
3. Enter what happened at a hearing in three steps and, in the same save, create the next hearing, the süreler and the
   görevler that follow, and (confirmed) set the dosya to "Karara çıktı".
4. Trust that Google Calendar shows what the sheet says, and be told — never surprised — when someone changed Calendar.
5. Invite colleagues as Calendar guests (only those with an e-mail in EKİP, Q-20).

## 3. Commands

All are pure planners `(store, girdi, simdi, kim) → Plan | Red` (MIMARI §4). `simdi` is the injected Europe/Istanbul clock;
`bugun` = its date. SON GÜNCELLEME is a stamp column filled by the executor and is not listed. New kayıt nos (`E-…`, device
tag) come from the session's number source (see Açık sorular A-1). Undo is always `geriAl(komutId)`; the inverse plan marks
the same rows `kirli` again so the reconciler puts Calendar back.

**Common checks** (used by several commands):

- `tarihKontrol(tarih, saat, kuskuOnay, bugun)`: TARİH must be a valid `YYYY-MM-DD` → else `tarih_gecersiz`; SAAT empty or
  `SS:DD` 00–23 / 00–59 → else `saat_gecersiz`. Plausibility (`old: 132-tablo-durusma.js:102-114`): the date falls on Saturday
  or Sunday, or its year is > this year + 1 or < this year − 3, or the hour is before 07 or after 20 → `durusma_olagan_disi`
  with `p.neden` listing each reason, unless `kuskuOnay: true` (UI "Yine de kaydet").
- `cakisma`: another non-cancelled hearing of the same dosya at the same TARİH and SAAT → `durusma_cakisiyor`.
- Dosya-list mirror: every command that changes a hearing's date, adds or cancels one also plans the dosya row's
  DURUŞMA TARİHİ cell with `sonrakiDurusmaMetni(store', dosya, bugun)` (§5), only when the value changes. That cell is
  in the `dosya` slice's template; the step is an ordinary `yaz`.

### 3.1 `durusmaEkle`

Input `{ dosya: KayitNo; tarih: string; saat?: string; yer?; davaci?; davali?; konu?; ofis?; katilan?: string[];
sekil?: "Fiziki" | "e-Duruşma"; not?; onceki?: KayitNo; takvimKimligi?: string; kuskuOnay?: boolean }`.

Validation, in order: dosya exists → `dosya_yok`; dosya kind arabuluculuk → `arabuluculuk_durusmasi_olmaz` (meetings are
görev rows of tür "Toplantı", K-310); `tarihKontrol`; `durusma_cakisiyor`; `sekil` not in the list → `sekil_gecersiz`;
`onceki` given and not found → `onceki_durusma_yok`; a heading the plan needs is missing → `sutun_yok` (MIMARI §6).

Planned cells: one `ekle` into DURUŞMALAR (or into `BİTEN {yil}` when `tarih < bugun`, the K-078 rule applied at once;
missing tab → refusal `biten_sekmesi_yok` offering the format step):

| Heading | Value |
|---|---|
| KAYIT NO | new `E-…` |
| TARİH / GÜN / SAAT | `tarih` / Turkish day name of `tarih` / `saat` or empty |
| MAHKEME, DOSYA NO, DAVA KONUSU, OFİS | input, else from the dosya: mahkeme, esas no, başlık, büro (filled once) |
| DAVACI / DAVALI | input, else: dosya rol contains "DAVALI" → davacı = karşı taraf, davalı = müvekkil; else the reverse |
| KATILAN | `katilan` joined with ", ", else the dosya's sorumlu, else `kim` |
| DURUŞMA ŞEKLİ, NOT, ÖNCEKİ DURUŞMA | input or empty |
| DOSYA KAYIT NO | `dosya` |
| KAYNAK | `uygulama` |
| TAKVİM KİMLİĞİ | `takvimKimligi` (only when adopting an existing event, §6 item 3) else empty |

Plus the dosya mirror cell. `kirli`: the new hearing row. Warnings (`Yanit.uyarilar`): `davetli_eposta_yok` for every
KATILAN name with no e-mail in EKİP (Q-20: written to KATILAN only, "Davetli olarak eklenemedi: e-postası yok").

Undo: the row is removed (inverse `sil`), mirror restored, row marked `kirli` → reconciler removes the event (marker).

Örnekler (fixture F at the end of this section):

| # | Given | Input | Expected |
|---|---|---|---|
| E1 | F | `{dosya:"D-0118", tarih:"2026-12-10", saat:"10:30"}` | `ekle` DURUŞMALAR: KAYIT NO E-new, TARİH 2026-12-10, GÜN Perşembe, SAAT 10:30, MAHKEME İstanbul 3. İş Mahkemesi, DOSYA NO 2026/412, DAVACI Ayşe Yılmaz, DAVALI Beta A.Ş., DAVA KONUSU İşe iade, OFİS KCD, KATILAN Ahmet, KAYNAK uygulama, DOSYA KAYIT NO D-0118; no mirror step (03.12.2026 stays the next hearing); kirli [E-new] |
| E2 | F | `{dosya:"D-0118", tarih:"2026-11-27", saat:"09:00"}` | as E1 with GÜN Cuma; mirror `yaz` DAVALAR D-0118 DURUŞMA TARİHİ "03.12.2026 10:30" → "27.11.2026 09:00" |
| E3 | F | `{dosya:"D-0999", tarih:"2026-12-10"}` | Red `dosya_yok` |
| E4 | F | `{dosya:"D-0130", tarih:"2026-12-10"}` (arabuluculuk) | Red `arabuluculuk_durusmasi_olmaz` |
| E5 | F | `{dosya:"D-0118", tarih:"2026-12-12"}` (Saturday) | Red `durusma_olagan_disi`, p.neden "duruşma hafta sonuna düşüyor" |
| E6 | F | E5 input + `kuskuOnay:true` | `ekle` with GÜN Cumartesi; kirli [E-new] |
| E7 | F | `{dosya:"D-0118", tarih:"2026-12-10", saat:"21:00"}` | Red `durusma_olagan_disi`, p.neden "saat olağan dışı (21:00)" |
| E8 | F | `{dosya:"D-0118", tarih:"2029-01-08"}` | Red `durusma_olagan_disi`, p.neden "yıl olağan dışı (2029)" |
| E9 | F | `{dosya:"D-0118", tarih:"2026-12-03", saat:"10:30"}` | Red `durusma_cakisiyor` (E-0601-k1) |
| E10 | F | `{dosya:"D-0118", tarih:"2026-12-10", saat:"9:5"}` | Red `saat_gecersiz` |
| E11 | F | `{dosya:"D-0118", tarih:"2026-12-10", sekil:"SEGBİS"}` | Red `sekil_gecersiz` |
| E12 | F | `{dosya:"D-0118", tarih:"2026-12-10", katilan:["Ahmet","Selin"]}` | `ekle` KATILAN "Ahmet, Selin"; uyarilar [`davetli_eposta_yok` (Selin)] |
| E13 | F | `{dosya:"D-0118", tarih:"2026-11-16", saat:"10:00"}` (past) | `ekle` into BİTEN 2026; no mirror change; kirli [E-new] (reconciler: `dokunma`, §5.3) |
| E14 | F minus tab BİTEN 2026 | E13 input | Red `biten_sekmesi_yok` |
| E15 | F | `{dosya:"D-0118", tarih:"2026-12-10", onceki:"E-0000-zz"}` | Red `onceki_durusma_yok` |

Sources: `old: src/app/170-motor-eylem.js:1183-1278`; EKRAN-GOREVLERI screen 4 (e).

### 3.2 `durusmaTasi`

Input `{ kayitNo; tarih?; saat?; kuskuOnay? }`. A move is a date / time edit of the same row (the kayıt no stays; a
postponement with a result is `durusmaSonucGir`).

Validation: hearing exists → `durusma_yok`; SONUÇ or SONUÇ TÜRÜ filled → `sonuc_girilmis`; its TARİH ≤ bugun →
`gecmis_durusma_tasinamaz`; new date and time both equal the old → `degisiklik_yok`; `tarihKontrol`; `durusma_cakisiyor`
(excluding itself).

Planned cells: `yaz` the hearing row: TARİH, SAAT, and GÜN only when the GÜN cell is non-empty (`once` = read value)
(`old: 170-motor-eylem.js:1305-1307`); mirror cell. `kirli`: the hearing row.

| # | Given | Input | Expected |
|---|---|---|---|
| T1 | F | `{kayitNo:"E-0601-k1", tarih:"2026-12-17"}` | `yaz` E-0601-k1: TARİH 2026-12-03→2026-12-17, GÜN Perşembe→Perşembe (no hücre: equal), SAAT unchanged (no hücre); mirror `yaz` DURUŞMA TARİHİ "03.12.2026 10:30"→"17.12.2026 10:30"; kirli [E-0601-k1] |
| T2 | F | `{kayitNo:"E-0601-k1", saat:"14:00"}` | `yaz` SAAT 10:30→14:00; mirror "03.12.2026 10:30"→"03.12.2026 14:00"; kirli [E-0601-k1] |
| T3 | F | `{kayitNo:"E-0601-k1", tarih:"2026-12-03", saat:"10:30"}` | Red `degisiklik_yok` |
| T4 | F | `{kayitNo:"E-0590-k1", tarih:"2026-12-17"}` (16.11.2026, past) | Red `gecmis_durusma_tasinamaz` |
| T5 | F, E-0601-k1 SONUÇ TÜRÜ "Ertelendi" | T1 input | Red `sonuc_girilmis` |
| T6 | F | `{kayitNo:"E-0601-k1", tarih:"2026-12-05"}` (Saturday) | Red `durusma_olagan_disi` |
| T7 | F | `{kayitNo:"E-9999-xx", tarih:"2026-12-17"}` | Red `durusma_yok` |

Sources: `old: 170-motor-eylem.js:1280-1317`. Drag-and-drop in Takvim calls this command with a confirm popover.

### 3.3 `durusmaAlanDuzenle`

Input `{ kayitNo; alanlar: Partial<{ yer; dosyaNo; davaci; davali; konu; ofis; katilan: string[]; sekil; not }> }`.
TARİH / SAAT go through `durusmaTasi`, the result through `durusmaSonucGir`; any of `tarih`, `saat`, `sonuc`, `sonucTuru`,
`lehe`, `takvimKimligi` in `alanlar` → `alan_duzenlenemez`.

Validation: `durusma_yok`; `sekil_gecersiz`; every field equal to the read value → `degisiklik_yok`.
Planned: one `yaz` with only the changed cells. `kirli`: the row when MAHKEME, KATILAN or DURUŞMA ŞEKLİ changed (they shape
the event: location, guests, title); otherwise none. Warnings: `davetli_eposta_yok` as in 3.1.

| # | Given | Input | Expected |
|---|---|---|---|
| A1 | F | `{kayitNo:"E-0601-k1", alanlar:{not:"Tanık getirilecek"}}` | `yaz` NOT ""→"Tanık getirilecek"; kirli [] |
| A2 | F | `{kayitNo:"E-0601-k1", alanlar:{sekil:"e-Duruşma"}}` | `yaz` DURUŞMA ŞEKLİ "Fiziki"→"e-Duruşma"; kirli [E-0601-k1] |
| A3 | F | `{kayitNo:"E-0601-k1", alanlar:{tarih:"2026-12-17"}}` | Red `alan_duzenlenemez`, alanlar ["tarih"] |
| A4 | F | `{kayitNo:"E-0601-k1", alanlar:{yer:"İstanbul 3. İş Mahkemesi"}}` | Red `degisiklik_yok` |

Sources: `old: 170-motor-eylem.js:3241`; EKRAN-GOREVLERI screen 4 (d) "Kaydet (existing hearing)".

### 3.4 `durusmaSonucGir` (the three-step sheet, K-150)

The sheet collects: step 1 **Ne oldu?** (`tur`), step 2 **Ayrıntı** (what `tur` needs), step 3 **Sonraki adım** (checked
proposal rows). Save sends ONE input; the steps are UI only.

Input `{ kayitNo; tur: "Ertelendi" | "Ara karar" | "Karar" | "Yapılamadı"; ozet: string; leheAleyhe?: "Lehe" | "Kısmen" |
"Aleyhe"; sonrakiTarih?; sonrakiSaat?; kuskuOnay?; sureler?: SureBelirleGirdi[]; gorevler?: GorevEkleGirdi[];
durumOnay?: boolean }`. "İptal edildi" in step 1 calls `durusmaIptal` instead.

Validation, in order: `durusma_yok`; already has SONUÇ or SONUÇ TÜRÜ → `sonuc_girilmis`; `tur` not in the list →
`sonuc_turu_gecersiz`; `ozet` blank → `ozet_bos`; `leheAleyhe` with `tur ≠ Karar` → `lehe_yalniz_karar`; value not in the
list → `lehe_gecersiz`; `sonrakiTarih` < the hearing's TARİH → `sonraki_tarih_once`; `tarihKontrol(sonrakiTarih,
sonrakiSaat || SAAT)`; next date clashes → `durusma_cakisiyor`; each `sureler[i]` through the `sure` slice validation
(its code with `alanlar: ["sureler[i]"]`); each `gorevler[i]` through the `kayitlar` slice validation (same form).

Planned cells (one plan, one undo):

1. `yaz` hearing: SONUÇ TÜRÜ = `tur`; SONUÇ = `"<tur> — <ozet>"` (the readable sentence,
   `old: 132-tablo-durusma.js:124-133`); LEHE / ALEYHE = `leheAleyhe` (Karar only).
2. `sonrakiTarih` given → `ekle` new hearing: TARİH / GÜN, SAAT = `sonrakiSaat` or the old SAAT, MAHKEME, DOSYA NO, DAVACI,
   DAVALI, DAVA KONUSU, OFİS, KATILAN, DURUŞMA ŞEKLİ copied from the hearing, ÖNCEKİ DURUŞMA = this kayıt no, KAYNAK
   `uygulama`, DOSYA KAYIT NO.
3. Each `sureler[i]` → the steps the `sure` slice's `sureBelirle` planner returns (SÜRELER row + SÜRELİ İŞ cell).
4. Each `gorevler[i]` → the steps of the `kayitlar` slice's `gorevEkle` planner.
5. `tur = Karar` and `durumOnay` and dosya DURUM ≠ "Karara çıktı" → `yaz` dosya DURUM → "Karara çıktı". `tur = Karar`
   without `durumOnay` → no step; warning `dosya_durumu_onerisi` (the UI shows "Dosya durumu 'Karara çıktı' olsun mu?").
6. The hearing's TARİH < bugun → the BİTEN move steps of `bitenePlanla` (§5.2) for this row. TARİH ≥ bugun → it stays;
   warning `biten_sonra_tasinir` ("Tarihi geçince BİTEN'e taşınır").
7. Mirror cell.

`kirli`: the hearing (its event is kept, re-titled nothing; K-223), the new hearing, each new süre and görev row.

| # | Given | Input | Expected |
|---|---|---|---|
| S1 | F, simdi 2026-12-03 15:00, E-0601-k1 on 2026-12-03 | `{kayitNo:"E-0601-k1", tur:"Ertelendi", ozet:"Tanık dinlenecek", sonrakiTarih:"2027-01-14"}` | `yaz` E-0601-k1 SONUÇ TÜRÜ ""→"Ertelendi", SONUÇ ""→"Ertelendi — Tanık dinlenecek"; `ekle` E-new TARİH 2027-01-14, GÜN Perşembe, SAAT 10:30, ÖNCEKİ DURUŞMA E-0601-k1 (other office fields copied); mirror "03.12.2026 10:30"→"14.01.2027 10:30"; no BİTEN move (date = bugun), uyarilar [`biten_sonra_tasinir`]; kirli [E-0601-k1, E-new] |
| S2 | F, simdi 2026-12-04 09:00 | S1 input | as S1 plus BİTEN move of E-0601-k1 (`ekle` BİTEN 2026 with all its cells incl. the new SONUÇ, then removal from DURUŞMALAR, §5.2); no warning |
| S3 | F, simdi 2026-12-04 | `{kayitNo:"E-0601-k1", tur:"Karar", ozet:"Kabul", leheAleyhe:"Lehe", durumOnay:true}` | `yaz` SONUÇ TÜRÜ "Karar", SONUÇ "Karar — Kabul", LEHE / ALEYHE "Lehe"; `yaz` DAVALAR D-0118 DURUM "Derdest"→"Karara çıktı"; BİTEN move; mirror "03.12.2026 10:30"→""; kirli [E-0601-k1] |
| S4 | as S3 | S3 without `durumOnay` | as S3 without the DURUM step; uyarilar [`dosya_durumu_onerisi`] |
| S5 | F | `{kayitNo:"E-0601-k1", tur:"Ertelendi", ozet:"x", leheAleyhe:"Lehe"}` | Red `lehe_yalniz_karar` |
| S6 | F | `{kayitNo:"E-0601-k1", tur:"Ertelendi", ozet:" "}` | Red `ozet_bos` |
| S7 | F | `{kayitNo:"E-0601-k1", tur:"İptal", ozet:"x"}` | Red `sonuc_turu_gecersiz` (cancel = `durusmaIptal`) |
| S8 | F | `{kayitNo:"E-0601-k1", tur:"Ertelendi", ozet:"x", sonrakiTarih:"2026-12-01"}` | Red `sonraki_tarih_once` |
| S9 | F, simdi 2026-12-04 | `{kayitNo:"E-0601-k1", tur:"Ara karar", ozet:"Bilirkişi incelemesi", sureler:[{kaynak:"uygulama", kuralId:"hmk_kesin", baslangic:"2026-12-03", n:14, birim:"gun", baslik:"Kesin süre: delil listesi", sonGun:"2026-12-17"}], gorevler:[{is:"Delil listesini hazırla", son:"2026-12-15"}]}` | `yaz` SONUÇ TÜRÜ "Ara karar", SONUÇ "Ara karar — Bilirkişi incelemesi"; SÜRELER `ekle` (SON GÜN 2026-12-17, GÜVENLİ SON GÜN 2026-12-17, KURAL hmk_kesin, SÜRE KAYNAĞI uygulama — see `sure.md` §3.1); GÖREVLER `ekle`; DAVALAR SÜRELİ İŞ; BİTEN move; kirli [E-0601-k1, E-new süre, G-new] |
| S10 | as S9 | S9 with `sonGun:"2026-12-18"` | Red `sure_tarihi_uyusmuyor`, alanlar ["sureler[0]"] |
| S11 | F, E-0601-k1 SONUÇ "Ertelendi — …" | S1 input | Red `sonuc_girilmis` |
| S12 | F, simdi 2026-12-04, no tab BİTEN 2026 | S1 input | Red `biten_sekmesi_yok` (the format step adds the tab; see Açık sorular A-3) |

Sources: `old: 170-motor-eylem.js:1343-1517`; EKRAN-GOREVLERI screen 4 (e) "Duruşma sonucu sheet — 3 steps"; K-150.

### 3.5 `durusmaIptal`

Input `{ kayitNo; neden: string }`. Real cancel (K-150): the row goes to SİLİNENLER with NEDEN "İptal — <neden>".

Validation: `durusma_yok`; `neden` blank → `iptal_nedeni_bos`; result entered → `sonuc_girilmis` (a hearing with a result is
history, not cancelled).

Planned: `sil` the hearing, `mod: "silinenler"` (NEDEN "İptal — <neden>"); mirror cell. `kirli`: the hearing ref. The
reconciler finds no record → wanted state `yok` → it deletes the event only if it carries the app's marker (K-223).

| # | Given | Input | Expected |
|---|---|---|---|
| I1 | F | `{kayitNo:"E-0601-k1", neden:"Hâkim izinli, dosya müzekkere bekliyor"}` | `sil` E-0601-k1 mod silinenler, NEDEN "İptal — Hâkim izinli, dosya müzekkere bekliyor"; mirror "03.12.2026 10:30"→""; kirli [E-0601-k1] |
| I2 | F | `{kayitNo:"E-0601-k1", neden:""}` | Red `iptal_nedeni_bos` |
| I3 | F, E-0601-k1 SONUÇ filled | I1 input | Red `sonuc_girilmis` |

Sources: `old: 170-motor-eylem.js:1519-1550`.

### 3.6 `bitenGecir` (the one BİTEN rule, K-078)

Input `{}`. Run by the session after connect and after each refresh (and offered as "BİTEN'e taşı" in Denetim). Plans
`bitenePlanla(store, all DURUŞMALAR rows with TARİH < bugun, bugun)` (§5.2). Nothing to move → Red `degisiklik_yok`
(silent). A year without a BİTEN tab → those rows are skipped, warning `biten_sekmesi_yok` with the year (the format step
adds the tab). `kirli`: none (the row keeps its kayıt no and TAKVİM KİMLİĞİ; past hearings are `dokunma` for Calendar).

| # | Given | Input | Expected |
|---|---|---|---|
| B1 | F, simdi 2026-12-04 | `{}` | E-0601-k1 (03.12.2026, no result) moves: `ekle` BİTEN 2026 with every cell as read (KAYIT NO E-0601-k1 kept), removal from DURUŞMALAR; mirror `yaz` DURUŞMA TARİHİ "03.12.2026 10:30"→"" (no upcoming hearing left); kirli [] |
| B2 | F, simdi 2026-12-03 | `{}` | Red `degisiklik_yok` (a hearing dated today stays) |
| B3 | F with E-0550-k2 dated 2025-12-30 in DURUŞMALAR, no BİTEN 2025 | `{}`, simdi 2026-12-04 | E-0601-k1 moves; E-0550-k2 stays; uyarilar [`biten_sekmesi_yok` (2025)] |

### 3.7 `durusmaTakvimKimligiYaz`

Written by the follow-up reconciler after it created an event (MIMARI §7: "A new id is written back to the sheet as an
ordinary plan"). Input `{ kayitNo; takvimKimligi }`; `kim` = the person whose session ran the reconciler.
Validation: `durusma_yok`; empty id → `takvim_kimligi_bos`; equal → `degisiklik_yok`. Planned: `yaz` TAKVİM KİMLİĞİ.
`kirli`: none (no loop).

| # | Given | Input | Expected |
|---|---|---|---|
| K1 | F | `{kayitNo:"E-0601-k1", takvimKimligi:"ev_9f2"}` | `yaz` TAKVİM KİMLİĞİ ""→"ev_9f2"; kirli [] |
| K2 | F | `{kayitNo:"E-0601-k1", takvimKimligi:""}` | Red `takvim_kimligi_bos` |

### Fixture F (used by every example above)

- `simdi` 2026-11-20 10:00 Europe/Istanbul (Friday) unless the row says otherwise; `kim` = "Ahmet".
- Müvekkil M-0101 "Ayşe Yılmaz". Dosya D-0118 (dava, DAVALAR tab, rol DAVACI, mahkeme "İstanbul 3. İş Mahkemesi", esas
  "2026/412", başlık "İşe iade", karşı "Beta A.Ş.", büro KCD, sorumlu Ahmet, DURUM "Derdest", DURUŞMA TARİHİ
  "03.12.2026 10:30"). Dosya D-0130 (arabuluculuk).
- DURUŞMALAR: E-0601-k1 — D-0118, TARİH 2026-12-03, GÜN Perşembe, SAAT 10:30, MAHKEME "İstanbul 3. İş Mahkemesi", DOSYA NO
  2026/412, DURUŞMA ŞEKLİ Fiziki, KATILAN Ahmet, TAKVİM KİMLİĞİ "" (no result).
- BİTEN 2026: E-0590-k1 — D-0118, 2026-11-16 10:00, SONUÇ "Ertelendi — Bilirkişi raporu bekleniyor".
- EKİP: Ahmet (ahmet@kcd.av.tr), Selin (no e-mail). AYARLAR takvim: büro KCD → duruşma calendar "KCD Duruşmalar".

## 4. Queries

Pure functions over the store; no plug. Each returns plain data the screens render.

| Query | Params | Output | Rules |
|---|---|---|---|
| `takvimAraligi` | `{ gorunum: "hafta" \| "ay" \| "liste"; tarih; turler?: ("durusma"\|"sure"\|"gorev"\|"toplanti")[]; kim?: string; buro?: string }`, `bugun` | `Gun[]` = `{ tarih, girdiler: Girdi[] }`; `Girdi = { tur, kayitNo, dosya?, saat?, tumGun, baslik, alt, yer?, sorumlu, durum: "normal" \| "sonucBekliyor" \| "gecmis" \| "tamam" }` | Hafta = Monday–Sunday of `tarih`; Ay = the 6×7 grid from the Monday on/before the 1st; Liste = 28 days from that week's Monday, only days with entries. Hearings by TARİH+SAAT from both DURUŞMALAR and BİTEN; cancelled ones (in SİLİNENLER) never. Süre on its GÜVENLİ SON GÜN (fallback SON GÜN), open ones only (`sure.md`). Görev / Toplantı on SON TARİH, open ones plus completed with "Tamamlandı · " (`kayitlar.md`). Timed entries sorted by time; untimed in the all-day row. `sonucBekliyor` = hearing whose start (TARİH+SAAT, or the end of TARİH when no time) < `simdi` with no SONUÇ / SONUÇ TÜRÜ. `kim` = Benim: KATILAN or the dosya's sorumlu contains it. `buro` filters by the dosya's büro |
| `durusmaListesi` | `{ gorunum: "yaklasan" \| "biten"; yil?; dosya?; buro? }`, `bugun` | rows `{ kayitNo, tarih, gun, saat, mahkeme, dosyaNo, taraflar, sonuc?, sonucTuru?, sekme }` | yaklaşan: TARİH ≥ bugun ascending; biten: TARİH < bugun descending, `yil` filters TARİH's year (not the tab), so a not-yet-moved row is listed too |
| `sonucuBekleyenler` | `simdi` | hearings with `sonucBekliyor` | feeds Bugün and the inbox item `durusma_sonuc_bekliyor` |
| `durusmaZinciri` | `kayitNo` | the ÖNCEKİ DURUŞMA chain, oldest first | a missing link ends the chain; a loop is cut at the first repeat (integrity item `durusma_zinciri_dongu`) |

Examples:

| # | Given | Call | Expected |
|---|---|---|---|
| Q1 | F | `takvimAraligi({gorunum:"hafta", tarih:"2026-12-03"})` | 7 days 2026-11-30 … 2026-12-06; 2026-12-03 has one Girdi `{tur:"durusma", kayitNo:"E-0601-k1", saat:"10:30", tumGun:false, baslik:"Duruşma · İşe iade", alt:"Duruşma · Ayşe Yılmaz", yer:"İstanbul 3. İş Mahkemesi", durum:"normal"}` |
| Q2 | F, simdi 2026-12-03 11:45 | `sonucuBekleyenler()` | [E-0601-k1] (10:30 passed, no result) |
| Q3 | F, simdi 2026-12-03 10:00 | `sonucuBekleyenler()` | [] |
| Q4 | F | `durusmaListesi({gorunum:"biten", yil:2026})` | [E-0590-k1] |
| Q5 | F | `takvimAraligi({gorunum:"hafta", tarih:"2026-12-03", turler:["sure"]})` | no hearing Girdi |

## 5. Pure functions

### 5.1 `sonrakiDurusmaMetni(store, dosya, bugun) → string`

The dosya list's DURUŞMA TARİHİ text: the earliest non-cancelled hearing of the dosya with TARİH ≥ bugun and no result,
as `"GG.AA.YYYY SS:DD"` (`"GG.AA.YYYY"` without time); none → `""`.
Examples: F → "03.12.2026 10:30"; F after I1 → ""; F after E2 → "27.11.2026 09:00".

### 5.2 `bitenePlanla(store, kayitNolar, bugun) → { adimlar, atlanan: {kayitNo, yil}[] }` (K-078)

The ONE rule: a hearing row belongs in `BİTEN {yil}` (yil = TARİH's year) once TARİH < bugun, with or without a result; a
result entered early does not move it. For each row of `kayitNolar` that is in DURUŞMALAR and satisfies the rule: an `ekle`
into `BİTEN {yil}` with every cell exactly as read (KAYIT NO kept, TAKVİM KİMLİĞİ kept), then the row's removal from
DURUŞMALAR without a SİLİNENLER copy (it is a move, not a deletion). No tab for that year → the row goes to `atlanan`.
The tab is created by a format step: a copy of the nearest BİTEN tab's heading row, no rows (K-078; MIMARI §6).
Used by `durusmaEkle` (past date: straight into BİTEN), `durusmaSonucGir`, `bitenGecir`. See Açık sorular A-3 for the step
kind.

Examples: F, bugun 2026-12-04, [E-0601-k1] → ekle BİTEN 2026 + removal; bugun 2026-12-03 → nothing; a row dated
2025-12-30 with no BİTEN 2025 → `atlanan [{E-0550-k2, 2025}]`.

### 5.3 `istenenEtkinlik(kayit, store, ayarlar, bugun) → Istenen | "yok" | "dokunma"` (Calendar reconciler, MIMARI §7)

The reconciler calls this for each `kirli` hearing ref, then finds the existing event by TAKVİM KİMLİĞİ, else by the marker
`KCD-ID: <kayıt no>/m-durusma` in the description, and creates / updates / deletes so the event equals `Istenen`.

- Record not in the store (cancelled → SİLİNENLER) → `"yok"`: delete the event only if it carries the marker; a person's
  own event stays (K-223).
- TARİH < bugun, or SONUÇ / SONUÇ TÜRÜ filled → `"dokunma"`: the event stays as history (K-223), nothing written.
- Otherwise `Istenen`:

| Event field | Value |
|---|---|
| calendar | AYARLAR takvim for the dosya's büro, kind duruşma (K-226); none set → the reconciler waits with `takvim_yok` |
| summary | `Duruşma · <dosya adı>` + `" (E-duruşma)"` when DURUŞMA ŞEKLİ = e-Duruşma + `" · <müvekkil adı>"` |
| location | MAHKEME, else the dosya's mahkeme |
| start / end | SAAT given: `TARİH T SAAT` for 60 minutes; no SAAT: all-day on TARİH (end = next day); time zone Europe/Istanbul |
| description | lines: büro name · `<dosya kayıt no> · <dosya adı>` · `KCD-ID: <kayıt no>/m-durusma` |
| attendees | each KATILAN name with an e-mail in EKİP (Q-20); names without one are left out (already warned at save) |
| on update | `sendUpdates: "none"` — invitations are never re-sent (K-225) |

Idempotent: equal summary, times, location, attendees → no call. A Calendar call that fails never touches the sheet; the
row stays in the dirty set and is retried; found again by its marker, never a second event (K-224). A created event's id
is written back by `durusmaTakvimKimligiYaz`.

Examples:

| # | Given | Expected |
|---|---|---|
| R1 | F, E-0601-k1, bugun 2026-11-20 | `{calendar:"KCD Duruşmalar", summary:"Duruşma · İşe iade · Ayşe Yılmaz", location:"İstanbul 3. İş Mahkemesi", start:"2026-12-03T10:30:00", end:"2026-12-03T11:30:00", tz:"Europe/Istanbul", description:"KCD\nD-0118 · İşe iade\nKCD-ID: E-0601-k1/m-durusma", attendees:["ahmet@kcd.av.tr"]}` |
| R2 | after A2 | R1 with summary "Duruşma · İşe iade (E-duruşma) · Ayşe Yılmaz" |
| R3 | E-0601-k1 with SAAT "" | start "2026-12-03", end "2026-12-04", all-day |
| R4 | after I1 | `"yok"` |
| R5 | after S1 (result entered) | `"dokunma"` for E-0601-k1; `Istenen` for E-new on 2027-01-14 10:30 |
| R6 | E-0590-k1 (past) | `"dokunma"` |
| R7 | KATILAN "Ahmet, Selin" | attendees ["ahmet@kcd.av.tr"] |

### 5.4 `takvimKarsilastir(store, etkinlikler, bugun) → Fark[]` (K-221, K-222, K-225)

Compares the office calendars' events (read by the reconciler for the visible range; only the calendars named in
AYARLAR; recurring events and events of other people's calendars are never hearings) with the hearing records. It never
changes a record. Each `Fark` becomes an inbox item (§6):

| Fark | When |
|---|---|
| `takvim_saati_farkli` | an event linked to an upcoming hearing (id or marker) whose start / end differs from `Istenen` |
| `takvim_silinmis` | an upcoming hearing whose TAKVİM KİMLİĞİ / marker event is gone |
| `takvim_dosyasiz` | a timed, non-recurring event in a duruşma calendar, no marker, not matched to a hearing |
| `takvim_cift` | an event without marker at the same date and time as a hearing of a dosya whose name or esas no appears in the summary, and that hearing has no event |

Examples: F with the E-0601-k1 event moved by phone to 2026-12-03 14:00 → `[takvim_saati_farkli {kayitNo:E-0601-k1,
tablo:"03.12.2026 10:30", takvim:"03.12.2026 14:00"}]`; the event deleted → `[takvim_silinmis]`; an event "Duruşma
2026/412" 03.12.2026 10:30 with no marker while E-0601-k1 has none → `[takvim_cift]`.

## 6. Inbox items produced

| Kod | Text (Turkish) | Buttons → effect |
|---|---|---|
| `durusma_sonuc_bekliyor` | "<kayıt no> · GG.AA.YYYY SS:DD · <müvekkil>: duruşmanın sonucu girilmedi" | "Sonucu gir" → sheet → `durusmaSonucGir` |
| `takvim_saati_farkli` | "Google Takvim'de saati değiştirilmiş: tabloda <…>, takvimde <…>" | "Takvimi tabloya göre düzelt" → row into the dirty set (sheet wins, K-222) · "Tabloyu takvime göre değiştir" → `durusmaTasi` with the Calendar time (a person's choice, never automatic) |
| `takvim_silinmis` | "Takvimden silinmiş — iptal mi?" | "İptal et" → `durusmaIptal` (neden asked) · "Takvime geri yaz" → dirty set |
| `takvim_dosyasiz` | "Takvimde dosyası bilinmeyen kayıt: <başlık> · <tarih>. Hangi dosya?" | dosya picker → `durusmaEkle` with `takvimKimligi` (adopts the event; the reconciler adds the marker) · "Yok say" |
| `takvim_cift` | "Aynı duruşma hem uygulamada hem takvimde: birleştirilsin mi?" | "Birleştir" → `durusmaTakvimKimligiYaz` + dirty set (marker added, one event) · "Ayrı kalsın" |
| `biten_sekmesi_yok` | "BİTEN <yıl> sekmesi yok: geçmiş duruşmalar DURUŞMALAR'da kaldı" | "Tablo düzenini güncelle" → format step |
| `durusma_zinciri_dongu` | "ÖNCEKİ DURUŞMA zinciri kendine dönüyor: <kayıt no>" | opens the row (sheet fix) |

Choices are remembered per item key so a dismissed difference is not raised again until the values change.

## 7. Açık sorular

Every default below is built and marked **« Onay bekliyor »** (KARARLAR Y-06) until confirmed.

- **A-1 Number source in a pure planner.** MIMARI §4 gives `(store, girdi, simdi, kim)`; a new `E-…` number with a device
  tag needs the device id and a counter. Default: the session puts `cihaz` and the highest number it has seen into the
  store snapshot handed to the planner; MIMARI should name this.
- **A-2 Calendar edits move hearings?** EKRAN-GOREVLERI screen 4 (g) says "an event moved on a phone moves the hearing in
  the app and sheet". K-222 (and the task brief) say the sheet wins and Calendar changes are only reported. Built: K-222
  (report, `takvim_saati_farkli`, the lawyer chooses).
- **A-3 Plan step kinds for BİTEN.** MIMARI §3 `Adim` has `sil` with `mod: "silinenler" | "durum"` only; a move needs a removal
  without a SİLİNENLER copy, and the year tab is created by a format step, not a plan. Default: add `mod: "tasindi"` (row
  removed after its copy in the same plan, undo puts it back). Needs a MIMARI change.
- **A-4 Cross-slice planning.** `durusmaSonucGir` composes the `sure` and `kayitlar` planners and writes the `dosya` DURUM.
  MIMARI §2 says `alan/` imports 1, 2, 5 — not other slices. Default: slices may call each other's exported planners
  (no cycles; `durusma` → `sure`, `kayitlar`, `dosya`). Needs a MIMARI line.
- **A-5 SONUÇ TÜRÜ İptal.** The sheet list has "İptal" while a real cancel moves the row to SİLİNENLER (K-150). Default: the
  app never writes "İptal"; a row typed "İptal" by hand is read as a result (no event change, `dokunma`).
- **A-6 Ertelendi without a next date.** Old code allows it. Default: allowed (the court may set the day later); Bugün shows
  the dosya under "Duruşma günü bekleniyor".
- **A-7 K-221 "Hangi dosya?" scope.** Which events count as hearing candidates (timed, non-recurring, duruşma calendars only)
  is the old reading (K-225); confirm.

## 8. Codes used

| Kod | Kind | Turkish text |
|---|---|---|
| `dosya_yok` | red | "Dosya bulunamadı." |
| `arabuluculuk_durusmasi_olmaz` | red | "Arabuluculuk toplantıları duruşma listesine yazılmaz; Toplantı olarak ekleyin." |
| `tarih_gecersiz` | red | "Tarih geçersiz (GG.AA.YYYY)." |
| `saat_gecersiz` | red | "Saat SS:DD olmalı." |
| `durusma_olagan_disi` | red | "Tarih olağan dışı ({neden}). Doğruysa 'Yine de kaydet'." |
| `durusma_cakisiyor` | red | "Bu dosyanın aynı gün ve saatte başka duruşması var." |
| `sekil_gecersiz` | red | "Duruşma şekli Fiziki ya da e-Duruşma olmalı." |
| `onceki_durusma_yok` | red | "Önceki duruşma bulunamadı." |
| `durusma_yok` | red | "Duruşma bulunamadı." |
| `sonuc_girilmis` | red | "Bu duruşmanın sonucu girilmiş; geçmiş kaydı değiştirilemez." |
| `gecmis_durusma_tasinamaz` | red | "Yalnız ileri tarihli duruşma taşınabilir." |
| `degisiklik_yok` | red | "Değişen bir şey yok." |
| `alan_duzenlenemez` | red | "Tarih, saat ve sonuç bu formdan değişmez." |
| `sonuc_turu_gecersiz` | red | "Ne olduğunu seçin: Ertelendi, Ara karar, Karar ya da Yapılamadı." |
| `ozet_bos` | red | "Kısa özet yazılmalı." |
| `lehe_yalniz_karar` | red | "Lehe / aleyhe yalnız karar sonucunda yazılır." |
| `lehe_gecersiz` | red | "Lehe, Kısmen ya da Aleyhe seçin." |
| `sonraki_tarih_once` | red | "Yeni gün duruşmadan sonra olmalı." |
| `iptal_nedeni_bos` | red | "İptal nedeni yazılmalı." |
| `takvim_kimligi_bos` | red | "Takvim etkinlik kimliği boş." |
| `biten_sekmesi_yok` | red / uyarı | "BİTEN {yil} sekmesi yok; tablo düzeni güncellenmeli." |
| `sutun_yok` | red | "Tabloda gerekli sütun yok: {baslik}. Tablo düzenini güncelleyin." |
| `davetli_eposta_yok` | uyarı | "{ad} davetli olarak eklenemedi: EKİP'te e-postası yok." |
| `dosya_durumu_onerisi` | uyarı | "Karar girildi: dosya durumu 'Karara çıktı' olsun mu?" |
| `biten_sonra_tasinir` | uyarı | "Duruşmanın tarihi geçince BİTEN'e taşınır." |
| `takvim_yok` | bekliyor | "Duruşma takvimi seçilmemiş (Ayarlar › Büro ve ekip › Takvimler)." |
| `durusma_sonuc_bekliyor`, `takvim_saati_farkli`, `takvim_silinmis`, `takvim_dosyasiz`, `takvim_cift`, `durusma_zinciri_dongu` | inbox | see §6 |
| from `sure.md` / `kayitlar.md` | red | nested in `durusmaSonucGir` with `alanlar: ["sureler[i]"]` / `["gorevler[i]"]` |
