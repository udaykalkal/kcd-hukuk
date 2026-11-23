# Ayar — settings, team, connection status, Denetim and Destek

Product spec, task 3.10. Code home: `alan/ayar/` (planners and queries), `ui/` screen `ayarlar`.
Conventions: `oturum.md` §0. Architecture: `docs/MIMARI.md` §1, §4, §8 (wins). Connection file: `docs/sozlesme/baglanti-dosyasi.md`.
Decisions: Y-09, Y-13, Y-21, Y-27, and the approved defaults D-1, D-2, D-6, D-8 (TESLIM-PLANI §4).

E-POSTA and ŞİFRE on `KCD HESAPLAR` select who is at the keyboard. That selection is not authentication (Y-27, D-8).
PIN (4–6 digits, salted SHA-256 in EKİP `PIN ÖZETİ`, readable by the office) is only a lock screen, not security, and not the login (`oturum.md` §3.1–3.2).
There is no "active copy" button. The pointer to a bağlantı dosyası decides which file set is bound. A copy set has its own bağlantı dosyası (D-6).
Soorgla is out (Y-09). Dictation and read-aloud are not built (D-1). The weekly e-mail is not built (K-229).

## 1. Purpose and screens

- **Ayarlar** (`#ayarlar`): four pages **Ben · Büro ve ekip · Asistan · Bağlantı ve durum**, plus **Destek** opened from Bağlantı ve durum, and **Denetim kaydı** opened from the same page.
- A row is a label, one description, and one control. An office value is a row of AYARLAR (key → JSON). A device value (`kcd2:` preference: theme, pane sizes, model choice) is not a sheet row.
- Kaydedildi is said only after a matching read-back (MIMARI §4). A draft of a sheet is not Kaydedildi.
- Bağlantı ve durum is the one page that is usable when nothing is connected: lights say "Bağlı değil", and "Tablolara bağlan" is the action. Rows that write AYARLAR or EKİP are disabled with "Önce tablolara bağlanın".

## 2. User jobs

1. See who is at this keyboard, change the lock-screen PIN, and pick light, dark, or the system theme on this computer.
2. Keep the office profile, the team, each büro's calendar, and the Drive places.
3. Keep the office instruction (five earlier versions) and the style examples the document window offers.
4. See which files are bound, which keys are unknown, and the Masraf read report.
5. Read Denetim (who changed what) and Destek numbers. Create or retire one DENEME dosya without touching a client row.

## 3. Commands

Every command first passes the shared guard (`oturum.md` §3.0: `bagli_degil`, `salt_okunur`, `sutun_yok`).
Every plan stamps SON GÜNCELLEME and adds one ETKİNLİK line. The ETKİNLİK line carries no amount and no client name (K-284).

Fixed store for the examples: `simdi` 2026-11-23 10:00, `kim` AY. EKİP: AY (AD "Ayşe Örnek", ROL Avukat, AKTİF E, BÜRO KCD), SK (ROL Ortak, AKTİF E). AYARLAR: `otomatikKilit` = `15`. No other keys.

### 3.1 `ayarYaz`

- **Girdi:** `{ anahtar: string; deger: string }`. `deger` is the JSON text to store. A JSON string, number, boolean, array or object is accepted. Plain text that is not JSON is stored as a JSON string.
- **Doğrulama:** blank `anahtar` → `zorunlu_alan`. A key that folds to another existing key → that row is the target (no second row). `deger` over 20 000 characters → `deger_buyuk`. The same JSON already stored → `degisiklik_yok`. A known key with the wrong shape → `deger_gecersiz` (shapes under Anahtarlar).
- **Plan:** new key → `ekle` AYARLAR `{ANAHTAR, DEĞER}`. Existing key → `yaz` DEĞER `once` → `sonra`.
- **kirli:** that AYARLAR row.
- **Geri al:** the inverse cell, or a `sil` of a row this command added, mod `durum` is not used: a new key is undone by writing DEĞER back to empty and the row stays (a row is never deleted).

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| Y1 | fixed store | `{anahtar:"otomatikKilit", deger:"60"}` | `yaz` DEĞER `15` → `60` |
| Y2 | fixed store | `{anahtar:"otomatikKilit", deger:"15"}` | Red `degisiklik_yok` |
| Y3 | fixed store | `{anahtar:"masrafCanliYaz", deger:"false"}` | `ekle` AYARLAR ANAHTAR `masrafCanliYaz`, DEĞER `false` |
| Y4 | fixed store | `{anahtar:"", deger:"1"}` | Red `zorunlu_alan` |
| Y5 | fixed store | `{anahtar:"otomatikKilit", deger:"7"}` | Red `deger_gecersiz` |

