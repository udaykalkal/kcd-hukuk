# Bugün — the morning page and the one inbox

Product spec, task 0.2. Code home: `alan/` queries (each slice owns the queries of its records; Bugün composes them)
and `ui/` screen `bugun`. Conventions: `oturum.md` §0.

Bugün is **pure queries over the session store** plus the session's in-memory outside listings (Calendar events of
the office calendars, the Tebligat gelen kutusu listing, the müvekkil-root folder listing). It owns no command: every
button calls a command of another slice, named in the tables below.

## 1. Purpose and screens

The lawyer's morning page (K-004, K-005, EKRAN-GOREVLERI screen 1):

- **Greeting** "İyi günler, <ilk ad>" + one facts line + the segmented **Benim / Herkes** (one device preference shared
  with Takvim, K-010).
- **Four tiles**, each a link to its list: **Bugün**, **Süre · 14 gün**, **Görev**, **Karar bekleyen**.
- **ONE inbox "Karar bekleyen · N"** with tabs **İşim · n / Veri · n** (K-157). No other attention system exists
  (K-015: Sorunlar, Gözcü, Veri denetimi, Kontrol lists, "Önce bunlar", Dikkat are dropped).
- **Ajanda** (today, with a now-line, and a "Yarın" sub-list), **Süreler** (open, by last day), **Görevler** (open).
- The morning summary and the 3-day reminder are Gmail drafts created on the lawyer's first connect of the day, never a send (K-229, Q-30). The weekly e-mail is dropped ("Haftalık özeti önizle"). Hukuk gündemi lives in Hukuk only (K-184). Gözcü and Drive Kontrol lines are dropped (K-015).
- Not connected: tiles "—", cards blank, the connect panel over the page; after the connect the cards fill as their
  tables arrive, the inbox last (K-028, K-029).

## 2. User jobs

1. See in ten seconds what happens today and what is due in the next 14 days.
2. Decide every item that needs me (işim) and see what in the sheets needs a look (veri), each with its one or two
   buttons and "Tabloda aç".
3. Tick off a görev or a süre from the morning page, with "Geri al".
4. Switch between my work and the whole office's (Benim / Herkes).

## 3. Commands

None of its own. The buttons call (owner file in brackets):

| Button | Command |
|---|---|
| Görev checkbox | `gorevTamamla` (kayitlar.md) |
| + Görev | `gorevEkle` (kayitlar.md) |
| Süre "Yapıldı" | `sureTamamla` (sure slice) |
| Süre ⋯ › Yeniden hesapla / Tarihi elle gir | `sureBelirle` (sure slice) |
| Tebligat ekle | `tebligatKaydet` (sure slice) |
| Sonucu gir | `durusmaSonucGir` (durusma slice) |
| Inbox buttons | §5 |

"Geri al" on any toast is `geriAl(komutId)` (MIMARI §3); it also puts the resolved inbox item back, because the item is
derived again from the store (no separate inbox state is stored).

## 4. Queries

