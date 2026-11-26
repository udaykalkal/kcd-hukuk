# START HERE — the ONLY instruction file for this session (26.11.2026)

Product: KCD Hukuk 2.0, a law-office program (one React page + a Node relay on Cloud Run) for non-technical lawyers. This file is
complete. DO NOT read other documents in `docs/` unless a task below names one file for that task. Ignore `AGENTS.md`, `PLAN.md`,
`RELEASE-PLAN.md`, `docs/devir/*` unless named. If something here is unclear, make the safest small choice and write it in your report.

## 0. One branch only
Work ONLY on branch `faz5/telefon` (already checked out / selected). Never create, switch, merge or delete branches. Commit small and
often and `git push origin faz5/telefon` after EVERY commit (the usage limit can end the session without warning; unpushed work is lost).

## 1. Rules (absolute)
1. Never push `main`. Never deploy. Never ask for, accept or use cloud credentials or keys. You have no Google Cloud, Drive or Sheets access: do
   not try. Fake data only (`src/oturum/sahteOturum.ts`, `src/oturum/sahteOfis.ts`).
2. The program never deletes a Drive file (guard `silmeIstegiMi` in `hizmet/aktarici/aktarici.mjs`): never weaken it, never add a delete/trash path.
3. Tests first: write the test, see it fail, then fix. Never weaken or delete a test to make it pass.
4. A task is done only when `npm run tam` exits 0 (look at the exit code). Setup once: `npm ci` then `npx playwright install chromium webkit`.
   If browsers cannot be installed run `npm run kontrol` and say the journeys were not run. If only load timeouts fail, rerun those test
   files alone and say so.
5. Be token-efficient: do the tasks one at a time in order; read files by search and line range; keep messages short.
6. Money is integer `Kurus`; the clock is injected; UI text is plain Turkish for lawyers, no program talk on screen, no figure shown twice.

## 2. Reporting
After EVERY task update `docs/devir/RAPOR-TELEFON.md` (create it): task, last commit, `npm run tam` exit code and test counts, what you did NOT
check, questions for the owner. Commit and push it. Never write "done" without the exit code.

## 3. TASKS, strictly in order

### T1 — Finish and verify the bulk-import tool (≈95 % built)
Built already on this branch: `src/servis/topluIceAktar.ts` (+ `.test.ts`), `src/ui/ekranlar/ayarlar/TopluIceAktar.tsx` (+ test), the command in
`src/alan/ayar/komut.ts` / `src/oturum/komutlar.ts`, `src/alan/hesap/ofisOnay.ts`, `src/alan/hukuk/tablolar.ts`, css, and the data files
`docs/devir/hesap-onay/rakamlar.json`, `onaylar.json`, `HESAP-ONAY-KAYDI.md`. What it does: a yönetici pastes the JSON in Ayarlar › Yönetim ›
Toplu içe aktar, sees a dry-run preview, and applies figures (Resmî tablolar) and calculator approvals in one go.
NOT done: the full check was never run. DO: `npm ci`, `npm run tam`, fix failures. Then REVIEW THE DATA FILES CRITICALLY (they will be pasted
into the office's real legal tables, so a wrong number matters). The six verification reports are in `docs/devir/hesap-onay/*.md` (part A
verdicts, B figures with confidence, C lawyer questions): you may read ONLY these for T1. Check: every figure in `rakamlar.json` equals its
report's part-B value, with the unit the app's field expects (rates are typed in percent: binde 9,48 → 0,948; Rekabet payı onbinde 4 → 0,04),
has a source and date, and has confidence HIGH or MEDIUM (no LOW, no "YOK"). Gelir vergisi has TWO tariffs (ücret: 3rd limit 1.500.000;
ücret dışı: 1.000.000). Every approval in `onaylar.json` must have verdict APPROVE in its report, or HOLD only because of a code defect that
was since fixed with tests. NEVER approve (leave pending and list the question in `HESAP-ONAY-KAYDI.md`): destek / sürekli iş göremezlik
method, sigorta limiti, zamanaşımı boundary day, tahliye six-month start, ihbar at exactly 1,5 years, the 65/66 age question, the infaz
denetimli serbestlik 1-or-3-year question, UBGT +1/+2 days. Fix the files; keep the JSON valid and the tool's tests green. Report counts.

