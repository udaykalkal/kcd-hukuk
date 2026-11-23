# Hukuk — calculators, Resmî tablolar, Emsal, Gündem

Product spec, task 3.9. Code homes: `alan/hukuk/` (planners, queries, calculators `hesap.ts`, `faiz.ts`, `tablolar.ts`),
`ui/ekranlar/hukuk`. Deadlines (Süre kuralları, Süre hesabı) belong to `sure.md` and `cekirdek/sure`; this file does not repeat
them. Conventions: `oturum.md` §0. Architecture: `docs/MIMARI.md` (wins). Decisions: K-013, K-184, K-185, K-313, Q-26, Q-27,
Q-28, Q-48, Q-68, Q-69, KARARLAR Y-09, Y-13.

**Tabs and headings used:** `AYARLAR` of the bağlantı dosyası (ANAHTAR `resmiTablo.<ad>` · DEĞER JSON; `baglanti-dosyasi.md`),
`EMSALLER` of UYGULAMA KAYITLARI (DOSYA NO · KÜNYE · BAĞLANTI · LEHE / ALEYHE · NOT; `uygulama-kayitlari.md`), `DAVALAR` and the other
dosya tabs (read only, for labels and Gündem matching). Old evidence: `old: ui/src/ortak/hesap/*` (calculators and tables),
`old: ui/src/features/hukuk/*` (screen), `old: src/app/007-hukuk-gundemi-0-34.js`.

## 1. Purpose and screens

A lawyer needs quick, correct figures and the office's reference values in one place. Every calculation is local (no Claude,
no outside service) and says its steps in words. **No figure is computed from a sample value** (K-313, Q-69): the tables ship empty
and a calculator answers "Önce resmî değerleri girin" until the office has entered the value it needs.

Tabs (Q-48 asked for seven; Y-09 removes one and empties another, §6 H-01):

- **Süre kuralları**: Süre hesabı card and the rule list (`sure.md`).
- **Hesapla**: AAÜT · Arabuluculuk ücreti · Bilirkişi ücreti · Gecikme zammı · İnfaz · Asgari ücret (K-013, Q-68: all six stay) and **Faiz**.
- **Resmî tablolar**: the office's own reference values; "Satır ekle", "Düzelt", "Güncel olarak işaretle", "Geçmiş".
- **Emsal**: the decisions saved to dosyalar, office-wide (the same rows show on the Dosya page).
- **Gündem**: items with subject words, matched locally to open dosyalar (no client name ever leaves, K-184). Without a source it
  shows "Gündem kaynağı henüz yok" (§6 H-02).
- **İçtihat**: shows "İçtihat arama servisi henüz yok" until the `ictihat` plug exists (Y-09). **Mevzuat** is not built (Y-09).

## 2. User jobs

1. Work out a fee, an interest amount or a late-payment surcharge with the office's own rates, and see how it was reached.
2. Keep the rates and tariffs current, with who changed what and when.
3. Compare an agreed fee with the AAÜT minimum (used by the Gelir grid, Q-26, Q-27).
4. See which of my dosyalar a legal-news item may concern, and turn it into a görev or a note.
5. Browse the decisions the office saved.

## 3. Commands (Resmî tablolar only; the calculators write nothing)

Every command first passes the shared guard (`oturum.md` §3.0). Every plan gets one ETKİNLİK line from the shared builder. A table is
**one AYARLAR row**: ANAHTAR `resmiTablo.<ad>`, DEĞER the JSON text `{"v":1,"satirlar":[{"a","b"}],"elle":{"kim","z"}|null,
"gecmis":[{"z","kim","ne"}]}` (K-185, Q-26; `z` is `GG.AA.YYYY SS:DD`, newest history entry first). The plan writes the whole
value: `ekle AYARLAR resmiTablo.<ad>` when no row exists, else `yaz AYARLAR[resmiTablo.<ad>] DEĞER: once → sonra` (AYARLAR rows are
keyed by ANAHTAR, `baglanti-dosyasi.md`; §6 H-03). In the examples the DEĞER is shown parsed; tests compare parsed JSON with
`satirlar` in reading order (dated tables ascending by `a`, parameter tables as stored).

