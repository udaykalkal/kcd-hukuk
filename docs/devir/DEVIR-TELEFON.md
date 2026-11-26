# DEVIR for a phone / cloud Claude session (written 26.11.2026 late, owner leaving; read ALL of this first)

You continue KCD Hukuk 2.0 (law-office program: one inlined React page + a Node relay on Cloud Run over the office's Google Sheets,
moving to a database). Work ONLY in this repository (`kcd-hukuk` on GitHub). Never use any old KCD folder.
Read in this order: `CLAUDE.md` → `AGENTS.md` → this file → `docs/RELEASE-PLAN.md` → `docs/PLAN.md` (top 60 lines).

## 0. The owner's rules (non-negotiable)
1. NEVER push `main`. NEVER deploy (`npm run yayinla`, `gcloud run deploy`, traffic changes). Publishing is done only by the owner's
   desktop session after the owner says "publish". You only push BRANCHES `faz5/*`.
2. The program NEVER deletes a Drive file (safety guard `silmeIstegiMi`; do not weaken). Nothing that can produce a bill is switched on.
3. Tests first (see the test fail, then fix). A task is done only when `npm run tam` exits 0 (exit code, not filtered output); if only
   load timeouts fail, rerun the failing files alone and say so. Never weaken or delete a test to pass.
4. Real office data is never touched from a coding session: fakes only (`src/oturum/sahteOturum.ts`, `sahteOfis.ts`).
5. Be token-efficient: one task at a time, read by search and line range, short reports. Commit early and often; push the branch after
   every commit (the weekly limit can end a session without warning, so unpushed work is lost).
6. Plain, short English for the owner (non-technical lawyers). Say plainly what was NOT checked.

## 1. State on 26.11.2026 late
- LIVE = Cloud Run revision `kcd-hukuk-00107-rsg` (code of `faz5/entegrasyon` at commit 05c00d5/118e44f). Rollback: `gcloud run services
  update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions kcd-hukuk-00105-dwd=100` (desktop session only).
- Everything is in Belgium (europe-west1): Cloud Run, case-law VM `kcd-ictihat` (europe-west1-b, internal 10.132.0.2), secrets `*-be`.
- Integration branch: `faz5/entegrasyon` (all merged work, `npm run tam` was exit 0: 4,832 tests, 30 journeys). Branch for task T1:
  `faz5/toplu-ice-aktar` (unmerged, pushed).
- What is live: security hardening (relay + page), team avatars, Excel export, calculator fixes, clean-start date, Hukuki gündem links,
  office approvals list (empty: nothing approved yet), time-of-day greeting, template-folder picker (mapped to the empty folder
  "KCD Hukuk şablonları"), eight document kinds, İçtihat On/Off switch, editor redesign.

