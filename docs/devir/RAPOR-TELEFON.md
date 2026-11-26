# Phone session report (branch faz5/telefon)

## Handover: where the branch stands (26.11.2026, after T4)

| Task | State |
|---|---|
| T1 Bulk import and data files | Finished (see T1) |
| T2 Database-only code | Finished (see T2) |
| T3 Settings and backup | Finished, last code commit `eadfc9a` (see T3) |
| T4 Documents | Finished, last commit `e8b8cf1` (see T4) |
| T5 Cleanup | **Not started** |

- Besides the tasks: product review in `INCELEME-TELEFON.md`; its finding 5 is fixed.
- Nothing was merged, published or deployed. No cloud access was used. No GitHub run was started.
- **Do not publish before the switch night** (T2, owner point 1).
- **Before T5 shortens `docs/PLAN.md`**, read its "Cost pass" section (T4, owner point 1).
- Rules for whoever continues: `CLAUDE.md` and `DEVIR-TELEFON.md`.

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

## T2 — Database-only code (26.11.2026)

**Status: complete by the owner's instruction of 26.11, 19:16** (step-by-step full check). `npm run tam` itself was not rerun:
on this machine it stops at its own 120 s limit (see T1).
Last code commit: `8727823`.

### Checks (at `8727823`, every step without time limits)
- tsc **exit 0**, katman **0**, renk **0**, vite build **0**, boyut **0** (page 2.150.828 bytes), sahte build **0**.
- Unit tests **exit 0**: **390 files, 4769 passed, 2 skipped** (a `describe.skip` from before this session, `BelgeSenaryo`).
- Journeys, **Chromium only**: **exit 0, 15 passed**.
- Relay tests: **exit 0, 151 passed**.
- Built page: **0** matches for `spreadsheets`, `values:batchGet`, `Sheets` (the size check now refuses them).
- Fewer tests than at T1 (4852): the tests of the removed spreadsheet code went with it.

### Done
- The page reads and writes only the database; the spreadsheet plug, adapters, quota, source switch, "connection file" screen
  and spreadsheet sign-in are removed.
- A save made between the page's guard read and its write is a conflict; record numbers come from the database in the same turn.
- The relay reads team, folders and calendars from the database; the spreadsheet pass-through routes are gone.
- The old-spreadsheet import is a one-time tool, `araclar/ice-aktar.mjs`; no route of the service reaches it.
- The settings reader `src/oturum/baglanti.ts` is **kept** and reads from the database (suggested choice; see question 2).
- Product review with findings and solutions: `docs/devir/INCELEME-TELEFON.md`.

### NOT checked
- WebKit journeys. Real Google Drive, Calendar and Firestore (stand-ins only). The Docker image build.
- `araclar/ice-aktar.mjs` was never run against a real spreadsheet: rehearse it before the switch night.

### For the owner
1. **Do not publish this branch before the switch night.** It reads only the database (environment "deneme"); before the data
   is imported the office would look empty.
2. The privacy and consent texts changed; **a lawyer must approve them**, including the sentence that names are not masked
   when the assistant's text goes to the AI provider.
3. Until T3: the backup still writes a Google spreadsheet, the consent still asks for the spreadsheet permission, and a few
   screens still speak of "tablolar" and "bağlantı dosyası".

### Open questions
1. "Done" measure. Suggested: the steps run one by one here, plus one GitHub check of this branch at the end (not started
   without your yes).
2. Settings reader: keep `baglanti.ts`, reading from the database (done this way).
3. Review finding 5 (AI key store wipe): being fixed now, test first.

Decided: old backups are **never deleted** by the program; Settings lists the surplus ones (owner: "A").

## T3 — Settings and backup (26.11.2026)

**Status: finished by the step-by-step rule.** `npm run tam` itself was not run: it stops at its own 120 s limit here (see T1).
Last code commit: `eadfc9a`.

### Checks (at `eadfc9a`, every step without time limits)
- tsc **exit 0**, katman **0**, renk **0**, vite build **0**, boyut **0** (page 2.170.846 bytes), sahte build **0**.
- Unit tests **exit 0**: **395 files, 4814 passed, 2 skipped** (the same `describe.skip` as before).
- Journeys, **Chromium only**: **exit 0, 15 passed**. The accessibility journey now also walks the Ofis, Asistan and Veri pages;
  it found unreadable initials on an orange circle (fixed). Also run once in dark theme (wide, and the settings pages at 390 px): passed.
- Relay tests: **exit 0, 179 passed**.
- Built page: **0** matches for `spreadsheets`, `values:batchGet`, `Sheets`.

### Done: backup
- One ZIP per backup in the office's backup folder: a JSON file per table and a note (day, version, rows per table). No keys inside.
- Started by the first yönetici of each Istanbul day; one lock; no Cloud Scheduler. Read back from Drive and compared; a mismatch
  is shown as not verified and does not count.
- Restore: yönetici types the backup's day; the present state is saved first; writes stop meanwhile; record-number counters do
  not go down. A half-finished restore leaves maintenance on.
- Old backups are only listed as surplus (30 days, then one a month for a year). The program deletes nothing (owner: "A").
- Monthly download reminder and last download day. Maintenance switch and "Bakım" strip.
- Google permission narrowed to Drive and Calendar events. The privacy text says backups are kept in Drive.

