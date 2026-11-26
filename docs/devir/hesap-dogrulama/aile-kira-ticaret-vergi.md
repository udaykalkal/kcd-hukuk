# Group aile-kira-ticaret-vergi (checked 26.11.2026)

Tests: `src/alan/hesap/dogrulama/aile-kira-ticaret-vergi.test.ts` (80 tests, all pass). Every expected number was worked by hand
(arithmetic in the test titles) and cross-checked with a throwaway script, never with the calculator.
Neighbours run green: `diger.test.ts`, `dizin.test.ts`, `src/alan/hukuk`, `src/ui/ekranlar/hukuk`. Not run: `npm run tam`, browser.

**Proof of the defects (before the fix, the new test file gave "10 failed | 69 passed")**: veraset card (3 tests: 344.000.000 instead of
359.000.000 kuruş; missing 4th limit / 5th rate not detected), kira %25 warning, TBK 351 (gave 05.10.2024, expected 10.09.2024),
gecikme zammı official examples (758.333 instead of 758.350; 17.500 instead of 17.505; half rate 43.167 instead of 43.170), vergi mahkemesi
holiday test (my own test bug, see UNCERTAIN note on 2025 holidays), patent leap-day test (my own arithmetic slip: 2040 is a leap year; test corrected).

## What is NOT in this group's files (the brief assumed it was)
`vergi.ts` has NO KDV, stopaj, gelir vergisi, damga vergisi calculator. It has: gecikme zammı/faizi, VUK 376 ceza indirimi, İYUK 7 dava süresi.
Gelir vergisi tarifesi appears only inside "Değer artışı kazancı" (table `gelir-vergisi`); damga only as a rate in "Sermaye artırımı giderleri".
`kira/` has NO depozito (TBK 342) calculator and NO automatic 25 % cap. `ticaret.ts` has no bilanço and no poliçe (çek and bono only).
If lawyers expect those, they do not exist yet (a gap, not a wrong number). TBK 342 for the record: güvence at most 3 aylık kira, in a vadeli
tasarruf hesabı; the bank releases it only with both sides' consent, a final enforcement or a final judgment.

---
## Nafaka artışı — VERIFIED
Rule: TMK m.176/4 (iratın mali durum değişince artırılması), m.182/2. The index limit to the payer's income rise is court practice (screen already warns).
| Input | Hand | Calculator | Match |
|---|---|---|---|
| 12.345,67 × %33,5 | artış 1.234.567 × 0,335 = 413.579,945 → 413.580 kuruş; yeni 16.481,47 | same | yes |
| 10,01 × %50 | 5,005 → 5,01 (half away from zero) | 5,01 | yes |
| 20.000, TÜFE %50, gelir artışı %20 | 24.000 | 24.000 | yes |
| 0 TL; elle oran blank; TÜFE table missing | refused / "TÜFE yıllık değişim girilmedi" | same | yes |
Office must confirm: AYM decision 4.6.2026 (E.2025/156, K.2026/131) cancelled "süresiz" in TMK 175 (yoksulluk nafakası), effective after a 9-month wait
(one source says 30.06.2027); a 13th judicial package on süreli nafaka is only a draft (not seen as law on 28.10.2026). Found by web search only, not read in the Resmî Gazete: the office should check. It does not change the artış arithmetic.

## Yasal miras payları — VERIFIED
Rule: TMK m.495-499, m.501. Eş: 1/4 with altsoy, 1/2 with ana-baba zümresi, 3/4 with büyük ana-baba; whole if no zümre.
| Case | Hand | Calc | Match |
|---|---|---|---|
| eş + 2 altsoy kolu | 1/4, 3/8, 3/8 | same | yes |
| eş + anne sağ + baba ölü, 2 kardeş | 1/2, 1/4, 1/8, 1/8 | same | yes |
| eş + yalnız anne | 1/2, 1/2 (m.496/3) | same | yes |
| eş + 3. zümre (2 anne tarafı, 1 baba tarafı) | 3/4, 1/16, 1/16, 1/8 | same | yes |
| nobody / only eş | Devlet / 1 | red / 1 | yes |
Limits already on screen: ölmüş büyük ana-babanın altsoyu hesaba katılmıyor; kol içi bölüşüm ayrı.