## 2. What YOU can and cannot do
CAN (repo only): code, tests, docs, branches `faz5/*`, `npm run tam`/`kontrol` (needs `npm ci` first; browser journeys need Playwright
browsers installed by the repo's own setup: see `docs/devir/BULUT-DEVIR.md`), reading GitHub.
CANNOT: `gcloud`/Google Cloud (no credentials: do NOT ask for or accept a service-account key), sign in to the live app, Drive/Sheets,
deploy. Tasks needing those are in section 5 and belong to the owner's DESKTOP session (controlled from the phone by Remote Control).

## 3. TASK QUEUE for you, strictly in this order, one at a time
### T1 — Finish the bulk-import tool (branch `faz5/toplu-ice-aktar`, WIP commit 065d951; was ~95 % done)
Already built there: `src/servis/topluIceAktar.ts` (+ test), `src/ui/ekranlar/ayarlar/TopluIceAktar.tsx` (+ test, registry line in
`GrupSayfalari.tsx`), `src/alan/ayar/komut.ts`/`oturum/komutlar.ts` (command), `ofisOnay.ts`, `tablolar.ts`, css, and the DATA FILES
`docs/devir/hesap-onay/rakamlar.json`, `onaylar.json`, `HESAP-ONAY-KAYDI.md`. NOT done: the full check was never run.
DO: `git checkout faz5/toplu-ice-aktar && git merge faz5/entegrasyon` (resolve; keep both sides in docs), `npm ci`, `npm run tam`, fix
failures. Then REVIEW the data files critically (the owner will paste them into the live app, so a wrong number goes into the
office's legal tables): for every figure in `rakamlar.json` re-check against its report in `docs/devir/hesap-onay/<group>.md` part B
(value, unit as the app field expects, validity dates, confidence HIGH/MEDIUM only; units: rates in percent: binde 9,48 → 0,948;
Rekabet payı onbinde 4 → 0,04; gelir vergisi has TWO tariffs: ücret 3rd limit 1.500.000, ücret dışı 1.000.000); for every approval in
`onaylar.json` check that its verdict in the report was APPROVE, or HOLD only because of a code defect since fixed with tests, and that
NONE needs a lawyer's decision. Never approve (leave pending, exact question in the .md): destek and sürekli iş göremezlik method,
sigorta limiti, zamanaşımı boundary day, tahliye six-month start, ihbar at exactly 1,5 years, 65/66 age, infaz denetimli serbestlik
question, UBGT +1/+2. Report: counts of figures/approvals, anything dropped and why. Do not merge to main.
### T2 — Database-only code (branch `faz5/surum`, cut from `faz5/entegrasyon` AFTER T1 is merged into it by the owner's desktop session; until then wait or do T4)
Owner decision: the release must be database-only; the Sheets reading code is removed from the shipped product (rollback = previous
revision). Spec: `docs/RELEASE-PLAN.md` (intro, G1, decision 2), `docs/VERITABANI.md`, `docs/MIMARI.md`, `docs/devir/AYARLAR-VERITABANI.md`.
DO: remove the Sheets source (the Sheets plug, connection-file reader `src/oturum/baglanti.ts` and writers, `sablonEsleme.ts` → a
database row write, Sheets quota logic, the Sheets passthrough routes in the relay, "kaynak" switch, "Tablolara bağlan" flow); keep the
one-time IMPORT tool in `araclar/` (reads real sheets to load the clean database; it never ships in the page). Keep the database store
(`hizmet/aktarici/tabloDeposu.mjs`, `veritabani.mjs`) and make it the only source; the fake office must run on the fake database.
Acceptance: `npm run tam` exit 0; `dist/index.html` has no "Sheets"/"spreadsheets" API strings except link text; the relay tests pass;
docs updated. Work in small commits; push after each.
### T3 — Database-only Settings (same branch `faz5/surum`, after T2)
Spec: `docs/devir/AYARLAR-VERITABANI.md` (four groups Ben / Ofis / Asistan ve İçtihat / Veri ve bakım; at most 6 cards per page; one
place per setting; Sheets-only cards simply absent) + cards the database needs: data health, last backup with "Şimdi yedekle" (the
daily backup is started by the first signed-in yönetici of each Istanbul day, no Cloud Scheduler: route `POST /aktarici/db/tablo/yedek`,
writer `hizmet/aktarici/yedek.mjs`), restore, a maintenance switch (freeze writes with a "Bakım" banner), the import report, the
clean-start date card, the data-findings list, the Excel export card (already built), Ofis onayları, Toplu içe aktar. Plus
"Ayarlar › Hakkında" (version, date, link to CHANGELOG) and a one-time "Yenilikler" card after a release.
### T4 — Documentation set (can be done any time; branch `faz5/belgeler`)
Spec: `docs/RELEASE-PLAN.md` G4: `README.md`, `docs/URUN.md` (the office), `docs/KULLANIM.md` (one page per daily job for the lawyers;
text only, screenshots are added later by the desktop session), `docs/BAKIM.md` (deploy and rollback, backups and restore, the
case-law machine Aç/Kapat and cost, secrets and regions = all Belgium, monthly cost, what to put in a WhatsApp support message:
screen, time, a screenshot without client names; the support channel is a WhatsApp group), `docs/GIZLILIK.md` (what data goes where,
what reaches a model: the privacy gate masks IBAN/phone/T.C./VKN/e-mail/cards; keys; Belgium hosting), rewrite `docs/MIMARI.md`,
`docs/KARARLAR.md`, `docs/VERITABANI.md` to describe the product as it is. `CHANGELOG.md`: one plain-words entry per publish,
starting at revision kcd-hukuk-00068 with a summary of everything since (read git log and PLAN.md). Do NOT delete the build-time
documents yet (T5 does, with the owner's word).
### T5 — Repository clean-up (branch `faz5/temizlik`; only the repo part; ask the owner before any deletion on GitHub)
Spec: `docs/RELEASE-PLAN.md` G5. Doable: `tsc --noUnusedLocals`, dead code, reduce the `// katman: baslik-degil` escapes, `npm audit`
(was 0 vulnerabilities), secret scan of the whole history (was clean; docs contain GCP project/account identifiers and two personal
e-mail addresses: decide with the owner whether the repository must stay private), remove the build-time material from the tree
(`docs/devir/*` except `hesap-onay/`, `guvenlik/` and this file's replacement, `docs/TESLIM-PLANI.md`, `docs/DEVIR-OZETI.md`, old audits),
shorten `docs/PLAN.md` to an open-items list, rewrite `AGENTS.md`/`CLAUDE.md` short for maintainers (keep the safety rules).
NOT yours: deleting the 28 remote `faz5/*` branches, the 99 local worktrees, GitHub branch protection, Google Cloud: owner's desktop session.

## 4. Report back (do this after EVERY task; the owner brings it to the desktop session for review and publish)
Write/update `docs/devir/RAPOR-TELEFON.md`: per task: branch, last commit, `npm run tam` exit code and test counts, what you did NOT
check, open questions for the owner. Push it. Never claim "done" without the exit code.

## 5. Needs the owner's DESKTOP session (do not attempt; they are listed so nothing is lost)
Merge branches into `faz5/entegrasyon`, full check, test-copy deploy and walk, publish and rollback; pasting `rakamlar.json` and
`onaylar.json` into the live app (Ayarlar › Yönetim › Toplu içe aktar); cloud pass: rotate the case-law VM token (`ictihat-anahtar`
metadata and Secret Manager `kcd-ictihat-anahtari-be`), narrow firewall rule `default-allow-internal` to the Cloud Run range
10.132.0.16/28 and drop ICMP from 0.0.0.0/0, remove `roles/editor` from the default compute service account after a test deploy,
VM deletion protection, trim two extra `secretVersionManager` bindings, set `KCD_OFIS_HESABI` and `KCD_OFIS_ALANLARI`, Data Access audit
logs and alerts (small cost: needs the owner's yes), GitHub branch protection and the Workload Identity condition (repo + main), the
first CI run, removing the extra OAuth redirect URI in the Google console; the clean first load, the staging database, the restore
test, the two-day rehearsal and the switch night.
Owner-only inputs still waiting: the lawyers' answers to the HOLD lists (`docs/devir/hesap-onay/*.md` part C), the real Word templates
in the Drive folder, the 2026 figures marked "ofis girecek", the document kinds still to be named (istinaf, temyiz, vekâletname, feragat,
uzlaşma tutanağı), the rehearsal day, the office Google account address for `KCD_OFIS_HESABI`.

## 6. Where things are (read by search, not whole files)
Calculators `src/alan/hesap/` (+ tests `dogrulama/`), deadlines `src/cekirdek/sure/`, editor `src/ui/ekranlar/belge/`, Agent prompts and guards
`src/alan/belge/agentIstem.ts`, privacy gate `src/gizlilik/`, relay `hizmet/aktarici/` (security notes `docs/devir/GUVENLIK-DENETIMI.md`,
audits `docs/devir/guvenlik/`), case-law service `hizmet/ictihat/ictihat.py`, plan `docs/PLAN.md`, release plan `docs/RELEASE-PLAN.md`,
verification reports `docs/devir/hesap-onay/`, owner's UX review `docs/devir/UX-INCELEME-2026-11-25.md`, Apple samples
`docs/devir/APPLE-ORNEKLER.md`.