### Done: settings
- Four pages: Ben (5 cards), Ofis (6), Asistan ve İçtihat (up to 5), Veri ve bakım (up to 6). Old addresses still work.
- Yönetici cards are marked and hidden from members. "Toplu içe aktar" and "Verileri dışa aktar" are now hidden from members
  (before: shown but closed). Members see the team but cannot change it (the server already refused them).
- A switched-off İçtihat machine no longer shows "Uyanıyor".
- "Hakkında" opens the release notes in a window (lawyers cannot open `CHANGELOG.md`); T4's first CHANGELOG entry must match
  `src/ui/ekranlar/ayarlar/surumNotlari.ts`.
- Cards are in their own files; most tests are per page, not per card file.
- Screenshots: 4 pages, 1366 and 390 px, light and dark (fake office); no sideways scrolling. Six were looked at by eye, before
  the last contrast change. The signed-in Asistan page was shot with stand-in data (1366 light, 390 dark).

### NOT checked
- **Real Google Drive and Firestore: backup and restore were tested against stand-ins only. Rehearse one restore before the switch.**
- WebKit (iPhone engine). The Docker image build.
- A backup larger than 5 MB is refused aloud (the upload method used stops there). The real office's size was not measured.
- Maintenance does not stop the trial import (`db/aktar`), and those typed trial collections are not in the backup.

### For the owner
1. A lawyer must approve the privacy and consent texts (client data in Drive backups).
2. People who approved Google access earlier keep the old spreadsheet permission until they remove the app's access and sign in again.
3. If the database is ever empty, restore needs the server setting `KCD_YEDEK_KLASORU` (backup folder id). Put it in `BAKIM` (T4).
4. Download one backup to a computer every month.
5. The İçtihat screen shows Aç/Kapat to members. Corrected in T4: the server lets any member **Aç** (3 per 10 minutes) and refuses
   only **Kapat**, and the screen says nothing about the refusal (older behaviour).

### Open questions
1. Takvim's menu item "Eski duruşma listesini içe al" leads to no tool. Suggested: remove it.
2. The trial-database write tab inside "İçe aktarım raporu" now serves nothing. Suggested: remove it in T5.
3. T5 timing: the 19:16 instruction removes `araclar/ice-aktar.mjs` in T5. Suggested: only after the switch night, which needs it.
4. T5 deletes `docs/devir/*` with named exceptions; that would include `INCELEME-TELEFON.md`. Suggested: keep it.
5. "Done" measure (T2 question 1) is still open.

## T4 — Documentation set (26.11.2026)

**Status: work finished; NOT "done" by rule 4.** Last commit: `e8b8cf1`. Text only, no program code changed.

### Checks (at `e8b8cf1`)
- `npm run tam`: **exit 1** (its 120 s limit).
- The same steps one by one: tsc 0, katman 0, renk 0, vitest 0 (**395 files, 4814 passed, 2 skipped**), vite build 0, boyut 0,
  sahte build 0, relay tests 0 (**179 passed**).
- Journeys, **Chromium only**: exit 0, **15 passed**.

### Done
- New: `README.md`, `docs/URUN.md`, `docs/KULLANIM.md`, `docs/BAKIM.md`, `docs/GIZLILIK.md`.
- Rewritten: `docs/MIMARI.md`, `docs/VERITABANI.md`, `docs/KARARLAR.md`, `CHANGELOG.md`. Section and decision numbers cited in
  the code are kept. The older text is in git.
- Language: pages for the office and lawyers are Turkish; maintainer documents are English.
- No old document was deleted.

### NOT checked
- The documents were written from the code and git history. No screen-by-screen walk, no screenshots, nothing on real Google.
- The deploy, rollback and first-load steps in `BAKIM` have not been run.
- No monthly cost figure is written down.
- While locating revision 00068 I read lines 425–600 of `docs/PLAN.md`, which T4 does not name.

### Found while writing (not fixed)
1. **Screen lock does nothing.** "Bu cihaz" says the screen closes after 5, 15 or 60 minutes; no lock exists.
2. **A member cannot save their own photo.** The screen allows it; the server refuses every member write to EKİP. The
   published version has the same rule (from the code; not tried in a browser).
3. Folder and calendar settings, including the backup folder, have no screen and the server refuses writes. If they are wrong
   after the first load, there are no backups.
4. The live masraf ledger stays unwritable until the setting `masrafCanliYaz` is on; no screen sets it.
5. Members can switch the billing İçtihat machine on but not off, and it does not switch itself off.

### For the owner
1. `docs/PLAN.md`, "Cost pass", records the budget alert and a **free-trial billing account with an end date**. Check it now:
   services stop when a trial ends without an upgrade. Carry these facts into `BAKIM` before T5.
2. A lawyer must approve `docs/GIZLILIK.md`; it is not KVKK consent text.
3. `docs/KURULUM-VE-BAKIM.md` is outdated but the `Dockerfile` and code comments still name it.

### Open questions (one at a time)
1. Screen lock: remove the setting (suggested), build the lock, or leave it?
2. Member photo: let the server accept a member's change to their own photo cell only (suggested), or hide the button?

