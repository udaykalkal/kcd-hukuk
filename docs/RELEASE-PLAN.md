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
- Still to build, ALL ON THE RELEASE BRANCH `faz5/surum` (cut from `faz5/entegrasyon` at the feature freeze; the live Sheets
  version and its Settings stay untouched until G7, fixes found meanwhile are merged into both): the database-only code path (the
  Sheets reading code removed), the simplified DATABASE-ONLY Settings (4 groups, no Sheets cards and no temporary 'Eski bağlantı'
  section: they simply do not exist there), the daily first-sign-in backup (no Cloud Scheduler), the data export, the maintenance
  switch, the "Hakkında ve yenilikler" panel, the Agent scenarios the owner names later.
- Not built, by decision: depozito/teminat calculator, istinaf/temyiz/vekâletname/feragat/uzlaşma kinds ("to be named by the owner").

### G2 — Quality: every screen walked as a lawyer
Walk list = `docs/devir/UI-ENVANTER.md`. For each screen: desktop, phone (390 px), dark mode, the four looks, empty and full
case, every button, menu and pop-up once, the eight audit questions answered in writing. Fix before moving on. Items still
unseen today: dark and 360 px of the newest screens, gelir vergisi with a full tariff, a real template read ("Bununla yaz"),
Şablona uygun after an edit on the new kinds, the İçtihat switch and the Agent on the live address.

### G2b — Security hardening (owner, 26.11: "check if our app can be cyber attacked; I want it secure, super tough")
No system can be promised unhackable; the goal is defence in depth, each layer tested, damage limited, and watching. Audits (read-only,
by independent reviewers) of: the relay server (every route's authentication, roles, CSRF, SSRF/injection, no-delete guard, secrets,
rate limits, headers), the web page (XSS, stored data, third-party calls, prompt injection into the Agent, uploads, supply chain,
Dockerfile, CI, secret scan of the whole history) and the cloud (Cloud Run access, service-account roles, secrets, firewall, the VM,
buckets, logging) plus a light non-destructive probe of the live site. Reports land in `docs/devir/GUVENLIK-DENETIMI.md`. Then:
every CRITICAL and HIGH is fixed with a failing test first; MEDIUM and LOW are fixed or written down with a reason; the live site is
probed again; a monitoring and incident page goes into `docs/BAKIM.md` (budget and error alerts, who to call, how to rotate every
secret, how to lock the site in one command). Repeat before G7 and after any big change.

### G3 — The office content (owner, 26.11: "you do it, test it and verify for each of them; you approve them too")
Done by Claude Code, with the owner's word, instead of the office: (1) every calculator and deadline-rule family is re-verified by
independent re-computation and by the Turkish-law tools plus at least one public source; (2) the 2026 figures are entered in Resmî
tablolar with source and date; (3) each calculator is approved in Ayarlar › Yönetim › Ofis onayları ONLY when the rule matches the
law, every figure is sourced (HIGH or MEDIUM) and the hand-worked cases agree; the approval note says who verified and how. What
cannot be verified stays 'Bekliyor' with the plain question a lawyer must decide (e.g. the infaz year count, the destek life
table). Records: `docs/devir/HESAP-ONAY-KAYDI.md`. Templates: the program puts the standard KCD templates (the eight built-in
kinds) into the mapped Drive folder with 'Şablon ekle' (create-only); the office's own Word templates are added by the office
whenever it wants and then take priority.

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
  merged (the old 1.0 folders are already deleted by the owner; only check that nothing in 2.0 still points at them).
- Google Cloud: the extra OAuth redirect URI for the old test address removed in the console; old Cloud Run revisions pruned to the
  last five; the unused Artifact Registry images pruned; a billing check (all resources in europe-west1).

### G6 — Release candidate and dress rehearsal
1. Deploy the release candidate (database-only code) on a hidden test address with a STAGING database.
2. Clean first load into the staging database (acceptance list in `docs/devir/AYARLAR-VERITABANI.md`: zero unresolved
   Eşleşmemiş, counts per table equal to the Sheets, money to the kuruş, all people, folder roots, settings and Resmî tablolar
   loaded as rows).
3. Restore test: backup workbook → empty database → same counts.
4. The owner uses it for two working days on the staging copy (a copy of the real data; the real ones are untouched), with a
   one-page "what to try" list that covers every role's daily jobs; every finding is fixed or written down.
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

## Decisions taken by the owner (26.11.2026, answered one by one)
1. ORDER: the repository, folder and cloud clean-up (G5) comes BEFORE the database switch; the switch (G7) is the very last step.
2. SHEETS CODE: removed from the release. The shipped program is database-only; rollback = the previous revision of the program
   (kept for a month, it still reads the Sheets) plus the frozen sheets made editable again. The old Sheets reading code lives only
   in git history.
3. SUPPORT: a WhatsApp group for the lawyers. Nothing to build; `docs/KULLANIM.md` and the in-program "Hakkında" say where it is, and
   BAKIM.md says what to include in a message (screen, time, a screenshot without client names).
4. REHEARSAL (G6): the owner alone uses the release candidate for about two working days on the staging copy (a copy of the real
   data); the prepared 'what to try' list covers the daily jobs of every role so that one person still walks all of them.
5. OLD FOLDERS: "KCD Hukuk 1.0" and "kcd-hukuk-desktop" were already deleted by the owner; no zip is needed and the G5 step for them
   is dropped.
