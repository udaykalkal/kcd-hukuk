# Süre (deadline) rules: independent check for office approval (26.11.2026)

Checked: engine `src/cekirdek/sure/` (hesap.ts, kurallar.ts, tatiller.ts, takvim.ts, onayAilesi.ts), screen switch "Adli tatilde görülen iş" (SureSayfa.tsx), tests (`npx vitest run src/cekirdek/sure src/alan/hesap/dogrulama/sure-dizin.test.ts`: 63 passed). Nothing edited, nothing committed.

Sources used
- Statute texts: the soorgla legal MCP (current consolidated texts of mevzuat.gov.tr, with amendment notes, e.g. "7499/3 md."). I did NOT open mevzuat.gov.tr itself (the PDF is huge); the MCP text carries the official amendment footnotes, so I treat it as a faithful copy. Every article below was read there.
- Holidays: Diyanet official calendar pages (vakithesaplama.diyanet.gov.tr: dinigunler.php?yil=2025 / 2026, icerik.php?icerik=154 (2027), 185 (2028), 186 (2029), 187 (2030)). 2429 s.K. (mevzuat.gov.tr via search): Ramazan Bayramı = arefe 13:00 + 3 days, Kurban Bayramı = arefe 13:00 + 4 days, 15 Temmuz holiday (6752 s.K.).
- Secondary (WebSearch, only for contested points): hukukihaber.net, ekonomim.com, AYM brochure text, Yargıtay CGK references quoted by hukukihaber.net.

Method for hand re-computation: HMK m. 92 (day count excludes the tebliğ day; week/month/year = same weekday/day number later, clamped to month end), HMK m. 93 / İYUK m. 8/2 (last day on holiday/weekend moves to the next working day), adli tatil 20.07-31.08 (HMK m. 102), extension HMK m. 104 (7 days after the end of tatil), İYUK m. 8/3 (7 days), CMK m. 331/4 (3 days). Weekday anchor: 02.11.2026 = Monday.

---

## (A) Families and rules

Legend: dur = duration, start = start rule, hol = holiday/adli tatil treatment in code. "Safe day" (güvenli gün) = the unextended date; it is always shown beside the legal day, so an over-extension is visible.

### sure:hmk  HMK süreleri: VERDICT = APPROVE (2 advisory notes)

| Rule id | Article (current text) | Code: dur / start / hol | Verdict | Reason |
|---|---|---|---|---|
| hmk_istinaf | HMK 345/1: 2 hafta from tebliğ (özel kanun saklı) | 2 hafta / next day / HMK adli tatil +7 | APPROVE | Matches 345 and 104. Note: for tatilde görülen işler (HMK 103/1: iş davaları (ç), nafaka, tedbir, iflas, çekişmesiz yargı, ivedi) HMK 104 does not apply; the screen switch "Adli tatilde görülen iş" turns the extension off. |
| hmk_temyiz | HMK 361/1: 2 hafta (7251) | same | APPROVE | Matches. Warning "işe iade: BAM kararı kesin" is right (4857 m. 20/3 as amended by 7036: BAM decides "kesin olarak"). |
| hmk_cevap | HMK 127/1: 2 hafta from dava dilekçesi tebliği; ek süre max 1 ay, once | 2 hafta; warning on ek süre | APPROVE | Matches. |
| hmk_replik | HMK 136/1: 2 hafta (cevaba cevap; also davalının ikinci cevabı) | 2 hafta | APPROVE | Matches. |
| hmk_bilirkisi | HMK 281/1: 2 hafta from rapor tebliği; ek süre max 2 hafta (7251) | 2 hafta; warning on ek süre | APPROVE | Matches. |
| hmk_kanunyolu_cevap | HMK 347/2: 2 hafta from istinaf dilekçesi tebliği; 366 applies it to temyiz | 2 hafta | APPROVE | Matches. |
| hmk_kesin | HMK 94: law-fixed periods are kesin; judge-set kesin süre; süre in the document | user types süre / hmk tatil | APPROVE with note | Whether HMK 104 (which speaks of "bu Kanunun tayin ettiği süreler") also extends a judge-set kesin süre is contested; the rule already warns and the safe day is shown. See Q2. |
| hmk_tedbir_itiraz | HMK 394/2: 1 hafta from application of the tedbir (if party present) or from tebliğ of the tutanak (if absent); 394/3 third parties: 1 hafta from learning | 1 hafta / no tatil extension | APPROVE | Matches. No extension is correct: tedbir itirazı is a tatilde görülen iş (HMK 103/1-a). Note: the start is the tutanak tebliği when the other side was absent (screen takes whatever date the lawyer types). |