### 3.2 `ekipEkle`

- **Girdi:** `{ kisaAd: string; ad: string; rol?: string; buro?: string; eposta?: string; gelirKisaltmasi?: string }`.
- **Doğrulama:** blank `kisaAd` or `ad` → `zorunlu_alan`. Folded `kisaAd` already on EKİP → `ekip_var`. `rol` not in Avukat · Ortak · Stajyer · Sekreter and not other free text under 40 characters → `gecersiz_secim`. `buro` not a BÜROLAR KOD → `gecersiz_secim`. `eposta` without `@` → `eposta_gecersiz`. Any field holding an 11-digit run → `tc_kimlik_yasak`. A value that looks like a PIN, password or key (`sk-`, 4–6 digits only) → `gizli_alan`.
- **Plan:** `ekle` EKİP `{KISA AD, AD, ROL, BÜRO, E-POSTA, GELİR KISALTMASI, AKTİF: "E"}`. PIN ÖZETİ stays empty ("PIN yok").
- **kirli:** the new EKİP row.
- **Geri al:** AKTİF `E` → `H` on that row (the row stays).

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| E1 | fixed store | `{kisaAd:"MK", ad:"Meriç Korkmaz", rol:"Stajyer", buro:"KCD", eposta:"m@ornek.test"}` | `ekle` EKİP KISA AD MK, AKTİF E, PIN ÖZETİ empty |
| E2 | fixed store | `{kisaAd:"ay", ad:"Başka"}` | Red `ekip_var` |
| E3 | fixed store | `{kisaAd:"MK", ad:"Meriç", eposta:"yok"}` | Red `eposta_gecersiz` |
| E4 | fixed store | `{kisaAd:"1234", ad:"Dört"}` | Red `gizli_alan` |

### 3.3 `ekipDuzenle`

- **Girdi:** `{ kisaAd: string; alan: "ad" \| "rol" \| "buro" \| "eposta" \| "gelirKisaltmasi"; deger: string }`.
- **Doğrulama:** unknown `kisaAd` → `ekip_yok`. Passive member → `ekip_pasif`. Same checks as `ekipEkle` for the one field. Same value → `degisiklik_yok`. KISA AD is not editable.
- **Plan:** `yaz` that heading only.
- **kirli:** the EKİP row.
- **Geri al:** the inverse cell.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| D1 | fixed store | `{kisaAd:"AY", alan:"gelirKisaltmasi", deger:"AY"}` | `yaz` GELİR KISALTMASI "" → "AY" |
| D2 | fixed store | `{kisaAd:"YOK", alan:"ad", deger:"X"}` | Red `ekip_yok` |
| D3 | AY passive | `{kisaAd:"AY", alan:"ad", deger:"Yeni"}` | Red `ekip_pasif` |

### 3.4 `ekipPasifYap`

- **Girdi:** `{ kisaAd: string; halef: string }`.
- **Doğrulama:** unknown person → `ekip_yok`. Already passive → `ekip_pasif`. `halef` missing, passive, or the same person → `halef_yok`. This person is the last active member → `son_aktif_uye`.
- **Plan:** one listed plan, in this order, and no step runs alone: for every open dosya whose SORUMLU AVUKAT is this KISA AD, `yaz` SORUMLU AVUKAT to `halef`; for every open görev whose SORUMLU is this KISA AD, `yaz` SORUMLU to `halef`; then `yaz` EKİP AKTİF `E` → `H`. Closed dosya rows and completed görev rows are not rewritten. The screen lists the kayıt nos before the lawyer confirms.
- **kirli:** each rewritten dosya, each rewritten görev, the EKİP row.
- **Geri al:** the inverse of every cell in that plan, including AKTİF back to `E`.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| P1 | D-0118 Derdest SORUMLU AY; görev G-0001 open SORUMLU AY; görev G-0002 completed | `{kisaAd:"AY", halef:"SK"}` | `yaz` D-0118 SORUMLU AY→SK; `yaz` G-0001 SORUMLU AY→SK; G-0002 untouched; `yaz` AY AKTİF E→H |
| P2 | only AY is active | `{kisaAd:"AY", halef:"SK"}` | Red `son_aktif_uye` |
| P3 | fixed store | `{kisaAd:"AY", halef:"AY"}` | Red `halef_yok` |
| P4 | AY already passive | `{kisaAd:"AY", halef:"SK"}` | Red `ekip_pasif` |