### T2 — Database-only code (Sheets reading code removed from the product)
Owner decision: the shipped product reads only the database; the Google Sheets reading code is removed (rollback is a previous deployed version, not
code). Read for this task: `docs/VERITABANI.md` only. DO: remove the Sheets data source and everything that exists only for it: the Sheets plug
and adapters, the connection-file reader/writers (`src/oturum/baglanti.ts` and its writers), `src/oturum/sablonEsleme.ts` (make the template-folder
mapping a database row), the Sheets quota logic, the "kaynak" source switch, the "Tablolara bağlan" and "Bağlantı dosyası" flows and cards, and in
the relay (`hizmet/aktarici/aktarici.mjs`) the Google Sheets passthrough routes. KEEP: the database store (`hizmet/aktarici/tabloDeposu.mjs`,
`veritabani.mjs`), the Drive features (document folders, uploads, template folder), Google sign-in, the İçtihat features, and a ONE-TIME import
tool kept under `araclar/` (it may read the old sheets to load the new database; it never ships in the page). The fake office must run on a fake
database so all tests keep working. Acceptance: `npm run tam` exit 0; the built `dist/index.html` contains no Google Sheets API strings
(`spreadsheets`, `values:batchGet`) and no word "Sheets" on screen; relay tests (`node --test hizmet/aktarici/*.test.mjs`) pass. Work in small
commits, push after each, report after.

### T3 — New database-only Settings (Ayarlar), four groups
Replace today's six groups by four pages, each with at most 6 cards and each setting in exactly one place:
1. **Ben**: profile (photo change), look and light/dark, "Ortak bilgisayar", "Taslaklarımı bu cihazdan sil", Çıkış.
2. **Ofis**: team and permissions, office profile, Drive folders including "Şablon klasörü", calendar, "Ofis onayları", "Toplu içe aktar", link to Resmî tablolar.
3. **Asistan ve İçtihat**: models and keys, office models, the İçtihat machine Aç/Kapat with its real status, case-law sources, "İçtihat kararları" management.
4. **Veri ve bakım**: data health (last write, rows per table), "Son yedek: <tarih>" with "Şimdi yedekle" (daily backup started by the first signed-in
   yönetici of each Istanbul day: route `POST /aktarici/db/tablo/yedek`, writer `hizmet/aktarici/yedek.mjs`; no Cloud Scheduler), restore from a
   backup, a maintenance switch (freeze writes, show a "Bakım" banner), the import report, "Temiz başlangıç" date, the data-findings list,
   "Verileri dışa aktar" (Excel export, already built), "Hakkında" (version, date, link to CHANGELOG) and a one-time "Yenilikler" card after a release.
No card may mention Sheets, a connection file, or "tablolara bağlan". Cards for yönetici only are marked and hidden from others. Keep each card in
its own file with its tests; update the tests of the old structure. Acceptance: `npm run tam` exit 0; the screens work at 1366 and 390 px (use
Playwright screenshots in a script if there is no browser tool) in light and dark.

### T4 — Documentation set (text only; screenshots are added later by the owner's desktop session)
Create: `README.md` (what it is, how to open and run it, where docs are), `docs/URUN.md` (for the office: every screen, roles, what each does, what it
never does: never deletes a file, never files on UYAP), `docs/KULLANIM.md` (for the lawyers: one short page per daily job: a day in Bugün, open a dosya,
write a draft from a template, search case law, deadlines, calculators, signing in and out; plain Turkish), `docs/BAKIM.md` (for the maintainer: how to
deploy and roll back, backups and restore, the case-law machine Aç/Kapat and that it bills while on, secrets and regions (everything is in Belgium,
europe-west1), monthly cost, and what a support message to the WhatsApp group must contain: screen, time, a screenshot without client names),
`docs/GIZLILIK.md` (what data goes where; what can reach a model: the privacy gate masks IBAN, phone, T.C. no, VKN, e-mail and card numbers; keys
stay on the server; hosting in Belgium), and rewrite `docs/MIMARI.md`, `docs/KARARLAR.md`, `docs/VERITABANI.md` to describe the product as it IS (read
the code and git history for facts; remove build-diary text). `CHANGELOG.md`: one plain-words entry per release for the lawyers (what changed for
them) plus a short technical line; start at "revision kcd-hukuk-00068" with a summary of everything since (read `git log` and the existing
changelog). Write for non-technical readers; short sentences. Do not delete old documents (T5).

