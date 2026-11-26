# icra-usul: verification result (26.11.2026)

Tests: `src/alan/hesap/dogrulama/icra-usul.test.ts` (53 tests, all pass). Neighbours (`usul`, `icra`, `hukuk`, `diger.test`, `dizin.test`): 215 pass.
Every expected figure was worked by hand (arithmetic in the test comments). Sources are mostly secondary (law-firm, news, KPMG, PwC, alomaliye);
the Resmi Gazete annex PDFs are images and could not be read. This is said per item below.

Proof the gecikme zammı defect was real: with the old `diger.ts` the three new tests failed:
`9.000,00 expected / 8.520,00 got`, `6.350,00 / 6.313,33`, `2.636,67 / 2.663,33`. After the fix all pass.

## 1. Faiz engine (`hukuk/faiz.ts`, `hukuk/hesap.ts`) — VERIFIED, with one UNCERTAIN rule
- Rule: 3095 s. Kanun m.1-2 (yasal faiz, avans faizi), simple interest, TBK 121 (no interest on interest). Day count = calendar days from start (excluded) to end, every day 1/365 of the yearly rate; each rate period rounded once, half away from zero.
- Examples (all match): 100.000 TL, 10.03-10.09.2025, 24 %: 184 days = 12.098,63 TL | leap 01.01.2024-01.01.2025, 10.000 TL at 9 %: 366 days = 902,47 TL | rate change 01.06.2024 (9 % to 24 %): 31 d = 764,38 + 61 d = 4.010,96 | half-kuruş rounding (0,5 to 1, 0,49 to 0) | year-end change 01.01.2026 | blank, zero, negative, reversed dates, 30 February, empty table, start before first row.
- UNCERTAIN: leap year. The engine divides by 365 also in a leap year (a full leap year gives 366/365 of the yearly rate). Sources disagree (some say 366 in a leap year, some say always 365; no Yargıtay decision found). Left as is. Screens now warn when a stretch contains 29 February (added to nafaka/kira and icra dosya; the Faiz page `dizin.ts` is not in my group and still says only "365 gün").
- Rates (all typed by the office): yasal faiz was 9 % until 31.05.2024, 24 % from 01.06.2024, and reportedly 31 % from 31.07.2026 (new rule: 80 % of the TCMB reeskont rate, 12. Yargı Paketi). Ticari avans 2026 reported as 39,75 %. These are from secondary sources; the office must confirm against Resmi Gazete/TCMB.

## 2. Kısmi ödemeli faiz (`usul/faizKismi.ts`) — VERIFIED
TBK 100 order (masraf, faiz, anapara). Example: 100.000 TL, masraf 1.000, 24 %, 01.01-01.07.2025, 40.000 TL paid 01.04: first stretch 90 d = 5.917,81; after payment principal 66.917,81; second stretch 91 d = 4.004,07; total 70.921,88. Matches. Overpayment, wrong-date and negative payment refused.

## 3. oranSec, ortakDiger, digerIndeks — VERIFIED
Missing table gives "Yasal faiz 2026 girilmedi · yönetici girer". dilimliVergi (GVK m.103, 2024 brackets, matrah 500.000 = 113.400), kesir, oran satırı parser, dönem faizi all match hand figures.

