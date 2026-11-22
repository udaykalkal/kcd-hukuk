# Kayıtlar — görev (and toplantı), not, yazışma, özet, emsal, etkinlik, hatalar

Product spec, task 0.2. Code home: `alan/kayitlar/` (planners, queries, the ETKİNLİK line builder) and the screens that
show these rows (Bugün, Dosya page İş and Geçmiş tabs, Takvim, Ayarlar › Denetim kaydı, Destek). Conventions:
`oturum.md` §0.

**Tabs and headings** (the app-records file; `old: src/app/136-tablo-kayitlar.js:642-992`,
`old: src/app/163-motor-sekme.js:24-63`; `docs/sozlesme/` is authoritative once written). The kayıt-no column is "<büro>
NO" (K-072), written `KCD NO`.

- `GOREVLER`: DURUM (Açık · Tamamlandı · İptal) · SON TARİH · SAAT · GÖREV · DOSYA (derived label) · DOSYA NO · MÜVEKKİL NO
  (derived) · SORUMLU · ATAYAN · OLUŞTURMA · TAMAMLANMA · KAYNAK · NOT · BİTİŞ · TÜR · BELGE · AYRINTI · SON GÜNCELLEME.
- `NOTLAR` (heading in row 2): TARİH · KİM · KAYIT (D- or M-) · KAYIT ADI (derived) · NOT · TÜR · AYRINTI · SON GÜNCELLEME.
- `ÖZET`: DOSYA NO · DOSYA (derived) · ÖZET · DÜZENLEYEN · TARİH · AYRINTI · SON GÜNCELLEME.
- `ETKİNLİK`: TARİH-SAAT · KİM · CİHAZ · KAYIT · OLAY (app-owned; one tab for all years, K-079, Q-34).
- `EMSALLER`: DOSYA NO · KÜNYE · BAĞLANTI · LEHE / ALEYHE · NOT · SON GÜNCELLEME.
- `YAZIŞMALAR`: TARİH · MÜVEKKİL NO · DOSYA NO · KANAL · KONU · KİM · YÖN (Giden · Gelen) · SON GÜNCELLEME.
- `HATALAR`: TARİH-SAAT · CİHAZ · SÜRÜM · YER · HATA.

## 1. Purpose and surfaces

The office's working records that are not a dosya, a hearing or money:

- **Görev**: Bugün's Görevler card, the Dosya page's Sıradaki and İş tab, the Yeni görev sheet; a görev of type
  "Dilekçe" carries "Dilekçeyi yaz" as its next step (K-162). Calendar events follow by the reconciler (K-221).
- **Toplantı**: a meeting (also of an arabuluculuk dosya) is a GÖREVLER row of TÜR "Toplantı" with its Calendar event;
  there is no separate toplantı record; ARABULUCULUK · TOPLANTI TARİHLERİ is derived from those rows (K-310, K-019).
- **Not**: "Not ekle" and "Müvekkil aradı" on the Dosya page, Notlar card on the Müvekkil page (K-162).
- **Yazışma**: "Yazışma ekle" in Geçmiş and the row written after "Müvekkile yaz"; the text stays in Gmail (K-163,
  K-228).
- **Özet**: "Özet olarak kaydet" on an Agent Rapor (Q-25): one özet per dosya.
- **Emsal**: "Emsal kararlar" on the Dosya page; added from the içtihat reader, removed with "Çıkar" (K-208, K-214).
- **Etkinlik**: one line per command (K-079); read by the Geçmiş tab and Ayarlar › Denetim kaydı (K-080).
- **Hatalar**: errors from any device, no client data (K-081); read by Destek › tanılama.

## 2. User jobs

1. Note a task with a day and hour, for me or a colleague, on a dosya or without one; tick it off; correct or delete it.
2. Record a meeting so it is in the calendar and on the arabuluculuk dosya.
3. Write down what a client said on the phone, and optionally make a "call back" task in the same step.
4. Record that I wrote to (or heard from) the client, so the dosya shows "Son bildirim".
5. Keep the dosya's summary and the decisions I want to cite.
6. See who changed what, when (Geçmiş, Denetim kaydı), with no amounts anywhere.

## 3. Commands

Every command passes the shared guard (`oturum.md` §3.0) and gets the stamps and one ETKİNLİK line (§3.11). Fixed
store for the examples: `D-0118 dava M-0007 Derdest SORUMLU AY` · `D-0132 arabuluculuk M-0007 Derdest` · `D-0120 icra
Kapandı` · `M-0007 "Kurgu Ltd"` · `M-0009 "Örnek Yapı"` · `G-0040-k2 açık "Bilirkişi raporunu oku" D-0118 son
2026-11-24` · `G-0041-k2 Tamamlandı`.

