# KCD Hukuk 2.0 — data model inventory (from `src/sema/`, `src/oturum/baglanti.ts`, `src/alan/ayar/komut.ts`)

Source of truth read: `src/sema/*.ts` (field lists, `tur.ts` tab-kind table), `src/oturum/baglanti.ts` (connection file reader), `src/oturum/baglan.ts` (how tabs are bound), `src/alan/ayar/komut.ts` (setting validators), plus `docs/sozlesme/*.md` and `docs/spec/ayar.md` for what the TS schema does NOT carry (see below). Names are copied from code. Paths are relative to `/Users/uday/Documents/KCD Hukuk 2.0`.

**Important limit of the TS schema.** `src/sema` gives, per field: `alan` (key), `basliklar` (sheet heading), `takma` (aliases), `tur` (type word), `yazar` (ofis = hand-typed by the office, program = written only by the program, ikisi = both), `gizlilik` (privacy mark). It has NO "required" flag and NO list of allowed values for `secim` fields. Those exist only in the contract docs (`docs/sozlesme/*.md`, columns "Required" and Notes) and in command validators. In section 2 the "required" and "doc note" columns come from the docs, matched by heading; "(no doc row)" means my parser found no table row for that heading (often the kayıt-no column, whose docs row is `<büro> NO`, or a column the docs describe only in prose).

Type words (`src/sema/tip.ts` `Tur`): metin, para (money; program holds Kuruş integers), tarih, saat, tarihSaat, sayi, tamsayi, oran, secim (closed list), coklu (several list values in one cell), evetHayir, kayitNo, bag / `bag:<prefix>` (kayıt no of another kind), eposta, telefon, ayrinti, turetilmis (derived, read-only), formul (sheet formula, read-only), damga (`dd.mm.yyyy HH:MM · <kısa ad>` stamp, program-written), json (whole-cell JSON). Privacy marks: gelirPara, kimlik, ad, iletisim, serbest, `-`.

---

## 1. Files and tabs

Eight spreadsheet workbooks are involved: the connection file (bağlantı dosyası, found only through the browser pointer `kcd2:baglanti`), five fixed roles bound from TABLOLAR (`TABLO_ROLLERI` in `src/sema/baglanti.ts`: DOSYA→`dosya`, DURUSMA→`durusma`, MUVEKKIL→`muvekkil`, GELIR→`gelir`, "UYGULAMA KAYITLARI"→`uygulama`), one-or-more `masraf:<yyyy>` files (role pattern `MASRAF <yyyy>`, at least one required), and the separate login workbook `KCD HESAPLAR` (`src/sema/hesap.ts`, id `1uSPQub1J7QcCciLhpaOYcNdb9YfFCe3mNzFlVJAe6pE`, never read into the cache, never sent to a model).

A tab is bound in one of three ways (`src/oturum/baglan.ts` `dosyaOku`): (a) by SEKMELER row (`DOSYA ROL`, `SHEET ID`, `TÜR`) for dosya, durusma, muvekkil, uygulama, masraf; (b) for `gelir` by TITLE (`gelirSekmeleri` in `src/sema/tur.ts`): a four-digit year = month grid, `<ana büro> Tahsilatlar`, `<ana büro> Anlaşmalar`, `TAKSİTLER`, `SİLİNENLER`, any other title ignored; (c) the two writable connection tabs AYARLAR and EKİP by title (`baglantiTablolari`). The `TÜR` word of a SEKMELER row is folded with spaces→`_` (e.g. `BELGE_KAYITLARI`) and looked up in `TUR_TANIMI`; a kind not in that table is kept as raw cells (`ham`) and not turned into records.

`TUR.x` = the constant in `src/sema/tur.ts` `TUR`; value is the kind word used in SEKMELER TÜR. Prefix = kayıt-no prefix, from `docs/sozlesme/genel.md` §2.1 (the code has no single prefix table; see section 6). "tag" = device-tagged number `<P>-NNNN-<tag>`.

| File role | Tab title (as the docs/code name it) | Kind word (`TUR.x`) | Schema array | Kayıt-no prefix | Notes |
|---|---|---|---|---|---|
| dosya | DAVALAR | `TUR.dava` = DAVALAR | `DAVA_ALAN` | D- | `tekil: true` |
| dosya | İCRA | `TUR.icra` = ICRA | `ICRA_ALAN` | D- | |
| dosya | SORUŞTURMA | `TUR.sorusturma` = SORUSTURMA | `SORUSTURMA_ALAN` | D- | |
| dosya | ARABULUCULUK | `TUR.arabuluculuk` = ARABULUCULUK | `ARABULUCULUK_ALAN` | D- | |
| dosya | SİLİNENLER | `TUR.silinen` = SILINENLER | `SILINEN_ALAN` | (holds retired KCD NOs) | append-only (`tekil: false`) |
| durusma | DURUŞMALAR | `TUR.durusma` = DURUSMALAR | `DURUSMA_ALAN` | E- (tag) | |
| durusma | BİTEN <yıl> (one tab per year; title pattern `BİTEN {yil}`) | `TUR.biten` = BITEN | `DURUSMA_ALAN` (same as DURUŞMALAR) | E- (tag) | year read from the tab title (`src/oturum/komutlar.ts` ~264-270) |
| durusma | SİLİNENLER | SILINENLER | `SILINEN_ALAN` | — | |
| muvekkil | MÜVEKKİLLER | `TUR.muvekkil` = MUVEKKILLER | `MUVEKKIL_ALAN` | M- | |
| muvekkil | SİLİNENLER | SILINENLER | `SILINEN_ALAN` | — | |
| uygulama | GÖREVLER | `TUR.gorev` = GOREVLER | `GOREV_ALAN` | G- (tag) | |
| uygulama | NOTLAR | `TUR.not` = NOTLAR | `NOT_ALAN` | N- (tag) | headings are row 2 (row 1 is a notice) |
| uygulama | SÜRELER | `TUR.sure` = SURELER | `SURE_ALAN` | E- (tag; shared series with duruşma) | |
| uygulama | TEBLİGAT | `TUR.tebligat` = TEBLIGAT | `TEBLIGAT_ALAN` | T- (tag; shared with tahsilat) | |
| uygulama | ÖZET | `TUR.ozet` = OZET | `OZET_ALAN` | OZ-<dosya kayıt no> (e.g. OZ-D-0118) | one per dosya |
| uygulama | ETKİNLİK | `TUR.etkinlik` = ETKINLIK | `ETKINLIK_ALAN` | H- (code: `H-NNNN-<tag>`; docs: `H-<12 base-36 hash>`) | append-only (`tekil: false`) |
| uygulama | EMSALLER | `TUR.emsal` = EMSALLER | `EMSAL_ALAN` | EM- (tag) | |
| uygulama | BELGE KAYITLARI | `TUR.belge` = BELGE_KAYITLARI | `BELGE_ALAN` | BK- (tag) | |
| uygulama | YAZIŞMALAR | `TUR.yazisma` = YAZISMALAR | `YAZISMA_ALAN` | YZ- (tag) | |
| uygulama | HATALAR | `TUR.hata` = HATALAR | `HATA_ALAN` | HT- (tag) | append-only (`tekil: false`) |
| uygulama | SİLİNENLER | SILINENLER | `SILINEN_ALAN` | — | |
| uygulama | KARARLAR | (not in `TUR_TANIMI`) | — | KR- | docs: "dropped" tab (K-082); the docs say the old program still writes it; the program reads nothing from it |
| gelir | `<yyyy>` year grids (e.g. 2024, 2025, 2026) | `AY_TABLOSU` (a title-bound kind, not in `TUR`; read as raw grid, heading row 3, data from row 4) | `GELIR_IZGARA` (cell roles, 5) | — | month blocks of MÜVEKKİL / NET; `GELIR_AYLAR`, `GELIR_AY_CIFT`, `GELIR_YIL_SEKME = 2024..2026` in `src/sema/gelir.ts` |
| gelir | `<ana büro> Tahsilatlar` | `TUR.tahsilat` = TAHSILAT | `TAHSILAT_ALAN` | T- (tag; shared series with tebligat) | |
| gelir | `<ana büro> Anlaşmalar` | `TUR.anlasma` = ANLASMA | `ANLASMA_ALAN` | A- (tag) | |
| gelir | TAKSİTLER | `TUR.taksit` = TAKSITLER | `TAKSIT_ALAN` | none: key is `anlasma` + `taksit` (`bilesik`) | read only, program does not write it yet |
| gelir | SİLİNENLER | SILINENLER (via `turTanimiAl("gelir","SILINENLER")`) | `SILINEN_GELIR_ALAN` (same 7 fields; `ozet` privacy = gelirPara) | — | |
| masraf:<yyyy> | MASRAF DEFTERİ (live one is `2026-MASRAF DEFTERİ`, const `CANLI_MASRAF_DEFTERI`) | `TUR.masraf` = MASRAF_DEFTERI | `MASRAF_DEFTER_ALAN` | X- (tag) | writing the live ledger is gated by AYARLAR `masrafCanliYaz === true` (`src/oturum/komutlar.ts:199`) |
| masraf:<yyyy> | MÜVEKKİL BAKİYELERİ | MUVEKKIL_BAKIYELERI (in `MASRAF_YARDIMCI`) | `BAKIYE_ALAN` (formula tab) | — | read-only helper |
| masraf:<yyyy> | MÜVEKKİL EKSTRESİ | MUVEKKIL_EKSTRESI (in `MASRAF_YARDIMCI`) | `EKSTRE_SECIM_ALAN` (4 selector labels) + `EKSTRE_ALAN` (body, 10 cols) | — | read-only helper |
| masraf:<yyyy> | MUTABAKAT | MUTABAKAT (in `MASRAF_YARDIMCI`) | `MUTABAKAT_ALAN` (16 cols) | — | read-only helper |
| masraf:<yyyy> | SİLİNENLER | SILINENLER | `SILINEN_ALAN` | — | |
| masraf:<yyyy> | old per-client tabs (one per client) | not parsed ("Archived client tabs are not parsed", `src/sema/masraf.ts`); SEKMELER `MÜVEKKİL NO` (bag:M) says which müvekkil owns the tab; used to build `eskiMasraf` set | — | X- / older forms | source of a one-time conversion |
| KCD HESAPLAR | HESAPLAR | (not in `TUR_TANIMI`) | `HESAP_ALAN` (3) | — | e-mail, name, plaintext password |
| KCD HESAPLAR | ANAHTARLAR | (not in `TUR_TANIMI`) | `ANAHTAR_ALAN` (4) | — | API keys; many rows per e-mail |
| connection file | SÜRÜM, BÜROLAR, KLASÖRLER, TABLOLAR, SEKMELER, TAKVİMLER, NUMARALAR, AYARLAR, EKİP, ETKİN, E-POSTA | AYARLAR = `TUR.ayar`, EKİP = `TUR.ekip` (these two are in `TUR_TANIMI`); the other nine are read only by `baglantiCoz` | `*_SUTUN` in `src/sema/baglanti.ts` | none (rows keyed by a column; no kayıt no) | section 3 |

Other notes on the table:
- `TUR_TANIMI` (src/sema/tur.ts) has 24 entries: DAVALAR, ICRA, SORUSTURMA, ARABULUCULUK, DURUSMALAR, BITEN, MUVEKKILLER, GOREVLER, NOTLAR, SURELER, TEBLIGAT, OZET, ETKINLIK, EMSALLER, BELGE_KAYITLARI, YAZISMALAR, HATALAR, SILINENLER, TAHSILAT, ANLASMA, TAKSITLER, MASRAF_DEFTERI, AYARLAR, EKIP. `TUR` has the same 24 words (keys dava … ekip). BITEN reuses DURUSMA_ALAN. The SİLİNENLER of the gelir file uses a second variant.
- `tekil: false` (kayıt no may repeat): ETKINLIK, HATALAR, SILINENLER. `bilesik: ["anlasma","taksit"]` only for TAKSITLER.
- The kayıt-no column heading in the schema is hard-coded `KCD NO` (alias `KAYIT NO`) on every tab that has one; the docs say it is `<ana büro kodu> NO`.
- Ledger DURUM words and other closed lists are in the docs (see "doc note" column).

### Derived ("format step") columns
`src/sema/duzen.ts` `DUZEN_ADIMLARI` lists 77 numbered steps (ids 1-41, 43-78; no step 42) that ADD columns/tabs to the office's sheets (e.g. muvekkil: PASİF NEDENİ, İLETİŞİM NOTU, VERGİ NO, VERGİ DAİRESİ, YETKİLİ, KAYNAK, FARKLI KİŞİLER; dosya: ETİKETLER, KARŞI VEKİL, ÇATIŞMA KONTROLÜ, KAPANIŞ NEDENİ, BİLDİRİM GEREKMİYOR, ALACAK TUTARI, DAVA DEĞERİ, KONU, KAYNAK, DURUM dropdown `Derdest, İstinaf, Yargıtay, Karara çıktı, Kapandı`; duruşma: SONUÇ TÜRÜ list `Ertelendi, Ara karar, Karar, Yapılamadı, İptal, Bilirkişi, Tanık, Keşif, Diğer`, LEHE / ALEYHE list `Lehe, Kısmen, Aleyhe`, DURUŞMA ŞEKLİ list `Fiziki, e-Duruşma`, ÖNCEKİ DURUŞMA, KATILAN, TAKVİM KİMLİĞİ; uygulama: SÜRELER KURAL, KARŞI TARAF SÜRESİ, SÜRE KAYNAĞI (list `uygulama, elle`), KİM, NE ZAMAN, NEDEN, UYAP'A VERİLDİ, TAMAMLAYAN, TAMAMLANMA; GÖREVLER BİTİŞ/TÜR/BELGE; TEBLİGAT BELGE/EVRAKTAN KONTROL; new tabs EMSALLER, BELGE KAYITLARI, YAZIŞMALAR, HATALAR; YAZIŞMALAR YÖN list `Giden, Gelen`; gelir: MAKBUZ, NOT, ANLAŞMA NO, TAKSİT NO, DÖVİZ BRÜT, SÖZLEŞME, SÖZLEŞME TARİHİ, e-SMM GÜNÜ, TAKSİTLER tab; baglanti: GELİR KISALTMASI, PIN ÖZETİ columns and the AYARLAR tab). All these headings are already present in the field arrays of section 2. `kcd-duzen` (spreadsheet metadata) records applied step ids as `<step id>@<tab role>`; `kcd-sekme` marks tabs the run creates (`src/veri/duzenIstek.ts`).

---

## 2. Fields per record kind

