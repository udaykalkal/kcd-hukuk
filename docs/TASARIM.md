# KCD Hukuk 2.0 — Design standard

How every screen of the program must look and which parts it is built from. Rewritten for release 2.21 (the design pass; foundations lane)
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
4. **Quiet colour, rich tints.** Black and two greys for text, the look's colour for action; orange and red only for state. Lists and tables carry
   tinted tiles, initials and soft pills (§2); no coloured rail or chip that carries no meaning the lawyer can name.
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
sheet writes `var(--…)`, never a raw number or colour for these things. The shared parts' own rules are in `src/ui/gorunum/ds.css`
(loaded last).

**Control heights: three.** `--h-sm` 28 (a control inside a card or a row, text actions), `--h-ctl` / `--h-btn` / `--h-field` 32,
`--h-touch` 44. At 899 px and below the first four all become 44. `--h-row` (40; 32 / 40 / 48 by the density setting) is a list row.

**Radius:** `--r-xs` 4, `--r-sm` 6, `--r-ctl` 8 (control), `--r-field` 10, `--r-tile` 10 (icon tile, initials), `--r-card` 14 (card, table),
`--r-menu` 14 (menu, window), `--r-pill` 999. **Spacing** (`--s-*`, 4 px grid): 4, 8, 12, 16, 20, 24, 32, 40; `--page-x` 24 (16 on a phone).

**Surfaces.** Canvas `#F5F5F7` (dark `#000`); a card is white (dark `#1C1C1E`) with a hairline `--line` (`rgba(60,60,67,.12)`, dark
`rgba(84,84,88,.58)`, 0.5 px on a sharp screen) and the soft shadow `--card-shadow-lift` (none in dark). `--line-strong` is a control's own
edge or a divider that must be seen. A card never sits inside a card.

