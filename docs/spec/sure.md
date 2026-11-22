# Slice `sure` — deadlines (süre) and tebligat

Architecture: `docs/MIMARI.md` (wins). Decisions: K-156, K-174…178, K-180, K-181, K-187, K-306, K-312, Q-28, Q-29, Q-46,
Q-53…66, KARARLAR Y-06. Headings from `old: src/app/136-tablo-kayitlar.js:796-901` (SÜRELER, TEBLİGAT); `docs/sozlesme/`
is authoritative once frozen. The calculator lives in `cekirdek/sure` (one pure function over rule rows + holiday data);
the slice `alan/sure` holds the commands and queries.

## 1. Purpose and screens

A deadline is computed by the app from a rule, checked against Soorgla only when the lawyer asks, and always decided by the
lawyer (K-174). The result block shows **Güvenli son gün** first, then the kanuni son gün, the steps, and — when they
differ — the app, Soorgla and lawyer values side by side with the chosen one marked (K-176).

- **Süre hesabı** (Hukuk / Dosya › Yeni › Süre): rule picker (full list, never pre-chosen from the stage, Q-66), Tebliğ
  türü (Fiziki · UETS · Tefhim (duruşmada) · Muhtara / kapıya yapıştırma, Q-29), start day, "Adli tatilde görülen iş
  (HMK 103)" tick (pre-ticked per Q-53), "Tutuklu" tick (CMK rules, Q-56), "Belgede yazan süre", Hesapla → result block →
  "Kaydet" / "Kuralı değiştir" / "Tarihi elle gir" (K-174).
- **Tebligat geldi** sheet: dosya, tebliğ date, konu, channel, document link, the required tick "Evraktan kontrol ettim",
  and the süre block above (K-156).
- Takvim, Bugün, Dosya › İş list open süreler (queries §4). Every rule shows « Onay bekliyor » until a lawyer confirms it.

## 2. User jobs

1. Compute a deadline from a tebliğ, see each step and every warning, and save it to SÜRELER.
2. Override the date by hand with a reason; see who set it and when (K-175).
3. Record a tebligat that starts a süre in one save (K-156).
4. Close a süre as done / "UYAP'a verildi", or cancel it.
5. Be told when a holiday change or a later rule confirmation would move an open süre — never have it moved silently
   (K-177).
6. A lawyer confirms a rule (« Onay bekliyor » → confirmed) (Q-65).

## 3. Commands

Pure planners `(store, girdi, simdi, kim) → Plan | Red`; `bugun` = date of `simdi` (Europe/Istanbul). SON GÜNCELLEME is
stamped by the executor. Undo = `geriAl(komutId)`; the inverse marks the same rows `kirli` again.

### 3.1 `sureBelirle` (new süre or a change)

Input:

```ts
type SureBelirleGirdi = {
  kayitNo?: KayitNo;            // change an existing süre
  dosya?: KayitNo;              // required for a new one
  kaynak: "uygulama" | "soorgla" | "elle";
  sonGun: string;               // the kanuni son gün the lawyer accepts
  guvenli?: string;
  kuralId?: string; baslangic?: string;
  tebligat?: "fiziki" | "uets" | "tefhim" | "muhtar";
  n?: number; birim?: Birim; yazan?: { n: number; birim: Birim };
  ivedi?: boolean; tutuklu?: boolean;
  baslik?: string;              // SÜRE TÜRÜ, required for a new one
  dayanak?: string; neden?: string; sorumlu?: string;
};
```

Validation, in order:

1. `kaynak` not in the list → `sure_kaynagi_gecersiz`.
2. `kayitNo` given and not found → `sure_yok`; its DURUM Yapıldı / İptal → `sure_kapali`.
3. New: `dosya` not found → `dosya_yok`; `baslik` blank → `sure_turu_bos`.
4. `sonGun` not a valid date → `tarih_gecersiz`; `guvenli` given and invalid → `tarih_gecersiz` (alanlar ["guvenli"]).
5. `elle` with blank `neden` → `elle_neden_bos` (K-175).
6. `uygulama`: `kuralId` unknown → `kural_yok`; `baslangic` missing / invalid → `baslangic_gecersiz`; run `sureHesapla`
   (§5.1); its refusal is returned as is; its `kanuni` ≠ `sonGun` → `sure_tarihi_uyusmuyor` (p.hesap = the computed day).
7. `soorgla`: `kuralId` + `baslangic` required (`kural_yok`, `baslangic_gecersiz`); the store's Soorgla answers of this
   session (store field, filled only when the lawyer pressed "Soorgla ile karşılaştır", Q-46) hold no answer for
   (kural, baslangic, uets) → `soorgla_cevabi_yok`; the answer ≠ `sonGun` → `sure_tarihi_uyusmuyor`. Soorgla never sets,
   moves or closes a süre by itself (K-178).
8. Non-karşı rule and `guvenli` > `sonGun` → `guvenli_son_gunden_sonra`.

Güvenli son gün when not given: `uygulama` → the calculator's `guvenli`; `soorgla` / `elle` → `sonGun` moved back to the
nearest working day (karşı rule: the next working day after `sonGun`) — GÜVENLİ SON GÜN follows a hand-set day (K-175).

Planned cells, new süre — `ekle` SÜRELER:

| Heading | Value |
|---|---|
| KAYIT NO | new `E-…` (device tag) |
| DOSYA NO | `dosya` |
| SÜRE TÜRÜ | `baslik` |
| BAŞLANGIÇ | `baslangic` (as typed; for UETS the ulaşma day) or empty |
| SON GÜN / GÜVENLİ SON GÜN | `sonGun` / güvenli |
| DAYANAK | `dayanak`, else the rule's `dayanak` |
| DURUM | "Onaylandı" |
| SORUMLU | `sorumlu`, else `kim` |
| ONAYLAYAN / ONAY TARİHİ | `kim` / `bugun` |
| KAYNAK | the tebligat kayıt no when saved by `tebligatKaydet`, else empty |
| KURAL | `kuralId` or empty |
| KARŞI TARAF SÜRESİ | "Evet" when the rule is `karsi`, else empty (K-187) |
| SÜRE KAYNAĞI | uygulama · Soorgla · elle |
| KİM / NE ZAMAN / NEDEN | `kim` / `simdi` ISO / `neden` (K-175: KİM and NE ZAMAN for every source) |
| SOORGLA DURUMU | "Soorgla doğruladı" when a Soorgla answer equals `sonGun`, "Soorgla doğrulamadı" when it differs or Soorgla was unreachable, empty when not asked (K-178) |

