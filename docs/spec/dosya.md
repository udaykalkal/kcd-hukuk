# Dosya ve müvekkil — lists, intake, the Dosya page and the Müvekkil page

Product spec, task 0.2. Code homes: `alan/dosya/` and `alan/muvekkil/` (planners, queries, derived columns), `ui/`
screens `dosyalar`, `dosya`, `muvekkil`. Conventions (example world, plan notation, shared guard, numbering, undo):
`oturum.md` §0.

**Tabs and headings used** (from the old column definitions, `old: src/app/131-tablo-dosya.js:286-552`,
`old: src/app/133-tablo-muvekkil.js:299-402`; the data contract in `docs/sozlesme/` is authoritative once written):

- Two büro files (KCD, AYH), each with `DAVALAR`, `ICRA`, `SORUSTURMA`, `ARABULUCULUK`. The kayıt-no column is headed
  "<büro> NO" (K-072), written `KCD NO` below. Common: BÜRO · DURUM · SORUMLU AVUKAT · açılış (DAVA TARİHİ / TAKİP TARİHİ
  / BAŞVURU TARİHİ) · YER (DAVA YERİ / ADLİYE) · merci (MAHKEME / İCRA DAİRESİ / SAVCILIK / ARABULUCULUK BÜROSU) · no (ESAS
  NO / ESAS NO / SORUŞTURMA NO / ARABULUCULUK NO, Q-78) · MÜVEKKİL (label) · KARŞI TARAF (İcra: KARŞI TARAF (BORÇLU)) ·
  MÜVEKKİL NO · KAPANIŞ TARİHİ · DRIVE KLASÖRÜ · SON GÜNCELLEME · KAYNAK · ETİKETLER · KARŞI VEKİL · ÇATIŞMA KONTROLÜ ·
  KAPANIŞ NEDENİ · BİLDİRİM GEREKMİYOR. Per kind: DAVALAR DAVA KONUSU, HANGİ AŞAMADA, DURUŞMA TARİHİ (derived), TEMİNAT
  TUTARI, SÜRELİ İŞ, DAVA TÜRÜ, ÖNCEKİ DOSYA, DAVA DEĞERİ (Q-14) …; ICRA TAKİP TÜRÜ, SAFAHAT, TAKİPTE KESİNLEŞEN MİKTAR,
  ALACAK TUTARI (Q-04), VEKALET ÜCRETİ, ÖDEME TARİHİ, KONU …; SORUSTURMA SORUŞTURMA KONUSU, MÜVEKKİLİN SIFATI, CMK, AŞAMA,
  SONUÇ …; ARABULUCULUK ROL, UYUŞMAZLIK TÜRÜ, DAVA ŞARTI / İHTİYARİ, TOPLANTI TARİHLERİ (derived), SONUÇ, SON TUTANAK
  TARİHİ, KONU ….
- `MUVEKKILLER`: KCD NO · AD / UNVAN · TÜR · BÜRO · DURUM · SORUMLU AVUKAT · TELEFON · E-POSTA · ADRES · VERGİ NO · DİĞER
  ADLAR · "<büro> KLASÖRÜ" (derived) · DERDEST DOSYA (derived) · TOPLAM DOSYA (derived) · MASRAF SAYFASI · NOTLAR ·
  FARKLI KİŞİLER · SON GÜNCELLEME · KAYNAK · PASİF NEDENİ · İLETİŞİM NOTU · VERGİ DAİRESİ · YETKİLİ. No T.C. kimlik
  column, ever (K-218).
- Derived cells this slice writes in plans (written, never compared): MÜVEKKİL label of a dosya row, DERDEST DOSYA and
  TOPLAM DOSYA of a müvekkil (`muvekkilSayilari`), the label mirrors of K-095.

## 1. Purpose and screens

- **Dosyalar** (`#dosyalar`): tabs Davalar · İcra · Soruşturma · Arabuluculuk · Müvekkiller; each a grid with the
  sheet's own columns in the sheet's order (K-004); search, filter chips (Durum, Sorumlu, Büro, + Filtre), Turkish
  sort, selection with a bulk bar, record peek. The ONLY grouping is "Grupla: Müvekkil" (Q-52).
- **Yeni dosya** sheet: kind first (four cards), then that kind's fields, a recorded çatışma line, "Tabloya
  yazılacaklar · N" (K-061, K-152). **Yeni müvekkil** sheet with a live "Benzer kayıt" line.
- **Dosya page** (`#dosya`, which dosya = app state): header, ONE status line (display), ONE "Sıradaki adım", Sıradaki,
  tabs Belgeler · İş · Mali · Geçmiş, dock Bilgiler (every field edited in place) · Agent · Belge; ⋯ menu Kapat / Yeniden
  aç / Türünü değiştir / Müvekkili değiştir / Büroyu değiştir / Sil (K-146, K-151, Q-18). Belgeler, Mali, İş, Geçmiş
  content belongs to other slices; this slice owns the header, status, Bilgiler and the ⋯ menu.
- **Müvekkil page** (`#muvekkil`): İletişim (in place), Bakiye (Masraf figure), Notlar, Dosyalar · n, ⋯ Pasif yap /
  Etkin yap / Birleştir… / Sil.

## 2. User jobs

1. Find a dosya or müvekkil fast; see the office list as the sheet shows it, grouped by müvekkil when I want.
2. Open a new dosya of the right kind for an existing (or new) müvekkil, with the çatışma check recorded.
3. Record a genuine second dosya with the same mahkeme + esas, or a second müvekkil with the same name, after a typed
   confirmation (Q-17).
4. Fix any field in place; renamed parties follow on future hearings and labels (K-095).
5. Move the status only by events: an event, close (with a reason), reopen (K-146).
6. Correct a wrong kind, move a dosya to the other büro's file, merge two müvekkil rows, mark two look-alikes as
   different people, delete a mistaken record with a reason (K-093, K-094, K-159, Q-18, Q-19).

## 3. Commands

Every command first passes the shared guard (`oturum.md` §3.0: `bagli_degil`, `salt_okunur`, `sutun_yok`). Every plan
gets the SON GÜNCELLEME stamps and one ETKİNLİK line from the shared builder. The fixed store for the examples:

`M-0007 "Kurgu Ltd" Tüzel Aktif büro KCD DERDEST 2 TOPLAM 3` · `M-0009 "Örnek Yapı A.Ş." Aktif` ·
`D-0118 dava KCD M-0007 Derdest MAHKEME "İst. 3. Asliye Hukuk" ESAS "2026/41" KARŞI "Deneme Ltd" DAVA TARİHİ 2026-03-02`
· `D-0120 icra KCD M-0007 Kapandı` · DURUŞMALAR `E-0501-k2` of D-0118 on 2026-12-03 (future) DAVALI "Deneme Ltd" ·
highest D = D-0120, highest M = M-0009.

### 3.1 `dosyaAc` — Yeni dosya

- **Input:** `{komutId, tur: "dava" | "icra" | "sorusturma" | "arabuluculuk", m: KayitNo, mahkeme: string, esas?:
  string, karsi?: string, karsiVekil?: string, konu?: string, buro?: string, sorumlu?: string, acilis?: Tarih, yer?:
  string, etiket?: string, davaTuru?: string (dava only), sifat?: string, alacak?: Kurus (icra), davaDegeri?: Kurus
  (dava), ek?: Record<alan, Deger> (the kind's other columns), kuskuOnay?: boolean, catismaOnay?: boolean}`.
