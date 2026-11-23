# Oturum — shell, connect, account, lock screen, waiting list, devices

Product spec, task 0.2. Code home: `oturum/` (session, store, waiting list, devices, refresh, reconciler) and
`ui/app/` (shell). The EKİP and ETKİNLİK cells are planned by pure planners like every other write. Architecture:
`docs/MIMARI.md` §1, §3–§5, §7, §8, §10; decisions: `docs/KARARLAR.md` Y-04, Y-07, Y-27. E-mail and password select who is at the keyboard. That is not authentication: reading the password needs the Google sign-in, a different credential, and the password is plaintext. PIN (4–6 digits, salted SHA-256, readable by the office) is only a lock screen, not security, and it is not the login.

## 0. Conventions shared by the four spec files (`oturum`, `bugun`, `dosya`, `kayitlar`)

- **Example world.** `simdi` = 23.11.2026 10:00 Europe/Istanbul (a Monday); `kim` = `AY` (made-up profile, KISA AD);
  this device's tag = `k7`. Names are made up (K-267).
- **Store shorthand** in the "Given" column: `M-0007 "Kurgu Ltd" Aktif` · `D-0118 dava M-0007 Derdest MAHKEME "İst. 3. Asliye
  Hukuk" ESAS "2026/41"` · `G-0040-k2 açık son 2026-11-24`. Only what the example needs is written; the store is
  connected (`bagli`) and every tab writable unless stated.
- **Plan notation** (the `Adim` union of MIMARI §3):
  - `yaz TAB[NO] BAŞLIK: once → sonra` — one `Hucre` (`once` = the value this session read; `∅` = empty cell);
  - `ekle TAB NO {BAŞLIK: değer, …}`;
  - `sil TAB[NO] (silinenler, NEDEN "…")` or `sil TAB[NO] (durum)`;
  - `kirli: TAB[NO]` — the row goes to the follow-up dirty set (MIMARI §7); the reconciler, not the command, talks to
    Calendar / Drive.
  Tabs are written by their sheet name (`DAVALAR`, `MUVEKKILLER`, `GOREVLER`…). Dosya tabs are the one KCD dosya file.
  A BÜRO value of AYH is a cell on that row, not a second file.
- **Added to every plan by one shared builder** (not repeated in the examples): the SON GÜNCELLEME stamp `"<kim> ·
  GG.AA.YYYY SS:DD"` of every touched row whose tab has that column, and exactly one ETKİNLİK line (`kayitlar.md` §3.9,
  K-079). Stamp, formula and derived columns are written but never compared (MIMARI §4).
- **Types.** Money inputs are `Kurus` (integer); the schema's `para` type converts at the cell. Dates are ISO
  `YYYY-MM-DD`, times `SS:DD`, both Europe/Istanbul from the injected clock. `KayitNo` is the identity (Y-02).
- **New kayıt nos.** `M-` / `D-` = 1 + the highest of the store (the executor re-checks under the file lease and
  renumbers a clash, MIMARI §5). Other kinds `<önek>-NNNN-<cihaz eki>`: `G` görev, `N` not, `YZ` yazışma, `EM` emsal,
  `HT` hata, `H` etkinlik; özet is `OZ-<dosya no>` (one per dosya).
- **komutId** comes in `girdi.komutId`, made once per user press by the `useKomut` hook, so a repeated press or a retry
  is the same command (K-046). See Açık soru O-07.
- **Answers.** A planner returns `Plan` or `Red` = `{durum: "reddedildi", kod, alanlar?, p?}`; examples write
  `Red kod [alanlar]`. The executor turns a plan into `yazildi | bekliyor | kismen | cakisma` (MIMARI §3–§4).
  Warnings travel as `uyarilar: HataKodu[]` on `yazildi`.
- **Undo.** `geriAl(komutId)` runs the stored inverse plan as a normal command (MIMARI §4); it conflicts per cell if
  someone changed the cells since, and marks the same rows `kirli` again (MIMARI §7). A command says only what is special.
- **Shared guard.** Before any planner runs, `komutKapisi(store, sekmeler)` refuses with `bagli_degil` (store not
  connected), `salt_okunur` (a target tab is read-only: duplicate heading, wrong locale, newer format, duplicate kayıt
  no, bulk hold — MIMARI §5–§6, K-064, K-067) or `sutun_yok` (a needed column is missing; `alanlar` = the fields,
  `p.adim` = the format step that adds it). These three are tested once, in §3.0, not per command.
