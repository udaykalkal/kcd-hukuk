**Contents** [Summary](#ozet) [The ten that matter most](#ilk10) [Design system](#sistem) [Shell and navigation](#kabuk) [Space and resizing](#alan) [Bugün](#bugun) [Dosyalar](#dosyalar) [Dosya page](#dosya) [Müvekkil](#muvekkil) [Takvim](#takvim) [Mali: Gelir and Masraf](#mali) [Belgeler](#belgeler) [Hukuk](#hukuk) [Asistan](#asistan) [Ayarlar](#ayarlar) [Yeni and every form](#yeni) [Words on screen](#dil) [Data the screens expose](#veri) [Unmerged and planned work](#bekleyen) [Order of work](#sira)

UI / UX review · reviewer only, nothing changed

# KCD Hukuk UX Review

A screen-by-screen review of the live office app, read the way a lawyer uses it during a working day. It covers every tab, pop-up, menu, form, filter, icon, colour and panel I could open without writing anything. It also covers the work that is built but not yet live, and the work the plan still has to build.

Live revision kcd-hukuk-00068, published 25.11.2026 13:56 Walked at 1366 × 768, 1440 × 900, 600 and 390 px wide Signed in as an office user; read-only

**The verdict in one paragraph.** The bones are good. The summer palette is calm and distinctive, the record pages already have a real structure, and Müvekkile göre is close to a professional finance table. What stops the product from feeling world class is not a missing feature. Three problems come back on almost every screen:

- **The program talks about itself.** You see "Yazma kapalı", sheet cells like 2025!H4:I4, raw record ids, model ids and import notes where a lawyer expects their case.
- **The same fact is said two or three times** (one amount on three cards, the header repeated in a side panel), while the thing the lawyer came for sits below the fold.
- **Time is not taken seriously.** A hearing that ended at 10:35 is still red "Bugün 10:35 duruşma" at 15:00, and 225 old hearings sit on top of the calendar.

Fix those three habits with one shared set of parts, and most screens move up a level without being redesigned again.

How to read the severity marks: Fix now wrong or misleading for a lawyer today · High costs time every day · Medium clear improvement · Polish finish. Sample names and amounts in this report are made up; no office data is reproduced.

## The ten that matter most

1. **Takvim is not usable today Fix now**225 rows titled with raw ids such as E-0062-q7w are drawn above the week grid. The page is 12,264 px tall, and the calendar starts about ten screens down. The unmerged branch faz5/takvim-2 fixes the list. Merge it, then apply the further changes in the Takvim section.
2. **Test records show in the lawyers' real agenda Fix now**"DENEME 1. SULH HUKUK MAHKEMESİ … Program denemesi (silinecek) · D-9001" and "Deneme toplantısı" appear on Bugün, Dosyalar and Takvim for everyone. Test data needs its own büro that is hidden unless asked for.
3. **Mali repeats one figure and shows wrong or unexplained numbers Fix now**Net, Brüt and "e-SMM kesilmemiş" show the same amount on three cards, and KDV and Stopaj are empty. "Son 12 ay: 0,00 TL" sits under millions of tahsilat. Eşleşmemiş is "158" on the button and "16 kayıt" on the card with no period named. A red "Sil" button is on every money row.
4. **There is no way to find a record from anywhere High**⌘K "Ara veya komut" searches page names only. Typing a client, an esas number or D-0276 finds nothing. For a lawyer this is the single most used action of the day.
5. **Past hearings stay "upcoming" High**At 15:00 the 10:35 and 12:00 hearings still show in red as "Bugün 12:00 duruşma" and "Sıradaki: 25.11.2026 10:35" on the list and the dosya page. Once the hour passes, the line should become "Sonuç bekleniyor" with the result button.
6. **The program explains its plumbing on the screen High**"Kaydedilmedi. Yazma kapalı." (Süre hesabı, Şablonlar), "Geçmiş bu okumada yok. Not ve yazışma hücre yazmaz." (Dosya › Geçmiş), "Aşama: C3 YAPILACAK", "Ofis iskeleti", 15 raw model ids, "Codex sayfasında Google köprüsü yoktur". The list of replacements is in "Words on screen".
7. **The fonts are never loaded High**The tokens name IBM Plex Sans and Source Serif 4, but nothing loads them. Each computer shows its own system font: San Francisco on a Mac, Segoe on Windows. The product therefore looks different on every desk, and the base size of 13 px is small for a full working day.
8. **Almost nothing can be resized High**The owner asked for "everything resizable". In the live code there is one draggable divider (the Asistan document pane). The dosya side panel is fixed at 380 px, and a .col-resize style exists that no table uses. The full spec is in "Space and resizing".
9. **The dosya page hides its working area Medium**At 1366 × 768, the tabs Belgeler / İş / Mali / Geçmiş start below the fold, under five summary blocks. The right panel then repeats eight header facts. The page title is the subject ("Alacak (İşçi İle …)") rather than the parties, which is how lawyers name a file.
10. **The phone layout loses places and doubles actions Medium**Hukuk and Ayarlar are not in the bottom bar. There are two round action buttons of different colours (green "+" at the top, black Asistan in the bar). Dosyalar shows five rows of controls before the first file.

## Design system: colour, type, parts

The design system exists (src/ui/gorunum/tokens.css, the kit in src/ui/ds/) and is mostly good. It is applied unevenly. Keep the palette; tighten the rules for using it.

### Colour: keep the summer tones, give each colour one job

**Kum zemin**Page canvas. Keep.

**Deniz**The one action colour: primary buttons, links, focus. Also duruşma.

**Kiremit**Danger and deadlines: süre, overdue, owed money. Never decoration.

**Kum (amber)**Needs attention: görev, "sonuç girilmedi", unmatched rows.

**Gök**Information and toplantı; "Derdest".

**Gül**Arabuluculuk, everywhere it appears.

**Taş**Closed, passive, neutral chips.

**Lacivert**Logo and sign-in only, from the chosen logo.

| Severity | What is wrong today | Change |
| --- | --- | --- |
| High | The primary action has three looks. "Kaydet", "Tahsilat ekle", "Yeni kayıt" and "Yeni belge" are black; "Yeni" is an outline button on desktop and a green circle on the phone; a selected pill in the Yeni window is filled green, so it looks like a button. | One primary: Deniz filled, white text. Selected chips and tabs use the wash (--accent-wash) with Deniz text, never a fill. Black is kept for text only. |
| High | Kind colours disagree. In the tokens, duruşma is Deniz, süre Kiremit, görev amber and toplantı grey. The Takvim helper brief and takip.ts say duruşma red, toplantı blue, süre orange, görev green. On the live Takvim the legend dots are all the same grey. | One map for the app and Google Calendar: Duruşma Süre Görev Toplantı Arabuluculuk. Kiremit stays for deadlines because a missed süre is the costliest error in the office. |
| Medium | Money is painted green (client names in Müvekkile göre, tahsilat amounts in Sorumluya göre, even masraf amounts). Green then means nothing. | Amounts in ink. Only a balance the client owes is Kiremit, and it carries words as well ("müvekkil borçlu"), never colour alone. |
| Medium | "Derdest" is on almost every row in one blue, so it carries no information. The stage (ön inceleme, tahkikat, karar, istinaf) is what changes, and it shows nowhere in the list. | Show the stage chip by default and the durum only when it is not Derdest (Karara çıktı, İstinaf, Yargıtay, Kapandı) in its own tone, as planned in §4e. |
| Polish | Four hex colours live outside the tokens (screens.css, components.css). | Fold them into tokens; add a lint check that refuses a hex outside tokens.css. |

### Type: load the fonts, one scale, a larger base

Proposed scale (px) · today in brackets

Kocabaş ve diğ. – Özer 28 serif · record title (26)

Duruşmalar 20 · section (20)

Sıradaki 16 · card title (13–14)

İstanbul 23. İş Mahkemesi · 2025/385 14 · body (13)

8 gün gecikti · D-0234 13 · meta (11–12)

Bu hafta 12 · labels, the floor

**Why 14 px.** The app is used all day, often on a 14–15" laptop at 1366 px. At 13 px body and 11–12 px meta, the lines that matter (the court, the esas, "8 gün gecikti") are the smallest text on the page.

**Load the faces.** Bundle IBM Plex Sans (400/500/600) and Source Serif 4 (600) as woff2 files in the build, so the program does not depend on a font server. Use font-display: swap and tabular figures for every number.

**Serif where it earns it:** record titles and the document paper only. Today the serif title on a dosya is the case subject; with the parties as the title (see Dosya page) it reads like the front of a physical file.

### Parts: one kit, used the same way everywhere

| Part | Today | Rule |
| --- | --- | --- |
| Card | KPI cards in rows of 4+2 (Müvekkil), 5+4+3 (Mali), 2+1 (Dosya › Mali). Many show "—". | One row of equal cards, 3–5 per row. A card with no value is not drawn; one quiet line says what is missing. |
| Status chip | "Derdest", "Aktif", "Geçerli" printed on every row. | A chip appears only when it tells the row apart from its neighbours. |
| Icon tile | The same ⚖ tile on all 403 dosya rows; the same person icon for people and companies. | The leading mark carries meaning: dava / icra / ceza / arabuluculuk in their tone, a person or a building icon. |
| Row actions | Hearings: calendar icon + ⋯. Tasks: initials + "Dosyayı aç" + checkbox + ⋯. Money: inline red "Sil". | Rows link to their record; one visible quick action (tick, "Sonucu gir"); everything else in ⋯. Destructive actions only in ⋯, coloured, separated, with "Geri al". |
| Menus | The İşlemler menu opens far from its button and offers "Kapat" and "Yeniden aç" together on an open file. | Anchored to the button; only actions valid for the current state; icons in a left column; destructive ones last, after a divider. |
| Window (Pencere) | The "Yeni › Belge" footer with its save button is below the screen at 768 px high. The edit window shows "Takvime ekle ☑" next to "Bu büro için yazılabilir takvim tanımlı değil". | Footer always visible (sticky). A control that cannot work is disabled and says why in one line, never ticked. |
| Breakpoints | 13 different widths in the CSS (480, 599/600, 699, 719/720, 767, 899, 959/960, 1099/1100, 1180). | Four: 600 (phone), 900 (tablet), 1200 (laptop), 1600 (wide). Delete the rest. |
| Accessibility | The KPI buttons on Bugün, the Ayarlar group buttons and the phone bottom-bar links have no accessible name. | Every interactive element gets a name; add an automated axe check to npm run tam. |

## Shell and navigation

**The lawyer's job here:** get to a case, a client or today's work in one step from wherever they are.

| Severity | Finding | Change |
| --- | --- | --- |
| High | ⌘K lists only "Yeni dosya", "Yeni müvekkil" and the 8 pages. | Global search over dosya (parties, esas, mahkeme, kayıt no), müvekkil, hearings this month and documents, grouped, with the keyboard. Commands below the results. Sample below. |
| Medium | Müvekkiller is the fifth tab inside Dosyalar, after Davalar, İcra, Soruşturma and Arabuluculuk. | A rail item of its own. Lawyers and the Mali screens think in clients, and the Müvekkil page now has a Genel overview of its own. |
| Medium | The sync chip "✓ Tablolar okundu" sits next to "Yeni" on every screen. On the phone it is a wide empty pill with a tick. | Show it only when something is wrong or waiting ("2 değişiklik yazılmayı bekliyor"). The quiet state is a small dot by the profile. |
| Medium | The phone bottom bar has Bugün, Dosyalar, Asistan (black circle), Takvim, Belgeler and Mali. Hukuk and Ayarlar are missing, and the green "+" sits at the top right. | Five items: Bugün · Dosyalar · **+** (centre, Deniz) · Takvim · Daha (Mali, Belgeler, Hukuk, Asistan, Ayarlar). Asistan is reached from inside a dosya, where it is most useful. |
| Polish | The rail profile shows "·" in the avatar and "AD / Ayarlar ve profil". | The person's photo or initials, with their name, and the office below it. |

**Sample · ⌘K that finds records**Typing "kocab" anywhere

⌕kocabesc

Dosyalar

Dava**Kocabaş ve diğ.** – Özer · Alacak (işçi–işveren)D-0276

İcra**Kocabaş** – Demir Yapı · İlamsız takipİ-0112

Müvekkiller

AK**Aydın Kocabaş** · 2 açık dosya · bakiye 0,00 TL

Bu ay

Duruşma30 Kasım 11:00 · İstanbul 39. İş Mahkemesi · Kocabaş

Komutlar: Yeni dosya · Yeni tahsilat · Takvimde aç↑↓↵

## Space and resizing

Measured on the live app at 1366 × 768. The rail takes 224 px, the content is capped at 1320 px, the dosya main column gets 752 px and its side panel a fixed 380 px. Only one divider in the whole app can be dragged.

The rule I propose: **lists and tables use the whole width; reading and writing use a measured column; every split can be dragged, collapsed, and is remembered per device**, as the 1.0 decisions already said.

| Area | Default | Min – max | Behaviour | Why |
| --- | --- | --- | --- | --- |
| Rail | 224 | 56 – 280 | Drag or click to collapse; remembered | On a laptop the collapsed rail gives a dosya 170 px more. |
| List screens (Dosyalar, Müvekkiller, Mali tables, Belgeler) | fluid | — – 1680 | No 1320 cap; columns resizable and chosen per person | A 403-row list is a work surface; more width means fewer truncated parties. |
| Dosya / Müvekkil side panel | 360 | 300 – 640 | Divider drag; collapse to a 40 px strip with icons; per device | The Agent needs 480+ while writing; Bilgiler needs 300. |
| Record header | \~140 | 56 sticky | Shrinks to one line on scroll (title · stage · next date) | The tabs stay in context when the page scrolls. |
| Asistan document pane | 50 % | 35 – 70 % | Already draggable; add double-click to reset | Keep what works. |
| Windows (Pencere) | S 480 · M 640 · L 880 · XL 1120 | by size class | Corner resize (exists), sticky footer, full screen on phone | One size class per kind of task, so windows do not change shape at random. |
| Takvim grid | fills viewport | hour 40 – 72 | Grid scrolls inside, header sticky, hour height via ⌘+/⌘− | Lets a busy week fit on one screen. |
| Table rows | 40 | 32 – 48 | "Sıkı / Rahat" density per person | Lawyers who scan 400 rows want 32; occasional users want 48. |

**Sample · the dosya page split**drag the green strip; the header shrinks on scroll

Rail 56–280

Sticky header · parties · stage · next date · actions

Tabs: Özet · Belgeler · İş · Mali · Geçmiş (visible at 768 px high)

Working area: fluid, min 560

Side panel 300–640 · Agent / Bilgiler · collapsible

## Bugün

**The lawyer's job:** "What must I do today, and what is coming in the next two weeks?" in one look, then act on it without leaving.

**What is live:** a greeting, Benim / Herkes, four count cards, a red "Geciken" block (6), an agenda by day for 14 days, "225 eski duruşmanın sonucu girilmemiş · Göster", "398 veri bulgusu · Ayarlar › Bağlantı ve durum", and Hukuki gündem on the right.

| Severity | Finding | Change |
| --- | --- | --- |
| Fix now | Today's hearings at 10:35 and 12:00 still look like upcoming hearings at 15:00, with "Sonucu gir" in amber beside them. | A "Bugün" group splits into "Sonuç bekleniyor" (past hours, amber, with the result button first) and "Sırada" (future hours). |
| High | The cards say "2 BUGÜN kayıt", "6 BU HAFTA kayıt", "1 SÜRE · 14 GÜN açık süre", "6 GECİKEN süre ve görev". "Kayıt" means nothing to a lawyer, and "Geciken 6" is shown twice (card and block). | Cards in the lawyer's nouns: "2 duruşma bugün", "1 süre 14 gün içinde · son gün 9 Aralık", "6 iş gecikti". The card scrolls to its block; the block has no second count. |
| High | All six overdue items are imported tasks titled with a date string in two formats ("17.11.2026 11:15 duruşmasına katılım …", "17/11/2026 09:25 duruşması …") and end in "(Drive incelemesi — kontrol edin)". Most refer to hearings that have already passed. | A one-time clean-up of the imported tasks (title without the date, the date as the task's day, the note in a "kaynak" field). Overdue items whose hearing has passed go to one "Gözden geçir" line rather than the red block. |
| Medium | The Geciken block is a full pink panel at the top. With six stale imports it becomes noise the lawyer learns to ignore. | A compact list with a left Kiremit edge, max 3 rows + "3 daha". Pink fill only for a süre whose last day is today or past. |
| Medium | Court names are in capitals for most hearings and in title case for others; party lines run in capitals and get cut. | Display courts and parties with the Turkish naming rule already built for müvekkil names (branch faz5/bosluk-veri), display only, the sheet keeps its text. |
| Medium | Hukuki gündem shows two university regulations; the Hukuk › Gündem tab says "Bugünün Resmî Gazete sayısı henüz okunmadı" at the same time. | Filter by the office's practice areas (the plan already says so) and read from one source, so both places agree. Show "Bugün ilgili yayın yok" when nothing matches. |
| Polish | "398 veri bulgusu · Ayarlar › Bağlantı ve durum" is an admin message on the lawyer's home page. | Show it to the yönetici only, in Ayarlar. |

**Sample · the top of Bugün at 15:00**

İyi günler, Zeynep

Çarşamba 25 Kasım · 2 duruşma bugün, 1 süre yaklaşıyor

BenimHerkes

Bugün

2duruşma

1 toplantı

Bu hafta

6iş

5 duruşma · 1 görev

Süre · 14 gün

1

son gün 9 Aralık · HMK istinaf

Gecikmiş iş

6

gözden geçir

**Bugün · Çarşamba 25 Kasım**2 duruşma

Sonuç bekleniyor

10:35 · İstanbul 23. İş Mahkemesi

Kocabaş ve diğ. – Özer · Alacak (işçi–işveren) · 2025/385 · D-0276

ADSonucu gir⋯

12:00 · İstanbul 18. Asliye Ticaret Mahkemesi

Teb Elektrik – Daş · Menfi tespit (kambiyo) · 2018/590 · D-0190

ABSonucu gir⋯

Sırada · bugün başka kayıt yok

## Dosyalar

**The lawyer's job:** find a file fast, see what is next on each, and work through "my files with a hearing this week".

**What is live:** tabs with counts (Davalar 403 · İcra 271 · Soruşturma 23 · Arabuluculuk 40 · Müvekkiller 247), a search box, Filtreler, a sort select, "Müvekkilsiz dosya 8", Satır / Kart / Pano, view chips, and two-line rows. This is the best-structured list in the app, and the remaining issues are content and emphasis.

| Severity | Finding | Change |
| --- | --- | --- |
| High | The first line is "CLIENT IN CAPITALS — Subject", which is cut at about 90 characters. The second line starts with "Karşı taraf:", then court, esas and kayıt no, also cut. On a phone only the client and part of the other side are left. | First line: "Client – Other side" in title case (the way a lawyer names the file). Second line: court · esas · subject. Kayıt no moves to the right column, muted. |
| High | The right column shows "Derdest", initials and the next hearing. The next date is red for today and tomorrow, amber for this week; hearings already past today stay red. | Right column: the next thing with its kind ("Duruşma 30 Kas 11:00", "Süre 9 Ara") in its tone. Past today means "Sonuç bekleniyor". Durum only when not Derdest. |
| Medium | The filter panel needs "Uygula" after each tick. It has Durum, Sorumlu, "Diğer" (raw sorumlu values like a full name in capitals and "MÖ") and Büro. It has no mahkeme, tür, date or "no next date" filter. | Filters apply at once; add Mahkeme (searchable), Dava türü, "Sonraki tarih: yok / bu hafta / bu ay", Aşama. "Diğer" values are cleaned in the data and not offered as people. |
| Medium | Pano groups 403 cards by durum in the order Derdest · İstinaf · Kapandı · Karara çıktı · Yargıtay. The 1.0 decisions said "no Pano", and the order is not the life of a case. | Either drop it, or make it a board by aşama for one lawyer's open files, in life order. I recommend dropping it and putting the effort into the list. |
| Polish | Each row starts with the same ⚖ tile, and the hover underlines both lines like a link. | A 4 px edge in the kind's tone; a row hover tint instead of underlines. |
| Polish | On a phone, tabs, "Müvekkilsiz dosya", search, Filtreler + sort + view switch and the chips take five rows (about 330 px) before the first file. | Phone: search plus one "Filtre" button (with a count), and the chips in one scrolling line. View switch hidden (list only). |

**Sample · one Dosyalar row, before and after**

Live

⚖

1- Aydın Kocabaş 2- Hasan Murat Bezirci 3- Mustafa Albayrak 4- … — Alacak (İşçi İle İşveren İlişkisinden…

Karşı taraf: ROJİN ÖZER · İSTANBUL 23. İŞ MAHKEMESİ · 2025/385 ESAS · D-0276

DerdestAD**Bugün 10:35 duruşma**

Proposed

Kocabaş ve diğ. (4) – Özer

İstanbul 23. İş · 2025/385 · Alacak (işçi–işveren)

TahkikatAD

**Sonuç bekleniyor**bugün 10:35

D-0276

## Dosya page

**The lawyer's job:** know at a glance what the case is, where it stands and what comes next, then work in it: documents, tasks, money, and the Agent writing from the file.

**What is live, top to bottom:** breadcrumb with all parties in capitals; serif title = subject; chips Dava · AYH · Derdest · lawyer; red "Sıradaki" line; Dava özeti card (empty); a row of radio circles Hazırlık … Kesinleşti with "Aşama: C3 YAPILACAK" under it; Sıradaki card; Süre card. Only then come the tabs Belgeler · İş · Mali · Geçmiş. The fixed 380 px panel on the right has Bilgiler / Agent / Belge.

| Severity | Finding | Change |
| --- | --- | --- |
| High | At 768 px high the working tabs start below the fold. | A compact header (parties, court · esas, stage, next date, actions) and the tabs right under it. Özet becomes the first tab and holds the Dava özeti, Sıradaki and Süre blocks. |
| High | The stage is drawn as eight radio circles, none selected, with the sheet's raw value "C3 YAPILACAK" below. | A stepper that shows the real stage, mapped from the sheet values; the raw value only in Bilgiler. Moved by events, never by a radio click (1.0 decision). |
| Medium | Bilgiler repeats kayıt no, konu, durum, sorumlu, büro, mahkeme, esas and taraflar from the header, so only "Açılış" and "Hangi aşamada" are new. | Bilgiler holds only what the header does not (açılış, karşı vekil, dosya değeri, tüm alanlar), and becomes a tab. The side panel is the Agent's. |
| Medium | The Mali tab shows three cards with "—" (Ücret anlaşması, Tahsil edilen ücret, Masraf bakiyesi) in a 2+1 grid and no way to add anything. | Empty state: "Bu dosyada henüz para hareketi yok" with "Tahsilat ekle" and "Masraf ekle", both prefilled with this dosya. |
| Medium | The İşlemler menu has only Kapat and Yeniden aç, both offered on an open file, and opens away from the button. | The real actions of a file: Kapat (when open) or Yeniden aç (when closed), Müvekkili değiştir, Klasörü aç, Dosyayı birleştir, Geçmişi gör. |
| Medium | The Agent panel opens with "Model seçin" and "Efor: en yüksek (varsay…" truncated, six quick buttons, a document tree with two visible rows, and an "İş: Sor" select that repeats the buttons. | Model and effort come from Ayarlar (one line "Model: … değiştir" in small text). The tree gets the height; quick actions become the first line of the composer. |
| Polish | The Geçmiş tab reads "Geçmiş bu okumada yok. Not ve yazışma hücre yazmaz." | "Bu dosyada henüz kayıtlı bir hareket yok." |

**Sample · the dosya header and tabs**what fits above the fold at 1366 × 768

Dosyalar › Davalar

Kocabaş ve diğ. – Özer

İstanbul 23. İş Mahkemesi · 2025/385 · Alacak (işçi–işveren ilişkisi)

Drive klasörüİşlemler ▾+ Ekle

DavaAYHSorumlu AD Duruşmanın sonucu bekleniyor · bugün 10:35Sonucu gir

DilekçelerÖn incelemeTahkikatKararKanun yoluKesinleşti

ÖzetBelgeler 5İş 0MaliGeçmişBilgiler

The working area starts here, about 300 px from the top instead of 760 px.

## Müvekkil page and Müvekkiller list

**The lawyer's job:** before a call or a meeting, see everything about one client: open files, what is coming, what they paid and what they owe.

**What is live** (the page the owner called careless): four small cards in one row and two wide cards below; a near-empty Bilgiler panel taking a third of the width (Sorumlu, Büro); tabs; a Mali tab that, for a client with no money rows, shows one sentence and a stray green link "Eşleşmemiş kayıtlarda ara: …".

**Built but not merged:** the redesign helper (faz5/muvekkil-sayfa) stopped half-way when the usage limit hit. Its brief is right: one row of five equal cards, no side panel, a new Genel tab, real tables in Mali, one notice for unmatched rows. Adjust it as below before finishing it.

| Severity | Point | Recommendation for the redesign |
| --- | --- | --- |
| High | "Açık dosyalar 5" lists a file whose durum is "Karara çıktı" and two in "İstinaf". | Name the list for what it holds ("Süren dosyalar") or split it: Süren · Kanun yolunda · Kapanan. |
| Medium | The five cards in the brief include "Tahsilat bu yıl" and "Masraf bakiyesi". The Mali tab then shows four more cards of the same kind. | Keep the five on top; the Mali tab opens directly on the statement (tahsilat and masraf tables, the balance line over time) with no second card row. |
| Medium | The Müvekkiller list rows are three lines (name, "Gerçek kişi", "Derdest 5 · Toplam 5") with the same person icon for companies. The sort select says "Sonraki duruşma" while the list is alphabetical, and "ÜMİT GÜMÜŞ" sorts next to G. | Two-line rows: name · tür icon; "5 süren dosya · sıradaki 3 Ara · bakiye −1.240 TL". Turkish collation (localeCompare('tr')). The sort label shows the real order. |
| Polish | The brief puts contact facts in the header as copyable text. | Yes. Add "Ara" and "E-posta yaz" as text buttons that show the number and address, since links may not open on every device. |

## Takvim

**The lawyer's job:** see the week's hearings and deadlines for me or the office, spot clashes, and enter results.

**What is live:** Hafta / Ay / Liste, Önceki · Bugün (disabled) · Sonraki, "23 – 29" with no month, "Duruşma listesinden" (unclear), a black "Yeni kayıt", then 225 rows "E-…-q7w · Duruşmanın sonucu girilmedi · Sonucu gir", then the kind chips, then a week grid. In the grid, items are stacked rather than placed by hour and show only the court in capitals.

**Built but not merged:** faz5/takvim-2 turns the 225 rows into one notice line with a paged window, makes the grid header sticky, lightens completed items and moves "Duruşma listesinden" into ⋯. The first Takvim build on main (not live) places items by hour, has a now-line and marks clashes. Neither has been looked at in a browser yet.

| Severity | Point | Change, on top of takvim-2 |
| --- | --- | --- |
| High | Items show only the court. | Two lines on an item: "11:00 İst. 39. İş" and "Taş Kasap – Akkuş". Hover or tap shows esas, sorumlu and the result state. The kind's colour sits on the left edge. |
| Medium | The range reads "23 – 29". | "23–29 Kasım 2026", plus the week number lawyers use with courts ("48. hafta"). |
| Medium | Weekends take two full columns of seven, although courts do not sit. | Weekend columns at half width; a "Hafta sonu gizle" toggle per person. |
| Medium | "Bugün" is disabled while today is shown. | Keep it enabled; on the current week it scrolls to the now-line. |
| Polish | The kind chips are all grey dots. | The shared kind map (see Design system), the same in Google Calendar. |

## Mali: Gelir and Masraf dashboards

**The lawyer's job (owner and yönetici):** "How is the office doing this month and this year, who has paid, who owes us, and which rows still need tying?" Every figure must open the rows behind it.

**What is live:** tabs Özet · Gelir · Masraf · Anlaşmalar · Müvekkile göre (the 5.8 layout), period select, "Tutarlar bu ekranda kalır, modele gitmez." on every tab, an "Eşleşmemiş 158" button and the Eşleşmemiş pop-up.

| Severity | Finding | Change |
| --- | --- | --- |
| Fix now | Tahsilat (net), Brüt and "e-SMM kesilmemiş" show the same amount, and KDV and Stopaj are "—". The Gelir tab then repeats the Özet cards and adds an Eşleşmemiş card. | Until the Gelir sheet carries KDV, stopaj and makbuz (plan §4c), show one tahsilat figure. "Makbuz kesilmemiş" appears only when MAKBUZ is filled for some rows. Özet and Gelir never show the same card twice. |
| Fix now | "Son 12 ay: 0,00 TL · aylık ortalama 0,00 TL" under the Gelir chart, while the year's tahsilat is in the millions. | Compute it from month-only rows too (the data is month-level), or hide the line until it is right. |
| Fix now | "Eşleşmemiş 158" on the button, "Eşleşmemiş · 16 kayıt" on the card, "Eşleşmemiş · 0 satır" on the Masraf card, with no period named. | Every count names its period: "158 satır · tüm yıllar", "16 bu yıl". The Masraf button counts masraf rows only. |
| Fix now | A red "Sil" is on every tahsilat and masraf row, and the Durum column says "Geçerli" on every row. | Delete moves into the row's ⋯ with "Geri al"; drop the Durum column unless a row is not valid. |
| High | The Gelir table's Tarih column is empty for every row, and amounts are left-aligned. The Masraf table shows raw ids (X-0001-ksy) and English NEVİ ("Expense"). | Show the month ("Kasım 2026") when the day is unknown; right-align amounts in tabular figures; no raw ids. NEVİ goes into the new KATEGORİ (plan §4c). |
| High | "Masraf — en büyük kalemler" groups by the free text in NEVİ, so court names with esas numbers and an English phrase become categories. | Group by KATEGORİ (Harç · Gider avansı · Tebligat ve posta · Bilirkişi ve keşif · Vekâlet harcı ve pulu · Noter · İcra masrafı · Yol · Diğer) once it is filled; until then hide this chart. |
| Medium | Sorumluya göre lists the same lawyer twice, once by initials and once by full name. | Resolve initials to the person before grouping. |
| Medium | In Müvekkile göre, the Masraf and Yansıtılan columns are equal on every row, and Son işlem mixes "02.11.2026" with "Kasım 2026". | Hide Yansıtılan until the office records non-reflected costs; one date style ("Kas 2026" when the day is unknown). |
| Medium | The Eşleşmemiş pop-up shows "Ay tablosu: 2025!H4:I4 · Kaynak: KCD Tahsilatlar satır 93" on each group. | "Mart 2025 · 4.965,70 TL · Tahsilatlar tablosu, satır 93" with an "Tabloda aç" link; cell references only in a details fold. |
| Polish | "Tutarlar bu ekranda kalır, modele gitmez." is repeated on every tab. | Once, as a small lock icon with this sentence as its tooltip, beside the period select. |

**What the dashboards are built for** (plan §4c and 5.8, much of it not yet built): Gelir becomes one list with TARİH, MÜVEKKİL NO, TÜR (Vekâlet · Arabuluculuk · Danışmanlık · Diğer), TUTAR, AVUKAT, MAKBUZ and ÖDEME ŞEKLİ, plus an ÖZET tab. Masraf gets KATEGORİ, a clean BELGE DURUMU and ÖDEYEN; Anlaşmalar and taksitler come back later. The samples below are designed so each block either works on today's data or appears only when its column has values. Nothing has to be redrawn when the data improves.

### Sample · Mali › Gelir

**Made-up figures**hover a bar · "Tablo" switches to a table

ÖzetGelirMasrafAnlaşmalarMüvekkile göre

Bu yıl ▾Büro: Tümü ▾Avukat: Tümü ▾ Eşleşmemiş 16bu yıl+ Tahsilat

Tahsilat · bu yıl

2.418.300TL

▲ %12 geçen yılın aynı döneminden

Kasım

184.500TL

▼ %9 Ekim'den

Aylık ortalama · son 12 ay

201.525TL

en iyi ay: Haziran

Ödeyen müvekkil · bu yıl

63

11'i yeni

#### Aylara göre tahsilat

20262025

#### En çok ödeyen 10 müvekkil

bu yıl · payı

#### Tahsilatlar

124 satır · 10'u gösteriliyor

| Tarih | Müvekkil | Dosya | Tür | Tutar |
| --- | --- | --- | --- | --- |
| 18.11.2026 | Demir Yapı A.Ş. | D-0412 | Vekâlet | 45.000,00 |
| 12.11.2026 | Arslan Tekstil | — | Arabuluculuk | 8.330,00 |
| Kasım 2026 gün yok | Yıldız Ailesi otomatik | D-0377 | Vekâlet | 17.600,00 |
| Kasım toplamı | 184.500,00 |  |  |  |

#### Kontrol edilecek

yalnız sütunu dolu olduğunda görünür

Makbuz kesilmemiş7 · 96.400 TL

Müvekkile bağlanmamış16 · 258.500 TL

Vadesi geçen taksitanlaşma girilince

### Sample · Mali › Masraf

**Made-up figures**a client balance is money held for the client (+) or owed by the client (−)

ÖzetGelirMasrafAnlaşmalarMüvekkile göre

Müvekkiller adına tutulan avans

312.940TL

41 müvekkil

Müvekkillerden alınacak

68.360TL

14 müvekkil · 5'i 90 günden eski

Kasım'da harcanan

57.210TL

22 satır

Belgesiz gider

9

6.480 TL · düzelt

#### Alacağın yaşı

müvekkillerden alınacak 68.360 TL, en eski hareketine göre

0–30 gün · 21.400 TL31–90 gün · 18.960 TL90+ gün · 28.000 TL

| Müvekkil | Bakiye | En eski |  |
| --- | --- | --- | --- |
| Karakaya Lojistik | −18.240,00 borçlu | 142 gün | Ekstre |
| Nutku Ailesi | −9.775,50 borçlu | 63 gün | Ekstre |
| Arslan Tekstil | +4.100,00 avans | 12 gün | Ekstre |

#### Kategoriye göre · bu yıl

KATEGORİ sütunundan (plan §4c)

The chart colours (sea green for this year, amber for last year) are checked for colour-blind separation and contrast in both themes. The "last year" series is no longer a pale sand that fades into the page.

## Belgeler

**The lawyer's job:** find a document of a case, continue a draft, see what was filed.

| Severity | Finding | Change |
| --- | --- | --- |
| High | Clicking a saved document leaves the app for Google Drive in a new tab; there is no preview. | Open a preview pane inside the app (first page, metadata, "Drive'da aç", "Asistan'a ver"). Drafts open the Belge window, as today. |
| Medium | The title is the file name: "2026-11-25 Deneme Müvekkil 2026-1 Biçim denemesi v2.docx", then the dosya line repeats its parts. | Title = document title ("Biçim denemesi"), then dosya · version · date as meta. |
| Medium | Six filter chips for three documents; the Şablonlar tab says "Şablon klasörü bağlı değil. Taslak bu ekranda kalır. Kaydedilmedi. Yazma kapalı." with no button. | Chips appear when they would filter something. The Şablonlar empty state offers "Şablon klasörünü seç" (yönetici) or says who can set it. |
| Polish | All three live documents are test documents. | Hidden with the test büro (see Data). |

## Hukuk

**The lawyer's job:** compute a deadline or a fee correctly, find case law, check what changed in the law today.

| Severity | Finding | Change |
| --- | --- | --- |
| Fix now | Every table in Resmî tablolar reads "Değer yok" (yasal faiz, ticari avans, AAÜT, arabuluculuk, bilirkişi, gecikme zammı, infaz …). The calculators cannot produce a result, yet they look ready. | Each calculator states its table's state at the top ("AAÜT 2026 girilmedi · yönetici girer"). Plan 5.9d (tables by connector) is the real fix. |
| High | Süre hesabı offers 34 rules in one flat list; the date field shows a grey "22.11.2026" placeholder that looks like a value; the result area reads "—" and "Kaydedilmedi. Yazma kapalı." | Rules grouped by law (HMK · İİK · İYUK · CMK · İş · TBK) with search. The date is empty with "GG.AA.YYYY"; the result shows its arithmetic (5.9 rule) and "Dosyaya kaydet". |
| Medium | Hesapla nests a second tab row (AAÜT, Arabuluculuk ücreti, Bilirkişi ücreti, Gecikme zammı, İnfaz, Asgari ücret, Faiz) inside the Hukuk tabs, with one long help sentence. | A calculator index by field of law (5.9c catalogue), each calculator its own page with inputs left and the worked result right. |
| Medium | İçtihat shows sources that are "hazır değil" as chips the lawyer can click, and "Kaynaklar (yönetici)" inside the lawyer's screen. | Only ready sources as filters; the yönetici part in Ayarlar. |

## Asistan

**The lawyer's job:** ask, summarise, write a dilekçe from chosen documents.

| Severity | Finding | Change |
| --- | --- | --- |
| High | "Model seçin" lists 15 raw ids such as nvidia/nemotron-3-ultra-550b-a55b; "Efor" has six levels. | The office picks models in Ayarlar and gives them plain names ("Hızlı", "Ayrıntılı"). The lawyer sees at most two choices. |
| Medium | Six task cards and an "İş: Sor" select with seven modes say the same thing twice. | Cards only; the chosen card sets the mode and shows as a chip in the composer. |
| Polish | The privacy line is clear and well placed. | Keep it. |

## Ayarlar and sign-in

The groups (Ben · Büro ve ekip · Asistan ve anahtarlar · Takvim ve Drive · Veri · Yönetim) are a good structure. The Veri page is written for the builder: "6 dosya · 36 tablo · 2512 satır · 400 bulgu", "Program henüz bir hücre yazmaz" (no longer true), "Tablo düzeni… koruma ve başlık dondurma yapar". Keep these behind a "Teknik ayrıntılar" fold for the yönetici, and lead with one sentence: "Tablolar 2 dakika önce okundu · her şey yerinde" or what needs attention.

The Google sign-in page is clean and on-brand. One point: "KCD hukuk bürosunun ekibi için büro programı" reads as a placeholder. Use the office's name and one line of purpose.

## Yeni and every form

**The lawyer's job:** add anything in a few seconds from wherever they are, already tied to the right dosya.

**What is live:** eleven pills of equal weight in two wrapped rows (Dosya, Müvekkil, Duruşma, Görev, Toplantı, Süre, Not, Tahsilat, Masraf, Tebligat, Belge), then "Neyle ilgili?" and the kind's fields. Masraf asks Nevi, Tarih, Tutar and Açıklama. Tahsilat asks Tarih, Tutar, Ödeme şekli and Açıklama. Plan 5.4e also wants who paid, whether a cost is reflected to the client, the anlaşma or taksit a payment settles, and the makbuz.

**Sample · Yeni grouped the way the day runs**opened from inside a dosya, so "Neyle ilgili" is already filled

**Yeni**✕

TakvimDuruşmaSüreGörevToplantı

ParaTahsilatMasraf

KayıtNotTebligatBelgeDosyaMüvekkil

Neyle ilgili

**Kocabaş ve diğ. – Özer · D-0276**değiştir

İstanbul 23. İş · 2025/385 · sıradaki: 30 Kas 11:00

Gün

30.11.2026

Saat

11:00

Şekil

Fiziki ▾

☑ Takvime ekle· ben ve sorumlu

☐ Kaydedince bir tane dahaVazgeçDuruşmayı kaydet

| Severity | Form detail | Change |
| --- | --- | --- |
| Medium | "Kaydet" on every form. | The verb names the thing ("Duruşmayı kaydet", "Tahsilatı kaydet"); the notice after says the same and links to it. |
| Medium | Tutar has a "12.500,00" placeholder on Tahsilat and none on Masraf; dates use the browser's own picker, which looks different on each system. | One money field (TL suffix, Turkish grouping as you type, two decimals) and one date field (GG.AA.YYYY with "bugün / yarın" shortcuts) used by every form. |
| Medium | The Belge form's footer is off-screen at 768 px; its cards say "Ofis iskeleti" / "Boş iskelet". | Sticky footer; cards read "Ofis şablonu" / "Boş sayfa". |
| Medium | "Duruşmayı düzenle" cannot change the day or hour; that is a separate menu item "Tarihi değiştir". | Keep them separate only if the result or the calendar needs it. If so, add a "Tarihi değiştir" link inside the edit form, so the lawyer does not have to know about it. |

## Words on screen

Every sentence below is on the live app today. Each one describes the program rather than the case. The replacement says what the lawyer can do.

| Where | Now | Say instead |
| --- | --- | --- |
| Süre hesabı, Şablonlar | *Kaydedilmedi. Yazma kapalı.* | *Dosyaya kaydetmek için bir dosya seçin.* / or nothing |
| Dosya › Geçmiş | *Geçmiş bu okumada yok. Not ve yazışma hücre yazmaz.* | *Bu dosyada henüz kayıtlı bir hareket yok.* |
| Dosya › aşama | *Aşama: C3 YAPILACAK* | The stepper's step name; the raw value in Bilgiler. |
| Bugün cards | *2 BUGÜN kayıt* | *2 duruşma bugün* |
| Takvim | *E-0062-q7w · Duruşmanın sonucu girilmedi* | *19 Kas 11:15 · Küçükçekmece 4. İcra Ceza · D-0412* |
| Takvim | *Duruşma listesinden* | *Eski duruşma listesini içe al* (in ⋯) |
| Eşleşmemiş | *Ay tablosu: 2025!H4:I4 · Kaynak: KCD Tahsilatlar satır 93* | *Tahsilatlar tablosu, satır 93 · Tabloda aç* |
| Mali, every tab | *Tutarlar bu ekranda kalır, modele gitmez.* | A lock icon with this as its tooltip, once. |
| Yeni › Belge | *Ofis iskeleti · Boş iskelet* | *Ofis şablonu · Boş sayfa* |
| Yeni › Belge | *Hiçbir belge işaretli değil. Taslak dosya bilgilerinden kurulur.* | *Belge seçmezseniz taslak dosyanın bilgileriyle başlar.* |
| Edit duruşma | *☑ Takvime ekle · Bu büro için yazılabilir takvim tanımlı değil* | *☐ Takvime ekle (kapalı) · Büronun takvimini yönetici bağlayınca açılır* |
| Ayarlar › Veri | *Program henüz bir hücre yazmaz.* | Remove (no longer true). |
| Fake build gate | *Codex sayfasında Google köprüsü yoktur* | Not live, but the build still carries it; remove "Codex". |

## Data the screens expose

These are data matters, not design, but they decide how the design looks. A clean screen over messy data still looks careless.

| Severity | What shows | Proposal |
| --- | --- | --- |
| Fix now | Test records (D-9001, "DENEME …", "Program denemesi (silinecek)", "Deneme toplantısı", BK-0001/0002 documents) in everyone's live screens. | A "DENEME" büro hidden by default everywhere, including counts and Mali. The safety rule stays: hide, never delete. |
| High | Names and courts in capitals, mixed with title case. | The display rule from faz5/bosluk-veri applied to every name on screen; the sheet keeps what was typed. |
| Medium | Initials and full names of the same lawyer counted apart (Mali › Sorumluya göre); "Diğer" sorumlu values in Filtreler. | A person directory (Büro ve ekip) that resolves initials and spellings to one person, used by every grouping. |
| Medium | Imported tasks with dates inside their titles. | The one-time clean-up proposed under Bugün, previewed and done with "Geri al". |

## How this fits the unmerged and planned work

| Work | State | What this review adds |
| --- | --- | --- |
| faz5/takvim-2 | built · not merged notice line, paged list, sticky grid | Two-line items with parties, the shared kind colours, the month in the range, half-width weekends, a working "Bugün". |
| faz5/muvekkil-sayfa | half built · uncommitted | "Süren dosyalar" instead of "Açık"; no second card row in Mali; Müvekkiller as a rail item; Turkish sorting. |
| faz5/bosluk-veri | built · merge blocked by 3 tests | Its naming rule is also the display rule for courts and parties; merged-client resolution must feed Müvekkile göre and the top-10. |
| faz5/bosluk-hiz | merged locally · not live | The scrolling tab row with a fade fits the four-breakpoint rule; use it for every tab row on the phone. |
| 5.6 Bugün | planned | Split today into "Sonuç bekleniyor / Sırada"; cards in lawyer nouns; Geciken compact; practice-area gündem. |
| 5.4e Yeni | planned | Grouped kinds, verbs on save, one money field and one date field used by every form. |
| 5.8 + §4c Mali | partly live · data work open | The two dashboards above: every block works on today's data or waits for its column, with no duplicate cards and every count with its period. |
| 5.9 / 5.9c / 5.9d | planned | An index by field of law; each calculator states its table's date or that the table is missing. |
| 5.5 UYAP | planned | It needs a place: an "Gelen evrak" item on Bugün and a tab inside each dosya, not a ninth rail item. |
| 5.13 speed · database 4a.8 | in work | Instant lists make record search in ⌘K and virtualised 400-row lists possible; skeletons instead of blank pages. |
| Resizing (§4f left 1) | not built | The spec in "Space and resizing". |

## Order of work

This week · data and trust

1. Hide the test büro everywhere.
2. Merge takvim-2 after a browser walk; add parties to items.
3. Mali: remove duplicate cards, fix "Son 12 ay", name every count's period, move "Sil" into ⋯.
4. Past hours become "Sonuç bekleniyor" on Bugün, Dosyalar and the dosya page.
5. Replace the technical sentences listed in "Words on screen".

Next · the shared parts

1. Load the two fonts; 14 px base; the type scale.
2. One primary button colour; the kind colour map; four breakpoints.
3. ⌘K record search.
4. Draggable, remembered dividers and table columns.
5. The dosya header and tabs above the fold.

Then · screens on the new parts

1. Finish the Müvekkil redesign with the notes above.
2. Bugün (5.6) and Yeni (5.4e).
3. Gelir and Masraf dashboards as the data columns arrive.
4. Calculators by field of law, with honest table states.

Always · the check before publishing

Put each screen beside Dosyalar at 1366 × 768 and at 390 px. Ask four questions: does it show anything twice, is any sentence about the program, does any line show the wrong time, can every split be dragged? Any "yes" to the first three, or a "no" to the last, is a reason to hold the publish.

Not covered: Belge window editing (no draft was open), the Agent producing a dilekçe (it would send a request to a model), the Yönetim group's tools, and dark mode on the live app. Everything listed was seen on the live app on 25.11.2026, or read in the repository's code, plan and helper briefs.