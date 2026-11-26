# icra-usul: office-approval verification (read 26.11.2026)

Group: faiz motoru, kısmi ödeme, oran seçimi, harçlar, sıra cetveli, icra dosyası, nafaka/kira takibi, gider avansı, tanık, damga,
gecikme zammı (6183 m.51), arabuluculuk, vekâlet (AAÜT), ihale.
Method: statute text through the Turkish-law MCP (soorgla) + official/public pages + the OFFICIAL ANNEX IMAGES of the AAÜT (RG 03.11.2026,
33419) and of the Arabuluculuk tariff (RG 26.12.2025, 33119), which I rendered to pictures and read page by page. Re-computations were done
with a throwaway Python script (scratchpad `calc.py`), not with the calculators. Repo untouched.

How the app takes figures: tables `harclar`, `gider-avansi`, `aaut-dilim`, `aaut-maktu`, `arabuluculuk-dilim`, `tanik-ucreti`, `damga-vergisi`,
`gecikme-zammi-donem` (oran table), `icra-harclari` (all in `src/alan/hesap/usul/tablolar.ts`) and the oran tables `yasal-faiz`, `ticari-avans`,
`ttk-1530` (`src/alan/hukuk/tablolar.ts`). A percentage is typed as percent: binde 68,31 = `6,831`; binde 9,48 = `0,948`; 4,55 % = `4,55`.
A tier scale is typed as WIDTHS ("Dilim n tutarı" = the width of that tier, not the cumulative limit) and "Dilim n oranı".

Counts: 11 APPROVE, 8 HOLD (an APPROVE means: rule and arithmetic are right AND it can be used once the figures in part B are typed).

---------------------------------------------------------------------------------------------------------------------------------

## (A) Verdict per calculator

