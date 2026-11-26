# sure-dizin: deadline rules and calculator index (26.11.2026)

Tests: `src/alan/hesap/dogrulama/sure-dizin.test.ts` (34 tests, all pass). Neighbours run green: `src/cekirdek/sure`, `src/alan/sure`,
`src/ui/ekranlar/hukuk`, `src/alan/hesap/{is,ceza,usul,icra}`, `dizin.test.ts`, `diger.test.ts`.
Note: the real deadline engine is in `src/cekirdek/sure/` (hesap.ts, kurallar.ts, tatiller.ts, takvim.ts); `src/alan/sure/` only stores and parses (uets.ts).
Screen model: `src/ui/ekranlar/hukuk/sureHesabi.ts`. All süre rules still carry "Ofis onayı bekliyor" (test checks every rule).

## 1. Süre engine: STATUS VERIFIED (counting, adli tatil, holidays), with UNCERTAIN items below
Rules and sources:
- HMK m. 92: counting starts the day after tebliğ; week = same weekday 7n days later; month = same day number, clamped to month end (31.01 + 1 ay = 28/29.02).
- HMK m. 94: a last day on Saturday, Sunday or official holiday moves to the next working day.
- HMK m. 104: adli tatil 20 Temmuz - 31 Ağustos; a süre ending inside it is extended to 7 days after 31 Ağustos (07.09). Code: `hesap.ts` adliPencere / +7.
- CMK m. 331/4: extension is 3 days (03.09). Tutuklu (tatilde görülen) cases are not extended. Code: +3 and `tutuklu`.
- İİK süreleri: adli tatil does not extend them (code: tatil=false). Source: Yargıtay / AYM norm decision text quoted in secondary sources.
- Tebligat K. m. 7/a: UETS tebliğ = 5th day after arrival (code: +5). m. 21 and m. 35: tebliğ date = the day the notice is posted on the door (no waiting days). Sources read: av-saimincekas.com article texts (secondary; official mevzuat.gov.tr text could not be opened by the tool).
- Holiday list (tatiller.ts): fixed national days 2025-2028; bayramlar entered only for 2026 and 2027 (Diyanet takvimi: Ramazan 2026 = 20-22 Mart, arife 19.03; Kurban 2026 = 27-30 Mayıs, arife 26.05; Ramazan 2027 = 9-11 Mart, arife 08.03; Kurban 2027 = 16-19 Mayıs, arife 15.05). 2025 and 2028 hold fixed days only; the engine adds a warning `tatil_yili_eksik` for any date in a year not in `tamYillar` ([2026, 2027]). Arife days stay working days with a warning (they end 13:00).

| Example | Hand-worked | Engine | Match |
|---|---|---|---|
| HMK istinaf 2 hafta, tebliğ Mon 02.11.2026 | 16.11.2026 | 16.11.2026 | yes |
| İİK itiraz 7 gün, tebliğ Thu 22.10.2026 | 29.10 (holiday) -> Fri 30.10; safe day 28.10 | same | yes |
| İİK kambiyo 5 gün, tebliğ Mon 02.11.2026 | Sat 07.11 -> Mon 09.11 | same | yes |
| İşe iade 1 ay, tebliğ 31.01.2026 | 28.02 (Sat) -> Mon 02.03 | same | yes |
| İşe iade 1 ay, tebliğ 31.01.2028 (leap) | 29.02.2028 | same | yes |
| İtirazın iptali 1 yıl from 29.02.2028 | 28.02.2029 | same | yes |
| İİK itirazın kaldırılması 6 ay from 31.08.2026 | 28.02.2027 (Sun) -> Mon 01.03.2027 | same | yes |
| İşe başlatma 10 iş günü (Sat counts), from Mon 02.11.2026 | Fri 13.11.2026 | same | yes |
| HMK istinaf, tebliğ 13.05.2026 (ends in Kurban Bayramı) | 27.05 -> Mon 01.06 | same | yes |
| HMK cevap, tebliğ Fri 10.07.2026 (ends 24.07) | Mon 07.09.2026 | same | yes |
| End on Mon 20.07 / Fri 17.07 / Sun 19.07 rolling to 20.07 | 07.09 / 17.07 (no ext.) / 07.09 + flagged contested | same | yes |
| CMK istinaf, ends 24.07 | Thu 03.09.2026; tutuklu 24.07 | same | yes |
| İİK itiraz 7 gün from 15.07 | 22.07 (no extension); İYUK dava 60 gün from 10.06 -> 07.09 | same | yes |
| UETS arrival Mon 02.11, HMK istinaf | tebliğ Sat 07.11, ham 21.11, last day Mon 23.11 | same | yes |
| Blank / bad date / unknown rule / free-text rule without or with 0, negative, 1.5 süre | plain refusal code | same | yes |

