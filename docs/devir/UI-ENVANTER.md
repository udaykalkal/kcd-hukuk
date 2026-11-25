# UI inventory — every visible element kind and the part that draws it (branch faz5/ornek, 25.11.2026)

The target is docs/devir/APPLE-ORNEKLER.md (four approved samples). One token set (`src/ui/gorunum/tokens.css`) drives every
element; the guard `src/ui/gorunum/kitParcalari.test.ts` fails when a list, status, switch, table, field or button is drawn
outside its kit part, and `alanlar.test.ts` does the same for drop-downs. `renkler.test.ts` / `araclar/renk.mjs` keep colours
in the tokens. Status: ✓ = matches the Apple feel and was looked at in a real browser; **changed** = restyled in this branch;
anything else says why.

## Design system (tokens.css)

| Element | Rule | Status |
|---|---|---|
| Font | Apple system stack only (-apple-system, BlinkMacSystemFont, SF Pro Text/Display, Helvetica Neue); the Belge paper keeps its serif | changed |
| Type ramp | one breakpoint (600): macOS on a computer (caption 11, footnote 12, body 13, headline/row title 14 semibold, section 17, page title 20 bold, record title 24 bold, figure 22); iOS on a phone (12/13/15/17/17/20/22/28/34) | changed |
| Tracking, figures | --ls-* tokens; tabular figures for every number (.num, capsules, tiles) | changed |
| Spacing | 4/8 grid; page margin 24 / 16; card padding 14 / 16; row padding 7×14 computer, 11×16 phone; 16 between cards | changed |
| Row height | density setting (32 · 40 · 48, boyut.css) on a computer; 44 on a phone | changed |
| Radii | control 8, field 10, tile 10, card 12, menu/sheet 14, capsule full | changed |
| Colours | Apple system colours; four looks (Gökyüzü, Lagün, Zümrüt, Alacakaranlık) swap accent and kind colours; --accent-solid = the bright accent deepened only as far as white text needs 4.5:1 (paletler.test.ts) | changed |
| Separators | 0.5 px on retina (--hair), inset after the row's bar | changed |
| Shadows | --card-shadow (soft, light only), --shadow-overlay (menus, sheets), --lift (segment, knob) | ✓ |
| Motion | 220 ms ease (--t-mid) for sheets, menus, toasts; sheet slides up on a phone | changed |
| Hover / press | tint or opacity, never an underline | changed |

## Shell (src/ui/app/Kabuk.tsx, shell.css)

| Element | Where | Style source | Status |
|---|---|---|---|
| Sidebar | every page ≥ 600 px | shell.css `.rail`: light = accent column (gradient to 86 %), white glyphs and labels, white search tint, chosen = white tile with accent glyph and label (a 22 % white tint under white words fails 4.5:1 on every accent); dark = black, grey labels, chosen = accent-tinted tile, white text; logo white tile with accent letters; collapsible to icons | changed |
| Top bar | every page | `.topbar`: large title left, the one primary "Yeni" right, sync chip only when something waits or failed | changed |
| Phone tab bar | < 600 px | `.tabbar`: frosted, 5 places, accent for the chosen, round accent + | changed |
| "Daha" sheet | phone | `.daha-sayfa`: frosted grouped list | changed |

## Kit parts (src/ui/ds)

| Part | Used in | Status |
|---|---|---|
| Liste.tsx — ListeKarti, ListeSatiri, Kapsul | Bugün, Dosyalar, Müvekkiller, Belgeler, client dosya lists, Takvim day list / list view / day pop-up / Çakışmalar / Sonuç bekleyen, Eşleşmemiş groups, Mali tables on a phone, Hukuk results, Dosya page sections, Belge versions, açık dosyalar | changed (new) |
| RakamKarti.tsx — RakamKarti, RakamKutusu | Bugün counts, Mali Özet/Gelir/Masraf, Eşleşmemiş, import report | changed (new; replaced Rakam) |
| Bolum.tsx — Bolum, BolumBos | Dosya and Müvekkil page sections, Ayarlar cards (Kart), Hukuk Emsal/Gündem | changed (new) |
| Anahtar.tsx — Apple switch | every on/off setting (deneme kayıtları, deneme anahtarı, adli tatil, tutuklu, Takvime ekle, bir tane daha ekle) | changed (new) |
| Pencere.tsx — window / sheet | Yeni, Eşleşmemiş, Birleştir, Görev temizle, Belge window, confirmations, day pop-up | changed |
| Tablo.tsx | Ayarlar tables, import report | changed (Apple table) |
| TarihAlani, ParaAlani | every date and money field | changed (filled field) |
| Cubuklar.tsx (bar chart) | Mali | not changed: already tokens-only, accent and chart series colours |
| YanPanel.tsx, Ayirici.tsx | record side panel, dividers | changed: beside the page ≥ 1200, a sheet below |
| ayarParcalari.tsx — Kart, Sekmeler, SayfaliListe | Ayarlar, reports | changed |
| parcalar.tsx — Dugme, BosDurum, HataKutu, Sayac | kit gallery | ✓ (use .btn / .banner) |

## Controls and native elements