**Type ladder** (rem, so the browser's own text size stays in charge; the phone block under 600 px adds about one pixel to the small steps):

| Token | px (phone) | Meant for |
|---|---|---|
| `--fs-large` (= `--fs-page`) | 30 (28) / 700, `--ls-large` −.03em | the page title, once per page (`SayfaBasligi`) |
| `--fs-28` (= `--fs-26`) | 26 (24) | a record's title |
| `--fs-title3` | 17 | a window title |
| `--fs-20` | 18 (19) | a larger section title |
| `--fs-16` | 15 (16) / 600 | a section or card title (no longer the body size) |
| `--fs-14` (= `--fs-callout`) | 14 (15) | body and a list row's title (600) |
| `--fs-13` | 13 | small: capsules, helper lines |
| `--fs-sub` | 12.5 (13) | meta: a row's second line |
| `--fs-12` (= `--fs-11`) | 12 | meta: badges, chart values |
| `--fs-display`, `--fs-figure`, `--fs-paper` | 28, 22, fluid | the two big dates, a figure in a tile, document text |

**Weights:** `--w-400` body, `--w-550` buttons, labels and tabs (`--w-500` is its old name), `--w-600` titles of rows and sections,
`--w-700` the page title. Dates and money use tabular numbers (`.num`, `font-variant-numeric: tabular-nums`; `Para`, `TarihHucresi`).

**Colour.** `--ink`, `--ink-2`, `--ink-3` (text), `--accent-*`, `--good`, `--warn`, `--bad` (+ `-fill`, `-wash`), `--ton-*` (kinds and stages).
`araclar/renk.mjs` fails on a hex colour outside `tokens.css`.

**The six looks.** Klasik mavi (the base, no attribute on `<html>`; new users start here), Grafit, Lagün, Zümrüt, Alacakaranlık, Pudra
(`tercih.ts`; Gökyüzü is removed and a stored `gokyuzu` reads as `klasik`). Each look sets `--accent` (text on surface and on tint, 4.5:1),
`--accent-fill` (the bright colour), `--accent-solid` (a filled button; white words in light, black in dark, 4.5:1) and the five kinds;
everything else is derived: `--tint` (12 % of the fill), `--tint-hover`, `--ring` (the focus ring, 32 %). Klasik mavi: accent `#0058D0`, fill
`#0A6CF0`, side menu `#0B4FC4`. Grafit: accent `#3A3A3F`, fill `#636368`, neutral side menu. A selected or hovered state (menu line, side
menu place, tab, chosen option) uses the tint, never a solid block of the accent. `paletKontrast.test.ts` checks all six in light and dark
(menu, accent text, filled button, every tint family).

**Tint families** (`--t-<blue|green|orange|purple|teal|pink|red|grey>-bg|ink|dot`, light and dark; classes `.tn .tn-<family>` give an element
`--tn-bg|ink|dot`). `tintOf(id)` (`ds/tint.ts`) gives a person or client one of blue, green, purple, teal, pink from the id: the same id has the
same tint on every screen. Orange and red are for states only; grey is the quiet one.

**Rules that belong to colour:** richer tints in every table and list (a tinted tile or initials mark, soft pills with a dot, a small tinted
count, per-person avatar tints, the look's colour for today and amounts); the look's own colour alone on the Asistan page's icons; orange and
red only for real states; stage colours by the calmer rule (finished green, current blue, not started grey).

**Other rules:** one filled button per window (a `Pencere` warns in development when it holds two); nothing twice (one control, one notice,
one title); alignment is measured, not judged by eye (`kenarOlc`, §4).

## 3. The shared components (`src/ui/ds/`, imported from `../../ds`)

Props are as in the code; `?` is optional. The gallery of the made-up build (`npm run sahte`, then open `?galeri`, `&pencere` for the real window)
shows every part below.

- **`SayfaBasligi`** `{ baslik, ustSatir?, eylemler?, sinif? }`: eyebrow, title (30/700) and actions on one header. One per page.
- **`Sekmeler`** `{ etiket, sekmeler: { id, ad, sayi?, ikon? }[], secili, onSec, panel? }`: a page's sections as light underlined tabs with an
  optional count; a long row fades at the cut edge (no arrow). **`Segment`** stays only for switching a view (Hafta / Ay / Liste, Benim / Herkes).
- **`Dugme`** `{ tur?: "dolu" | "acik" | "cerceveli" | "yazi" | "tehlike" | "tehlikeDolu" | "simge" | "menu", kucuk?, calisiyor?, ikon?, etiket?, disabled?, onClick }`
  (`dugmeler.png`): bordered is the everyday button; `dolu` is the one main step; `tehlikeDolu` only in a confirmation, named for what it does;
  `simge` needs `etiket`. 32 (28 small) on a computer, 44 on a phone. Plain `.btn`, `.btn.tint`, `.btn.primary`, `.btn.link`, `.btn.danger(.dolu)`,
  `.btn.ghost.icon`, `.btn.acilir` are the same kinds as classes.
- **`Pencere` + `PencereAlt`** — the one window (header 60 with an icon tile, body, footer whose buttons end on the controls' right edge).
  `Pencere { baslik, altBaslik?, ikon?, onKapat, boyut?: "S" | "M", kenar?, disKapatir?, alt?, sinif? }`; `PencereAlt { onVazgec, vazgec?, eylem?, onEylem?, form?, tehlike?, devreDisi?, calisiyor? }`.
- **`FormIzgara`** `{ etiket?, sinif? }` + **`FormAlani`** `{ etiket?, htmlFor?, yardim?, etiketsiz?, children }`: one label column (180) and one control column,
  one left and one right edge, helper under the control left-aligned, text left and money right, a switch ends on the right edge; under 600 px
  the label stands above. `FormKarti` / `FormSatiri` are the same grid in a card. Fields: `AramaliSecim`, `TarihAlani` (with "Bugün" inside), `ParaAlani`, `DosyaAlani`, `Anahtar`.
- **`Tablo`** (table: columns, resize, hidden columns, `satirAc`; new `gruplar: { id, baslik, sayi?, sabit? }[]` and `grup(row)` for group heading rows with a pinned group
  such as "Dikkat bekleyen") and the cells **`IkiSatir`** `{ baslik, alt?, ikon? | harfler?, ton?, kutu? }`, **`KisiAdi`** `{ ad, foto? }`, **`Para`** `{ metin, ton? }`,
  **`TarihHucresi`** `{ metin, alt?, ton? }`. `ListeKarti` / `ListeSatiri` / `Kapsul` stay for the older list screens.
- **`Rozet`** `{ ton?, nokta?, children }` (soft pill with dot), **`SayiRozeti`** `{ n, ton? }`, **`Kutucuk`** `{ ikon, ton?, boyut? }` (icon tile), **`BasHarfler`** `{ ad, ton, boyut? }` (initials mark),
  **`Avatar`** (round, picture or initials in the person's tint), **`AsamaHaplari`** `{ asamalar, simdiki, ad? }` (finished green with a tick, current blue and filled, not started grey).
- **Menus:** **`MenuSatiri`** `{ ad, ikon?, ton?, ipucu?, secili?, tehlike?, devreDisi?, onClick? }` (icon tile and label, tinted hover and selection, destructive last), **`MenuAyirici`**, **`MenuBasligi`**.
- **One notice system.** `useToast()` (`ds/Bildirim.tsx`) and the command answer `KomutBildirimi` (`app/`) use one clock (`ds/bildirimSaati.ts`): a passing notice leaves after 6 s,
  one with "Geri al" after 20 s, a refusal or a waiting notice stays until closed; the clock waits while the pointer or focus is on it.
- **Waiting** (one rule, `ds/Bekle.tsx`): nothing for 0.3 s, what was shown stays 0.4 s. **`Bekle`** `{ mesgul, metin, onVazgec?, sinif? }` (kept mounted),
  **`BekleSatiri`** (mounted only while waiting), **`YerTutucu`** / **`BekleSayfa`** (the grey shape; the step in words after 2 s). “Vazgeç” (after 1 s) only where
  something is being read. A new screen prints no waiting line of its own.
- **`KaydetDugmesi`** `{ calisiyor?, kaydedildi?, sirasinda?, … }`: the save button. “Kaydediliyor…”, same width, no second press; `PencereAlt` and `FormAlt` use it.
- **Motion** only explains a change: `--t-fast` 120 ms or `--t-mid` 220 ms with `--ease`, a still version under “reduce motion”; only a waiting loop has its own time
  (`gorunum/hareket.test.ts`). A reached page fades in over 0.18 s (`app/sayfaBelirme.ts`). Amounts and dates never animate.
- **`BosAlan`**, **`HesapCetveli`**, **`Cubuklar`**, `HataKutu`, `NedenSatiri`, `Bolum`, `RakamKarti`, `YanPanel` (+ `Ayirici`): as before.
- **`tintOf(id)`**, `TINT_AILELERI`, `KISI_TINTLERI` (`ds/tint.ts`).

The Yeni window (`src/ui/app/YeniMenu.tsx`) shows the eleven kinds at once under three headings, marks the last kind used and never chooses for the lawyer.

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

Exit 1 prints each offending line and "stil: N sorun". The check is part of `npm run kontrol`.

## 5. Alignment is measured

`kenarOlc(sayfa, secici)` in `araclar/yolculuk.mjs` returns the left and right x of the labels, controls, window footer buttons and list cells under a selector;
the journey "2.21-DS: galeri" opens the gallery at 1440×900 and 390×844, light and dark, Klasik mavi and Grafit, and fails when one set holds more than one value (1 px).
Screen lanes add their own screens to it. Where the code is not there yet: screens still on `Segment` for sections, the older `ListeSatiri` bar, `L`/`XL` windows and native selects;
the style sheets listed in `ISTISNA` still carry raw values.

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
| **Dosyaya dön** | the way back from the document window opened inside a file | "Asistana dön", "Dosya sohbetine dön" |
| **Şablon türü** | the file kind of a template as a chip: **Word**, **UDF**, **Metin**, **Google Docs** | ".udf", ".docx", file endings |
| **Bu türde şablon yok** | said when the chosen kind has no template, with a link to **Şablon klasörü** | an empty table |
| **Neden yazın**, **Tutarı yazın**, **Ne yapılacağını yazın** | a required field says what is missing, in words, under itself | "Bu alan boş bırakılamaz. Alan: neden" |
| **Paragraf kopyalandı**, **Onaylanan değer kaydedildi** | a passing notice: a toast that leaves by itself after a few seconds or on the next page | a line that stays on the page |

### Words that are never on a screen (checked by `src/ui/kelimeler.test.ts`)
`Agent`, `Dosya asistanı`, `Dosya sohbeti`, `Yapay zekâ`, `Free`, `uno`, `düzeltme önerisi`, `Kişisel cihazda şifreli kurtarma`, `Konu sözcüğü örtüşen`, and (by `dilYasaklari.test.ts`) program talk such as `bu okumada`, `yazma kapalı`, `iskelet`, and "satır" for an office record. A template is shown by its name (`sablonAdi`): no file ending, `_` as a space, Turkish capitals (`Işe ıade dava dilekçesı.udf` reads **İşe iade dava dilekçesi**).