## Saklı pay ve tenkis — VERIFIED
Rule: TMK m.505, m.506 (altsoy 1/2, ana-baba 1/4, eş: tamamı altsoy/ana-baba ile, aksi 3/4 of yasal pay; kardeş yok), m.560.
| Case | Hand | Calc | Match |
|---|---|---|---|
| eş + 2 çocuk, tereke 1.200.000, tasarruf 600.000 | saklı 1/4 + 2×3/16 = 5/8 = 750.000; serbest 450.000; tenkis 150.000 | same | yes |
| eş + ana + baba, tereke 800.000 | 1/2 + 2×1/16 = 5/8; serbest 300.000 | same | yes |
| yalnız eş, 1.000.000 | serbest 250.000 | same | yes |
| yalnız ana-baba, 800.000 | serbest 600.000 | same | yes |
| yalnız kardeşler | saklı 0, tenkis 0 | same | yes |

## Katılma alacağı — VERIFIED
Rule: TMK m.229 (eklenecek), m.231 (artık değer, negatif olmaz), m.236 (yarı pay, takas; kusurlu eşin payı hâkimce azaltılabilir).
| Case | Hand | Calc | Match |
|---|---|---|---|
| davacı 800.000+100.000−200.000 = 700.000; davalı 300.000 | alacaklar 150.000 / 350.000; net 200.000 davalı lehine | same | yes |
| kusurlu davalı, pay 1/4 | 175.000 − 150.000 = 25.000 davalı lehine | same | yes |
| borç > edinilmiş; 1.000,01 ÷ 2 | artık 0; 500,01 | same | yes |
## Değer artış payı — VERIFIED
Rule: TMK m.227: katkı ÷ bedel × tasfiye değeri; değer kaybında katkı. 250.000/1.000.000 × 2.400.000 = 600.000; değer 800.000 → 250.000; karşılık düşülünce net katkı. All match.

## Veraset ve intikal vergisi — FIXED (real defect)
Rule: VİVK m.4 (istisna), m.16 (tarife), m.9-10. Tables entered: **2026** = Genel Tebliğ Seri No: 57 (RG 31.12.2025, 5. mükerrer; revaluation %25,49):
veraset ilk 3.000.000 %1, sonra 7.000.000 %3, sonra 15.000.000 %5, sonra 30.000.000 %7, 55.000.000'u aşan %10; ivazsız %10/15/20/25/30;
istisna eş ve füruğ 2.907.136, füruğ yoksa eş 5.817.845, ivazsız 66.935. **2025** = Seri No: 56 (RG 30.12.2024): 2.400.000 / 5.700.000 / 12.000.000 / 24.000.000, aşan 44.100.000; istisna 2.316.628 / 4.636.103 / 53.339.
**Defect:** the card and the table `veraset-tarifesi` had 3 limits and 4 rates; the statute has 4 limits and 5 rates, so everything above the 4th bracket was taxed at 7 % instead of 10 % (veraset) / 25 % instead of 30 % (ivazsız). Fixed in `aile/veraset.ts` (new fields miras4, mo5, bagis4, bo5, all required) and in `src/alan/hukuk/tablolar.ts` (4 new rows in table `veraset-tarifesi`; outside my folders, necessary because the card reads those rows). `VerasetTarifesi` now accepts any number of limits (old test values still run).
| Case (2026) | Hand | Calc | Match |
|---|---|---|---|
| miras, diğer, 12.000.000 | 30.000+210.000+2.000.000×5% = 340.000 | 340.000 | yes |
| eş/altsoy 20.000.000 − 2.907.136 | 30.000+210.000+7.092.864×5% = 594.643,20 | same | yes |
| diğer 60.000.000 (card) | 30.000+210.000+750.000+2.100.000+5.000.000×10% = 3.590.000 | 3.590.000 (was 3.440.000) | yes after fix |
| bağış 10.000.000 − 66.935 | 300.000 + 6.933.065×15% = 1.339.959,75 | same | yes |
| bağış 60.000.000 (card) | 13.329.919,50 | same (was 13.083.266,25) | yes after fix |
| 2025 tarife, 50.000.000 | 24.000+171.000+600.000+1.680.000+590.000 = 3.065.000 | same | yes |
Office must confirm: (1) the table wants CUMULATIVE upper limits (3.000.000, 10.000.000, 25.000.000, 55.000.000), not the widths printed in the Tebliğ (3, 7, 15, 30 million); the screen says only "üst sınır" — a lawyer could type widths. (2) The tablolar rows now have 4 limits and 5 rates: any 2026 values already typed in "Resmî tablolar" must be completed (the card shows "Veraset ve intikal vergisi tarifesi girilmedi" until then). (3) Istisna order (debt deducted first, then istisna) follows VİVK m.9; the Tebliğ example was not found.