Columns: **field key** = `alan`; **sheet heading** = `basliklar` (first = the one the program writes; `aka` = `takma` aliases also accepted when reading); **schema type**, **writer**, **privacy** from `src/sema`; **required (docs)** = docs "Required" (`Evet`/`Hayır`; `—` = no docs row found); **doc type cell / note** = docs Notes, trimmed (choice lists live here; `[doc type: …]` shows where the docs type cell differs from the TS type). Multiple clients/links in one cell are joined with `; ` (e.g. `muvekkilNo`).

Per-kind field counts: DAVALAR 32, ICRA 37, SORUSTURMA 27, ARABULUCULUK 31, DURUSMA (DURUŞMALAR and BİTEN) 21, MUVEKKILLER 25, GOREVLER 19, NOTLAR 9, SURELER 24, TEBLIGAT 12, OZET 8, ETKINLIK 6, EMSALLER 7, BELGE_KAYITLARI 11, YAZISMALAR 9, HATALAR 6, TAHSILAT 25, ANLASMA 20, TAKSITLER 6, MASRAF_DEFTERI 21, SILINENLER 7 (+ gelir variant, same 7), AYARLAR 2, EKIP 8.

AYRINTI JSON (column `ayrinti`, type `json`, writer program) holds keys not carried by a column (docs `uygulama-kayitlari.md`): GÖREVLER `_no, bitis, tur, belge` + others (lines 57-70); NOTLAR `_no, kim, at, kaynak` (115-); SÜRELER `_no, tur ("sure"), kural, kaynakTuru, …` (173-); TEBLİGAT `_no, evrakKontrol, ad, fileId, url, durum (okunmadi|okunuyor|bekliyor|onaylandi|yoksay)` … (234-); ÖZET `_no, d, elle, kim, at, kaynak` (279). The exact key sets are in those doc lines; `_no` is a content check mirror of the kayıt no (`genel.md` §7). Not re-derived here.

Special notes:
- AYARLAR / EKİP as record kinds (`AYAR_ALAN`, `EKIP_ALAN` in `src/sema/baglanti.ts`) are built by the helper `yaz()`: every field typed `metin` EXCEPT the first (`anahtar` / `kisa`) typed `kayitNo`; writer and privacy copied from the connection-tab column list (section 3 tables below).
- Field keys are reused across kinds with different meanings: `merci` = MAHKEME / İCRA DAİRESİ / SAVCILIK / ARABULUCULUK BÜROSU; `esas` = ESAS NO / SORUŞTURMA NO / ARABULUCULUK NO (or BÜRO NO); `konu`, `asama`, `sifat`, `sonraki` likewise differ per dosya kind.