- **Old evidence** is cited as `old: <path>:<lines>` in the old repository; it is evidence, never a name to reuse.

## 1. Purpose and surfaces

The frame every screen lives in, and the only place that talks to Google about sessions.

- **Shell:** collapsible rail, page header, one search / command bar, the **sync chip**, the profile menu (Ayarlar ·
  Profili değiştir · Tema · Kilitle · Çıkış yap), the "Yeni" menu (K-246, K-024).
- **Empty start:** after open, every screen renders EMPTY — grids show the sheet's own headings and blank rows, counters
  "—", chip "Bağlı değil", create / edit controls answer "Önce tablolara bağlanın" (K-028, K-030, Q-45).
- **Connect panel:** the one button «Tablolara bağlan» (K-027); a strip ticking tables "Okunuyor · 3 / 7" with row
  counts; ends "Tablolara bağlı · HH:MM". A failed table stays blank with its own "Yeniden dene" (K-029). Google
  unreachable → nothing at all is shown: blank lists, "Tablolara ulaşılamadı", "Yeniden dene" (K-031).
- **Who is at the keyboard:** e-mail and password (Y-27, MIMARI §1). That selector is not authentication. The lock screen remains a device preference: "PIN'imi unuttum" (K-023), auto-lock (K-232), content hidden, not just inert, while locked (Q-80). The PIN hash is readable by the office and is not security.
- **Waiting list:** the amber chip and its list, the end-of-session dialog, the next-open dialog (K-039…K-041, K-043).
- **Device notices:** another device's save highlights the cell "<Kişi> <saat>'te değiştirdi"; "Av. …'in cihazında N
  yazılmamış değişiklik" (K-043); a device whose date differs from the others is warned (K-183).
- **Version band:** "Yeni sürüm yayımlandı · Yenile"; with waiting changes it opens their list first (K-237).
- **Routes** (K-242): `#bugun #dosyalar #dosya #muvekkil #takvim #belgeler #mali #hukuk #asistan #ayarlar`; no hash →
  `#bugun`; which dosya / müvekkil is open is app state, never in the URL; a belge is a window, not a route. Host-reserved
  names (`settings`, `sidebar`, `customize`, `upgrade`, `downloads`, `comment-*`) are never used (K-241).

## 2. User jobs

1. Open the app on a known device: see my profile, the empty shell, press «Tablolara bağlan», work.
2. Set up a brand-new device or a cleared browser: find the bağlantı dosyası and choose the person with e-mail and password. That choice is not authentication. PIN is not the login (Y-27, K-049).
3. Leave the desk: the lock screen is a device preference. The app locks itself after the office's minutes; I unlock with my PIN. That PIN is not the login.
4. Forget the lock-screen PIN: a partner confirms with their PIN and I set a new one, valid on every device (Y-21, Q-03, K-023). That reset is not the account login.
5. See at a glance whether everything I typed reached the sheets; fix what did not ("Şimdi yaz", "Benimkini yaz", …).
6. End the session without silently losing unwritten changes (K-040, K-041).
7. Trust that another lawyer's save, or a hand edit in the sheet, shows up without me pressing anything (K-035).
8. Know why a save waits when the office hits Google's quota (K-039, MIMARI §10).

## 3. Commands

Only writes to sheets are commands. Session operations (§3.6) change session state, browser storage or the app
database and are not planners, but each has a pure decision function with its own tests.

### 3.0 Shared guard `komutKapisi`

| Given (store, short) | Input | Expected |
|---|---|---|
| state `bagliDegil` | any command | Red `bagli_degil` |
| `DAVALAR` read-only (duplicate heading "ESAS NO") | `dosyaAlanDuzenle` on `D-0118` | Red `salt_okunur` p.sekme "DAVALAR" |
| `DAVALAR` lacks "KAPANIŞ NEDENİ" | `dosyaKapat D-0118` | Red `sutun_yok` [kapanisNedeni] p.adim "dosya.kapanisNedeni" |
| `MASRAF DEFTERİ` read-only, `DAVALAR` fine | `dosyaKapat D-0118` (does not touch Masraf) | passes the guard |

### 3.1 `pinBelirle` — set or change my own PIN