## Kira artışı — FIXED (warning) / VERIFIED (arithmetic)
Rule: TBK m.344/1 (artış önceki kira yılının 12 aylık TÜFE ortalamasını aşamaz; sözleşme oranı daha yüksekse geçersiz), m.344/2, m.344/4.
Temporary cap: TBK geçici m.1 (7409 sayılı Kanun, RG 08.06.2022, from 11.06.2022) 25 % for konut, extended by 7456 sayılı Kanun to 01.07.2024; after that only m.344. Sources are secondary (law firms, press); the Resmî Gazete texts were not read.
| Case | Hand | Calc | Match |
|---|---|---|---|
| 17.500 × %64,27 | 11.247,25 → 28.747,25 | same | yes |
| sözleşme %15 / %60, TÜFE %40, 20.000 | 23.000 / 28.000 | same | yes |
| 0 TL; 0,01 × %50 | refused; 0,02 (half up) | same | yes |
**Defect fixed:** the screen had a vague "geçmiş dönemlerde ayrıca geçici sınır" line for every date. Now a clear %25 warning appears exactly for renewals between 11.06.2022 and 01.07.2024 and nothing otherwise (`kira.ts` kiraArtisi). The calculator still does not cap at 25 % itself (it does not know konut vs işyeri).
Office must confirm: whether the cap applies on the exact day 01.07.2024 (sources say "1 Temmuz 2024'e kadar"); conutlarda rule for renewals that started before 11.06.2022.