#### DAVALAR  (`DAVA_ALAN`, 32 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `muvekkil` | MÜVEKKİL | metin | ikisi | ad | Hayır | The client label as the office writes it; several clients on separate lines. The link is `MÜVEKKİL NO`. The program rewrites the label only when the … |
| `karsi` | KARŞI TARAF | metin | ikisi | ad | Hayır | In an ARABULUCU row it must stay empty. |
| `merci` | MAHKEME | metin | ikisi | - | Evet | The authority ("merci"). Part of the duplicate-detection key (1.5). |
| `esas` | ESAS NO (aka ESAS) | metin | ikisi | - | Evet | [doc type: `metin` (esas rule, 1.4)] The authority's file number. Written as plain text. Part of the duplicate-detection key. |
| `durum` | DURUM | secim | ikisi | - | Hayır | `Derdest` (DERDEST) · `İstinaf` (İSTİNAF, İSTİNAFTA) · `Yargıtay` (YARGITAY, YARGITAYDA, TEMYİZ, TEMYİZDE) · `Karara çıktı` (KARARA ÇIKTI, KARARA ÇIKMIŞ, KARAR VERİLDİ) · `Kapandı` (KAPALI, KAPANDI). The first word is written. The first four are open, `Kapandı` is closed, blank or unknown = "durumu belirsiz". An unknown word is kept as typed and raises an inbox item. Only these five words are written (K-148). Onay b… |
| `sorumlu` | SORUMLU AVUKAT (aka SORUMLU) | metin | ikisi | - | Hayır | A team member from EKİP (connection file). Matching ignores `AV.`, `AVUKAT`, `STJ`, `STAJYER` and punctuation; it matches code, full name, short name… |
| `sonraki` | DURUŞMA TARİHİ | turetilmis | program | - | Hayır | The next hearing, from DURUŞMA LİSTESİ: the earliest hearing of this dosya that is not cancelled and is dated today or later. Format `dd.mm.yyyy HH:M… |
| `sureli` | SÜRELİ İŞ (aka SÜRELİ İŞ-DEADLINE, DEADLINE) | metin | ikisi | serbest | Hayır | The office's deadline note. The program writes `dd.mm.yyyy <süre başlığı>` for the dosya's nearest deadline, but **only** when the cell is empty or s… |
| `konu` | DAVA KONUSU (aka KONU) | metin | ikisi | serbest | Hayır | Subject of the case. |
| `asama` | HANGİ AŞAMADA | metin | ikisi | serbest | Hayır | The office's free-text stage note. Never parsed into a status. |
| `buro` | BÜRO | coklu | ikisi | - | Hayır | Office codes from the profile, joined with `+` (joint dosya, e.g. `A+B`). Read as the same value: any order, separators `+ - / , &` and ` VE `, with or without spaces; `ORTAK` = all codes. The program writes codes in profile order joined with `+`. |
| `not` | NOTLAR | metin | ikisi | serbest | Hayır |  |
| `teminat` | TEMİNAT TUTARI | para | ikisi | - | Hayır |  |
| `teminatTur` | TEMİNAT TÜRÜ | metin | ikisi | serbest | Hayır |  |
| `drive` | DRIVE KLASÖRÜ | metin | ikisi | - | Hayır | Folder link `https://drive.google.com/drive/folders/<id>`. The binding is the folder id. Read: a `/folders/<id>` link, `?id=<id>`, or a bare id of 10… |
| `acilis` | DAVA TARİHİ | tarih | ikisi | - | Hayır | Opening date of the dosya. |
| `bagli` | BAĞLI DOSYA | metin | ikisi | serbest | Hayır | Free text about a related file. Not a link. |
| `onceki` | ÖNCEKİ DOSYA | bag:D | ikisi | - | Hayır | One kayıt no. A typed value is an inbox proposal. |
| `davaTuru` | DAVA TÜRÜ | secim | ikisi | - | Hayır | `Hukuk davası` (HUKUK, HUKUK DAVASI) · `İş davası` (İŞ, İŞ DAVASI, İŞÇİ) · `Kira / tahliye` (KİRA, TAHLİYE, KİRA-TAHLİYE) · `Ticari dava` (TİCARİ, TİCARET) · `Aile davası` (AİLE) · `Tüketici davası` (TÜKETİCİ) · `Ceza` (CEZA DAVASI, KOVUŞTURMA, CEZA (KOVUŞTURMA)) · `İdari dava` (İDARİ, İDARE) · `İcra hukuk davası` (İCRA HUKUK, İTİRAZIN İPTALİ, MENFİ TESPİT) · `Değişik iş` (D.İŞ, D. İŞ, D İŞ). The office may add its … |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | Hayır | Main client first, then extra clients, joined with `; `. Read: tokens split on spaces, `;`, `,` or new lines, upper-cased, kept when they look like `… |
| `yer` | DAVA YERİ (aka ADLİYE) | metin | ikisi | - | Hayır | Courthouse or city. |
| `kapanis` | KAPANIŞ TARİHİ | tarih | ikisi | - | Hayır | Written with `DURUM` = `Kapandı` (K-151); cleared on reopen. A closed row with no date gets today, from the injected clock. A date on an open row rai… |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | Hayır | `dd.mm.yyyy HH:MM · <profil kısa adı>` in Europe/Istanbul, written with every program write to the row. Never compared. Warning-protected. |
| `kaynak` | KAYNAK | secim | program | - | Hayır | Where the record came from: `liste` (typed in this sheet), `uygulama`, `Drive`. Written once when the row is created. A hand edit is written back. Warning-protected. |
| `etiket` | ETİKETLER | metin | ikisi | - | Hayır | Free labels joined with `, `. Read: split on `,`, `;` or new lines, trimmed, empty ones dropped, rejoined with `, `. |
| `karsiVekil` | KARŞI VEKİL | metin | ikisi | ad | Hayır | Right of `KARŞI TARAF`. |
| `catisma` | ÇATIŞMA KONTROLÜ | metin | ikisi | ad | Hayır | Result of the conflict check, e.g. `temiz · Av. X · 18.11.2026` or `uyarı: …` (K-152). It can name parties. |
| `kapanisNedeni` | KAPANIŞ NEDENİ | metin | ikisi | serbest | Hayır | Right of `KAPANIŞ TARİHİ`. Written on close, cleared on reopen. |
| `bildirim` | BİLDİRİM GEREKMİYOR | tarih | ikisi | - | Hayır | The müvekkil needs no notice of developments up to this date. |
| `davaDegeri` | DAVA DEĞERİ | para | ikisi | - | Hayır | Value of the case. Both ways. No step id exists yet (Açık sorular 3). |
| `baglantiliIcraDosyasi` | BAĞLANTILI İCRA DOSYASI | metin | ikisi | serbest | Hayır | Free text. |

#### ICRA  (`ICRA_ALAN`, 37 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `muvekkil` | MÜVEKKİL | metin | ikisi | ad | Hayır | The client label as the office writes it; several clients on separate lines. The link is `MÜVEKKİL NO`. The program rewrites the label only when the … |
| `karsi` | KARŞI TARAF (BORÇLU) (aka KARŞI TARAF, BORÇLU) | metin | ikisi | ad | Hayır | In an ARABULUCU row it must stay empty. |
| `merci` | İCRA DAİRESİ (aka KALEM, İCRA MÜDÜRLÜĞÜ) | metin | ikisi | - | Evet | The authority ("merci"). Part of the duplicate-detection key (1.5). |
| `esas` | ESAS NO (aka ESAS, DOSYA NO) | metin | ikisi | - | Evet | [doc type: `metin` (esas rule, 1.4)] The authority's file number. Written as plain text. Part of the duplicate-detection key. |
| `durum` | DURUM | secim | ikisi | - | Hayır | `Derdest` (DERDEST) · `İstinaf` (İSTİNAF, İSTİNAFTA) · `Yargıtay` (YARGITAY, YARGITAYDA, TEMYİZ, TEMYİZDE) · `Karara çıktı` (KARARA ÇIKTI, KARARA ÇIKMIŞ, KARAR VERİLDİ) · `Kapandı` (KAPALI, KAPANDI). The first word is written. The first four are open, `Kapandı` is closed, blank or unknown = "durumu belirsiz". An unknown word is kept as typed and raises an inbox item. Only these five words are written (K-148). Onay b… |
| `sorumlu` | SORUMLU AVUKAT (aka SORUMLU) | metin | ikisi | - | Hayır | A team member from EKİP (connection file). Matching ignores `AV.`, `AVUKAT`, `STJ`, `STAJYER` and punctuation; it matches code, full name, short name… |
| `sonraki` | MEKTUP TESLİM TARİHİ / TESLİM ALAN (aka MEKTUP TESLİM) | metin | ikisi | serbest | Hayır | Date and person in one free-text cell. |
| `sureli` | SÜRELİ İŞ (aka SÜRELİ İŞ-DEADLINE) | metin | ikisi | serbest | Hayır | Same write rule as DAVALAR. |
| `konu` | TAKİP TÜRÜ | metin | ikisi | - | Hayır | e.g. ilamsız, kambiyo. |
| `asama` | SAFAHAT | metin | ikisi | serbest | Hayır | Free-text stage note. Never parsed into a status. The words itiraz / şikayet / menfi tespit raise an inbox proposal "dava açılsın mı?" when no `BAĞLI… |
| `buro` | BÜRO | coklu | ikisi | - | Hayır | Office codes from the profile, joined with `+` (joint dosya, e.g. `A+B`). Read as the same value: any order, separators `+ - / , &` and ` VE `, with or without spaces; `ORTAK` = all codes. The program writes codes in profile order joined with `+`. |
| `not` | NOTLAR | metin | ikisi | serbest | Hayır |  |
| `teminat` | TEMİNAT TUTARI | para | ikisi | - | Hayır |  |
| `drive` | DRIVE KLASÖRÜ | metin | ikisi | - | Hayır | Folder link `https://drive.google.com/drive/folders/<id>`. The binding is the folder id. Read: a `/folders/<id>` link, `?id=<id>`, or a bare id of 10… |
| `acilis` | TAKİP TARİHİ (aka TARİH) | tarih | ikisi | - | Hayır | Opening date of the dosya. |
| `bagli` | BAĞLI DAVA | bag:D | ikisi | - | Hayır | Kayıt nos of linked dosyalar (the dava opened from this takip, soruşturma or arabuluculuk), joined with `; `. Read like `MÜVEKKİL NO`. A link typed b… |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | Hayır | Main client first, then extra clients, joined with `; `. Read: tokens split on spaces, `;`, `,` or new lines, upper-cased, kept when they look like `… |
| `yer` | ADLİYE (aka DAVA YERİ) | metin | ikisi | - | Hayır | Courthouse or city. |
| `kapanis` | KAPANIŞ TARİHİ | tarih | ikisi | - | Hayır | Written with `DURUM` = `Kapandı` (K-151); cleared on reopen. A closed row with no date gets today, from the injected clock. A date on an open row rai… |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | Hayır | `dd.mm.yyyy HH:MM · <profil kısa adı>` in Europe/Istanbul, written with every program write to the row. Never compared. Warning-protected. |
| `kaynak` | KAYNAK | secim | program | - | Hayır | Where the record came from: `liste` (typed in this sheet), `uygulama`, `Drive`. Written once when the row is created. A hand edit is written back. Warning-protected. |
| `kesinlesen` | TAKİPTE KESİNLEŞEN MİKTAR | para | ikisi | - | Hayır |  |
| `vekalet` | VEKALET ÜCRETİ | para | ikisi | gelirPara | Hayır | The office's fee in this takip (Açık sorular 7). |
| `odeme` | ÖDEME TARİHİ | tarih | ikisi | - | Hayır | When the fee was paid. A value raises an inbox proposal "Gelir'e tahsilat eklensin mi?"; no payment is recorded by rule. |
| `konuMetni` | KONU | metin | ikisi | serbest | Hayır | Subject of the takip. |
| `etiket` | ETİKETLER | metin | ikisi | - | Hayır | Free labels joined with `, `. Read: split on `,`, `;` or new lines, trimmed, empty ones dropped, rejoined with `, `. |
| `karsiVekil` | KARŞI VEKİL | metin | ikisi | ad | Hayır | Right of `KARŞI TARAF`. |
| `catisma` | ÇATIŞMA KONTROLÜ | metin | ikisi | ad | Hayır | Result of the conflict check, e.g. `temiz · Av. X · 18.11.2026` or `uyarı: …` (K-152). It can name parties. |
| `kapanisNedeni` | KAPANIŞ NEDENİ | metin | ikisi | serbest | Hayır | Right of `KAPANIŞ TARİHİ`. Written on close, cleared on reopen. |
| `bildirim` | BİLDİRİM GEREKMİYOR | tarih | ikisi | - | Hayır | The müvekkil needs no notice of developments up to this date. |
| `alacak` | ALACAK TUTARI | para | ikisi | - | Hayır | The claim of the takip, kept separate from the finalised amount. |
| `takibinMahiyeti` | TAKİBİN MAHİYETİ | metin | ikisi | serbest | Hayır |  |
| `baglantiliDosyaMahkemeEsas` | BAĞLANTILI DOSYA (MAHKEME / ESAS) (aka BAĞLANTILI DOSYA) | metin | ikisi | serbest | Hayır | Free text, not a link (the link is `BAĞLI DAVA`). |
| `teminatBilgisi` | TEMİNAT BİLGİSİ | metin | ikisi | serbest | Hayır |  |
| `teminatSonDurumu` | TEMİNAT SON DURUMU | metin | ikisi | serbest | Hayır |  |
| `muvekkileGonderilenTarihi` | MÜVEKKİLE GÖNDERİLEN / TARİHİ (aka MÜVEKKİLE GÖNDERİLEN) | metin | ikisi | serbest | Hayır |  |

#### SORUSTURMA  (`SORUSTURMA_ALAN`, 27 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `muvekkil` | MÜVEKKİL | metin | ikisi | ad | Hayır | The client label as the office writes it; several clients on separate lines. The link is `MÜVEKKİL NO`. The program rewrites the label only when the … |
| `karsi` | KARŞI TARAF | metin | ikisi | ad | Hayır | In an ARABULUCU row it must stay empty. |
| `merci` | SAVCILIK (aka CUMHURİYET BAŞSAVCILIĞI) | metin | ikisi | - | Evet | The authority ("merci"). Part of the duplicate-detection key (1.5). |
| `esas` | SORUŞTURMA NO (aka SOR NO) | metin | ikisi | - | Evet | [doc type: `metin` (esas rule, 1.4)] The authority's file number. Written as plain text. Part of the duplicate-detection key. |
| `durum` | DURUM | secim | ikisi | - | Hayır | `Derdest` (DERDEST) · `İstinaf` (İSTİNAF, İSTİNAFTA) · `Yargıtay` (YARGITAY, YARGITAYDA, TEMYİZ, TEMYİZDE) · `Karara çıktı` (KARARA ÇIKTI, KARARA ÇIKMIŞ, KARAR VERİLDİ) · `Kapandı` (KAPALI, KAPANDI). The first word is written. The first four are open, `Kapandı` is closed, blank or unknown = "durumu belirsiz". An unknown word is kept as typed and raises an inbox item. Only these five words are written (K-148). Onay b… |
| `sorumlu` | SORUMLU AVUKAT (aka SORUMLU) | metin | ikisi | - | Hayır | A team member from EKİP (connection file). Matching ignores `AV.`, `AVUKAT`, `STJ`, `STAJYER` and punctuation; it matches code, full name, short name… |
| `konu` | SORUŞTURMA KONUSU (aka KONU) | metin | ikisi | serbest | Hayır |  |
| `asama` | AŞAMA | secim | ikisi | - | Hayır | `Şikayet / ihbar` (also `Şikayet-ihbar`, `Şikayet - ihbar`, `Şikayet/ihbar`, `Şikayet ihbar`, `Şikayet`, `ihbar`) · `İfade` · `Bilirkişi / delil` (same separator variants, `Bilirkişi`, `delil`) · `İddianame` (İDDİANAME DÜZENLENDİ) · `KYOK` (TAKİPSİZLİK, KOVUŞTURMAYA YER OLMADIĞI) · `İtiraz`. The office may change the list (Ayarlar). Coupled to `DURUM`: `KYOK` → `DURUM` `Kapandı`; `İtiraz` → `DURUM` `Derdest`. `İddia… |
| `sifat` | MÜVEKKİLİN SIFATI (aka SIFAT) | secim | ikisi | - | Hayır | `Müşteki` · `Mağdur` · `Suçtan zarar gören` · `Şüpheli`. |
| `not` | AÇIKLAMALAR (aka NOTLAR) | metin | ikisi | serbest | Hayır |  |
| `buro` | BÜRO | coklu | ikisi | - | Hayır | Office codes from the profile, joined with `+` (joint dosya, e.g. `A+B`). Read as the same value: any order, separators `+ - / , &` and ` VE `, with or without spaces; `ORTAK` = all codes. The program writes codes in profile order joined with `+`. |
| `drive` | DRIVE KLASÖRÜ | metin | ikisi | - | Hayır | Folder link `https://drive.google.com/drive/folders/<id>`. The binding is the folder id. Read: a `/folders/<id>` link, `?id=<id>`, or a bare id of 10… |
| `acilis` | BAŞVURU TARİHİ (aka TARİH) | tarih | ikisi | - | Hayır | Opening date of the dosya. |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | Hayır | Main client first, then extra clients, joined with `; `. Read: tokens split on spaces, `;`, `,` or new lines, upper-cased, kept when they look like `… |
| `yer` | ADLİYE (aka DAVA YERİ) | metin | ikisi | - | Hayır | Courthouse or city. |
| `kapanis` | KAPANIŞ TARİHİ | tarih | ikisi | - | Hayır | Written with `DURUM` = `Kapandı` (K-151); cleared on reopen. A closed row with no date gets today, from the injected clock. A date on an open row rai… |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | Hayır | `dd.mm.yyyy HH:MM · <profil kısa adı>` in Europe/Istanbul, written with every program write to the row. Never compared. Warning-protected. |
| `kaynak` | KAYNAK | secim | program | - | Hayır | Where the record came from: `liste` (typed in this sheet), `uygulama`, `Drive`. Written once when the row is created. A hand edit is written back. Warning-protected. |
| `cmk` | CMK | evetHayir | ikisi | - | Hayır | `Evet` (E) · `Hayır` (H); blank = unknown. A CMK dosya gets no Drive folder question. |
| `sonuc` | SONUÇ | metin | ikisi | serbest | Hayır | Free text. If it says KYOK, takipsizlik or kovuşturmaya yer olmadığı, `DURUM` becomes `Kapandı`. If it says iddianame, it raises the same proposal as… |
| `etiket` | ETİKETLER | metin | ikisi | - | Hayır | Free labels joined with `, `. Read: split on `,`, `;` or new lines, trimmed, empty ones dropped, rejoined with `, `. |
| `karsiVekil` | KARŞI VEKİL | metin | ikisi | ad | Hayır | Right of `KARŞI TARAF`. |
| `catisma` | ÇATIŞMA KONTROLÜ | metin | ikisi | ad | Hayır | Result of the conflict check, e.g. `temiz · Av. X · 18.11.2026` or `uyarı: …` (K-152). It can name parties. |
| `kapanisNedeni` | KAPANIŞ NEDENİ | metin | ikisi | serbest | Hayır | Right of `KAPANIŞ TARİHİ`. Written on close, cleared on reopen. |
| `bildirim` | BİLDİRİM GEREKMİYOR | tarih | ikisi | - | Hayır | The müvekkil needs no notice of developments up to this date. |
| `bagliDava` | BAĞLI DAVA | bag:D | ikisi | - | Hayır | Kayıt nos of linked dosyalar (the dava opened from this takip, soruşturma or arabuluculuk), joined with `; `. Read like `MÜVEKKİL NO`. A link typed b… |

#### ARABULUCULUK  (`ARABULUCULUK_ALAN`, 31 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `muvekkil` | MÜVEKKİL | metin | ikisi | ad | Hayır | The client label as the office writes it; several clients on separate lines. The link is `MÜVEKKİL NO`. The program rewrites the label only when the … |
| `karsi` | KARŞI TARAF | metin | ikisi | ad | Hayır | In an ARABULUCU row it must stay empty. |
| `merci` | ARABULUCULUK BÜROSU | metin | ikisi | - | Evet | The authority ("merci"). Part of the duplicate-detection key (1.5). |
| `esas` | ARABULUCULUK NO / BÜRO NO (aka DOSYA NO) | metin | ikisi | - | Evet | [doc type: `metin` (esas rule, 1.4)] The authority's file number. Written as plain text. Part of the duplicate-detection key. |
| `durum` | DURUM | secim | ikisi | - | Hayır | `Derdest` (DERDEST) · `İstinaf` (İSTİNAF, İSTİNAFTA) · `Yargıtay` (YARGITAY, YARGITAYDA, TEMYİZ, TEMYİZDE) · `Karara çıktı` (KARARA ÇIKTI, KARARA ÇIKMIŞ, KARAR VERİLDİ) · `Kapandı` (KAPALI, KAPANDI). The first word is written. The first four are open, `Kapandı` is closed, blank or unknown = "durumu belirsiz". An unknown word is kept as typed and raises an inbox item. Only these five words are written (K-148). Onay b… |
| `sorumlu` | SORUMLU AVUKAT (aka SORUMLU) | metin | ikisi | - | Hayır | A team member from EKİP (connection file). Matching ignores `AV.`, `AVUKAT`, `STJ`, `STAJYER` and punctuation; it matches code, full name, short name… |
| `sonraki` | TOPLANTI TARİHLERİ | turetilmis | program | - | Hayır | `sonraki dd.mm.yyyy HH:MM · N toplantı yapıldı` from the dosya's meetings (Açık sorular 6). A typed value is not applied. |
| `konu` | UYUŞMAZLIK TÜRÜ | secim | ikisi | - | Hayır | `İş` · `Ticari` (TİCARET) · `Tüketici` · `Kira` · `Diğer`. |
| `asama` | SONUÇ | secim | ikisi | - | Hayır | `ANLAŞMA` · `ANLAŞAMAMA` (ANLAŞMAMA) · `KISMEN ANLAŞMA` · `BAŞVURU GERİ ALINDI` (GERİ ALINDI). `ANLAŞAMAMA` in a VEKİL row with no `BAĞLI DAVA` raises an inbox proposal "dava açıldı mı?". |
| `sifat` | ROL | secim | ikisi | - | Hayır | `ARABULUCU` · `VEKİL`. A blank cell reads as `VEKİL` when a client is linked, else `ARABULUCU`. A change typed by the office is an inbox proposal, because it changes neutrality. |
| `not` | NOTLAR | metin | ikisi | serbest | Hayır |  |
| `buro` | BÜRO | coklu | ikisi | - | Hayır | Office codes from the profile, joined with `+` (joint dosya, e.g. `A+B`). Read as the same value: any order, separators `+ - / , &` and ` VE `, with or without spaces; `ORTAK` = all codes. The program writes codes in profile order joined with `+`. |
| `drive` | DRIVE KLASÖRÜ | metin | ikisi | - | Hayır | Folder link `https://drive.google.com/drive/folders/<id>`. The binding is the folder id. Read: a `/folders/<id>` link, `?id=<id>`, or a bare id of 10… |
| `acilis` | BAŞVURU TARİHİ (aka TARİH) | tarih | ikisi | - | Hayır | Opening date of the dosya. |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | Hayır | Main client first, then extra clients, joined with `; `. Read: tokens split on spaces, `;`, `,` or new lines, upper-cased, kept when they look like `… |
| `yer` | ADLİYE | metin | ikisi | - | Hayır | Courthouse or city. |
| `kapanis` | KAPANIŞ TARİHİ | tarih | ikisi | - | Hayır | Written with `DURUM` = `Kapandı` (K-151); cleared on reopen. A closed row with no date gets today, from the injected clock. A date on an open row rai… |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | Hayır | `dd.mm.yyyy HH:MM · <profil kısa adı>` in Europe/Istanbul, written with every program write to the row. Never compared. Warning-protected. |
| `kaynak` | KAYNAK | secim | program | - | Hayır | Where the record came from: `liste` (typed in this sheet), `uygulama`, `Drive`. Written once when the row is created. A hand edit is written back. Warning-protected. |
| `davaSarti` | DAVA ŞARTI / İHTİYARİ (aka DAVA ŞARTI) | secim | ikisi | - | Hayır | `Dava şartı` (ZORUNLU) · `İhtiyari`. |
| `sonTutanak` | SON TUTANAK TARİHİ | tarih | ikisi | - | Hayır |  |
| `konuMetni` | KONU | metin | ikisi | serbest | Hayır |  |
| `etiket` | ETİKETLER | metin | ikisi | - | Hayır | Free labels joined with `, `. Read: split on `,`, `;` or new lines, trimmed, empty ones dropped, rejoined with `, `. |
| `karsiVekil` | KARŞI VEKİL | metin | ikisi | ad | Hayır | Right of `KARŞI TARAF`. |
| `catisma` | ÇATIŞMA KONTROLÜ | metin | ikisi | ad | Hayır | Result of the conflict check, e.g. `temiz · Av. X · 18.11.2026` or `uyarı: …` (K-152). It can name parties. |
| `kapanisNedeni` | KAPANIŞ NEDENİ | metin | ikisi | serbest | Hayır | Right of `KAPANIŞ TARİHİ`. Written on close, cleared on reopen. |
| `bildirim` | BİLDİRİM GEREKMİYOR | tarih | ikisi | - | Hayır | The müvekkil needs no notice of developments up to this date. |
| `bagliDava` | BAĞLI DAVA | bag:D | ikisi | - | Hayır | Kayıt nos of linked dosyalar (the dava opened from this takip, soruşturma or arabuluculuk), joined with `; `. Read like `MÜVEKKİL NO`. A link typed b… |
| `basvuran` | BAŞVURAN | metin | ikisi | ad | Hayır | Applicant party. |
| `digerTarafLar` | DİĞER TARAF(LAR) (aka DİĞER TARAF, DİĞER TARAFLAR) | metin | ikisi | ad | Hayır | The other parties. |

#### DURUSMALAR / BITEN  (`DURUSMA_ALAN`, 21 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `tarih` | TARİH | tarih | ikisi | - | Evet | Hearing date. A time typed into this cell is ignored; the time goes in `SAAT`. Plausibility rules in 1.5. |
| `gun` | GÜN | turetilmis | ikisi | - | Hayır | Day name of `TARİH`: `Pazartesi` … `Pazar`. Short forms read as the same word: `Paz`, `Pzr`, `Pzt`, `Pts`, `Sal`, `Çar`, `Çrş`, `Per`, `Prş`, `Cum`, … |
| `saat` | SAAT | saat | ikisi | - | Hayır | `HH:MM`. Read from a time value (day fraction) or text `10:30`, `10.30`, `10:30:00`; hour ≤ 23, minute ≤ 59. |
| `davaci` | DAVACI | metin | ikisi | ad | Hayır | Filled when the hearing is created, from its dosya: the client on the dosya's side (davalı if the client is the defendant) and `KARŞI TARAF` on the o… |
| `davali` | DAVALI | metin | ikisi | ad | Hayır | As `DAVACI`. |
| `mahkeme` | MAHKEME | metin | ikisi | - | Evet | Filled from the dosya's authority when the hearing is created, and updated for future hearings when the dosya's court changes. If it differs from the… |
| `esas` | DOSYA NO (aka ESAS NO, ESAS) | metin | ikisi | - | Evet | [doc type: `metin` (esas rule)] The office's label of the case number, filled from the dosya's `ESAS NO` when the hearing is created. Written as text. Esas rule: OFİS DOSYA LİSTESİ … |
| `konu` | DAVA KONUSU (aka KONU) | metin | ikisi | serbest | Hayır | Filled from the dosya's subject when the hearing is created. |
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `dosya` | DOSYA KCD NO | bag:D | program | - | — | (no doc row) |
| `ofis` | OFİS | metin | ikisi | - | Hayır | The office's own words: büro code(s), a team member, `CMK`, `KEŞİF`. Read as whole words: büro codes from the profile; a team member by code, full na… |
| `not` | NOT (aka NOTLAR, AÇIKLAMA) | metin | ikisi | serbest | Hayır |  |
| `sonuc` | SONUÇ | metin | ikisi | serbest | Hayır | The result sentence, kept exactly as typed. The program writes `<tür etiketi> — <özet>`. Labels: `Ertelendi / ara karar verildi` · `Karar verildi (hü… |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | Hayır | `dd.mm.yyyy HH:MM · <profil kısa adı>`. Never compared. Warning-protected. |
| `kaynak` | KAYNAK | secim | program | - | Hayır | `uygulama` · `tablo` (typed in this sheet) · `dosya listesi` (from a date typed in DAVALAR). Written once. A hand edit is written back. Warning-protected. |
| `sonucTur` | SONUÇ TÜRÜ | secim | ikisi | - | Hayır | `Ertelendi` · `Ara karar` · `Karar` · `Yapılamadı` · `İptal` · `Bilirkişi` · `Tanık` · `Keşif` · `Diğer`. A warning dropdown: an unknown word is kept and raises an inbox item. When blank, it follows `SONUÇ`: Ertelendi / Karar / Yapılamadı when the sentence names one of these. |
| `lehe` | LEHE / ALEYHE | secim | ikisi | - | Hayır | `Lehe` · `Kısmen` · `Aleyhe`. Only for a `Karar`. |
| `sekil` | DURUŞMA ŞEKLİ | secim | ikisi | - | Hayır | `Fiziki` · `e-Duruşma`. |
| `onceki` | ÖNCEKİ DURUŞMA | bag:E | ikisi | - | Hayır | Kayıt no of the hearing this one follows (the postponement chain). The program writes it when a held hearing gets a new date. |
| `katilan` | KATILAN | metin | ikisi | - | Hayır | The team member who attends. Warning dropdown of EKİP names. Defaults to the dosya's responsible lawyer. `OFİS` stays the office's own text. |
| `takvim` | TAKVİM KİMLİĞİ | metin | program | - | Hayır | Google Calendar event id. Written back by the follow-up reconciler after it creates the event (MIMARI §7). The reconciler finds an existing event by … |

#### MUVEKKILLER  (`MUVEKKIL_ALAN`, 25 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka MÜVEKKİL NO, KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `ad` | AD / UNVAN (aka AD SOYAD / UNVAN, AD SOYAD, UNVAN, AD) | metin | ikisi | ad | Evet | Name or company title. A rename typed in the sheet is applied, and the old name is added to `DİĞER ADLAR` in the same plan. Refused (cell kept, not a… |
| `tur` | TÜR | secim | ikisi | - | Hayır | `Gerçek kişi` (Kişi, Gerçek) · `Tüzel kişi` (Şirket, Tüzel). Words already used in the office's rows are kept as typed (Açık sorular 7). |
| `telefon` | TELEFON | telefon | ikisi | iletisim | Hayır | Free form. Fewer than 7 digits typed by the office → refused (inbox). |
| `eposta` | E-POSTA (aka EPOSTA, MAİL) | eposta | ikisi | iletisim | Hayır | Several addresses joined with `, `. Read: split on `,`, `;` or spaces, duplicates removed. An invalid address typed by the office → refused (inbox). |
| `derdest` | DERDEST DOSYA | turetilmis | program | - | Hayır | Number of the client's open dosyalar across OFİS DOSYA LİSTESİ (`DURUM` Derdest, İstinaf, Yargıtay or Karara çıktı). ARABULUCU dosyalar are not count… |
| `toplam` | TOPLAM DOSYA (aka DOSYA SAYISI) | turetilmis | program | - | Hayır | Number of all the client's dosyalar, same exclusions. Never compared. |
| `sorumlu` | SORUMLU AVUKAT (aka SORUMLU) | secim | ikisi | - | Hayır | A team member from EKİP (connection file): full name or code read as that member. The program writes the full name. Names already in the office's rows are kept as typed. |
| `adres` | ADRES | metin | ikisi | iletisim | Hayır |  |
| `vergi` | VERGİ NO | metin | ikisi | kimlik | Hayır | Tüzel kişi only. Plain-text cell, so a leading zero is kept. Exactly 10 digits; spaces, dots and dashes are allowed and stripped; the last digit must… |
| `not` | NOTLAR | metin | ikisi | serbest | Hayır | A T.C. kimlik number typed here → refused (inbox). |
| `drive` | KCD KLASÖRÜ | metin | program | - | — | (no doc row) |
| `ayhKlasoru` | AYH KLASÖRÜ | metin | program | - | — | (no doc row) |
| `durum` | DURUM | secim | ikisi | - | Hayır | `Aktif` · `Pasif` · `Aday`. `Aday` is written only by the program; typed by the office it is refused (inbox). A client is never deleted: "delete" writes `Pasif`. |
| `buro` | BÜRO | coklu | ikisi | - | Hayır | Office codes joined with `+` (up to four codes). Read as the same value: ` + `, `/`, ` / `, `, `, reversed order; `ORTAK` / `Ortak` = all codes. The program writes the union of the client's own büros, the büros of its folders and the büros of its dosyalar (excluding ARABULUCU dosyalar), in profile order. A value typed by the office is an inbox proposal: a büro follows from folders and dosyalar, and a typed büro neve… |
| `digerAdlar` | DİĞER ADLAR | metin | ikisi | ad | Hayır | Aliases joined with `; `. Read: split on `;` or new lines, spaces collapsed, duplicates (same name in any word order) removed, the client's own name … |
| `masrafSayfasi` | MASRAF SAYFASI | metin | program | - | Hayır | The client's tab in the masraf file (legacy). Read for display only; no command writes it (Açık sorular 6). |
| `farkliKisiler` | FARKLI KİŞİLER | bag:M | ikisi | - | Hayır | Kayıt nos of clients for which a "possibly the same client" warning was dismissed, joined with `; `. Written on both rows. |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | Hayır | `dd.mm.yyyy HH:MM · <profil kısa adı>`. Never compared. Warning-protected. |
| `kaynak` | KAYNAK | secim | program | - | Hayır | `uygulama` · `tablo` · `Drive`. Written once. A hand edit is written back. Warning-protected. |
| `iletisim` | İLETİŞİM NOTU | metin | ikisi | iletisim | Hayır | How to reach the client (hours, person, channel). |
| `vergiDairesi` | VERGİ DAİRESİ | metin | ikisi | - | Hayır | Right of `VERGİ NO`. |
| `yetkili` | YETKİLİ | metin | ikisi | ad | Hayır | Contact person of a tüzel kişi. |
| `pasifNedeni` | PASİF NEDENİ | metin | ikisi | serbest | Hayır | Right of `DURUM`. Written with `Pasif`. |
| `buroKlasoru` | <büro> KLASÖRÜ | metin | program | - | — | (no doc row) |

#### GOREVLER  (`GOREV_ALAN`, 19 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `durum` | DURUM | secim | ikisi | - | - | [doc type: `secim`: `Açık` · `Tamamlandı` (syn. `Tamam`) · `İptal`] blank reads as `Açık` |
| `son` | SON TARİH | tarih | ikisi | - | - | due day |
| `saat` | SAAT | saat | ikisi | - | - |  |
| `gorev` | GÖREV | metin | ikisi | serbest | evet | the task text |
| `dosya` | DOSYA | turetilmis | program | ad | - | dosya label (mahkeme + esas, else title) from DOSYA NO |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | - | blank = görev without a dosya; a merged dosya's old number reads as its survivor |
| `muvekkilNo` | MÜVEKKİL NO | turetilmis | program | - | - | [doc type: `turetilmis` (`bag:M`)] the dosya's müvekkil |
| `sorumlu` | SORUMLU | secim | ikisi | ad | - | [doc type: `secim` over active EKİP: written as `AD`; synonyms `KISA AD`, a unique first name]  |
| `atayan` | ATAYAN | metin | program | ad | - | [doc type: `metin` (EKİP `AD`)] who created it |
| `olusturma` | OLUŞTURMA | tarih | program | - | - | creation day |
| `tamamlanma` | TAMAMLANMA | tarih | program | - | - | written when a command completes the görev; blank otherwise |
| `kaynak` | KAYNAK | secim | program | - | - | [doc type: `secim`: `uygulama` · `tablo` · `Müvekkil aradı` · `süre (dilekçe)` · `süre` · `Google Takvim` · `elle`] origin of the görev |
| `not` | NOT | metin | ikisi | serbest | - |  |
| `ayrinti` | AYRINTI | json | program | - | - | keys below |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - | `genel.md` §4 |
| `bitis` | BİTİŞ | tarih | ikisi | - | - | step `kayitlar.gorevBitis` |
| `tur` | TÜR | metin | ikisi | - | - | [doc type: `metin`; known words `Geri dönüş` (value `geriDonus`), `Dilekçe` (value `dilekce`)] step `kayitlar.gorevTur` |
| `belge` | BELGE | metin | ikisi | - | - | [doc type: `metin` (Drive link of the draft)] step `kayitlar.gorevBelge` |

#### NOTLAR  (`NOT_ALAN`, 9 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `no` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `tarih` | TARİH | tarihSaat | program | - | - | when the note was written (Istanbul) |
| `kim` | KİM | metin | program | ad | - | [doc type: `metin` (EKİP `AD`; reads code, AD, short name or unique first name)] author |
| `kayit` | KAYIT | bag:D | ikisi | - | evet | [doc type: `bag:D` or `bag:M` (a `M-` number is a müvekkil, otherwise a dosya)] what the note belongs to |
| `kayitAdi` | KAYIT ADI | turetilmis | program | ad | - | dosya label or müvekkil name |
| `not` | NOT | metin | ikisi | serbest | evet | the note text |
| `tur` | TÜR | metin | ikisi | - | - | [doc type: `metin` (default `not`)]  |
| `ayrinti` | AYRINTI | json | program | - | - | keys below |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - |  |

#### SURELER  (`SURE_ALAN`, 24 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | evet |  |
| `dosya` | DOSYA | turetilmis | program | ad | - | dosya label |
| `tur` | SÜRE TÜRÜ | metin | ikisi | - | evet | e.g. "İstinaf", the rule's title |
| `baslangic` | BAŞLANGIÇ | tarih | ikisi | - | - | tebliğ / tefhim day the period runs from |
| `son` | SON GÜN | tarih | ikisi | - | evet | the legal last day |
| `guvenli` | GÜVENLİ SON GÜN | tarih | ikisi | - | - | the safe day shown before the last day; follows a hand-set SON GÜN (K-175) |
| `dayanak` | DAYANAK | metin | ikisi | serbest | - | legal basis |
| `durum` | DURUM | secim | ikisi | - | - | [doc type: `secim`: `Onaylandı` · `Yapıldı` · `İptal`] `Onaylandı` = open |
| `sorumlu` | SORUMLU | secim | ikisi | ad | - | [doc type: `secim` over active EKİP (written as `AD`)]  |
| `onaylayan` | ONAYLAYAN | metin | program | ad | - | [doc type: `metin` (EKİP `AD`)] who confirmed the süre |
| `onayTarihi` | ONAY TARİHİ | tarih | program | - | - |  |
| `kaynak` | KAYNAK | bag:T | program | - | - | the tebligat that started the süre (not the source of the date — that is SÜRE KAYNAĞI) |
| `ayrinti` | AYRINTI | json | program | - | - | keys below |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - |  |
| `kural` | KURAL | metin | program | - | - | the rule id / text the date was calculated with; step `kayitlar.sureKural` |
| `karsi` | KARŞI TARAF SÜRESİ | evetHayir | ikisi | - | - | [doc type: `evetHayir` (`Evet` / blank)] step `kayitlar.sureKarsi`; **Onay bekliyor** (Y-06): its practical meaning awaits a lawyer |
| `sureKaynagi` | SÜRE KAYNAĞI | secim | program | - | - | [doc type: `secim` (strict dropdown): `uygulama` · `elle`] step `kayitlar.sureKaynak` |
| `kim` | KİM | metin | program | ad | - | [doc type: `metin` (EKİP short name or AD, see Açık sorular 6)] who set the date, every source (K-175); step `kayitlar.sureKim` |
| `neZaman` | NE ZAMAN | tarihSaat | program | - | - | when the date was set, `GG.AA.YYYY SS:DD` (Q-77); step `kayitlar.sureNeZaman` |
| `neden` | NEDEN | metin | program | serbest | - | required for SÜRE KAYNAĞI `elle` (K-175); step `kayitlar.sureNeden` |
| `uyap` | UYAP'A VERİLDİ | metin | program | ad | - | [doc type: `metin` (`<KISA AD> · GG.AA.YYYY`, blank = no)] step `kayitlar.sureUyap` |
| `tamamlayan` | TAMAMLAYAN | metin | program | ad | - | [doc type: `metin` (EKİP)] step `kayitlar.sureTamamlayan` |
| `tamamlanma` | TAMAMLANMA | tarih | program | - | - | step `kayitlar.sureTamamlanma` |

#### TEBLIGAT  (`TEBLIGAT_ALAN`, 12 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | evet |  |
| `dosya` | DOSYA | turetilmis | program | ad | - |  |
| `teblig` | TEBLİĞ TARİHİ | tarih | ikisi | - | evet | moves deadlines |
| `konu` | KONU | metin | ikisi | serbest | evet |  |
| `kaynak` | KAYNAK | metin | ikisi | - | - | [doc type: `metin`; program words `UETS` · `e-Tebligat` · `Posta` · `UYAP` · `Yükleme`] the channel; the office types it, yet step `kayitlar.koruma` warns on every KAYNAK heading (Açık sorular 13) |
| `belge` | BELGE | metin | program | - | - | [doc type: `metin` (Drive link `https://drive.google.com/file/d/<id>/view`)] adopted by step `kayitlar.tebligatBelge` |
| `sureKayit` | SÜRE KAYIT NO | bag:E | program | - | - | the süre this tebligat started |
| `durum` | DURUM | secim | program | - | - | [doc type: `secim`: `Okunmadı` · `Okunuyor` · `Onay bekliyor` · `Onaylandı` · `Yoksayıldı`]  |
| `ayrinti` | AYRINTI | json | program | - | - | keys below |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - |  |
| `evrak` | EVRAKTAN KONTROL | metin | ikisi | ad | - | [doc type: `metin` (who · when)] step `kayitlar.tebligatKontrol` |

#### OZET  (`OZET_ALAN`, 8 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `dosyaNo` | DOSYA NO | bag:D | program | - | evet |  |
| `dosya` | DOSYA | turetilmis | program | ad | - |  |
| `ozet` | ÖZET | metin | ikisi | serbest | evet | [doc type: `metin` (≤ 2,000 characters)]  |
| `duzenleyen` | DÜZENLEYEN | metin | program | ad | - | [doc type: `metin` (EKİP `AD`)]  |
| `tarih` | TARİH | tarihSaat | program | - | - |  |
| `ayrinti` | AYRINTI | json | program | - | - | keys below |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - |  |

#### ETKINLIK  (`ETKINLIK_ALAN`, 6 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `no` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `tarihSaat` | TARİH-SAAT | tarihSaat | program | - | evet | Istanbul |
| `kim` | KİM | metin | program | ad | evet | [doc type: `metin` (EKİP `AD`)] the profile is always named (K-079) |
| `cihaz` | CİHAZ | metin | program | - | - | the device id (browser storage, MIMARI §8) |
| `kayit` | KAYIT | kayitNo | program | - | - | [doc type: `kayitNo` of any kind] the record (or dosya) the line is about |
| `olay` | OLAY | metin | program | - | evet | what happened: kayıt nos, field names, words — **never an amount** (K-079, K-290) |

#### EMSALLER  (`EMSAL_ALAN`, 7 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | evet |  |
| `kunye` | KÜNYE | metin | ikisi | - | evet | citation of the decision |
| `baglanti` | BAĞLANTI | metin | ikisi | - | - | [doc type: `metin` (URL)]  |
| `lehe` | LEHE / ALEYHE | secim | ikisi | - | - | [doc type: `secim` (warning dropdown): `Lehe` · `Aleyhe`] see Açık sorular 8 |
| `not` | NOT | metin | ikisi | serbest | - |  |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - |  |

#### BELGE_KAYITLARI  (`BELGE_ALAN`, 11 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | - | blank = Dosyasız (K-197) |
| `ad` | AD | metin | ikisi | ad | - | document name; step `kayitlar.belgeAd` |
| `tur` | TÜR | metin | ikisi | - | - | kind (dilekçe, ihtarname …); step `kayitlar.belgeTur` |
| `belge` | BELGE | metin | program | - | evet | the Drive file id (K-195) |
| `durum` | DURUM | secim | ikisi | - | evet | [doc type: `secim` (warning dropdown): `Taslak` · `Gönderildi`] K-195 |
| `gonderim` | GÖNDERİM TARİHİ | tarih | ikisi | - | - | set with `Gönderildi` |
| `kanal` | KANAL | metin | ikisi | - | - | how it was sent (UYAP, e-posta, posta …) |
| `kim` | KİM | metin | program | ad | - | [doc type: `metin` (EKİP)] step `kayitlar.belgeKim` |
| `neZaman` | NE ZAMAN | tarihSaat | program | - | - | step `kayitlar.belgeNeZaman` |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - |  |

#### YAZISMALAR  (`YAZISMA_ALAN`, 9 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `tarih` | TARİH | tarih | ikisi | - | evet |  |
| `yon` | YÖN | secim | ikisi | - | - | [doc type: `secim` (warning dropdown): `Giden` · `Gelen`; blank reads as `Giden`] step `kayitlar.yazismaYon` (önerilen) |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | evet |  |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | - |  |
| `kanal` | KANAL | metin | ikisi | - | - | e-posta, telefon, … |
| `konu` | KONU | metin | ikisi | serbest | - | the text itself stays in Gmail (K-163) |
| `kim` | KİM | metin | ikisi | ad | - | [doc type: `metin` (EKİP `AD`)] step `kayitlar.yazismaKim` (önerilen) |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - |  |

#### HATALAR  (`HATA_ALAN`, 6 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `tarihSaat` | TARİH-SAAT | tarihSaat | program | - | evet |  |
| `cihaz` | CİHAZ | metin | program | - | - | device id |
| `surum` | SÜRÜM | metin | program | - | - | program version |
| `yer` | YER | metin | program | - | - | [doc type: `metin` (lower-case code)] where, e.g. `veri.yazma` |
| `hata` | HATA | metin | program | - | evet | [doc type: `metin`: a lower-case code, optionally followed by a JSON object of numbers, booleans and lower-case codes] dropped free-text keys are only counted (`(+n metin alanı yazılmadı)`) |

#### TAHSILAT  (`TAHSILAT_ALAN`, 25 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `tarih` | TARİH | tarih | ikisi | - | - | Payment date. Empty only on a row adopted from the grid (then AY carries the month). |
| `ay` | AY | turetilmis | program | - | – | `"{Ay adı} {yyyy}"`, e.g. `Mart 2026`, from TARİH. When TARİH is empty, AY is the month source (read with Turkish folding). old: `src/app/137-baglant… |
| `muvekkil` | MÜVEKKİL | metin | ikisi | ad | evet | The office's label for the payer; the source of the grid name. |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | - | Empty = not matched (inbox "Müvekkile bağlanmamış tahsilat · Eşleştir", K-157). `MÜVEKKİL DEĞİL` (synonym `YOK`; `-` is an empty placeholder per `gen… |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | - | Valid only if the dosya belongs to MÜVEKKİL NO; otherwise a `veri` item. |
| `aciklama` | AÇIKLAMA | metin | ikisi | serbest | - | Contains `ARABULUCULUK` (folded) → mediation fee (Q18 of the old design; counts as Gelir). |
| `net` | NET (TL) (aka NET) | para | ikisi | gelirPara | evet | TL equivalent of the payment (old decision D-16). > 0 for every command. The grid shows this value. |
| `brut` | BRÜT (TL) (aka BRÜT) | para | ikisi | gelirPara | - |  |
| `kdv` | KDV | para | program | gelirPara | - | Value entered in the Tahsilat form, never a formula (Q-05). |
| `stopaj` | STOPAJ | para | program | gelirPara | - | Same as KDV (Q-05). |
| `paraBirimi` | PARA BİRİMİ | secim | ikisi | - | - | `TL` (synonym `TRY`) · `EUR` · `USD`. Empty = TL. |
| `doviz` | DÖVİZ TUTARI | para | ikisi | gelirPara | - | Net amount in the foreign currency. |
| `kur` | KUR | sayi | ikisi | gelirPara | - | Exchange rate; any precision (not money). Read from a number or a Turkish decimal text (`38,2541`); written as a number. Marked `gelirPara` because N… |
| `esmm` | e-SMM | evetHayir | ikisi | - | - | Words `Kesildi` / `Kesilmedi`; empty reads as `Kesilmedi`. |
| `odeme` | ÖDEME ŞEKLİ | secim | ikisi | - | - | `Havale / EFT` · `Nakit` · `Kredi kartı` · `Çek / senet`. |
| `sorumlu` | SORUMLU | secim | ikisi | ad | - | An EKİP name (synonym: the EKİP short code). The lawyer of a mediation fee. |
| `ayHucre` | AY TABLOSU HÜCRESİ | turetilmis | program | - | – | Pointer to the grid pair: `"{yıl}!{ad hücresi}:{net hücresi}"`, e.g. `2026!H9:I9`. Empty = no pair. See Y{yil}. |
| `durum` | DURUM | secim | ikisi | - | evet | `Geçerli` · `Silindi`. Legacy word `Tabloda yok` is read (see Açık sorular), never written. |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - | `genel.md` §4. |
| `makbuz` | MAKBUZ | metin | ikisi | - | - | Drive link of the receipt. Step `gelir.makbuz`. |
| `not` | NOT | metin | ikisi | serbest | - | Step `gelir.tahsilatNot`. |
| `anlasma` | ANLAŞMA NO | bag:A | ikisi | - | - | The agreement this payment settles. Step `gelir.anlasmaNo`. |
| `taksit` | TAKSİT NO | sayi | ikisi | - | - | Integer ≥ 1; a leading `T` before the digits is dropped on read (`T2` → 2). Step `gelir.taksitNo`. |
| `dovizBrut` | DÖVİZ BRÜT | para | ikisi | gelirPara | - | Right of DÖVİZ TUTARI. Step `gelir.dovizBrut`. |

#### ANLASMA  (`ANLASMA_ALAN`, 20 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `muvekkil` | MÜVEKKİL | metin | ikisi | ad | evet |  |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | - | As TAHSILAT; never guessed. |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | - | As TAHSILAT. |
| `tur` | TÜR | secim | ikisi | - | evet | `Aylık danışmanlık` · `Dosya ücreti` · `Başarı / karşı vekâlet` · `Arabuluculuk / diğer`. |
| `aciklama` | AÇIKLAMA | metin | ikisi | serbest | - |  |
| `tutar` | TUTAR | para | ikisi | gelirPara | evet | > 0. Equals Σ of its TAKSİTLER rows when it has any (K-166). |
| `paraBirimi` | PARA BİRİMİ | secim | ikisi | - | - | `TL` (`TRY`) · `EUR` · `USD`. |
| `netBrut` | NET / BRÜT | secim | ikisi | - | - | `Net` · `Brüt`: whether TUTAR is net or gross. |
| `kdv` | KDV | evetHayir | ikisi | - | - | Words `Var` / `Yok`. |
| `stopaj` | STOPAJ | evetHayir | ikisi | - | - | Words `Var` / `Yok`. |
| `plan` | ÖDEME PLANI | turetilmis | program | gelirPara | – | Readable summary of the schedule (K-118). Rule below. Marked `gelirPara` because a single-instalment summary may carry the plan. |
| `aaut` | AAÜT | turetilmis | program | - | – | Label from the local AAÜT table (Resmî tablolar), e.g. "AAÜT asgarisinin altında"; empty when within or unknown. Local table only (Q-27). |
| `durum` | DURUM | secim | ikisi | - | evet | `Aktif` · `Pasif` · `Silindi`. |
| `sorumlu` | SORUMLU | secim | ikisi | ad | - | EKİP name. |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - | `genel.md` §4. |
| `not` | NOT | metin | ikisi | serbest | - | Step `gelir.anlasmaNot`. |
| `sozlesme` | SÖZLEŞME | metin | ikisi | - | - | Drive link of the fee contract. Step `gelir.sozlesme`. |
| `sozlesmeTarihi` | SÖZLEŞME TARİHİ | tarih | ikisi | - | - | Right of SÖZLEŞME. Step `gelir.sozlesmeTarihi`. |
| `esmmGun` | e-SMM GÜNÜ | metin | ikisi | - | - | Day of the month the e-SMM is issued (normally `1`–`31`, text column per R1 step 61). Step `gelir.esmmGunu` (heading and type to be confirmed, see Aç… |

#### TAKSITLER  (`TAKSIT_ALAN`, 6 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `anlasma` | ANLAŞMA NO | bag:A | program | - | evet | Part of the identity. |
| `taksit` | TAKSİT NO | sayi | program | - | evet | Integer ≥ 1, unique within the anlaşma; a leading `T` is dropped on read. Part of the identity. |
| `vade` | VADE | tarih | ikisi | - | evet | Due date. |
| `tutar` | TUTAR | para | ikisi | gelirPara | evet | > 0. |
| `durum` | DURUM | secim | ikisi | - | evet | `Bekliyor` · `Ödendi`. Empty reads as `Bekliyor`. |
| `tahsilat` | TAHSİLAT NO | bag:T | program | - | - | Kayıt no of the TAHSILAT row that settled it. |

#### MASRAF_DEFTERI  (`MASRAF_DEFTER_ALAN`, 21 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kayit` | KCD NO (aka KAYIT NO) | kayitNo | program | - | — | (no doc row) |
| `tarih` | TARİH | tarih | ikisi | - | evet |  |
| `muvekkilNo` | MÜVEKKİL NO | bag:M | ikisi | - | evet | `YOK` (synonym `MÜVEKKİL DEĞİL`) = a line of no client. Empty → `veri` item `muvekkil_no_yok`, never guessed from the name (K-107). |
| `muvekkil` | MÜVEKKİL | metin | ikisi | ad | - | Written from the müvekkil list for MÜVEKKİL NO on program rows; a copied name is kept. |
| `dosyaNo` | DOSYA NO | bag:D | ikisi | - | - | Must belong to MÜVEKKİL NO, else `veri`. |
| `nevi` | NEVİ | metin | ikisi | - | - | Office word (Harç, Tebligat, Bilirkişi, Avans, DEVİR …). |
| `aciklama` | AÇIKLAMA | metin | ikisi | serbest | - |  |
| `gelir` | GELİR | para | ikisi | - | - | Money received (avans). |
| `gider` | GİDER | para | ikisi | - | - | Money spent. |
| `odeyen` | ÖDEYEN | secim | ikisi | ad | - | `Büro` · `Müvekkil` · each BÜROLAR code other than the ana büro · `{EKİP AD} (şahsen)` per EKİP member. Folded comparison; another word is kept as text and reported. |
| `avukata` | AVUKATA ÖDENDİ | tarih | ikisi | - | - | Right of ÖDEYEN (K-106): when ÖDEYEN is a lawyer, the day that lawyer was paid; empty = "avukata ödenecek". Never filled by the conversion. |
| `tahsil` | TAHSİL EDİLECEK (aka TAHSİL) | secim | ikisi | - | - | `Müvekkil` · the other büro codes · `Karşı taraf` · `Büro üstlenir`. |
| `yargilama` | YARGILAMA GİDERİ | evetHayir | ikisi | - | - | `Evet` / `Hayır`; blank = not stated. |
| `belgeDurumu` | BELGE DURUMU | metin | ikisi | - | - |  |
| `makbuz` | MAKBUZ | metin | ikisi | - | - | Drive link. |
| `sorumlu` | SORUMLU | secim | ikisi | ad | - | EKİP name (synonym: short code). |
| `durum` | DURUM | secim | ikisi | - | - | blank (= geçerli) · `İncelenecek` (a converted line with reasons in UYARI, K-109) · `Silindi` (K-107). |
| `guncelleme` | SON GÜNCELLEME | damga | program | ad | - | `genel.md` §4. |
| `kaynakSekme` | KAYNAK SEKME | metin | program | ad | - | Title of the old tab a converted line came from (K-111); blank on lines entered after the conversion. |
| `kaynakSatir` | KAYNAK SATIR | sayi | program | - | - | Its row number in that tab. |
| `uyari` | UYARI | metin | program | - | - | The conversion's reasons in plain Turkish, joined by `; ` (see the reason table). |

#### SILINENLER (all files except gelir)  (`SILINEN_ALAN`, 7 fields)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `tarih` | SİLİNME TARİHİ | tarih | program | - | — | (no doc row) |
| `silen` | SİLEN | metin | program | ad | — | (no doc row) |
| `neden` | NEDEN | metin | program | serbest | — | (no doc row) |
| `kaynakSekme` | KAYNAK SEKME | metin | program | - | — | (no doc row) |
| `kaynakSatir` | KAYNAK SATIR | sayi | program | - | — | (no doc row) |
| `kayit` | KCD NO | kayitNo | program | - | — | (no doc row) |
| `ozet` | ÖZET | metin | program | serbest | — | (no doc row) |

### SILINENLER (gelir file)
(array SILINEN_GELIR_ALAN not parsed)

### AYARLAR
(array AYAR_ALAN not parsed)

### Connection file tabs — column schemas (`src/sema/baglanti.ts`)

#### SÜRÜM  (`B_SURUM`, 5 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `sema` | SEMA (aka ŞEMA) | tamsayi | ofis | - | evet | the layout version of this file; this program reads `1`. Any other value, or none → the file is refused (`baglanti_sema`), nothing is bound |
| `kod` | KOD | metin | ofis | - | — | (no doc row) |
| `ad` | AD | metin | ofis | ad | — | (no doc row) |
| `renk` | RENK | metin | ofis | - | — | (no doc row) |
| `ana` | ANA BÜRO (aka ANA BURO) | evetHayir | ofis | - | — | (no doc row) |

#### BÜROLAR  (`B_BURO`, 4 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kod` | KOD | metin | ofis | - | evet | the büro code ("KCD"); the prefix of `<büro> NO` (`genel.md` §3). Unique after folding |
| `ad` | AD | metin | ofis | ad | - | full name; blank → KOD |
| `renk` | RENK | metin | ofis | - | - | display colour |
| `ana` | ANA BÜRO (aka ANA BURO) | evetHayir | ofis | - | - | `Evet` marks the main büro (the one this program writes for) |

#### KLASÖRLER  (`B_KLASOR`, 5 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `rol` | ROL | secim | ofis | - | evet | [doc type: `secim`: `müvekkil kökü` · `uygulama` · `yedekler` · `uygulama şablonları` · `UYAP gelen` · `mali yeri (D-2)` · `dosyasız çalışmalar` · `sohbet ekleri` · `arabuluculuk kökü`] K-073 adds the last three. The old role `anlık kopyalar` is ignored |
| `buro` | BÜRO (aka BURO) | metin | ofis | - | evet | a KOD of BÜROLAR |
| `klasor` | KLASÖR ID (aka KLASOR ID) | metin | ofis | - | evet | Drive id; a row without it is skipped |
| `ad` | AD BAĞLANDIĞI ANDA (aka AD BAGLANDIGI ANDA) | metin | ofis | ad | - | the folder name when it was bound; display only, never used to find the folder |
| `yazma` | YAZMA | secim | ofis | - | - | [doc type: `secim`: `VAR` · `YOK`] `YOK` (starts with `Y`) = read-only |

#### TABLOLAR  (`B_TABLO`, 5 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `rol` | ROL | secim | ofis | - | evet | [doc type: `secim`: `dosya` · `duruşma` · `müvekkil` · `gelir` · `uygulama kayıtları` · `masraf:<yyyy>`] an unknown role → `baglanti_rol_taninmiyor` |
| `dosya` | DOSYA ID | metin | ofis | - | evet | Drive id, 10+ characters of `A–Z a–z 0–9 _ -`; else `baglanti_dosya_id` |
| `ad` | AD | metin | ofis | - | - | file name when bound; display only |
| `yil` | YIL | tamsayi | ofis | - | - | for `masraf:<yyyy>` taken from the role |
| `locale` | LOCALE (aka YEREL AYAR) | metin | ofis | - | evet | must be `tr_TR`; anything else → `baglanti_locale` and the file stays unbound (MIMARI §6, `genel.md` §6.1) |

#### SEKMELER  (`B_SEKME`, 7 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `rol` | DOSYA ROL | metin | ofis | - | evet | a TABLOLAR ROL |
| `sheet` | SHEET ID | tamsayi | ofis | - | evet | the tab's numeric sheet id; a tab is bound by it, never by name (`genel.md` §6). Blank or non-numeric → `baglanti_sekme_no` for that tab only |
| `ad` | AD | metin | ofis | - | evet | tab title when bound; display only. A renamed tab is found by SHEET ID |
| `tur` | TÜR (aka TUR) | metin | ofis | - | evet | the tab kind word of `genel.md` §1 (for example `DAVALAR`, `SİLİNENLER`); normalised, spaces → `_` |
| `muvekkil` | MÜVEKKİL NO (aka MUVEKKIL NO) | bag:M | ofis | - | - | Masraf client tabs only: which müvekkil the tab belongs to |
| `baslikSatiri` | BAŞLIK SATIRI (aka BASLIK SATIRI) | tamsayi | ofis | - | - | default 1 |
| `veri` | VERİ BAŞLANGICI (aka VERI BASLANGICI) | tamsayi | ofis | - | - | default 2 |

#### TAKVİMLER  (`B_TAKVIM`, 4 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `buro` | BÜRO (aka BURO) | metin | ofis | - | evet | a KOD of BÜROLAR |
| `rol` | ROL | secim | ofis | - | evet | [doc type: `secim`: `duruşma` · `görev`] a role containing `görev` (folded) is `gorev`, anything else is `durusma` |
| `takvim` | TAKVİM ID (aka TAKVIM ID) | metin | ofis | - | evet | Google Calendar id; a row without it is skipped |
| `yazma` | YAZMA | secim | ofis | - | - | [doc type: `secim`: `VAR` · `YOK`] as in KLASÖRLER |

#### NUMARALAR  (`B_NUMARA`, 2 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `tur` | TÜR (aka TUR) | metin | ofis | - | evet | the kayıt-no prefix (`M`, `D`, `E` …) |
| `tavan` | TAVAN | tamsayi | ofis | - | evet | [doc type: `tamsayi` (≥ 0)] the floor for "max": the next number is never below `TAVAN + 1` |

#### AYARLAR  (`B_AYAR`, 2 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `anahtar` | ANAHTAR (aka KEY) | metin | program | - | evet | the key; unique after folding. Known keys: `ayar.md` §"Anahtarlar" |
| `deger` | DEĞER (aka DEGER) | json | program | serbest | - | the value as JSON text (K-074). Plain text is read as a string |

#### EKİP  (`B_EKIP`, 8 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kisa` | KISA AD | metin | ikisi | ad | evet | the short name ("AY"); unique after folding; the key every other tab stores (SORUMLU, KİM) |
| `gelir` | GELİR KISALTMASI | metin | ikisi | ad | - | the lawyer abbreviation used in the Gelir grid (K-076, Y-20); step 76 (önerilen) |
| `ad` | AD | metin | ikisi | ad | evet | full name; blank → KISA AD |
| `rol` | ROL | secim | ikisi | - | - | [doc type: `secim`: `Avukat` · `Ortak` · `Stajyer` · `Sekreter` · other text kept] a "partner" word (Ortak, Kurucu) may confirm a PIN reset together with Y-21 |
| `buro` | BÜRO (aka BURO) | metin | ikisi | - | - | a KOD of BÜROLAR |
| `eposta` | E-POSTA (aka E POSTA) | metin | ikisi | iletisim | - | the member's Google calendar address (görev, duruşma attendees) |
| `aktif` | AKTİF (aka AKTIF) | evetHayir | ikisi | - | - | `H` (Hayır) = passive; blank reads as `E`. A member is never removed (K-075) |
| `pin` | PIN ÖZETİ (aka PIN) | metin | program | - | - | `<tuz>$<özet>`: a salted SHA-256, never the PIN (Q-03; step 77, önerilen); warning-protected |

#### ETKİN  (`B_ETKIN`, 5 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `kurulum` | KURULUM NO | metin | ofis | - | - | the `kurulumNo` of the copy that is active |
| `uygulama` | UYGULAMA | metin | ofis | - | - | which program the copy is |
| `oldu` | OLDU | metin | ofis | - | - | claim time |
| `kim` | KİM | metin | ofis | ad | - | who claimed |
| `gorulme` | GÖRÜLME | metin | ofis | - | - | last seen |

#### E-POSTA  (`B_EPOSTA`, 2 columns)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `anahtar` | ANAHTAR | metin | ofis | - | evet | known key: `ofis gmail adresi` (the address Gmail drafts are made from) |
| `deger` | DEĞER (aka DEGER) | metin | ofis | iletisim | - | the address |

### Login workbook (KCD HESAPLAR) — `src/sema/hesap.ts`

#### HESAPLAR  (HESAP_ALAN)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `eposta` | E-POSTA | eposta | ofis | iletisim | — | (no doc row) |
| `ad` | AD | metin | ofis | ad | — | (no doc row) |
| `sifre` | ŞİFRE | metin | ofis | kimlik | — | (no doc row) |

#### ANAHTARLAR  (ANAHTAR_ALAN)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `eposta` | E-POSTA | eposta | ofis | iletisim | — | (no doc row) |
| `saglayici` | SAĞLAYICI | metin | ofis | - | — | (no doc row) |
| `hat` | HAT | secim | ofis | - | — | (no doc row) |
| `anahtar` | ANAHTAR | metin | ofis | kimlik | — | (no doc row) |

### Masraf helper tabs (read lists, `src/sema/masraf.ts`)

#### MUVEKKIL_BAKIYELERI (BAKIYE_ALAN)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `muvekkilNo` | MÜVEKKİL NO | bag:M | program | - | — | (no doc row) |
| `muvekkil` | MÜVEKKİL | metin | program | ad | — | (no doc row) |
| `avans` | AVANS | formul | program | - | — | (no doc row) |
| `masraf` | MASRAF | formul | program | - | — | (no doc row) |
| `bakiye` | BAKİYE | formul | program | - | — | (no doc row) |
| `satir` | SATIR | formul | program | - | — | (no doc row) |

#### MUVEKKIL_EKSTRESI body (EKSTRE_ALAN)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `satir` | SATIR | formul | program | - | — | (no doc row) |
| `tarih` | TARİH | formul | program | - | — | (no doc row) |
| `kayit` | KCD NO | formul | program | - | — | (no doc row) |
| `dosyaNo` | DOSYA NO | formul | program | - | — | (no doc row) |
| `nevi` | NEVİ | formul | program | - | — | (no doc row) |
| `aciklama` | AÇIKLAMA | formul | program | serbest | — | (no doc row) |
| `gelir` | GELİR | formul | program | - | — | (no doc row) |
| `gider` | GİDER | formul | program | - | — | (no doc row) |
| `bakiye` | BAKİYE | formul | program | - | — | (no doc row) |
| `durum` | DURUM | formul | program | - | — | (no doc row) |

#### MUTABAKAT (MUTABAKAT_ALAN)

| field key | sheet heading (aliases) | schema type | writer | privacy | required (docs) | doc type cell / note |
|---|---|---|---|---|---|---|
| `sekme` | SEKME | metin | program | ad | — | (no doc row) |
| `muvekkilNo` | MÜVEKKİL NO | metin | program | - | — | (no doc row) |
| `eskiGelir` | ESKİ Σ GELİR | formul | program | - | — | (no doc row) |
| `eskiGider` | ESKİ Σ GİDER | formul | program | - | — | (no doc row) |
| `eskiBakiye` | ESKİ SON BAKİYE | formul | program | - | — | (no doc row) |
| `defterGelir` | DEFTER Σ GELİR | formul | program | - | — | (no doc row) |
| `defterGider` | DEFTER Σ GİDER | formul | program | - | — | (no doc row) |
| `defterBakiye` | DEFTER BAKİYE | formul | program | - | — | (no doc row) |
| `farkGelir` | FARK GELİR | formul | program | - | — | (no doc row) |
| `farkGider` | FARK GİDER | formul | program | - | — | (no doc row) |
| `farkBakiye` | FARK BAKİYE | formul | program | - | — | (no doc row) |
| `eskiSatir` | ESKİ DOLU SATIR | sayi | program | - | — | (no doc row) |
| `defterSatir` | DEFTER SATIR | formul | program | - | — | (no doc row) |
| `farkSatir` | FARK SATIR | formul | program | - | — | (no doc row) |
| `isaretli` | İŞARETLİ SATIR | formul | program | - | — | (no doc row) |
| `tabloDisi` | TABLO DIŞI DOLU HÜCRE | sayi | program | - | — | (no doc row) |

---

## 3. Connection file (bağlantı dosyası)

Read by `baglantiCoz(sekmeler, kurulumNo)` in `src/oturum/baglanti.ts` (pure). The raw tabs come from `baglantiHamOku` in `src/oturum/baglan.ts` (~line 134-150): ONE `okuCok` call, range `<tab>!A1:Z500` for each of the 11 tab titles that exist (`BAGLANTI_SEKME_AD`, found by folded title, never by position). Heading row = row 1, data from row 2, blank rows skipped, first column of a repeated heading wins (a repeated heading adds a `baslik_yinelenen` issue). Column schemas: `src/sema/baglanti.ts` (tables in section 2 above, "Connection file tabs"). Any hard error = nothing bound; non-fatal findings are `sorunlar` (inbox items). Resulting object `Baglanti` (lines 58-74).

| Tab (title const `BAGLANTI_SEKME_AD`) | Columns read (field key = heading) | What the program uses it for | Read at (`src/oturum/baglanti.ts`) |
|---|---|---|---|
| SÜRÜM (`surum`) | `sema`=SEMA (aka ŞEMA), tamsayi | layout version; only data row 1; must be `1` else `baglanti_sema` and nothing is bound | line 153-154 |
| BÜROLAR (`buro`) | `kod`=KOD, `ad`=AD, `renk`=RENK, `ana`=ANA BÜRO (aka ANA BURO; yes-no, value starts with `E`) | list of offices; main büro = first with ANA=E, else first row; its KOD is the prefix of the kayıt-no heading and the only office the program writes for; duplicate KOD = error; none = `baglanti_buro_yok` | 156-168 |
| TABLOLAR (`tablo`) | `rol`=ROL, `dosya`=DOSYA ID, `ad`=AD, `yil`=YIL, `locale`=LOCALE (aka YEREL AYAR) | binds each spreadsheet file by Drive id: roles dosya, durusma, muvekkil, gelir, uygulama (all five required) and `masraf:<yyyy>` (at least one); DOSYA ID must match `/^[A-Za-z0-9_-]{10,}$/`; LOCALE must be `tr_TR`; second `dosya` row = `baglanti_cift_rol` | 170-187 |
| SEKMELER (`sekme`) | `rol`=DOSYA ROL, `sheet`=SHEET ID (tamsayi), `ad`=AD, `tur`=TÜR (aka TUR), `muvekkil`=MÜVEKKİL NO (bag:M, split on whitespace `; ,`), `baslikSatiri`=BAŞLIK SATIRI (default 1), `veri`=VERİ BAŞLANGICI (default baslik+1) | binds each tab of each file by numeric sheet id with its kind word; TÜR folded and spaces→`_`; masraf client tabs carry the müvekkil numbers | 189-214 |
| KLASÖRLER (`klasor`) | `rol`=ROL, `buro`=BÜRO (aka BURO), `klasor`=KLASÖR ID (aka KLASOR ID), `ad`=AD BAĞLANDIĞI ANDA, `yazma`=YAZMA | Drive folders by role (docs list: `müvekkil kökü`, `uygulama`, `yedekler`, `uygulama şablonları`, `UYAP gelen`, `mali yeri (D-2)`, `dosyasız çalışmalar`, `sohbet ekleri`, `arabuluculuk kökü`); a folder is writable only if YAZMA does not start with `Y` AND büro is the main büro; others go to `saltOkunur` | 221-228 |
| TAKVİMLER (`takvim`) | `buro`=BÜRO (aka BURO), `rol`=ROL, `takvim`=TAKVİM ID (aka TAKVIM ID), `yazma`=YAZMA | Google Calendar ids per büro; role containing `gorev` (folded) = `gorev`, else `durusma`; result `takvimler[buro] = {durusma?, gorev?}`; other büro or YAZMA=YOK → `saltOkunur` | 230-237 |
| NUMARALAR (`numara`) | `tur`=TÜR (aka TUR), `tavan`=TAVAN (tamsayi) | per-prefix ceiling ("floor") for the next record number; `numaralar[TÜR.toUpperCase()] = TAVAN`; invalid row → `numara_gecersiz`; the program never writes it | 239-245 |
| AYARLAR (`ayar`) | `anahtar`=ANAHTAR (aka KEY), `deger`=DEĞER (aka DEGER) | office-wide settings, DEĞER parsed as JSON, fall back to plain text (a `{` / `[` start that fails to parse = `ayar_json_degil`); unknown key = `taninmayan_ayar`; duplicate key (folded) = `yinelenen_kayit`. This tab is ALSO written by the program (`ayarYaz`, `src/alan/ayar/komut.ts`) | 247-263 |
| EKİP (`ekip`) | `kisa`=KISA AD, `gelir`=GELİR KISALTMASI, `ad`=AD, `rol`=ROL, `buro`=BÜRO (aka BURO), `eposta`=E-POSTA (aka E POSTA), `aktif`=AKTİF (aka AKTIF), `pin`=PIN ÖZETİ (aka PIN) | team members; KISA AD is the key every other tab stores (SORUMLU, KİM…); duplicate = error `baglanti_cift_anahtar`; blank KISA AD = `kisa_ad_yok`; `aktif` is false only when the cell starts with `H`; `pin` kept only if it matches `<salt>$<hash>`, else null ("PIN yok"). Also written by the program (`ekipEkle`, `ekipDuzenle`, `ekipPasifYap`) | 265-278 |
| ETKİN (`etkin`) | `kurulum`=KURULUM NO, `uygulama`=UYGULAMA, `oldu`=OLDU, `kim`=KİM, `gorulme`=GÖRÜLME | which program copy is active: only the first data row; if KURULUM NO differs from this device's `kurulumNo` → `etkin_baska_kopya` ("Başka bir kopya etkin", opens read-only). Never written by 2.0 | 288-290 |
| E-POSTA (`eposta`) | `anahtar`=ANAHTAR, `deger`=DEĞER (aka DEGER) | key→address map; the only recognised key is `ofis gmail adresi` (the address Gmail drafts are made from); any other key = `taninmayan_ayar` | 280-286 |

Types in the schema: `SEKMELER.sheet`, `.baslikSatiri`, `.veri`, `SÜRÜM.sema`, `TABLOLAR.yil`, `NUMARALAR.tavan` are `tamsayi`; AYARLAR.deger is `json` (privacy `serbest`); BÜROLAR.ana and EKİP.aktif are `evetHayir`; EKİP.rol, KLASÖRLER.rol/yazma, TABLOLAR.rol, TAKVİMLER.rol/yazma are `secim`; the rest `metin`. Privacy marks: `ad` on BÜROLAR.ad, KLASÖRLER.ad, EKİP.kisa/gelir/ad, ETKİN.kim; `iletisim` on EKİP.eposta and E-POSTA.deger. Writers: `ofis` for all tabs except AYARLAR (both columns `program`) and EKİP (`ikisi`, PIN ÖZETİ `program`). Docs choice lists: EKİP ROL `Avukat · Ortak · Stajyer · Sekreter · other text kept` (code `ROLLER` in `ayar/komut.ts`); YAZMA `VAR · YOK`; TAKVİMLER ROL `duruşma · görev`.

Pointer to the connection file (not a tab): browser key `kcd2:baglanti` = `{id, kurulumNo, etkinAt}` (`src/oturum/isaretci.ts`), see section 7.

---

## 4. Settings keys (AYARLAR)

A row = `ANAHTAR` + `DEĞER` (JSON text; plain text is stored as a JSON string). `ayarYaz` rejects a value over 20000 characters (`deger_buyuk`) and a known key with the wrong shape (`deger_gecersiz`); an unknown key is accepted as it is. Known-key regexes in `src/oturum/baglanti.ts:95` `BILINEN_AYAR`: `^(otomatikKilit|driveYerleri|ofisTalimati|uslupOrnekleri|sabahOzeti|sureHatirlatma|masrafCanliYaz|eslesmeReddedilen)$` and `^(sureKuralOnayi|buroProfili|takvimBuro)\.`. Shape validators: `sekilKontrol` in `src/alan/ayar/komut.ts` ~lines 40-50.

| Key | Value shape (validator in `sekilKontrol` unless noted) | Meaning / who writes | Reader found |
|---|---|---|---|
| `otomatikKilit` | number, exactly `5`, `15` or `60` | office-wide auto-lock minutes | validator only; I found no reader outside the settings validator (grep) |
| `driveYerleri` | object whose values are all strings (yer → Drive folder id). Allowed `yer` words in `driveYeriDegistir`: `müvekkil, dosya, sablon, emsal, tebligat, sohbet, dosyasiz` | where documents go; `driveYeriDegistir` merges one yer | `src/servis/belgeDrive.ts:22` |
| `sureKuralOnayi.<id>` | string `"evet"` or `"hayir"` | the lawyer's approval of a deadline rule `<id>`; written by `src/alan/sure/komut.ts:351` (rule id from `girdi.kuralId`) | `src/alan/sure/sorgular.ts:55`, `sure/komut.ts:77` (presence of the key = approved) |
| `ofisTalimati` | object `{ guncel: string, onceki: array }`; `onceki` items `{metin, kim, at}`, max 5 kept; text ≤ 8000 chars | office-wide model instruction text with history in one cell | `src/oturum/oturum.ts:432` |
| `uslupOrnekleri` | array; items written as `{tur, metin, kaynak?, kim, at}` | style examples (`uslupOrnegiEkle`; `kaynak` must be an existing dosya kayıt no) | no reader found |
| `buroProfili.<kod>` | object (`nesne`); written fields `tamAd, vekil, antet, logo` (logo must look like a Drive id `^[\w-]{6,}$`) | per-büro letterhead profile | `src/oturum/ayarVeri.ts:31` |
| `takvimBuro.<kod>` | string (calendar id) | büro's hearing calendar | no reader found (calendars are read from TAKVİMLER) |
| `sabahOzeti` | boolean | morning-summary draft switch (docs: default true) | validator only |
| `sureHatirlatma` | boolean | 3-day reminder draft switch (docs: default true) | validator only |
| `masrafCanliYaz` | boolean | enables writing the live ledger (`2026-MASRAF DEFTERİ`) (docs: default false) | `src/oturum/komutlar.ts:199` (`=== true`) |
| `resmiTablo.<ad>` | object `{v:1, satirlar, elle, gecmis}` (JSON.stringify in `src/alan/hukuk/tablolar.ts:163`); `<ad>` from `RESMI_TABLOLAR` (e.g. `yasal-faiz`, `ticari-avans`, `ttk-1530`, `aaut`, `arabuluculuk`, `bilirkisi`, `gecikme-zammi`, `infaz`, `kidem-tavani`, `asgari-ucret`) | office-edited official rate/fee tables | `src/alan/hukuk/tablolar.ts:56` — NOT in `BILINEN_AYAR` and NOT in `sekilKontrol` (see section 8) |

E-POSTA tab keys (a second small key/value tab, not AYARLAR): `ofis gmail adresi` (value = address).

---

## 5. Relations

Types `bag:<prefix>` are kayıt nos of another kind; a number the program does not know is "unparsable" (inbox item). Prefix key: D = dosya (DAVALAR/İCRA/SORUŞTURMA/ARABULUCULUK), M = müvekkil, E = duruşma or süre (shared series), T = tebligat or tahsilat (shared series), A = anlaşma.

| From (kind · field) | Type | Points at | Notes |
|---|---|---|---|
| DAVALAR/İCRA/SORUŞTURMA/ARABULUCULUK · `muvekkilNo` | bag:M | MÜVEKKİLLER | main client first, extras joined `; ` (docs). The label column `muvekkil` (MÜVEKKİL) is plain text, not a key |
| DAVALAR · `onceki` (ÖNCEKİ DOSYA) | bag:D | another dosya | |
| İCRA · `bagli` (BAĞLI DAVA) | bag:D | dosya | |
| SORUŞTURMA · `bagliDava`, ARABULUCULUK · `bagliDava` (BAĞLI DAVA) | bag:D | dosya | |
| DAVALAR · `bagli` (BAĞLI DOSYA) | metin (free text, not a link) | — | contrast with İCRA `bagli` |
| MÜVEKKİLLER · `farkliKisiler` | bag:M | other müvekkil rows | "different persons" (same-name warning) |
| DURUŞMALAR/BİTEN · `dosya` (DOSYA KCD NO) | bag:D | dosya | program-written |
| DURUŞMALAR/BİTEN · `onceki` (ÖNCEKİ DURUŞMA) | bag:E | duruşma | |
| GÖREVLER · `dosyaNo` (DOSYA NO) | bag:D | dosya | `dosya` (DOSYA) and `muvekkilNo` are `turetilmis` (derived from dosyaNo) |
| NOTLAR · `kayit` (KAYIT) | bag:D | dosya | `kayitAdi` derived |
| SÜRELER · `dosyaNo` | bag:D | dosya | `dosya` derived |
| SÜRELER · `kaynak` (KAYNAK) | bag:T | tebligat | the tebligat the süre was calculated from |
| TEBLİGAT · `dosyaNo` | bag:D | dosya | |
| TEBLİGAT · `sureKayit` (SÜRE KAYIT NO) | bag:E | süre (E series) | |
| ÖZET · `dosyaNo` | bag:D | dosya (`OZ-<dosya no>`) | |
| EMSALLER · `dosyaNo` | bag:D | dosya | |
| BELGE_KAYITLARI · `dosyaNo` | bag:D | dosya | |
| YAZIŞMALAR · `muvekkilNo` | bag:M | müvekkil | |
| YAZIŞMALAR · `dosyaNo` | bag:D | dosya | |
| ETKİNLİK · `kayit` (KAYIT) | kayitNo | any record (the one the line is about) | |
| TAHSILAT · `muvekkilNo` | bag:M | müvekkil | `muvekkil` is a text label |
| TAHSILAT · `dosyaNo` | bag:D | dosya | |
| TAHSILAT · `anlasma` (ANLAŞMA NO) | bag:A | anlaşma | with `taksit` (TAKSİT NO, sayi) |
| ANLASMA · `muvekkilNo` / `dosyaNo` | bag:M / bag:D | müvekkil / dosya | |
| TAKSITLER · `anlasma` (ANLAŞMA NO) + `taksit` (TAKSİT NO) | bag:A + sayi | anlaşma (composite key, no own kayıt no) | |
| TAKSITLER · `tahsilat` (TAHSİLAT NO) | bag:T | tahsilat | |
| MASRAF_DEFTERI · `muvekkilNo` | bag:M | müvekkil | `muvekkil` text label |
| MASRAF_DEFTERI · `dosyaNo` | bag:D | dosya | `kaynakSekme` / `kaynakSatir` = where the line came from in an old per-client tab |
| SEKMELER · `muvekkil` (MÜVEKKİL NO) | bag:M | müvekkil | old masraf client tabs |
| MUTABAKAT · `muvekkilNo`, BAKIYE · `muvekkilNo` | metin (MUTABAKAT) / bag:M (BAKIYE) | müvekkil | |
| SİLİNENLER · `kayit` | kayitNo | a retired record of any kind | a number here is never issued again |
| any tab · `sorumlu`, `kim`, `atayan`, `katilan`, … | secim / metin | EKİP KISA AD | by short name, not a kayıt no |
| Büro codes | `buro` (coklu) in dosya/müvekkil tabs; EKİP.buro; KLASÖRLER/TAKVİMLER.buro | BÜROLAR KOD | `coklu` = codes joined with `+` (docs) |
| TABLOLAR/SEKMELER/KLASÖRLER/TAKVİMLER | — | Drive file id / numeric sheet id / folder id / calendar id | bindings, not kayıt nos |
| DURUŞMALAR · `takvim` (TAKVİM KİMLİĞİ) | metin | Google Calendar event id | |
| dosya/müvekkil · `drive`, `ayhKlasoru`, `buroKlasoru` | metin | Drive folder id/link | |
| Derived counts | MUVEKKILLER `derdest` / `toplam` | counted from dosya rows (open statuses Derdest, İstinaf, Yargıtay, Karara çıktı; ARABULUCU-role mediations excluded) | `turetilmis` |

---

## 6. Numbering

Numbers are formatted `<PREFIX>-<n padded to ≥4 digits>` plus, for tagged kinds, `-<tag>` (`D-0118`, `M-0118`, `E-0508-k2`). Canonicalisation and matching: `src/cekirdek/kayit.ts` (`kayitNoDuzelt`, `kayitAnahtari`; format regex `^([A-Za-z]{1,2})-(\d+)(?:-([A-Za-z0-9]{3}))?$`; older numbers of other shapes are only trimmed, never renumbered).

How the next number is produced today (all read-the-sheet "max + 1", no counter is stored):
- **D** (dosya): `sonrakiNo("D", depo)` in `src/alan/dosya/depo.ts:171`; used by `src/alan/dosya/komut.ts:95`. 1 + max of {NUMARALAR `D` ceiling (`tavan.D`), all rows of the four dosya tabs, retired dosya numbers (`depo.emekli.dosya`, from the SİLİNENLER tabs)}.
- **M** (müvekkil): same function with `"M"` (`src/alan/muvekkil/komut.ts:50`), over MÜVEKKİLLER + retired müvekkil numbers + NUMARALAR `M`.
- **E** (duruşma): `src/alan/durusma/ortak.ts:39-44`: `E-NNNN-<cihazEki>` from max E number in any hearing tab, retired numbers, and `tavan.E`.
- **E / T** (süre / tebligat): `siradaki(depo, "E"|"T")` in `src/alan/sure/komut.ts:~98-104`: max over `depo.numaralar` (taken numbers), süre and tebligat rows, floor `tavanE`/`tavanT` (from NUMARALAR `E`/`T`, built in `src/oturum/sureDepo.ts:99-100`); `-<depo.cihaz>` tag.
- **G, N, H…** (görev, not, etkinlik): `siradakiNo(store, onek)` in `src/alan/kayit/kural.ts:~100-120`: max of görev, not, etkinlik, yazışma rows, retired (`emekli`), reserved (`ayrilmis`) and `store.tavan[prefix]` (= whole NUMARALAR map, `src/oturum/kayitDepo.ts:78`) for that prefix AND that device tag.
- **YZ, EM, HT** (yazışma, emsal, hata): `sonrakiSeri` in `src/alan/kayit/kayitlar.ts:12`: tab rows + `seriTavan[prefix]`, tag = `ctx.depo.cihazEki`. `OZ-<dosya kayıt no>` is built directly (`kayitlar.ts:79`). `seriTavan` is filled in `src/oturum/komutlar.ts:306`: `BK, X, YZ, T, A, EM, HT` from NUMARALAR, `OZ: 0`; `tavan` there = `{D, M, E}`.
- **H** (ETKİNLİK line): `etkinlikAdimi` in `src/oturum/etkinlik.ts:31-33`: `H-NNNN-<cihazEki>` = max(NUMARALAR `H`, existing `H-n` rows) + 1.
- **BK, X, A, T (tahsilat)**: ceilings are fed through `seriTavan` (`komutlar.ts:306`); I did not trace an issuer for X, A or tahsilat T (the schema comments say Gelir and Masraf have "No writer").
- Where counters live: only the connection file tab **NUMARALAR** (`TÜR`, `TAVAN`) holds a number, as a hand-maintained FLOOR; the program reads it at every connect and never writes it (`src/oturum/baglanti.ts:239-245`; docs genel.md §2.3). There is no counter row anywhere else. Uniqueness comes from re-reading, the SİLİNENLER retired set (never reissued), and the cell-checked write (`cakisma`): `numaraCakismasi` (`src/oturum/komutlar.ts:329`) detects "that number is already taken" so the command can be re-planned with a new number.
- Device tag: `cihazEki(id)` in `src/oturum/oturum.ts:220` = last 2 alphanumeric characters of the device id (`c-ab12cd34` → `34`), fallback `k1`. Device id = `kcd2:cihazId` (section 7).
- Docs' intended behaviour not in code: M and D under a "file lease" (`docs/sozlesme/genel.md` §2.2); not found in code.

Prefix table from `docs/sozlesme/genel.md` §2.1 (no equivalent table in `src/`): M, D (no tag); E (duruşma+süre), G (görev), N (not), T (tebligat+tahsilat), A (anlaşma), X (masraf line), EM, BK, YZ, HT (tagged); KR (karar, dropped); `OZ-<dosya no>` (özet); `H-` (etkinlik).

---

## 7. Things kept outside the sheets today

Two layers: **browser storage** (`localStorage`, every key prefixed `kcd2:`, any call may throw → caught everywhere) and the **app database** (`Depo` plug, `src/google/depo.ts`; adapters: browser storage (`depoTarayici`), Claude artifact db (`depoUygulamaDb`); the production host in `src/oturum/uretim.ts` builds `depo = depoTarayici(localStorage)`; per `docs/MIMARI.md` §8 shared items are namespaced by device id via `cihazDeposu`: collection `<device>~<collection>`). No copy of office records is stored.

| Key / path | Where | What it holds | Written at |
|---|---|---|---|
| `kcd2:baglanti` (Depo path `baglanti`) | localStorage via Depo | pointer `{id, kurulumNo, etkinAt}` (connection file Drive id, `K-<uuid>` of this copy, last time ETKİN was read as itself) | `src/oturum/isaretci.ts` (`ISARETCI`) |
| `kcd2:profil` (Depo path `profil`) | localStorage via Depo | chosen profile `{eposta, kisa}` | `isaretci.ts:41` |
| `kcd2:modelSecimi` | via Depo `k.depo` | this person's model + effort choice `{model, efor, anahtar?}` | `src/oturum/oturum.ts:463` |
| `kcd2:cihazlar/<cihaz>` | via Depo | device presence `{kim, sayac, saat}` (heartbeat, shared-quota share) | `oturum.ts:562`; list at 563 |
| `bekleyenler/<komutId>` (collection) | via `cihazDeposu` | the waiting list of edits not yet written to the sheet (BekleyenOge: id, cihaz, kim, at, plan, durum, neden, cakismalar, deneme, sonraki, oncekiOturum) | `src/oturum/bekleyen.ts:35,239-274` |
| `kcd2:cihazId` | localStorage | this device's id `c-<8 random chars>` | `src/oturum/uretim.ts:14-17` |
| `kcd2:tercihler` | localStorage | device preferences `{tema (acik|koyu|sistem), kilit (1-240 min), sayfa (ben|buro|asistan|baglanti), saglayici (name), giris (sor|agentsiz|anahtar|claude|deneme), kisi (e-mail)}` | `src/ui/ekranlar/ayarlar/tercih.ts:43` |
| `kcd2:profiller` | localStorage | list of local profiles `{id (e-mail), sifre, apiler: [{saglayici, anahtar, hat (ofis|deneme)}]}` (the stand-in for KCD HESAPLAR; contains passwords and API keys in plain text) | `tercih.ts:45,169` |
| `kcd2:yz` | localStorage | a single API key string (trimmed) for the model | `tercih.ts:44,239` |
| `kcd2:ictihat` | localStorage | case-law search setting `{adres, anahtar}` | `src/ui/ekranlar/hukuk/Ictihat.tsx:7` |
| `kcd2:ray` | localStorage | sidebar rail `"dar"` / `"genis"` | `src/ui/app/Kabuk.tsx:41,153` |
| `kcd2:bellekGun` | localStorage | ISO day the in-memory drafts were last cleaned (drop old chats/drafts >30 days) | `Kabuk.tsx:118-124` |
| `kcd2:pencere:<title>` | localStorage | size of a resizable window `{en, boy}` | `src/ui/ds/Pencere.tsx:3,36` |
| `kcd2:dosyaGorunum` | localStorage | dosya list view `satir` / `kart` / `pano` | `src/ui/ekranlar/dosya/DosyaListesi.tsx:26-39` |
| `kcd2:bugunFiltre` | localStorage | Bugün screen filter `benim` / `herkes` | `src/ui/ekranlar/bugun/Bugun.tsx:32,97` |
| `kcd2:sahte:yazHatasi`, `kcd2:sahte:elle` | localStorage | test-only switches of the fake source (`src/oturum/sahteKaynak.ts`) | dev/test |
| Google OAuth token store (`JetonDeposu`) | `src/google/oauth.ts` (interface; adapter implementations not traced) | access + refresh token | — (the production page via the relay holds the Google access on the server; I did not trace where the token store is implemented) |
| In memory only | — | chats, unsaved petition drafts, OCR text, gelir waiting rows (`CihazBellek` in `src/servis/ofisKopya.ts`), read cache of the sheets (`Magaza`) | lost on refresh |

`src/servis/ofisKopya.ts:depoAnahtari` normalises any key to `kcd2:<name>`.

---

## 8. Unclear or inconsistent

1. **Schema lacks "required" and choice lists.** Only `docs/sozlesme` has them (and the `secim` types in TS carry no values), so a DB design must take them from the docs or the command validators. Closed lists live in prose in the Notes cells; the parsed doc notes in section 2 are truncated.
2. **Field typed several ways under one key / name.** `kaynak`: `secim` (DAVALAR, İCRA, SORUŞTURMA, ARABULUCULUK, MUVEKKILLER, DURUSMA, GOREV, SURELER has `sureKaynagi` as secim), `bag:T` (SURELER `kaynak`), `metin` (TEBLIGAT). `bagli`: `metin` (DAVALAR, "BAĞLI DOSYA") vs `bag:D` (İCRA, "BAĞLI DAVA"). `sonraki`: `turetilmis` (DAVALAR, ARABULUCULUK) vs `metin` (İCRA, heading MEKTUP TESLİM TARİHİ / TESLİM ALAN). `asama`: `metin` (DAVALAR, İCRA), `secim` (SORUŞTURMA, ARABULUCULUK). `konu`: `metin` vs `secim` (ARABULUCULUK UYUŞMAZLIK TÜRÜ). `sifat` secim. `sorumlu`: `metin` in the four dosya tabs, `secim` in müvekkil, görev, süre, tahsilat, anlaşma, masraf (all mean an EKİP KISA AD). `kayit` field key is `kayit` in most kinds but `no` in NOTLAR and ETKİNLİK. `tur` (TÜR): `secim` in MUVEKKIL/ANLASMA, `metin` elsewhere.
3. **Doc type vs TS type mismatches** exist for a number of rows: shown as `[doc type: …]` in section 2.
4. **Kayıt-no heading**: schema hard-codes `KCD NO` (alias `KAYIT NO`), docs say `<ana büro kodu> NO` (and ARABULUCULUK `esas` lists `BÜRO NO` as a second heading of the NUMBER column, which would collide when the main büro code is BÜRO). MUVEKKIL kayıt aliases include `MÜVEKKİL NO`.
5. **Device tag length.** Code tag = last 2 characters of the device id (`E-0501-k2`, fallback `k1`; `src/oturum/oturum.ts:220`). `KAYIT_BICIM` in `src/cekirdek/kayit.ts` and the docs (`k7z`, `h6o`) expect a 3-character tag (letter + 2 base-36). A 2-char tag does not match the tag group of `KAYIT_BICIM` (the number is then only trimmed, not canonicalised).
6. **ETKİNLİK numbering.** Code writes `H-NNNN-<2-char tag>` using NUMARALAR `H`; docs say `H-<12 base-36 content hash>`.
7. **Docs say M and D numbers are taken "under the file's lease"**; code only does max+1 plus a post-write conflict check (`numaraCakismasi`). No lease code found.
8. **`resmiTablo.<ad>` AYARLAR keys** are written by `src/alan/hukuk/tablolar.ts` but are not in `BILINEN_AYAR` (so every one raises a `taninmayan_ayar` inbox item) nor in `sekilKontrol`; docs `ayar.md` §5 does not list them either (docs `uygulama-kayitlari.md` does mention `resmiTablo.<ad>`).
9. **Settings without a found reader**: `otomatikKilit`, `sabahOzeti`, `sureHatirlatma`, `takvimBuro.<kod>`, `uslupOrnekleri` appear only in the validator/known-key list; the auto-lock the UI uses is the device preference `kcd2:tercihler.kilit` (default 15), not the office setting. (grep only; a UI reader through a generic `ayarlar` map would not show up.)
10. **Tabs read by the code but defined outside `TUR_TANIMI`**: the nine connection tabs other than AYARLAR/EKİP (read by `baglantiCoz` with `*_SUTUN`, a different structure `Sutun` rather than `AlanBaslik`); year grids `AY_TABLOSU` (a title-bound kind, no record schema); MUVEKKIL_BAKIYELERI / EKSTRESI / MUTABAKAT (in `MASRAF_YARDIMCI`, schemas exist in `masraf.ts` but not in `TUR_TANIMI`); HESAPLAR / ANAHTARLAR (schemas in `hesap.ts`, separate workbook).
11. **KARARLAR tab** exists in the real uygulama-kayıtları file with columns (KCD NO, ANAHTAR, TÜR, KARAR, PARMAK İZİ, HEDEF, KİM, TARİH, AYRINTI) per `docs/MIMARI.md` §1, but there is no schema for it; docs say "dropped" (K-082) and the old program still writes it.
12. **Tab binding.** Docs say EMSALLER, BELGE KAYITLARI, YAZIŞMALAR, HATALAR, TAKSİTLER are bound by the `kcd-sekme` mark rather than listed in SEKMELER; the read path (`dosyaOku`) binds only through SEKMELER (and by title for gelir). `kcd-sekme` is used by the format-step run (`src/veri/duzen.ts`) but I did not find it used at read time. Masraf's `kcd-masraf` tab marks likewise not used in the read path I traced.
13. **Gelir/Masraf/TAKSİTLER are read-only in code** ("No writer" comments in `gelir.ts`, `masraf.ts`; `TAKSIT` "program does not write it yet"), yet the schemas mark many fields `ikisi` (both). The `yazar` words describe the contract, not what code currently writes.
14. **AYAR_ALAN / EKIP_ALAN as records**: every field is `metin` except the key (`kayitNo`), so `aktif`, `pin`, `deger` have no stronger type as records (the Sutun table types them evetHayir / json).
15. **Multi-value cells typed as a single link**: `muvekkilNo` (`bag:M`), `bagli`/`bagliDava` (`bag:D`), `farkliKisiler` (`bag:M`) hold lists joined with `; ` per the docs; `buro` (`coklu`) joined with `+`; `sekme.muvekkil` is split on whitespace/`;`/`,`. A DB needs array fields for these.
16. **Duplicate-prone shared series**: E is shared by duruşma and süre, T by tebligat and tahsilat (two files), so a "kind → counter" model needs a series dimension.
17. Gelir year grids: `GELIR_YIL_SEKME = ["2024","2025","2026"]` is hard-coded; the real tabs are found by title regex `/^\d{4}$/`.
