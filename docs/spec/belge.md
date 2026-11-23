# Belge — drafts, Drive, templates and export

Product spec, task 3.7. Code homes: `alan/belge/` (planners, queries, pure functions), `google/drive.ts` (plug),
`servis/disaAktar.ts` (PDF / Word / UDF), `ui/ekranlar/belgeler` (screen: Belgeler · Şablonlar) and the dock "Belge" of
the Dosya page. Conventions (example world, plan notation, shared guard, numbering, undo): `oturum.md` §0.
Architecture: `docs/MIMARI.md` (wins). Decisions: K-188, K-190, K-195, K-196, K-197, K-218, K-227, K-228, Q-12, Q-40,
Q-49, KARARLAR Y-09.

**Tabs and headings used:** `BELGE KAYITLARI` of UYGULAMA KAYITLARI (`<büro> NO` prefix `BK` · DOSYA NO · AD · TÜR ·
BELGE · DURUM · GÖNDERİM TARİHİ · KANAL · KİM · NE ZAMAN · SON GÜNCELLEME; `uygulama-kayitlari.md`), `SİLİNENLER`,
and `DAVALAR` / `ICRA` / `SORUSTURMA` / `ARABULUCULUK` · DRIVE KLASÖRÜ (read only). Old evidence: `old: src/app/136-tablo-kayitlar.js`
(BELGE KAYITLARI), `old: src/app/054` (layout), `old: src/app/055` (PDF and save), `old: src/app/045` (templates).

## 1. Purpose and screens

A lawyer writes a draft, saves it to Drive when they choose, and marks it sent by hand. Only the Drive save and the
sent mark reach the sheet; the text of a draft never does (MIMARI §8: no copy of records, and K-188: content kept only
in the app may be lost).

- **Belgeler** (`#belgeler`): tabs Belgeler · Şablonlar. Belgeler is a grid: Ad · Tür · Dosya · Durum · Kim · Ne zaman,
  search, filter chips (Durum, Dosya), selection with a bulk "Taslağı sil". Rows are the BELGE KAYITLARI rows plus this
  session's unsaved drafts (durum "Kaydedilmedi"). A row without a dosya reads "Dosyasız" (K-197).
- **Yeni belge** sheet: the office templates + "şablonsuz" (K-196), a dosya picker with "Dosyasız".
- **Document window** (a window over the list, never a route): the editor (paragraphs with roles), "Claude ile düzenle"
  and "Şablonla yaz" (both are Asistan calls, `asistan.md`), the export menu PDF · Word · UDF (Q-49), "Drive'a kaydet",
  "Gönderildi".
- **Şablonlar**: the files of Drive › Şablonlar (K-196): "Bununla yaz", "Listeden kaldır", "Şablon ekle".
- **Dosya page, dock Belge** and tab Belgeler: the same list filtered to one dosya (`dosyaBelgeleri`).
- Nothing is shown before the tables are read; controls are disabled with the reason "Önce tablolara bağlanın" (K-028).

## 2. User jobs

1. Start a draft for a dosya, without a dosya, or from an office template, and edit it.
2. Save it to Drive in the dosya's folder as PDF, Word or UDF, with an honest result and a retry (K-188).
3. Mark a saved document "Gönderildi" with the date and the channel (K-195).
4. Attach a dosyasız document to a dosya later; fix its name or kind.
5. Delete a draft row without touching Drive (K-195).
6. Add an office template (upload), make one from a document, hide one from the list (K-196).

## 3. Commands

Every command first passes the shared guard (`oturum.md` §3.0). Every plan gets the SON GÜNCELLEME stamp and one ETKİNLİK
line from the shared builder. Drive, export and OCR are services (§5): they run BEFORE the command and the command
records their result; a failed Drive call means no command is run and the draft stays in memory (K-188).