Re-computed (hand vs engine, all match):
1. Tebliğ Mon 02.11.2026, istinaf 2 hafta: 02.11 + 14 = Mon 16.11.2026. Engine 16.11.2026.
2. Tebliğ Wed 13.05.2026, cevap 2 hafta: 27.05 (Kurban Bayramı day 1) -> 27,28,29,30 closed, 31 Sun -> Mon 01.06.2026. Engine 01.06.2026; safe day 26.05 (arife, warned).
3. Tebliğ Fri 10.07.2026, istinaf: 24.07 inside tatil -> 31.08 + 7 = Mon 07.09.2026. Engine 07.09.2026, safe 24.07.
4. Tebliğ Sun 05.07.2026: 19.07 (Sun) rolls to Mon 20.07 = first tatil day -> 07.09 and flagged "tartışmalı 20 Temmuz". Engine same (flag shown).
5. Tebliğ Mon 24.08.2026: 07.09 is outside tatil, no extension. Engine 07.09.
6. Tebliğ Mon 14.07.2025: 28.07.2025 in tatil -> 07.09.2025 is Sunday -> Mon 08.09.2025. Engine 08.09.2025.
7. 2028 (leap) tebliğ Fri 21.04.2028, cevap 2 hafta: 05.05.2028 (Kurban d1) closed 05-08 (Fri-Mon) -> Tue 09.05.2028. Engine 09.05.2028.
8. Tebliğ Sat 12.02.2028: 26.02.2028 (Ramazan d1) closed 26-28 -> Tue 29.02.2028 (leap day). Engine 29.02.2028.

### sure:iik  İİK süreleri: VERDICT = APPROVE (3 advisory notes)

| Rule id | Article | Code | Verdict | Reason |
|---|---|---|---|---|
| iik_itiraz | İİK 62: 7 gün from ödeme emri tebliği | 7 gün, no tatil | APPROVE | Matches. No adli tatil extension: HMK 104 only extends periods set by HMK for tatile tabi işler; İİK has no such provision; mainstream doctrine and practice say icra süreleri run through tatil. Showing the earlier date is the safe direction. |
| iik_sikayet | İİK 16/1: 7 gün from learning | 7 gün | APPROVE | Matches ("her zaman şikâyet" cases for non-performance are outside the picker). |
| iik_icra_emri | İİK 33/1: 7 gün from icra emri tebliği (zamanaşımı/itfa/imhal) | 7 gün | APPROVE | Matches. |
| iik_haciz_itiraz | İİK 89/2: third party 7 gün from haciz ihbarnamesi tebliği | 7 gün | APPROVE | Matches; warning "borçlu için yol şikâyettir" is right. |
| iik_kambiyo | İİK 168/3-5 (+170): 5 gün from ödeme emri tebliği (şikâyet, imza itirazı, borca itiraz) | 5 gün | APPROVE | Matches. |
| iik_ihtiyati_haciz | İİK 265/1-2: 7 gün from application of haciz (party present) or from tutanak tebliği; third party from learning | 7 gün | APPROVE | Matches; label says only "uygulanmasından" (tutanak tebliği is the start when the debtor was absent). |
| iik_itirazin_iptali | İİK 67/1: 1 sene from itirazın tebliği | 1 yıl, no tatil | APPROVE | Matches. Hak düşürücü; no tatil extension. |
| iik_istinaf | İİK 363/1 (current): "tebliğ tarihinden itibaren iki haftadır" (the old "on gün" was removed by 7499, in force 01.06.2024) | 2 hafta; safe day = tebliğ + 10 gün | APPROVE | The legal day (2 hafta) is right; the old doubt "10 gün or 2 hafta" is settled by the current text. The extra 10-day safe day is only a leftover caution (earlier than needed). Q5. |
| iik_temyiz | İİK 364/1-2: 2 hafta from tebliğ (7499); HMK rules apply to the procedure | 2 hafta, no tatil | APPROVE with note | Duration matches. Whether HMK 104 extension reaches this İİK period is not settled in the text; the program takes the earlier (unextended) day, which is safe, and warns. |
| iik_itirazin_kaldirilmasi | İİK 68/1: 6 ay from itirazın tebliği | 6 ay | APPROVE | Matches. |
| iik_menfi_tespit | İİK 89/3: 15 gün from the SECOND haciz ihbarnamesi (pay, deliver, or file menfi tespit); 20 gün to deliver the dava proof to the icra dairesi | 15 gün | APPROVE with note | Duration right. Label "Menfi tespit" is short: the start is the tebliğ of the second ihbarname (89/3). Not the general menfi tespit dava. |

