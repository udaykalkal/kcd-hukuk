# Ceza group verification (26.11.2026)

Tests: `src/alan/hesap/dogrulama/ceza.test.ts` (51 tests, all pass) and the old `src/alan/hesap/ceza` tests (44, pass).
Sources: mevzuat.gov.tr text of TCK 5237 and CGTİHK 5275 as fetched on 26.11.2026 (read through a web summary, not the original PDF; the
PDF could not be read here). Statute figures should be glanced at by a lawyer once. Note: the brief said TCK m.52 daily amount "20-100 TL";
the current text says **100-500 TL** (code is right), and m.63 mahsup counts **500 TL a day** (code is right).

Defects proved failing first, then fixed (the failing run showed 6 failures: infaz warning, çocuk warning, ön ödeme gap, two zamanaşımı displays, zincirleme warning).

## 1. infaz.ts (koşullu salıverilme, denetimli serbestlik, hak ederek, mahsup, tekerrür) - FIXED (warnings) / UNCERTAIN (day convention)
Rule: 5275 m.107/2 (1/2; 2/3 for listed crimes; müebbet 24, ağır 30), m.107/4 (terör/örgüt 2/3; 30/36), m.108/1 (tekerrür 2/3; 33/39), m.108/3 (ikinci tekerrür 3/4),
m.108/9 (3/4 for 102/2, 103, 104/2-3, 188), m.105/A (one year; 2 years woman with child 0-6; 3 years serious illness; since 4.6.2025 at least 1/10 of the
required time and 5 days in the institution, geçici m.11: not for earlier offences), TCK m.63, m.58.
| Input | Hand-worked | Calculator | Match |
|---|---|---|---|
| 6 yıl, genel, 01.03.2024 | koşullu 01.03.2027, ds 01.03.2026, hak 01.03.2030 | same | yes |
| 4 yıl, 29.02.2024 (leap) | koşullu 28.02.2026, hak 29.02.2028 | same | yes |
| 9 yıl 2/3, 8 yıl 3/4, 12 yıl tekerrür2 3/4, 12 yıl örgüt 2/3 | 6 y, 6 y, 9 y, 8 y | same | yes |
| müebbet/ağır (genel, örgüt, tekerrür) | 24/30, 30/36, 33/39 y | same | yes |
| 2 yıl, suç 2025-07-01 | ds = start + 36 days (1/10) | same | yes |
| 20 gün ceza | ds = start + 5 days (min 5) | same | yes |
| mahsup 01.01-31.01.2024 + 01.02-01.03.2024 (leap) | 31 + 30 = 61 days; 420-61 = 359 = 11 ay 29 gün | same | yes |
| mahsup adli para 100 gün x 300 TL, 31 days | 30.000 - 15.500 = 14.500 TL | same | yes |
| tekerrür: önceki 6 yıl, infaz 10.05.2019 | var until 10.05.2024, yok 11.05.2024; 5 yıl ceza: 3 yıl rule | same | yes |
Fixed: warnings added when the offence date is before 31.07.2023 (geçici m.10/6: 3 years ds) or before 30.03.2020 (geçici m.6). Before, only a generic line said covid rules were not included.
UNCERTAIN, office must confirm: (a) the date method. The code turns years into 365 days (month 30) and adds whole years by the calendar; TCK m.49 counts year = 12 months, month = 30 days. Both give the same date for round figures, but for e.g. 5 yıl 4 ay the code gives 09.09 where the m.49 method gives 10.09 (1 day apart). The existing tests say this was matched against the office's own reference, so left unchanged; the screen already says "tahmin, müddetname esastır". Also whether the release day is the day the sentence runs out or one day earlier (start day counted) could not be checked against an official worked example. (b) The 4.6.2025 date for the 1/10 rule (law 7550/13) rests on one reading. (c) Not modelled: m.107/3 caps for several sentences, under-15 double counting, geçici m.6/10 three-year ds (warning only; the "ds eşiği" drop-down can be set to 3 yıl by hand).
Tekerrür: matches m.58/2, 58/4, 58/5; "yeni suç after the 5th anniversary" is read as exclusion from the day after; a lawyer should confirm the exact anniversary day.

## 2. erteleme.ts (TCK m.51, CMK m.231) - VERIFIED
Rule: m.51/1 two years (three if under 18 or 65+ at offence), no earlier intentional sentence over 3 months, court's conviction; m.51/3 supervision 1-3 years, not less than the sentence; CMK 231/5-6, 8, 9, 14.
Examples (all match): 2 yıl yes / 2 yıl 1 gün no (both erteleme and HAGB); 2 yıl 6 ay at age 17 or 65 yes, at 30 no; 3 yıl 1 gün at 17 no; earlier conviction blocks; zarar not repaired: erteleme yes, HAGB no; adli para: no erteleme, HAGB yes; işkence blocks HAGB; denetim "en az 1 yıl 6 ay" for 1,5 yıl, "en az 1 yıl" for 6 ay.
UNCERTAIN: the code's own warning says CMK 231 and TCK 31 were changed by laws 7589 and 7593 (2026); I could not read the CMK text, so the "2 years" and "zarar" conditions for HAGB need checking against the version in force. "65 yaşını bitirmiş" is taken as age 65 or more.