All take `(store, dis, p)` where `dis` = the session's outside listings and `p = {simdi, kim, filtre: "benim" |
"herkes", gorulen: Set<string>, yoksay: Set<string>}` (`gorulen` = items dismissed with "Tamam" in this session;
`yoksay` = this device's "Yoksay" preference, K-010 / Q-15). Money is `Kurus`, dates ISO, times `SS:DD`.

**"Benim" rule** (one function `benimMi(kayit, dosya, kim)`): the record's SORUMLU is me, or its dosya's SORUMLU AVUKAT is
me, or neither has an owner. Herkes shows everything.

### `selamlama(store, p) → {ad: string, tarihUzun: string, durusmaBugun: number, arabuluculukBugun: number, enYakinSure:
{gun: number} | null}`

- `ad` = the first word of my EKİP AD; `tarihUzun` = "23 Kasım 2026 Pazartesi".
- Example: two hearings and one arabuluculuk toplantı today, nearest open süre ends 25.11 →
  `{durusmaBugun: 2, arabuluculukBugun: 1, enYakinSure: {gun: 2}}` → line "bugün 2 duruşma, 1 arabuluculuk · en yakın
  süre 2 gün sonra". No open süre → `null` → the clause is left out.

### `kutucuklar(store, dis, p) → {bugun: Kutucuk, sure14: Kutucuk, gorev: Kutucuk, kararBekleyen: Kutucuk}`

`Kutucuk = {sayi: number, alt: string, ton: "notr" | "uyari" | "hata"}`.

- **bugun**: count of `ajanda(...).bugun`; `alt` "HH:MM <next title>" or "Kalan kayıt yok".
- **sure14**: open süreler with GÜVENLİ SON GÜN (else SON GÜN) ≤ today + 14; `alt` "en yakın GG.AA.YYYY · <süre türü>";
  `ton` "hata" when the nearest is ≤ 3 days away.
- **gorev**: open görevler (not tür Toplantı); `alt` "N tanesi bugün" / "bugün yok".
- **kararBekleyen**: `gelenKutusu(...).length`; `alt` "N iş · M veri"; `ton` "uyari" when > 0.
- Example: süre S1 güvenli 2026-11-25, S2 2026-12-10, S3 2026-12-20 → `sure14 = {sayi: 2, alt: "en yakın 25.11.2026 ·
  …", ton: "hata"}`.

### `gelenKutusu(store, dis, p) → KutuOgesi[]`

`KutuOgesi = {id: string, tur: KutuTuru, sinif: "isim" | "veri", baslik: string, alt: string, dosya?: KayitNo, yer?:
{dosya: string, sekme: string, satir?: number}, dugmeler: {etiket: string, komut?: string, git?: string}[]}`.

Rules: one item per (kind, subject) with a stable `id` (`"<tur>:<kayıt no>"`); items in `p.gorulen` or `p.yoksay` are
left out; with `filtre: "benim"` an item about a dosya shows only when that dosya passes `benimMi`, items with no dosya
always show; order: işim before veri, then the order of the §5 table, then date. Every veri item names file, tab, row and
the plain reason and carries "Tabloda aç" (K-157). A resolved item disappears because its trigger is gone from the store,
never because a flag was set.

- Example: hearing E-0501-k2 of D-0118 on 2026-11-20 14:00 with no SONUÇ → `{id: "sonuc:E-0501-k2", tur: "sonuc",
  sinif: "isim", baslik: "Duruşma sonucu girilmedi", alt: "20.11.2026 14:00 · İst. 3. Asliye Hukuk", dosya: "D-0118"}`.
- Example (edge): the same hearing today at 10:30 with `simdi` 10:00 → no item (not past yet).

### `ajanda(store, p) → {bugun: AjandaSatir[], yarin: AjandaSatir[], simdiKonum: number}`

`AjandaSatir = {saat: string, tur: "durusma" | "toplanti" | "arabuluculuk", baslik: string, dosya?: KayitNo, gecti:
boolean, sonuc?: string, sonucGirilmeli: boolean}`. Sources: DURUŞMALAR rows dated today / tomorrow; GÖREVLER rows of
TÜR "Toplantı" with SON TARİH today / tomorrow (K-310; an arabuluculuk dosya's toplantı → `tur: "arabuluculuk"`). Sorted
by time, rows without a time first. `simdiKonum` = index where the now-line goes. `sonucGirilmeli` = a hearing past its
time with no result.

- Example: hearings 09:30 (no result) and 14:00, toplantı 11:00, `simdi` 10:00 → order 09:30 (`gecti`,
  `sonucGirilmeli`), 11:00, 14:00; `simdiKonum` 1.

### `bugunSureleri(store, p) → SureSatir[]`

`SureSatir = {kayitNo, baslik, dosya, sonGun, guvenliSonGun, kalanGun: number, ton: "hata" | "uyari" | "notr", isaret:
"Elle belirlendi · <kim> · <tarih>" | null}`. Open süreler (not Yapıldı /
İptal) sorted by GÜVENLİ SON GÜN, then SON GÜN; `kalanGun` counted in calendar days from today; red ≤ 3, amber ≤ 7.
"bugün" when 0. Empty → the card says "Açık süre yok."

- Example: süre with güvenli 2026-11-23 → `{kalanGun: 0, ton: "hata"}` (pill "bugün").
- Example (edge): güvenli empty, SON GÜN 2026-11-30 → sorted by SON GÜN, `kalanGun: 7`, `ton: "uyari"`.

### `bugunGorevleri(store, p) → {satirlar: GorevSatir[], fazlasi: number}`

`GorevSatir = {kayitNo, is, son?: string, saat?: string, dosya?: KayitNo, gecikti: boolean}`. Open görevler (DURUM
Açık), tür Toplantı excluded (they are in the Ajanda); sorted by SON TARİH (empty last), then SAAT; first 6 rows,
`fazlasi` = the rest ("+N görev daha").

- Example: görevler son 2026-11-20, 2026-11-23, ∅ → order 20.11 (`gecikti: true`), 23.11, ∅.

## 5. Inbox items (the registry of every kind)

Class: **işim** = needs a legal decision; **veri** = the data needs a look (K-157). "Owner" = the slice whose store
records and commands the item uses. Kinds marked *superseded* are NOT built.

| # | Kind | Class | Trigger | Buttons → command | Owner | Source |
|---|---|---|---|---|---|---|
| 1 | `sonuc` | işim | a DURUŞMALAR row whose date + time is past and SONUÇ TÜRÜ is empty | Sonucu gir → `durusmaSonucGir` | durusma | K-150, K-157 |
| 2 | `sure-yaklasiyor` | işim | an open süre whose güvenli son gün is ≤ 3 days away | Aç (Dosya page) · Yapıldı → `sureTamamla` | sure | K-157 (no old code) |
| 3 | `sure-elle-farkli` | işim | a re-check with the code holiday table gives another date for a hand-set süre | Kontrol et → `sureBelirle` (keeps the hand-set day unless confirmed) | sure | K-175, K-177, Q-46 |
| 4 | `takvim-yeni` | işim | an event of an office calendar that matches no record (not recurring) | Dosya seç ▾ → `durusmaEkle` / `toplantiEkle` with the event id | durusma, kayitlar | K-221, K-225 |
| 5 | `takvim-sil` | işim | the Calendar event of a hearing is gone | Kalsın → the row is marked `kirli` again (the reconciler recreates the event) · İptal et → `durusmaIptal` | durusma | K-221 |
| 6 | `takvim-iki-kez` | işim | the same hearing entered in the app and in Calendar (same dosya and time) | Birleştir → `durusmaTakvimKimligi` | durusma | K-225 |
| 7 | `uyap` | işim | files in the bound Tebligat gelen kutusu not linked from any TEBLİGAT row and not ignored on this device (names only) | İncele → `tebligatKaydet` · Yoksay (device preference) | sure | Q-15 |
| 8 | `drive-klasor` | işim | a folder under the müvekkil root that no dosya's DRIVE KLASÖRÜ names | Dosya aç → `dosyaAc` (pre-filled) · Yoksay (device preference) | dosya | K-010, EG screen 1 |
| 9 | `bildirilmedi` | işim | ETKİNLİK lines of a dosya after its müvekkil's last Giden YAZIŞMALAR row and after BİLDİRİM GEREKMİYOR | Müvekkile yaz → Gmail draft, then `yazismaKaydet` · Gerek yok → `bildirimGerekmiyor` | dosya, kayitlar | K-158 |
| 10 | `siradaki-yok` | işim | a Derdest dosya with no open süre, no open görev and no future hearing | Görev ekle → `gorevEkle` · Dosyayı aç | dosya | Q-16 |
| 11 | `tablo-degisti` | veri | a waiting item with reason `cakisma` | Benimkini yaz → `benimkiniYaz` · Tablodakini koru → `tablodakiniKoru` | oturum | K-039, K-053 |
| 12 | `bekleyen-takildi` | veri | a waiting item that will not go by itself (`satir_yok`, `baslik_degismis`, refused on retry) | Listeyi aç · Vazgeç → `bekleyenVazgec` | oturum | K-157 |
| 13 | `satir-silindi` | veri | a record read in this session whose row is gone from the sheet → passive | Pasif kalsın (Tamam) · Geri getir → `kayitGeriGetir` | dosya (+ every slice) | K-069 |
| 14 | `numara-yok` | veri | a row with content and no kayıt no | Numara ver (blocked, `oturum.md` O-08) · Tabloda aç | oturum | MIMARI §5 |
| 15 | `numara-iki-kez` | veri | one kayıt no on two rows → both rows read-only | Tabloda aç | oturum | MIMARI §5, K-071 |
| 16 | `baslik-sorunu` | veri | heading missing or doubled, wrong locale, tab missing, newer format → tab read-only | Tabloda aç · Tablo düzeni güncellemesi | oturum | K-064, MIMARI §6 |
| 17 | `okunamadi` | veri | a cell whose value does not parse | Tabloda aç · Düzelt → the owning slice's field edit | every slice | K-066, K-086 |
| 18 | `toplu-degisiklik` | veri | > 15 rows or a whole column differ from the previous read | Önizle ve onayla · Tabloda aç | oturum | K-067 |
| 19 | `paylasim` | veri | a bound file shared by link | Tabloda aç | oturum | K-090 |
| 20 | `muvekkil-yok` | veri | a dosya row whose MÜVEKKİL NO names no müvekkil | Müvekkili değiştir → `dosyaAlanDuzenle` (m) | dosya | K-066 |
| 21 | `ayni-muvekkil` | veri | two Aktif müvekkiller whose folded names are equal and neither lists the other in FARKLI KİŞİLER | Farklı kişiler → `farkliKisiler` · Birleştir → `muvekkilBirlestir` (preview first) | dosya | K-094, K-157, K-159 |
| 22 | `tahsilat-bag` | veri | a TAHSİLAT row without MÜVEKKİL NO | Eşleştir ▾ → the gelir slice's field edit | gelir | K-157 |
| 23 | `gelir-oneri` | veri | a Gelir month-grid proposal | the gelir slice's two buttons | gelir | old: `ui/src/features/bugun/gelenKutusu.ts:279-281` |
| 24 | `masraf-incelenecek` | veri | a MASRAF DEFTERİ line with DURUM İncelenecek or without MÜVEKKİL NO, or the app's sums differ from the sheet's formula | Tabloda aç · Düzelt → the masraf slice's field edit | masraf | K-107 |
| 25 | `takip-takildi` | veri | a Calendar / Drive follow-up that failed 5 times in a row (proposed) | Yeniden dene (marks the row `kirli` again) | oturum (reconciler) | K-224, MIMARI §7 |
| — | `masraf-yil` "2027 masraf dosyası açılsın mı?" | — | *superseded*: Masraf is ONE file for all years with one ledger tab | — | — | K-084, K-104 |
| — | `sigorta` "Yazma durduruldu" | — | *superseded*: the old write gate's breaker does not exist in the new executor | — | — | MIMARI §4 |
| — | "kayıt no geri yazıldı" (hidden id restores a hand-cleared number) | — | *conditional*: only if the Phase 0 probe proves row metadata survives sorting and paste | — | — | K-068, Y-02 |
| — | `tanimayan-ayar` | — | not an inbox item: listed in Ayarlar › Bağlantı ve durum | — | ayar | K-074 |

Old evidence for kinds 1, 4–13, 17, 21–23: `old: ui/src/features/bugun/gelenKutusu.ts:30-46, 164-327`;
EKRAN-GOREVLERI screen 1 (c)3.

## 6. Açık sorular

- **B-01 — "Deadline approaching" item.** K-157 lists it as işim; the old inbox had none (the Süreler card covered it).
  Default: kind 2 with a 3-day threshold (the red threshold of the card). Settled: Y-17 (3 days).
- **B-02 — Outside listings.** Kinds 4–8 need Calendar events and Drive listings in session memory. MIMARI §7 describes
  only the reconciler's writes; who reads the office calendars and the two Drive folders, and when, is not specified.
  Default: the session reads them at connect and on "Yenile" (Q-15: names only, no content); the reconciler's lease
  (K-044) does the Calendar matching.
- **B-03 — Re-check of süreler.** K-177 / K-044 run it weekly and the day before; Q-46 (wins): never in
  the background. Kind 3 therefore uses only the code holiday table (no outside service, Y-09).
- **B-04 — Calendar "Kalsın".** The old button was "NO ACTION YET". With MIMARI §7 it is not a command: it marks the
  hearing row `kirli` and the reconciler recreates the event. Needs a session operation `kirliYap(ref)` — not in
  MIMARI §7's list of triggers (only "after a plan commits" and "undo").
- **B-05 — Benim for items without a dosya.** Kinds 11–19 have no dosya; default: they show in Benim too (data problems
  are everyone's). Owner to confirm.

## 7. Codes used

Bugün plans nothing and refuses nothing itself. Kinds: `sonuc`, `sure-yaklasiyor`, `sure-elle-farkli`, `takvim-yeni`,
`takvim-sil`, `takvim-iki-kez`, `uyap`, `drive-klasor`, `bildirilmedi`, `siradaki-yok`, `tablo-degisti`,
`bekleyen-takildi`, `satir-silindi`, `numara-yok`, `numara-iki-kez`, `baslik-sorunu`, `okunamadi`, `toplu-degisiklik`,
`paylasim`, `muvekkil-yok`, `ayni-muvekkil`, `tahsilat-bag`, `gelir-oneri`, `masraf-incelenecek`, `takip-takildi`.

Proposed titles: "Duruşma sonucu girilmedi" · "Süre yaklaşıyor: {n} gün" · "Elle belirlenen süre için farklı tarih" ·
"Takvimde yeni kayıt: hangi dosya?" · "Takvimde silindi: duruşma iptal edilsin mi?" · "Aynı duruşma iki kez" · "UYAP
gelen · {n} yeni evrak" · "Drive'da yeni klasör: dosya açılsın mı?" · "Müvekkile bildirilmedi: {n} gelişme" · "Sıradaki
işi yok" · "Tabloda değişti: {alan} {benimki} → {tablodaki}" · "Yazılamayan değişiklik" · "Tabloda satır silindi ·
kayıt pasife alındı" · "Kayıt numarası olmayan satır" · "Aynı kayıt no iki kez var" · "Tablo başlıklarında sorun" ·
"Tabloda okunamayan değer" · "Toplu değişiklik onay bekliyor" · "Tablo bağlantıyla paylaşılmış" · "Dosyanın müvekkili
bulunamadı" · "Olası aynı müvekkil" · "Müvekkile bağlanmamış tahsilat · {tutar}" · "Masraf satırı incelenmeli" ·
"Takvim / Drive işlemi yapılamadı".

Browser journeys touched (MIMARI §11): none of its own (undo and conflict are covered by the shared journeys).