- **Validation (in order):** `tur` one of four → `gecersiz_secim` [tur]; `m` exists → `kayit_yok` [m]; `m` Aktif →
  `pasif_kayit` [m]; `mahkeme` non-empty → `zorunlu_alan` [mahkeme]; `acilis` a real date, not after today →
  `gecersiz_tarih` [acilis]; money fields integers ≥ 0 → `para_ondalik` / `gecersiz_tutar`; `davaTuru` only for dava,
  `alacak` only for icra, `davaDegeri` only for dava, each `ek` key a column of the kind → `alan_bu_turde_yok` [alan];
  dropdown values (DAVA TÜRÜ, MÜVEKKİLİN SIFATI, CMK, ROL …) in the column's list → `gecersiz_secim`; büro (default:
  the müvekkil's büro, else the office's main büro) is a known büro → `gecersiz_secim` [buro]; no 11-digit number in any
  text (K-218) → `tc_kimlik_yasak` [alan]; when `esas` is given and another dosya of any kind has the same folded
  mahkeme + esas → `mukerrer_onay_gerekli` p.kayitNo unless `kuskuOnay` (Q-17); when `catismaKontrolu` (§4) answers
  "uyarı" → `catisma_onay_gerekli` p.eslesme unless `catismaOnay`.
- **Plan:** `ekle <TAB of tur> <D-max+1> {KCD NO, BÜRO, DURUM: "Derdest", SORUMLU AVUKAT (default kim), açılış (default
  today), YER, merci, no, MÜVEKKİL: <müvekkil ad>, MÜVEKKİL NO, KARŞI TARAF, KARŞI VEKİL, konu column, ETİKETLER,
  ÇATIŞMA KONTROLÜ: "<temiz | uyarı: …> · <kim> · <GG.AA.YYYY>", KAYNAK: "uygulama", + kind columns}`; SORUSTURMA also
  AŞAMA "Şikâyet" (Onay bekliyor, Y-06); `yaz MUVEKKILLER[m] DERDEST DOSYA, TOPLAM DOSYA` (+1 each). With `kuskuOnay`
  the ETKİNLİK line says "mükerrer olduğu onaylandı (<kayıt no> ile aynı mahkeme ve esas)" (Q-17).
- **kirli:** the new dosya row → the reconciler creates its Drive folder under the müvekkil's folder and writes DRIVE
  KLASÖRÜ back (MIMARI §7, K-190).
- **Undo:** inverse = `sil` the new row (silinenler, NEDEN "Geri alındı") + the counts back; kirli again → the
  reconciler trashes the folder only when it is EMPTY (K-227).
- **Sources:** K-152, K-153 (refusal) → Q-17 (typed confirmation), Q-04, Q-14, K-218, K-019 (no Soorgla court names);
  `old: src/app/170-motor-eylem.js:777-908`.

| Given (store, short) | Input | Expected |
|---|---|---|
| fixed store | dava, m M-0007, mahkeme "İst. 5. Asliye Ticaret", esas "2026/77", karsi "Mavi A.Ş." | `ekle DAVALAR D-0121 {KCD NO: D-0121, BÜRO: KCD, DURUM: Derdest, SORUMLU AVUKAT: AY, DAVA TARİHİ: 2026-11-23, MAHKEME: "İst. 5. Asliye Ticaret", ESAS NO: "2026/77", MÜVEKKİL: "Kurgu Ltd", MÜVEKKİL NO: M-0007, KARŞI TARAF: "Mavi A.Ş.", ÇATIŞMA KONTROLÜ: "temiz · AY · 23.11.2026", KAYNAK: uygulama}`; `yaz MUVEKKILLER[M-0007] DERDEST DOSYA: 2 → 3, TOPLAM DOSYA: 3 → 4`; kirli DAVALAR[D-0121] |
| fixed store | icra, m M-0007, mahkeme "İst. 4. İcra", alacak 1250050 | `ekle ICRA D-0121 {… İCRA DAİRESİ: "İst. 4. İcra", ALACAK TUTARI: 1250050 (cell 12.500,50)}` + counts; kirli |
| fixed store | sorusturma, m M-0009, mahkeme "İst. C. Başsavcılığı", sifat "Müşteki" | `ekle SORUSTURMA D-0121 {… SAVCILIK, MÜVEKKİLİN SIFATI: Müşteki, AŞAMA: Şikâyet}` + counts of M-0009 |
| fixed store | tur "ceza" | Red `gecersiz_secim` [tur] |
| fixed store | m M-0099 | Red `kayit_yok` [m] |
| M-0009 Pasif | m M-0009 | Red `pasif_kayit` [m] |
| fixed store | mahkeme "  " | Red `zorunlu_alan` [mahkeme] |
| fixed store | acilis "2026-02-30" | Red `gecersiz_tarih` [acilis] |
| fixed store | acilis "2026-11-24" (tomorrow) | Red `gecersiz_tarih` [acilis] |
| fixed store | icra, alacak 1250050.5 | Red `para_ondalik` [alacak] |
| fixed store | icra, alacak −100 | Red `gecersiz_tutar` [alacak] |
| fixed store | icra, davaTuru "Kira" | Red `alan_bu_turde_yok` [davaTuru] |
| fixed store | dava, ek {cmk: "Evet"} | Red `alan_bu_turde_yok` [cmk] |
| fixed store | sorusturma, sifat "Davacı" | Red `gecersiz_secim` [sifat] |
| fixed store | buro "XYZ" | Red `gecersiz_secim` [buro] |
| fixed store | karsi "Ali 12345678901" | Red `tc_kimlik_yasak` [karsi] |
| fixed store | dava, mahkeme "ist. 3. asliye hukuk", esas "2026/41" | Red `mukerrer_onay_gerekli` p.kayitNo D-0118 |
| same | + kuskuOnay true | plan as row 1 with D-0121; ETKİNLİK names D-0118 |
| fixed store | karsi "Kurgu Ltd" (our own müvekkil) | Red `catisma_onay_gerekli` p.eslesme "M-0007" |
| same | + catismaOnay true | plan with ÇATIŞMA KONTROLÜ "uyarı: karşı taraf müvekkil M-0007 · AY · 23.11.2026" |
| (edge) fixed store | dava, esas empty, same mahkeme as D-0118 | no duplicate check (esas optional); plan written |
| (edge) ICRA has no ALACAK TUTARI column yet | icra, alacak 100 | guard Red `sutun_yok` [alacak] p.adim "dosya.alacak" |

### 3.2 `dosyaAlanDuzenle` — one field in place (grid cell, Bilgiler, bulk Sorumlu / Etiket)

- **Input:** `{komutId, dosya: KayitNo, alan: string, deger: Deger}` (money as `Kurus`).
- **Validation:** dosya exists → `kayit_yok`; `alan` ∈ {durum, kapanis, kapanisNedeni, asama} → `durum_olaylarla`;
  derived or app columns (MÜVEKKİL label, DURUŞMA TARİHİ, TOPLANTI TARİHLERİ, ÇATIŞMA KONTROLÜ, KAYNAK, açılış) →
  `alan_salt_okunur`; `alan` not a column of the kind → `alan_bu_turde_yok`; `m` empty or `mahkeme` empty →
  `zorunlu_alan`; `m` unknown → `kayit_yok` [m]; `buro` whose file differs from the dosya's file →
  `buro_dosyasi_farkli` (use `dosyaBuroTasi`); type checks (`gecersiz_tarih`, `para_ondalik`, `gecersiz_secim`,
  `tc_kimlik_yasak`); equal to the current value → `degisiklik_yok`.