## 3. adliPara.ts (m.52, 50, 5275 m.106) - FIXED (warning)
Rule: 5-730 days x 100-500 TL a day; payment up to 1 year; installments up to 2 years, at least 4 installments; m.106 conversion in whole days, remainder to 6183, cap 3 years (5 years for several judgments), no conversion for children (m.106/4).
| Input | Hand | Calc | Match |
|---|---|---|---|
| 33 gün x 123,45 TL, 4 taksit | 4.073,85; 3 x 1.018,46 + 1.018,47 | same | yes |
| 730 x 500 | 365.000 | same | yes |
| 4 gün / 731 gün / 99,99 / 500,01 / 3 taksit | rejected | rejected | yes |
| 255 gün hapis x 100 TL | 25.500 | same | yes |
| 100 gün x 200 TL, paid 5.050 | 14.950 / 200 = 74 days, artan 150 TL | same | yes |
Fixed: the hapse-çevirme screen now warns about children (m.106/4) and the 5-year cap (m.106/7).

## 4. onOdeme.ts (TCK m.75 ön ödeme) - FIXED
Rule: only adli para, or hapis with upper limit up to 6 months, not uzlaşma; amount = maktu fine or lower limit; hapis = lower limit days x 100 TL; both = sum; seçimlik = fine (fıkra 4); within 5 years again = +50 % (not taksirli); 10 days to pay; 3 equal monthly installments; plus soruşturma giderleri.
Examples (all match): 1.000 + 150 gider = 1.150; 30 gün x 100 = 3.000, tekrar 4.500, installment 1.500; 60 gün x 100 + 2.000 = 8.000, seçimlik 2.000; 10.000,01 TL in 3 = 3.333,33 / 3.333,33 / 3.333,35; upper 181 days refused, 180 accepted.
Defect: when the upper limit was left blank, a lower limit of 8 months was accepted. Fixed (onOdeme.ts, new check before `let temel`): refused when blank upper limit and lower limit over 180 days.
Note: TCK m.75/6 (repeat within 5 years makes ön ödeme unavailable for a list of offences) is not modelled; the "tekrar" field and its note cover only the +50 % rule. Office to confirm the screen text is clear.

## 5. zamanasimi.ts (TCK m.66-68) - FIXED (display), rule VERIFIED
Rule: m.66/1 ağır müebbet 30, müebbet 25, upper limit 20 years or more 20, over 5 up to 20 years 15, others and fine 8; m.66/2 and 68/2 children: half (12-15) or two thirds (15-18); m.67/1 durma adds the days; m.67/2-4 kesilme restarts, total extension at most half; m.68/1 40/30/24/20/10.
Examples (match): 5 yıl -> 8; 5 yıl 1 gün -> 15; 19 y 11 ay -> 15; 20 yıl -> 20; 15.03.2018 + 8 = 15.03.2026 (kontrol that day: not yet; next day: expired); 29.02.2016 + 8 = 29.02.2024, + 15 = 28.02.2031; kesilme 01.06.2012 -> 01.06.2020; kesilmeler 2012 and 01.02.2014 -> capped at 12 years = 10.01.2022; durma 100 days; ceza zamanaşımı 3 y -> 31.01.2030, 5 y 1 gün -> 2040, 20 y -> 2044, müebbet 2050, ağır 2060; child 12-15 4 y, 15-18 5 y 4 ay (15.07.2023).
Defect: for 15-18 year olds the screen printed "5.333333333333333 yıl" (and 6.666666666666667). Fixed with a "5 yıl 4 ay" display helper (zamanasimi.ts, `yilAy`); dates were already right.
UNCERTAIN: the start day (day of offence counted or not) follows the code's convention (expiry at the end of the anniversary day); the cap for children is taken as half of the already reduced period; Feb 29 + 15 years is shown as 28 February. Lawyers should confirm.

## 6. belirleme.ts (TCK m.61, 62, 31, 35, 39, 43) - VERIFIED, warnings added
Rule: m.62/1 up to 1/6 (ağır -> müebbet, müebbet -> 25 yıl); m.35/2 1/4-3/4 (müebbet 10-18, ağır 14-21); m.39/1 half, max 8 (müebbet 10-15, ağır 15-20); m.43/1 1/4-3/4 (not for kasten öldürme, yaralama, işkence, yağma, m.43/3); m.31/2 half max 9 (müebbet 10-12, ağır 13-18), 31/3 one third off max 15 (15-18, 19-27). Year 360, month 30 (m.49).
Examples (match): 4 y 2 ay 15 gün = 1.515 gün, 1/6 off -> 1.262 gün = 3 y 6 ay 2 gün; 360 -> artırım 1/3 480 -> teşebbüs 1/2 240 -> 1/6 off 200; teşebbüs 1/4 -> 1.080, 3/4 -> 360, 1/5 and 4/5 refused; zincirleme 1/4 on 2 yıl = 900, 7/8 refused; yardım 10 y -> 5 y, 20 y -> 8 y; müebbet ranges and out-of-range refusals; 15-18 yaş 2 y 9 ay 10 gün (1.000) -> 666; takdiri over 1/6 refused.
Added: warning that m.43/3 excludes four crimes; warning that the order of steps (31, 43, 62) varies with the court's practice.
UNCERTAIN: rounding (the result is cut down to a whole day at every step, which can differ by one day from the court's own sheet); the place of the child reduction in the order; m.31/4 (law 7593, 2026) not modelled, screen already warns.

## Could not check
Original PDF text of the statutes (read through a web summary only); any official CTE/Adalet Bakanlığı worked example with dates (none found); the text of CMK m.231 as amended in 2026; screens in a browser (not asked).
