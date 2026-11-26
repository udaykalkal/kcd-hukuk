# Calculator verification (26.11.2026)

Owner: "test each of them and verify properly their working and calculations and confirm each calculation deep".
Method (brief: `hesap-dogrulama/BRIF.md`): for each calculator the legal rule and source were looked up, at least 3 examples were worked
BY HAND, written as tests in `src/alan/hesap/dogrulama/*.test.ts`, and compared with the calculator. A defect got a failing test first.
Full tables of examples per group are in the files linked below. Status words: VERIFIED / FIXED / UNCERTAIN (the office must confirm).
"Ofis onayı bekliyor" labels were NOT removed anywhere.

**Honest limits.** The official texts on mevzuat.gov.tr could not be read by the tools (PDF only); rules and figures were taken from the
Ministry FAQs, GİB, SGK, law-firm and accounting pages. A lawyer should glance once at each figure marked "secondary source". No screen was
walked in a browser in this pass (logic and arithmetic only). TRH-2010 / PMF-1931 rows were not found; tests use a made-up table.

## Summary by calculator

| Group | Calculator | Status | What was wrong / what is uncertain |
|---|---|---|---|
| İş ([is-a](hesap-dogrulama/is-a.md)) | Kıdem | FIXED | wage ≤ 0 was accepted |
| | İhbar | FIXED | exactly 3 years gave 8 weeks, law says "3 yıldan fazla" → 6 weeks. UNCERTAIN: exactly 1,5 years (4 or 6 weeks), warning shown |
| | Yıllık izin | FIXED | age 18 treated as under 18 (now ≤ 18 → min 20 days) |
| | Giydirilmiş ücret | VERIFIED | |
| | İşe iade, ayrımcılık, kötü niyet, sendikal | VERIFIED | wage ≤ 0 now refused. Underground +4 days leave not handled |
| | Kıdem tavanı 01.07–31.12.2026 | UNCERTAIN | figure from press; only the 06.01.2026 circular is official |
| İş ([is-b](hesap-dogrulama/is-b.md)) | Fazla mesai, hafta tatili, UBGT | FIXED | zero/negative wage, zero hours, hakkaniyet > 100 % were accepted. UNCERTAIN: divisors 225/30, UBGT +1/+2 |
| | Bordro (brüt-net, GV, SGK, damga) | VERIFIED | 2026 figures hand-checked; SGK taban and mid-year asgari change not modelled |
| | Destek / sürekli iş göremezlik / rant | FIXED | kusur or share > 100 % gave negative amounts. UNCERTAIN: year-end payment, mahsup order, which life table and technical rate |
| | Trafik (değer kaybı, mahrumiyet, kusur, sigorta limiti) | FIXED | negative inputs accepted. No geçici/sürekli/maluliyet/teknik faiz calculator exists in trafik.ts |
| İcra, usul ([icra-usul](hesap-dogrulama/icra-usul.md)) | Faiz engine, kısmi ödeme, oran seçimi, harç, sıra cetveli, icra dosyası, nafaka/kira takibi, gider avansı, tanık, damga | VERIFIED | UNCERTAIN: leap-year divisor (always 365), icra harç model |
| | Gecikme zammı (6183 m.51) | FIXED | rate change handled on the wrong day, month split mid-month (8.520,00 vs correct 9.000,00) |
| | Arabuluculuk | FIXED | no minimum after settlement; zero taraf divided by zero |
| | Vekâlet (AAÜT) | VERIFIED | warnings m.13/3-4. **New AAÜT in force 03.11.2026 – Resmî tablolar must be updated from the official text** |
| | İhale | UNCERTAIN | asgari bedel formula (İİK 129/115), wording of the penalty removed, tapu harcı/tellaliye not included (warned) |
| Ceza ([ceza](hesap-dogrulama/ceza.md)) | İnfaz | FIXED (warnings) + UNCERTAIN | 365-day years vs TCK 49 360-day; release day; 4.6.2025 cut-off for 1/10 |
| | Erteleme / HAGB | VERIFIED | CMK 231 after 2026 laws not checked |
| | Adli para | FIXED (warnings) | child fines, 5-year cap |
| | Ön ödeme | FIXED | lower limit over 6 months accepted when upper limit blank |
| | Zamanaşımı | FIXED (display) | printed 5.333333333333333 yıl; now "5 yıl 4 ay" |
| | Belirleme | VERIFIED | warnings added; rounding of day fractions and place of child reduction UNCERTAIN |
| Aile, kira, ticaret, vergi ([aile-kira-ticaret-vergi](hesap-dogrulama/aile-kira-ticaret-vergi.md)) | Nafaka, miras, saklı pay, katılma, değer artış payı, ecrimisil, tapu harcı, kamulaştırma, çek/senet, konkordato, yedek akçe, sermaye giderleri, VUK 376, İYUK 7 | VERIFIED | several article numbers unchecked (listed in the file) |
| | Veraset ve intikal vergisi | FIXED | tariff has 5 rates, card had 4: 60 M gave 3,44 M, correct 3,59 M. 4 new form fields; table needs cumulative limits |
| | TBK 351 yeni malik | FIXED | 6 months run from edinme, not from notice |
| | Vergi gecikme zammı | FIXED | 6-decimal daily rate; official examples 7.583,50 and 175,05 now match |
| | Kira artışı | FIXED (warning) | %25 warning for renewals 11.06.2022–01.07.2024 |
| Süre, index ([sure-dizin](hesap-dogrulama/sure-dizin.md)) | Süre engine (14 hand cases), UETS | VERIFIED | label kept. UNCERTAIN: İİK 363 10 gün vs 2 hafta, 364, arife, bayram dates for 2025 and 2028+ not entered |
| | All 68 calculators, junk input | FIXED | negative money fields were accepted in many calculators; now refused. No throw / NaN / undefined found |