These PIN commands are the lock-screen preference already specified here. They are not a login. E-mail and password select who is at the keyboard, and that is not authentication (Y-27). The salted hash is readable by the office and is not security. This pass does not replace the selector and does not turn the PIN into a login.

- **Input:** `{komutId, kisi: string (KISA AD), tuz: string, ozet: string, eskiOzet?: string}`. The session hashes
  before planning: `ozet = SHA-256(tuz + ":" + pin)` with a fresh random `tuz`; `eskiOzet` = the old PIN hashed with
  the salt stored in EKİP. The raw PIN never reaches a planner, a log or a sheet.
- **Before hashing** (pure `pinBicimi(pin, tekrar)`): 4–6 digits → else `pin_bicimi`; the two entries equal → else
  `pin_eslesmiyor`.
- **Validation:** `kisi` is an active EKİP row → `kayit_yok`; `kisi === kim` → else `ortak_onayi_gerekli` (another
  person's PIN goes through `pinSifirla`); when EKİP already holds a PIN for `kisi`, `eskiOzet` must match it →
  `pin_yanlis`.
- **Plan:** `yaz EKİP[kisi] PIN: once → "<tuz>$<ozet>"`. ETKİNLİK line "PIN değişti · <kisi>" (no value).
- **kirli:** none. **Undo:** not offered (the old hash would come back; a PIN change is undone by changing it again).
- **Sources:** Q-03 (beats K-075's "no PIN fields in EKİP"), K-021, K-022, K-051; old: `docs/denetim/EKRAN-GOREVLERI.md`
  screen 9 (c)1, (c)18.

| Given (store, short) | Input | Expected |
|---|---|---|
| EKİP `AY` aktif, PIN ∅ | kisi AY, tuz t1, ozet h1 | `yaz EKİP[AY] PIN: ∅ → "t1$h1"` |
| EKİP `AY` PIN "t0$h0" | kisi AY, eskiOzet h0, tuz t1, ozet h1 | `yaz EKİP[AY] PIN: "t0$h0" → "t1$h1"` |
| EKİP `AY` PIN "t0$h0" | kisi AY, eskiOzet hX | Red `pin_yanlis` [eskiOzet] |
| EKİP `AY` PIN "t0$h0" | kisi AY, eskiOzet yok | Red `pin_yanlis` [eskiOzet] |
| EKİP `AY`, `SK` | kim AY, kisi SK | Red `ortak_onayi_gerekli` |
| EKİP has no `ZZ` | kisi ZZ | Red `kayit_yok` |
| EKİP `AY` AKTIF H | kisi AY | Red `kayit_yok` (passive member) |
| — | `pinBicimi("12a4","12a4")` | `pin_bicimi` |
| — | `pinBicimi("1234","1243")` | `pin_eslesmiyor` |
| — (edge) | `pinBicimi("000001","000001")` | ok (leading zeros kept; text, never a number) |

### 3.2 `pinSifirla` — a partner resets someone's PIN ("PIN'imi unuttum", "PIN'i sıfırla")

- **Input:** `{komutId, kisi, tuz, ozet, onaylayan: string, onaylayanOzet: string}` — `onaylayanOzet` = the partner's
  typed PIN hashed with the partner's salt from EKİP.
- **Validation:** `kisi` active → `kayit_yok`; `onaylayan` active, ≠ `kisi` → `ortak_onayi_gerekli`; the partner has a
  PIN and `onaylayanOzet` matches it → `pin_yanlis`.
- **Plan:** `yaz EKİP[kisi] PIN: once → "<tuz>$<ozet>"`; ETKİNLİK "PIN sıfırlandı · <kisi> · onaylayan <onaylayan>".
  Valid on every device at their next read of the bağlantı dosyası (Q-03).
- **kirli:** none. **Undo:** not offered.
- **Sources:** Q-03, K-023, K-233.

| Given (store, short) | Input | Expected |
|---|---|---|
| EKİP AY "t0$h0", SK "s0$g0" | kisi AY, onaylayan SK, onaylayanOzet g0, tuz t1, ozet h1 | `yaz EKİP[AY] PIN: "t0$h0" → "t1$h1"` |
| same | onaylayan SK, onaylayanOzet gX | Red `pin_yanlis` [onaylayanOzet] |
| same | kisi AY, onaylayan AY | Red `ortak_onayi_gerekli` |
| EKİP SK PIN ∅ | onaylayan SK | Red `pin_yanlis` (a partner without a PIN cannot confirm) |
| EKİP has no AY | kisi AY | Red `kayit_yok` |
| (edge) EKİP AY PIN ∅ (never set) | kisi AY, onaylayan SK ok | `yaz EKİP[AY] PIN: ∅ → "t1$h1"` |

### 3.3 `benimkiniYaz` — answer a conflict with my value

- **Input:** `{komutId, bekleyenId}`. The waiting item holds the conflict `{ref, alan, tablodaki, benimki}` from the
  executor (MIMARI §3 `cakisma`).
- **Validation:** item exists in this device's list → `kayit_yok`; it belongs to this person and device →
  `baskasinin` (K-043); its reason is a conflict → `cakisma_degil`.
- **Plan:** `yaz <ref> <alan>: tablodaki → benimki` (the new `once` is the sheet's value, so a third change in between
  is again a conflict). ETKİNLİK "Çakışma · Benimkini yaz · <kayıt> · <alan>" (K-080; no amount for Gelir / Masraf
  fields: the field name only).
- **kirli:** the rows the original command marked. **Undo:** normal.
- **Sources:** K-039, K-053, K-080, Y-07.

| Given (store, short) | Input | Expected |
|---|---|---|
| item b1: cakisma DAVALAR[D-0118] ESAS tablodaki "2026/42" benimki "2026/41", kim AY, cihaz k7 | b1 | `yaz DAVALAR[D-0118] ESAS NO: "2026/42" → "2026/41"`; kirli as original |
| item b2 reason `ulasilamiyor` | b2 | Red `cakisma_degil` |
| item b3 of device k2 | b3 | Red `baskasinin` |
| no item b9 | b9 | Red `kayit_yok` |
| (edge) item b4: cakisma on a Masraf GİDER | b4 | plan as above; ETKİNLİK line names "GİDER", no amount |

### 3.4 `tablodakiniKoru` — answer a conflict by keeping the sheet's value

- **Input / validation:** as `benimkiniYaz`.
- **Plan:** no data cell; only the ETKİNLİK line "Çakışma · Tablodakini koru · <kayıt> · <alan>" (K-080). The session
  drops the item when the plan is written (or, offline, when the line itself waits marked "bağlanınca yaz").
- **Undo:** not offered (nothing changed in the data).

| Given | Input | Expected |
|---|---|---|
| item b1 (conflict, ours) | b1 | plan with only the ETKİNLİK `ekle` |
| item b2 reason `dakika_siniri` | b2 | Red `cakisma_degil` |
| item b3 of device k2 | b3 | Red `baskasinin` |
| no item | b9 | Red `kayit_yok` |
| (edge) state `bagliDegil` | b1 | guard Red `bagli_degil`; the dialog offers "bağlanınca yaz" for the line |

### 3.5 `bekleyenVazgec` — discard unwritten changes ("Vazgeç", "Vazgeç ve kapat")

- **Input:** `{komutId, bekleyenIdler: string[], onay: boolean}` — `onay` is the second deliberate click of K-040.
- **Validation:** list non-empty → `zorunlu_alan` [bekleyenIdler]; `onay === true` → `onay_gerekli`; each item exists →
  `kayit_yok`; each is this person's and device's → `baskasinin`.
- **Plan:** one ETKİNLİK line per item "Değişiklikten vazgeçildi · <kayıt> · <alan> · <ne zaman yapılmıştı>" (K-040,
  K-080; values for non-money fields only). When the store is not connected the plan itself waits with
  "bağlanınca yaz" so the record of the discard is never lost. The session removes the items after planning.
- **Undo:** not offered — the dialog says "…kaybolur ve geri getirilemez." (K-040).

| Given | Input | Expected |
|---|---|---|
| items b1, b2 (ours) | [b1, b2], onay true | 2 ETKİNLİK `ekle` |
| items b1 | [b1], onay false | Red `onay_gerekli` |
| — | [], onay true | Red `zorunlu_alan` [bekleyenIdler] |
| item b3 of device k2 | [b3], onay true | Red `baskasinin` |
| (edge) item b5 is a group "kısmen yazıldı" with 3 steps | [b5], onay true | 1 line naming the group and its 3 remaining cells |

### 3.6 Session operations (not planners)

Each lists its pure decision function; those functions get vitest examples like the planners.

| Operation | What it does | Pure decision function |
|---|---|---|
| `ac()` (page open) | reads `kcd2:` keys and `bekleyenler/<cihaz>`; shows the next-open dialog BEFORE anything connects when this device holds items of earlier sessions (K-041) | `acilisDurumu(tarayici, bekleyen) → "ilk_kurulum" \| "profil_sec" \| "onceki_oturum" \| "bos_kabuk"` |
| `baglan()` | the button: reads the bağlantı dosyası. E-mail and password select who is at the keyboard; that is not authentication, and PIN is not the login (Y-27, §6 O-01). Delivers items marked "bağlanınca yaz" before their file is read, then reads Müvekkiller → dosya lists → Duruşmalar → app records → Gelir → Masraf, one request per file, at most two in flight; integrity checks at every connect; a table appears only when its read passed (K-026…K-029, K-033, K-066) | `okumaSirasi(baglanti)`, `tabloHazirMi(okuma, denetim)` |
| `yenile(neden)` | "Yenile" = full re-read; also visible again / awake after > 2 min (K-036, K-037); midnight or year end counts as a new day (K-038) | `yenilemeGerekliMi(son, simdi, gorunur)` |
| peer save | another device announces the kayıt nos it wrote; this device re-reads only those rows (MIMARI §10) and highlights the changed cells | `etkilenenSatirlar(bildirim, store)` |
| background refresh | Drive change listing each minute; core files every 5 min, Gelir and Masraf every 15 min (K-035) — paused while hidden and while not connected | `siradakiOkuma(zamanlar, simdi, pay)` |
| `baglantiyiKes()` | back to the empty shell (lists empty again in view); with waiting items opens the end-of-session dialog first (K-036, K-040) | `oturumSonuKontrolu(bekleyen, kirliFormlar)` |
| `profilSec(kisi)` / `cikisYap()` | same end-of-session guard; "Çıkış yap" also clears this device's chats and unsaved drafts (Q-08) | same |
| `kilitle()` / `kilidiAc(ozet)` | lock hides the app (`visibility: hidden`, form state kept, Q-80); saves and retries go on behind it (K-024) | `pinDogruMu(store, kisi, ozet)`, `kilitZamaniMi(sonEtkinlik, simdi, dakika)` |
| waiting-list buttons | "Şimdi yaz" (retry all but conflicts and quota waits), "Yeniden dene" (one), "Bağlanınca yaz" (next-open dialog), "Listeyi kopyala" (in the click handler) | `yenidenDenenebilir(oge, simdi)`, `bekleyenMetni(liste)` |
| device presence | `cihazlar/<cihaz>` = `{kim, since, at, saat}` written at connect, on each save and on a heartbeat; removed at disconnect | `aktifCihazSayisi(cihazlar, simdi)`, `saatFarkiVarMi(cihazlar)` |
| quota | each device's share = 48 / active devices per minute; order: saves, then the user's refresh, then background reads; a quota answer backs off and the item shows "Dakikalık sınır — N sn sonra denenecek" (MIMARI §10, K-045) | `kotaPayi(aktif)`, `istekSirasi(kuyruk)`, `beklemeSuresi(deneme, googleSn)` |

## 4. Queries

### `cipDurumu(oturum, bekleyen, cihazlar) → Cip`

`Cip = {durum: "bagli_degil" | "okunuyor" | "bagli" | "yenileniyor" | "ulasilamadi", metin: string, ton: "notr" | "iyi"
| "uyari" | "hata", sayac?: {okunan: number, toplam: number}, bekleyen: number, digerCihazlar: {kim: string, n:
number}[]}`. Waiting items of this device turn the chip amber whatever the state ("N değişiklik tabloya yazılamadı");
a banner line appears when the oldest waits more than 2 minutes (K-039).

- `{durum: okunuyor, 3/7}`, no items → `{durum:"okunuyor", metin:"Okunuyor · 3 / 7", ton:"notr"}`.
- `bagli` at 14:02, 2 items, oldest 3 min, device k2 of `SK` holds 1 → `{metin:"2 değişiklik tabloya yazılamadı",
  ton:"uyari", bekleyen:2, digerCihazlar:[{kim:"SK", n:1}]}` and `bant: true`.

### `bekleyenListesi(bekleyen, kim, cihaz) → BekleyenSatir[]`

`BekleyenSatir = {id, kayitNo, alan, yeniDeger: string | null, at, kim, neden: HataKodu, nedenMetni, eylemler:
("simdiYaz" | "yenidenDene" | "vazgec" | "benimkiniYaz" | "tablodakiniKoru")[], grup?: {ad, kalan: number}}`. Only
this person's items on this device are actionable; others are listed read-only by count (K-043). Money fields show
`yeniDeger: null` in copies leaving the device ("Listeyi kopyala") — the lawyer sees the value on screen.

- item `cakisma` → `eylemler: ["benimkiniYaz","tablodakiniKoru","vazgec"]`, `nedenMetni: "Tabloda bu hücre değişmiş"`.
- item `dakika_siniri` with 40 s left → `["vazgec"]` and `nedenMetni: "Dakikalık sınır — 40 sn sonra denenecek"`.

### `oturumSonuOzeti(bekleyen, kirliFormlar) → {n: number, satirlar: BekleyenSatir[], formlar: {ad: string}[]}`

For "Tabloya yazılmamış N değişiklik var" (K-040): an open, unsaved form counts as one item ("Forma dön").

- 1 waiting cell + open "Yeni görev" form → `{n: 2, formlar:[{ad:"Yeni görev formu — kaydedilmedi"}]}`.

### `acilisDurumu(tarayici, bekleyen) → "ilk_kurulum" | "profil_sec" | "onceki_oturum" | "bos_kabuk"`

- no `kcd2:baglanti` → `ilk_kurulum`; pointer but no `kcd2:profil` → `profil_sec`; items with `oncekiOturum` →
  `onceki_oturum`; otherwise `bos_kabuk`.
- (edge) storage throws on read → `ilk_kurulum` with `uyari: "depolama_yok"` (every call may throw, MIMARI §8).

### `kilitZamaniMi(sonEtkinlik, simdi, dakika) → boolean`

`dakika` from AYARLAR `otomatikKilit` (office-wide, 1–240; outside the range or unreadable → 15). True when
`simdi − sonEtkinlik ≥ dakika`. Example: last key press 09:44, 15 min, now 10:00 → `true`.

### `rota(hash) → Rota`

`"#dosyalar"` → `"dosyalar"`; `""`, `"#"`, `"#bilinmeyen"` → `"bugun"`; `"#dosya"` without an open dosya in app state →
`"dosyalar"`.

## 5. Inbox items produced

| Kind | Class | Trigger | Buttons |
|---|---|---|---|
| `tablo-degisti` | veri | a waiting item with reason `cakisma` | Benimkini yaz (§3.3) · Tablodakini koru (§3.4) |
| `bekleyen-takildi` | veri | a waiting item that will not go by itself: `satir_yok`, `baslik_degismis`, or refused on retry | Listeyi aç · Vazgeç (§3.5) |
| `numara-iki-kez` | veri | a kayıt no on two rows at connect → those rows read-only (MIMARI §5) | Tabloda aç |
| `numara-yok` | veri | a row with content and no kayıt no (MIMARI §5) | Numara ver (see O-08) · Tabloda aç |
| `baslik-sorunu` | veri | heading missing / doubled, wrong locale, tab missing, newer format → tab read-only (K-064, MIMARI §6) | Tabloda aç · Tablo düzeni güncellemesi (when a step exists) |
| `okunamadi` | veri | a value that does not parse (date, amount, dropdown) (K-066) | Tabloda aç · Düzelt (the owning slice's field edit) |
| `toplu-degisiklik` | veri | > 15 rows or a whole column differ from the previous read (K-067) → writes to that tab wait | Önizle ve onayla · Tabloda aç |
| `paylasim` | veri | a bound file shared by link (K-090) | Tabloda aç |

The full inbox registry (every kind of every slice) is in `bugun.md` §5.

## 6. Açık sorular

- **O-01 — PIN at login.** Settled by Y-27 and MIMARI §1: e-mail and password select who is at the keyboard, and that is not authentication. PIN is only a lock screen, not security (O-10, Y-21). The old order that asked for a PIN before other files were read is not a login.
- **O-02 — Bağlantı dosyası pointer.** MIMARI §8 keeps it in browser storage (`kcd2:baglanti`); Q-01's default kept it
  in shared app storage so a fresh device finds it. With MIMARI, every new device and every cleared browser is set up
  once with "Bağlantı dosyasından kur" (paste the link). MIMARI applied; owner to confirm the cost.
- **O-03 — Peer refresh granularity.** K-035: a peer's save makes the others re-read that FILE. MIMARI §10: peers re-read
  only the changed ROWS. MIMARI applied; reading single rows by kayıt no needs the row position, which only a read of
  the kayıt-no column gives — the cost (1 or 2 requests) is a Phase 0 measurement.
- **O-04 — Leave-page warning.** MIMARI §8: when the app database is unreachable "closing the page warns". K-042: the
  design assumes the frame refuses that warning. Default: try the warning; never rely on it; the amber chip and the
  end-of-session dialog stay the protection.
- **O-05 — What else is stored.** K-032 lets chats, unsaved drafts, the Agent text cache and the last document selection
  survive a close; MIMARI §8's whitelist does not name them. They belong to the belge / asistan slices; the whitelist
  test must know them before those slices are built.
- **O-06 — Who may confirm a PIN reset.** K-023 says "a partner"; EKİP ROL has Yönetici · Avukat · Stajyer · Sekreter;
  K-021 forbids per-person permissions. Default: any other active member with a PIN. Settled: Y-21.
- **O-07 — Planner context.** MIMARI §4 gives a planner `(store, girdi, simdi, kim)`. It also needs a `komutId` (taken
  from `girdi`, §0) and this device's tag for new numbers (taken from `store.cihaz`, the session store being per
  device). Owner of MIMARI to confirm or add a fifth argument.
- **O-08 — Numbering a hand-typed row.** MIMARI §5: a hand-typed row without a number gets an inbox item "Numara ver".
  K-071 had the lease holder number it automatically. MIMARI applied. But a `RowRef` addresses a row only by kayıt no,
  so "Numara ver" cannot be planned with the current `Adim` union; it needs a row-position step guarded by the row's
  content (`once` of every non-empty cell). To be added to MIMARI §3 or the button cannot exist.
- **O-09 — EKİP identity and PIN column.** EKİP has no kayıt-no column (K-075: KISA AD, AD, ROL, BURO, E POSTA, AKTIF).
  Default: KISA AD is EKİP's identity and the format step adds a "PIN" column holding `<tuz>$<özet>`. For the data
  contract (`docs/sozlesme/`).
- **O-10 — Auto-lock default.** K-232 fixes the range 1–240 minutes office-wide; no default minute is decided (the old
  prototype offered 5 / 15 / 60 per device). Default 15. Owner to confirm.

## 7. Codes used

Refusals: `bagli_degil` "Önce tablolara bağlanın" · `salt_okunur` "Bu tablo şu an yalnız okunabilir: {sekme}" ·
`sutun_yok` "Bu tablo güncellenmeli: {alan} sütunu henüz yok" · `zorunlu_alan` "{alan} boş bırakılamaz" ·
`kayit_yok` "Kayıt bulunamadı" · `pin_bicimi` "PIN 4–6 rakam olmalı" · `pin_eslesmiyor` "İki PIN aynı değil" ·
`pin_yanlis` "PIN doğru değil" · `ortak_onayi_gerekli` "Bunun için bir ortağın PIN'i gerekir" · `baskasinin` "Bu
değişiklik başka bir cihazın; yalnız orada karar verilir" · `cakisma_degil` "Bu satırda çakışma yok" · `onay_gerekli`
"Onaylamak için bir kez daha basın".

Waiting reasons (`bekliyor` / `kismen` `kod`): `ulasilamiyor` "Google'a ulaşılamıyor" · `dakika_siniri` "Dakikalık
sınır — {sn} sn sonra denenecek" · `cakisma` "Tabloda bu hücre değişmiş" · `satir_yok` "Satır tabloda bulunamadı" ·
`baslik_degismis` "Tablonun başlıkları değişmiş" · `dogrulanamadi` "Yazıldı ama geri okunamadı; yeniden denenecek" ·
`grup` "Kısmen yazıldı · Devam et / Vazgeç".

Warnings: `depolama_yok` "Bu tarayıcı ayarları saklayamıyor; her açılışta yeniden sorulur".

Browser storage keys: `kcd2:baglanti`, `kcd2:profil`, `kcd2:cihazId`, `kcd2:tercihler`. App database keys:
`bekleyenler/<cihaz>`, `cihazlar/<cihaz>`, `kiralar/<is>`, `yanetkiler/<cihaz>` (MIMARI §8, Y-04, Q-73).

Browser journeys touched (MIMARI §11): fresh device and connect · undo · conflict · a second device · the waiting
list across a reload.