- **Plan:** `yaz <TAB>[dosya] <heading>: once → sonra`; plus, in the same plan:
  - `m` → MÜVEKKİL label too; counts of the old and the new müvekkil;
  - `mahkeme`, `esas`, `karsi`, `m`, `konu` → K-095 mirrors on FUTURE hearing rows (DURUŞMALAR MAHKEME / ESAS / DAVACI /
    DAVALI / KONU) and the DOSYA label cells of GÖREVLER / SÜRELER / TEBLİGAT / ÖZET and NOTLAR KAYIT ADI, each only where
    the cell still shows the old value; past hearing rows are never rewritten.
- **kirli:** the future hearing rows rewritten (their Calendar title changes) and, for `driveId`, nothing (folders by id,
  K-190).
- **Undo:** normal (all cells of the plan).
- **Sources:** K-141, K-146, K-095, K-190; `old: src/app/170-motor-eylem.js:910-983`.

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118, karsi "Deneme Ltd. Şti." | `yaz DAVALAR[D-0118] KARŞI TARAF: "Deneme Ltd" → "Deneme Ltd. Şti."`; `yaz DURUSMALAR[E-0501-k2] DAVALI: "Deneme Ltd" → "Deneme Ltd. Şti."`; kirli DURUSMALAR[E-0501-k2] |
| fixed store | D-0118, m M-0009 | `yaz DAVALAR[D-0118] MÜVEKKİL NO: M-0007 → M-0009, MÜVEKKİL: "Kurgu Ltd" → "Örnek Yapı A.Ş."`; counts M-0007 −1, M-0009 +1; mirror DAVACI/DAVALI of E-0501-k2 if it shows "Kurgu Ltd" |
| fixed store | D-0118, sorumlu "SK" | `yaz DAVALAR[D-0118] SORUMLU AVUKAT: AY → SK` |
| fixed store | D-0118, alan durum, "İstinaf" | Red `durum_olaylarla` |
| fixed store | D-0118, alan "durusmaTarihi" | Red `alan_salt_okunur` |
| fixed store | D-0118, alan "alacak" | Red `alan_bu_turde_yok` |
| fixed store | D-0118, m "" | Red `zorunlu_alan` [m] |
| fixed store | D-0118, m M-0099 | Red `kayit_yok` [m] |
| fixed store | D-0118, buro "AYH" | Red `buro_dosyasi_farkli` |
| fixed store | D-0118, karsi "Deneme Ltd" | Red `degisiklik_yok` |
| fixed store | D-0999, … | Red `kayit_yok` |
| fixed store | D-0118, davaDegeri 10.5 | Red `para_ondalik` |
| (edge) E-0400-k2 of D-0118 dated 2026-10-01 (past) shows "Deneme Ltd" | D-0118, karsi "X" | past row NOT in the plan; only the future E-0501-k2 |

### 3.3 `dosyaDurumIlerlet` — an event moves the status

- **Input:** `{komutId, dosya, olay: string, tarih?: Tarih}` (default today).
- **Events → cells** (K-148, K-311; only the five DURUM words are written: Derdest · İstinaf · Yargıtay · Karara çıktı ·
  Kapandı; the per-kind chains of K-147 are display words "Onay bekliyor", Y-06):

  | Kind | olay | Cells |
  |---|---|---|
  | dava | `derdest` / `karar` / `istinaf` / `temyiz` | DURUM Derdest / Karara çıktı / İstinaf / Yargıtay |
  | icra | `derdest` / `karar` / `istinaf` / `temyiz` | as dava |
  | icra | `tahsil` | ÖDEME TARİHİ = tarih (DURUM unchanged) |
  | sorusturma | `sikayet` / `ifade` / `delil` / `iddianame` | AŞAMA Şikâyet / İfade / Delil / İddianame |
  | sorusturma | `itiraz` | AŞAMA İtiraz, DURUM Derdest |
  | sorusturma | `kyok` | AŞAMA KYOK, DURUM Kapandı, KAPANIŞ TARİHİ = tarih, KAPANIŞ NEDENİ "KYOK" |
  | arabuluculuk | `derdest` / `sonTutanak` | DURUM Derdest / SON TUTANAK TARİHİ = tarih |

- **Validation:** dosya exists → `kayit_yok`; event belongs to the kind → `olay_yok` p.olaylar; date valid, not after
  today → `gecersiz_tarih`; dosya Kapandı → `dosya_kapali`; no cell would change → `degisiklik_yok`.
- **Plan:** the cells above; when DURUM moves into or out of Kapandı / Derdest, the müvekkil's counts.
- **Proposals:** `karar` (dava, icra), `istinaf` (dava), `kyok` start a clock; the planner does not write it. The UI shows
  `olayOnerileri` (§4) after `yazildi`, as a checkable proposal (K-145, K-181: names its start, no day count).
- **kirli:** none. **Undo:** normal.
- **Sources:** K-146, K-147, K-148, K-311, Q-67, Y-06; `old: src/app/170-motor-eylem.js:984-1081`.

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118, karar | `yaz DAVALAR[D-0118] DURUM: Derdest → Karara çıktı`; `yaz MUVEKKILLER[M-0007] DERDEST DOSYA: 2 → 1` |
| D-0130 sorusturma Derdest AŞAMA Şikâyet | D-0130, ifade, 2026-11-20 | `yaz SORUSTURMA[D-0130] AŞAMA: Şikâyet → İfade` |
| D-0130 | kyok, 2026-11-20 | `yaz SORUSTURMA[D-0130] AŞAMA → KYOK, DURUM: Derdest → Kapandı, KAPANIŞ TARİHİ: ∅ → 2026-11-20, KAPANIŞ NEDENİ: ∅ → KYOK` + counts |
| D-0131 icra Derdest | tahsil, 2026-11-23 | `yaz ICRA[D-0131] ÖDEME TARİHİ: ∅ → 2026-11-23` |
| fixed store | D-0118, ifade | Red `olay_yok` p.olaylar "derdest, karar, istinaf, temyiz" |
| fixed store | D-0118, karar, 2026-13-01 | Red `gecersiz_tarih` |
| fixed store | D-0120 (Kapandı), derdest | Red `dosya_kapali` |
| fixed store | D-0118, derdest | Red `degisiklik_yok` |
| — | D-0999 | Red `kayit_yok` |
| (edge) D-0132 arabuluculuk, SON TUTANAK ∅ | sonTutanak | `yaz ARABULUCULUK[D-0132] SON TUTANAK TARİHİ: ∅ → 2026-11-23`; DURUM untouched, no count change |

### 3.4 `dosyaKapat` — Kapat (page ⋯, bulk "Kapalı")

- **Input:** `{komutId, dosya, neden: string, tarih?: Tarih}`.
- **Validation:** `kayit_yok`; neden non-empty → `zorunlu_alan` [neden]; already Kapandı → `zaten_kapali`; date valid,
  not after today, not before the açılış → `gecersiz_tarih`.