## 4. Gecikme zammı (`usul/diger.ts`, 6183 m.51) — FIXED (two defects) + UNCERTAIN rounding
- Rule (PwC bulletin Nov 2025, Tahsilat Genel Tebliği examples via alomaliye): months counted from the vade; a monthly period whose rate changes inside it keeps the OLD rate for the whole month; the leftover days (ay kesri) are 1/30 of the monthly rate each, and the new rate applies from its effective day, that day included. Rates: 4,5 % from 21.05.2024 (CB Kararı 8484), 3,7 % from 13.11.2025 (CB Kararı 10556); one report says 3,7 % was confirmed again 27.07.2026.
- Defect 1: the stretch was cut AT the table date so the effective day itself was counted at the old rate (one day off). Defect 2: the timeline was cut inside a month and months were re-counted from the cut day, so a month straddling the change was split. Fix: `diger.ts` `kamuGecikmeZammi` (lines about 124-185) rewritten; the old test in `usul.test.ts` that encoded the old behaviour was replaced.
- Examples (match): 3 months 100.000 TL at 4,5 % = 13.500 | 2 ay 10 gün = 10.500 | 01.10-01.12.2025 (change on 13.11 inside month 2) = 9.000 | 20.10-05.12.2025 = 4.500 + 1.850 = 6.350 | 01.11-20.11.2025 (11 d at 4,5 %, 8 d at 3,7 %) = 2.636,67 | vade 31.01, 28.02 = 1 month = 4.500, 01.03 = 4.650.
- UNCERTAIN: published examples round the daily rate to 6 decimals (e.g. 3,5 %/30 = 0,001167), which gives slightly different kuruş (their 500.000 TL example: 22.340 against exact 22.333,33). The code uses the exact fraction. A warning line now says so. Also unconfirmed: month-end convention (31.01 + 1 month = 28.02) and the "1 TL minimum" seen in one example (not implemented).
- Office must confirm: rounding method with a real tahsilat makbuzu.

## 5. Harçlar (`usul/harc.ts`) — VERIFIED (figures secondary)
2026 (98 seri no.lu Tebliğ, RG 31.12.2025; figures from kpmgvergi.com): nispi binde 68,31, maktu karar ve ilam 732, başvurma 732, istinaf 2.002, temyiz 3.608,50. 492 s. HK 28/1-a peşin = 1/4. Examples (match): 200.000 TL: 13.662,00; peşin 3.415,50 | 5.000 TL: nispi 341,55 below 732 so 732, peşin 183 (warning shown) | istinaf 12.248,50, temyiz 13.855,00 | overpaid peşin gives iade warning. Not checked: whether peşin harç for a below-maktu case is 1/4 of maktu (code warns; office to confirm).

## 6. Vekâlet / AAÜT (`usul/vekalet.ts`) — VERIFIED + warnings added
- The tariff in force is the NEW one: RG 03.11.2026 (sayı 33419), asliye 62.000, sulh 40.000, tüketici 30.000, icra dairesi 12.500, icra mahkemesi 23.000; nispi tiers 800.000 at 16 %, 800.000 at 15 %, 1.600.000 at 14 %, 1.600.000 at 13 %, 2.400.000 at 11 %, 3.200.000 at 8 %, 4.000.000 at 5 %, 4.800.000 at 3 %, 5.600.000 at 2 %, then 1 %. The test table `deneme.ts` still holds the OLD 04.11.2025 figures (comment says RG 04.11.2025): fine for tests, but the OFFICE TABLE must be updated to the 03.11.2026 tariff. UNCERTAIN: figures from foreks/hukukihaber/harbiyehukuk (first four tiers confirmed by two sources, tiers 5-10 by one); the official annex was unreadable. The article text I could read (resmigazete 20261103-3.htm) confirms: m.11 (icra: up to 78.125 TL the maktu icra dairesi fee, 3/4 if paid in the ödeme süresi), m.13 (nispi, never below maktu, never above accepted/rejected amount), m.22 (series 100 % / 50 % / 40 % / 25 %), m.3 (not below, not above 3 times).
- Examples (match): 2.000.000 TL = 304.000 | 100.000 TL gives maktu 62.000 | 50.000 TL capped at 50.000 | karşı vekâlet 233.000 and 80.000 | 3.200.000 = 472.000 | 30.000.000 = 1.708.000 (all ten tiers) | icra 78.125 = 12.500, 100.000 = 16.000 (3/4: 12.000), 50.000 = 12.500 (3/4: 9.375), 10.000 capped | 120-file series = 5.500.000.
- Gap (not a number defect): m.13/3 (partial rejection of a maddi tazminat: opponent fee cannot exceed plaintiff fee) and m.13/4 (full rejection: maktu) are not applied. A warning line now tells the lawyer. Office: decide if they want these built.

