# is-b: fazla mesai / hafta tatili / UBGT, bordro, destek ve rant, trafik kalemleri (26.11.2026)

Tests: `src/alan/hesap/dogrulama/is-b.test.ts` (42 tests, all green; `npx vitest run src/alan/hesap` = 310 green).
Proof that the first run failed: 8 of 42 failed before any fix (M6 sıfır/eksi girdi kabul ediliyordu; D6/S3 kusur %120, destek payı %150, eksi gelir kabul ediliyordu;
D7 yıl sonu / bilinen dönem uyarısı yoktu; T3/T4 eksi tutar kabul ediliyordu). Two more failures were MY hand errors (Aralık istisna: asgari matrah 190.000'i
Temmuzda aşar, so the istisna leaves the %15 bracket; and the 40-year annuity factor); the calculator was right, my expected values were corrected and the arithmetic is in the test comments.
Not checked: official TRH-2010 / PMF-1931 figures (could not be fetched; the tests use a made-up table that is labelled so). No official text of the 2026 Tebliğ was opened:
2026 bracket limits, tavan 297.270 and asgari 33.030 are confirmed only by several secondary sites (WebSearch), not by mevzuat.gov.tr / resmigazete.gov.tr.

Note: trafik.ts holds araç değer kaybı, araç mahrumiyeti, kusura göre paylaştırma, sigorta limiti. It has NO geçici/sürekli iş göremezlik, maluliyet, teknik faiz or Genel Şartlar
formula. Sürekli iş göremezlik lives in is/destek.ts (checked here); there is no trafik-specific bodily-injury calculator.

## mesai.ts — fazla mesai, hafta tatili, UBGT: FIXED (input guards)
Rule: 4857 m.41 (fazla çalışma %50 zamlı; fazla sürelerle çalışma %25), m.32/63 (ücret), m.46 (hafta tatili), m.47 + 2429 m.3 (UBGT). Saatlik = aylık ÷ 225 (7,5 × 30), günlük = aylık ÷ 30.
Practice: aylık ücretli hafta tatilinde çalışırsa ek ödeme 1,5 günlük; UBGT çalışılırsa maaşta ödenmişse +1 günlük, ödenmemişse 2 günlük. 225 and 30 are customary divisors (Yargıtay), not statute text: "uncertain" as to citation only.
| Example | Hand | Calculator | Match |
|---|---|---|---|
| 45.000 TL, 7,5 s × 4 hafta, %50 | 45000/225=200; 30×200×1,5 = 9.000,00 | 9.000,00 | yes |
| 30.000 TL, 7,5 s × 10 hafta | 75 × 133,3333 × 1,5 = 15.000,00 (no early rounding) | 15.000,00 | yes |
| 75,75 TL, 1 saat (tie) | 0,505 → 0,51 (half away) | 0,51 | yes |
| 33.030 TL, 10 s, %25 | 146,80 × 1,25 × 10 = 1.835,00 | 1.835,00 | yes |
| hakkaniyet %30 on 9.000 | 6.300,00 | 6.300,00 | yes |
| hafta tatili 2 gün, 30.000 | 2 × 1,5 × 1.000 = 3.000,00 | 3.000,00 | yes |
| UBGT 0,5 gün, 33.030, ödendi / ödenmedi | 550,50 / 1.101,00 | same | yes |
| 100,10 TL, 1 gün hafta tatili | 500,5 kuruş → 501 | 501 | yes |
Defects fixed (mesai.ts): fazlaMesai accepted 0 or negative ücret, 0 hours/weeks and hakkaniyet >%100 and returned 0 or a negative "ok" result; now refused with a plain sentence. tatilCalismasi refuses ücret <= 0.
Also the warning cited "4857 m.41/8" for the 270-hour year limit; sources disagree (kanun m.41 vs Yönetmelik m.5), so it now says "4857 m.41; Fazla Çalışma Yönetmeliği".
Office confirms: the 225/30 divisors, hakkaniyet indirimi rate (practice often 30 %), whether UBGT +1 or +2 applies for their payroll type. Not modelled: 270-hour cap is only a warning; 31-day months always ÷30 (rule).

## bordro.ts — brütten nete / netten brüte: VERIFIED
Rule: 5510 m.81 (işçi %14), 4447 m.51 (işsizlik %1), 193 sayılı GVK m.103 (tarife, kümülatif matrah), GVK m.23/18 + geçici 128 (asgari ücret istisnası), 488 sayılı DVK (damga binde 7,59, asgari ücret kadar istisna).
2026 figures used (typed into the test, not hard-coded in the program): brüt asgari 33.030,00 → net 28.075,50 (SGK 4.624,20 + işsizlik 330,30; vergi ve damga istisnada); SGK tavanı 297.270,00 (9 × asgari, 2026; was 7,5× in 2025); ücret tarifesi 190.000/400.000/1.500.000/5.300.000, %15-20-27-35-40.
| Example | Hand | Calculator | Match |
|---|---|---|---|
| brüt 33.030 × 12 | net 28.075,50 each month, GV 0, damga 0 | same | yes |
| brüt 50.000, Ocak | SGK 7.000, işs. 500, matrah 42.500, vergi 6.375, istisna 4.211,33, GV 2.163,67, damga 128,80, net 40.207,53 | same | yes |
| brüt 50.000, Mayıs (bracket crossing 190.000) | vergi 7.500, GV 3.288,67, net 39.082,53 | same | yes |
| brüt 50.000, Aralık (istisna also crosses bracket) | GV 5.859,90, net 36.511,30 | same | yes |
| brüt 400.000 (over tavan) | SGK 41.617,80, işs. 2.972,70, GV 57.370,57, damga 2.785,30, net 295.253,63 | same | yes |
| Temmuz start, önceki matrah 200.000 | GV 8.500 − 4.537,75 = 3.962,25 | same | yes |
| istisna kapalı, 50.000 | net 35.745,50 | same | yes |
| netten brüte 28.075,50 / 40.207,53 | 33.030,00 / 50.000,00, one kuruş less fails | same | yes |
No defects. Rounding: vergi rounded once per cumulative figure, half away from zero; the monthly tax is the difference of two rounded cumulative taxes (same as the GİB method).
Missing tables: gelir vergisi, SGK/damga, asgari ücret show "<tablo> girilmedi · yönetici girer" (tested, no guess). They show NO YEAR (the form has no date field), unlike the kıdem tavanı message; the sheet must hold the table for the right year.
Office confirms / limits: SGK taban (lower base) is not applied (irrelevant while brüt >= asgari); asgari ücret is one figure for the whole year (a mid-year change needs month-by-month entry); engelli indirimi and other indirimler are not modelled (the screen says so).

