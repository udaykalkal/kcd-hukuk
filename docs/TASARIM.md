# KCD Hukuk 2.0 — Design standard

How every screen of the program must look and which parts it is built from. Written from the code of release 2.19
(`src/ui/gorunum/tokens.css`, `src/ui/ds/`, `araclar/stilKontrol.mjs`). Where the standard and the code differ, this file
says so in the section "Where the code is not there yet". The architecture is in `docs/MIMARI.md`.

## 1. The eight points

The owner's standard (1 December 2026): Apple-like, clean, clear, simplified, no confusion. A screen is not done until all
eight are true on the real screen at 1440 px and 390 px, in light and in dark. The verifier writes one line per touched
screen in the release's evidence file.

1. **One thing leads.** In five seconds a lawyer can say what the screen is for and what to press. At most one filled button.
2. **Content before controls.** The first screenful shows the lawyer's own data, not notices, switches or tools. At most 7
   controls are visible before the first row of content.
3. **Air.** Spacing only from the scale (below). Text never touches an edge, cards are never nested, one hairline or one gap
   separates things, never both.
4. **Quiet colour.** Black and two greys for text, one blue for action; green, amber and red only for state. No coloured rail,
   chip or tile that does not carry a meaning the lawyer can name.
5. **One type ramp, two weights.** Titles are not bold body text. ALL CAPS only where a court name is officially written so.
6. **Same thing, same place, same word.** Closing a window is "Vazgeç" or ×; the saving button is on the right; a destructive
   button is red and says what it does ("Dosyayı kapat", never plain "Kapat").
7. **Nothing clipped, nothing jumping.** No cut letters, no scroll arrows on tab strips, no floating box leaving the paper, no
   layout shift when data arrives.
8. **Words a lawyer would say** (glossary in §6): dates as 01.12.2026, no file extensions, no codes.

Rules that follow from them:

- Filled blue is used once per screen or window. Everything else is tinted (secondary) or plain text. A destructive action is
  red, last in a menu, after a divider.
- A menu has at most 8 lines in at most 3 groups; more than that is a sheet with a form.
- A choice of more than 12 items is searched, not scrolled (clients, files, courts): `AramaliSecim`.
- Nothing is chosen for the lawyer: a picker, a type or a date that matters starts empty ("Seçin").
- One name for one thing: the assistant is "Asistan" everywhere.
- No card inside a card, no two notices that say the same thing, no empty row that only says "boş".

## 2. Tokens

All in `src/ui/gorunum/tokens.css`; one set for light and dark (`light-dark()` follows the colour scheme). A screen's style
sheet writes `var(--…)`, never a raw number or colour for these things.

**Control heights: three.**

| Token | Value | Used for |
|---|---|---|
| `--h-sm` | 28 px | a control inside a card or a row; text actions |
| `--h-ctl`, `--h-btn`, `--h-field` | 32 px | the default button, field, segment |
| `--h-touch` | 44 px | a finger |

At 899 px and below `--h-sm`, `--h-ctl`, `--h-btn` and `--h-field` all become 44 (the media query in `tokens.css`; the older
text said 768). `--h-row` (40 px; the density setting in `boyut.css` makes it 32, 40 or 48) is a list row, not a control.

**Radius:** `--r-xs` 4 (a bar, a thin marker), `--r-sm` 6, `--r-ctl` 8 (control), `--r-field` 10, `--r-tile` 10, `--r-card` 12,
`--r-menu` 14, `--r-pill` 999.

**Spacing** (`--s-*`, a 4 px grid): 1 = 4, 2 = 8, 3 = 12, 4 = 16, 5 = 20, 6 = 24, 8 = 32, 10 = 40. The standard's scale is
4, 8, 12, 16, 24, 32; 20 and 40 exist in the tokens and are used. Also `--page-x` 24 (16 on a phone), `--gap-section` 32,
`--pad-card` 14.

**Type** (every size is a `rem` clamp that grows with the window; the phone block under 600 px has its own values). Desktop
range in px at a 16 px root:

| Token | px | Meant for |
|---|---|---|
| `--fs-12` | 11–11.5 | caption: badges, chart values (`--fs-11` is an alias) |
| `--fs-13` | 12–12.5 | footnote: capsules, meta (`--fs-sub` is an alias) |
| `--fs-14` | 13–13.4 | body (`--fs-callout` has the same value) |
| `--fs-16` | 13–14 | a card title, a list row's title |
| `--fs-title3` | 14–16 | a window title |
| `--fs-20` | 16–18 | a section title |
| `--fs-28` | 20–24 | a record's large title (`--fs-26` is a legacy name) |
| `--fs-large` | 18–21.6 | the page title in the top bar |
| `--fs-display` | 24–28 | the two big dates |
| `--fs-figure` | 18–22.4 | a figure in a tile |
| `--fs-paper` | 15.5–18.6 | document text (`--font-paper`, Source Serif 4) |

**Weights:** `--w-400` and `--w-600`; `--w-500` is an alias of 400 and `--w-700` of 600, so only two weights are drawn.
Interface font `--font-ui` (SF Pro / system), paper font `--font-paper`.

**Colour:** `--canvas`, `--surface`, `--ink`, `--ink-2`, `--ink-3` (text), `--line`, `--accent-*` (one blue, the look's accent),
`--good`, `--warn`, `--bad` with `-fill` and `-wash` variants for state, `--fill` and `--tint` for quiet and secondary
buttons, and the named tones `--ton-*` for kinds and stages. Text colours are Apple's accessible variants (4.5:1, checked by
`paletler.test.ts`). `araclar/renk.mjs` (part of `npm run kontrol`) fails on a hex colour outside `tokens.css`.