## Vergi calculators added (branch faz5/hesap-4)
Built: "KDV hesabı" (add / extract, up to three rates, optional tevkifat), "Serbest meslek makbuzu ve stopaj" (from gross, from KDV-included total, from net;
stopaj, KDV, tevkifat), "Gelir vergisi (yıllık tarife)" (five brackets). Code: `src/alan/hesap/vergi/vergiHesap.ts`; tests with hand-worked examples:
`src/alan/hesap/dogrulama/vergi-hesap.test.ts` (5 KDV, 5 makbuz, 4 gelir vergisi). No rate, bracket or cap is in the code: new Resmî tablolar
"KDV oranları" and "Stopaj oranları" were added, the existing "Gelir vergisi tarifesi" is reused; a blank table gives the "girilmedi · yönetici girer" banner.
Figures checked with the soorgla tax tool (2026): KDV 20 % / 10 %; stopaj 20 % (GVK 94/2-b); GV brackets 190.000/400.000/1,5 M/5,3 M at 15/20/27/35/40 %
(400.000 → 70.500 and 6.000.000 → 1.977.500 agree with the hand sums); damga sözleşme 9,48 binde, 2026 ceiling 29.115.961,10 TL.
UNCERTAIN: tevkifat ratio and its lower limit (typed by the lawyer, not decided); whether the payer is obliged to withhold stopaj; the gelir vergisi
table has no year column, so the lawyer must check it is the right year. Damga: the existing "Damga vergisi" calculator (sözleşme/karar rates and caps) was
left as is; other papers (kira, taahhütname, beyanname) are not built. Depozito/teminat: not built (no rule in the repository). Not walked in a browser.

## Not in the code (a gap, not a wrong number)
No stand-alone depozito (TBK 342) calculator exists. (KDV, stopaj, gelir vergisi were added later, see above.) The helper also notes 2025 bayram
days are missing in `src/cekirdek/sure/tatiller.ts`, so 2025 dates that hit a bayram come out wrong (2026 and 2027 are complete).

## Office / owner must confirm
See each group file, section "UNCERTAIN". The biggest: the new AAÜT (03.11.2026) and the veraset tariff limits in Resmî tablolar; the infaz date method;
the kıdem tavanı; the life table and technical rate for destek.