| Element | Where | Style source | Status |
|---|---|---|---|
| button (.btn family) | everywhere | components.css: 32/28 computer, 40/36 phone, radius 8; primary (accent-solid), tinted, plain, destructive | changed |
| one primary per page | all pages | top bar "Yeni" (opens on Belge on Belgeler, on Tahsilat on Mali); page buttons are tinted | changed ✓: Belgeler "Yeni belge", Mali "Tahsilat/Masraf ekle", Ayarlar "Yeniden oku" / "Anahtar ekle" / "Kişi ekle" are tinted now; the buttons stay because their own forms are tested and the top bar only preselects the kind |
| form card (ds/Form) | Hukuk calculators, Süre hesabı, Resmî tablolar | FormKarti + FormSatiri: inset-grouped, label left / control right, stacked on a phone | changed ✓ (new) |
| right panel control (ds/YanPanel) | Dosya page, Belge window | YanDugme in the header (sidebar-right glyph), strip with icons when folded, divider drag, width and open/closed kept per device, ⌘⌥0 and ⌘\ , a sheet on a narrow window | changed ✓ (new) |
| a (links) | everywhere | tokens.css: accent, dim on hover, no underline | changed |
| input, textarea, select | every form | components.css `.input/.select/.textarea`: filled (--fill), radius 10, 32 / 44 high, soft accent focus ring, red ring when invalid, chevron | changed |
| checkbox | choices in a list (filter options, row selection, görev done, consents) | round Apple check, accent fill + white tick | changed |
| switch | on/off settings | ds/Anahtar | changed |
| segmented control (.seg, .tabs/.tab) | every tab row and quick view (Dosyalar kinds, Mali tabs, Hukuk tools, Takvim views, Benim/Herkes, Yeni groups, Liste biçimi) | grey track, white raised segment, 12–13 | changed |
| filter line (ListeCubugu) | Dosyalar, Müvekkiller, Belgeler, Mali tables, Müvekkil lists | search + quick views + one Filtre sheet (sort, view, Müvekkilsiz dosya, groups); quick views move into the sheet on a phone | changed |
| Filtre sheet (FiltrePaneli) | the lists, Takvim, Mali | frosted popover / bottom sheet, grouped option rows | changed |
| chips (.chip) | removable active-filter chips, top-bar sync chip | capsule like Kapsul | changed |
| status pill | record headers, rows | Kapsul (kind colour at 10 %, the most every look keeps at 4.5:1) | changed |
| avatar (.av) | profile, team | soft accent circle | changed |
| menu (AcilirMenu, .pop/.menu/.mi) | every ⋯ and drop-down menu, ⌘K list, Daha | frosted, radius 14, icon per item, accent row on hover/focus, separator before the red destructive item | changed |
| toast / undo bar (KomutBildirimi) | after every write | frosted capsule, icon, "Geri al" | changed |
| empty state (.empty) | lists, tabs | grey glyph in a circle, 15 semibold, one tinted button | changed |
| banner / note (.banner, .yazim-soru) | warnings | soft tinted card | changed |
| table (.grid, .ayar-tablo) | Mali tables, Ayarlar, report, Resmî tablolar | one white card, grey 11–12 header, hairline rows, no vertical lines, totals on a fill band | changed |
| svg icons (Ikon.tsx) | everywhere | 1.5 stroke line glyphs, 18 rail / 16 controls / 24 tab bar; chosen place filled | ✓ |
| img | none in src/ui | — | not applicable |
| details/summary | write log (.writes) | components.css | not changed: only in the yönetici write log, already tokens; not seen in the made-up office |
| progress / spinner | ⌘K, sync | tokens | ✓ |
| tooltip (title) | icon buttons, capsules | native title | not changed: native tooltips are the macOS look |
| dialog (role=dialog) | via Pencere | Pencere | changed |

## Screens

| Screen | Status | Notes |
|---|---|---|
| Bugün | changed ✓ | figure card, one list card per day, today's waiting hearings first |
| Dosyalar / Müvekkiller | changed ✓ | one list card, kind bar, next-thing capsule; no kayıt no, no icon tile, no initials |
| Dosya page | changed ✓ | sections as cards, stepper fits, nothing cut at 390–1680, agent beside or as a sheet, esas "E." |
| Müvekkil page | changed ✓ | same; Bilgiler as grouped rows |
| Takvim | changed ✓ | phone month = sample; computer = macOS grid; week; list; day pop-up |
| Belgeler | changed ✓ | list card; preview pane as grouped rows (not seen with a document: the made-up office has none) |
| Belge window | changed ✓ | toolbar: frosted bar, grouped capsules (style · text · lists · alignment · undo), tooltips; right panel = YanPanel with Agent / İçtihat / Kontrol / Alanlar / Sürümler, header toggle, ⌘⌥0; paper stays serif |
| Mali (5 tabs) | changed ✓ | figure cards, Apple tables, list on a phone; Anlaşmalar table stays a table on a phone |
| Eşleşmemiş, Birleştir, Görev temizle | changed | groups as list cards (Görev temizle and Birleştir need a yönetici: not seen) |
| Hukuk (6 tools) | changed ✓ | Süre hesabı, Hesapla pages and Resmî tablolar: inset form card (label left / control right, stacked on a phone) + result card (figure large, steps as numbered rows); calculator index = one ListeKarti per field of law + one "Yakında" card |
| Asistan | changed ✓ | seen with a conversation (`?sahte=model`): accent bubble right, answer plain on the canvas, suggestion chips above the capsule composer |
| Ayarlar (6 groups) | changed | System Settings list with icon tiles; Yönetim not seen (needs a yönetici) |
| Bağlan / import report | changed | report Özet: RakamKarti with eight counts, Bolum cards for empty kinds and details; Yazım düzeltme, Görev temizle and Birleştir not restructured (a yönetici is needed to open them; not looked at) |
| First-run chooser | changed | centred card, tiles, one primary (CSS only; it lives in Giris.tsx) |
| Yeni window and forms | changed ✓ | inset segmented groups, grey kind tiles, filled fields, bottom sheet on a phone |
| ⌘K | changed ✓ | Spotlight-like |