## 7. Arabuluculuk (`usul/vekalet.ts` `arabuluculukDilimli`, `usul/tablolar.ts`) — FIXED (floor) + UNCERTAIN
- Rule: Arabuluculuk Asgari Ücret Tarifesi 2026 (RG 26.12.2025, sayı 33119, in force 01.01.2026) m.7/7: after a settlement the fee cannot be below 9.000 TL; m.7/6 commercial/ortaklık 13.000 TL; m.3/1 parties pay equally; multiple mediators and serial disputes have separate rules.
- Defect: no minimum was applied. Fix: new optional table value "Anlaşma halinde asgari ücret" (added to the table definition in `tablolar.ts`; if the office has not typed it the screen warns). Also: zero parties is now refused (was a division by zero). Example: settlement 100.000 TL gives nispi 6.000, floor makes 9.000.
- UNCERTAIN: the annex tier percentages and the single/multiple mediator rates could not be read, so the tier arithmetic was tested with round test rates only. The office must compare its table with the annex.

## 8. Gider avansı, tanık ücreti, damga vergisi — VERIFIED (arithmetic); amounts UNCERTAIN
Arithmetic matches (4 tebligat + dosya + bilirkişi = 2.950,50; 3 tanık = 2.700; damga 600.000 TL at binde 5,69 = 3.414; ceiling logic; sözleşme 9,48 binde). Damga rates are 488 s. DVK (1) sayılı tablo; the 2026 azami amounts, tebligat/dosya gideri and tanık ücreti amounts were not found officially; they stay office-typed table values.

## 9. Icra takibi (nafaka/kira), icra dosyası, tahsil harcı (`icra/takip.ts`, `icra/dosya.ts`) — VERIFIED arithmetic; harç model UNCERTAIN
- Nafaka/kira example matches (vades 05.01/05.02/05.03, takip 05.04.2025, 24 %: 59,178 + 38,795 + 20,384 kuruş = 1.183,57; total 31.183,57). Dosya example: 100.000 TL + 100 d interest 6.575,34, harç 6,55 % = 113.556,02.
- UNCERTAIN: the code takes tahsil + cezaevi harç out OF the payment (P/(1+h)). Whether the icra müdürlüğü computes it inside or on top could not be confirmed. Rates 4,55 / 9,10 / 11,38 % tahsil harcı are 2026 figures (KPMG); cezaevi 2 % has no source found. The screen already says "icra dairesinin dökümüyle karşılaştırın".

## 10. İhale (`icra/ihale.ts`) — UNCERTAIN rule, text fixed
- Teminat 1/10 of muhammen, 7-day payment, damga on the bid, KDV typed: arithmetic matches (muhammen 1.000.000, teklif 600.000: 500.000 + damga 3.414 + KDV 20 % 120.000 = 623.414).
- UNCERTAIN: asgari ihale bedeli. Code = max(muhammen/2, rüçhanlı alacak) + masraf. İİK 129 (which sends to 115) is often read as the bid must beat 50 % AND beat (rüçhanlı alacak + masraf), compared separately. I could not read the statute text (mevzuat PDF not extractable, lexpera paywalled). Left as is; a warning now states the alternative.
- Text fixed: the screen claimed a "yüzde beş" administrative fine "(İİK 114)". Sources disagree (5 % of bid vs up to 10 %); the line now says a fine may be imposed (İİK 133, 134) and to confirm the rate. Tapu harcı, tellaliye and other buyer costs are not in this calculator (stated in a warning).

## 11. Sıra cetveli (`icra/sira.ts`, İİK 206) — VERIFIED
Masraf first; 1. sıra and 2. sıra paid in full, 3. sıra gets the rest (example 1.000.000 - 50.000: C gets 250.000 of 500.000); same rank shares in proportion, leftover kuruş to the largest remainder (100 kuruş among three = 34/33/33); surplus to borçlu; invalid rank/masraf refused. Not checked: İİK 206 content of each of the four classes (the user types the rank) and rehinli alacak rules (İİK 207) are not modelled.

## What the office must confirm
1. Update Resmî tablolar to the AAÜT of 03.11.2026 (tiers and maktu above) and enter the arabuluculuk "Anlaşma halinde asgari ücret" (9.000 TL, 2026).
2. Yasal faiz and ticari avans rows (31 % from 31.07.2026 reported).
3. Leap-year day count (365 vs 366), gecikme zammı daily-rate rounding, harç inside/on top, ihale asgari bedel formula.