### 3.1 `gorevEkle`

- **Input:** `{komutId, is: string, dosya?: KayitNo, sorumlu?: string, son?: Tarih, saat?: string, bitis?: Tarih, tur?:
  string, belge?: string, not?: string}`.
- **Validation:** `is` → `zorunlu_alan`; `dosya` exists → `kayit_yok` [dosya]; dates → `gecersiz_tarih`; `saat` SS:DD →
  `gecersiz_saat`; `saat` without `son` → `zorunlu_alan` [son]; `bitis` before `son` → `gecersiz_tarih` [bitis];
  `sorumlu` an active EKİP KISA AD → `gecersiz_secim` [sorumlu]; `tur` "Toplantı" → `toplanti_komutu` (use
  `toplantiEkle`); an 11-digit number in any text → `tc_kimlik_yasak`.
- **Plan:** `ekle GOREVLER G-NNNN-k7 {KCD NO, DURUM: Açık, SON TARİH, SAAT, GÖREV, DOSYA: <label>, DOSYA NO, MÜVEKKİL NO:
  <dosya's>, SORUMLU (default kim), ATAYAN: kim, OLUŞTURMA: today, KAYNAK: "uygulama", NOT, BİTİŞ, TÜR, BELGE}`.
- **kirli:** the new row when `son` is given (the reconciler makes its Calendar entry). **Undo:** `sil` the row
  (silinenler); kirli again → the marked event goes.
- **Sources:** K-162, K-221; `old: src/app/170-motor-eylem.js:1879-1948`.

| Given | Input | Expected |
|---|---|---|
| fixed store, highest G for k7 = G-0012-k7 | is "Cevap dilekçesi", dosya D-0118, son 2026-11-30, saat 10:00, tur "Dilekçe" | `ekle GOREVLER G-0013-k7 {KCD NO: G-0013-k7, DURUM: Açık, SON TARİH: 2026-11-30, SAAT: 10:00, GÖREV: "Cevap dilekçesi", DOSYA: <D-0118 label>, DOSYA NO: D-0118, MÜVEKKİL NO: M-0007, SORUMLU: AY, ATAYAN: AY, OLUŞTURMA: 2026-11-23, KAYNAK: uygulama, TÜR: Dilekçe}`; kirli GOREVLER[G-0013-k7] |
| fixed store | is "Kırtasiye al" (no dosya, no date) | `ekle GOREVLER G-0013-k7 {… DOSYA NO: ∅, SON TARİH: ∅ …}`; no kirli |
| — | is "" | Red `zorunlu_alan` [is] |
| — | dosya D-0999 | Red `kayit_yok` [dosya] |
| — | son "2026-11-31" | Red `gecersiz_tarih` [son] |
| — | son 2026-11-30, saat "25:00" | Red `gecersiz_saat` [saat] |
| — | saat "10:00", no son | Red `zorunlu_alan` [son] |
| — | son 2026-11-30, bitis 2026-11-29 | Red `gecersiz_tarih` [bitis] |
| — | sorumlu "ZZ" | Red `gecersiz_secim` [sorumlu] |
| — | tur "Toplantı" | Red `toplanti_komutu` |
| — | not "TC 12345678901" | Red `tc_kimlik_yasak` [not] |
| (edge) D-0120 Kapandı | dosya D-0120, is "Arşive kaldır" | allowed (a closed dosya may get a görev) |

### 3.2 `gorevDuzenle`

- **Input:** `{komutId, gorev: KayitNo, alanlar: Partial<{is, dosya, sorumlu, son, saat, bitis, tur, belge, not}>}`.
- **Validation:** `kayit_yok`; a key outside the list (durum, tamamlanma, atayan, olusturma) → `alan_salt_okunur`
  (DURUM moves by `gorevTamamla` / undo); the merged görev passes §3.1's checks; nothing differs → `degisiklik_yok`.
- **Plan:** only the changed cells; `dosya` also rewrites DOSYA and MÜVEKKİL NO (derived).
- **kirli:** the row (the event follows the new date / title). **Undo:** normal.
- **Sources:** EKRAN-GOREVLERI "NO ACTION YET" list (closed by the old engine pass 3);
  `old: src/app/170-motor-eylem.js:3453-3495`.