Defects found: none in the engine's arithmetic.

What the office must confirm (UNCERTAIN, code left as is):
1. The owner brief mentions a "7. gün tebliğ" under Tebligat K. m. 21/35. The article texts I read give NO waiting days for m. 21/m. 35 (tebliğ = door-posting date); m. 20 has a 15-day wait (not offered in the picker). The "Muhtara / kapıya yapıştırma" option therefore takes the typed day as tebliğ day (correct for m. 21/35 as read). If the office means another 7-day rule, tell us which article. Official mevzuat.gov.tr text was not opened, so confirm against it.
2. İİK m. 363 istinaf: sources conflict (10 gün vs 2 hafta after 7499). The rule uses 2 hafta as the legal last day and 10 gün as the safe day, which is the careful choice. Confirm the current text.
3. İİK m. 364 temyiz period and whether adli tatil applies (rule already warns "onaylanmadı"). İYUK temyiz "7589 s.K." reference could not be verified. İşe başlatma "m. 21/5" citation looks like m. 21/2 and the Saturday-counts rule needs the office's confirmation. TBK m. 315 "karşı süre" logic was not checked.
4. A süre ending on an arife day: the program keeps it a working day with a warning; whether the court office closing at 13:00 shortens it is for the office to decide. Administrative leave (idari izin, the 9-day bayram bridge) is not an official holiday and is not in the list.
5. Bayram dates for 2025 and 2028 and later are not entered; add them from the Diyanet takvimi before relying on those years. The program warns.
6. I could not check Resmî Gazete texts directly; sources were secondary legal websites and a search tool. Treat every legal citation as "needs office confirmation".

## 2. Calculator index and kit: STATUS FIXED (1 defect), otherwise VERIFIED
Checked: 15 usul/icra forms (`dizin.ts`), 24 iş/ceza (`isCezaIndeks.ts`), 27 diğer (`digerIndeks.ts`), plus the two built-in cards `bilirkisi`, `asgari`.
- Every id is unique across all 68; every calculator has a name, description and unique field names.
- Property test: blank, 17 kinds of garbage ("abc", "-5", "0", "1e309", 20-digit numbers, "31.02.2026", "3/0" ...), each in all fields at once and one field at a time, with and without the office tables: no throw, no `NaN`/`undefined`/`Infinity`/`[object` in any answer. Passed. (The refusal "Dönem okunamadı: nan" echoes what the user typed; that is intended.)
- Money text: `tlMetni` = exact kuruş, dot every three digits, minus in front (`-0,05 TL`, `1.234.567,89 TL`), no rounding; `yuzdeMetni` drops trailing zeros without rounding. Verified. The text uses an ordinary space before "TL", so a screen must keep amounts on one line with CSS (not checked here).

Defect FIXED: a negative amount in any money field was accepted and produced a negative or wrong result (fazla mesai with ücret -5 gave -0,27 TL; also negative optional items in brüt-net, giydirilmiş, veraset, sermaye gideri etc.). Failing test first (`fazlamesai.aylik: expected true to be false`), then fix in `src/alan/hesap/isCezaKit.ts` `oku()`: a negative amount now stops with "<alan> sıfırdan küçük olamaz." Neighbouring tests all green.

Not fixed, outside my files (other groups): zero ücret is still accepted by fazla mesai, hafta tatili and UBGT (answer "0,00 TL" instead of "Ücret sıfırdan büyük olmalı"); a few optional money items (veraset, değer artış kazancı, sigorta limiti) treat "0" as fine, which is acceptable. Also the `is-b.test.ts` file of another group had 6 failing tests while I ran the folder; those are theirs.
