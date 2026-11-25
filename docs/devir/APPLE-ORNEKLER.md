# The approved Apple samples — the specification for every screen (owner, 25.11.2026)

The owner approved these four sample images (made in the phone session) and said: "this is what you promised me in samples —
everywhere in the app". They are phone-sized REFERENCES for the look and feel (owner: "just samples showing sort of a mobile
layout … use them for reference"), not pixel specs: on a phone follow them closely; on desktop build the macOS equivalent of the
same feel (the sidebar keeps its labels, wider screens use the width). Every component, pop-up and filter follows this feel. Every screen, light and dark, in all four looks, must look like them.

- `ornekler/liste-acik-koyu.webp` — app shell + list (light and dark)
- `ornekler/bugun-mali-acik-koyu.webp` — Bugün list card + Mali card (light and dark)
- `ornekler/takvim-ay.webp` — month calendar (before → after)
- `ornekler/menu-anahtar-tema.webp` — menu, switch, theme picker (before → after)

## 1. Shell
- **Rail, light:** a solid column in the look's accent colour (`--accent-fill`), full height, white glyphs; on a phone the bar/rail is icons only,
  on desktop the sidebar shows white labels too and can fold to icons, the chosen item on a
  white 20–25 % rounded-square tile (radius 12). Logo at the top in white on the accent.
- **Rail, dark:** black column; glyphs secondary grey; chosen item = accent glyph on a dark accent-tinted tile.
- **Canvas:** light `#F2F2F7`, dark `#000`. Content sits in white cards (dark `#1C1C1E`), radius 16, no outline.
- **Top bar:** title left (large, bold), one primary action right; no extra chips or status pills there.

## 2. Lists (Bugün, Dosyalar, Müvekkiller, Belgeler, Takvim list, Mali rows, Eşleşmemiş)
- All rows of a list live in ONE white card; rows separated by hairlines; no per-row boxes.
- Each row: a 4px rounded **coloured bar on the left** in the kind colour (Duruşma blue, Süre red, Görev orange, Toplantı
  green, Arabuluculuk purple; a dosya row takes its kind: dava/icra/ceza/arabuluculuk), title 17px semibold, subtitle 15px
  secondary grey; trailing a **tinted capsule** with the kind or the next thing ("Duruşma", "Süre", "Sonuç bekleniyor",
  "Yarın 10:55") — tint 15 %, text in the kind colour, 13px semibold. No icon tiles in rows, no initials pills, no raw
  kayıt numbers on the row (kayıt no in the record and in search only).
- An optional card header: "Bugün" (17 semibold) left, the date secondary right.

## 3. Controls above a list (filter row)
- One line: a search field (filled, rounded 10) and ONE "Filtre" button; the view switch (Satır/Kart) and "Müvekkilsiz
  dosya" move into the Filtre sheet or the ⋯ menu; quick chips (Tümü, Benim, Bu hafta…) as a **segmented control**,
  not filled pills. Counts in secondary text. Never three rows of controls.
- Tabs at the top of a screen = segmented control (as in the calendar sample: grey track, white selected segment).

## 4. Cards with figures (Mali, Bugün counts, Müvekkil strip)
- A white card with a title ("Mali · Gelir"), inside it grey inner tiles (`fill` tertiary, radius 12): label secondary,
  value 22–28px semibold; owed amounts red; then the primary filled button ("Tahsilat ekle").

## 5. Calendar month (sample `takvim-ay`)
- Back link "‹ 2025" in accent, large title "Kasım" (34 bold), search and + icons in accent top-right.
- Segmented Gün | Hafta | Ay.
- Month grid in a white card: weekday short names grey (Pt Sa Ça Pe Cu Ct Pz), day numbers 20px, no cell borders; chosen day
  = accent filled circle with white number; today in red text; up to 3 coloured dots under a day (kind colours).
- Under the grid: the chosen day's items as a list card (coloured left bar, "10:30 · İst. 3. Asliye", subtitle).
- Legend: coloured dots with names.

## 6. Menus, switches, theme picker (sample `menu-anahtar-tema`)
- Menu: frosted white, radius 14, shadow; icon at the left of every item; hovered/active item = accent filled row with white
  text and icon; a separator before the destructive item; destructive in red with a red icon.
- Switch: Apple switch (green `#34C759` on, grey off, white knob) — never a checkbox.
- Theme picker: white cards; preview = a mini app with the accent column at the left and three coloured lines (accent, red,
  orange/yellow); name + "Seçili" capsule; five colour dots; the chosen card has a 3px accent outline.

## How to check (mandatory before calling a screen done)
Take a screenshot of the screen at 390 px and 1366 px in Gökyüzü light and dark, put it next to the matching sample, and fix
every difference in layout, colour, type size, spacing and radius. Screens without a sample follow the same parts.