## destek.ts — destekten yoksun kalma, sürekli iş göremezlik, rant: FIXED (guards + warning), method UNCERTAIN
Rule: TBK m.53 (ölüm), m.54 (bedensel zarar), m.52 (kusur indirimi); peşin sermaye değeri by progresif rant; kalan ömür from a life table (Yargıtay uses PMF-1931 or TRH-2010 depending on daire and date). Destek süresi = the shorter of the two bakiye ömür. No table, rate or age is hard-coded: the life table, artış and iskonto must be typed (blank iskonto shows "girilmedi", tested). Defaults shown at first: aktif dönem 60 yaş and pasif gelir %100 are practice assumptions, not law.
| Example | Hand | Calculator | Match |
|---|---|---|---|
| 10 yıl, %3 iskonto, 120.000/yıl | 120.000 × (1−1,03^−10)/0,03 = 1.023.624,34 | same | yes |
| progresif 8 yıl, artış %5, iskonto %10 | Σ 1,05^(t−1)/1,1^t × 120.000 = 745.814,72 | same | yes |
| aktif 20 y + pasif %50, 36 y, faizsiz, 72.000 | 72.000 × (20+8) = 2.016.000,00 | same | yes |
| 451 ay, pasif %50, artış %2, iskonto %5 (ay ay toplam) | 1.324.230,72 | same | yes |
| destek form: 30.000 × %20, yaşlar 40/38, 432 ay | 2.016.000,00 | same | yes |
| + SGK 100.000, kusur %20, once-mahsup / once-kusur | 1.532.800,00 / 1.512.800,00 | same | yes |
| çocuk 10 yaş, destek 18'de biter | 96 ay, 576.000,00 | same | yes |
| tablo satır arası 33 yaş (30;40 / 40;32) | 451,2 → 451 ay | same | yes |
| sürekli iş göremezlik 40.000 × %25, 40 y faizsiz / %3 | 4.800.000,00 / 2.773.772,64 | same / within 1 kuruş | yes |
Defects fixed (destek.ts): kusur >%100 gave a negative tazminat; destek payı >%100, pasif oran >%100, eksi gelir, eksi SGK tutarı were accepted; all refused now (rantKontrol). Added two warning lines on the result: payments are taken at year end and the whole period is discounted to today; the bilinen / bilinmeyen dönem split is not done.
UNCERTAIN (code left as is, screen says so): (1) year-end vs year-start payment and whether the period before the hüküm date is valued as past loss with faiz instead of discounting; (2) order of SGK mahsup vs kusur indirimi (the form offers both, default önce SGK); (3) which life table / technical rate the office's daire accepts; (4) default aktif yaş 60 and pasif %100. Office must confirm the method and supply the TRH-2010 / PMF-1931 rows.

## tazminat/trafik.ts — değer kaybı, mahrumiyet, kusur, sigorta limiti: FIXED (guards), table-year gap noted
Rule: TBK m.49-52, 61-62; KTK m.85, m.91 (m.99: sigortacı 8 iş günü); Yargıtay piyasa farkı yöntemi. No rate or limit is hard-coded; sigorta limits come from "Trafik sigortası limitleri" (typed).
| Example | Hand | Calculator | Match |
|---|---|---|---|
| değer kaybı 1.000.000 − 880.000, kusur %75 | 90.000,00 | same | yes |
| fark 0,05 × %50 | 2,5 kuruş → 3 | 3 | yes |
| mahrumiyet (1.500−200) × (20−5) gün, kusur %60 | 19.500 → 11.700,00 | same | yes |
| kusur: 500.000, zarar gören %30, ödenen 100.000 | indirim 150.000, talep 350.000, kalan 250.000 | same | yes |
| sigorta limiti: 800.000 × %80, limit 500.000 − 100.000 | sigorta 400.000, aşan 240.000 | same | yes |
| limit tablosu boş | "Trafik sigortası limitleri girilmedi · yönetici girer" | same | yes |
Defects fixed: eksi "yapılmayan gider", eksi "ödenmiş tutar", eksi "önceden ödenen" were accepted and silently changed the result; now refused.
Gap (not changed, needs UI): the limit depends on the policy start date but the form has no policy date and the missing-table message shows no year; the screen only warns. Office confirms: limits per year, and the sigortacı faiz start rule.