Fixed store for the examples: `D-0118 dava KCD M-0007 Derdest MAHKEME "İst. 3. Asliye Hukuk" ESAS "2026/41"
DRIVE KLASÖRÜ f-118` · `D-0120 icra KCD M-0007 Kapandı` · `M-0007 "Kurgu Ltd" Aktif` · BELGE KAYITLARI
`BK-0001-k2 {DOSYA NO D-0118, AD "Cevap v1.docx", TÜR "dilekçe", BELGE "drv-A1", DURUM Taslak, KİM SK, NE ZAMAN 2026-11-20T09:00:00+03:00}`,
`BK-0002-k2 {DOSYA NO ∅, AD "İhtarname v1.pdf", TÜR "ihtarname", BELGE "drv-B2", DURUM Taslak}`,
`BK-0003-k2 {DOSYA NO D-0118, AD "Dava dilekçesi v2.pdf", BELGE "drv-C3", DURUM Gönderildi, GÖNDERİM TARİHİ 2026-11-10, KANAL UYAP}`.
A new kayıt no is written `BK-new` (the session assigns it, `durusma.md` A-1).

### 3.1 `belgeKaydet` — "Drive'a kaydet" (the result is recorded)

- **Input:** `{komutId, dosya?: KayitNo, ad: string, tur?: string, driveId: string}`. `driveId` is the file id the
  `drive` plug returned; `ad` is the name it was saved under.
- **Validation (in order):** `driveId` non-empty → `zorunlu_alan` [driveId]; `ad` non-empty → `zorunlu_alan` [ad]; no
  11-digit number in `ad` or `tur` → `tc_kimlik_yasak` [alan] (K-218); `dosya` given and found → else `kayit_yok` [dosya];
  no BELGE KAYITLARI row already holds `driveId` → else `belge_zaten_kayitli` p.kayitNo.
- **Plan:** `ekle BELGE KAYITLARI BK-new {DOSYA NO: dosya or ∅, AD, TÜR: tur or ∅, BELGE: driveId, DURUM: "Taslak", KİM: kim,
  NE ZAMAN: simdi}`. One row per Drive file: saving a second version is a second row.
- **kirli:** none (the folder already exists; a dosya without DRIVE KLASÖRÜ saves into the dosya's folder only after the
  reconciler has written it back: the service answers `klasor_yok`, §5).
- **Undo:** inverse = `sil` the new row (silinenler, NEDEN "Geri alındı"). The Drive file stays (K-195, K-227).
- **Sources:** K-188, K-195, K-197, K-218; `old: src/app/055-pdf-0-33-4.js:275-334`.

| Given | Input | Expected |
|---|---|---|
| fixed store | `{dosya:"D-0118", ad:"2026-11-23 Kurgu Ltd 2026-41 Cevap v2.docx", tur:"dilekçe", driveId:"drv-D4"}` | `ekle BELGE KAYITLARI BK-new {DOSYA NO: D-0118, AD: "2026-11-23 Kurgu Ltd 2026-41 Cevap v2.docx", TÜR: dilekçe, BELGE: drv-D4, DURUM: Taslak, KİM: AY, NE ZAMAN: 2026-11-23T10:00:00+03:00}` |
| fixed store | `{ad:"Ön not v1.pdf", driveId:"drv-E5"}` (no dosya) | `ekle … {DOSYA NO: ∅, TÜR: ∅, …}` (Dosyasız, K-197) |
| fixed store | `driveId:""` | Red `zorunlu_alan` [driveId] |
| fixed store | `ad:"  "` | Red `zorunlu_alan` [ad] |
| fixed store | `ad:"Vekâlet 12345678901.pdf"` | Red `tc_kimlik_yasak` [ad] |
| fixed store | `dosya:"D-0999"` | Red `kayit_yok` [dosya] |
| fixed store | `driveId:"drv-A1"` | Red `belge_zaten_kayitli` p.kayitNo "BK-0001-k2" |
| fixed store, retry of the same `komutId` after an uncertain write | the first input | the same plan (the executor treats the existing row as applied, MIMARI §4) |

### 3.2 `belgeGonderildi` — mark a document "Gönderildi"

- **Input:** `{komutId, kayitNo, tarih?: Tarih, kanal: string}`. `tarih` defaults to today. Gmail is only ever a draft
  (K-228), so the app never learns a send by itself: the lawyer marks it.
- **Validation:** `kayitNo` found → `kayit_yok`; DURUM already Gönderildi → `belge_gonderildi_zaten`; `kanal` non-empty
  → `zorunlu_alan` [kanal]; `tarih` a real date, not after today → `gecersiz_tarih` [tarih].