- **Plan:** `DURUM → Kapandı`, `KAPANIŞ TARİHİ ∅ → tarih`, `KAPANIŞ NEDENİ ∅ → neden`; counts. Warning
  `acik_is_kaldi` when open süreler / görevler / future hearings remain ("açık süre ve görevler listede kalır").
- **kirli:** none. **Undo:** normal. Bulk = one command per row, one reason asked once (K-151).
- **Sources:** K-151; `old: src/app/170-motor-eylem.js:1083-1114`.

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118, "Sulh" | `yaz DAVALAR[D-0118] DURUM: Derdest → Kapandı, KAPANIŞ TARİHİ: ∅ → 2026-11-23, KAPANIŞ NEDENİ: ∅ → Sulh`; `DERDEST DOSYA: 2 → 1`; uyarilar [acik_is_kaldi] (E-0501-k2 is future) |
| fixed store | D-0118, "" | Red `zorunlu_alan` [neden] |
| fixed store | D-0120, "x" | Red `zaten_kapali` |
| fixed store | D-0118, "x", tarih 2026-01-01 (before açılış) | Red `gecersiz_tarih` [tarih] |
| — | D-0999 | Red `kayit_yok` |
| (edge) D-0133 Derdest, nothing open | D-0133, "Feragat", tarih 2026-11-20 | plan with 2026-11-20; no warning |

### 3.5 `dosyaYenidenAc` — Yeniden aç

- **Input:** `{komutId, dosya, neden}`. **Validation:** `kayit_yok`; `zorunlu_alan` [neden]; not Kapandı →
  `kapali_degil`.
- **Plan:** `DURUM Kapandı → Derdest`, KAPANIŞ TARİHİ and KAPANIŞ NEDENİ → ∅; counts +1; the reason goes only into the
  ETKİNLİK line (K-151). SORUSTURMA closed by KYOK: AŞAMA stays "KYOK" (the next event moves it).
- **Undo:** normal. **Sources:** K-151; `old: src/app/170-motor-eylem.js:1116-1145`.

| Given | Input | Expected |
|---|---|---|
| D-0120 Kapandı 2026-10-01 "Tahsil" | D-0120, "Yeni haciz" | `yaz ICRA[D-0120] DURUM: Kapandı → Derdest, KAPANIŞ TARİHİ: 2026-10-01 → ∅, KAPANIŞ NEDENİ: Tahsil → ∅`; DERDEST DOSYA 2 → 3 |
| fixed store | D-0118, "x" | Red `kapali_degil` |
| fixed store | D-0120, "" | Red `zorunlu_alan` [neden] |
| — | D-0999, "x" | Red `kayit_yok` |
| (edge) D-0120 Kapandı, KAPANIŞ NEDENİ typed by hand ∅ | D-0120, "x" | only DURUM and KAPANIŞ TARİHİ cells (no empty → empty step) |

### 3.6 `dosyaTurDegistir` — Türünü değiştir

- **Input:** `{komutId, dosya, yeniTur}`.
- **Validation:** `kayit_yok`; `gecersiz_secim` [yeniTur]; same kind → `ayni_tur`; to arabuluculuk while the dosya has
  hearing rows → `durusmasi_var` (K-154); the new tab exists in the same büro file → guard (`salt_okunur` / `sekme_yok`).
- **Plan (order matters, K-093):** `ekle <new TAB> <same kayıt no> {every value whose field exists in the new tab, else
  whose heading exists there; DURUM kept}` → `sil <old TAB>[no] (silinenler, NEDEN "TÜR DEĞİŞTİ → <yeni tür>")`.
  Values with no home in the new tab stay in the SİLİNENLER copy and are named in `uyarilar` [`alan_tasinmadi`].
- **kirli:** none (hearings, süreler and the folder refer to the kayıt no, which is kept). **Undo:** normal (inverse:
  ekle back in the old tab, sil the new row).
- **Sources:** K-093, K-070, K-077; `old: src/app/170-motor-eylem.js:3276-3304`.

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118 → icra | `ekle ICRA D-0118 {KCD NO, BÜRO, DURUM: Derdest, SORUMLU AVUKAT, TAKİP TARİHİ: 2026-03-02, İCRA DAİRESİ: "İst. 3. Asliye Hukuk", ESAS NO: "2026/41", MÜVEKKİL, MÜVEKKİL NO, KARŞI TARAF (BORÇLU): "Deneme Ltd", KONU …}`; `sil DAVALAR[D-0118] (silinenler, NEDEN "TÜR DEĞİŞTİ → icra")`; uyarilar [alan_tasinmadi] (DAVA TÜRÜ, HANGİ AŞAMADA) |
| fixed store | D-0118 → dava | Red `ayni_tur` |
| fixed store | D-0118 → "ceza" | Red `gecersiz_secim` [yeniTur] |
| fixed store (E-0501-k2 exists) | D-0118 → arabuluculuk | Red `durusmasi_var` |
| AYH file has no SORUSTURMA tab | D-0140 (AYH) → sorusturma | Red `sekme_yok` |
| — | D-0999 | Red `kayit_yok` |
| (edge) D-0120 icra Kapandı | D-0120 → dava | allowed; DURUM Kapandı and KAPANIŞ cells carried over |

### 3.7 `dosyaBuroTasi` — Büroyu değiştir across büro files

- **Input:** `{komutId, dosya, hedefBuro}`.
- **Validation:** `kayit_yok`; `gecersiz_secim` [hedefBuro]; same büro file → `ayni_buro` (a BÜRO value inside the
  same file is `dosyaAlanDuzenle`); the target file has the kind's tab → guard.
- **Plan (Q-19 order):** `ekle <hedef file> <TAB> <same kayıt no> {all cells, BÜRO = hedefBuro, kayıt-no heading of
  that file}` → `sil <kaynak file> <TAB>[no] (silinenler, NEDEN "BÜRO DEĞİŞTİ → <hedef>")`. Two files: if the second
  step cannot be written the answer is `kismen` and the rest waits as one group, resumable by the kayıt no (K-093).
- **kirli:** none. **Undo:** the three steps reversed (Q-19).
- **Sources:** Q-19, K-093; EKRAN-GOREVLERI screen 3 (d) "moving the row between the two büro FILES = NO ACTION YET".

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118 → AYH | `ekle AYH:DAVALAR D-0118 {AYH NO: D-0118, BÜRO: AYH, …all other cells…}`; `sil KCD:DAVALAR[D-0118] (silinenler, NEDEN "BÜRO DEĞİŞTİ → AYH")` |
| fixed store | D-0118 → KCD | Red `ayni_buro` |
| fixed store | D-0118 → "ZZZ" | Red `gecersiz_secim` [hedefBuro] |
| AYH file DAVALAR read-only | D-0118 → AYH | guard Red `salt_okunur` |
| — | D-0999 → AYH | Red `kayit_yok` |
| (edge) BÜRO "KCD+AYH" (shared dosya) | D-0118 → AYH | BÜRO written "AYH+KCD" (primary first) |

### 3.8 `bildirimGerekmiyor` — "Gerek yok" on "Müvekkile bildirilmedi"