## Beş yıl sonrası kira tespiti — VERIFIED (rule UNCERTAIN at the edge)
Rule: TBK m.344/3. başlangıç 01.03.2019, yenileme 01.03.2024 (exactly 5 years) → emsal 20.000; 29.02.2024 → min(emsal, TÜFE'li 15.000) = 15.000. Matches.
Uncertain: begin 29.02 + 5 years uses 28.02 (clamp). Yargıtay counts the 6th year as the one that the judge may fix; the result is only an upper/lower hint, screen says so.

## Ecrimisil — VERIFIED (zamanaşımı UNCERTAIN)
Rule: yargı uygulaması; whole months at the monthly rate, extra days at 1/30; the 5-year cut uses TBK m.147 (code). Some writers use TBK m.72 (2/10 yıl) for haksız fiil: the screen already warns; the office must choose.
| Case | Hand | Calc | Match |
|---|---|---|---|
| 01.01-31.03.2024, 10.000 | 30.000 | same | yes |
| 01-29.02.2024, 30.000 | one calendar month = 30.000 | same | yes |
| 01.01-10.02.2024, 9.000 | 9.000 + 9.000×10/30 = 12.000 | same | yes |
| 13 months, 10.000, +25 % yearly | 120.000+12.500 = 132.500 | same | yes |
| 25 months | 120.000+150.000+15.625 = 285.625 | same | yes |
| dava 15.06.2025, 2019-2020 işgal | 15.06.2020-31.12.2020 = 6 ay 17 gün: 19.700 | same | yes |
| end before start; all time-barred | refused | same | yes |

## Tahliye süreleri — FIXED (TBK 351)
Rules read: TBK m.315 (ödeme süresi: konutta en az 30 gün, başlangıç ihtarı izleyen gün → ihtar+30), m.347 (on yıl: ilk süre + 10 uzama yılı, sonra her uzama yılı sonu, 3 ay önce bildirim), m.350 (belirli süreli: sürenin sonunda bir ay içinde dava), m.352 (taahhüt: tarihten bir ay; iki ihtar: kira yılı sonundan bir ay).
**Defect (TBK m.351/1):** the dava date was bildirim + 6 months; the statute says "altı ay sonra açacağı dava" and Yargıtay 3. HD (E.2017/3079 K.2017/7359; E.2019/1642) counts the six months from the EDİNME date; notice must be within one month of edinme. Also no deadline for filing after six months (suit may be filed until the lease end). Fixed in `kira.ts` (+ the old test in `diger.test.ts` that encoded the wrong rule now expects 10.09.2024). Example: edinme 10.03.2024, bildirim 05.04.2024 → 10.09.2024 (was 05.10.2024).
Other checks, all match: gereksinim 31.01.2024 → 29.02.2024; temerrut 28.02.2024 → 29.03.2024; on-yıl 2010/1 yıl: bildirim 01.10.2021 → 01.01.2022, 02.10.2021 → 01.01.2023.
Uncertain: whether the one-month periods count the start day (some Yargıtay lines count the edinme day itself, which would end the notice period one day earlier). The code uses same-day-next-month. Screen warns that holidays and notice day need a separate look.

## Tapu harcı — VERIFIED (formula), citation UNCERTAIN
Formula: matrah = higher of satış and emlak vergisi değeri, × hisse; alıcı and satıcı each pay the table rate. GİB notice 09.07.2026 (via alomaliye): binde 20 each, floor = emlak vergisi değeri. Hand: 5.000.000 / 6.000.000 × 1/2 → matrah 3.000.000; binde 20 each = 60.000 + 60.000. Matches. The rate comes from the office table; I did not verify the Resmî Gazete. The screen cites "(2) sayılı tarife, m.30"; one secondary source says "(4) sayılı tarife": please confirm the citation text.

## Değer artışı kazancı — VERIFIED (arithmetic) / index month UNCERTAIN
Rule: GVK mük. m.80 (5-year window), m.81 (endeks: Yİ-ÜFE increase ≥ %10), m.103 (tarife). 2026 istisna 150.000 TL; 2026 "diğer" gelir vergisi tarifesi 190.000 / 400.000 / 1.000.000 / 5.300.000, %15 %20 %27 %35 %40 (alomaliye 23.12.2025; cumulative tax at 1.000.000 = 232.500, which my sums reproduce). Yİ-ÜFE numbers in the test are invented inputs.
| Case | Hand | Calc | Match |
|---|---|---|---|
| 3.000.000 → 4.500.000, gider 50.000, endeks 2000→2500 | maliyet 3.750.000; kazanç 700.000; −150.000; vergi 28.500+42.000+40.500 = 111.000 | same | yes |
| endeks 2000→2150 (7,5 %) | no indexing; matrah 1.300.000; 337.500 | same | yes |
| diğer gelir 300.000 | 192.000 − 50.500 = 141.500 | same | yes |
| 5 yıldan sonra / zarar | 0 / "Kazanç yok" | same | yes |
Uncertain (office/mali müşavir): (1) giderler are deducted WITHOUT indexing (secondary source reading, not statute text); (2) the exact last day of the 5 years (the code taxes the sale on the 5th anniversary day itself); (3) which tarife (ücretli vs diğer) the lawyer types — the calculator must get the "diğer" one (m.103), not the ücretli one.

## Kamulaştırma faizi — VERIFIED (formula only)
Uses the shared simple-interest engine (365 days, one rounding per rate period): 100.000 × %24 × 100 gün / 365 = 6.575,34. Matches. The day-count convention (end exclusive) belongs to the faiz group. The legal choice of rate type is in the court decision (screen says so).

## Toplantı ve karar nisapları — PARTLY VERIFIED
Checked by hand: çoğunluk = more than half (250.000 of 500.000 is not a majority); A.Ş. esas sözleşme değişikliği toplantı nisabı 1/2 (499.999,99 fails); Ltd. önemli karar = 2/3 of represented votes AND more than half of the capital. Rule text for TTK m.418 / m.421 / m.620-621 could not be read from the Resmî Gazete here; two sources agree on 421/1 (1/2 first, 1/3 second meeting) and the 421/3 heavy decisions (75 %, same quorum in the second meeting). UNCERTAIN: the row "as-oybirligi" cites TTK m.421/2 and "as-borsa" m.421?; article numbers inside m.421 (paragraphs 2 and 4) must be checked against the text by the office.

## Genel kurul çağrı süreleri — VERIFIED
TTK m.414 (two weeks, ilan and toplantı days excluded → 15 days back), m.409 (3 months after year end), m.445 (3 months to sue). Toplantı 20.03.2025 → 05.03.2025, iptal 20.06.2025; toplantı 10.01.2025 → 26.12.2024; dönem sonu 31.12.2024 → 31.03.2025. All match. Ltd. uses the same 15 days (TTK m.617/2 text not read).

## Yedek akçe ve kâr payı — VERIFIED
TTK m.519: 1st tertip %5 of the year's net profit until 20 % of capital; 2nd tertip %10 of the amount paid above 5 % of capital.
Sermaye 1.000.000, kâr 400.000, dağıtım 380.000: 20.000; kalan 380.000; 50.000; fazla 330.000 × 10 % = 33.000; pay 347.000. Cap case (mevcut yedek 190.000 → 10.000), past loss case, over-distribution refused, 333.333,33 × 5 % = 16.666,67. All match. The reading "10 % of the part above 5 %" is the usual reading; formula source is the statute text as summarised by secondary sources.

## Sermaye artırımı giderleri — VERIFIED (arithmetic)
Multiplication only; rates come from the table. 5.000.000 × binde 9,48 = 47.400; × binde 4 = 20.000; fixed items added. Match. Not verified: that damga is binde 9,48 and Rekabet payı binde 4 for 2026 (office table); the damga per-document ceiling (2026: 24.477.478,90 TL, from alomaliye) is not applied by the calculator (only matters above about 2,58 milyar TL capital).

## Çek ve senet zamanaşımı — VERIFIED
TTK m.749 (bono: 3 yıl vadeden; 1 yıl protestodan; 6 ay ciranta), m.814 (çek: 3 yıl ibraz süresi sonundan; the 6-month rule is the old law). 28.02.2023+3y = 28.02.2026; 31.08.2025+6 ay = 28.02.2026; 29.02.2024+3y = 28.02.2027 (clamp); faiz 100.000 × %36 × 100/365 = 9.863,01. Match.

## Konkordato süreleri — VERIFIED
İİK m.287 (geçici mühlet 3 ay, uzatma en çok toplam 5 ay), m.289 (kesin 1 yıl, +6 ay). 31.01.2025 → 30.04.2025 / 30.06.2025; kesin 15.03.2025 → 15.03.2026 / 15.09.2026; 29.02.2024 → 28.02.2025 / 29.08.2025. Match (not read from the statute text itself).

## Marka ve patent süreleri — VERIFIED (dates) / citations UNCERTAIN
SMK m.23 (marka 10 yıl, yenileme son 6 ay, +6 ay ek ücretle), m.101 as cited by a law-firm summary (patent 20, faydalı model 10 yıl; yıllık ücret from the 2nd year; 6 ay with extra fee). Marka 10.05.2016 → 10.05.2026 / 10.11.2025 / 10.11.2026; ücret 3 sınıf × 1.000,50 = 3.001,50; (1.000,50+250)×3 = 3.751,50; patent 29.02.2020 → 29.02.2040; FM → 28.02.2030. Match. Article numbers for patent (m.101 vs m.72) were not confirmed from the statute; the TürkPatent ücret tarifesi sets the late fee at 25 % (not used by the calculator, typed by the office).

## Vergi gecikme zammı ve faizi — FIXED
Rule: 6183 m.51 (whole months at the monthly rate; part of a month by day), Tahsilat Genel Tebliği Seri No: 430 (RG 15.01.2004): daily rate = monthly ÷ 30 to six decimals, sixth digit up if anything follows (3,5 % → 0,001167; 3,7 % → 0,001234; 4,5 % → 0,001500); a 30-day part = full month; payment day counted, vade day not. VUK m.112/3 gecikme faizi: part months ignored. Court-imposed penalty claims: half the rate; other penalty claims: no gecikme zammı; VUK tax penalties: full rate.
Rates (Cumhurbaşkanı Kararı 10556, RG 13.11.2025, no. 33076): %3,7 from 13.11.2025; %4,5 from 21.05.2024; %3,5 from 14.11.2023 (UAB table, secondary reading; rate comes from the office table).
**Defect:** calculator used the exact fraction 3,5/30 = 0,0011666…, the official method rounds the daily rate up to 0,001167. Differences: 17 kuruş on 100.000 TL x 5 days; also the "30-day part" rule was missing. Fixed in `vergi/vergi.ts` (`vergiGecikme`); the "zam-yari" label said "ceza mahiyetinde", now "mahkemece verilen ceza mahiyetindeki"; warning added. Old test in `diger.test.ts` updated to the official rounding.
| Case | Hand / published | Before | After | Match |
|---|---|---|---|---|
| 100.000, 31.07-05.10.2024, %3,5 (published example) | 7.583,50 | 7.583,33 | 7.583,50 | yes |
| 10.000, 28.11-13.12.2023, %3,5 (published example) | 175,05 | 175,00 | 175,05 | yes |
| 100.000, 15.03-20.06.2025, %4,5 | 13.500 + 750 = 14.250 | 14.250 | 14.250 | yes |
| 10.000, 31.01-30.03.2024, %3,7 (30-day part) | 740,00 | 740,00 | 740,00 | yes |
| zam-yari 10.000, 2 ay 10 gün, %3,7 | 370 + 0,000617×10×10.000 = 431,70 | 431,67 | 431,70 | yes |
| gecikme faizi 2 ay 20 gün | 740,00 | 740,00 | 740,00 | yes |
Not handled (screen warns): a rate that changes inside the period (published example 5 splits months by rate), the minimum charge. One published example ends in ",525" (87,525; the page prints 87,52): at an exact half kuruş the calculator rounds up (project rule), the page rounds down; the vergi dairesi figure can differ by 1 kuruş.
Office must confirm: the gecikme zammı table rows by date, and which rate applies to each month (the calculator takes one rate).

## Vergi cezasında indirim (VUK m.376) — VERIFIED / UNCERTAIN on odd kuruş
GİB broşürü: half of the ceza is cancelled when vergi and the other half are paid; apply within 30 days of tebliğ; with teminat, payment within 3 months of vade. Ceza 100.000 → 50.000 / 50.000; vergi 40.000 + 50.000 = 90.000; tebliğ 02.05.2024 → 01.06.2024; vade 31.08.2024 → 30.11.2024. Match.
Uncertain: odd kuruş (the code rounds the indirim down, so the payer pays the extra half kuruş); a 7524 sayılı Kanun note said the old "1/3" tier was removed (secondary). Weekend/holiday carry-over of the 30th day is not applied by this calculator (İYUK one does).

## İdari dava süresi (İYUK m.7) — VERIFIED for tested cases
İdare 60 gün, vergi 30 gün; tebliğ 03.03.2025 → 02.05.2025 and 02.04.2025; holiday case: tebliğ 18.02.2026 + 30 = 20.03.2026 (Ramazan Bayramı) → 23.03.2026. Match.
**Found (not my file):** `src/cekirdek/sure/tatiller.ts` says 2025 holds fixed national days only (no bayram), so 2025 dates that hit a bayram are wrong (e.g. tebliğ 01.03.2025 + 30 = 31.03.2025, Ramazan Bayramı 30.03-01.04.2025, gave 31.03.2025 instead of 02.04.2025). 2026 and 2027 are complete per its comment. Owner of the süre engine should add 2025 or the screen should warn for 2025 dates. Not checked: UETS 5th-day rule and adli tatil (engine owner's group).

---
## What I could not check
- No Resmî Gazete or mevzuat.gov.tr statute text was readable here (PDF only); statute wording came from law-firm and accounting sites. Anything marked UNCERTAIN needs a person to read the official text.
- No browser walk and no `npm run tam` (brief forbids). Screens were not opened; the veraset card now has 4 more fields, so the screen/table editor should be looked at once.
- KDV, stopaj, gelir vergisi (as own calculator), damga, depozito, bilanço, poliçe do not exist in these files.