- **Plan:** `yaz` DURUM `Taslak → Gönderildi`, GÖNDERİM TARİHİ `∅ → tarih`, KANAL `∅ → kanal`.
- **kirli:** none. **Undo:** the inverse writes the three cells back (conflicts if changed since).
- **Sources:** K-195, K-228.

| Given | Input | Expected |
|---|---|---|
| fixed store | `{kayitNo:"BK-0001-k2", kanal:"UYAP"}` | `yaz BELGE KAYITLARI[BK-0001-k2] DURUM: Taslak → Gönderildi; GÖNDERİM TARİHİ: ∅ → 2026-11-23; KANAL: ∅ → UYAP` |
| fixed store | `{kayitNo:"BK-0001-k2", tarih:"2026-11-20", kanal:"e-posta"}` | as above with 2026-11-20 |
| fixed store | `kayitNo:"BK-9999"` | Red `kayit_yok` |
| fixed store | `kayitNo:"BK-0003-k2"` | Red `belge_gonderildi_zaten` |
| fixed store | `kanal:" "` | Red `zorunlu_alan` [kanal] |
| fixed store | `tarih:"2026-11-24"` (tomorrow) | Red `gecersiz_tarih` [tarih] |
| fixed store (edge) | `tarih:"2026-11-23"` (today) | accepted |

### 3.3 `belgeAlanDuzenle` — name, kind, or "Dosyaya bağla"

- **Input:** `{komutId, kayitNo, alan: "ad" | "tur" | "dosya", deger: string | KayitNo | null}`.
- **Validation:** `kayitNo` found → `kayit_yok`; `alan` one of the three → `gecersiz_secim` [alan]; `ad` blank → `zorunlu_alan`
  [ad]; no 11-digit number (K-218) → `tc_kimlik_yasak`; `dosya` given must exist → `kayit_yok` [dosya]; the new value equals
  the cell → `degisiklik_yok`. A Gönderildi row may be edited (a correction), the ETKİNLİK line says so.
- **Plan:** `yaz` the one cell (AD, TÜR, DOSYA NO). `deger: null` for `dosya` makes the document Dosyasız.
- **kirli:** none. **Undo:** the inverse cell.
- **Sources:** K-195, K-197.

| Given | Input | Expected |
|---|---|---|
| fixed store | `{kayitNo:"BK-0002-k2", alan:"dosya", deger:"D-0118"}` | `yaz BELGE KAYITLARI[BK-0002-k2] DOSYA NO: ∅ → D-0118` |
| fixed store | `{kayitNo:"BK-0001-k2", alan:"ad", deger:"Cevap dilekçesi v1.docx"}` | `yaz AD: "Cevap v1.docx" → "Cevap dilekçesi v1.docx"` |
| fixed store | `{kayitNo:"BK-0001-k2", alan:"dosya", deger:null}` | `yaz DOSYA NO: D-0118 → ∅` |
| fixed store | `alan:"belge"` | Red `gecersiz_secim` [alan] |
| fixed store | `alan:"ad", deger:" "` | Red `zorunlu_alan` [ad] |
| fixed store | `alan:"dosya", deger:"D-0999"` | Red `kayit_yok` [dosya] |
| fixed store | `alan:"tur", deger:"dilekçe"` on a row whose TÜR is already "dilekçe" | Red `degisiklik_yok` |
| fixed store | `kayitNo:"BK-9999"` | Red `kayit_yok` |
| fixed store (edge) | `alan:"tur", deger:"ihtarname"` on BK-0003-k2 (Gönderildi) | accepted: `yaz TÜR: ∅ → ihtarname` |

### 3.4 `belgeSil` — "Taslağı sil" (one or bulk)

- **Input:** `{komutId, kayitNolar: KayitNo[]}`.
- **Validation:** the list non-empty → `zorunlu_alan` [kayitNolar]; no duplicate → `ayni_kayit`; each found → `kayit_yok`
  p.kayitNo; each DURUM `Taslak` → `gonderilmis_belge_silinmez` p.kayitNo (K-195). One failure refuses the whole list.