### T5 — Repository clean-up (repository only)
DO: run `npx tsc --noEmit --noUnusedLocals` and remove dead code; reduce the `// katman: baslik-degil` escapes to what is really needed; run `npm audit`
(0 vulnerabilities before) and `git log -p | grep` style scans for secrets (none before; report only file:line and kind, never the value); move the
build-time notes out of the tree: delete `docs/TESLIM-PLANI.md`, `docs/DEVIR-OZETI.md`, `docs/devir/*` EXCEPT `docs/devir/RAPOR-TELEFON.md`, `docs/devir/hesap-onay/`
and `docs/devir/guvenlik/` (git history keeps the rest); shorten `docs/PLAN.md` to a one-page "open items" list; rewrite `CLAUDE.md` and `AGENTS.md` short for
future maintainers keeping these safety rules: never delete a Drive file; nothing billable switched on without the owner's yes; nothing deployed without
the owner's word. Do NOT delete GitHub branches or anything outside the repository files. Acceptance: `npm run tam` exit 0.

## 4. What is NOT yours (the owner does these on the laptop later; do not attempt)
Merging this branch, the full check on the live setup, test deploys and walks, publishing and rollback, pasting the JSON into the live app, all Google Cloud
work (token rotation, firewall, roles, audit logs), GitHub settings, the clean first load, the rehearsal and the switch night. Owner inputs still
pending: the lawyers' answers to the "HOLD" questions in the reports, the real Word templates in the Drive folder, a few figures marked "ofis girecek".

## 5. DECISIONS AFTER T4 (owner, 26.11 late): do these as part of T3/T5, in the order given, before anything else in T5
1. SCREEN LOCK = option A: REMOVE the setting (`otomatikKilit`) everywhere: its card/toggle in Ayarlar, its reading in the settings code, its test, and every
   mention in the documents. Say plainly in `docs/URUN.md` and `docs/KULLANIM.md` that the only protection of an unattended computer is the 2-hour idle sign-out
   (sessions last 12 hours, 2 hours idle) and "Ortak bilgisayar" on shared machines. Do not build a lock.