Re-computed:
1. Tebliğ Thu 22.10.2026 + 7 = Thu 29.10 (Cumhuriyet Bayramı) -> Fri 30.10.2026. Engine 30.10; safe 28.10 (arife, warned).
2. Tebliğ Mon 02.11.2026, kambiyo 5 gün: Sat 07.11 -> Mon 09.11.2026. Engine same.
3. Tebliğ Sat 29.02.2028 (leap), itirazın iptali 1 yıl: 28.02.2029 (Wed). Engine 28.02.2029.
4. Tebliğ Mon 31.08.2026 + 6 ay: 28.02.2027 (Sun) -> Mon 01.03.2027. Engine same.
5. Tebliğ Wed 15.07.2026 + 7 = 22.07 inside tatil, no extension. Engine 22.07.2026.
6. Tebliğ Mon 02.06.2025 + 7 = Mon 09.06.2025 (Kurban d4) -> Tue 10.06.2025. Engine same.
7. Tebliğ Tue 17.04.2029 + 7 = Tue 24.04.2029 (Kurban d1) closed 24-27, 28-29 weekend -> Mon 30.04.2029. Engine same.
8. Tebliğ Mon 02.11.2026, istinaf 2 hafta: Mon 16.11.2026. Engine same.

### sure:iyuk  İdari yargı süreleri: VERDICT = APPROVE (1 advisory question)

| Rule id | Article | Code | Verdict | Reason |
|---|---|---|---|---|
| iyuk_dava | İYUK 7/1: 60 gün (DM, İM); start next day after yazılı bildirim (7/2) | 60 gün, tatil +7 | APPROVE | Matches. Special laws with other periods (özel kanunlarında ayrı süre) are outside this rule; the lawyer must use the free-text rule then. |
| iyuk_vergi | İYUK 7/1: 30 gün (vergi mahkemesi) | 30 gün | APPROVE | Matches. |
| iyuk_istinaf | İYUK 45/1: 30 gün from tebliğ | 30 gün | APPROVE | Matches (not for ivedi usul: 45/8 says no istinaf). |
| iyuk_temyiz | İYUK 46/1 (and new 46/2 by 7589, 16.07.2026): 30 gün | 30 gün | APPROVE | Duration matches; 7589 changed which decisions can be appealed, not the 30 days. The rule's own warning "7589 kapsamını kontrol edin" should stay. |
| iyuk_45_2 | İYUK 45/2 last sentence: 7 gün from the day after tebliğ (BİM decisions under 48/7) | 7 gün, no tatil | APPROVE | Matches. İYUK 8/3 literally extends all İYUK periods, so the program's "no extension" gives an earlier date (safe). |
| iyuk_20a_ivedi | İYUK 20/A: dava 30 gün, cevap 15 gün, temyiz 15 gün | user types süre | APPROVE | Right design: the lawyer enters the specific period. |

Adli tatil in İYUK: İYUK m. 8/3: "ara vermenin sona erdiği günü izleyen tarihten itibaren yedi gün". The program adds 7 days to 31.08 (= 07.09). Q1: one source reads this as 08.09. Because 07.09 is the earlier date it is the safe side; mainstream sources (ekonomim.com, hukukihaber.net) say 07.09.

Re-computed:
1. Tebliğ Wed 10.06.2026 + 60: 09.08 (Sun, tatil) -> kanuni 07.09.2026 (Mon). Engine 07.09; safe 07.08.
2. Tebliğ Thu 31.12.2026 vergi 30 gün: 30.01.2027 (Sat) -> Mon 01.02.2027. Engine same.
3. Tebliğ Sun 20.12.2026 + 60: 11 (Dec) + 31 (Jan) + 18 = Thu 18.02.2027. Engine same.
4. Tebliğ Sat 25.07.2026 istinaf 30 gün: 24.08 inside tatil -> 07.09.2026. Engine same.
5. Tebliğ Wed 01.07.2026 vergi 30 gün: 31.07 in tatil -> 07.09.2026. Engine same.

