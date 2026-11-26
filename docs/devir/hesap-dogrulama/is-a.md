# is-a: İş hukuku calculators (26.11.2026)

Tests: `src/alan/hesap/dogrulama/is-a.test.ts` (32 tests, hand-worked with exact fractions, half away from zero once). Run: `npx vitest run src/alan/hesap/dogrulama/is-a.test.ts`.
Before the fixes 9 of the 32 failed (proof, all real defects): zero/negative wage accepted (kıdem, ihbar, işe iade, ayrımcılık, sendikal, izin), exactly 3 years gave 8 weeks ihbar,
age 18 got 14 instead of 20 days leave, birth date after hire date accepted. After the fixes all 32 pass; `src/alan/hesap` folder passes (265+).
Sources used: 4857 m.5, 17, 21, 53, 59 (confirmed against Çalışma Bakanlığı SSS and published tables, not the mevzuat.gov.tr text itself, which could not be read as text here);
1475 m.14; 6356 m.25/5; 193 s. GVK m.25/7; 488 s. Damga Vergisi K. (1) sayılı tablo (binde 7,59). Kıdem tavanı: 64.948,77 TL (01.01-30.06.2026, Hazine ve Maliye genelgesi 06.01.2026),
73.729,87 TL (01.07-31.12.2026, press reports); 53.919,68 TL (01.07-31.12.2025, from memory, used only as a test input).

## Kıdem tazminatı (kidem.ts) - FIXED (wage guard)
Rule: 30 days' giydirilmiş wage per full year, months /12, days /365, wage capped at the tavan on the termination date; damga binde 7,59; no gelir vergisi/SGK (GVK 25/7).
| Input | Hand | Calculator | Match |
|---|---|---|---|
| 01.03.2015-28.02.2026, 100.000 (tavan 64.948,77) | 11y; brüt 714.436,47; damga 5.422,57; net 709.013,90 | same | yes |
| 15.01.2018-20.09.2025, 40.000 | 7y8m6d; brüt 307.324,20; damga 2.332,59 | same | yes |
| 10.01.2024-26.06.2026, 100.000, tavan 73.729,87 | 2y5m17d; brüt 181.614,51; net 180.236,06 | same | yes |
| 12.345,67, 3y1m1d | brüt 38.099,64; damga 289,18 | same | yes |
| wage 0 / negative | should refuse | was accepted (0 or negative result) | FIXED (red "Ücret sıfırdan büyük olmalı") |
| missing tavan / damga table | "<tablo> <tarih> girilmedi" | yes | yes |
Office to confirm: both start and end day counted (done so); the 29 February start case (29.02.2020 to 28.02.2023 shows 3y 1d because the anniversary is clamped to 28 Feb; 1 day difference, uncertain). Tavan 2026 H2 figure comes from press, not the circular itself.

## İhbar tazminatı (ihbar.ts) - FIXED
Rule m.17: under 6 months 2 weeks; 6 months to 1.5 years 4; 1.5 to 3 years 6; more than 3 years 8. Pay = weeks x 7 x aylık/30 (giydirilmiş); damga; gelir vergisi at the typed rate (no SGK).
Examples: 2 weeks 25.000 -> 11.666,67 / damga 88,55 / net 11.578,12; 4 weeks 33.333,33 -> 31.111,11 / 235,13... (net 30.874,98); 6 weeks 45.000 -> 63.000,00 / net 62.521,83; 8 weeks 50.000,01 -> 93.333,35;
GV 15 %: 50.000 x 56/30 = 93.333,33, damga 708,40, GV 14.000,00, net 78.624,93. All match.
Defect fixed (ihbar.ts `ihbarHafta`): exactly 3 years gave 8 weeks; law says "üç yıldan fazla", so 6 weeks (Çalışma Bakanlığı SSS agrees). Old test in is.test.ts updated. Also: wage <= 0 refused.
UNCERTAIN: exactly 1,5 years (law text overlaps 4 and 6 weeks; Ministry SSS says 4). Code keeps 6 and shows a warning line on screen in that exact case; office must confirm.
Exactly 6 months = 4 weeks (consistent).

## Yıllık izin (izin.ts) - FIXED
Rule m.53: year 1-5 14 days, 6-14 20 days, 15+ 26 days; age 18 and under (18 included) and 50 and over: at least 20 days. Pay = unused days x aylık/30. Partial last year not paid (warning shown).
Examples: 8 years, 40 used: 130-40=90 d x 30.000/30 = 90.000,00; 14 years 250 d, 15 years 276 d; 4 years 56 d, 39 used, 17 d x 25.000,55/30 = 14.166,98. All match.
Defects fixed: age 18 was treated as "under 18" (`yas < 18`, now `<= 18`, izin.ts); birth date after hire date was accepted (now refused); wage <= 0 refused. Old test in is.test.ts updated (18-year-old's second leave year is 20 days).
Office to confirm: age is taken on the day the leave right arises (hire anniversary); underground workers (+4 days, 6552) not handled.

## Giydirilmiş ücret (giydirilmis.ts) - VERIFIED
30.000 + 1.500 + 2.400 + 36.000/12 = 36.900; daily 1.230,00 (match). 1.000/12 = 83,33 rounded once: 10.083,33 (match). Negative extra items are silently left out (note, not changed).
Office to confirm: which payments count (screen already says so).

## İşe iade (iseIade.ts) - FIXED (wage guard only)
Rule m.21: idle time pay up to 4 months; non-reinstatement compensation 4-8 months. 40.000: 4 mo = 160.000,00 + 6 mo = 240.000,00 = 400.000,00; 2,5 months = 100.000,00; 7 months capped to 4; other monthly rights added; 3,999 / 8,001 refused; 8 = 320.000,00. All match. Wage <= 0 refused.
Office to confirm: the court decides the 4-8 months (screen says so). Damga is shown only; GV/SGK on idle-time pay are left to the bordro (screen says so).

## Özel (ozel.ts) - FIXED (wage guard only)
Kötü niyet (m.17/6) = 3 x ihbar pay: 30.000, 4 weeks: 28.000,00 x 3 = 84.000,00, damga 637,56, net 83.362,44 (match). Note: it triples the already-rounded ihbar figure; difference vs exact x3 is at most 1 kuruş.
Ayrımcılık (m.5/6): up to 4 months: 3,5 x 30.000 = 105.000,00, damga 796,95; 4 ok, 4,001 and 0 refused (match). Sendikal (6356 m.25/5): at least 12 months: 33.333,33 x 12 = 399.999,96, damga 3.036,00, net 396.963,96; 11,999 refused (match).
Wage <= 0 refused in all three.

## Date kit (isCezaKit.ts sureHesapla, ayEkle) - VERIFIED
Leap end date (01.03.2019-29.02.2024 = 5y), year-end, 31st (31.01-30.03.2020 = 2 months), month-end clamp (31.08.2023 + 6 months = 29.02.2024) all as expected. Not changed.

## Could not check
mevzuat.gov.tr article text could not be read as text (PDF); 4857 wording was confirmed through the Ministry FAQ and secondary sources. The 2026 H2 tavan and the 2025 H2 tavan are from press/memory, not the official circular. Browser/screen not walked (out of scope).