- **Plan:** `sil BELGE KAYITLARI[no] (silinenler, NEDEN "Taslak silindi")` per row. The Drive file is never touched (K-195).
  Unsaved in-memory drafts are discarded by the screen, not by a command.
- **kirli:** none. **Undo:** each row is added back (the plan's inverse).
- **Sources:** K-195.

| Given | Input | Expected |
|---|---|---|
| fixed store | `["BK-0001-k2"]` | `sil BELGE KAYITLARI[BK-0001-k2] (silinenler, NEDEN "Taslak silindi")` |
| fixed store | `["BK-0001-k2","BK-0002-k2"]` | two `sil` steps, one ETKİNLİK line "2 belge kaydı silindi" |
| fixed store | `[]` | Red `zorunlu_alan` [kayitNolar] |
| fixed store | `["BK-0001-k2","BK-0001-k2"]` | Red `ayni_kayit` |
| fixed store | `["BK-9999"]` | Red `kayit_yok` p.kayitNo "BK-9999" |
| fixed store | `["BK-0001-k2","BK-0003-k2"]` | Red `gonderilmis_belge_silinmez` p.kayitNo "BK-0003-k2" (nothing planned) |

## 4. Queries (`alan/belge/sorgular.ts`)

### `belgeListesi(store, taslaklar, p) → {satirlar: BelgeSatir[], sayi}`

`BelgeSatir = {kayitNo: KayitNo | null, taslakId: string | null, ad, tur, dosya: KayitNo | null, dosyaEtiketi,
durum: "Kaydedilmedi" | "Taslak" | "Gönderildi", driveId: string | null, gonderim?: Tarih, kanal?, kim, nezaman,
taslakVar: boolean}`. `p = {arama?, dosya?: KayitNo, durum?}`. Rows: every BELGE KAYITLARI row plus every unsaved draft
(`durum` "Kaydedilmedi", `kayitNo` null). Sorted: unsaved drafts first, then NE ZAMAN descending. `taslakVar` is true for a
Taslak or Kaydedilmedi row (the "Taslağı sil" menu item is disabled otherwise, with the reason "Gönderilmiş belge silinmez"). `arama`: folded
(`metin`) match on ad, tür, dosyaEtiketi, kim. `dosyaEtiketi`: the dosya's merci + no, else its konu, else its kayıt no;
"Dosyasız" when none (K-197). A row whose DOSYA NO names a missing dosya reads the number itself, never hides.

| Given | `p` | Expected (kayıt nos in order) |
|---|---|---|
| fixed store, one unsaved draft T1 "Taslak 1" | `{}` | `[null(T1), BK-0001-k2, BK-0002-k2, BK-0003-k2]`: BK-0001 NE ZAMAN 2026-11-20 is newest; BK-0003 and BK-0002 have no NE ZAMAN and follow in sheet order |
| fixed store | `{dosya:"D-0118"}` | `[BK-0001-k2, BK-0003-k2]` |
| fixed store | `{durum:"Gönderildi"}` | `[BK-0003-k2]` |
| fixed store | `{arama:"İHTARNAME"}` | `[BK-0002-k2]` (folded: case and İ) |
| fixed store | `{arama:"yok boyle"}` | `[]`, `sayi` 0 |
| fixed store | `{}` row BK-0002-k2 | `dosyaEtiketi` "Dosyasız" |
| fixed store (edge) | BK-0004 with DOSYA NO "D-0999" (dosya gone) | `dosyaEtiketi` "D-0999" |

### `dosyaBelgeleri(store, taslaklar, d)` = `belgeListesi` with `dosya: d`. Used by the Dosya page.

### `sablonListesi(sablonlar, gizli, arama) → Sablon[]`

`sablonlar: {id, ad, tur?}[]` is the `drive` plug's list of Şablonlar (never stored in the store, K-196); `gizli: string[]`
= the device's hidden ids (§6 B-03). Hidden ids are dropped; `arama` folded on ad and tür; sorted by `ad`, Turkish order.

| `sablonlar` | `gizli`, `arama` | Expected |
|---|---|---|
| `[{id:"s2",ad:"Işık Dilekçe"},{id:"s1",ad:"Cevap"}]` | `[]`, `""` | `[Cevap, Işık Dilekçe]` (Turkish order: C before I) |
| same | `["s1"]`, `""` | `[Işık Dilekçe]` |
| same | `[]`, `"dilekçe"` | `[Işık Dilekçe]` |
| same | `[]`, `"zzz"` | `[]` |
| `[]` | `[]`, `""` | `[]` (screen: "Henüz şablon yok") |

## 5. Services and pure functions

### Services (never write a sheet; the command records the result)

- `drive` plug (`google/drive.ts`; real adapter, fake, contract test): `dosyaYukle({ad, ust, bytes, mime}) → {id, url} | Red`,
  `dosyaOku(id) → bytes | Red`, `sablonlariListele() → {id, ad, tur?}[]`, `kopyala(id, ust, ad)`, `copeAt(id)` (only when the
  file or folder is EMPTY, K-227). Folders are bound by id, never found by name (K-190): the dosya's `DRIVE KLASÖRÜ`;
  Dosyasız saves go to the AYARLAR `driveYerleri` place "dosyasız çalışmalar", templates to "uygulama şablonları" (Q-40).
  No folder → `klasor_yok`; a trashed one → `klasor_bulunamadi`; any quota or network error → `baglanti_yok` (K-188: shown, retried).
  No Drive file is ever deleted by Belge (K-195).
- `disaAktar(paragraflar, bicim: "pdf" | "docx" | "udf", stil?) → Uint8Array` (`servis/disaAktar.ts`). All three use
  the same layout (`bicimle`): page margins left 2,5 cm, right and top and bottom 2 cm, Times New Roman 12 (PDF embeds the metric-compatible
  Tinos, Latin + Turkish subset), roles as §5 `paragrafRolleri`, a template's own margins, font and role styles override
  these when the document was written from a UDF or Word template (`old: src/app/054:93-249`). PDF, Word and UDF all ship (Q-49).
  jsPDF and pdf.js are inlined in the build, never loaded from a CDN (Q-12); the size check of MIMARI §11 covers them (§6 B-05).
- Document reading (`servis/belgeOku`): text from a Drive file for the editor and for Asistan: docx and UDF unzip, PDF text
  layer. A scan or image is not read (`asistan.md` A-02: it cannot be masked); Belge never sends anything to Claude by itself.

### `driveDosyaAdi({tarih, muvekkil?, esas?, baslik, surum, uzanti}) → string` (pure)

The name a document is saved under. Rules: `baslik` loses a leading `YYYY-MM-DD ` and any `D-NNNN`, spaces collapse, then
it is cut at 50 characters at a word boundary (`kisalt`); `muvekkil` is cut at 28 the same way and a long ALL-CAPS word
(over 3 letters, no digit or dot) is written Capitalised ("ÖRNEK YAPI A.Ş." → "Örnek Yapı A.Ş."); `esas` "2026/41" →
"2026-41", "—" or empty is left out; the parts `tarih muvekkil esas baslik` are joined by one space, the characters
`\ / : * ? " < > |` become spaces, spaces collapse, trim, cut at 110; then `" v" + surum + "." + uzanti`.

| Input | Output |
|---|---|
| `{tarih:"2026-11-23", muvekkil:"Kurgu Ltd", esas:"2026/41", baslik:"Cevap dilekçesi", surum:1, uzanti:"docx"}` | `2026-11-23 Kurgu Ltd 2026-41 Cevap dilekçesi v1.docx` |
| `{tarih:"2026-11-23", baslik:"İhtarname taslağı", surum:2, uzanti:"pdf"}` | `2026-11-23 İhtarname taslağı v2.pdf` |
| `{tarih:"2026-11-23", baslik:"2026-11-20 Cevap D-0118", surum:1, uzanti:"udf"}` | `2026-11-23 Cevap v1.udf` |
| `{tarih:"2026-11-23", baslik:"A/B: \"C\"", surum:1, uzanti:"pdf"}` | `2026-11-23 A B C v1.pdf` |
| `{tarih:"2026-11-23", muvekkil:"ÖRNEK YAPI A.Ş.", esas:"—", baslik:"Ek", surum:3, uzanti:"docx"}` | `2026-11-23 Örnek Yapı A.Ş. Ek v3.docx` |
| `baslik` of 79 characters, "Kelime " × 11 + "xx" (edge) | `baslik` cut at 50 and the partial word dropped: the 7 whole words "Kelime Kelime … Kelime" (48 characters) |

### `sablonAdiTemizle(ad) → string` (pure)

A template's display name: trailing `.udf`, `.doc`, `.docx`, `.pdf`, `.txt` (any case) removed, trimmed; empty → "Şablon".

| `ad` | Output |
|---|---|
| `"Cevap dilekçesi.docx"` | `Cevap dilekçesi` |
| `"İhtar.UDF"` | `İhtar` |
| `"  "` | `Şablon` |
| `"Rapor.v2.pdf"` (edge) | `Rapor.v2` |

### `paragrafRolleri(paragraflar: {metin: string; etiket?: string}[]) → Rol[]` (pure)

`Rol` = `baslik | tarih | taraf | bolum | govde | madde | ek | imza | bos`. First match per paragraph, `up` = all capitals with
three or more letters: empty → `bos`; a label line (DOSYA NO, ESAS NO, KARAR NO, TAKİP NO, DAVACI, DAVALI, VEKİLİ, KONU, TALEP
EDEN, KARŞI TARAF, İHTAR EDEN, İHTAR OLUNAN, MUHATAP, ALACAKLI, BORÇLU … followed by `:`) → `taraf`; in the first six, `up` and ending
in MAHKEMESİ / HAKİMLİĞİ / BAŞKANLIĞI / MÜDÜRLÜĞÜ / NOTERLİĞİ / SAVCILIĞI / DAİRESİ / KURULU / KOMİSYONU (with an optional `'NE`,
`'NA`, `'E`, `'A`) → `baslik`; a date alone → `tarih` in the first four, else `imza`; in the last eight, `Av. …`, `… Vekili`,
`Saygılarımla` or `İmza`, or in the last three a line of up to 45 characters without final punctuation → `imza`; a heading tag H1–H4,
or `up` under 80 characters without final `.,;` → `baslik` (first three, under 40, no colon) else `bolum`; `1-`, `a)`, `IV.` list marks →
`madde`; else `govde`. Then: a line `EKLER:` / `EK:` is `bolum` and every later line except `imza`, `bos`, `tarih` is `ek`; a
`baslik` after a `taraf` becomes `bolum`; an `imza` followed later by `govde`, `madde` or `taraf` becomes `bolum` (up) or `govde`.

| Paragraphs (n) | Roles |
|---|---|
| `["İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "23.11.2026", "DAVACI : Kurgu Ltd", "KONU : Cevap", "AÇIKLAMALAR", "1- Dava haksızdır.", "Yukarıda açıklanan nedenlerle davanın reddini arz ederim.", "Av. Ayşe Örnek"]` | `[baslik, tarih, taraf, taraf, bolum, madde, govde, imza]` |
| `["DAVACI : A", "İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE"]` | `[taraf, bolum]` (heading after a party line) |
| `[""]` | `[bos]` |
| `["İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "23.11.2026", "Sayın Hâkim, davanın reddini arz ederim.", "EKLER:", "1- Vekâletname", "2- Tapu kaydı", "3- Nüfus kaydı", "23.11.2026", "Av. Ayşe Örnek", "Davacı Vekili"]` | `[baslik, tarih, govde, bolum, ek, ek, ek, imza, imza, imza]` |

## Letterhead (K-199, K-314, D-52)

A Word, UDF or PDF export may draw a letterhead. The büro logo is optional. The vekil line comes from `buroProfili.<kod>` (`ayar.md` §3.5).

1. A profile with `logo` set draws that image and the vekil line (`tamAd`, `vekil`, `antet`).
2. A profile with no logo draws the vekil line and no image. That is not an error and not `logo_gecersiz`.
3. A missing profile draws no letterhead and still exports the document.
4. The letterhead is local. It is not a model call.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| H1 | `buroProfili.KCD` has logo id and vekil "Av. Ayşe Örnek" | export of a draft | the file contains the logo and the vekil line |
| H2 | the same profile with logo "" | the same export | the vekil line, no image, no error |
| H3 | no profile | the same export | the document body only |

## Editor (K-194, K-201)

One document window. Docked and full page are the same window. Tabs: Kontrol, Kaynaklar, Sürümler, Alanlar.

1. Strike-through, indent and clear-formatting change the open draft in memory. They do not write a sheet and do not say Kaydedildi.
2. The word count is the draft's words, shown as a number.
3. "Şablondan geri al" is an entry on Sürümler. It restores the template text into the draft. A failed restore says Kaydedilmedi and leaves the draft as it was.
4. Kontrol lists the checks the window already knows. Kaynaklar lists the ticked documents. Alanlar lists the mail-merge fields. None of the four tabs writes Drive by itself.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| ED1 | draft "Bir iki" | strike-through on "iki" | the draft marks "iki"; status is not Kaydedildi |
| ED2 | the same draft | word count | 2 |
| ED3 | draft changed, template "Metin" | Şablondan geri al | the draft is "Metin" |
| ED4 | the restore cannot read the template | Şablondan geri al | Kaydedilmedi; the draft is unchanged |

## 6. Açık sorular

- **B-01 — Drafts in memory only (K-188 vs MIMARI §8).** The old app kept drafts and versions on the device. MIMARI §8 allows
  browser storage only for the connection pointer, preferences, profile and device id, and keeps no copy of records. Built:
  unsaved drafts live in the session store; closing the page with an unsaved draft warns (as for the waiting list). A draft is
  safe only after "Drive'a kaydet" (stricter than Q-08's 30 days). Owner to confirm.
- **B-02 — Dosyasız rows (K-197 vs the contract).** `uygulama-kayitlari.md` marked DOSYA NO required in BELGE KAYITLARI.
  Built: blank DOSYA NO = Dosyasız, and the contract is changed to "-" in the same commit; the optional müvekkil / aday
  müvekkil of K-197 has no column and is not stored (default: type it into AD). A `MÜVEKKİL NO` column would be a new format step.
- **B-03 — Hidden templates.** K-196 "Kaldır hides it from the list". Built as a device preference (browser storage
  `kcd2:sablonGizli`, a JSON list of Drive ids), as in the old app; the alternative is an office-wide AYARLAR key.
- **B-04 — Template metadata.** The old app stored tür / özet / eklendi / kim per template in its database; K-196 keeps templates as
  Drive files only. Built: the lawyer types the tür when adding ("Şablon ekle"), it is kept in the Drive file's description; no AI
  classification (that would send document text to Claude). Özet is dropped.
- **B-05 — Size budget.** jsPDF, pdf.js and the Tinos subset are inlined (Q-12); with the design system they must fit
  3,670,016 bytes (MIMARI §11). If they do not, the owner picks: PDF without pdf.js reading, or a lighter font subset.
- **B-06 — Contract review (old `029`).** The old "Sözleşme incelemesi" page is an Asistan job over a document the lawyer ticked
  (`asistan.md`); it has no Belge command.
- **B-07 — Retry of a save.** A Drive file saved but the command not yet run (page closed) leaves a Drive file with no row.
  Default: none; the lawyer saves again. Owner to confirm a "Drive'da kayıtsız belge" inbox item is not wanted.

## 7. Codes used

`bagli_degil`, `salt_okunur`, `sutun_yok` (guard, `oturum.md` §3.0) · `zorunlu_alan` · `kayit_yok` · `gecersiz_secim` ·
`gecersiz_tarih` · `degisiklik_yok` · `ayni_kayit` · `tc_kimlik_yasak` (all in `dosya.md` §7) · new:
`belge_zaten_kayitli` "Bu Drive dosyası zaten kayıtlı: {kayitNo}" · `belge_gonderildi_zaten` "Belge zaten gönderildi olarak
işaretli" · `gonderilmis_belge_silinmez` "Gönderilmiş belge silinmez: {kayitNo}" · service codes `klasor_yok` "Dosyanın Drive
klasörü henüz açılmadı" · `klasor_bulunamadi` "Drive klasörü bulunamadı: seçin ya da geri getirin" · `baglanti_yok`
"Drive'a ulaşılamadı: belge bu cihazda duruyor, yeniden deneyin".

Browser journeys touched (MIMARI §11): none of its own; a form reaching its cell is covered by the Dosya journeys.
