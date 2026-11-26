# Phone session report (branch faz5/telefon)

## T1 — Bulk-import tool and its data files (26.11.2026)

**Status: work finished; NOT "done" by rule 4**, because `npm run tam` cannot exit 0 on this machine.
Last code commit: `e264092`.

### Checks
- `npm run tam`: **exit 1** — stopped by the 120 s limit of `npm run kontrol` (this 2-core machine needs about 316 s for the unit tests alone).
- The same steps run one by one without time limits (at `6d1031d`): tsc 0, katman 0, renk 0, vitest 0
  (**393 files, 4852 passed, 2 skipped**), vite build 0, boyut 0, sahte build 0, relay tests 0 (**149 passed**).
- Journeys, **Chromium only**: first run exit 1 (1 failed, see below); after the fix exit 0, **15 passed**. Only the journey file
  changed between the full chain and this rerun.

### Done
- `npm ci` failed: the lock file lacked two packages (added; no version changed). `Dockerfile` build stage is back to `npm ci`.
- Tool: JSON box in a fixed-width font, clearer error wording, two test failures and one unhandled test error fixed.
- Tool, from thinking about its purpose: a single-value figure whose period has ended, or has not begun, is now refused
  (it would have replaced today's figure); "today" is the Istanbul day.
- Journey fix: the accessibility walk expected "İyi günler" and so failed outside 12:00–18:00.
- Data: 166 figures (138 yüksek, 28 orta) compared with part B of the reports: all match, all have source, date, unit.
- Approvals: 66 → **62 approved, 13 pending**. Removed: `ubgt` (never-approve list), `harc` (open question: peşin harç when
  the proportional fee is under 732 TL), `tekerrur` (same boundary day as zamanaşımı), `kotuniyet` (depends on ihbar at exactly
  1,5 years; the screen was not showing that warning, now it does).

### NOT checked
- WebKit (Safari engine) journeys: the browser download is blocked here.
- The Dockerfile change in Docker / Cloud Build.
- `araclar/hiz.mjs` also expects "İyi günler" (not part of `tam`; left as it is).
- The TÜFE source page shows only the latest month and the one a year before (3 other values spot-checked with a legal tool: match).
- That no newer gider avansı / tanık ücreti tariff exists (a Resmî Gazete title search found none).

### For the owner
1. **Paste `rakamlar.json` before 31.12.2026.** 43 rows end that day; after it, those in single-value tables are refused, and
   one refused row blocks the whole import. Then remove them or enter the 2027 figures.
2. Yasal faiz %31: the two reports give different confidence (B high, A low–medium); the Ministry table was used. Check once.
3. Ticari avans %39,75: starts 20.12.2025 (B, used) or 01.01.2026 (A)?
4. Not entered yet: arbitration "anlaşma olmadı" amounts; icra court, bölge adliye and Yargıtay fixed attorney fees.
5. Approved but with notes for a lawyer: see the last section of `hesap-onay/HESAP-ONAY-KAYDI.md`.
6. How should "done" be judged here (time limit, no WebKit)? Asked in the session; until answered: every step run
   without limits must exit 0, Chromium only.