Plus `yaz` the dosya row's SÜRELİ İŞ (DAVALAR / İCRA only) = `sureliIsMetni` (§5.4) when it changes.
Change (`kayitNo`): `yaz` SON GÜN, GÜVENLİ SON GÜN, SÜRE KAYNAĞI, KİM, NE ZAMAN, NEDEN, and KURAL / SOORGLA DURUMU when
given; SÜRELİ İŞ. The previous values stay in the plan's inverse and in the activity line (K-175 "a second hand-set keeps
the first"). `kirli`: the süre row (its Calendar event, §5.5).

Örnekler (fixture F at the end of §3):

| # | Given | Input | Expected |
|---|---|---|---|
| B1 | F | `{dosya:"D-0118", kaynak:"uygulama", kuralId:"hmk_istinaf", baslangic:"2026-11-02", tebligat:"fiziki", sonGun:"2026-11-16", baslik:"İstinaf"}` | `ekle` SÜRELER: KAYIT NO E-new, DOSYA NO D-0118, SÜRE TÜRÜ İstinaf, BAŞLANGIÇ 2026-11-02, SON GÜN 2026-11-16, GÜVENLİ SON GÜN 2026-11-16, DAYANAK "HMK m. 345 …", DURUM Onaylandı, SORUMLU Ahmet, ONAYLAYAN Ahmet, ONAY TARİHİ 2026-11-20, KURAL hmk_istinaf, KARŞI TARAF SÜRESİ "", SÜRE KAYNAĞI uygulama, KİM Ahmet, NE ZAMAN 2026-11-20T10:00:00+03:00, NEDEN "", SOORGLA DURUMU ""; `yaz` DAVALAR D-0118 SÜRELİ İŞ ""→"16.11.2026 İstinaf"; kirli [E-new] |
| B2 | F | B1 with `sonGun:"2026-11-17"` | Red `sure_tarihi_uyusmuyor`, p.hesap "2026-11-16" |
| B3 | F | `{dosya:"D-0118", kaynak:"elle", sonGun:"2026-11-13", baslik:"İstinaf"}` | Red `elle_neden_bos` |
| B4 | F | B3 + `neden:"Müvekkil tebliği 30.10'da aldığını söyledi"` | `ekle` SON GÜN 2026-11-13, GÜVENLİ SON GÜN 2026-11-13 (Friday, working day), SÜRE KAYNAĞI elle, NEDEN as typed, KURAL ""; kirli [E-new] |
| B5 | F | `{dosya:"D-0118", kaynak:"elle", sonGun:"2026-11-15", neden:"x", baslik:"y"}` (Sunday) | GÜVENLİ SON GÜN 2026-11-13 (back to Friday); SON GÜN 2026-11-15 as typed |
| B6 | F, süre E-0700-k1 (SON GÜN 2026-11-16, uygulama) | `{kayitNo:"E-0700-k1", kaynak:"elle", sonGun:"2026-11-12", neden:"Güvenli olsun"}` | `yaz` E-0700-k1: SON GÜN 2026-11-16→2026-11-12, GÜVENLİ SON GÜN 2026-11-16→2026-11-12, SÜRE KAYNAĞI uygulama→elle, KİM, NE ZAMAN, NEDEN ""→"Güvenli olsun"; SÜRELİ İŞ "16.11.2026 İstinaf"→"12.11.2026 İstinaf"; kirli [E-0700-k1] |
| B7 | F | `{kaynak:"uygulama", kuralId:"yok_boyle", baslangic:"2026-11-02", sonGun:"2026-11-16", dosya:"D-0118", baslik:"x"}` | Red `kural_yok` |
| B8 | F | `{dosya:"D-0118", kaynak:"soorgla", kuralId:"hmk_istinaf", baslangic:"2026-11-02", sonGun:"2026-11-16", baslik:"İstinaf"}`, no Soorgla answer in the store | Red `soorgla_cevabi_yok` |
| B9 | F + Soorgla answer (hmk_istinaf, 2026-11-02, fiziki) = 2026-11-16 | B8 input | `ekle` as B1 with SÜRE KAYNAĞI Soorgla, SOORGLA DURUMU "Soorgla doğruladı" |
| B10 | F | `{dosya:"D-0118", kaynak:"uygulama", kuralId:"tbk315", baslangic:"2026-11-02", sonGun:"2026-12-02", baslik:"Kira ödeme süresi"}` | `ekle` SON GÜN 2026-12-02, GÜVENLİ SON GÜN 2026-12-03 (İşlem için en erken gün), KARŞI TARAF SÜRESİ "Evet"; uyarilar [`karsi_taraf_suresi`, `onay_bekliyor`] |
| B11 | F, E-0700-k1 DURUM Yapıldı | B6 input | Red `sure_kapali` |
| B12 | F | B1 with `guvenli:"2026-11-18"` | Red `guvenli_son_gunden_sonra` |
| B13 | F | B1 without `baslik` | Red `sure_turu_bos` |

Sources: `old: src/app/170-motor-eylem.js:1600-1764`; K-174…178; old test `audit/tests/sure-kanun.mjs:164-…` (TBK 315).

### 3.2 `sureTamamla`

Input `{ kayitNo; uyap?: boolean }`. A süre ends with "UYAP'a verildi" or done (K-156).
Validation: `sure_yok`; DURUM Yapıldı / İptal → `sure_kapali`.
Planned: `yaz` DURUM → "Yapıldı", TAMAMLAYAN `kim`, TAMAMLANMA `bugun`, UYAP'A VERİLDİ `"<kim> · <bugun GG.AA.YYYY>"` when
`uyap`; SÜRELİ İŞ re-derived. `kirli`: none (a finished süre keeps its event, K-223).

| # | Given | Input | Expected |
|---|---|---|---|
| C1 | F, E-0700-k1 open | `{kayitNo:"E-0700-k1", uyap:true}` | `yaz` DURUM Onaylandı→Yapıldı, TAMAMLAYAN ""→Ahmet, TAMAMLANMA ""→2026-11-20, UYAP'A VERİLDİ ""→"Ahmet · 20.11.2026"; SÜRELİ İŞ "16.11.2026 İstinaf"→""; kirli [] |
| C2 | F, E-0700-k1 Yapıldı | `{kayitNo:"E-0700-k1"}` | Red `sure_kapali` |

Sources: `old: 170-motor-eylem.js:1766-1801`.

### 3.3 `sureIptal`

