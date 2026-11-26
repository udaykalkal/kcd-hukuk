# Ceza group: office-approval check (26.11.2026)

Method: statute text read through the soorgla Turkish-law tools (consolidated text with amendment tags: TCK 5237, CGTİHK 5275, CMK 5271), the tool `legal_estimate_parole_dates` used as an independent engine, and public sources found with WebSearch/WebFetch. Code read: `src/alan/hesap/ceza/*.ts`. Throwaway scripts in the scratchpad (`run.ts`, `run2.ts`) ran the calculators on my own inputs; nothing in the repository was changed.
Statute official source (not opened directly, read via the mirror): https://www.mevzuat.gov.tr (5237, 5275, 5271). Date read: 26.11.2026.

## Answers to the three open points

(a) **365 vs 360 days.** The premise "TCK m.49 counts a year as 360 days, a month as 30" is NOT in the current text of m.49 (it only holds m.49/1 one month to 20 years and m.49/2 short sentence = 1 year or less). Nowhere in TCK or 5275 did I find a written 360-day rule. For infaz dates the method "year 365 days, month 30 days, remainder of a day dropped, whole years added by the calendar" is what the independent engine uses (it cites Yargıtay 1. CD E.2023/8221 K.2024/4058, which I could NOT open) and what a law-firm calculator states (https://ayboga.av.tr/infaz-hesaplama-yatar-programi/: "1 yıl 365 gün, 1 ay 30 gün", fractions in the convict's favour). Result: the code (365/30 + calendar years) is right for the infaz calculator, and it gave the same dates as the engine in every case I ran (see below). Keep it. The 360/30 used in belirleme, ön ödeme, erteleme, mahsup is the court-practice way of writing a sentence "x yıl y ay z gün"; not in the statute text either, so it is MEDIUM.
(b) **4.6.2025 1/10 rule.** 5275 m.105/A/1 last sentence (7550/13, 4.6.2025): "en az onda birini ... beş günden az olmamak üzere" confirmed in the current text. Geçici m.11 (7550/17): the rule is not applied to offences committed before the day the article came into force (4.6.2025). The code's cut-off date (offence on or after 2025-06-04) is right. Still open: rounding of the tenth (code rounds DOWN, engine rounds UP: 2 yıl sentence = 365 days to serve, one tenth = 36,5 days: code 36, engine 37), and whether time already served before arrival (mahsup) counts toward the tenth.
(c) **Figure table.** The group needs NO yearly figure table: every number is a fixed statute number (listed in part B). TCK m.52/2 now says **100-500 TL** a day (the brief's "20-100 TL" is the old text); m.63 mahsup 500 TL a day; m.75 100 TL a day. The repo is right on all three.

Other findings from the current text: CMK m.231 as changed by 7589 (16.7.2026) was read and matches the code (see erteleme). 5275 m.107/5 was changed by 7593 (8.8.2026): the "one day = two days under age 15" rule now excludes 81-83, 102, 103, 188, 220. TCK m.31/4 added by 7593/2 (8.8.2026). 5275 geçici 10 fıkra 7-8 repealed by 7571 (24.12.2025). None of these change the verdicts below; m.107/5 and m.31/4 are not modelled and the screens already say so.

---

## (A) Calculators

### 1. `infaztarihleri` (koşullu salıverilme, denetimli serbestlik, hak ederek tahliye) — **HOLD**

| Item | Content |
|---|---|
| Rule | 5275 m.107/2 (1/2; 2/3 listed crimes; müebbet 24, ağır 30), m.107/4 (örgüt 2/3; 30/36), m.108/1 (tekerrür 2/3; 33/39), m.108/3 (ikinci tekerrür 3/4 since 7550), m.108/9 (3/4 for 102/2, 103, 104/2-3, 188 since 7242), m.105/A (1 year; 2 years mother with child 0-6; 3 years serious illness; tenth rule), geçici 6 and geçici 10/6 (3 years early DS for offences up to 31.7.2023), TCK m.63 |
| Verdict | **HOLD** |
| Reason | (1) The rate is chosen by the user's "infaz rejimi" box and ignores the offence date. TCK m.7/3 says koşullu salıverilme and tekerrür rules are NOT applied immediately: the law of the offence date applies. So "ikinci defa tekerrür 3/4" is right only for offences from 4.6.2025, and "3/4 (m.108/9)" only for offences from 15.4.2020 (7242). The engine switches rate on those dates (checked on 2025-06-03/04 and 2020-04-14/15); the code gives 3/4 for any date and so can show a release date years too late. (2) For offences up to 31.7.2023 the code uses 1 year DS by default and only warns; the engine applies the extra 3 years (geçici 10/6, if 3 months in open prison, on request): the DS date is up to 3 years later than the engine's. (3) One-day difference in the tenth rule (floor vs ceil). (4) m.107/3 caps for several sentences, m.107/5, children not modelled (screen warns). |
| Fix needed before approval | Use `sucTarihi` to pick the rate (tekerrür2: 3/4 only if offence ≥ 2025-06-04, else 2/3; dortteuc: 3/4 only if offence ≥ 2020-04-15, else the tekerrür/normal rate); make the DS threshold for offences ≤ 2023-07-31 an explicit question; decide floor/ceil for the tenth. Tests first, as always. |
| Date method | The 365/30 + calendar method matches the engine in all cases below. |

My re-computed cases (arithmetic by hand, then compared with engine and with the program):

| # | Inputs | Hand result | Engine | Program | Match |
|---|---|---|---|---|---|
| 1 | 5 yıl 4 ay, genel, start 01.03.2024, offence 2024 | 5×365+4×30 = 1945 days; half = 972 (972,5 cut); 972 = 2×365+242; 01.03.2024 + 2 y = 01.03.2026, +242 d = **29.10.2026** koşullu; DS = 29.10.2025; hak: 1945 = 5 y + 120 d: 01.03.2029 + 120 = **29.06.2029** | 29.10.2026 / 29.10.2025 / 29.06.2029 | same | yes |
| 2 | 9 yıl, genel, start 29.02.2024 (leap) | 3285; half 1642 (1642,5 cut) = 4×365+182; 29.02.2028 + 182 d = **29.08.2028**; DS 29.08.2027; hak 29.02.2033 → 28.02.2033 (no 29 Feb) | 29.08.2028 / 29.08.2027 / 28.02.2033 | same | yes |
| 3 | 2 yıl, genel, start 01.01.2026, offence 01.07.2025 | koşullu = 365 d → 01.01.2027; tenth of 365 = 36,5 d. At least a tenth means 37 whole days → DS not before **07.02.2026** (36 d would be 06.02.2026) | 07.02.2026 (37 d) | 06.02.2026 (36 d) | **no, 1 day** |
| 4 | 12 yıl, ikinci tekerrür, offence 01.01.2024, start 15.01.2024 | offence before 4.6.2025 so 2/3: 4380 × 2/3 = 2920 d = 8 y → koşullu **15.01.2032** | 15.01.2032 | 15.01.2033 (uses 3/4) | **no, 1 year** |
| 5 | 12 yıl, ikinci tekerrür, offence 10.01.2026, start 01.02.2026 | 3/4: 3285 d = 9 y → 01.02.2035 | 01.02.2035 | 01.02.2035 | yes |
| 6 | 12 yıl, 188 offence 01.01.2019, tekerrür, start 01.01.2022 | before 15.4.2020 so tekerrür rate 2/3 → 2920 d = 8 y → 01.01.2030 | 01.01.2030 | 01.01.2031 (3/4) | **no, 1 year** |

The repo's own hand-worked tests (6 yıl, 4 yıl leap, rates table, 2 yıl tenth = 36 days) agree with their code, but case 3 shows the 36-day expectation is a rounding choice, and cases 4 and 6 are not covered by any test.

### 2. `mahsup` (TCK m.63) — **APPROVE**

| Rule | Reason | Cases |
|---|---|---|
| TCK m.63/1: time before the judgment becomes final is taken off; adli para: one day counts as **500 TL** (text read, current) | Rule and figure match the current text; both ends of a period counted; overlapping periods refused | (1) 01.01-31.01.2024 (31 d) + 01.02-01.03.2024 (Feb 29 days + 1 Mar = 30 d) = 61 d; sentence 1 yıl 2 ay = 420 d; 420 − 61 = 359 = 11 ay 29 gün. Program: same. (2) adli para 100 gün × 300 TL = 30.000 TL; 31 days × 500 = 15.500; 30.000 − 15.500 = 14.500 TL. Program: same. |

### 3. `tekerrur` (TCK m.58) — **APPROVE** (with one note)

| Rule | Reason | Cases |
|---|---|---|
| TCK m.58/1 after final judgment; m.58/2 expires 5 years (sentence over 5 years) or 3 years (5 years or less, or fine) after the sentence was served; m.58/4 intentional vs negligent, foreign judgments; m.58/5 under 18 | Text read, current; the code follows every paragraph. Note: m.58/3 (hapis chosen when the law gives hapis or fine) is not shown; harmless. Boundary day of the 3/5 years is read as "tekerrür still applies on the anniversary, not after", the same one-day question as zamanaşımı (part C, Q3) | (1) previous 6 y, served 10.05.2019: 6 y > 5 y so 5 years → to 10.05.2024; new offence 10.05.2024 = applies, 11.05.2024 = does not. Program: same. (2) previous 4 y, served 10.05.2019: 3 years → to 10.05.2022; new offence 2023 = does not apply. Program: same. |

### 4. `erteleme` (TCK m.51 erteleme, CMK m.231 HAGB) — **APPROVE** (with one question)

| Rule | Reason | Cases |
|---|---|---|
| TCK m.51/1: 2 years or less (3 years if under 18 or "65 yaşını bitirmiş" at the offence), no earlier intentional sentence over 3 months, court's conviction; m.51/3 supervision 1-3 years and not less than the sentence. CMK m.231/5-8, 14 as changed by 7589 (16.7.2026): 2 years or less hapis or any adli para, no earlier intentional conviction, court's conviction, harm fully made good (231/9: or by monthly instalments), 5-year supervision, not for işkence/eziyet/kötü muamele, not combinable with erteleme (231/7) | Current text of both articles read; every condition in the code matches the 2026 text. The code's old warning ("CMK 231 changed by 7589, check") can now be reworded: checked 26.11.2026 against the text in force. The statute lets harm be paid in instalments during supervision (231/9); the tick box "zarar tamamen giderildi" should say so | (1) 2 yıl (720 d), age 30, clean, conviction, harm paid: erteleme yes, HAGB yes. Program: yes/yes. (2) 2 yıl 1 gün (721 d): both no. Program: no/no. (3) 2 yıl 6 ay, age 66: erteleme yes (limit 3 y), HAGB no (over 2 y). Program: yes/no. Also 2 y, harm not repaid: erteleme yes, HAGB no. Program: same |

Non-blocking question: "65 yaşını bitirmiş" is read by the code as age 65 or more. I could not find a decision or source on "bitirmiş" vs "doldurmuş" (searched). Only a person aged exactly 65 (between the 65th and 66th birthday) is affected.

### 5. `adliparacezasi` (TCK m.50, 52; 5275 m.106) — **APPROVE**

| Rule | Reason | Cases |
|---|---|---|
| m.52/1 5-730 full days × m.52/2 100-500 TL a day; m.52/4 mehil up to 1 year from finality, instalments at least 4, up to 2 years; m.50/1-a short hapis into adli para; 5275 m.106/3 unpaid part turned into whole days, m.106/7 at most 3 years (5 for several judgments), m.106/4 not for children, m.106/11 remainder to 6183 | All figures and limits match the current text; money kept in whole kuruş | (1) 33 gün × 123,45 TL = 4.073,85 TL; 4 instalments: 4.073,85 / 4 = 1.018,4625, so 1.018,46 ×3 + 1.018,47. Program: same. (2) 100 gün × 200 TL = 20.000; paid 5.050; unpaid 14.950 / 200 = 74,75 so 74 whole days = 2 ay 14 gün, 150 TL left to 6183. Program: "2 ay 14 gün", artan 150. Also 255 gün × 100 TL = 25.500 TL, program same. |

Notes (screen texts, not blocking): TCK m.50/2 (hapis chosen where the law gives hapis or fine: no conversion) and m.50/3 (30 days or less must be converted) are not mentioned in the "hapisten çevir" screen; m.106/6 (instalment right after 1/3 paid) not mentioned.

### 6. `onodeme` (TCK m.75) — **APPROVE**

| Rule | Reason | Cases |
|---|---|---|
| m.75/1: only fine, or hapis with upper limit not over 6 months, not uzlaşma; amount: maktu fine or lower limit; hapis = lower limit days × **100 TL**; both = sum; 75/4 seçimlik = fine; 10 days to pay; 3 equal monthly instalments if asked within 10 days; +50 % if again within 5 years (not taksirli); plus soruşturma giderleri | Matches the current text; the defect found earlier (blank upper limit with 8-month lower limit) is fixed. Not modelled and only half-explained: m.75/6 (for the listed offences, repeat within 5 years = no ön ödeme at all) | (1) fine lower limit 1.000 TL + gider 150 = 1.150 TL. Program: same. (2) hapis lower limit 30 days × 100 = 3.000; repeat +50 % = 4.500; 3 × 1.500. Program: same. (3) 60 gün × 100 + fine 2.000 = 8.000. Program: same. |

### 7. `davazamanasimi` (TCK m.66-67) — **HOLD** (one day)

| Rule | Reason | Cases |
|---|---|---|
| m.66/1: 30 / 25 / 20 / 15 / 8 years by the offence's upper limit (66/4); m.66/2 children 1/2 and 2/3; m.67/1 durma; m.67/2-4 kesilme restarts, total at most +1/2 | Periods, children, kesilme cap all match the current text. BUT the day count: Yargıtay Ceza Genel Kurulu 04.05.2023, 2021/38 E., 2023/256 K. is reported to say "the day the offence was committed is the first day of the period" (read at https://www.hukukihaber.net/ceza-genel-kurulunun-202138-e-2023256-k-sayili-karari ; the decision itself not opened; confidence MEDIUM). If so, 8 years from 15.03.2018 end on **14.03.2026**, and the case is time-barred from 15.03.2026. The program says "last day 15.03.2026, expired from 16.03.2026": one day late, in the unsafe direction | (1) offence 15.03.2018, 8 years: per CGK last day 14.03.2026; program 15.03.2026 (no on 15.03, yes on 16.03). **no, 1 day.** (2) offence 2015-01-10, upper limit 7 y (15-year class), kesilme 01.06.2019: restart 01.06.2019 + 15 y = 01.06.2034; cap 10.01.2015 + 22,5 y = 10.07.2037; earlier = 01.06.2034 (per code's convention). Program: 01.06.2034. Child 15-18, upper limit 4 y: 8 y × 2/3 = 5 y 4 ay: 01.01.2020 → 01.05.2025 (convention). Program: same. |

### 8. `cezazamanasimi` (TCK m.68) — **HOLD** (same day question)

| Rule | Reason | Cases |
|---|---|---|
| m.68/1: 40 / 30 / 24 / 20 / 10 years by the pronounced sentence; 68/2 children; 68/5 starts at finality | Table matches the current text. Same start-day question as 7 (day of finality counted as day 1 or not); the CGK reference is about dava zamanaşımı so for ceza zamanaşımı it is a likely analogy only | (1) 3 yıl sentence, final 31.01.2020: 10 years → 31.01.2030 by the code's convention (30.01.2030 if day 1 is counted). (2) 6 yıl: over 5 years → 20 years → 31.01.2040 (30.01.2040). Program: 31.01.2030 / 31.01.2040. Rule and table agree; only the day is open |

### 9. `cezabelirleme` (TCK m.61, 62, 31, 35, 39, 43) — **APPROVE**

| Rule | Reason | Cases |
|---|---|---|
| m.62/1 up to 1/6 (ağır → müebbet, müebbet → 25 yıl); m.35/2 teşebbüs 1/4-3/4 (ağır 14-21 y, müebbet 10-18 y); m.39/1 yardım half, max 8 y (ağır 15-20, müebbet 10-15); m.43/1 zincirleme +1/4 to +3/4 (m.43/3 excludes 4 crimes); m.31/2 half, max 9 y (ağır 13-18, müebbet 10-12); m.31/3 minus 1/3, max 15 y (ağır 19-27, müebbet 15-18); m.31/4 (7593, 8.8.2026) not modelled | Every number matches the text read on 26.11.2026. Day convention 360/30 and cutting off the day fraction at each step are court practice (I could not read TCK m.61; the engine cites "m.61/6"): MEDIUM. Screen warns about the order of steps and about 31/4 | (1) 4 yıl 2 ay 15 gün = 4×360+2×30+15 = 1.515 d; − 1/6: 1515 × 5/6 = 1262,5 → 1262 d = 3 y (1080) + 182 d = 3 yıl 6 ay 2 gün. Program: same. (2) 1 yıl (360 d) +1/3 = 480; teşebbüs 1/2 = 240; takdiri 1/6 = 200 d = 6 ay 20 gün. Program: same. (3) 15-18 age, 2 y 9 m 10 d = 1.000 d; − 1/3 = 666,7 → 666 d = 1 yıl 10 ay 6 gün. Program: same. (4) yardım 20 y → half 10 y, capped 8 y. Program: 8 yıl |

---

## (B) FIGURES TABLE (Resmî tablolar)

None of the ceza calculators reads a "Resmî tablo". All figures are fixed in the statute and written in the code. Nothing is "YOK – ofis girecek". For the record (and so the office can see them in one place):

| Figure (app name) | Value | Valid from | Source | Read | Confidence |
|---|---|---|---|---|---|
| Adli para: bir gün karşılığı en az / en çok | 100 TL / 500 TL | current text, TCK m.52/2 | mevzuat.gov.tr 5237 m.52 (via soorgla) | 26.11.2026 | HIGH |
| Adli para: gün sayısı | 5 - 730 | TCK m.52/1 | same | 26.11.2026 | HIGH |
| Adli para: taksit | at least 4, at most 2 years; mehil at most 1 year | TCK m.52/4 | same | 26.11.2026 | HIGH |
| Mahsup, adli para cezası: bir gün | 500 TL | TCK m.63/1 | same | 26.11.2026 | HIGH |
| Ön ödeme: hapis alt sınırı bir gün | 100 TL | TCK m.75/1-b | same | 26.11.2026 | HIGH |
| Ön ödeme: taksit | 3 equal, monthly; +50 % if repeated within 5 years | TCK m.75/1 | same | 26.11.2026 | HIGH |
| Adli para cezası hapse çevrilince en çok | 3 years (5 years several judgments) | 5275 m.106/7 | 5275 m.106 | 26.11.2026 | HIGH |
| Onda bir şartı | 1/10, at least 5 days; offences from 4.6.2025 | 5275 m.105/A/1 (7550/13) + geçici 11 | 5275 text; second source: a law-firm summary found by search (https://kulacoglu.av.tr/denetimli-serbestlik-nedir/ and others, press-type) | 26.11.2026 | HIGH (official text) |
| Rate dates the code must know | tekerrür-2 3/4 from 4.6.2025; m.108/9 3/4 from 15.4.2020 | 7550, 7242 | derived from article tags + TCK m.7/3; engine uses the same split | 26.11.2026 | MEDIUM |

---

## (C) HOLD: a lawyer's decision is needed

**Q1 (infaz, blocking).** For a client sentenced as "ikinci defa tekerrür" or for a 188 / 102-2 / 103 offence, which koşullu salıverilme rate does the office want the program to use when the offence was committed BEFORE the stricter rule started (before 4.6.2025, before 15.4.2020)? My reading of TCK m.7/3 (koşullu salıverilme and tekerrür rules follow the law of the offence date) is 2/3. Do you confirm? If yes, the program must pick the rate from the offence date (small code change, tests first).

**Q2 (infaz, blocking).** For offences up to 31.7.2023, geçici m.10/6 gives denetimli serbestlik 3 years early (after 3 months in open prison, on request, except the listed crimes). Should the program (a) show both dates (1 year and 3 years) side by side or (b) ask a question before it shows a DS date? Today it shows the 1-year date and a warning.

**Q3 (zamanaşımı and tekerrür boundary day).** Does the office accept Yargıtay CGK 2021/38 E., 2023/256 K. ("the day of the offence is the first day of the period") for dava zamanaşımı, so that 8 years from 15.03.2018 ends on 14.03.2026? If yes the program must show "last day 14.03.2026" (one day earlier than now). Same answer for ceza zamanaşımı and the 3/5 year limits of tekerrür?

**Q4 (infaz, tenth rule).** "En az onda biri" of 365 days = 36,5 days: round up to 37 days (the independent engine, and the wording "at least") or down to 36 (the program today)? And does time spent in tutukluluk before the start day count towards the tenth? Please compare one real müddetname with a tenth case.

**Q5 (infaz, release day).** I could not find an official worked example. Please check the "hak ederek tahliye" and koşullu dates once against a real müddetname (the 365/30 + calendar method matched the engine in every case, but the engine is a tool, not the prison's sheet).

**Q6 (non-blocking, erteleme).** "65 yaşını bitirmiş": does the office read it as "age 65 or more" (current) or "has finished the 65th year, so 66 or more"? Only one year of age is affected.

**Q7 (non-blocking, belirleme).** Does the office agree that each step cuts off the fraction of a day (course of practice) and that the year is written as 360 days in sentence-fixing, but 365 days in infaz? The statute text does not say either; both are the practice found in the tools and law-firm pages.

Could not check: the original PDF texts on mevzuat.gov.tr (read via mirror, with amendment tags); the Yargıtay decisions quoted by the tools or blogs (not opened except through a blog summary); TCK m.61; any official Adalet Bakanlığı / CTE worked example; no screen in a browser.