### sure:cmk  CMK süreleri: VERDICT = APPROVE (1 advisory note)

| Rule id | Article | Code | Verdict | Reason |
|---|---|---|---|---|
| cmk_istinaf | CMK 273/1: 2 hafta from tebliğ of the hüküm with gerekçe | 2 hafta; tatil +3; tutuklu exempt | APPROVE | Matches. CMK 331/4: periods falling in tatil are extended "tatilin bittiği günden itibaren üç gün" = 03.09. |
| cmk_temyiz | CMK 291/1: 2 hafta (7499) | same | APPROVE | Matches. |
| cmk_itiraz | CMK 268/1: 2 hafta from learning of the hâkim/mahkeme kararı; CMK 173/1: 2 hafta from KYOK tebliği (suçtan zarar gören) | 2 hafta, tatil +3 | APPROVE | Matches. Start differs (learning vs tebliğ); the lawyer picks the date. |

Tutuklu note: the program does not extend for tutuklu cases. This agrees with Yargıtay CGK 2020/243 (tatilde görülen işlerde 331/4 uygulanmaz); the earlier date is the safe one.

Re-computed:
1. Tebliğ Fri 10.07.2026 istinaf: 24.07 in tatil -> 31.08 + 3 = Thu 03.09.2026. Engine 03.09; tutuklu: 24.07. Engine same.
2. Tebliğ Mon 02.11.2026 temyiz: Mon 16.11.2026. Engine same.
3. Tebliğ Thu 20.08.2026 itiraz: 03.09.2026 (Thu) is outside tatil, no extension. Engine 03.09.
4. Tebliğ Mon 08.09.2025 itiraz: Mon 22.09.2025. Engine same.

### sure:diger  İş hukuku, AYM ve kira süreleri: VERDICT = APPROVE (3 advisory notes)

| Rule id | Article | Code | Verdict | Reason |
|---|---|---|---|---|
| ise_iade ("İşe iade başvurusu") | 4857 m. 20/1 (7036/11): arabulucuya başvuru within 1 ay from fesih bildirimi tebliği | 1 ay | APPROVE | Matches. Name means "arabulucuya başvuru". Hak düşürücü; no tatil. |
| ise_iade_dava | 4857 m. 20/1: dava within 2 hafta from the son tutanak date | 2 hafta; start = son tutanak day | APPROVE | Matches. İşçi davaları are tatilde görülen (HMK 103/1-ç), no extension: correct. |
| ise_baslatma | 4857 m. 21 (last working paragraph, now fıkra 6 after 7036): işçi must apply within 10 işgünü from tebliğ of the kesinleşen karar | 10 işgünü, Saturday counts | APPROVE with note | Duration matches. The citation "m. 21/5" is now m. 21/6. Counting Saturday gives the earlier day (safe). Q3. |
| tbk315 | TBK 315/1-2: written notice with at least 10 gün (30 gün for konut and çatılı işyeri); starts the day after the notice | 30 gün, karşı taraf süresi, shows earliest action day | APPROVE with note | Right for konut/çatılı işyeri. For other leases the legal minimum is 10 gün; the program's 30 is longer, so the "earliest action day" is later (safe); the lawyer can type the document's own period. |
| aym_bireysel | 6216 m. 47/5: 30 gün from exhaustion of remedies (or from learning) | 30 gün, no tatil | APPROVE | Matches. AYM has no adli tatil; the AYM brochure and doctrine say the 30 days run through tatil. |