**The side menu (release 2.20, decision D-2).** In the default palette (stored id `gokyuzu`) the rail is neutral: a light grey column, grey words, the chosen place a white tile
with the accent's words, the logo a dark tile (in dark mode a black column with an accent tint on the chosen place and a white logo tile). The earlier saturated rail is the palette
**Klasik mavi** (`data-palet="klasik"`), and `lagun`, `zumrut`, `alacakaranlik` keep their saturated rail exactly; `pudra` is untouched. A lawyer who stored a palette keeps it. The picker lists Klasik mavi (`ayarlar/tercih.ts`). `paletKontrast.test.ts` checks every palette in light and dark; the default and Pudra meet 4.5:1, while
the four saturated palettes keep two known weaker places as floors (light: white words on the rail's search field and a hovered place, 3.4 to 4.4:1; dark: the white logo mark on the accent tile, 1.99 to 3.65:1).

## 3. The shared components (`src/ui/ds/`, imported from `../../ds`)

Props are as in the code; a `?` is optional. "See it" names a screen of the made-up office (`npm run sahte`, then
`npx vite preview --outDir dist-sahte`; `?sahte=vitrin` adds the show layer of files and hearings).

- **`Pencere` + `PencereAlt`** — the one window. `Pencere`: `baslik`, `altBaslik?`, `ikon?`, `onKapat`, `boyut?: "S" | "M"`
  (480 / 640 px, centred; `"L"` 880 and `"XL"` 1120 still exist for screens not yet moved), `kenar?` (side sheet, 480 px, from the
  right, for long pickers), `disKapatir?` (default true; false keeps a half-filled form open on a stray click), `alt?`, `sinif?`.
  `PencereAlt`: `onVazgec`, `vazgec?` ("Vazgeç"), `eylem?` (the one filled action), `onEylem?`, `form?` (id of the body's form),
  `tehlike?` (red; the words must name the thing), `devreDisi?`, `calisiyor?`. Footer order is always Vazgeç, then the action.
  `<Pencere baslik="Not ekle" boyut="S" onKapat={kapat} alt={<PencereAlt onVazgec={kapat} eylem="Kaydet" form="not-formu" />}>…</Pencere>`
  See it: file page › ⋯ › Dosyayı düzenle…; ⋯ › Dosyayı kapat (red action).
- **`AramaliSecim`** — searchable picker. `id`, `etiket`, `secenekler: { id, ad, kod?, ek? }[]`, `deger` (chosen id, "" = nothing),
  `onDegis(id)`, `yerTutucu?`, `bosMetin?`, `devreDisi?`, `sinir?` (rows drawn, 50), `gorunenAd?`. `secimSuz(secenekler, sorgu)` is the
  same filter as a function. Typing filters (Turkish letters folded; name and code), Enter chooses only while the list is open,
  Escape closes the list only; opening or leaving chooses nothing.
  `<AramaliSecim id="dd-muvekkil" etiket="Müvekkil" secenekler={adaylar} deger={no} onDegis={setNo} />`
  See it: file page › ⋯ › Dosyayı düzenle… › Müvekkil; the client in the money forms (Yeni › Tahsilat, Masraf, Anlaşma); the file in the hearing form.
- **`TarihAlani`** — the one date field. `id`, `deger` (ISO `2026-12-01` or ""), `onDegis(iso)`, `simdi?`,
  `kisayol?: boolean | "bugun" | "dun" | "yarin"` (true = a "Bugün" shortcut; `"dun"` for a service date; `"yarin"` only where a day to come is
  usual, never in money forms), `takvim?` (calendar button inside the field), `etiket?`. Helpers `tarihMetni`, `tarihCoz`.
  `<TarihAlani id="ts-tarih" deger={tarih} onDegis={setTarih} simdi={simdi} />` — See it: Yeni › Duruşma; Hukuk › Süre hesabı (service date, quick choice "Dün").
- **`ParaAlani`** — money field: `id`, `deger`, `onDegis(metin)`, `etiket?`, `tamla?`; `paraBicimle`, `paraKurus`, `kurusMetni`.
- **`DosyaAlani`** — the program's own file chooser (no native "Choose file"): `id`, `etiket`, `dosya: File | null`,
  `onDegis`, `kabul?`, `yerTutucu?`, `devreDisi?`. Shows the name without extension, the size and "Kaldır".
  *No screen uses it yet.*
- **`Segment`** — compact, left-aligned tab row or choice; fades where it does not fit, no arrow. `etiket`,
  `secenekler: { id, ad, sayi?, ikon? }[]`, `deger`, `onDegis`, `tur?: "sekme" | "secim"`, `panel?(id)`.
  `<Segment etiket="Dosya sekmeleri" secenekler={SEKMELER} deger={sekme} onDegis={setSekme} />` — See it: the file page's tab row;
  the document window's side tabs (Asistan, İçtihat, Kontrol, Belge). The older `Sekmeler` (with arrows) is still used by Ayarlar.
- **`Tablo`** — table. `ad`, `etiket`, `sutunlar: TabloSutun[]` (a column has `id`, `baslik`, `hucre`, `satirBasi?`, `alta?`),
  `satirlar`, `anahtar`, `sinif?`, `satirAc?(satir)` (the whole row is the target), `satirEylemi?` (spoken description). Empty cells are
  drawn blank; a column marked `alta` moves under the name when the table is narrower than 560 px; rows are 40 px, 44 on touch.
  See it: Belgeler › Şablonlar; Mali › Müvekkile göre and Masraf defteri; a client page › Mali.
- **`BosAlan`** — the one empty state: `metin` (one line), `eylem?: { ad, onClick } | { ad, adres }`, `boyut?: "sayfa" | "satir"`.
  (`BosDurum` is the older one.) See it: a client page with nothing open.
- **Toast and field error** (`Bildirim.tsx`) — `ToastSaglayici` is mounted once in the shell; a screen calls
  `const goster = useToast(); goster({ metin, tur?: "bilgi" | "tamam" | "hata", eylem?: { ad, onClick } })`. It leaves after 5 s (12 s
  with an action) and at once on the next page; one at a time. A field error: `alanHataOzellikleri(id, hata)` on the field and
  `<AlanHatasi id hata />` under it. *No screen calls `useToast` or `AlanHatasi` yet.*
- **`HesapCetveli`** — the one result of a calculator (release 2.20). `sonuc: HesapSonucu | HesapReddi` (from `servis/hesapSonuc.ts`), `ad?`, `karsi?: { ad, sonuc }` (a second scenario: the box "A · B · Fark" compares
  the results), `eylemler?: { anahtar, ad, onClick?, ana?, devre? }[]` (drawn once each, in order; only the first `ana` is filled; none passed, none drawn), `yazdir?: { baslik, girdiler?, simdi }`, `yapiskan?` (on a phone a quiet fixed
  pill with the main figure while it is out of view). It draws the main figure, at most three summary figures (any more as one quiet line), a ledger (No · Adım with its formula · Dayanak · Tutar), the tariff day once
  ("avukat onayı bekliyor" in amber when a row waits), the temporary-figure note once, the basis and the warnings; a refusal is one calm line. Print is its own A4 sheet. See it: the made-up build's show page `?cetvel`. Drawn by `HesapEkrani` (`ui/ekranlar/hukuk/`), the one calculator page that replaced `GenelHesap` and `ModulSayfasi`; beside it `TabloYanEditor` is the table editor (side sheet).
- **`Anahtar`** (switch): `etiket`, `acik`, `onDegis`, `aciklama?`, `devre?`.
- **Cards and rows:** `Bolum` (`baslik`, `eylemler?`, `etiket?`), `FormKarti` and `FormSatiri` (`etiket?`, `htmlFor?`, `not?`),
  `ListeKarti` and `ListeSatiri` (`ton`, `baslik`, `alt?`, `sag?`, `href?`, `onClick?` …) with `Kapsul` (a tone chip), `RakamKarti`
  and `RakamKutusu` (figure tiles), `Kart` and `SayfaliListe` (Ayarlar).
- **Charts and state:** `Cubuklar` (bars: `ad`, `ozet`, `veri`, `yon`, …), `Avatar` (`ad`, `foto?`, `boyut?`), `YerTutucu`
  (loading rows), `BekleSatiri` (waiting line with an optional `onVazgec`), `Dugme`, `HataKutu`, `NedenSatiri` (a reason line).
- **Side panel:** `YanPanel`, `YanDugme`, `useYanKontrol`, `useYanYana`, and the draggable divider `Ayirici` / `useBolme`.

The Yeni window (`src/ui/app/YeniMenu.tsx`) shows the eleven kinds at once under three headings, marks the last kind used and
never chooses for the lawyer; opened from a file or client it goes straight to the form.

## 4. The style check

`araclar/stilKontrol.mjs` reads every style sheet in `src/ui/gorunum/` and fails when a sheet

- gives a control (button, field, select, segment, tab, menu item) a `height` or `min-height` that is not `--h-sm`,
  `--h-ctl`/`--h-btn`/`--h-field` or `--h-touch` (or `auto`, `0`, `100%`, `fit-content` and the like);
- writes a raw `border-radius` instead of `--r-*`;
- writes a raw `font-size` instead of `--fs-*`.

The sheets that still carry old values are listed with a number per sheet in `ISTISNA` inside the script; a sheet may have that
many and not one more. When a sheet is cleaned the number is lowered (the script prints "listeyi indirin" as a reminder, exit
code still 0). Run:

```bash
node araclar/stilKontrol.mjs            # exit 0: "stil: denetim yükseklikleri, köşe yarıçapları ve yazı boyutları jetonlardan"
node araclar/stilKontrol.mjs --say      # prints the count per sheet as JSON
npx vitest run araclar/stilKontrol.test.mjs
```

Exit 1 prints each offending line and "stil: N sorun". **The check is not part of `npm run kontrol` or `npm run tam`
(`package.json` does not call it): run it by hand before calling a style change done.**

## 5. Where the code is not there yet

- Raw radius, size or height values remain in the sheets listed in `ISTISNA` (for example the print sizes of
  `hesapYazdir.css`, 17 of them).
- Windows in size `L` and `XL`, the old `Sekmeler`, `BosDurum` and the native selects of some forms remain on screens that no
  lane has moved yet.
- Type: the ramp has more tokens than the "six sizes" of point 5 (several are aliases of each other, and the names no longer
  match the pixel sizes: `--fs-16` is 13–14 px). Merging them needs `src/ui/gorunum/yaziOlcegi.test.ts` to be relaxed.
- The first-screenful limit of point 2 (7 controls) is not met on every screen; the lane evidence files name the ones measured.

## 6. Glossary: the words a lawyer sees

Taken from the screens (`src/ui/`). Use these; do not invent a second word.

| Word | Means | Not |
|---|---|---|
| **Asistan** | the model-assisted helper (page, a file's side panel, the document window's tab) | Agent, Dosya asistanı, Yapay zekâ modeli |
| **Hızlı**, **Ayrıntılı** | the office's two named models in the old setting; more names may exist as **roller** (roles) | a model or provider name |
| **yedek model** | said under an answer when a later model of the office's list answered | — |
| **Dosya** | one case file (dava, icra, soruşturma, arabuluculuk) | kayıt satırı, "row" |
| **Müvekkil** | the client | — |
| **Sorumlu avukat**, **Büro** | who owns the file; which office | — |
| **Süre** | a deadline; **Süre ekle** opens the deadline form filled, nothing is saved until the lawyer saves | — |
| **Tebligat** | a service of papers; **Evraktan kontrol ettim** is the lawyer's tick | — |
| **Duruşma**, **Sonucu gir** | a hearing; entering its result | — |
| **Taslak** | a draft of a paper, kept on this device until **Drive'a kaydet** | — |
| **Sunuldu** | marked as filed (UYAP, mail or by hand); the program sends nothing itself | — |
| **Şablon**, **Bununla yaz** | an office template and the button that starts a draft from it | .udf names, raw file names |
| **İçtihat**, **Emsal bul**, **Atıf kontrolü** | the case-law search; finding relevant decisions; re-reading cited decisions | — |
| **Kontrol**, **Alanlar** | the checks of a draft; the open fields of a template | — |
| **Dosyayı kapat** (red), **Yeniden aç** | closing a file with a reason; reopening | plain "Kapat" |
| **Yanlış açılan dosyayı kaldır** | removes a file opened by mistake (archived, never deleted) | Sil |
| **Devam dosyası** | a continuation file (appeal, enforcement) opened from a file | — |
| **Vazgeç**, **Kaydet**, **Kaydedildi / Kaydedilmedi** | cancel; save; what the screen says after a write | — |
| **Bekliyor**, **Yeniden dene** | a change waiting to be written; try again | — |
| **Bakım** | maintenance: nobody can write | — |
| **Ortak bilgisayar** | a shared computer: nothing is kept on it | — |
| **Gündem** | the legal agenda from Resmî Gazete | — |
| **Ofis onayı bekliyor** | a figure the office has not approved yet | — |
| **Gözden geçirilecek bilgi** | records in the database that the program thinks need a look (Ayarlar › Veri) | "düzeltme önerisi", "öneri" |
| **Bu bilgisayarda saklanıyor** | a draft not yet saved to Drive is kept on this computer | "Kişisel cihazda şifreli kurtarma" |
| **Asistana dön** | the way back from the document window opened inside a file | "Dosya sohbetine dön" |
| **Şablon türü** | the file kind of a template as a chip: **Word**, **UDF**, **Metin**, **Google Docs** | ".udf", ".docx", file endings |
| **Bu türde şablon yok** | said when the chosen kind has no template, with a link to **Şablon klasörü** | an empty table |
| **Neden yazın**, **Tutarı yazın**, **Ne yapılacağını yazın** | a required field says what is missing, in words, under itself | "Bu alan boş bırakılamaz. Alan: neden" |
| **Paragraf kopyalandı**, **Onaylanan değer kaydedildi** | a passing notice: a toast that leaves by itself after a few seconds or on the next page | a line that stays on the page |

### Words that are never on a screen (checked by `src/ui/kelimeler.test.ts`)
`Agent`, `Dosya asistanı`, `Dosya sohbeti`, `Yapay zekâ`, `Free`, `uno`, `düzeltme önerisi`, `Kişisel cihazda şifreli kurtarma`, `Konu sözcüğü örtüşen`, and (by `dilYasaklari.test.ts`) program talk such as `bu okumada`, `yazma kapalı`, `iskelet`, and "satır" for an office record. A template is shown by its name (`sablonAdi`): no file ending, `_` as a space, Turkish capitals (`Işe ıade dava dilekçesı.udf` reads **İşe iade dava dilekçesi**).