### 3.5 `buroProfiliKaydet`

- **Girdi:** `{ kod: string; tamAd?: string; vekil?: string; antet?: string; logo?: string }`. `logo` is a Drive file id or empty. Empty `logo` means no logo.
- **Doğrulama:** `kod` not in BÜROLAR → `buro_yok`. Every supplied text field blank after trim when the key already holds the same blanks → `degisiklik_yok`. `logo` that is not empty and not a Drive id → `logo_gecersiz`. No field is required besides `kod`. A missing logo is not an error.
- **Plan:** `ayarYaz` shape on ANAHTAR `buroProfili.<kod>`, DEĞER the JSON object of the supplied fields merged onto the previous object. Unsupplied fields stay.
- **kirli:** that AYARLAR row.
- **Geri al:** the previous JSON.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| B1 | no `buroProfili.KCD` | `{kod:"KCD", tamAd:"KCD Hukuk", vekil:"Av. Ayşe Örnek"}` | `ekle` AYARLAR `buroProfili.KCD` with those two fields and no logo key |
| B2 | B1 applied | `{kod:"KCD", logo:""}` | `yaz` JSON still has tamAd and vekil; logo is "" |
| B3 | fixed store | `{kod:"YOK"}` | Red `buro_yok` |

### 3.6 `driveYeriDegistir`

- **Girdi:** `{ yer: string; klasorId: string }`. `yer` is one of: müvekkil, dosya, sablon, emsal, tebligat, sohbet, dosyasiz.
- **Doğrulama:** unknown `yer` → `gecersiz_secim`. Blank `klasorId` → `zorunlu_alan`. The folder walk is not under KCD, or the walk meets AYH → `klasor_disi` (refused before any plug call). The same id already stored → `degisiklik_yok`.
- **Plan:** `ayarYaz` on ANAHTAR `driveYerleri`, merging this `yer` into the JSON object. KLASÖRLER is not written.
- **kirli:** the `driveYerleri` row.
- **Geri al:** the previous object.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| R1 | `driveYerleri` absent | `{yer:"sablon", klasorId:"kcd-sablon-1"}` | `ekle` DEĞER `{"sablon":"kcd-sablon-1"}` |
| R2 | R1 applied | `{yer:"sablon", klasorId:"ayh-kok"}` | Red `klasor_disi`; nothing written |
| R3 | R1 applied | `{yer:"sablon", klasorId:"kcd-sablon-1"}` | Red `degisiklik_yok` |

### 3.7 `ofisTalimatiKaydet`

- **Girdi:** `{ metin: string }`.
- **Doğrulama:** same text as the current instruction → `degisiklik_yok`. Text over 8 000 characters → `deger_buyuk`.
- **Plan:** ANAHTAR `ofisTalimati` holds `{guncel, onceki: [{metin, kim, at}]}`. The previous `guncel` is pushed onto `onceki`. `onceki` keeps five versions; the oldest is dropped from the JSON (it is history inside one cell, not a deleted sheet row). Restoring a version is the same command with that version's text.
- **kirli:** the `ofisTalimati` row.
- **Geri al:** the previous JSON, including the previous five.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| T1 | no instruction | `{metin:"Kısa cümle."}` | `ekle` guncel "Kısa cümle.", onceki [] |
| T2 | T1 applied, then four more saves | a sixth distinct text | `yaz` onceki length 5; the first text is no longer in onceki |
| T3 | T1 applied | `{metin:"Kısa cümle."}` | Red `degisiklik_yok` |