Re-computed:
1. Tebliğ Sat 31.01.2026 + 1 ay = 28.02 (Sat) -> Mon 02.03.2026. Engine same (safe 27.02).
2. Son tutanak Thu 24.12.2026 + 2 hafta = Thu 07.01.2027. Engine same.
3. Karar tebliği Mon 02.11.2026, 10 işgünü with Saturday: Tue 3(1) Wed 4(2) Thu 5(3) Fri 6(4) Sat 7(5) Mon 9(6) Tue 10(7) Wed 11(8) Thu 12(9) Fri 13(10) = Fri 13.11.2026. Engine 13.11.2026 (without Saturday it would be Mon 16.11).
4. TBK 315, notice Mon 02.11.2026 + 30 = Wed 02.12.2026; earliest action day Thu 03.12.2026. Engine same.
5. AYM, start Thu 01.10.2026 + 30 = Sat 31.10 -> Mon 02.11.2026. Engine same.
6. AYM, start Sat 25.07.2026 + 30 = 24.08.2026 (inside tatil, no extension). Engine 24.08.

### UETS rule (all families): APPROVE
Tebligat K. m. 7/A: electronic tebligat counts "elektronik adrese ulaştığı tarihi izleyen beşinci günün sonunda". Code: tebliğ = arrival + 5. Arrival Mon 02.11 -> tebliğ Sat 07.11 -> istinaf 2 hafta -> Sat 21.11 -> Mon 23.11.2026. Engine same. Tebligat K. m. 21: the day the notice is posted on the door is the tebliğ date (no waiting days), as the code takes it.

### Not in the engine (stated so nobody assumes it was checked)
İİK m. 17, 58, 65, 71, 78, 169, TCK/CMK zamanaşımı, İş K. m. 20 other than above, 7036 m. 3 (arabuluculuk 3 hafta), TBK m. 146-147 zamanaşımı, 6100 m. 102-103 as a rule table, 2429 are not rule rows in `kurallar.ts`. I read the articles that bear on the engine (HMK 102, 103, 104; 7036 m. 3; TBK 146) but there is nothing in the program to approve for the others. There is no `sure:tatil` row in the repository (the holiday data is checked in section B).

---

## (B) Holiday table check (tatiller.ts vs Diyanet)

All Ramazan Bayramı = arefe + 3 days; Kurban Bayramı = arefe + 4 days (2429 s.K.). Arefe is a half working day (code keeps it open and warns). Fixed days 01.01, 23.04, 01.05, 19.05, 15.07, 30.08, 29.10 (+ 28.10 arefe half day) are in the code for every year 2025-2030.

| Year | Holiday | Code dates | Official Diyanet | Result | Source |
|---|---|---|---|---|---|
| 2025 | Ramazan Bayramı | arefe 29.03; 30.03, 31.03, 01.04 | arefe 29.03; 30.03-01.04 | OK | Diyanet dinigunler.php?yil=2025 |
| 2025 | Kurban Bayramı | arefe 05.06; 06.06-09.06 | arefe 05.06; 06.06-09.06 | OK | same |
| 2026 | Ramazan Bayramı | arefe 19.03; 20.03-22.03 | arefe 19.03; 20-22.03 | OK | Diyanet dinigunler.php?yil=2026 |
| 2026 | Kurban Bayramı | arefe 26.05; 27.05-30.05 | arefe 26.05; 27-30.05 | OK | same |
| 2027 | Ramazan Bayramı | arefe 08.03; 09.03-11.03 | arefe 08.03; 09-11.03 | OK | Diyanet icerik=154 |
| 2027 | Kurban Bayramı | arefe 15.05; 16.05-19.05 | arefe 15.05; 16-19.05 | OK | same |
| 2028 | Ramazan Bayramı | arefe 25.02; 26.02-28.02 | arefe 25.02; 26-28.02 | OK | Diyanet icerik=185 |
| 2028 | Kurban Bayramı | arefe 04.05; 05.05-08.05 | arefe 04.05; 05-08.05 | OK | same |
| 2029 | Ramazan Bayramı | arefe 13.02; 14.02-16.02 | arefe 13.02; 14-16.02 | OK | Diyanet icerik=186 |
| 2029 | Kurban Bayramı | arefe 23.04 (= 23 Nisan, already a full holiday, correctly not listed twice); 24.04-27.04 | arefe 23.04; 24-27.04 | OK | same |
| 2030 | Ramazan Bayramı | arefe 03.02; 04.02-06.02 | arefe 03.02 (Sun); 04.02, 05.02, 06.02 | OK | Diyanet icerik=187 |
| 2030 | Kurban Bayramı | arefe 12.04; 13.04-16.04 | arefe 12.04 (Fri); 13.04 (Sat), 14.04, 15.04, 16.04 (Tue) | OK (the "UNCERTAIN" flag can be dropped) | Diyanet icerik=187 |