- **Input:** `{komutId, dosya, tarih?}` (default today). **Validation:** `kayit_yok`; `gecersiz_tarih`; same date →
  `degisiklik_yok`. **Plan:** `yaz <TAB>[dosya] BİLDİRİM GEREKMİYOR: once → tarih`. **Undo:** normal.
- **Sources:** K-158; `old: src/app/170-motor-eylem.js:3785-3809`.

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118 | `yaz DAVALAR[D-0118] BİLDİRİM GEREKMİYOR: ∅ → 2026-11-23` |
| D-0118 BİLDİRİM GEREKMİYOR 2026-11-23 | D-0118 | Red `degisiklik_yok` |
| fixed store | D-0118, "23.11.2026" | Red `gecersiz_tarih` (ISO expected) |
| — | D-0999 | Red `kayit_yok` |
| (edge) column missing in AYH file | D-0140 | guard Red `sutun_yok` [bildirimGerekmiyor] |

### 3.9 `muvekkilEkle` — Yeni müvekkil

- **Input:** `{komutId, ad, tur?: "Gerçek kişi" | "Tüzel kişi", buro?, sorumlu?, tel?, eposta?, adres?, vkn?,
  vergiDairesi?, yetkili?, iletisimNotu?, kuskuOnay?}`.
- **Validation:** `ad` → `zorunlu_alan`; `tur` → `gecersiz_secim`; e-posta list valid → `gecersiz_eposta`; `vkn` only
  for Tüzel → `alan_bu_turde_yok` [vkn], exactly 10 digits (text, leading zero kept) → `gecersiz_vkn`; any 11-digit
  number in any field → `tc_kimlik_yasak`; `buro` known → `gecersiz_secim`; same folded name as a müvekkil's AD / UNVAN
  or DİĞER ADLAR → `mukerrer_onay_gerekli` p.kayitNo unless `kuskuOnay` (Q-17).
- **Plan:** `ekle MUVEKKILLER <M-max+1> {KCD NO, AD / UNVAN, TÜR (default Gerçek kişi), BÜRO (default main), DURUM:
  Aktif, SORUMLU AVUKAT (default kim), TELEFON, E-POSTA, ADRES, VERGİ NO, VERGİ DAİRESİ, YETKİLİ, İLETİŞİM NOTU, DERDEST
  DOSYA: 0, TOPLAM DOSYA: 0, KAYNAK: uygulama}`.
- **kirli:** the new row → the reconciler creates the müvekkil folder and writes "<büro> KLASÖRÜ".
- **Undo:** `sil` the new row; folder trashed only when empty (K-227).
- **Sources:** K-153 → Q-17, K-218, K-155; `old: src/app/170-motor-eylem.js:2068-2138`.

| Given | Input | Expected |
|---|---|---|
| fixed store | ad "Mavi Gıda A.Ş.", tur Tüzel, vkn "0123456789", eposta "a@b.com" | `ekle MUVEKKILLER M-0010 {KCD NO: M-0010, AD / UNVAN: "Mavi Gıda A.Ş.", TÜR: Tüzel kişi, BÜRO: KCD, DURUM: Aktif, SORUMLU AVUKAT: AY, E-POSTA: a@b.com, VERGİ NO: "0123456789", DERDEST DOSYA: 0, TOPLAM DOSYA: 0, KAYNAK: uygulama}`; kirli MUVEKKILLER[M-0010] |
| — | ad "" | Red `zorunlu_alan` [ad] |
| — | tur "Şirket" | Red `gecersiz_secim` [tur] |
| — | eposta "a@b" | Red `gecersiz_eposta` |
| — | tur Gerçek, vkn "0123456789" | Red `alan_bu_turde_yok` [vkn] |
| — | tur Tüzel, vkn "12345" | Red `gecersiz_vkn` |
| — | ad "Ali Veli", adres "… 12345678901 …" | Red `tc_kimlik_yasak` [adres] |
| — | buro "ZZZ" | Red `gecersiz_secim` [buro] |
| fixed store | ad "KURGU LTD" | Red `mukerrer_onay_gerekli` p.kayitNo M-0007 |
| same | + kuskuOnay true | plan written; ETKİNLİK "mükerrer olduğu onaylandı (M-0007 ile aynı ad)" |
| (edge) M-0007 DİĞER ADLAR "Kurgu Limited" | ad "kurgu limited" | Red `mukerrer_onay_gerekli` p.kayitNo M-0007 |

### 3.10 `muvekkilAlanDuzenle` — one müvekkil field in place

- **Input:** `{komutId, m, alan, deger}`; `alan` ∈ ad, tur, buro, sorumlu, tel, eposta, adres, vkn, vergiDairesi,
  yetkili, iletisimNotu, takma (DİĞER ADLAR).
- **Validation:** `kayit_yok`; `durum` / `pasifNedeni` → `durum_ayri_komut`; NOTLAR, MASRAF SAYFASI, the counts, KLASÖRÜ,
  KAYNAK → `alan_salt_okunur` (Q-13, K-155); `ad` empty → `zorunlu_alan`; `ad` equal to another müvekkil's (folded) →
  `mukerrer_onay_gerekli` unless `kuskuOnay`; `tur` Gerçek while VERGİ NO filled → `vkn_var`; e-posta, vkn, T.C. as in
  §3.9; unchanged → `degisiklik_yok`.