### 3.8 `uslupOrnegiEkle`

- **Girdi:** `{ tur: string; metin: string; kaynak?: string }`. `kaynak` is a dosya kayıt no or blank.
- **Doğrulama:** blank `tur` or `metin` → `zorunlu_alan`. `kaynak` given and unknown → `kayit_yok`. The same `tur` + `metin` already stored → `ayni_kayit`. An 11-digit run in `metin` → `tc_kimlik_yasak`.
- **Plan:** `ayarYaz` on ANAHTAR `uslupOrnekleri`, appending `{tur, metin, kaynak, kim, at}` to the JSON array.
- **kirli:** that row.
- **Geri al:** the array without the appended object. Hiding an example from the list is a later device preference; this command only adds.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| U1 | empty list | `{tur:"Cevap", metin:"Sayın mahkeme,", kaynak:"D-0118"}` | `ekle` or `yaz` the array with one object |
| U2 | U1 applied | the same input | Red `ayni_kayit` |
| U3 | empty list | `{tur:"Cevap", metin:""}` | Red `zorunlu_alan` |

### 3.9 `denemeKaydiOlustur`

- **Girdi:** `{}`.
- **Doğrulama:** a dosya whose konu is exactly "DENEME" and whose DURUM is not Kapandı already exists → `deneme_var`. Not connected → `bagli_degil`.
- **Plan:** one listed plan, in order: `muvekkilEkle` AD "DENEME"; `dosyaAc` tür dava, that müvekkil, mahkeme "DENEME", esas "DENEME/1", konu "DENEME"; `durusmaEkle` on that dosya, a weekday date after today, hour 10:00; `sureBelirle` on that dosya with a hand reason "DENEME"; `masrafEkle` on that müvekkil, tutar 100 kuruş, açıklama "DENEME". Each of those commands' own checks still apply. The ETKİNLİK line of this command reads "Deneme kaydı oluşturuldu" and names kayıt nos only.
- **kirli:** the new müvekkil, dosya, hearing, süre and masraf rows.
- **Geri al:** `denemeKaydiKaldir` for those kayıt nos.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| N1 | no DENEME dosya | `{}` | five adds, konu "DENEME", masraf 100 kuruş, açıklama "DENEME" |
| N2 | N1 applied | `{}` | Red `deneme_var` |

### 3.10 `denemeKaydiKaldir`

- **Girdi:** `{ dosya: string }`.
- **Doğrulama:** the dosya's konu is not "DENEME" → `deneme_degil`. Unknown → `kayit_yok`.
- **Plan:** one listed plan using the ordinary commands, in order: cancel the DENEME hearing (`durusmaIptal`), retire the DENEME süre (`sureIptal`), mark the DENEME masraf DURUM Silindi (`masrafSil`), close the dosya (`dosyaKapat`, neden "DENEME"), mark the DENEME müvekkil passive (`muvekkilPasifYap`). No row is deleted. The ETKİNLİK line reads "Deneme kaydı kaldırıldı".
- **kirli:** those rows.
- **Geri al:** the inverse of that plan.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| K1 | N1's dosya D-0900 | `{dosya:"D-0900"}` | hearing to SİLİNENLER, süre retired, masraf DURUM Silindi, dosya Kapandı, müvekkil passive; no source row removed |
| K2 | D-0118 konu is not DENEME | `{dosya:"D-0118"}` | Red `deneme_degil` |

## 4. Queries

### `ayarGorunum(store) → { sayfalar, anahtarlar }`

Four pages as in §1. Device preferences are marked `cihaz`, office keys `ofis`.

### `baglantiDurumu(store) → { isiklar, tablolar, taninmayan, masrafRaporu }`

- Lights: Tablolar, Drive, Takvim, E-posta (drafts only), Claude. Each is `bagli`, `degil`, or `ulasilamiyor`. There is no Soorgla light (Y-09).
- `tablolar`: one row per bound file (bağlantı, müvekkil, dosya, duruşma, kayıtlar, gelir, masraf) with a dot, last check time, and row count. No cell values.
- `taninmayan`: AYARLAR and E-POSTA keys that are not in Anahtarlar, listed, never hidden (K-074).
- `masrafRaporu`: counts only (rows read, rows retired, rows without a number). No amounts (K-115).

