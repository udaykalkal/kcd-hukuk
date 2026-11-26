# KCD Hukuk 2.0 — release plan for the office (v2.0.0)

Owner, 26.11.2026: the database is switched on LAST, after everything else is done, so that afterwards the product stays clean.
GitHub and the folder must look like a finished product (live, documented, with a change log). This is the plan to get there,
written as a product release for the lawyers, not as a build log. `docs/PLAN.md` keeps the day-to-day task list; when the two
disagree about ORDER, this file wins.

## The idea in one paragraph
Everything is finished, walked and documented first. The code that ships on the final day is ALREADY database-only (the Sheets
reading code is gone from the product, kept only as the one-time import tool in git history). The final day only loads the clean
data, switches on and walks. Nothing needs tidying afterwards. If something goes wrong, the way back is the previous revision of the
program plus the frozen sheets, not code in the new release.

## Gates (each gate needs the owner's word before the next starts)

### G1 — Feature freeze
Finish the open items, then nothing new goes in except fixes.
- In progress now: office approvals list, drafts kept per person, print esas / Müvekkil chip / İçtihat admin move, clean start
  date (Bugün only nags about what is missing from 26.11.2026) and Hukuki gündem links.
- Still to build: the daily first-sign-in backup (no Cloud Scheduler), the simplified Settings (4 groups), the database-only code
  path (Sheets reading removed), the "Hakkında ve yenilikler" panel, the Agent scenarios the owner names later.
- Not built, by decision: depozito/teminat calculator, istinaf/temyiz/vekâletname/feragat/uzlaşma kinds ("to be named by the owner").

### G2 — Quality: every screen walked as a lawyer
Walk list = `docs/devir/UI-ENVANTER.md`. For each screen: desktop, phone (390 px), dark mode, the four looks, empty and full
case, every button, menu and pop-up once, the eight audit questions answered in writing. Fix before moving on. Items still
unseen today: dark and 360 px of the newest screens, gelir vergisi with a full tariff, a real template read ("Bununla yaz"),
Şablona uygun after an edit on the new kinds, the İçtihat switch and the Agent on the live address.

### G3 — The office confirms the content
The office ticks "Ofis onayları" in Ayarlar › Yönetim (replaces the paper list `docs/devir/OFIS-ONAY-LISTESI.md`) and enters the
Resmî tablolar figures (2026 gecikme zammı, new AAÜT, KDV and stopaj rates, kıdem tavanı, veraset brackets, gelir vergisi year).
The yönetici maps the template folder (done: "KCD Hukuk şablonları") and puts the office's real templates in it.

### G4 — Documentation set (for the people who use and keep the product)
| File | For whom | Content |
|---|---|---|
| `README.md` | anyone opening the repository | what it is, how to open it, how to run it, where the docs are |
| `docs/URUN.md` | the office | every screen, roles, what each does, what it never does (never deletes, never files on UYAP) |
| `docs/KULLANIM.md` | the lawyers | one page per daily job: a day in Bugün, open a dosya, write a draft with a template, search case law, deadlines, calculators, signing in/out; screenshots |
| `docs/BAKIM.md` | whoever keeps it | deploy and roll back, backups and restore, the case-law machine (Aç/Kapat, cost), secrets, regions (all Belgium), monthly cost, who to call |
| `docs/MIMARI.md`, `docs/KARARLAR.md`, `docs/VERITABANI.md` | maintainers | kept current, rewritten to describe the product as it is, not the build |
| `docs/GIZLILIK.md` | the office, clients | what data goes where, what reaches a model, retention, keys, Belgium hosting |
| `CHANGELOG.md` | everyone | one entry per publish: date, version, what changed for the lawyers in plain words, what changed underneath; starts at revision kcd-hukuk-00068 with a summary |
In the program: Ayarlar › Hakkında (version, date, link to the change log), and a quiet "Yenilikler" card the first time a person
opens the program after a release.

### G5 — Repository and folder clean-up (nothing in Drive is touched)
- GitHub: `main` = the release; `faz5/entegrasyon` merged into `main` once, tagged `v2.0.0` with release notes; merged `faz5/*`
  branches (28 on GitHub) deleted; `main` protected (no direct push, checks must pass); the existing `yayin.yml` workflow checked
  and kept as the publish check; repository private; a secret scan over the whole history before anything else.
- Code: no dead code (`tsc --noUnusedLocals`), the `// katman: baslik-degil` escapes reduced to what is truly needed, dependencies
  audited (`npm audit`, unused removed), `dist` and `dist-sahte` stay ignored.
- Docs: the build-time material is removed from the tree (git history keeps it): `docs/devir/*`, `docs/TESLIM-PLANI.md`,
  `docs/DEVIR-OZETI.md`, old audits and walk tables, the status blocks of `docs/PLAN.md`; `PLAN.md` becomes a short open-items
  list; `AGENTS.md`/`CLAUDE.md` rewritten short for whoever maintains it next (the safety rules stay: never delete a file,
  nothing billable without the owner's yes, nothing deployed without the owner's word).
- Laptop folder: the 99 git worktrees under `.claude/worktrees` (3.3 GB) removed with `git worktree remove` once their branches are
  merged; `KCD Hukuk 1.0` and `kcd-hukuk-desktop` checked for references, zipped to where the owner chooses, then removed (owner's
  word first).
- Google Cloud: the extra OAuth redirect URI for the old test address removed in the console; old Cloud Run revisions pruned to the
  last five; the unused Artifact Registry images pruned; a billing check (all resources in europe-west1).

### G6 — Release candidate and dress rehearsal
1. Deploy the release candidate (database-only code) on a hidden test address with a STAGING database.
2. Clean first load into the staging database (acceptance list in `docs/devir/AYARLAR-VERITABANI.md`: zero unresolved
   Eşleşmemiş, counts per table equal to the Sheets, money to the kuruş, all people, folder roots, settings and Resmî tablolar
   loaded as rows).
3. Restore test: backup workbook → empty database → same counts.
4. Two or three lawyers use it for two working days on the staging copy (their own dosyas, read-only for the real ones), with a
   one-page "what to try" list; every finding is fixed or written down.
5. Final walk of every screen (G2) on the release candidate.

### G7 — Cut-over night (LAST; the owner names the day, after hours)
Freeze ("Bakım", no writes for the hour) → clean load from the REAL tables → compare counts and totals → deploy the release and
switch traffic → the office sheets frozen and renamed "ARŞİV – …" (view-only) → calendars and Drive roots as decided → walk every
screen on the live address the same night → keep the previous revision ready to roll back for a month. After this step the code does
not change except for fixes from the change log.

### G8 — The first weeks
Day 1 and day 2 check-ins with the lawyers; a short list of what they hit; daily look at errors and cost for a week; the first
automatic backup seen in Drive; the monthly cost written in `docs/BAKIM.md`; the change log entry for v2.0.0 published; the old
revision finally removed after a month.

## Rollback (kept simple)
Before G7: nothing live changes. At G7: one command returns traffic to the previous revision, and the frozen sheets are made
editable again. The previous revision still reads the Sheets, so the office can keep working while the problem is fixed.

## Decisions the owner still has to take
1. Confirm the order: G5 (repo clean-up) BEFORE G7 (database switch), G7 last.
2. Confirm that the Sheets reading code is removed from the release (rollback = the previous revision, not code inside the release).
3. A support channel for the lawyers (a WhatsApp group, an e-mail address, or a "Sorun bildir" button in the program).
4. Which lawyers take part in the two-day rehearsal (G6).
5. Where the zip of the old 1.0 folders is kept (G5).