- **Plan:** the cell; for `ad`: the old name appended to DİĞER ADLAR (not when already there in any case), and the K-095
  mirrors (dosya MÜVEKKİL labels, FUTURE hearings' DAVACI / DAVALI, NOTLAR KAYIT ADI) where they still show the old name.
- **kirli:** the future hearing rows rewritten. **Undo:** normal.
- **Sources:** K-155, K-095, Q-13; `old: src/app/170-motor-eylem.js:3146-3226`.

| Given | Input | Expected |
|---|---|---|
| fixed store; E-0501-k2 DAVACI "Kurgu Ltd" | M-0007, ad "Kurgu Limited" | `yaz MUVEKKILLER[M-0007] AD / UNVAN: "Kurgu Ltd" → "Kurgu Limited", DİĞER ADLAR: ∅ → "Kurgu Ltd"`; `yaz DAVALAR[D-0118] MÜVEKKİL`, `ICRA[D-0120] MÜVEKKİL`: → "Kurgu Limited"; `yaz DURUSMALAR[E-0501-k2] DAVACI`; kirli DURUSMALAR[E-0501-k2] |
| fixed store | M-0007, tel "0212 000 00 00" | `yaz MUVEKKILLER[M-0007] TELEFON: ∅ → "0212 000 00 00"` |
| fixed store | M-0007, durum "Pasif" | Red `durum_ayri_komut` |
| fixed store | M-0007, alan "listeNotu" | Red `alan_salt_okunur` |
| fixed store | M-0007, ad "" | Red `zorunlu_alan` [ad] |
| fixed store | M-0007, ad "Örnek Yapı A.Ş." | Red `mukerrer_onay_gerekli` p.kayitNo M-0009 |
| M-0007 VERGİ NO "0123456789" | M-0007, tur "Gerçek kişi" | Red `vkn_var` |
| fixed store | M-0007, eposta "x" | Red `gecersiz_eposta` |
| M-0007 TELEFON "0212 000 00 00" | M-0007, tel "0212 000 00 00" | Red `degisiklik_yok` |
| — | M-0099, … | Red `kayit_yok` |
| (edge) M-0007 DİĞER ADLAR "kurgu ltd" | ad "Kurgu Limited" | DİĞER ADLAR not rewritten (already there, any case) |

### 3.11 `muvekkilPasifYap` / `muvekkilAktifYap`

- **Input:** `{komutId, m, neden}` / `{komutId, m}`.
- **Validation:** `kayit_yok`; pasif: `zorunlu_alan` [neden], already Pasif → `zaten_pasif`; aktif: not Pasif →
  `pasif_degil`.
- **Plan:** pasif `DURUM Aktif → Pasif`, `PASİF NEDENİ ∅ → neden`; warning `acik_dosya_var` p.sayi when it has open
  dosyalar. aktif `DURUM Pasif → Aktif`, `PASİF NEDENİ → ∅`. **Undo:** normal.
- **Sources:** K-155, K-048; `old: src/app/170-motor-eylem.js:2140-2186`.

| Given | Input | Expected |
|---|---|---|
| fixed store | pasif M-0007, "Vekâlet bitti" | `yaz MUVEKKILLER[M-0007] DURUM: Aktif → Pasif, PASİF NEDENİ: ∅ → "Vekâlet bitti"`; uyarilar [acik_dosya_var] p.sayi 1 |
| fixed store | pasif M-0007, "" | Red `zorunlu_alan` [neden] |
| M-0007 Pasif | pasif M-0007, "x" | Red `zaten_pasif` |
| fixed store | aktif M-0007 | Red `pasif_degil` |
| M-0007 Pasif "Vekâlet bitti" | aktif M-0007 | `yaz … DURUM: Pasif → Aktif, PASİF NEDENİ: "Vekâlet bitti" → ∅` |
| — | pasif M-0099 | Red `kayit_yok` |
| (edge) M-0009 with no dosya | pasif M-0009, "x" | plan without warning |

### 3.12 `muvekkilBirlestir` — Birleştir (after the preview)

- **Input:** `{komutId, kalan, yutulan, imza: string}` — `imza` from `birlestirmeOnizle` (§4) shown to the lawyer.
- **Validation:** both exist → `kayit_yok`; different → `ayni_kayit`; `kalan` Aktif → `pasif_kayit`; `yutulan` has an old
  per-client masraf tab → `eski_masraf_sekmesi` (K-094); every tab that can carry the number was read within the last
  60 s → `tazele_gerekli` p.tablolar (the session refreshes them and plans again: the old engine re-read before merging);
  the current preview's `imza` equals the input → `liste_degisti`.
- **Plan (order, K-094):** (1) `yaz MUVEKKILLER[kalan] DİĞER ADLAR` + yutulan's name; (2) every row carrying `yutulan`:
  dosya tabs MÜVEKKİL NO (+ MÜVEKKİL label), TAHSİLAT and ANLAŞMA MÜVEKKİL NO, MASRAF DEFTERİ MÜVEKKİL NO (+ MÜVEKKİL),
  NOTLAR KAYIT, YAZIŞMALAR MÜVEKKİL NO, GÖREVLER MÜVEKKİL NO (derived), FARKLI KİŞİLER lists naming it → kalan;
  (3) `sil MUVEKKILLER[yutulan] (silinenler, NEDEN "BİRLEŞTİ → <kalan>")` LAST; (4) kalan's counts.
- **kirli:** none (folders by id; the absorbed folder stays, named in the ETKİNLİK line). **Undo:** the inverse plan
  (ekle yutulan back, every number back) — conflicts per cell if someone edited since.
- **Sources:** K-094, K-093; `old: src/app/170-motor-eylem.js:3306-3440`.

| Given | Input | Expected |
|---|---|---|
| M-0009 "Örnek Yapı" with D-0150 (DAVALAR), N-0003-k2 (NOTLAR KAYIT M-0009); tables fresh; imza i1 | kalan M-0007, yutulan M-0009, imza i1 | `yaz MUVEKKILLER[M-0007] DİĞER ADLAR: ∅ → "Örnek Yapı"`; `yaz DAVALAR[D-0150] MÜVEKKİL NO: M-0009 → M-0007, MÜVEKKİL → "Kurgu Ltd"`; `yaz NOTLAR[N-0003-k2] KAYIT: M-0009 → M-0007`; `sil MUVEKKILLER[M-0009] (silinenler, NEDEN "BİRLEŞTİ → M-0007")`; counts of M-0007 |
| same | imza i0 (preview older) | Red `liste_degisti` |
| same, NOTLAR read 5 min ago | imza i1 | Red `tazele_gerekli` p.tablolar "NOTLAR" |
| — | kalan M-0007, yutulan M-0007 | Red `ayni_kayit` |
| M-0007 Pasif | kalan M-0007 | Red `pasif_kayit` [kalan] |
| M-0009 has an old per-client masraf tab | … | Red `eski_masraf_sekmesi` |
| — | yutulan M-0099 | Red `kayit_yok` |
| (edge) M-0009 has no row anywhere | kalan M-0007, yutulan M-0009, imza i1 | only DİĞER ADLAR + the sil + counts unchanged |

### 3.13 `farkliKisiler` — "Farklı kişiler" on "Olası aynı müvekkil"

- **Input:** `{komutId, a, b}`. **Validation:** `kayit_yok`; `ayni_kayit`; both already list each other →
  `degisiklik_yok`. **Plan:** on each row that does not yet list the other, `FARKLI KİŞİLER: x → "x; <öteki>"`.
- **Sources:** K-159; `old: src/app/170-motor-eylem.js:3747-3783`.

| Given | Input | Expected |
|---|---|---|
| M-0011 "Ayşe Kaya", M-0012 "Ayşe Kaya" | M-0011, M-0012 | `yaz MUVEKKILLER[M-0011] FARKLI KİŞİLER: ∅ → "M-0012"`; `yaz MUVEKKILLER[M-0012] FARKLI KİŞİLER: ∅ → "M-0011"` |
| both already marked | same | Red `degisiklik_yok` |
| — | M-0011, M-0011 | Red `ayni_kayit` |
| — | M-0011, M-0099 | Red `kayit_yok` |
| (edge) only M-0011 lists M-0012 | same | one step: M-0012's cell only |

### 3.14 `dosyaSil` / `muvekkilSil` — "Sil" in the ⋯ menu

- **Input:** `{komutId, kayitNo, neden, onayKelimesi: string, deneme?: boolean}`.
- **Validation:** `kayit_yok`; `zorunlu_alan` [neden]; `onayKelimesi` = "SİL" (typed, Q-18) → `onay_kelimesi`;
  dependents exist → `bagimli_var` p.sayi, p.turler (dosya: hearings, süreler, görevler, tebligat, özet, emsal, belge
  kayıtları, notes, live tahsilat / anlaşma / yazışma / masraf lines; müvekkil: its dosyalar and its live rows without a
  dosya); with `deneme` the record's own name, konu, mahkeme or its müvekkil's name must contain "DENEME" →
  `deneme_degil` (K-160, K-285).
- **Plan:** `sil <TAB>[no] (silinenler, NEDEN neden)`; dosya: the müvekkil's counts. With `deneme`, first every dependent
  by its own slice's removal rule (hearings and süreler to SİLİNENLER, masraf lines DURUM "Silindi", …), müvekkil's
  dosyalar with their dependents first.
- **kirli:** with `deneme`, the removed hearing / süre / görev rows (their marked Calendar events go, K-223).
- **Undo:** "Geri al" restores (Q-18). **Sources:** Q-18, K-160, K-077; `old: src/app/170-motor-eylem.js:3811-3915`.

| Given | Input | Expected |
|---|---|---|
| D-0133 with no dependents | dosya D-0133, "Yanlış açıldı", "SİL" | `sil DAVALAR[D-0133] (silinenler, NEDEN "Yanlış açıldı")` + counts |
| fixed store | D-0118, "x", "SİL" | Red `bagimli_var` p.sayi 1 p.turler "durusma" |
| D-0133 | D-0133, "x", "sil" | Red `onay_kelimesi` |
| D-0133 | D-0133, "", "SİL" | Red `zorunlu_alan` [neden] |
| fixed store | D-0118, "x", "SİL", deneme | Red `deneme_degil` |
| — | D-0999 | Red `kayit_yok` |
| (edge) D-0160 konu "DENEME" with one hearing and one masraf line | deneme | `sil DURUSMALAR[E-…] (silinenler)`, `yaz MASRAF DEFTERİ[X-…] DURUM → Silindi`, `sil DAVALAR[D-0160] (silinenler)`, counts; kirli the hearing row |

### 3.15 `kayitGeriGetir` — "Geri getir" on a passive record

- **Input:** `{komutId, tur: "dosya" | "muvekkil", kayitNo}`. The record is passive in this session because its row
  vanished from the sheet (K-069).
- **Validation:** in store → `kayit_yok`; passive → `pasif_degil`; the number is not on another live row →
  `numara_dolu`.
- **Plan:** `ekle <its TAB> <same kayıt no> {the values as last read in this session}`. **kirli:** none.
- **Sources:** K-069, K-160; `old: src/app/170-motor-eylem.js:3700-3745`. Other slices reuse the same shape for their
  kinds.

| Given | Input | Expected |
|---|---|---|
| D-0118 passive (row gone) | dosya D-0118 | `ekle DAVALAR D-0118 {…all cells as read…}` |
| fixed store (D-0118 live) | dosya D-0118 | Red `pasif_degil` |
| — | dosya D-0999 | Red `kayit_yok` |
| D-0118 passive, another live row typed D-0118 by hand | dosya D-0118 | Red `numara_dolu` |
| (edge) M-0009 passive | muvekkil M-0009 | `ekle MUVEKKILLER M-0009 {…}`; counts are derived, written with the row |

## 4. Queries

### `dosyaListesi(store, p) → {sutunlar: Sutun[], satirlar: DosyaSatir[], gruplar?: Grup[], sayi, pasifSayi}`

`p = {tur, arama?, filtre?: {durum?: string[], sorumlu?: string[], buro?: string[], alanlar?: …}, siralama?: {alan,
yon}[], grupla: "yok" | "muvekkil", pasifDahil?: boolean, simdi, kim}`. `Sutun = {alan, baslik (the sheet's heading),
duzenlenebilir: boolean, neden?: HataKodu}` in the sheet's own order; DURUM `duzenlenebilir: false, neden:
"durum_olaylarla"`. Search folds Turkish letters over kayıt no, müvekkil, karşı taraf, merci, no, süreli iş, konu,
etiket. Sort with the Turkish collator. `gruplar` (only by müvekkil, Q-52) = `{m, ad, satirSayisi}`.

- `{tur: "dava", arama: "deneme"}` → D-0118 (karşı taraf matches); `pasifSayi` counts passive rows left out.
- `{tur: "dava", grupla: "muvekkil"}` → one group "Kurgu Ltd · 1".

### `muvekkilListesi(store, p) → {sutunlar, satirlar: {kayitNo, ad, tur, tel, eposta, dosyaSayisi, bakiye: Kurus | null,
sorumlu, …}[]}`

`bakiye` = the Masraf ledger balance from the masraf slice's query (signed; `null` before Masraf is read).

### `dosyaSayfasi(store, d, p) → DosyaSayfasi`

`{baslik: {muvekkil, sifat, konu, merci, no, kayitNo, tur, buro, durum, pasif: boolean}, durumSatiri, siradakiAdim,
siradaki: SiradakiSatir[], bilgiler: {grup, alanlar: {alan, baslik, deger, duzenlenebilir, neden?}[]}[], sonBildirim:
Tarih | null, bildirilmemis: number}`. `sonBildirim` = the müvekkil's latest Giden YAZIŞMALAR row (K-158).

### `durumSatiri(dosya) → {adimlar: string[], simdiki: number, isaret: "Onay bekliyor"}`

The K-147 chain of the kind as display only, current step derived from DURUM / AŞAMA / event dates; flags outside the
flow (Bekletici mesele, Sulh / feragat, İşlemden kaldırıldı) are not steps.

- dava DURUM "Karara çıktı" → `simdiki` = index of "Karar"; sorusturma AŞAMA "İfade" → index of "İfade".

### `siradakiAdim(store, d, simdi) → {etiket: string, hedef: string} | null`

ONE primary step (IC P23): past hearing without result → "Duruşma sonucunu gir"; dava Karara çıktı → "Gerekçeli karar
tebliğini ekle"; an open süre → "<süre> · taslak yaz"; icra → "Ödeme emri tebliğini ekle"; arabuluculuk → "Toplantı
notunu hazırla"; else "Duruşmaya hazırlık notu yaz". Wording "Onay bekliyor" (lawyer).

### `catismaKontrolu(store, {m, karsi, karsiVekil}) → {sonuc: "temiz" | "uyari", eslesmeler: {kayitNo, neden}[]}`

Folded comparison: `karsi` / `karsiVekil` against every müvekkil's AD / UNVAN and DİĞER ADLAR; the müvekkil's name
against every dosya's KARŞI TARAF. Example: karsi "kurgu ltd" → `{sonuc: "uyari", eslesmeler: [{kayitNo: "M-0007",
neden: "karşı taraf müvekkil"}]}`; karsi "Mavi A.Ş." → `temiz`.

### `mukerrerDosya(store, {mahkeme, esas}) → KayitNo | null` · `benzerMuvekkil(store, {ad, tel?, eposta?}) →
{kayitNo, neden: "ad" | "diger_ad" | "iletisim"}[]`

The live lines of the two Yeni sheets ("Bu dosya zaten var · Dosyayı aç / Yine de aç", "Benzer kayıt var").

### `mahkemeOnerileri(store, tur, yazilan) → string[]`

The office's own normalised merci values of that kind, folded prefix match, most used first (K-152; no Soorgla, K-019).

### `birlestirmeOnizle(store, kalan, yutulan) → {satirlar: {sekme, kayitNo, alan}[], imza: string, engel?:
"eski_masraf_sekmesi"}`

`imza` = sorted `"<sekme>/<kayıt no>"` list hashed; any change in the list changes it.

### `olayOnerileri(dosya, olay, tarih) → {baslik, kural, baslangic}[]`

dava `karar` → "Kanun yolu süresi (istinaf) · gerekçeli karar tebliğinden başlar"; `istinaf` → "Temyiz süresi"; icra
`karar` → "Kanun yolu süresi"; sorusturma `kyok` → "İtiraz süresi · KYOK tebliğinden başlar". No day count (K-181).

### `muvekkilSayilari(store, m) → {derdest: number, toplam: number}`

The derived DERDEST DOSYA / TOPLAM DOSYA (not Kapandı / every live dosya, every kind, both büro files). M-0007 in the
fixed store → `{derdest: 2, toplam: 3}` as stored; after `dosyaKapat D-0118` → `{1, 3}`.

### `bildirilmemisGelismeler(store, d) → number`

ETKİNLİK lines of the dosya after the later of (last Giden YAZIŞMALAR of its müvekkil, BİLDİRİM GEREKMİYOR); lines of
kinds that are not developments (field edits of contact data, ETKİNLİK of undo) are left out.

## 5. Inbox items produced

`drive-klasor`, `bildirilmedi`, `siradaki-yok`, `satir-silindi` (dosya, müvekkil), `muvekkil-yok`, `ayni-muvekkil` —
triggers and buttons in `bugun.md` §5 (rows 8, 9, 10, 13, 20, 21).

## 6. Açık sorular

- **D-01 — Per-kind status words ("Onay bekliyor", Y-06, Q-67, K-311).** Only the five DURUM words are written; the K-147
  chains are display; SORUŞTURMA's AŞAMA vs DURUM split stays as built (AŞAMA carries the chain). A lawyer confirms
  before cutover.
- **D-02 — Proposals have no place in `Yanit`.** K-145 / K-149 return proposals with the answer (the old `oneriler`);
  MIMARI §3 `Yanit` has `deger?` and `uyarilar?` only. Default: proposals are a separate pure query (`olayOnerileri`)
  called after `yazildi`. MIMARI owner to confirm or add `oneriler` to `yazildi`.
- **D-03 — Retry rule and moved rows.** MIMARI §4: "A new row whose kayıt no already exists counts as applied." Kind
  change and büro move write the SAME kayıt no into another tab / file while the old row still exists. The rule must be
  per target tab, or these plans are silently skipped on retry.
- **D-04 — Order across files.** MIMARI §4 runs a plan "once per spreadsheet file". The merge needs MUVEKKILLER touched
  first (DİĞER ADLAR) and last (the absorbed row), with other files between; the büro move needs the target file before
  the source. Default: the executor splits a plan into consecutive same-file batches in plan order.
- **D-05 — Fresh read before a merge.** The old engine re-read every tab before merging (rows another device added for the
  absorbed number would otherwise stay behind). A planner cannot read; default: `tazele_gerekli` (60 s) and the session
  refreshes and re-plans.
- **D-06 — Kind change keeps DURUM.** A dava "Karara çıktı" turned into icra keeps the word; K-148 allows the same five
  words in every kind, so nothing is lost. Lawyer to confirm.
- **D-07 — Closing date rule.** Refusing a future date and a date before the açılış is new (the old engine only checked
  the format). "Onay bekliyor" (lawyer).
- **D-08 — Geri getir after a reload.** K-160 restored a row from SİLİNENLER in a later session; the new read path does
  not read SİLİNENLER and keeps no copy (K-025). Default: "Geri getir" works only within the session that saw the row;
  a later restore is done by hand from SİLİNENLER. Owner to confirm.
- **D-09 — Yeni dosya's Drive folder before the row?** K-152 says "folder and row created together"; MIMARI §7: the sheet
  first, the folder after, by the reconciler. MIMARI applied; the Dosya page shows "Drive klasörü açılıyor…" until
  DRIVE KLASÖRÜ is written back.
- **D-10 — Typed confirmation words.** Q-17 asks a typed confirmation for duplicates and Q-18 for "Sil"; the word itself is
  not decided. Default: "EVET" for a duplicate (the planner only receives `kuskuOnay: true`), "SİL" for a delete (checked
  by the planner).

## 7. Codes used

`bagli_degil`, `salt_okunur`, `sutun_yok`, `sekme_yok` "Bu dosyada {sekme} sekmesi yok" (guard) ·
`zorunlu_alan` "{alan} boş bırakılamaz" · `kayit_yok` "Kayıt bulunamadı" · `gecersiz_secim` "{alan}: listedeki
değerlerden biri olmalı" · `gecersiz_tarih` "Tarih geçersiz" · `para_ondalik` "Tutar en çok iki ondalık (kuruş)
olabilir" · `gecersiz_tutar` "Tutar sıfırdan küçük olamaz" · `alan_bu_turde_yok` "{alan} bu dosya türünde yok" ·
`alan_salt_okunur` "{alan} başka kayıttan gelir; burada değişmez" · `tc_kimlik_yasak` "T.C. kimlik numarası tabloya
yazılmaz" · `mukerrer_onay_gerekli` "Bu kayıt zaten var: {kayitNo}. Yine de eklemek için onay yazın" ·
`catisma_onay_gerekli` "Çatışma uyarısı: {eslesme}. Yine de açmak için onaylayın" · `pasif_kayit` "{kayitNo} pasif:
önce etkin yapın" · `durum_olaylarla` "Durum olaylarla değişir" · `durum_ayri_komut` "Durum Pasif yap / Etkin yap ile
değişir" · `buro_dosyasi_farkli` "Başka büronun dosyasına taşımak için Büroyu değiştir'i kullanın" · `degisiklik_yok`
"Değer değişmedi" · `olay_yok` "Bu olay bu dosya türünde yok ({olaylar})" · `dosya_kapali` "Dosya kapalı: önce yeniden
açın" · `zaten_kapali` "Dosya zaten kapalı" · `kapali_degil` "Dosya kapalı değil" · `ayni_tur` "Dosya zaten bu türde" ·
`durusmasi_var` "Arabuluculuk dosyasında duruşma olmaz; önce duruşmaları kaldırın" · `ayni_buro` "Dosya zaten bu
büronun" · `gecersiz_eposta` "E-posta adresi geçersiz" · `gecersiz_vkn` "Vergi no 10 haneli olmalı" · `vkn_var` "Vergi
nosu olan müvekkil gerçek kişi yapılamaz" · `zaten_pasif` "Müvekkil zaten pasif" · `pasif_degil` "Kayıt pasif değil" ·
`ayni_kayit` "Aynı kayıt iki kez verildi" · `eski_masraf_sekmesi` "Bu müvekkilin eski masraf sekmesi var: önce deftere
taşınmalı" · `tazele_gerekli` "Tablolar yeniden okunuyor; birleştirme sonra yapılır" · `liste_degisti` "Bu arada
satırlar değişti: önizlemeyi yeniden açın" · `onay_kelimesi` "Onay kelimesi yanlış" · `bagimli_var` "Bağlı {sayi}
kayıt var: önce onlar kaldırılmalı" · `deneme_degil` "Yalnız adında DENEME geçen kayıt böyle silinir" · `numara_dolu`
"Bu numara tabloda başka bir satırda".

Warnings: `acik_is_kaldi` "Açık süre ve görevler listede kalır" · `acik_dosya_var` "Bu müvekkilin {sayi} açık dosyası
var" · `alan_tasinmadi` "Yeni sekmede sütunu olmayan değerler SİLİNENLER kopyasında kaldı".

Browser journeys touched (MIMARI §11): each form reaching its cell (Yeni dosya, Yeni müvekkil, a Bilgiler edit) ·
undo · conflict.