2. OWN PHOTO FOR EVERY MEMBER (a bug found by T4): the relay's security rule lets only a yönetici write the team table, so a member cannot save their own photo.
   Fix in the relay/database write path (tests first, `hizmet/aktarici/*.test.mjs`): a signed-in member may write ONLY the photo field of THEIR OWN team row
   (matched by the session's e-mail, never by a value sent by the browser): value must be a small data URL image/jpeg|png|webp (≤ 45,000 characters, no SVG), nothing
   else in that row may change; a yönetici may still reset anyone's photo to the default. In the database-only code (T2) this is a field write on the person's own record.
3. FOLDER SETTINGS (found by T4): no screen changes the Drive folder settings (including the backup folder "Yedekler"). In T3 the Ofis › "Drive klasörleri" card must
   SHOW every configured folder (müvekkil kökü, uygulama şablonları, UYAP gelen, arabuluculuk, dosyasız çalışmalar, the backup folder) and let the yönetici CHANGE each with
   the same folder picker the template folder already uses (`SablonKlasoruPenceresi`/`SablonKlasoruKarti`), with the same confirmation text; add a note to the report to
   check these values at the first load of the database.
4. COST FACT TO KEEP: before T5 shortens `docs/PLAN.md`, copy its cost facts into `docs/BAKIM.md` under "Costs": Google Cloud billing was recorded on 25.11.2026 as a FREE
   TRIAL with 89 days left, ending about 22.02.2027, after which services stop unless the owner upgrades billing (OWNER ACTION, costs money, the owner decides). Also record
   the 1,000 TL monthly budget alert and that the case-law machine bills while it is on. Put the same sentence at the top of `docs/devir/RAPOR-TELEFON.md` as an open owner item.
5. Do NOT publish and do not set a switch night before: (a) one backup restore rehearsed on real Google by the owner's desktop session, (b) the owner's yes.

## 6. MORE OWNER DECISIONS (26.11 late) — do after section 5; keep it ultra-efficient (few reads, small commits, short reports)
A. THE "HOLD" QUESTIONS ARE DECIDED BY THE OWNER'S DELEGATION ("decide based on facts"). Apply these defaults in code/approvals (tests first), put each in `docs/devir/hesap-onay/HESAP-ONAY-KAYDI.md`
   as "Karar (olgulara göre; avukat sonradan değiştirebilir)", show the alternative as a visible note, and then these items MAY be approved with the note
   "Doğrulayan: Claude Code (yönetici adına) · karar: <short reason>":
   1. Destek / sürekli iş göremezlik discount method: DEFAULT = the Yargıtay method (first year undiscounted, artış and iskonto as typed; Yargıtay 4. HD E.2023/5274 K.2025/15493);
      keep the year-end method selectable and keep "yöntemleri karşılaştır". Life table, rates, SGK mahsup order stay typed inputs (not approvable as a figure set: approve the formula only).
   2. Sigorta limiti: the regulator's text (SEDDK: the 2026 limits apply to all policies in force) wins over the secondary tool; keep the policy-date field and the visible note;
      the kaza başı sakatlanma/ölüm limit has ONE weak source: do NOT put it in the figures file ("ofis girecek"); approve the rest of the calculator only.
   3. Zamanaşımı boundary day (offence day counted as day 1, CGK 2021/38 E., 2023/256 K.): show the EARLIER date as the main "güvenli son gün" and the later date as a note (the safe side for a lawyer
      who must not miss a deadline); same rule for tekerrür's 3/5-year limits. Approve with this note.
   4. Tahliye (TBK 351), the six months counted from the new owner's acquisition date: keep the code's rule (court-practice source) with the visible warning; approve.
   5. İhbar at exactly 1,5 years: keep 6 weeks (literal reading of 4857 m.17) with the existing warning that the Ministry FAQ says 4; approve.
   6. Infaz denetimli serbestlik (offences up to 31.7.2023): keep showing BOTH dates (1 year and the geçici m.10/6 earlier date) with the plain note; approve with note. One-tenth rounding stays with its note.
   7. "65 yaşını bitirmiş": use age ≥ 65 completed years (the earlier, safer date) with a note; approve.
   8. UBGT: add a payroll-type choice: aylık ücretli = +1 day, günlük/saatlik = +2 days; default aylık; approve.
   9. İİK 10-day safe day, arabuluculuk 13.000 floor, peşin harç base, interest-day conventions: keep the current safe-side behaviour (the one that gives the earlier/lower-risk date or the program's documented rule), keep each note; approve.
   Anything else still on HOLD after this: leave pending and list it in the report.
B. Document kinds: the eight built-in kinds are ENOUGH. Drop the "other kinds" item; do not build more kinds.
C. NEW TASK T6 — case-law machine status on the home screen (Bugün): a small, quiet card/chip at the top of Bugün: "İçtihat makinesi: Açık · ücretlendirilir" (green dot) or "Kapalı" (grey dot), read from the existing status
   call (`GET /aktarici/ictihat/makine`, the same state the İçtihat tab uses; poll every 60 s while the page is visible; no new server code). Everyone sees the state and can press "Aç"; only the yönetici sees "Kapat"
   (the relay already enforces this). When it has been open for more than 2 hours show "Açık kalma süresi: N sa" in the same card (compute from the first time this device saw it open, say so is approximate).
   Hide the card for people when the machine is not configured. Tests first; check desktop and 390 px; one file for the card plus one registry line in Bugün.
D. Cleanup scope (T5) also covers, on the owner's later go, the GitHub branches and the owner's laptop folder: you only PREPARE the list (which remote `faz5/*` branches are merged and safe to delete, and the commands) in `docs/devir/RAPOR-TELEFON.md`;
   the owner's desktop session executes them.
E. For the owner's desktop session (not you): set `KCD_OFIS_HESABI=asenadogan@gmail.com` on Cloud Run when deploying; the owner will enter templates, the "ofis girecek" figures, the WhatsApp group and the billing upgrade (before ~22.02.2027) herself.