| Given | Input | Expected |
|---|---|---|
| fixed store | G-0040-k2, {son: 2026-11-26} | `yaz GOREVLER[G-0040-k2] SON TARİH: 2026-11-24 → 2026-11-26`; kirli |
| fixed store | G-0040-k2, {dosya: D-0132} | `yaz … DOSYA NO: D-0118 → D-0132, DOSYA: → <D-0132 label>`; MÜVEKKİL NO unchanged (same müvekkil) |
| fixed store | G-0040-k2, {durum: "İptal"} | Red `alan_salt_okunur` [durum] |
| fixed store | G-0040-k2, {is: ""} | Red `zorunlu_alan` [is] |
| fixed store | G-0040-k2, {son: 2026-11-24} | Red `degisiklik_yok` |
| fixed store | G-0040-k2, {saat: "9.30"} | Red `gecersiz_saat` [saat] |
| — | G-0999-k2 | Red `kayit_yok` |
| (edge) G-0041-k2 Tamamlandı | G-0041-k2, {not: "x"} | allowed; kirli (the "Tamamlandı · …" event keeps its title) |

### 3.3 `gorevTamamla`

- **Input:** `{komutId, gorev}`. **Validation:** `kayit_yok`; DURUM Tamamlandı or İptal → `zaten_tamam`.
- **Plan:** `yaz GOREVLER[g] DURUM: Açık → Tamamlandı, TAMAMLANMA: ∅ → today`.
- **kirli:** the row (the event is kept and re-titled "Tamamlandı · …", K-223). **Undo:** normal (Bugün's checkbox toast).
- **Sources:** K-223; `old: src/app/170-motor-eylem.js:1950-1972`.

| Given | Input | Expected |
|---|---|---|
| fixed store | G-0040-k2 | `yaz GOREVLER[G-0040-k2] DURUM: Açık → Tamamlandı, TAMAMLANMA: ∅ → 2026-11-23`; kirli |
| fixed store | G-0041-k2 | Red `zaten_tamam` |
| — | G-0999-k2 | Red `kayit_yok` |
| (edge) G-0042-k2 Açık with TAMAMLANMA "2026-10-01" typed by hand | G-0042-k2 | `TAMAMLANMA: 2026-10-01 → 2026-11-23` (the `once` is what was read) |

### 3.4 `gorevSil`

- **Input:** `{komutId, gorev, neden}`. **Validation:** `kayit_yok`; `zorunlu_alan` [neden].
- **Plan:** `sil GOREVLER[g] (silinenler, NEDEN neden)` (K-077). **kirli:** the row → the reconciler deletes only an
  event carrying the app's marker (K-223). **Undo:** normal (row back, event recreated).
- **Sources:** K-077, K-223; `old: src/app/170-motor-eylem.js:3497-3528`.

| Given | Input | Expected |
|---|---|---|
| fixed store | G-0040-k2, "Gerek kalmadı" | `sil GOREVLER[G-0040-k2] (silinenler, NEDEN "Gerek kalmadı")`; kirli |
| fixed store | G-0040-k2, "" | Red `zorunlu_alan` [neden] |
| — | G-0999-k2, "x" | Red `kayit_yok` |
| (edge) G-0041-k2 Tamamlandı | G-0041-k2, "Yanlış" | allowed; kirli |

### 3.5 `toplantiEkle` — a meeting is a görev of TÜR "Toplantı"

- **Input:** `{komutId, baslik: string, tarih: Tarih, saat: string, dosya?: KayitNo, sorumlu?: string, katilanlar?:
  string[], not?: string, takvimKimligi?: string}` — `takvimKimligi` when the meeting comes from the inbox
  `takvim-yeni` (an existing event).
- **Validation:** `baslik`, `tarih`, `saat` → `zorunlu_alan`; `gecersiz_tarih`, `gecersiz_saat`; `dosya` exists →
  `kayit_yok`; `katilanlar` active EKİP KISA ADs → `gecersiz_secim` [katilanlar]; `tc_kimlik_yasak`.
- **Plan:** `ekle GOREVLER G-NNNN-k7 {DURUM: Açık, TÜR: "Toplantı", GÖREV: baslik, SON TARİH: tarih, SAAT: saat, DOSYA
  NO, DOSYA, MÜVEKKİL NO, SORUMLU, ATAYAN, OLUŞTURMA, KAYNAK: "uygulama" (or "Google Takvim" with takvimKimligi), NOT,
  TAKVİM KİMLİĞİ: takvimKimligi}`; for an arabuluculuk dosya also `yaz ARABULUCULUK[d] TOPLANTI TARİHLERİ` (derived:
  "sonraki GG.AA.YYYY SS:DD · N toplantı yapıldı").
- **kirli:** the görev row (the reconciler creates the event, or with `takvimKimligi` finds it and adds the marker; guests
  = EKİP e-mails of `katilanlar`, invitations never re-sent, K-225, Q-20).
- **Undo:** `sil` the row + the derived cell back. **Sources:** K-310, K-019, K-221, K-225.

| Given | Input | Expected |
|---|---|---|
| fixed store, D-0132 TOPLANTI TARİHLERİ ∅ | baslik "1. oturum", tarih 2026-12-03, saat 14:00, dosya D-0132 | `ekle GOREVLER G-0013-k7 {DURUM: Açık, TÜR: Toplantı, GÖREV: "1. oturum", SON TARİH: 2026-12-03, SAAT: 14:00, DOSYA NO: D-0132, MÜVEKKİL NO: M-0007, SORUMLU: AY, …}`; `yaz ARABULUCULUK[D-0132] TOPLANTI TARİHLERİ: ∅ → "sonraki 03.12.2026 14:00"`; kirli GOREVLER[G-0013-k7] |
| fixed store | baslik "Ofis toplantısı", tarih 2026-11-25, saat 09:00 (no dosya) | `ekle GOREVLER G-0013-k7 {TÜR: Toplantı, DOSYA NO: ∅ …}`; kirli |
| — | saat missing | Red `zorunlu_alan` [saat] |
| — | tarih "03.12.2026" | Red `gecersiz_tarih` [tarih] |
| — | saat "14" | Red `gecersiz_saat` [saat] |
| — | dosya D-0999 | Red `kayit_yok` [dosya] |
| — | katilanlar ["ZZ"] | Red `gecersiz_secim` [katilanlar] |
| — | not "… 12345678901" | Red `tc_kimlik_yasak` [not] |
| (edge) inbox `takvim-yeni` event ev-77 | baslik "Müvekkil görüşmesi", tarih 2026-11-23, saat 16:00, dosya D-0118, takvimKimligi "ev-77" | `ekle GOREVLER … {KAYNAK: "Google Takvim", TAKVİM KİMLİĞİ: "ev-77"}`; kirli (no second event: found by its id) |

### 3.6 `notEkle` — Not ekle, Müvekkil aradı

- **Input:** `{komutId, dosya?: KayitNo, m?: KayitNo, metin: string, tur?: string, geriArama?: {son?: Tarih, sorumlu?:
  string}}` — `geriArama` is the "Geri arama görevi" tick of "Müvekkil aradı".
- **Validation:** exactly one of `dosya` / `m` → `tek_baglanti`; it exists → `kayit_yok`; `metin` → `zorunlu_alan`;
  `tc_kimlik_yasak`; `geriArama.son` → `gecersiz_tarih`.
- **Plan:** `ekle NOTLAR N-NNNN-k7 {TARİH: simdi, KİM: kim, KAYIT: dosya | m, KAYIT ADI: <label>, NOT: metin, TÜR: tur
  (default "not")}`; with `geriArama` also `ekle GOREVLER G-NNNN-k7 {GÖREV: "Müvekkili geri ara", DOSYA NO, SON TARİH,
  SORUMLU, KAYNAK: "Müvekkil aradı", TÜR: "Geri dönüş", …}` — one command, one undo.
- **kirli:** the görev row when it has a date. **Undo:** `sil` both rows.
- **Sources:** K-162, IC P22; `old: src/app/170-motor-eylem.js:1974-2009`.

| Given | Input | Expected |
|---|---|---|
| fixed store | dosya D-0118, metin "Karşı taraf sulh istiyor" | `ekle NOTLAR N-0005-k7 {TARİH: 2026-11-23 10:00, KİM: AY, KAYIT: D-0118, KAYIT ADI: <label>, NOT: "Karşı taraf sulh istiyor", TÜR: not}` |
| fixed store | m M-0007, metin "Aradı, rapor sordu", tur "Telefon", geriArama {son: 2026-11-24} | `ekle NOTLAR N-0005-k7 {KAYIT: M-0007, TÜR: Telefon …}`; `ekle GOREVLER G-0013-k7 {GÖREV: "Müvekkili geri ara", DOSYA NO: ∅, SON TARİH: 2026-11-24, TÜR: Geri dönüş, KAYNAK: Müvekkil aradı}`; kirli GOREVLER[G-0013-k7] |
| — | dosya D-0118 and m M-0007 | Red `tek_baglanti` |
| — | neither | Red `tek_baglanti` |
| — | dosya D-0999 | Red `kayit_yok` [dosya] |
| — | metin "  " | Red `zorunlu_alan` [metin] |
| — | metin "12345678901" | Red `tc_kimlik_yasak` [metin] |
| — | geriArama {son: "yarın"} | Red `gecersiz_tarih` [geriArama.son] |
| (edge) D-0120 Kapandı | dosya D-0120, metin "Arşivlendi" | allowed |

### 3.7 `yazismaKaydet` — Yazışma ekle, after "Müvekkile yaz"

- **Input:** `{komutId, m: KayitNo, konu: string, kanal: string, dosya?: KayitNo, tarih?: Tarih, yon?: "Giden" |
  "Gelen"}`.
- **Validation:** `m` exists → `kayit_yok` [m]; `konu`, `kanal` → `zorunlu_alan`; `dosya` exists → `kayit_yok`, belongs
  to `m` → `muvekkil_uyusmuyor`; `tarih` valid, not after today → `gecersiz_tarih`; `yon` → `gecersiz_secim`.
- **Plan:** `ekle YAZIŞMALAR YZ-NNNN-k7 {TARİH (default today), MÜVEKKİL NO, DOSYA NO, KANAL, KONU, KİM: kim, YÖN
  (default Giden)}`. The letter itself is never written (K-163); a Giden row becomes the dosya's "Son bildirim" and ends
  its `bildirilmedi` item (K-158).
- **kirli:** none (the Gmail draft is made by the screen through the gmail plug before this command, drafts only, K-228).
- **Undo:** `sil` the row. **Sources:** K-158, K-162, K-163, K-228; `old: src/app/170-motor-eylem.js:3022-3082`.

| Given | Input | Expected |
|---|---|---|
| fixed store | m M-0007, dosya D-0118, konu "Duruşma sonucu", kanal "E-posta" | `ekle YAZIŞMALAR YZ-0003-k7 {TARİH: 2026-11-23, MÜVEKKİL NO: M-0007, DOSYA NO: D-0118, KANAL: E-posta, KONU: "Duruşma sonucu", KİM: AY, YÖN: Giden}` |
| fixed store | m M-0007, konu "Belge gönderdi", kanal "E-posta", yon "Gelen" | `ekle … {YÖN: Gelen, DOSYA NO: ∅}` |
| — | m M-0099 | Red `kayit_yok` [m] |
| — | konu "" | Red `zorunlu_alan` [konu] |
| — | kanal "" | Red `zorunlu_alan` [kanal] |
| fixed store | m M-0009, dosya D-0118 | Red `muvekkil_uyusmuyor` |
| — | tarih 2026-11-24 | Red `gecersiz_tarih` [tarih] |
| — | yon "Çıkan" | Red `gecersiz_secim` [yon] |
| (edge) YAZIŞMALAR has no YÖN column yet | yon "Gelen" | guard Red `sutun_yok` [yon] p.adim "kayitlar.yazismaYon" (a Giden without `yon` is still written) |

### 3.8 `ozetKaydet` — "Özet olarak kaydet"

- **Input:** `{komutId, dosya, metin}`. **Validation:** `kayit_yok`; `zorunlu_alan` [metin]; over 2 000 characters →
  `cok_uzun`; `tc_kimlik_yasak`; same text as the stored özet → `degisiklik_yok`.
- **Plan:** no özet yet → `ekle ÖZET OZ-<dosya> {DOSYA NO, DOSYA, ÖZET, DÜZENLEYEN: kim, TARİH: simdi}`; else `yaz
  ÖZET[OZ-<dosya>] ÖZET: eski → yeni, DÜZENLEYEN, TARİH`. **Undo:** normal.
- **Sources:** Q-25, K-208 (the lawyer presses; nothing is saved by the Agent itself);
  `old: src/app/170-motor-eylem.js:2011-2050`.

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118, "Alacak davası; bilirkişi raporu bekleniyor." | `ekle ÖZET OZ-D-0118 {DOSYA NO: D-0118, ÖZET: "…", DÜZENLEYEN: AY, TARİH: 2026-11-23 10:00}` |
| OZ-D-0118 "eski" | D-0118, "yeni" | `yaz ÖZET[OZ-D-0118] ÖZET: eski → yeni, DÜZENLEYEN: SK → AY, TARİH: … → 2026-11-23 10:00` |
| OZ-D-0118 "aynı" | D-0118, "aynı" | Red `degisiklik_yok` |
| — | D-0118, "" | Red `zorunlu_alan` [metin] |
| — | D-0118, 2 001 characters | Red `cok_uzun` [metin] |
| — | D-0999 | Red `kayit_yok` |
| (edge) — | D-0118, exactly 2 000 characters | plan written |

### 3.9 `emsalEkle` — save a decision to the dosya

- **Input:** `{komutId, dosya, kunye, baglanti?, lehe?: "Lehe" | "Aleyhe", not?}`.
- **Validation:** `kayit_yok`; `zorunlu_alan` [kunye]; `lehe` → `gecersiz_secim`; `baglanti` an `https://` address →
  `gecersiz_baglanti`; same folded künye already on this dosya → `zaten_var`.
- **Plan:** `ekle EMSALLER EM-NNNN-k7 {DOSYA NO, KÜNYE, BAĞLANTI, LEHE / ALEYHE, NOT}`. **Undo:** `sil` the row.
- **Sources:** K-208, K-214; `old: src/app/170-motor-eylem.js:3084-3129`.

| Given | Input | Expected |
|---|---|---|
| fixed store | D-0118, kunye "Yargıtay 3. HD 2024/1 E. 2024/9 K.", lehe Lehe, baglanti "https://ornek.test/k/1" | `ekle EMSALLER EM-0002-k7 {DOSYA NO: D-0118, KÜNYE: "…", BAĞLANTI: "https://ornek.test/k/1", LEHE / ALEYHE: Lehe}` |
| — | kunye "" | Red `zorunlu_alan` [kunye] |
| — | lehe "Nötr" | Red `gecersiz_secim` [lehe] |
| — | baglanti "javascript:x" | Red `gecersiz_baglanti` |
| EM-0001-k2 same künye on D-0118 | same künye in lower case | Red `zaten_var` |
| — | D-0999 | Red `kayit_yok` |
| (edge) same künye on another dosya | D-0118 | allowed (per dosya) |

### 3.10 `emsalCikar` — Çıkar

- **Input:** `{komutId, emsal, neden?}`. **Validation:** `kayit_yok`. **Plan:** `sil EMSALLER[e] (silinenler, NEDEN neden
  or "Emsal çıkarıldı")` (K-077). **Undo:** normal.
- **Sources:** K-077; `old: src/app/170-motor-eylem.js:3669-3698`.

| Given | Input | Expected |
|---|---|---|
| EM-0001-k2 | EM-0001-k2 | `sil EMSALLER[EM-0001-k2] (silinenler, NEDEN "Emsal çıkarıldı")` |
| — | EM-0099-k2 | Red `kayit_yok` |
| (edge) EM-0001-k2 | EM-0001-k2, neden "Bozuldu" | NEDEN "Bozuldu" |

### 3.11 The ETKİNLİK line — `etkinlikSatiri(plan, store)` (shared builder, not a command)

- Appended to every plan by the command runner, so no command can forget it and none writes two (K-079, K-303).
- **Step:** `ekle ETKİNLİK H-NNNN-<cihaz> {TARİH-SAAT: plan.at, KİM: plan.kim, CİHAZ: store.cihaz, KAYIT: <main kayıt
  no>, OLAY: <text>}`.
- **OLAY text:** "<command's Turkish name> — <detail> · <kayıt no>". Detail = changed field names, and "eski → yeni" for
  plain text / date / choice fields, cut at 60 characters. NEVER an amount (`para` fields: name only), never a PIN,
  never a document's text (K-079, K-290). Confirmations are named ("mükerrer olduğu onaylandı", Q-17).
- A refused command writes nothing. A plan that is only an ETKİNLİK line (`tablodakiniKoru`, `bekleyenVazgec`) gets no
  second line. The HATALAR plan (§3.12) gets none.

| Given (plan) | Expected step |
|---|---|
| `dosyaAlanDuzenle` D-0118 KARŞI TARAF "Deneme Ltd" → "Deneme Ltd. Şti." | `ekle ETKİNLİK H-0101-k7 {TARİH-SAAT: 2026-11-23 10:00, KİM: AY, CİHAZ: k7, KAYIT: D-0118, OLAY: "Dosya alanı değişti — karşı taraf: “Deneme Ltd” → “Deneme Ltd. Şti.” · D-0118"}` |
| `dosyaAlanDuzenle` D-0118 DAVA DEĞERİ 0 → 15000000 | OLAY "Dosya alanı değişti — dava değeri · D-0118" (no amount) |
| `pinBelirle` AY | OLAY "PIN değişti · AY" |
| a 201-character KONU change | detail cut to 60 characters + "…" |
| (edge) `geriAl` of the first plan | its own line: "Geri alındı — Dosya alanı değişti · D-0118" (see K-01) |

### 3.12 `hataKaydet` — HATALAR row (planned by the session's error handler)

- **Input:** `{komutId, yer: string (module path), kod: HataKodu, surum: string}`.
- **Validation:** `kod` is a known snake_case ASCII code → `gecersiz_hata_kodu`; `yer` matches `^[a-z/._-]+$` (no
  free text, so no client data can enter, K-081) → `gecersiz_hata_kodu` [yer].
- **Plan:** `ekle HATALAR HT-NNNN-<cihaz> {TARİH-SAAT, CİHAZ, SÜRÜM, YER, HATA: kod}`. No ETKİNLİK line. A failed HATALAR
  write waits like any change and never raises another HATALAR row ("may appear twice, never lost", K-081).
- **Undo:** none.

| Given | Input | Expected |
|---|---|---|
| — | yer "veri/yurutucu", kod `dogrulanamadi`, surum "2.0.0" | `ekle HATALAR HT-0004-k7 {TARİH-SAAT: 2026-11-23 10:00, CİHAZ: k7, SÜRÜM: 2.0.0, YER: veri/yurutucu, HATA: dogrulanamadi}` |
| — | kod "Ali Veli dosyası bozuk" | Red `gecersiz_hata_kodu` |
| — | yer "Kurgu Ltd ekranı" | Red `gecersiz_hata_kodu` [yer] |
| (edge) store `bagliDegil` | any | guard Red `bagli_degil`; the session keeps the row in the waiting list marked "bağlanınca yaz" |

## 4. Queries

### `gorevListesi(store, p) → GorevSatir[]`

`p = {dosya?, durum?: "acik" | "tamam" | "hepsi", turDahil?: string[], turHaric?: string[], kim?, filtre: "benim" |
"herkes", simdi}`. `GorevSatir = {kayitNo, is, son?, saat?, dosya?, sorumlu, tur?, durum, gecikti: boolean,
sonrakiAdim?: "Dilekçeyi yaz"}` (K-162: TÜR Dilekçe). Sorted by SON TARİH (empty last), SAAT. Bugün uses `turHaric:
["Toplantı"]`.

- open görevler of D-0118 → `[G-0040-k2 {gecikti: false}]`; with `simdi` 2026-11-25 → `gecikti: true`.

### `toplantiTarihleri(store, dosya, simdi) → {sonraki?: {tarih, saat}, yapilan: number, metin: string}`

The derived ARABULUCULUK · TOPLANTI TARİHLERİ: görev rows of TÜR Toplantı of the dosya, not İptal; `metin` = "sonraki
GG.AA.YYYY SS:DD · N toplantı yapıldı" (parts left out when empty). Example: one past (2026-11-10), one future
(2026-12-03 14:00) → "sonraki 03.12.2026 14:00 · 1 toplantı yapıldı".

### `dosyaGecmisi(store, dosya, filtre) → {gun: Tarih, satirlar: GecmisSatir[]}[]`

`filtre: "tumu" | "olaylar" | "yazismalar" | "notlar"`. Sources: ETKİNLİK lines whose KAYIT is the dosya (or one of its
rows), NOTLAR with KAYIT = dosya, YAZIŞMALAR with DOSYA NO = dosya. `GecmisSatir = {saat, tur: "olay" | "yazisma" |
"not", baslik, kim, ayrinti?: string}` — no amounts (they are not in ETKİNLİK). Grouped by day, newest first; the UI
writes "Bugün", "Dün", GG.AA.YYYY. Example: a note at 09:00 and an ETKİNLİK line at 09:30 today → one day, two rows,
09:30 first.

### `notlar(store, {dosya? | m?}) → NotSatir[]` · `ozet(store, dosya) → {metin, duzenleyen, tarih} | null` ·
`emsaller(store, dosya) → {kayitNo, kunye, baglanti?, lehe?, not?}[]` · `yazismalar(store, {m, dosya?}) →
YazismaSatir[]`

Simple filtered, date-sorted lists for the Müvekkil page Notlar card, Bilgiler, Belgeler › Emsal kararlar, Geçmiş.

### `denetimKaydi(store, p) → DenetimSatir[]`

`p = {arama?, kim?, tur?: "tumu" | "degisiklik" | "silme" | "uyari" | "sistem"}`. Rows from ETKİNLİK: `{zaman, kim,
tur, kayit, ne}`; `tur` from the OLAY prefix (silme: "silindi", "SİLİNENLER"; uyarı: "onaylandı"; sistem: KİM
empty or "Sistem"). Sorted by time, newest first. Discarded changes and conflict answers appear as their own lines
(K-080). Example: `{tur: "silme"}` → the `gorevSil` and `emsalCikar` lines only.

### `hataOzeti(store) → {kod: HataKodu, adet: number, son: string}[]`

For Destek › tanılama: counts per code, numbers and codes only (K-284, K-290).

## 5. Inbox items produced

`siradaki-yok` disappears when a görev is added; `bildirilmedi` ends with a Giden yazışma; `takvim-yeni` is answered
with `toplantiEkle` (meeting) — see `bugun.md` §5 rows 4, 9, 10. This slice raises no kind of its own.

## 6. Açık sorular

- **K-01 — Undo and the ETKİNLİK line.** K-079: "undo removes the line". MIMARI §4: undo is an inverse plan run as a
  normal command, which (§3.11) writes its own line. MIMARI applied: the line stays and a "Geri alındı — …" line is
  added (ETKİNLİK stays append-only). Owner to confirm.
- **K-02 — YAZIŞMALAR YÖN and KİM have no format step** (KARARLAR "still to check"; K-163). Until the step exists, `yon`
  and `kim` refuse with `sutun_yok` and "Son bildirim" treats every row as Giden.
- **K-03 — Toplantı fields with no column.** K-310 records a meeting as a GÖREVLER row, but GÖREVLER has no end time, no
  guests and no place, and no TAKVİM KİMLİĞİ (K-221 says hearings, süreler AND görevler store their event id there).
  Default: add TAKVİM KİMLİĞİ to GÖREVLER by a format step; guests come from `katilanlar` → the event only (not stored in
  the sheet; the reconciler re-derives them from… nothing). Needs a decision: a KATILAN column (as DURUŞMALAR has) or
  guests are not kept. K-057 forbids parking them in AYRINTI.
- **K-04 — Görev DURUM words.** The sheet's dropdown is Açık · Tamamlandı · İptal; nothing in the program writes İptal
  (`gorevSil` moves the row). Kept as a reading-only word. Owner to confirm.
- **K-05 — "Müvekkil aradı" as one command.** The old screen made two calls (note, then görev). Default: one command
  (`notEkle` with `geriArama`) so one "Geri al" undoes both. Owner to confirm.
- **K-06 — HATALAR and the shared guard.** An error while not connected cannot be planned through `komutKapisi`;
  default: the session queues the plan marked "bağlanınca yaz". MIMARI §8 lists the waiting list for "changes"; an error
  row is one.
- **K-07 — Özet length.** The old reader cut özet text at 2 000 characters; refusing above it (instead of cutting) is
  new. "Onay bekliyor" (owner).

## 7. Codes used

`bagli_degil`, `salt_okunur`, `sutun_yok` (guard) · `zorunlu_alan` "{alan} boş bırakılamaz" · `kayit_yok` "Kayıt
bulunamadı" · `gecersiz_tarih` "Tarih geçersiz" · `gecersiz_saat` "Saat SS:DD olmalı" · `gecersiz_secim` "{alan}:
listedeki değerlerden biri olmalı" · `alan_salt_okunur` "{alan} burada değişmez" · `degisiklik_yok` "Değer değişmedi" ·
`tc_kimlik_yasak` "T.C. kimlik numarası tabloya yazılmaz" · `toplanti_komutu` "Toplantıyı Toplantı ekle ile kaydedin"
· `zaten_tamam` "Görev zaten tamamlanmış" · `tek_baglanti` "Not ya bir dosyaya ya da bir müvekkile bağlanır" ·
`muvekkil_uyusmuyor` "Dosya bu müvekkile ait değil" · `cok_uzun` "Metin çok uzun (en çok {sinir} karakter)" ·
`gecersiz_baglanti` "Bağlantı bir web adresi olmalı" · `zaten_var` "Bu karar bu dosyaya zaten eklenmiş" ·
`gecersiz_hata_kodu` "Hata kaydı yalnız kod taşır".

Browser journeys touched (MIMARI §11): each form reaching its cell (Yeni görev, Not ekle) · undo.