### `denetimKaydi(store, süz) → { satirlar }`

Reads ETKİNLİK. Columns: Zaman, Kim, Tür, Kayıt, Ne, Eski, Yeni. Filter: Tümü · Değişiklik · Silme · Dışa aktarma · Uyarıya rağmen · Sistem, plus a person. Sort: time descending. Empty filter: "Bu süzgeçle kayıt yok." A line never includes an amount.

**Örnekler**

| # | Given | Input | Expected |
|---|---|---|---|
| Q1 | one ETKİNLİK line "AY · alan · D-0118" | `{tur:"Silme"}` | `satirlar` empty |
| Q2 | the same line | `{tur:"Tümü"}` | one row, no amount column filled from a money cell |

### `destekSayilari(olcum) → { dosyalar, yazmalar, bekleyen }`

Numbers only (K-284): per file, read time, answer size, fallback used or not, rows, integrity items, requests per write kind; waiting count. A missing measurement is "—". No names, no amounts, no record text.

## 5. Anahtarlar

Known AYARLAR keys. Any other key is kept and listed as `tanınmayan ayar`.

| Key | Shape | Meaning |
|---|---|---|
| `otomatikKilit` | `5` \| `15` \| `60` | office-wide lock minutes |
| `driveYerleri` | object of yer → Drive folder id | Q-40 |
| `sureKuralOnayi.<id>` | `evet` \| `hayir` | Y-13 |
| `ofisTalimati` | `{guncel, onceki}` | five previous versions |
| `uslupOrnekleri` | array | style examples |
| `buroProfili.<kod>` | `{tamAd, vekil, antet, logo}` | logo may be absent |
| `takvimBuro.<kod>` | calendar id | that büro's hearing calendar |
| `sabahOzeti` | boolean | morning-summary draft switch; default true |
| `sureHatirlatma` | boolean | 3-day reminder draft switch; default true |
| `masrafCanliYaz` | boolean | live 2026 ledger write; default false (D-2) |

`driveYerleriAktar` is not a stored key. It is the one-time read of KLASÖRLER that offers ids into `driveYerleri` and writes nothing by itself.

## 6. Inbox items produced

| Kod | Text | Buttons |
|---|---|---|
| `taninmayan_ayar` | "Tanınmayan ayar: <anahtar>" | open Bağlantı ve durum |
| `ayar_json_degil` | "Ayar değeri JSON değil: <anahtar>" | open the row |
| `son_aktif_uye` | "Son aktif kişi pasif yapılamaz" | none |

## 7. Açık sorular

- **AY-1** Theme and pane sizes stay on this computer (`kcd2:`). Confirm none of them is also an AYARLAR key.
- **AY-2** PIN reset still needs another active member (Y-21). The hash is office-readable and is not protection. No further question.

## 8. Codes used

| Kod | Kind | Turkish text |
|---|---|---|
| `deger_buyuk` | red | "Bu metin sığmıyor." |
| `deger_gecersiz` | red | "Bu ayar bu biçimde yazılamaz." |
| `ekip_var` | red | "Bu kısa ad zaten var." |
| `ekip_yok` | red | "Kişi bulunamadı." |
| `ekip_pasif` | red | "Bu kişi pasif." |
| `eposta_gecersiz` | red | "E-posta eksik görünüyor." |
| `gizli_alan` | red | "PIN, şifre veya anahtar bu alana yazılmaz." |
| `halef_yok` | red | "Açık işler kime geçsin?" |
| `son_aktif_uye` | red | "Son aktif kişi pasif yapılamaz." |
| `buro_yok` | red | "Büro bulunamadı." |
| `logo_gecersiz` | red | "Logo bir Drive dosyası olmalı, ya da boş kalmalı." |
| `klasor_disi` | red | "Bu klasör KCD dışında." |
| `deneme_var` | red | "DENEME kaydı zaten var." |
| `deneme_degil` | red | "Bu kayıt DENEME değil." |
| `tc_kimlik_yasak` | red | "T.C. kimlik numarası yazılmaz." |
| `ayni_kayit` | red | "Bu örnek zaten duruyor." |