**The tables** (`ad` · kind · the two columns): `yasal-faiz`, `ticari-avans`, `ttk-1530` (kind `oran`: Yürürlük day · yıllık oran);
`aaut` (Maktu asgari ücret `tl`, Nispi oran `yuzde`); `arabuluculuk` (Asgari ücret `tl`, Nispi oran `yuzde`); `bilirkisi` (Taban ücret
`tl`, Saat ücreti `tl`); `gecikme-zammi` (6183 aylık oran, VUK aylık oran, 5510 aylık oran: all `yuzde`); `infaz` (Koşullu salıverilme
oranı `yuzde`); `kidem-tavani` (Kıdem tazminatı tavanı `tl`); `asgari-ucret` (Brüt asgari ücret `tl`). Money cells are `Kurus`, rates are
**yüzde binde** (`yb`: 38 % = 38 000; at most three decimals). `adli-tatil` and `resmi-tatil` are shown from the program's own data and are
read-only (Q-28; "Süre hesabı uygulamanın kendi tatil listesini kullanır").

### 3.1 `resmiTabloSatirEkle` — "Satır ekle"

- **Input:** `{komutId, tablo, a: string, b: string}` (what was typed: a date `GG.AA.YYYY` or the value's name, and the number).
- **Validation (in order):** `tablo` known → `tablo_yok`; not a read-only table → `tablo_salt_okunur`; `a`, `b` non-blank → `zorunlu_alan`;
  `oran` tables: `a` a real date → `gecersiz_tarih` [a], `b` a rate over 0 with at most 3 decimals → `oran_gecersiz` [b]; `parametre` tables: `a` one
  of the table's names → `deger_adi_yok` [a], `tl` values an amount over 0 with at most two decimals → `tutar_gecersiz` [b], `yuzde` values like `oran`;
  a row with the same `a` exists → `satir_var`.
- **Plan:** the table value with the new row added, `gecmis` + `{z: simdi, kim, ne: "Eklendi: <a> · <b>"}`.
- **kirli:** none. **Undo:** the previous DEĞER (conflicts if changed since).
- **Sources:** K-185, Q-26; `old: ui/src/ortak/hesap/tablolar.ts:98-160`.

| Given | Input | Expected |
|---|---|---|
| no `yasal-faiz` row | `{tablo:"yasal-faiz", a:"01.01.2026", b:"24"}` | `ekle AYARLAR resmiTablo.yasal-faiz` DEĞER `{v:1, satirlar:[{a:"2026-01-01", b:24000}], elle:null, gecmis:[{z:"23.11.2026 10:00", kim:"AY", ne:"Eklendi: 01.01.2026 · %24,00"}]}` |
| `yasal-faiz` with 2026-01-01 → 24000 | `{a:"01.04.2026", b:"36,5"}` | `yaz` DEĞER: satirlar `[{2026-01-01, 24000}, {2026-04-01, 36500}]`, `gecmis` has the new entry first |
| no `aaut` row | `{tablo:"aaut", a:"Maktu asgari ücret", b:"20.000,00"}` | `ekle … satirlar:[{a:"Maktu asgari ücret", b:2000000}]` |
| no `aaut` row | `{tablo:"aaut", a:"Nispi oran", b:"6"}` | `ekle … satirlar:[{a:"Nispi oran", b:6000}]` |
| — | `tablo:"yok"` | Red `tablo_yok` |
| — | `tablo:"adli-tatil"` | Red `tablo_salt_okunur` |
| — | `yasal-faiz`, `a:"31.02.2026"` | Red `gecersiz_tarih` [a] |
| — | `yasal-faiz`, `b:"abc"` | Red `oran_gecersiz` [b] |
| — | `yasal-faiz`, `b:"0"` | Red `oran_gecersiz` [b] |
| — | `yasal-faiz`, `b:"24,5555"` | Red `oran_gecersiz` [b] (4 decimals) |
| — | `aaut`, `a:"Başka"` | Red `deger_adi_yok` [a] |
| — | `aaut`, `a:"Maktu asgari ücret", b:"-5"` | Red `tutar_gecersiz` [b] |
| — | `aaut`, `a:"Maktu asgari ücret", b:"10,555"` | Red `tutar_gecersiz` [b] (three decimals) |
| `yasal-faiz` has 2026-01-01 | `a:"01.01.2026", b:"30"` | Red `satir_var` |
| — | `yasal-faiz`, `a:" "` | Red `zorunlu_alan` [a] |
| `yasal-faiz` unreadable JSON in DEĞER (edge) | a valid row | treated as no stored value: `yaz` replaces DEĞER, `once` is the old text; an inbox item `tablo_bozuk` stays until replaced |

### 3.2 `resmiTabloSatirDuzelt` — "Düzelt"

- **Input:** `{komutId, tablo, eskiA: string (the row's key as stored), a: string, b: string}`.
- **Validation:** as 3.1 for `tablo`, `a`, `b`; the row `eskiA` exists → `satir_yok`; `a` differs from `eskiA` and is held by another row →
  `satir_var`; the row is unchanged → `degisiklik_yok`.
- **Plan:** the row replaced, `gecmis` + `"Düzeltildi: <eski> → <yeni>"` (each as `<a> · <b>`). **Undo:** normal.

| Given | Input | Expected |
|---|---|---|
| `yasal-faiz` 2026-01-01 → 24000 | `{eskiA:"2026-01-01", a:"01.01.2026", b:"25"}` | `yaz` row → `{2026-01-01, 25000}`, `ne: "Düzeltildi: 01.01.2026 · %24,00 → 01.01.2026 · %25,00"` |
| rows 2026-01-01, 2026-04-01 | `{eskiA:"2026-04-01", a:"01.01.2026", b:"30"}` | Red `satir_var` |
| `yasal-faiz` 2026-01-01 | `{eskiA:"2027-01-01", a:"01.01.2027", b:"30"}` | Red `satir_yok` |
| `yasal-faiz` 2026-01-01 → 24000 | `{eskiA:"2026-01-01", a:"01.01.2026", b:"24"}` | Red `degisiklik_yok` |
| `yasal-faiz` 2026-01-01 → 24000 (edge) | `{eskiA:"2026-01-01", a:"15.01.2026", b:"24"}` | `yaz` the row moves to 2026-01-15 (date is the key) |
| `adli-tatil` | any | Red `tablo_salt_okunur` |

### 3.3 `resmiTabloGuncelIsaretle` — "Güncel olarak işaretle"

- **Input:** `{komutId, tablo}`. **Validation:** `tablo_yok`, `tablo_salt_okunur`; no rows → `tablo_bos` (an empty table cannot be called current).
- **Plan:** `elle = {kim, z: simdi}`, `gecmis` + `"Elle güncel olarak işaretlendi"`. The AAÜT comparison reads this stamp as the table's date.
  **Undo:** normal.

| Given | Input | Expected |
|---|---|---|
| `aaut` with one row | `{tablo:"aaut"}` | `yaz` DEĞER: `elle:{kim:"AY", z:"23.11.2026 10:00"}`, `gecmis` + "Elle güncel olarak işaretlendi" |
| `aaut` without rows | `{tablo:"aaut"}` | Red `tablo_bos` |
| — | `tablo:"yok"` | Red `tablo_yok` |
| `aaut` already stamped yesterday (edge) | `{tablo:"aaut"}` | `yaz` replaces the stamp, history keeps both entries |

## 4. Calculators (pure, `alan/hukuk/hesap.ts`, `faiz.ts`)

Each returns `{ok: true, deger, adimlar: string[]} | Red`. Numbers are integers: money `Kurus`, rates `yb`, hours in hundredths
(1,5 saat = 150). A product is formed exactly and rounded **once**, half away from zero (`yuzdeAl(k, yb) = round(k × yb / 100 000)`).
A missing table value is `resmi_deger_yok` p.tablo (K-313); the inputs are refused before the tables are read. No `adimlar` text contains
a sample value. Examples use made-up round values, not the official ones. Sources: `old: ui/src/ortak/hesap/hesaplar.ts`, `faiz.ts`, `sayilar.ts`.

### `aaut(deger, maktu?, oran?)` — the larger of the table's minimum and its rate on the dava değeri

Refusals: `deger` null or ≤ 0 → `tutar_gecersiz` [deger]; `maktu` or `oran` missing → `resmi_deger_yok` p.tablo "AAÜT".

| Input | Output |
|---|---|
| deger 48 500 000, maktu 2 000 000, oran 6 000 | 2 910 000 (nispi 29 100,00 TL > maktu 20 000,00 TL) |
| deger 10 000 000, maktu 2 000 000, oran 6 000 | 2 000 000 (nispi 6 000,00 TL < maktu) |
| deger 0 | Red `tutar_gecersiz` [deger] |
| deger 48 500 000, maktu undefined | Red `resmi_deger_yok` p.tablo "AAÜT" |
| deger 33 333 333, maktu 100, oran 6 000 (edge: rounding) | 2 000 000 (1 999 999,98 rounded once, half away from zero) |

### `arabuluculuk(tutar, taraf, asgari?, oran?)` — fee and equal shares

ücret = max(asgari, nispi); shares: each `floor(ücret / taraf)`, the remainder kuruş one each to the first parties (the sum is exact).
Refusals: `tutar` ≤ 0 → `tutar_gecersiz`; `taraf` < 1 or not whole → `taraf_gecersiz`; value missing → `resmi_deger_yok` p.tablo "Arabuluculuk ücreti".

| Input | Output |
|---|---|
| tutar 25 000 000, taraf 3, asgari 600 000, oran 2 000 | ücret 600 000 (nispi 500 000 < asgari); paylar [200 000, 200 000, 200 000] |
| tutar 5 000, taraf 3, asgari 100, oran 1 000 | ücret 100 (nispi 50); paylar [34, 33, 33] |
| tutar 25 000 000, taraf 0 | Red `taraf_gecersiz` |
| tutar null | Red `tutar_gecersiz` |
| tutar 25 000 000, taraf 2, asgari undefined | Red `resmi_deger_yok` p.tablo "Arabuluculuk ücreti" |
| tutar 100 000 000, taraf 1, asgari 600 000, oran 2 000 (edge) | ücret 2 000 000; paylar [2 000 000] |

### `bilirkisi(saatYuzde, taban?, saatUcreti?)` — taban + hours × hourly fee

Refusals: `saatYuzde` null or ≤ 0 → `saat_gecersiz`; a value missing → `resmi_deger_yok` p.tablo "Bilirkişi ücreti".

| Input | Output |
|---|---|
| 600 (6 saat), taban 150 000, saat 25 000 | saat tutarı 150 000; toplam 300 000 |
| 150 (1,5 saat), taban 150 000, saat 25 000 | saat tutarı 37 500; toplam 187 500 |
| 50 (0,5 saat), taban 1 000, saat 333 (edge) | saat tutarı round(166,5) = 167; toplam 1 167 |
| 0 | Red `saat_gecersiz` |
| 600, taban undefined | Red `resmi_deger_yok` p.tablo "Bilirkişi ücreti" |

### `gecikmeZammi(ana, ay, kanun, oran?)` — monthly rate × months

zam = `yuzdeAl(ana, oran × ay)`; `kanun` is one of 6183, VUK, 5510 and names the table row. Refusals: `ana` ≤ 0 → `tutar_gecersiz`;
`ay` < 1 or not whole → `ay_gecersiz`; rate missing → `resmi_deger_yok` p.tablo "Gecikme zammı" p.deger the row name.

| Input | Output |
|---|---|
| ana 10 000 000, ay 5, 6183, oran 4 500 | 2 250 000 (22,5 % of 100 000,00 TL = 22 500,00 TL) |
| ana 10 000 000, ay 0 | Red `ay_gecersiz` |
| ana 0, ay 3 | Red `tutar_gecersiz` |
| ana 10 000 000, ay 5, VUK, oran undefined | Red `resmi_deger_yok` p.tablo "Gecikme zammı" p.deger "VUK aylık oran" |
| ana 1 001, ay 1, 5510, oran 1 500 (edge) | round(15,015) = 15 |

### `infaz(ay, oran?)` — koşullu salıverilme, answered in hundredths of a month

deger = round(ay × oran / 1 000) hundredths of a month; never rounded to whole months. Refusals: `ay` < 1 or not whole → `ay_gecersiz`;
`oran` missing → `resmi_deger_yok` p.tablo "İnfaz · koşullu salıverilme". The step text says the rate depends on the offence and that denetimli serbestlik is separate.

| Input | Output |
|---|---|
| ay 36, oran 50 000 | 1 800 (18,00 ay) |
| ay 1, oran 66 667 (edge) | round(66,667) = 67 (0,67 ay) |
| ay 0 | Red `ay_gecersiz` |
| ay 36, oran undefined | Red `resmi_deger_yok` p.tablo "İnfaz · koşullu salıverilme" |

### `asgariUcret(brut, asgari?, kidemTavani?)` — a typed gross wage against the table

fark = brut − asgari (negative = below the minimum); `kidemTavani` is shown beside it when the table has it, else the step says "Kıdem
tazminatı tavanı tabloda yok." Refusals: `brut` ≤ 0 → `tutar_gecersiz`; `asgari` missing → `resmi_deger_yok` p.tablo "Asgari ücret".

| Input | Output |
|---|---|
| brut 3 000 000, asgari 2 200 000, tavan 5 000 000 | fark +800 000 ("üzerinde"), tavan 5 000 000 |
| brut 2 000 000, asgari 2 200 000 | fark −200 000 ("altında; yasal alt sınırın altında kalıyor"), tavan: "tabloda yok" |
| brut 2 200 000, asgari 2 200 000 (edge) | fark 0 ("üzerinde": 0,00 TL) |
| brut 0 | Red `tutar_gecersiz` |
| brut 3 000 000, asgari undefined | Red `resmi_deger_yok` p.tablo "Asgari ücret" |

### `faizHesapla(ana, baslangic, bitis, oranlar)` — simple interest by rate periods

Each row of the rate table starts a period at its date; a period's days = `bitis − baslangic` in calendar days; its interest =
`round(ana × oran × gün / 36 500 000)` (oran in `yb`, 365-day year) rounded per period; the total is the **sum of the rounded
periods**; `toplam = ana + faiz`. Rows are sorted by date; a row on or after `bitis` and a zero-length period are dropped. Refusals (in order): `ana`
≤ 0 → `tutar_gecersiz`; a date missing → `tarih_gecersiz`; `bitis` ≤ `baslangic` → `tarih_sirasi`; no rows → `resmi_deger_yok` p.tablo (the
rate table's name, or "Elle oran" row when typed); `baslangic` before the first row → `oran_oncesi` p.tarih (never dropped silently). "Elle oran" = one row at `baslangic`.

| Input | Output |
|---|---|
| ana 10 000 000, 2026-01-01 → 2026-07-01, `[{2026-01-01, 24 000}]` | 1 period, 181 gün, faiz 1 190 137 (1 190 136,986…), toplam 11 190 137 |
| ana 36 500 000, 2026-01-01 → 2026-07-01, `[{2026-01-01, 24 000}, {2026-04-01, 36 500}]` | periods: 90 gün × 24 000 = 2 160 000; 91 gün × 36 500 = 3 321 500; gün 181; faiz 5 481 500; toplam 41 981 500 |
| as the second, `[{2026-03-01, 24 000}]` | Red `oran_oncesi` p.tarih "2026-03-01" |
| ana 0 | Red `tutar_gecersiz` |
| bitis = baslangic | Red `tarih_sirasi` |
| `[]` | Red `resmi_deger_yok` |
| second example with a row `{2026-07-01, 50 000}` (edge: a row on `bitis`) | the same result (the row starts a zero-length period and is dropped) |

## 5. Queries (`alan/hukuk/sorgular.ts`) and pure functions

### `resmiTablo(store, ad) → ResmiTablo`

`{tanim, satirlar, elle: {kim, z} | null, gecmis, kayitli: boolean}`: the AYARLAR value if it parses and has the stored shape
(`v` 1, `satirlar` rows of `a` text and `b` number or text, `elle` null or `{kim, z}`, `gecmis` rows of `z`, `kim`, `ne`), rows in reading
order; otherwise empty rows and `kayitli: false` (a broken value raises the inbox item `tablo_bozuk`, never crashes). No default rows exist.

| AYARLAR | `ad` | Output |
|---|---|---|
| no row | `aaut` | `{satirlar: [], elle: null, gecmis: [], kayitli: false}` |
| `{"v":1,"satirlar":[{"a":"2026-04-01","b":36500},{"a":"2026-01-01","b":24000}],"elle":null,"gecmis":[]}` | `yasal-faiz` | `kayitli: true`, rows 2026-01-01 then 2026-04-01 |
| `{"v":2,…}` or `not json` | `yasal-faiz` | `kayitli: false`, empty rows; inbox `tablo_bozuk` |
| — (edge) | `bilinmeyen` | Red `tablo_yok` |

### `aautKarsilastir(tutar: Kurus | null, tablo) → {tur: "yok"} | {tur: "alti" | "ustunde", asgari: Kurus, tarih: string}`

Used by the Gelir grid's AAÜT column (`gelir.md` G-6). Local only (Q-27). `yok` when the table is not stored, "Maktu asgari ücret" is missing or `tutar`
is null. `tarih` = the `elle` stamp's day, else the newest `gecmis` entry's day (the first element), as ISO `YYYY-MM-DD`, else "".

| Input | Output |
|---|---|
| tutar 1 500 000, `aaut` with maktu 2 000 000, elle 23.11.2026 | `{alti, 2 000 000, "2026-11-23"}` |
| tutar 2 000 000, same | `{ustunde, 2 000 000, "2026-11-23"}` (equal is not below) |
| tutar 1 500 000, `aaut` empty | `{yok}` |
| tutar null | `{yok}` |
| tutar 2 500 000, maktu set, no elle, newest gecmis entry 20.11.2026 07:00 (edge) | `{ustunde, …, "2026-11-20"}` |

### `tabloListesi(store) → {ad, baslik, tur, salt: boolean, durum: "Değer yok" | "Kayıtlı", son?: string}[]`

One row per table of §3 plus `adli-tatil` and `resmi-tatil` (`salt` true, durum "Kayıtlı"). `son` = the newest `gecmis` entry's `z`.

| AYARLAR | Row of `aaut` |
|---|---|
| none | `durum: "Değer yok"`, no `son` |
| value with gecmis last "23.11.2026 10:00" | `durum: "Kayıtlı"`, `son: "23.11.2026 10:00"` |
| value with `satirlar: []` (edge) | `durum: "Değer yok"` |

### `emsalListesi(store, p) → EmsalSatir[]`

`EmsalSatir = {kayitNo, dosya, dosyaEtiketi, kunye, baglanti?, yon: "Lehe" | "Aleyhe" | null, not?}`; `p = {arama?, yon?}`. Every EMSALLER row,
newest first (highest number part of the kayıt no), `arama` folded on künye, dosyaEtiketi and not. Rows are made by `emsalEkle` (`kayitlar.md` §3.9); this tab has no command of its own.

| Given | `p` | Output |
|---|---|---|
| EM-0001-k2 (D-0118, "Yargıtay 3. HD 2024/1 E.", Lehe), EM-0002-k7 (D-0120, "Yargıtay 9. HD 2023/5 E.", Aleyhe) | `{}` | `[EM-0002-k7, EM-0001-k2]` |
| same | `{yon:"Lehe"}` | `[EM-0001-k2]` |
| same | `{arama:"9. hd"}` | `[EM-0002-k7]` |
| same | `{arama:"yok"}` | `[]` |
| EM-0003-k2 with LEHE / ALEYHE blank (edge) | `{yon:"Lehe"}` | not listed; with `{}` its `yon` is `null` |

### `gundemIlgili(madde, dosyalar) → KayitNo[]`

`madde = {konular: string[]}`; `dosyalar = {kayitNo, konu?, tur, durum}[]` (only open dosyalar, DURUM not Kapandı). A dosya matches when a
subject word (folded, non-empty) occurs in its folded `konu` or `tur`. Names of parties are never read (K-184).

| `konular` | Dosyalar | Output |
|---|---|---|
| `["kira"]` | D-0118 konu "Kira alacağı" dava | `[D-0118]` |
| `["vergi"]` | D-0118 konu "Kira alacağı" | `[]` |
| `["", "KİRA"]` | D-0118 konu "kira alacağı" | `[D-0118]` (empty word ignored; fold) |
| `[]` | any | `[]` |
| `["icra"]` (edge) | D-0120 konu ∅, tur icra | `[D-0120]` (matches the kind) |
| `["kira"]` | D-0121 Kapandı konu "Kira" | `[]` |

## 6. Açık sorular

- **H-01 — Tabs (Q-48 vs Y-09).** Q-48 kept seven tabs. Y-09 says the İçtihat tab shows nothing until `ictihat` exists and Mevzuat has no
  source. Built: Süre kuralları, Hesapla, Resmî tablolar, Emsal, Gündem live; İçtihat present with its empty-state text; Mevzuat not built.
- **H-02 — Gündem source.** The list is the public Resmî Gazete issue for the day (yürütme ve idare, yargı). The request is the date only. İlan is not listed. Matching to open files stays on this computer; a party name is not sent. Soorgla is not called. The dev page reads the public issue; the published page has no gazette host of its own.
- **H-03 — AYARLAR rows have no kayıt no.** `RowRef` needs a `KayitNo` (MIMARI §3); AYARLAR rows are keyed by ANAHTAR, as `sure.md` S-2 already
  assumes. Built: the ANAHTAR is the row's key for `yaz` / `ekle`. MIMARI owner to confirm.
- **H-04 — K-185 proposals.** "Resmî Gazete önerisi Onayla / Reddet" came from the Soorgla scan; not built (Y-09). Edits are direct rows with a history.
- **H-05 — AAÜT model.** The old calculator is "the larger of a minimum and a rate". The real tariff has value bands; the office enters
  what its tariff gives (K-313). Built as the old model; bands would be a new table kind.
- **H-06 — Who edits Resmî tablolar.** Any active member (K-185 names no role). Süre rule confirmation needs a lawyer (`sure.md`). Confirm.
- **H-07 — Harçlar.** The old `harclar` table was read by no calculation; not carried.
- **H-08 — `yb` helpers.** `yuzdeAl` and the `yb` parser are specific to Hukuk; kept in `alan/hukuk` and moved to `cekirdek/para` only if
  another slice needs them.

## 7. Codes used

`bagli_degil`, `salt_okunur`, `sutun_yok` (guard) · `zorunlu_alan`, `kayit_yok`, `gecersiz_tarih`, `degisiklik_yok` (`dosya.md` §7) · new:
`tablo_yok` "Resmî tablo bulunamadı" · `tablo_salt_okunur` "Bu liste uygulamanındır; burada değişmez" · `tablo_bos` "Boş tabloya güncel işareti
konmaz" · `oran_gecersiz` "Oranı rakamla yazın, örnek 38,00" · `tutar_gecersiz` "Tutarı rakamla yazın, örnek 1.250,50" · `deger_adi_yok`
"Bu tabloda böyle bir değer yok" · `satir_var` "Bu satır zaten var; Düzelt ile değiştirin" · `satir_yok` "Düzeltilecek satır tabloda yok" ·
`resmi_deger_yok` "Önce resmî değerleri girin: {tablo}" · `ay_gecersiz` "Ayı tam sayı olarak yazın" · `taraf_gecersiz` "Taraf sayısı 1 ya da daha
büyük olmalı" · `saat_gecersiz` "Çalışma saatini rakamla yazın, örnek 6 ya da 1,5" · `tarih_sirasi` "Bitiş, başlangıçtan sonra olmalı" ·
`oran_oncesi` "Oran tablosu {tarih} tarihinde başlıyor; başlangıç ondan önce" · inbox `tablo_bozuk` "Resmî tablo okunamadı: {tablo}".

Browser journeys touched (MIMARI §11): none.