Input `{ kayitNo; neden }`. Validation: `sure_yok`; `sure_kapali`; blank `neden` → `iptal_nedeni_bos`.
Planned: `yaz` DURUM → "İptal", NEDEN → `"İptal: <neden>"`, KİM, NE ZAMAN; SÜRELİ İŞ. `kirli`: the süre row (wanted
state `yok`, §5.5).

| # | Given | Input | Expected |
|---|---|---|---|
| X1 | F, E-0700-k1 open | `{kayitNo:"E-0700-k1", neden:"Karar kesin, kanun yolu yok"}` | `yaz` DURUM Onaylandı→İptal, NEDEN ""→"İptal: Karar kesin, kanun yolu yok", KİM, NE ZAMAN; SÜRELİ İŞ →""; kirli [E-0700-k1] |
| X2 | F | `{kayitNo:"E-0700-k1", neden:""}` | Red `iptal_nedeni_bos` |

Old: no such action (`EKRAN-GOREVLERI` screen 4 "süre: NO ACTION YET"); the DURUM list has "İptal" (Açık sorular S-6).

### 3.4 `tebligatKaydet` (the tebligat chain, K-156)

Input `{ dosya; tebligTarihi; konu; kanal?: "UETS" | "Fiziki" | "Tefhim" | "Muhtar / kapıya yapıştırma"; belge?: { ad;
driveId }; evrakKontrol: boolean; sure?: SureBelirleGirdi }`.

Validation: `dosya_yok`; `tebligTarihi` invalid → `tarih_gecersiz`; `konu` blank → `konu_bos`; `evrakKontrol` not true →
`evrak_kontrol_yok` (K-156: no save without "Evraktan kontrol ettim"); `sure` through §3.1 with `dosya` and
`baslangic = sure.baslangic ?? tebligTarihi` and `tebligat` from `kanal` (UETS → uets, Tefhim → tefhim, Muhtar → muhtar,
else fiziki) — its codes with `alanlar: ["sure"]`.