| # | Calculator | Rule + article | Verdict | Reason | Two re-computed cases |
|---|---|---|---|---|---|
| 1 | Faiz engine (`hukuk/faiz.ts`) | 3095 m.1 (yasal; since 31.07.2026 = 80 % of TCMB reeskont of previous 31 Dec, law 7589/10), m.2 (ticari avans), simple interest, TBK 121 | APPROVE | Arithmetic and rounding right; rates come from the table. Two conventions are open and go to the lawyers (C1, C2): day of a rate change, 365 vs 366 in a leap year | (a) 100.000 TL, 10.03.2025-10.09.2025, 24 %: 184 d x 100.000 x 0,24 / 365 = 12.098,63 (app test same). (b) 100.000 TL, 15.07-15.08.2026, 24 % to 31.07 then 31 %: 16 d = 1.052,05 + 15 d = 1.273,97 = 2.326,02 under the app's rule (rate-change day at the old rate); 2.345,20 if the change day is counted at the new rate. Difference 19,18 TL per 100.000 TL per change |
| 2 | Kısmi ödemeli faiz | TBK 100 (masraf, faiz, anapara), TBK 121 | APPROVE | Order of imputation matches TBK 100; overpayment refused | 100.000 TL, masraf 1.000, 24 %, 01.01-01.07.2025, 40.000 paid 01.04: 90 d = 5.917,81; payment: 1.000 masraf + 5.917,81 faiz + 33.082,19 ana, ana left 66.917,81; 91 d = 4.004,07; total 70.921,88 (app same). Second: 3 payments of 10.000 TL nafaka (see 9) |
| 3 | Oran seçimi (`oranSec`, `ortakDiger`) | 3095 m.1-2, TTK 1530/7 | APPROVE | Picks table by type, shows "girilmedi" when the table is empty; no number in code | Empty `yasal-faiz` gives "Yasal faiz 2026 girilmedi"; typed contract rate 36 % gives one row dated on the start day (checked by reading code) |
| 4 | Harç: karar ve ilam, istinaf, temyiz (`usul/harc.ts`) | 492 HK (1) sayılı tarife, m.28/1-a | APPROVE | Nispi = value x binde 68,31, not below 732 (official 2026 figures, 98 Seri No); balance after peşin; istinaf 2.002 and temyiz 3.608,50 added | (a) 200.000 TL: 200.000 x 0,06831 = 13.662,00 (MCP court-fee tool gives the same); quarter 3.415,50; remaining 10.246,50; istinaf total 2.002 + 10.246,50 = 12.248,50. (b) 5.000 TL: 341,55 < 732 so 732 |
| 5 | Harç: başvurma | 492 HK (1) tarife A-I | HOLD | The table has ONE "Başvurma harcı" field, but the tariff has three: sulh hukuk 335,20; asliye/idare 732,00; BAM/Yargıtay 1.124,50. A sulh case would show 732 instead of 335,20 | 732 asliye x 1 = 732; for a sulh hukuk filing the true figure is 335,20 (app cannot show it) |
| 6 | Harç: peşin | HK 28/1-a (1/4 of karar harcı; **1/20 for ölüm ve cismani zarar tazminat davaları**) | HOLD | The 1/20 rule (traffic, iş kazası, destek davaları: the office's daily work) is not built; the calculator would show 1/4. Also open: peşin when the nispi is below the 732 minimum (code assumes 1/4 of 732 = 183) | 200.000 TL general dava: 13.662 / 4 = 3.415,50 (right); 200.000 TL cismani zarar: 13.662 / 20 = 683,10 (app shows 3.415,50, wrong) |
| 7 | Sıra cetveli (`icra/sira.ts`) | İİK 206 (4 classes; masraf first; same class pro rata) | APPROVE (condition below) | Class contents read from the statute text: 1. işçi alacakları/nafaka, 2. velayet-vesayet, 3. özel kanunla imtiyazlı, 4. others. Rehinli alacaklar rank BEFORE the four classes (206/1) and are not modelled: the lawyer must deduct them first | 1.000.000 TL - masraf 50.000 = 950.000. 3. sıra: C 500.000, D 1.000.000 with 650.000 left: C = 650.000 x 1/3 = 216.666,67, D = 433.333,33; total 650.000,00 (leftover kuruş to the larger fraction). Second: 1. sıra 200.000 paid in full, 2. sıra 100.000 paid, 650.000 left for 3. sıra as above |
| 8 | İcra dosyası + tahsil harcı (`icra/dosya.ts`) | 492 HK (1) tarife B-I (tahsil 4,55 / 9,10 / 11,38 %); **2548 s. Kanun m.1: cezaevi harcı 2 % is taken from the ALACAKLI and "borçluya yükletilemez"**; peşin harç is binde 5 of the takip amount and is set off against the tahsil harcı | HOLD | (1) The app adds cezaevi 2 % to the debtor's payoff (`harcOrani` = tahsil + cezaevi): legally wrong, debtor total too high by 2 %. (2) "İcra takibi peşin harcı" is a fixed TL field; the law makes it 5 per thousand of the takip amount, and it is deducted from the tahsil harcı at the end: not built. (3) The model "harç is computed on the alacak and added on top" is right (100.000 TL: 4.550 TL tahsil harcı, minus 500 TL peşin = 4.050 TL) | 100.000 TL, haciz öncesi: tahsil harcı 4,55 % = 4.550,00; debtor pays 104.550,00 (peşin 500 set off: 4.050 net). App with cezaevi 2 %: 106.550,00 (2.000 TL too much). Interest part: 100 d on 100.000 TL at 24 % = 6.575,34 (matches) |
| 9 | Nafaka / kira takibi (`icra/takip.ts`) | İİK 58-59 takip talebi; 3095 m.1; each month its own debt | APPROVE | Each unpaid month earns yasal faiz from its own due day; matches law and re-computation | 10.000 TL/month, vades 05.01, 05.02, 05.03.2025, takip 05.04.2025, 24 %: 90 d = 591,78; 59 d = 387,95; 31 d = 203,84; total 1.183,57; 30.000 + 1.183,57 = 31.183,57 (app same) |
| 10 | Gider avansı | HMK 120; HMK Gider Avansı Tarifesi, RG 28.10.2025, 33061 (art.4) | HOLD | Official structure: tebligat ücreti = **5 x number of parties** (x the PTT tebligat fee) + **530 TL** for "diğer iş ve işlemler". The app's "taraf başına tebligat gideri" and "dosya gideri" do not exist in the tariff. The tariff is renewed every Oct (Oct 2024, Oct 2025); I found no Oct-Nov 2026 text, the 2025 one may be replaced | Official: 2 parties, PTT fee 100 TL (example): 5 x 2 x 100 = 1.000 + 530 = 1.530 TL. App with its own fields would show a different structure (tebligat count x amount + dosya gideri) |
| 11 | Tanık ücreti | HMK 265/1 (not 259); HMK Tanık Ücret Tarifesi, RG 28.10.2025, 33061: **130 to 200 TL per day, proportional to the time lost**; yol, konaklama, beslenme paid as expenses | HOLD | The tariff gives a RANGE the judge applies, not a fixed day amount, and no per-km figure. Calculator multiplies days x one typed figure x km: acceptable only as an estimate; code cites HMK 259 | 3 witnesses x 1 day x 130 TL = 390 TL (low) to 600 TL (high); there is no official 2.700 (earlier test figure was a made-up daily amount) |
| 12 | Damga: sözleşme | 488 s. DVK (1) sayılı tablo I/A: binde 9,48; cap 29.115.961,10 TL per paper from 01.01.2026 (Seri No 71) | APPROVE | Rate and cap match two sources. Other papers have other rates (kira binde 1,89 etc.) and are not in this calculator | 3.000.000 TL contract: 3.000.000 x 0,00948 = 28.440,00 (below cap). 4.000.000 TL: 37.920,00; the cap of 29.115.961,10 is reached only above about 3.071 million TL |
| 13 | Damga: karar (and use in ihale) | DVK (1) tablo II: **kararlar (II.1.a) binde 9,48; ihale kararları (II.2) binde 5,69** | HOLD | One table field "Karar ve ihale oranı" holds two different rates. The test table uses 5,69 for "karar", which is wrong for a court decision (9,48). İhale calculator must use 5,69 | Decision for 600.000 TL: 600.000 x 0,00948 = 5.688,00; ihale decision on 600.000 TL: 600.000 x 0,00569 = 3.414,00 |
| 14 | Gecikme zammı (`usul/diger.ts` `kamuGecikmeZammi`) | 6183 m.51: monthly rate per month; ay kesri daily (1/30 of the monthly rate); rate from CK 8484 (4,5 % from 21.05.2024), CK 10556 (3,7 % from 13.11.2025) | APPROVE | Months from the vade; a month straddling a change keeps the old rate; leftover days follow the new rate from its first day. Matches the Tahsilat Genel Tebliği rule as reported by TÜRMOB/alomaliye (secondary). Open: daily-rate rounding (C3) and the "1 TL minimum" of m.51 (not built) | (a) 100.000 TL, 3 full months at 4,5 %: 13.500,00. (b) vade 20.10.2025, paid 05.12.2025: 1 month at 4,5 % = 4.500 + 15 d x 3,7/30 = 1.850 = 6.350,00. (c) 01.11-20.11.2025: 11 d at 4,5 % = 1.650 + 8 d at 3,7 % = 986,67 = 2.636,67 (app same) |
| 15 | Arabuluculuk, anlaşma (tier scale, single mediator) | Arabuluculuk Asgari Ücret Tarifesi 2026 m.7/2, 7/7 (not below 9.000), annex Birinci/İkinci Kısım | APPROVE | Tier scale read from the official annex; minimum 9.000 applied; parties pay equally (m.3/1). Not modelled: multiple mediators, seri uyuşmazlık 7.500/6.000, kira/tahliye base (half-year rent / one-year difference) which the lawyer types as the amount | 2.000.000 TL: 600.000 x 6 % = 36.000 + 960.000 x 5 % = 48.000 + 440.000 x 4 % = 17.600 = 101.600; 2 parties 50.800 each. 100.000 TL: 6.000 < 9.000 so 9.000 |
| 16 | Arabuluculuk, anlaşma olmadı (+ ticari/ortaklık floor) | Tarife m.7/3 (Birinci Kısım), m.7/6 (13.000 TL for commercial and ortaklığın giderilmesi) | HOLD | Birinci Kısım is a matrix (type of dispute x number of parties x first hour): e.g. aile 1.000 per party for 2 persons, ticari 1.500, işçi-işveren 1.130, tüketici 1.000, kira 1.170, ortaklık 1.170, diğer 1.000; 3-5 parties 2.200 to 3.200 fixed. The app has ONE field and also divides it by the parties. The 13.000 floor for commercial/ortaklık has no field | Aile, 2 parties: 2 x 1.000 = 2.000 total. App with one typed figure of, say, 2.000 divided by 2 would show 1.000 each (consistent only by luck); ticari 2 parties: 2 x 1.500 = 3.000 |
| 17 | Vekâlet ücreti AAÜT (nispi + maktu, series, karşı vekâlet) | AAÜT m.13 (nispi, never below maktu, never above the amount), m.22 (100/50/40/25 %), m.3, Üçüncü Kısım tiers | APPROVE (conditions) | Rule right; ALL figures read from the official annex (RG 03.11.2026). Conditions: the maktu rows with two values must be decided (C6); m.13/3-4 (partial or full rejection of a maddi tazminat) is not built and the screen warns | 2.000.000 TL asliye: 800.000 x 16 % 128.000 + 800.000 x 15 % 120.000 + 400.000 x 14 % 56.000 = 304.000. 100.000 TL asliye: 16.000 < 62.000 so 62.000; 30.000.000 TL: 1.708.000 (all nine tiers + 1 %) |
| 18 | İcra vekâlet ücreti | AAÜT m.11: up to 78.125 TL maktu icra dairesi 12.500; above, Üçüncü Kısım; 3/4 if paid in the ödeme süresi | APPROVE | 78.125 x 16 % = 12.500 so the two rules meet exactly; 3/4 rule right | 100.000 TL: 16.000 (3/4 = 12.000). 50.000 TL: 8.000 < 12.500 so 12.500 (3/4 = 9.375) |
| 19 | İhale (`icra/ihale.ts`) | İİK 114 as changed by 7589/1 (16.07.2026), İİK 115, 129 | HOLD | The official İİK 114 text (read via MCP) was changed on 16.07.2026: item 8 now separates the first artırma (teklif must pass 50 % of muhammen; 100 % in the special all-heirs ortaklık sale) from the second (greater of 50 % and rüçhanlı alacaklar, PLUS masraf). The code applies "max(50 %, rüçhanlı) + masraf" to every artırma. Teminat 10 % and 7-day payment are right. The idari para cezası is stated by the statute as **5 % of the offer** (item 9); İİK 133 (cited in the app's warning) is repealed since 2021 | Teminat 1.000.000 x 10 % = 100.000. First artırma, muhammen 1.000.000: minimum offer must pass 500.000 (code says 500.000 + masraf, with masraf 20.000: 520.000: differs from the 2026 text if masraf is meant only for the 2nd) |

---------------------------------------------------------------------------------------------------------------------------------

## (B) FIGURES TABLE (what the yönetici types in Resmî tablolar)

Confidence: HIGH = official text or 2+ agreeing sources; MEDIUM = one reliable source; LOW = press only. "YOK" = no sourced figure, office enters.
All "read on" = 26.11.2026.

### B1. Faiz tables (oran tables: row date + yearly %)

| App table | Row (date → value) | Valid | Source URL | Confidence | Used by |
|---|---|---|---|---|---|
| yasal-faiz | 01.01.2020 → 9 | to 31.05.2024 | https://www.uab.gov.tr/media/ky3l5c2s/kanuni-ve-temerrut-faiz-oranlari-20260909.pdf (Ministry table dated 09.09.2026) | HIGH | 1,2,3,9,8 |
| yasal-faiz | 01.06.2024 → 24 | to 30.07.2026 | same | HIGH | same |
| yasal-faiz | 31.07.2026 → 31 | open (next change: 80 % of the TCMB reeskont of 31.12.2026 from 01.01.2027, or 30.06 rule) | same + 3095 m.1 (7589/10, RG 31.07.2026, 33326) via https://soorgla.com/mevzuat/3095-kanuni-faiz-ve-temerrut-faizine-iliskin-kanun/ ; MCP legal_get_legal_interest_rates; harbiyehukuk.com | HIGH | same |
| yasal-faiz | before 01.01.2020 | | not read | YOK (office enters if needed) | |
| ticari-avans | 28.12.2024 → 49,25 | to 07.03.2025 | UAB table above (dates are the TCMB tebliğ dates) | HIGH (rate), see C2 for the date convention | 1,3,8,9 |
| ticari-avans | 08.03.2025 → 44,25 | to 16.09.2025 | same | HIGH | |
| ticari-avans | 17.09.2025 → 42,25 | to 19.12.2025 | same | HIGH | |
| ticari-avans | 20.12.2025 → 39,75 | open (no later change found; policy rate fell to 36 % on 23.10.2026, check TCMB page) | UAB table; https://www.alomaliye.com/2025/12/20/reeskont-ve-avans-islemlerinde-uygulanacak-faiz-oranlarinin-tespiti-20-12-2025/ ; MCP tool (shows 2025-12-20 for the TCMB rate and 2026-01-01 as the start of the ticari temerrüt rate) | HIGH | |
| ticari-avans | 01.04.2024 → 51,75 and 01.11.2023 → 36,75 | | UAB table prints these dates in a confusing way | LOW (dates unclear; check TCMB) | |
| ttk-1530 | 01.01.2026 → 43 | open | TCMB tebliğ RG 02.01.2026, 33125 (TTK 1530/7): https://www.alomaliye.com/2026/01/02/2026-yili-mal-ve-hizmet-tedarikinde-gec-odemelerde-uygulanacak-temerrut-faiz-orani/ ; haberturk.com/tcmb-temerrut-faiz-oranini-dusurdu-3850372-ekonomi | HIGH | 3 |
| ttk-1530 | 01.01.2025 → 53,25 | to 31.12.2025 | haberturk article (says "down from 53.25 %") | MEDIUM | |

### B2. Gecikme zammı (6183 m.51)

| App table | Row | Valid | Source | Confidence | Used by |
|---|---|---|---|---|---|
| gecikme-zammi-donem (oran, monthly %) | 13.11.2025 → 3,7 | open (no 2026 change found in the RG index) | Ministry file https://www.uab.gov.tr/media/5jhbhlrt/tecil-faizi-ve-gecikme-zammi-oranlari-2025-11-13.pdf (CK 10556, RG 13.11.2025, 33076); MCP; KPMG vergi | HIGH (up to 13.11.2025); still in force on 26.11.2026: MEDIUM-HIGH, glance at GİB/Hazine page before use | 14 |
| same | 21.05.2024 → 4,5 | to 12.11.2025 | same file (CK 8484) | HIGH | 14 |
| same | 14.11.2023 → 3,5; 21.07.2022 → 2,5; 30.12.2019 → 1,6; 02.10.2019 → 2,0; 01.07.2019 → 2,5; 05.09.2018 → 2,0; 19.10.2010 → 1,4 | each until the next row | same file | HIGH | 14 |
| gecikme-zammi · "6183 aylık oran" (older single-value table) | 3,7 | from 13.11.2025 | same | HIGH | Vergi gecikme calculator (other group) |

### B3. Harçlar (98 Seri No.lu Harçlar K. Genel Tebliği, RG 31.12.2025, 5. Mükerrer; valid 01.01.2026 to 31.12.2026)

| App table | Field | Value to type | Source | Confidence | Used by |
|---|---|---|---|---|---|
| harclar | Karar ve ilam harcı oranı | 6,831 (= binde 68,31) | https://kpmgvergi.com/pratik-bilgiler/1/10 ; MCP legal_calculate_court_fee (13.662 on 200.000) | HIGH | 4,6 |
| harclar | Maktu karar ve ilam harcı | 732,00 | same | HIGH | 4,6 |
| harclar | İstinaf başvurma harcı | 2.002,00 | same | HIGH | 4 |
| harclar | Temyiz başvurma harcı | 3.608,50 | same | HIGH | 4 |
| harclar | Başvurma harcı | 732,00 for asliye; sulh hukuk 335,20; BAM/Yargıtay 1.124,50 | same | HIGH (figures), model HOLD (row 5) | 5 |
| icra-harclari | Tahsil harcı · haciz öncesi | 4,55 | KPMG page above; https://hukukcularevi.com/icra-harc-ve-masraflari-2026-kim-oder-ne-kadar/ ; kazimceylan.av.tr | HIGH | 8 |
| icra-harclari | Tahsil harcı · haciz sonrası | 9,10 | same | HIGH | 8 |
| icra-harclari | Tahsil harcı · satış sonrası | 11,38 | same | HIGH | 8 |
| icra-harclari | İcra takibi başvurma harcı | 732,00 | same | HIGH | 8 |
| icra-harclari | İcra takibi peşin harcı | **not a TL figure**: 0,5 % (binde 5) of the takip amount, set off from the tahsil harcı. Leave empty until the calculator is changed | hukukcularevi, kazimceylan | MEDIUM (2 secondary sources, no official text read) | 8 |
| icra-harclari | Cezaevi harcı | **do not enter**: 2 % by 2548 m.1, charged to the alacaklı, "borçluya yükletilemez" (the calculator wrongly adds it to the debtor) | https://soorgla.com/mevzuat/2548-... (statute text) | HIGH (rule), HOLD row 8 | 8 |
| harclar / 2027 | all above change on 01.01.2027 (yeniden değerleme) | | | | |

### B4. Vekâlet ücreti AAÜT, in force from 03.11.2026 (RG 03.11.2026, 33419; annex read from the official PDF https://www.resmigazete.gov.tr/eskiler/2026/11/20261103-3-1.pdf, pages 7-10)

aaut-dilim (widths, then rates; all HIGH, official annex Üçüncü Kısım; used by 17, 18):

| Field | Value |
|---|---|
| Dilim 1 tutarı / oranı | 800.000,00 / 16 |
| Dilim 2 | 800.000,00 / 15 |
| Dilim 3 | 1.600.000,00 / 14 |
| Dilim 4 | 1.600.000,00 / 13 |
| Dilim 5 | 2.400.000,00 / 11 |
| Dilim 6 | 3.200.000,00 / 8 |
| Dilim 7 | 4.000.000,00 / 5 |
| Dilim 8 | 4.800.000,00 / 3 |
| Dilim 9 | 5.600.000,00 / 2 |
| Son dilim oranı | 1 (above 24.800.000,00) |

aaut-maktu (HIGH, official annex İkinci Kısım İkinci Bölüm; the figures are the same for all courts of that kind):

| Row in the app | Value | Note |
|---|---|---|
| Sulh hukuk mahkemesi | 40.000,00 | item 8 |
| Asliye hukuk mahkemesi | 62.000,00 | item 10 |
| Asliye ticaret mahkemesi | 62.000,00 | "Asliye Mahkemeleri" (reading: MEDIUM, tariff does not list ticaret separately) |
| İş mahkemesi | 62.000,00 | same reading, MEDIUM |
| Tüketici mahkemesi | 30.000,00 | item 11 |
| Aile mahkemesi | 62.000,00 | same reading, MEDIUM |
| İcra mahkemesi | 15.000,00 (işler) **or** 23.000,00 (dava ve duruşmalı işler) | items 2 and 3: lawyer decides, C6 |
| İcra dairesi | 12.500,00 | item 1 |
| Bölge adliye mahkemesi | 45.000,00 ilk derece / 28.000,00 istinaf one hearing / 55.000,00 istinaf several hearings or keşif | item 18, C6 |
| Yargıtay | 85.000,00 ilk derece; 50.000,00 temyiz duruşması | items 20, 22, C6 |
| (not in the app) fikri ve sınai haklar 70.000; ağır ceza 86.000; idare/vergi 40.000 / 52.000 | | |

Other official AAÜT figures seen: m.11 threshold 78.125,00 TL; m.16/2 threshold 62.500,00 TL; büroda sözlü danışma 5.500; yazılı danışma 9.000; dilekçe 7.500.

### B5. Arabuluculuk (Arabuluculuk Asgari Ücret Tarifesi, RG 26.12.2025, 33119, in force 01.01.2026; text and annex read from https://medya.barobirlik.org.tr/BaroWebSite/uploads/20/2026_arabuluculuk.pdf, the Gazette copy)

arabuluculuk-dilim (single mediator, İkinci Kısım; HIGH, official annex; used by 15):

| Field | Value |
|---|---|
| Dilim 1 tutarı / oranı | 600.000,00 / 6 |
| Dilim 2 | 960.000,00 / 5 |
| Dilim 3 | 1.560.000,00 / 4 |
| Dilim 4 | 3.120.000,00 / 3 |
| Dilim 5 | 9.360.000,00 / 2 |
| Dilim 6 | 12.480.000,00 / 1,5 |
| Dilim 7 | 24.960.000,00 / 1 |
| Dilim 8, 9 | leave empty |
| Son dilim oranı | 0,5 (above 53.040.000,00) |
| Anlaşma halinde asgari ücret | 9.000,00 (m.7/7; HIGH) |
| Anlaşma olmayınca asgari ücret | **no single figure**: Birinci Kısım matrix (see row 16); YOK |
| (multiple mediator rates, not in app) | 9 / 7,5 / 6 / 4,5 / 3 / 2,5 / 1,5 / 1 |
| (not in app) commercial and ortaklık floor | 13.000,00 (m.7/6); seri uyuşmazlık 7.500 commercial / 6.000 other (m.7/4) |

### B6. Damga, gider avansı, tanık

| App table | Field | Value | Source | Confidence | Used by |
|---|---|---|---|---|---|
| damga-vergisi | Sözleşme oranı | 0,948 (binde 9,48) | https://kpmgvergi.com/pratik-bilgiler/1/9 ; PwC (damga page, snippet) ; DVK Genel Tebliği 71 | HIGH | 12 |
| damga-vergisi | Sözleşme azami tutarı | 29.115.961,10 (per paper, from 01.01.2026) | KPMG; PwC snippet; orgtr.org Tebliğ 71 | HIGH | 12 |
| damga-vergisi | Karar ve ihale oranı | **two rates**: karar 0,948 (binde 9,48); ihale kararı 0,569 (binde 5,69) | KPMG (II.1.a and II.2) | HIGH (rates), field model HOLD (row 13) | 13, 19 |
| damga-vergisi | Karar ve ihale azami tutarı | 29.115.961,10 (same per-paper cap; the page does not repeat it for kararlar: reading, MEDIUM) | KPMG | MEDIUM | 13, 19 |
| gider-avansi | Taraf başına tebligat ve posta gideri | YOK: the tariff says 5 x taraf sayısı x PTT tebligat fee; the PTT fee is not in the tariff | https://www.resmigazete.gov.tr/eskiler/2025/10/20251028-2.htm | HIGH (structure) / YOK (PTT fee) | 10 |
| gider-avansi | Dosya gideri | YOK: no such item in the tariff. "Diğer iş ve işlemler" = 530,00 (RG 28.10.2025; may be renewed in Oct-Nov 2026, not found) | same | HIGH for 530 as of 28.10.2025, MEDIUM for 2026 | 10 |
| tanik-ucreti | Günlük ücret | range 130,00 to 200,00 (judge fixes by time lost) | https://www.resmigazete.gov.tr/eskiler/2025/10/20251028-4.htm (HMK Tanık Ücret Tarifesi, RG 33061); ntv.com.tr (2026 CMK tariff, same range) | HIGH (range) / MEDIUM that nothing newer exists | 11 |
| tanik-ucreti | Kilometre başına yol gideri | YOK: actual expenses, no per-km figure in the tariff | same | HIGH (that it does not exist) | 11 |

---------------------------------------------------------------------------------------------------------------------------------

## (C) HOLD / needs a lawyer's decision (plain questions)

C1. Faiz: on the day a rate changes (for example 31.07.2026, 31 %), which rate applies to that day? The program counts the change day at the OLD rate (day 31.07 at 24 %); the other reading is the new rate from its first day. Difference: 19,18 TL per 100.000 TL for each change.
C2. Faiz: in a leap year does the office divide by 365 (program) or 366? And for ticari avans: do you want the TCMB rate by its tebliğ date (as the Ministry table lists it, and as the figures in B1) or the strict 3095 m.2 wording, "the avans rate in force on 31 December of the previous year" (fixed for the whole year, with the 30 June five-point rule)? For 2025 the two give different rates (strict: 49,25 for the year; by date: 49,25, 44,25, 42,25...). Also: does the 39,75 start on 20.12.2025 or 01.01.2026?
C3. Gecikme zammı: does the tax office round the daily rate to 6 decimals (3,7/30 = 0,001233) or keep the exact fraction (program)? One real tahsilat makbuzu answers it. Also confirm "a month in which the rate changes keeps the old rate for the whole month" and whether the 1 TL minimum of m.51 matters to you.
C4. Harç: (a) Do you want the 1/20 peşin rule for ölüm ve cismani zarar tazminat davaları added (HK 28/1-a)? (b) Peşin harç when the nispi harç is under 732: 1/4 of 732 (183) or something else? (c) Başvurma harcı differs by court (sulh 335,20 / asliye 732 / BAM 1.124,50): should the screen ask for the court?
C5. İcra harcı: the 2 % cezaevi harcı is paid by the alacaklı and cannot be put on the borçlu (2548 m.1). Should the screen show it as a separate deduction from the alacaklı's money? And peşin harç is 0,5 % of the takip amount set off against the tahsil harcı: confirm the program should do that.
C6. AAÜT rows with two or three values: İcra mahkemesi 15.000 (işler) or 23.000 (dava/duruşmalı)? Bölge adliye 28.000 / 45.000 / 55.000? Yargıtay 85.000 / 50.000? Do aile, iş and asliye ticaret use the asliye 62.000 (the tariff lists only "Asliye Mahkemeleri")? Do you want m.13/3-4 (partial or full rejection of a maddi tazminat) built, or is the warning enough?
C7. Arabuluculuk: for "anlaşma olmadı" the fee is a table by dispute type, number of parties and hour. Which cases does the office need (aile, ticari, işçi-işveren, kira, ortaklık, diğer)? And should the 13.000 floor for ticari/ortaklık be asked on the screen? Multiple mediators and kira/tahliye base (half-year rent) are not built.
C8. Gider avansı and tanık: the program's fields (per-taraf tebligat amount, dosya gideri, daily witness fee per km) do not match the official tariffs (5 x taraf tebligat + 530 TL; 130-200 TL judge-fixed per day). Do you want these two screens rebuilt, or kept as an estimate screen with a clear note? Also please look at the Resmî Gazete after 28.10.2026 for the new year's tariffs.
C9. Damga: a court decision is taxed at binde 9,48, an ihale decision at binde 5,69: confirm, and confirm that the icra ihale damga is the 5,69 one.
C10. İhale: after the 16.07.2026 change of İİK 114 the minimum offer differs for the first artırma (50 % of muhammen, 100 % in the all-heirs ortaklık sale) and the second artırma (greater of 50 % and rüçhanlı alacaklar, plus masraf). The program uses the second rule for both. Do you want the two artırma separated, and the 5 % idari para cezası added to the warning?
C11. Sıra cetveli: rehinli alacaklar (İİK 206/1) are paid before the four classes. The program starts after them: confirm the lawyer should subtract them first, or ask for a rehinli class.

---------------------------------------------------------------------------------------------------------------------------------

Limits (said plainly): the Resmî Gazete AAÜT and arabuluculuk annexes were read as page pictures, so every number in B4 and B5 was typed from what I saw; one more person should compare them once with the page. Gecikme zammı month rule, tahsil harcı, damga and 2026 harç figures rest on secondary sources (KPMG, PwC, TÜRMOB, law-firm pages); the 98 Seri No tebliğ itself was not read. No later gecikme zammı Cumhurbaşkanı Kararı or TCMB avans tebliğ after the dates above was found, but a negative search is not proof. The 2026-27 HMK gider avansı and tanık tariffs, if renewed in Oct-Nov 2026, were not found.