Kurban Bayramı 2030 (the open point): the official Diyanet 2030 table says 09 Zilhicce 1451 = Fri 12 Nisan 2030 (arefe) and 10-13 Zilhicce = 13, 14, 15, 16 Nisan 2030. The code (13-16 Nisan, arefe 12 Nisan) is RIGHT. Today the legal MCP also reports 12.04.2030 as "Kurban Bayramı Arifesi" and 15.04, 16.04 as bayram (13 and 14 show as weekend), so the older note ("MCP shows only 15 arife and 16") no longer applies. A third-party calendar (holidayfyi.com) also gives 13 Nisan. Ramazan 2030 starts Sat 05.01.2030 (Diyanet). The program warns `tatil_yili_eksik` for 2030 only because 2030 is not in `tamYillar`; it can be added now (code change, not mine). No dates after 2030 exist; the warning stays for 2031+.

Hand checks across bayram years (all engine = hand): 2028 Ramazan (Sat 12.02.2028 + 14 -> Tue 29.02.2028), 2028 Kurban (-> Tue 09.05.2028), 2029 Ramazan (Wed 07.02.2029 + 7 -> Mon 19.02.2029), 2029 Kurban (-> Mon 30.04.2029), 2030 Ramazan (Mon 28.01.2030 + 7 -> Thu 07.02.2030), 2030 Kurban (Sat 30.03.2030 + 14 -> Wed 17.04.2030), 2027 Kurban (Sun 09.05.2027 + 7 -> Thu 20.05.2027).

Not holidays: administrative leave (idari izin, e.g. the 9-day bridge) is not a resmî tatil and is not in the list: correct. Not checked: Resmî Gazete decisions on extra holidays for individual years (none known for 2025-2030).

---

## (C) HOLD: needs a lawyer's decision (none blocks approval; each is a plain question)

No rule is on HOLD. These are the open points where the program already shows the careful date; the office should still answer them:

Q1 (İYUK, adli tatil). İYUK m. 8/3 says the süre is extended "7 gün from the day after the tatil ends". The program ends it on Mon 07.09. One source counts 1 Eylül as the start of the 7 days, which would give Tue 08.09. Which day does your office use? (The program's 07.09 is the earlier, safe day.)

Q2 (HMK kesin süre). If a judge gives a "kesin süre" that ends in the adli tatil, does your office treat it as extended by HMK m. 104 (07.09)? The program extends but warns; the safe day is the unextended one.

Q3 (İşe başlatma). Do you count Saturday as an "işgünü" for the 10 işgünü in 4857 m. 21 (program does: earlier date)? Also the article reference on screen should read m. 21/6, not 21/5 (developer fix).

Q4 (Arife). When a süre ends on an arife day (court counter closes at 13:00, e-filing stays open), the program keeps it as a working day with a warning. Is that your office's rule?

Q5 (İİK istinaf). The current İİK m. 363 and 364 say "iki hafta"; the program also shows a safe day at tebliğ + 10 gün from the old rule. Keep this extra caution, or show only the 2-week date?

Q6 (Tatilde görülen iş). For iş davaları, nafaka, tedbir, iflas, çekişmesiz yargı there is no HMK 104 extension. The screen switch "Adli tatilde görülen iş" must be on for them. The UYAP window suggestion (UyapPencere.tsx) always passes the switch as off, so for such a case its suggested last day can be later than the true one. Does the office want that switch set automatically from the case type? (developer follow-up)

Q7 (İİK adli tatil). Program does not extend any İİK süre for adli tatil (and warns on İİK temyiz). This is the mainstream view; confirm that your office does not rely on an extension for icra mahkemesi istinaf/temyiz.

## Overall verdicts
sure:hmk APPROVE | sure:iik APPROVE | sure:iyuk APPROVE | sure:cmk APPROVE | sure:diger APPROVE | holiday table (sure:tatil) APPROVE, years 2025-2030 all match Diyanet; 2030 can be moved into `tamYillar`.
Not checked: mevzuat.gov.tr and Resmî Gazete pages directly (used the MCP copy plus Diyanet); no live Yargıtay/Danıştay decision texts were read (only quotes in secondary sites); nothing run in a browser.