Planned: `ekle` TEBLİGAT — KAYIT NO new `T-…`, DOSYA NO, TEBLİĞ TARİHİ (as typed; for UETS the ulaşma day), KONU, KAYNAK
(`kanal`), BELGE (the Drive link; the document's read text is never copied to the sheet, K-156), SÜRE KAYIT NO (the new
süre's kayıt no, else empty), DURUM ("Onaylandı" with a süre, else "Bekliyor"), EVRAKTAN KONTROL `"<kim> · <simdi
GG.AA.YYYY SS:DD>"`. Then the §3.1 steps of `sure` with SÜRELER KAYNAK = the tebligat kayıt no. `kirli`: the süre row.

| # | Given | Input | Expected |
|---|---|---|---|
| G1 | F | `{dosya:"D-0118", tebligTarihi:"2026-11-02", konu:"Gerekçeli karar", kanal:"UETS", evrakKontrol:true, sure:{kaynak:"uygulama", kuralId:"hmk_istinaf", sonGun:"2026-11-23", baslik:"İstinaf"}}` | `ekle` TEBLİGAT: T-new, DOSYA NO D-0118, TEBLİĞ TARİHİ 2026-11-02, KONU Gerekçeli karar, KAYNAK UETS, SÜRE KAYIT NO E-new, DURUM Onaylandı, EVRAKTAN KONTROL "Ahmet · 20.11.2026 10:00"; `ekle` SÜRELER E-new (BAŞLANGIÇ 2026-11-02, SON GÜN 2026-11-23, GÜVENLİ SON GÜN 2026-11-20, KAYNAK T-new, KURAL hmk_istinaf); SÜRELİ İŞ; kirli [E-new] |
| G2 | F | G1 with `evrakKontrol:false` | Red `evrak_kontrol_yok` |
| G3 | F | G1 with `sure.sonGun:"2026-11-16"` (UETS ignored) | Red `sure_tarihi_uyusmuyor`, alanlar ["sure"], p.hesap 2026-11-23 |
| G4 | F | `{dosya:"D-0118", tebligTarihi:"2026-11-02", konu:"Bilirkişi raporu", evrakKontrol:true}` | `ekle` TEBLİGAT DURUM "Bekliyor", SÜRE KAYIT NO ""; kirli []; inbox `tebligat_suresiz` later (§6) |
| G5 | F | G4 with `konu:""` | Red `konu_bos` |

Sources: `old: 170-motor-eylem.js:1803-1876`; K-156 (the old code did not enforce the tick — Açık sorular S-7).

### 3.5 `sureKuraliOnayla` (Q-65)

Input `{ kuralId }`. Validation: unknown → `kural_yok`; `kim` is not a lawyer in EKİP → `avukat_degil`; already confirmed →
`degisiklik_yok`. Planned: `yaz` / `ekle` AYARLAR key `sureKuralOnayi.<kuralId>` = `{"kim":…,"tarih":…}` (Açık sorular
S-2). `kirli`: none. The rule's `avukatOnayi` becomes "evet" when the store holds this key; « Onay bekliyor » disappears.

| # | Given | Input | Expected |
|---|---|---|---|
| O1 | F (Ahmet = avukat) | `{kuralId:"iik_istinaf"}` | `ekle` AYARLAR `sureKuralOnayi.iik_istinaf` = `{"kim":"Ahmet","tarih":"2026-11-20"}` |
| O2 | F, kim "Selin" (stajyer) | O1 input | Red `avukat_degil` |

### Fixture F

`simdi` 2026-11-20 10:00 Europe/Istanbul (Friday), `kim` Ahmet (avukat). Dosya D-0118 (dava, DAVALAR, SÜRELİ İŞ empty).
Süre E-0700-k1: D-0118, SÜRE TÜRÜ İstinaf, BAŞLANGIÇ 2026-11-02, SON GÜN 2026-11-16, GÜVENLİ SON GÜN 2026-11-16, KURAL
hmk_istinaf, SÜRE KAYNAĞI uygulama, DURUM Onaylandı. Holiday data H (§5.2).

## 4. Queries

| Query | Params | Output | Rules |
|---|---|---|---|
| `acikSureler` | `{ dosya?; kim? }`, `bugun` | `{ kayitNo, dosya, baslik, sonGun, guvenli, karsi, kaynak, durum: "gecmis" \| "bugun" \| "yaklasan" \| "ileride", kalanGun }[]` sorted by güvenli | open = DURUM Onaylandı or empty; `yaklasan` = güvenli within 3 days (Q-30 reminder); `gecmis` = güvenli < bugun (karşı rule: never gecmis — it is the first action day) |
| `sureKurallari` | — | rule rows (§5.1 table) with `avukatOnayi` merged from AYARLAR | list order as §5.1; no auto-choice from the dosya stage (Q-66) |
| `ivediOnerisi` | `dosya` | boolean | true (pre-tick "Adli tatilde görülen iş") for iş davası with müvekkil işçi-davacı, aile (nafaka, velayet), çekişmesiz işler (Q-53, Onay bekliyor); the lawyer can untick |
| `sureYenidenKontrol` | `tatiller`, `bugun` | `{ kayitNo, kayitli, yeni }[]` | for each open süre with SÜRE KAYNAĞI uygulama and KURAL + BAŞLANGIÇ, recompute; differing kanuni → item. Never writes (K-177); Soorgla is never called (Q-46) |

Examples: F → `acikSureler({})` = [E-0700-k1, durum gecmis (16.11 < 20.11), kalanGun −4]; F with bugun 2026-11-13 →
durum yaklasan, kalanGun 3; `ivediOnerisi(D-0118 iş davası, müvekkil davacı işçi)` = true.

## 5. Pure functions

### 5.1 Rules as data (`cekirdek/sure`, K-306)

Every rule: `{ id, ad, n: number | null, birim: "gun" | "hafta" | "ay" | "yil" | "isgunu" | null, tatil: "hmk" | "cmk" |
false, cumartesiIsGunu?, karsi?, guvenliN?, dayanak, uyari?, soorglaKodu?, yururluk: { bas?: string; bit?: string },
avukatOnayi: "hayir" | "evet" }`. `n: null` = the period is written in the document (the lawyer types n + birim).
`tatil`: "hmk" = HMK m.104 / İYUK m.8 (+7 days after 31 August), "cmk" = CMK m.331/4 (+3 days), false = no recess effect.
Every rule ships with `avukatOnayi: "hayir"` and shows « Onay bekliyor » (Q-65, K-312, Y-06). The ids are data: they are
stored in SÜRELER · KURAL and are kept unchanged for existing rows. `yururluk` is filled by the lawyer when confirming
(Açık sorular S-3). Source: `old: src/app/002-deadline-rules-0-32-the-app-s-own-table-written-.js:53-322`.

| id | n birim | tatil | special | dayanak (short) |
|---|---|---|---|---|
| hmk_istinaf | 2 hafta | hmk | | HMK 345 |
| hmk_temyiz | 2 hafta | hmk | uyarı: işe iade BAM kararı kesin | HMK 361/1 (7251) |
| hmk_cevap | 2 hafta | hmk | uyarı: ek süre HMK 127 | HMK 127 |
| hmk_replik | 2 hafta | hmk | | HMK 136 |
| hmk_bilirkisi | 2 hafta | hmk | uyarı: ek süre HMK 281/1 | HMK 281/1 |
| hmk_kanunyolu_cevap | 2 hafta | hmk | | HMK 347/2, 366 |
| hmk_kesin | null | hmk | uyarı: extension disputed (Q-57) | HMK 94 |
| hmk_tedbir_itiraz | 1 hafta | false | | HMK 394/2, 103/1-a |
| iik_itiraz | 7 gun | false | | İİK 62 |
| iik_sikayet | 7 gun | false | | İİK 16 |
| iik_icra_emri | 7 gun | false | | İİK 33 |
| iik_haciz_itiraz | 7 gun | false | uyarı: borçlu için şikâyet | İİK 89 |
| iik_kambiyo | 5 gun | false | uyarı: icra mahkemesine | İİK 168/3-5, 170 |
| iik_ihtiyati_haciz | 7 gun | false | | İİK 265/1 |
| iik_itirazin_iptali | 1 yil | false | uyarı: hak düşürücü (Q-58) | İİK 67/1 |
| iik_istinaf | 2 hafta | false | guvenliN 10 (Q-64, K-181) | İİK 363 |
| iik_temyiz | 2 hafta | false | uyarı: recess not confirmed (Q-64) | İİK 364/2 (7499) |
| iik_itirazin_kaldirilmasi | 6 ay | false | | İİK 68/1 |
| iik_menfi_tespit | 15 gun | false | | İİK 89/3 |
| iyuk_45_2 | 7 gun | false | | İYUK 45/2 |
| iyuk_20a_ivedi | null | false | | İYUK 20/A |
| iyuk_dava | 60 gun | hmk | uyarı: tek mahkeme (İYUK 61/1); 07.09 not 08.09 (Q-59) | İYUK 7, 8 |
| iyuk_vergi | 30 gun | hmk | uyarı: tek mahkeme | İYUK 7, 8 |
| iyuk_istinaf | 30 gun | hmk | uyarı: tek mahkeme | İYUK 45 |
| iyuk_temyiz | 30 gun | hmk | uyarı: tek mahkeme; 7589 scope | İYUK 46 |
| cmk_istinaf | 2 hafta | cmk | uyarı: tutuklu tick | CMK 273/1 (7499) |
| cmk_temyiz | 2 hafta | cmk | uyarı: tutuklu tick | CMK 291/1 |
| cmk_itiraz | 2 hafta | cmk | dayanak cites 268/1 and 173/1 separately (Q-60) | CMK 268/1, 173/1 |
| aym_bireysel | 30 gun | false | | 6216 m.47/5 |
| ise_iade | 1 ay | false | | 4857 m.20/1 |
| ise_iade_dava | 2 hafta | false | start = son tutanak günü | 4857 m.20/1 |
| ise_baslatma | 10 isgunu | false | cumartesiIsGunu (Q-61) | 4857 m.21/5 |
| tbk315 | 30 gun | false | karsi (Q-54, K-187) | TBK 315 |

### 5.2 Holiday data

`TatilVerisi = { tamYillar: number[]; tatiller: string[]; arifeler: string[] }`, in code (K-180), read-only in Ayarlar ›
Resmî tatiller with the line "Süre hesabı uygulamanın kendi tatil listesini kullanır (2028 için güncelleme gerekir)" (Q-28,
which beats K-185). Complete years: **2026, 2027**.

- 2026: 01-01; 03-20, 03-21, 03-22 (Ramazan Bayramı); 04-23; 05-01; 05-19; 05-27, 05-28, 05-29, 05-30 (Kurban Bayramı);
  07-15; 08-30; 10-29. Arife (half day): 03-19, 05-26, 10-28.
- 2027: 01-01; 03-09, 03-10, 03-11 (Ramazan); 04-23; 05-01; 05-16, 05-17, 05-18, 05-19 (Kurban; 05-19 also national);
  07-15; 08-30; 10-29. Arife: 03-08, 05-15, 10-28.
- 2025 and 2028: fixed national days only (01-01, 04-23, 05-01, 05-19, 07-15, 08-30, 10-29; arife 10-28); religious
  holidays unknown.

Outside the complete years the calculator still runs (weekends + the known fixed days) and adds `tatil_yili_eksik` with
the year(s) of the start day and of the kanuni son gün; the lawyer checks the day against the official calendar (or asks
Soorgla by pressing the button). A missing year is not a release blocker (K-180); Bugün raises `tatil_yili_eksik` from
1 October of the last complete year (§6).

### 5.3 The calculator `sureHesapla(girdi, kurallar, tatiller) → SureSonucu | Red`

```ts
type SureGirdisi = { kuralId: string; baslangic: string; tebligat: "fiziki" | "uets" | "tefhim" | "muhtar";
  n?: number; birim?: Birim; yazan?: { n: number; birim: Birim }; ivedi?: boolean; tutuklu?: boolean;
  soorglaSonGun?: string; bugun: string };
type SureSonucu = { teblig: string; ham: string; kanuni: string; guvenli: string; islemGunu?: string;
  tartismali?: { tarih: string }; adimlar: { kod: string; p: Record<string, string> }[]; uyarilar: HataKodu[];
  gecmis: "" | "guvenli" | "kanuni" };
```

`kapali(g)` = Saturday, Sunday or a holiday. `kapaliIsgunu(g)` = Sunday or a holiday (rules with `cumartesiIsGunu`).
Dates are calendar dates in Europe/Istanbul; no time of day.

1. **Refusals.** Unknown rule → `kural_yok`; rule `n: null` and no positive `n` → `sure_girilmeli`; `baslangic` not
   `YYYY-MM-DD` → `baslangic_gecersiz`.
2. **Tebliğ day.** `uets`: teblig = baslangic + 5 days (the end of the 5th day after reaching the address, Tebligat K.
   m.7/a), warning `uets_ulasma_gunu`. `tefhim`: teblig = baslangic, warning `tefhim_gerekceli` (if the süre runs from the
   reasoned judgment's service, enter that day — HMK 345, 361; CMK 273, 291). `muhtar` and `fiziki`: teblig = baslangic
   (for m.21 / m.35 the lawyer enters the day the law deems served).
3. **Raw end `ham`** (HMK m.92: counting starts the day after): gun → teblig + n; hafta → teblig + 7n; ay → same day n
   months later, clamped to the month's last day; yil → 12n months; isgunu → step day by day from teblig, counting a day
   when it is not `kapali` (or not `kapaliIsgunu`), until n are counted.
4. **Document-stated period** (`yazan`, only for rules with their own n): h2 = raw end with `yazan`. Own period: h2 < ham →
   ham = h2 (the shorter wins), warning `belgedeki_sure_esas`. Other side's period (`karsi`): h2 > ham → ham = h2 (the
   longer wins: we act after it), warning `belgedeki_sure_esas`. Different but not taken → warning
   `belgedeki_sure_farkli` (the statutory period stays).
5. **Weekend / holiday** (HMK m.93): kanuni = ham; while `kapali(kanuni)` → next day. Saturday is non-working for the END
   (Q-63), also for isgunu rules (Q-61).
6. **Judicial recess** (rule `tatil` ≠ false and kanuni ∈ [Y-07-20, Y-08-31], Y = kanuni's year):
   - `ivedi`, or `tutuklu` on a cmk rule → no extension, warning `adli_tatil_uygulanmadi` (HMK 103 / CMK 331/2-3).
   - else: if step 5 moved the day and kanuni = Y-07-20 → `tartismali = { tarih: Y-07-20 }`, warning
     `tartismali_20_temmuz` ("tartışmalı · 20.07.Y'ye göre hareket edin", Q-55); kanuni = Y-08-31 + 7 (hmk) or + 3 (cmk)
     (Q-59: the 7th day, 07.09), warning `adli_tatil_uzatti`; then step 5 again on the new day.
7. **Güvenli gün** (K-312: the safer, earlier reading): guvenli = ham; while `kapali(guvenli)` → previous day. It never
   includes the recess extension (Q-57). Rule `guvenliN`: guvenli = teblig + guvenliN days, moved back to a working day
   (Q-64). `soorglaSonGun` earlier than guvenli → guvenli = soorglaSonGun, warning `soorgla_farkli` (Q-56); any difference
   between `soorglaSonGun` and kanuni also gives `soorgla_farkli`. Invariant: guvenli ≤ kanuni for every non-karşı rule.
8. **Other side's period** (`karsi`, TBK 315): `islemGunu` = kanuni + 1, moved forward to a working day; guvenli =
   islemGunu (the box reads "İşlem için en erken gün", Q-54); warning `karsi_taraf_suresi`. Built on the default,
   « Onay bekliyor » (Y-06).
9. **Warnings.** kanuni is an arife → `arife_son_gun` (the period ends that day at 13.00, Q-62); guvenli ≠ kanuni and an
   arife → `arife_guvenli`; teblig's or kanuni's year not in `tamYillar` → `tatil_yili_eksik` (p.yil); rule id starts with
   `iyuk_` → `iyuk_tek_mahkeme`; rule `uyari` → `kural_uyarisi` (p.metin); hmk_cevap → `ek_sure_istenebilir`;
   `avukatOnayi` hayir → `onay_bekliyor`.
10. **Past.** Non-karşı and guvenli < bugun → `gecmis` = "kanuni" when kanuni < bugun (warning `kanuni_son_gun_gecmis`),
    else "guvenli" (warning `guvenli_gun_gecmis`).

`adimlar` lists each step with its dates (rendered in Turkish by `hata`: "Tebliğ 02.11.2026", "2 hafta, tebliği izleyen
günden işler (HMK m. 92) → 16.11.2026", …).

#### Örnekler (hand-calculated; each re-checked against the 2026 / 2027 calendar)

Defaults: `tebligat: "fiziki"`, bugun 2026-11-01 (so no `gecmis`), holiday data H. "old" cites the old test that asserts
the same dates. Day names: 2026-11-02 Mon, 11-07 Sat, 11-09 Mon, 11-16 Mon, 11-20 Fri, 11-21 Sat, 11-22 Sun, 11-23 Mon;
2026-07-05 Sun, 07-10 Fri, 07-11 Sat, 07-17 Fri, 07-19 Sun, 07-20 Mon, 07-24 Fri, 07-25 Sat, 07-27 Mon; 2026-08-28 Fri,
08-30 Sun, 08-31 Mon; 2026-09-03 Thu, 09-07 Mon.

| # | Rule, start, options | teblig | ham | kanuni | güvenli | Key warnings | Hand check / source |
|---|---|---|---|---|---|---|---|
| H1 | hmk_istinaf 2026-11-02 | 11-02 | 11-16 | 2026-11-16 | 2026-11-16 | onay_bekliyor | Mon + 14 = Mon. old `sure-kurallar.mjs:9` |
| H2 | hmk_istinaf 2026-11-02 uets | 11-07 | 11-21 | 2026-11-23 | 2026-11-20 | uets_ulasma_gunu | 02.11 + 5 = Sat 07.11; + 14 = Sat 21.11 → Mon 23.11; back to Fri 20.11. old `sure-kurallar.mjs:10` |
| H3 | hmk_istinaf 2026-11-08 | 11-08 | 11-22 | 2026-11-23 | 2026-11-20 | — | Sun 22.11 → Mon; back → Fri. old `sure-kurallar.mjs:11` |
| H4 | hmk_istinaf 2026-07-10 | 07-10 | 07-24 | 2026-09-07 | 2026-07-24 | adli_tatil_uzatti | Fri 24.07 in recess → 31.08 + 7 = Mon 07.09. old `sure-kurallar.mjs:12` |
| H5 | hmk_istinaf 2026-07-10 ivedi | 07-10 | 07-24 | 2026-07-24 | 2026-07-24 | adli_tatil_uygulanmadi | HMK 103: no extension. old `sure-kanun.mjs:133` |
| H6 | hmk_istinaf 2026-07-05 | 07-05 | 07-19 | 2026-09-07 | 2026-07-17 | tartismali_20_temmuz (20.07.2026), adli_tatil_uzatti | Sun 19.07 → Mon 20.07 = first recess day only by the move → disputed; extended to 07.09; güvenli back from Sun to Fri 17.07. old `sure-kanun.mjs:94-96` |
| H7 | cmk_istinaf 2026-07-11 | 07-11 | 07-25 | 2026-09-03 | 2026-07-24 | adli_tatil_uzatti | Sat 25.07 → Mon 27.07 (in recess) → 31.08 + 3 = Thu 03.09. old `sure-kanun.mjs:66` |
| H8 | cmk_istinaf 2026-07-11 tutuklu | 07-11 | 07-25 | 2026-07-27 | 2026-07-24 | adli_tatil_uygulanmadi | CMK 331/2-3. old `sure-kanun.mjs:66` |
| H9 | cmk_istinaf 2026-07-11, soorglaSonGun 2026-07-27 | 07-11 | 07-25 | 2026-09-03 | 2026-07-24 | soorgla_farkli | own güvenli 24.07 is already earlier than Soorgla's 27.07 (Q-56). old `sure-kanun.mjs:72-88` |
| H10 | hmk_cevap 2027-02-18 uets | 2027-02-23 | 2027-03-09 | 2027-03-12 | 2027-03-08 | arife_guvenli, ek_sure_istenebilir | Thu 18.02 + 5 = Tue 23.02; + 14 = Tue 09.03 (bayram 09–11.03) → Fri 12.03; güvenli back to Mon 08.03 (arife, a working day). old `sure-kanun.mjs:53-56` |
| H11 | iik_kambiyo 2026-11-02 | 11-02 | 11-07 | 2026-11-09 | 2026-11-06 | — | + 5 = Sat → Mon; back → Fri. old `sure-kurallar.mjs:26` |
| H12 | iik_itiraz 2026-11-02 | 11-02 | 11-09 | 2026-11-09 | 2026-11-09 | — | + 7 = Mon. old `sure-kurallar.mjs:22` |
| H13 | iik_itirazin_iptali 2025-07-27 | 2025-07-27 | 2026-07-27 | 2026-07-27 | 2026-07-27 | kural_uyarisi (hak düşürücü), tatil_yili_eksik (2025) | 1 year → Mon 27.07.2026; in the recess window but `tatil: false` (Q-58). old `sure-kurallar.mjs:28`, `sure-kanun.mjs:201` |
| H14 | iik_istinaf 2026-11-02 | 11-02 | 11-16 | 2026-11-16 | 2026-11-12 | onay_bekliyor | kanuni 2 weeks; güvenli 02.11 + 10 = Thu 12.11 (Q-64). old `sure-kurallar.mjs:30` |
| H15 | iik_itirazin_kaldirilmasi 2026-11-02 | 11-02 | 2027-05-02 | 2027-05-03 | 2027-04-30 | — | 6 months → Sun 02.05.2027 → Mon 03.05; güvenli: Sun → Sat 01.05 (also a holiday) → Fri 30.04. old `sure-kurallar.mjs:32` |
| H16 | iik_menfi_tespit 2026-11-02 | 11-02 | 11-17 | 2026-11-17 | 2026-11-17 | — | + 15 = Tue. old `sure-kurallar.mjs:33` |
| H17 | iyuk_dava 2026-07-01 | 07-01 | 08-30 | 2026-09-07 | 2026-08-28 | adli_tatil_uzatti, iyuk_tek_mahkeme | + 60 = Sun 30.08 (Zafer Bayramı) → Mon 31.08 (in recess) → 07.09 (Q-59); güvenli back → Sat 29 → Fri 28.08. old `sure-kurallar.mjs:36`, `sure-kanun.mjs:208-210` |
| H18 | iyuk_vergi 2026-11-02 | 11-02 | 12-02 | 2026-12-02 | 2026-12-02 | iyuk_tek_mahkeme | + 30 = Wed. old `sure-kurallar.mjs:37` |
| H19 | ise_baslatma 2026-11-02 | 11-02 | 11-13 | 2026-11-13 | 2026-11-13 | onay_bekliyor | count Tue 3, Wed 4, Thu 5, Fri 6, Sat 7 (Q-61), skip Sun 8, Mon 9 … Fri 13 = 10th. old `sure-kurallar.mjs:46` |
| H20 | ise_baslatma 2026-11-03 | 11-03 | 11-14 | 2026-11-16 | 2026-11-13 | — | 10th iş günü = Sat 14.11 (counted); the END moves to Mon 16.11 (Q-61 "weekend shift unchanged"). new |
| H21 | tbk315 2026-11-02 | 11-02 | 12-02 | 2026-12-02 | 2026-12-03 (islemGunu) | karsi_taraf_suresi | + 30 = Wed 02.12; first action day Thu 03.12. old `sure-kurallar.mjs:47` |
| H22 | hmk_kesin 2026-07-10, n 14 gun | 07-10 | 07-24 | 2026-09-07 | 2026-07-24 | kural_uyarisi (kesin süre uzaması tartışmalı), adli_tatil_uzatti | Q-57: extend and warn; güvenli without extension. old `sure-kanun.mjs:193-195` |
| H23 | hmk_kesin 2026-07-10, no n | — | — | — | — | Red `sure_girilmeli` | n: null rule. old `002-…js:425` |
| H24 | iik_itiraz 2026-11-02, yazan 3 gun | 11-02 | 11-05 | 2026-11-05 | 2026-11-05 | belgedeki_sure_esas | own period: shorter (Thu 05.11) wins. new |
| H25 | iik_itiraz 2026-11-02, yazan 10 gun | 11-02 | 11-09 | 2026-11-09 | 2026-11-09 | belgedeki_sure_farkli | longer document period not taken. new |
| H26 | tbk315 2026-11-02, yazan 45 gun | 11-02 | 12-17 | 2026-12-17 | 2026-12-18 (islemGunu) | belgedeki_sure_esas, karsi_taraf_suresi | other side: longer (Thu 17.12) wins; act from Fri 18.12. new |
| H27 | iik_itiraz 2026-10-21 | 10-21 | 10-28 | 2026-10-28 | 2026-10-28 | arife_son_gun | Wed 28.10 is an arife: the period ends that day (Q-62). new |
| H28 | ise_iade 2027-01-31 | 2027-01-31 | 2027-02-28 | 2027-03-01 | 2027-02-26 | — | 1 month from 31.01 clamps to Sun 28.02 → Mon 01.03; back → Fri 26.02. new |
| H29 | hmk_istinaf 2027-12-25 | 2027-12-25 | 2028-01-08 | 2028-01-10 | 2028-01-07 | tatil_yili_eksik (2028) | Sat 08.01.2028 → Mon 10.01. old `sure-kanun.mjs:142-144` |
| H30 | hmk_cevap 2028-04-17 | 2028-04-17 | 2028-05-01 | 2028-05-02 | 2028-04-28 | tatil_yili_eksik (2028) | Mon 01.05.2028 (known fixed holiday) → Tue 02.05; güvenli back over Sun 30.04, Sat 29.04 → Fri 28.04. old `sure-kanun.mjs:155-156` |
| H31 | hmk_istinaf 2025-07-14 | 2025-07-14 | 2025-07-28 | 2025-09-08 | 2025-07-28 | adli_tatil_uzatti, tatil_yili_eksik (2025) | Mon 28.07.2025 in recess → 31.08 + 7 = Sun 07.09.2025 → Mon 08.09 (second weekend move). new |
| H32 | hmk_istinaf 2026-11-02, bugun 2026-11-20 | 11-02 | 11-16 | 2026-11-16 | 2026-11-16 | kanuni_son_gun_gecmis | gecmis "kanuni". new |
| H33 | yok_boyle 2026-11-02 | — | — | — | — | Red `kural_yok` | |

Sources: `old: src/app/002-deadline-rules-0-32-the-app-s-own-table-written-.js:418-546`; `old: audit/tests/sure-kurallar.mjs`,
`sure-kanun.mjs`.

### 5.4 `sureliIsMetni(store, dosya, bugun) → string`

The dosya list's SÜRELİ İŞ (DAVALAR / İCRA): the open süre with the earliest SON GÜN as `"GG.AA.YYYY <SÜRE TÜRÜ>"`; none →
`""`. Examples: F → "16.11.2026 İstinaf"; after C1 → "".

### 5.5 `istenenSureEtkinligi(kayit, store, ayarlar) → Istenen | "yok" | "dokunma"` (MIMARI §7)

DURUM İptal or the row gone → `"yok"` (only a marked event is deleted, K-223). DURUM Yapıldı → `"dokunma"` (kept, K-223).
Else an all-day event on GÜVENLİ SON GÜN (fallback SON GÜN) in the büro's duruşma calendar: summary
`"SON GÜN (güvenli) · <SÜRE TÜRÜ> · <müvekkil>"` — karşı rule `"İŞLEM GÜNÜ (en erken) · …"`; description: büro, `<dosya> ·
<dosya adı>`, `"Güvenli son gün: GG.AA.YYYY · Kanuni son gün: GG.AA.YYYY"`, marker `KCD-ID: <kayıt no>/m-sure`.
Example: E-0700-k1 → all-day 2026-11-16, "SON GÜN (güvenli) · İstinaf · Ayşe Yılmaz". The event id is written back to
the süre's AYRINTI / TAKVİM KİMLİĞİ by an ordinary plan (`sozlesme` decides the column).

## 6. Inbox items produced

| Kod | Text | Buttons |
|---|---|---|
| `sure_yaklasiyor` | "<SÜRE TÜRÜ> · <dosya>: güvenli son gün GG.AA.YYYY (N gün)" | "Yapıldı" → `sureTamamla` · "UYAP'a verildi" → `sureTamamla {uyap}` |
| `sure_gecti` | "Güvenli son gün geçti; kanuni son gün GG.AA.YYYY" / "KANUNİ SON GÜN GEÇMİŞ" | same |
| `sure_hesabi_degisti` | "Tatil listesi değişti: <süre> için hesap GG.AA.YYYY → GG.AA.YYYY" (K-177) | "Yeni tarihi kaydet" → `sureBelirle {kaynak:"uygulama"}` · "Kalsın"; a hand-set süre is never changed without this press |
| `tebligat_suresiz` | "Tebligat kaydedildi ama süre başlatılmadı: <konu>" | "Süre hesapla" → sheet → `sureBelirle` |
| `tatil_yili_eksik` | "<yıl> resmî tatilleri uygulamada yok: süre hesabı o yıl için doğrulanmalı" | "Ayrıntı" (Ayarlar › Resmî tatiller, read-only) |
| `kural_onay_bekliyor` | "N süre kuralı avukat onayı bekliyor" (Denetim list, G-07) | opens the list → `sureKuraliOnayla` |

## 7. Açık sorular

Built on these defaults, each marked **« Onay bekliyor »** (Y-06):

- **S-1 Karşı taraf süresi** (Y-06, Q-54, K-187): KARŞI TARAF SÜRESİ = "Evet"; GÜVENLİ SON GÜN holds the first action day,
  not a deadline of ours. A lawyer confirms the meaning before cutover.
- **S-2 Where rule confirmations live.** Rules are code data (K-306, K-180); Q-65 calls the confirmation a lawyer's action.
  Default: AYARLAR `sureKuralOnayi.<id>` overlays `avukatOnayi`. Alternative: a code release per confirmation. Owner picks.
- **S-3 `yururluk` dates** (K-306 "dates in force") are not in the old rules; the amending laws are named only in
  `dayanak` (7251, 7499, 7589). Default: empty until the lawyer fills them; the calculator does not refuse on them.
- **S-4 Soorgla's holiday tool** (K-180 "checked live") vs Q-46 (Soorgla never in the background). Built: Q-46 — Soorgla
  only on the lawyer's press; the calculator stays pure and offline.
- **S-5 Q-55 wording.** "The güvenli gün is the earlier date (20.07 …)" — the general rule already gives the day before
  the weekend (H6: 17.07), earlier than 20.07. Built: 17.07 with 20.07 shown as the disputed reading.
- **S-6 `sureIptal`** has no old action; added because SÜRELER · DURUM has "İptal". Confirm the NEDEN column is the right
  place for the cancel reason (it also holds the hand-set reason).
- **S-7 K-156 tick enforced.** The old code saved a tebligat without "Evraktan kontrol ettim"; built per K-156 (refused).
- **S-8 SÜRE KAYNAĞI vs Soorgla's earlier date** (Q-56): when the lawyer accepts Soorgla's date as güvenli but keeps the
  app's kanuni, SÜRE KAYNAĞI stays "uygulama" and SOORGLA DURUMU "Soorgla doğrulamadı". Confirm.
- **S-9 MIMARI.** Where the planner gets this session's Soorgla answers (default: a store field) and a new kayıt no (see
  `durusma.md` A-1) is not named in MIMARI §4.

## 8. Codes used

| Kod | Kind | Turkish text |
|---|---|---|
| `kural_yok` | red | "Süre kuralı seçin." |
| `sure_girilmeli` | red | "Belgede yazan süreyi (gün / hafta / ay) girin." |
| `baslangic_gecersiz` | red | "Ulaşma / tebliğ gününü girin." |
| `sure_kaynagi_gecersiz` | red | "Kaynak uygulama, Soorgla ya da elle olmalı." |
| `sure_yok` | red | "Süre bulunamadı." |
| `sure_kapali` | red | "Bu süre tamamlanmış ya da iptal edilmiş." |
| `dosya_yok` | red | "Dosya bulunamadı." |
| `sure_turu_bos` | red | "Süre türü yazılmalı." |
| `tarih_gecersiz` | red | "Tarih geçersiz." |
| `elle_neden_bos` | red | "Elle belirlenen süre için neden yazılmalı." |
| `sure_tarihi_uyusmuyor` | red | "Hesaplanan son gün {hesap}; girilen farklı. 'Tarihi elle gir' ile neden yazın." |
| `soorgla_cevabi_yok` | red | "Bu kural ve başlangıç için Soorgla'ya sorulmadı." |
| `guvenli_son_gunden_sonra` | red | "Güvenli son gün kanuni son günden sonra olamaz." |
| `iptal_nedeni_bos` | red | "İptal nedeni yazılmalı." |
| `konu_bos` | red | "Tebligatın konusu yazılmalı." |
| `evrak_kontrol_yok` | red | "'Evraktan kontrol ettim' işaretlenmeden tebligat kaydedilmez." |
| `avukat_degil` | red | "Kuralı yalnız bir avukat onaylar." |
| `degisiklik_yok` | red | "Değişen bir şey yok." |
| `sutun_yok` | red | "Tabloda gerekli sütun yok: {baslik}." |
| `uets_ulasma_gunu` | uyarı | "UETS'de açılma günü değil, adrese ulaşma günü esas alınır; tebliğ 5. günün sonunda sayılır." |
| `tefhim_gerekceli` | uyarı | "Süreyi gerekçeli kararın tebliği başlatıyorsa tebliğ gününü girin." |
| `belgedeki_sure_esas` | uyarı | "Belgede yazan süre esas alındı; doğru kuralı seçtiğinizi kontrol edin." |
| `belgedeki_sure_farkli` | uyarı | "Belgede yazan süre kuraldakinden farklı; kanuni süre esas alındı." |
| `adli_tatil_uzatti` | uyarı | "Süre adli tatilde bitiyor: {tarih} gününe uzadı." |
| `adli_tatil_uygulanmadi` | uyarı | "İvedi / tutuklu iş: adli tatil süreyi uzatmaz." |
| `tartismali_20_temmuz` | uyarı | "Tartışmalı · 20.07.{yil}'ye göre hareket edin." |
| `soorgla_farkli` | uyarı | "Soorgla farklı hesaplıyor: {tarih}." |
| `karsi_taraf_suresi` | uyarı | "Bu süre karşı tarafın süresidir; işlem için en erken gün {tarih}." |
| `arife_son_gun` / `arife_guvenli` | uyarı | "Son gün / güvenli gün {tarih} arife: yarım gün (13.00)." |
| `tatil_yili_eksik` | uyarı / inbox | "Tatil tablosu 2027 sonuna kadar; {yil} için son günü resmî takvimle doğrulayın." |
| `iyuk_tek_mahkeme` | uyarı | "Tek idare / vergi mahkemesi olan yerlerde adli tatil uygulanmayabilir; güvenli günü esas alın." |
| `kural_uyarisi` | uyarı | "{metin}" |
| `ek_sure_istenebilir` | uyarı | "Ek süre istenebilir (HMK m. 127); verilen ek süreyi ayrıca kaydedin." |
| `onay_bekliyor` | uyarı | "Onay bekliyor: bu kural henüz bir avukat tarafından onaylanmadı." |
| `kanuni_son_gun_gecmis` | uyarı | "KANUNİ SON GÜN ({tarih}) GEÇMİŞ: tarihi belgeden kontrol edin." |
| `guvenli_gun_gecmis` | uyarı | "Güvenli son gün geçti; kanuni son gün {tarih}. Hemen işlem yapın." |
| `sure_yaklasiyor`, `sure_gecti`, `sure_hesabi_degisti`, `tebligat_suresiz`, `kural_onay_bekliyor` | inbox | see §6 |
