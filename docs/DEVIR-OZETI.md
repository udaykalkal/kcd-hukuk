# KCD Hukuk 2.0: handover summary and review request

Written 24 November 2026 for an outside reviewer (Fable). Read this first, then `docs/MIMARI.md` (the architecture, it
wins over everything else), `docs/KARARLAR.md` (decisions), `docs/PLAN.md` (the task list with a note for every slice that
was finished), `docs/spec/*.md` and `docs/sozlesme/*.md` (specs and sheet contracts).

## 1. What this is

A law-office program for a Turkish law firm (KCD): one inlined HTML page (single file, built with Vite) over the office's
existing Google Sheets. **The sheets are the database and stay the database.** There is no office server. Every lawyer's
device reads and writes the same workbooks. The app keeps no copy of the records; the only things on a device are the
pointer to the connection file, the chosen person, preferences, and the waiting list of writes that did not go through.

Hosts, by design (docs/MIMARI.md §1, decision Y-41), chosen per plug, not per page:
1. A **Claude artifact**: Sheets, Drive, Calendar through the Claude connectors, the model through Claude. No hosting, no
   Google sign-in to build.
2. The **local or hosted page**: Google OAuth sign-in (PKCE, no client secret in the repo) for Sheets, Drive, Calendar,
   Gmail drafts; an API key typed by each person for the model.
3. A mix (connectors for Sheets, an API key for the model).
Wrappers for Mac and Windows, an iPhone home-screen install and GitHub Releases updates are planned (P5.5), not built.

The live office sheets are never touched before Phase 4. Everything so far ran on made-up fake offices and copies.

## 2. Architecture in one screen

Layers, enforced by `araclar/katman.mjs` (a layer may import only from layers below it):
`cekirdek → sema → google → gizlilik → veri → alan → oturum → servis → ui`.

- **cekirdek**: pure helpers (money in integer kuruş, Turkish dates, kayıt numbers, error texts, deadline calculator).
- **sema**: the headings and field types of every sheet tab (the contract); heading text may be written only here.
- **google**: the plugs (`SheetsPlug`, `TakvimPlug`, `DrivePlug`, `GmailPlug`, model plug), each with a connector adapter, a
  REST adapter where needed, a fake and a contract test.
- **veri**: the one executor. A command plans; the executor reads, checks every "before" cell, re-reads right before
  writing, writes only touched cells, reads back, and refuses on any difference. Every write goes through it. A row is
  never deleted (removal copies to SİLİNENLER or marks DURUM). Undo is a recorded inverse plan.
- **alan**: pure planners per slice (dosya, müvekkil, durusma, sure, kayit, bugun, gelir, masraf, belge, hukuk, ayar). A
  planner takes the store and an input and returns a plan or a refusal in plain Turkish. No I/O.
- **oturum**: the session. Connects, reads every file into one in-memory store, runs commands, keeps the waiting list for
  offline writes, re-reads after writes, builds the store views the screens need.
- **servis**: services that mix layers (Word/UDF export, Drive save, İçtihat client, calculators' input bridge).
- **ui**: React screens. They call only the session (`useOturum`, `useKomut`, `useSorgu`).

Working rules (AGENTS.md): one branch per task, merged only when `npm run tam` passes; a defect fix starts with a test that
fails; checks have time limits (the full check is about 35 s of a 600 s limit); old repo is read-only reference.

## 3. What is built (all merged on `main`, `npm run tam` green)

Numbers now: 130 test files, 1,450 unit and component tests, 22 browser journeys (webkit + chromium) on a fake office,
single-file build about 810 KB, 84 commits.

**Foundation (Phases 1–2).** Heading binding and schema reading; connection file with BÜROLAR, KLASÖRLER, TABLOLAR, SEKMELER,
TAKVİMLER, NUMARALAR, AYARLAR, EKİP, ETKİN, E-POSTA; the executor with composite-key rows, DURUM removal, year-grid cells;
request budget (48 requests/min shared); waiting list that survives reload; conflict handling; per-device numbering
(`D-0118-k2`).

**Dosya and müvekkil.** Open, edit, status events, close and reopen, büro move, delete with SİLİNENLER, merge of clients,
undo; Dosya and Müvekkil pages.

**Hearings and Calendar.** Add, move, edit, result, cancel; Calendar plug (connector adapter, REST adapter, fake) with
reconciliation; Takvim page.

**Süre (deadlines) and tebligat.** The calculator and 27 rules exist; süre and tebligat commands; the rule confirmation by
the lawyer is still owed.

**Kayıtlar.** Görev, toplantı, not, yazışma, özet, emsal, hata; one activity line (ETKİNLİK) per written command.

**Bugün.** Greeting, tiles, the one inbox, agenda, süreler, görevler.

**Gelir.** Tahsilat, anlaşma and instalment commands (record, edit, delete, plan change), queries (ledger, 12-month totals,
agreements), instalment links. The year grid is NOT written by the program (the pair is entered by hand; the command
answers with the warning `izgara_elle`).

**Masraf.** Ledger commands and queries (balances, statement); every writer refuses on the live 2026 ledger (decision Y-30;
opens only for a copy or when AYARLAR `masrafCanliYaz` is true). The one-time conversion tool's pure parts are done
(analysis, confirmation word, per-tab plan, post-move verification, MUTABAKAT formulas); it is not wired to a screen
because it must run with the owner on a copy.

**Belge.** BELGE KAYITLARI commands (save record, mark sent, correct, delete draft row), list, Drive file-name rules,
paragraph roles, Word (.docx) and UDF export with a checked zip writer, Drive plug (connector + REST + fake), "Drive'a
kaydet" and a Word download in the editor window. PDF is not built. The UDF layout is from memory of the UYAP format and
has not been opened in the UYAP editor.

**Asistan and Gmail.** Privacy gate (`gizlilik/`: what may reach a model, amounts hidden, quote verification, internal
words stopped), Gmail drafts-only plug (it has no send, delete or read method; a test checks its source), model plug.

**Hukuk.** Calculators (AAÜT, arabuluculuk, bilirkişi, gecikme zammı, infaz, asgari ücret, faiz), Resmî tablolar saved in
the connection file with history, the calculators read them.

**Ayarlar.** Settings, team (add, edit, make passive with a successor), büro profile, Drive places, office instruction,
style examples, Denetim list. The connection file is a writable store.

**Screens on the new store.** Mali (Gelir, Anlaşmalar with instalments and "Ödendi", Masraf with balances), Büro ve ekip,
Resmî tablolar, Belgeler list, Denetim, İçtihat.

**İçtihat search service (proof of concept, separate program in `hizmet/ictihat/`).** Replaces the removed Soorgla
(decision Y-09). One Python file (needs `pyarrow`), README, Dockerfile, 14 tests. It indexes the open dataset
`mrfg/turkish-court-decisions` (11,045,085 decisions, 31.5 billion characters, 5.5 GB Parquet, CC0, identifiers masked).
Per-source packs the app can start and remove; Turkish-folded keyword search (BM25, rough suffix roots, exact phrases,
court and year filters); token-protected HTTP API; `--herkese` shares it on a network. Measured on 143,000 real decisions
(about 1 billion characters): index with phrase support is 37% of the raw character count, search 2–6 ms; a pack on disk
is 3.7–6.7 times its download size. Whole-corpus size (about 20–30 GB), build time and search speed are extrapolated, not
measured. The app has the client, a fake, and the Hukuk › İçtihat tab (connect, choose sources to download, progress,
search, open a decision). Checked once end to end against the real service. Not built: an MCP wrapper for use inside
Claude, a real Turkish stemmer, a one-click installer.

## 4. Known weak points and unproven things

- **Never run against live Google.** The connector tool names and answer shapes (Sheets, Drive, Calendar, Gmail) are read
  defensively and unproven; the Gmail connector's draft tool name is a guess. The "0b probe" is owed.
- **The Google sign-in for the local/hosted page is not built** (needs an OAuth client). Without it the non-Claude host
  cannot reach Sheets.
- The year grid, PDF export, reading document text for Asistan, the DENEME test records, the Gmail morning and reminder
  drafts, Gündem and İçtihat inside Claude, Phase 4 (device tests, parity, completeness audit) and Phase 5 are open.
- The 27 deadline rules need the lawyer's confirmation; the second-device test is owed.
- Quota: about 10 Sheets requests per command, so roughly 4–5 commands a minute per shared budget; batching writes in the
  plug would cut it.
- Passwords in `KCD HESAPLAR` are plaintext in a sheet (Y-27): the profile selector is not authentication.
- Defects found and fixed late: a refused re-read after a write could leave the store half old (now all-or-nothing with a
  bounded retry); one browser journey raced the page's own auto-write (journey fixed). One commit was merged while the
  check was failing and fixed in the next.

## 5. Questions for the reviewer

The owner keeps **Google Sheets as the database** and wants the most sustainable way to build and deploy this. Please
review the code and docs and answer:

1. **Deployment.** Given the three hosts above, what is the most sustainable path for a small office (a handful of
   lawyers, mixed Mac, Windows, iPhone) and one maintainer? Static hosting of the single file (Cloudflare Pages, GitHub
   Pages) plus Google OAuth, versus only a Claude artifact, versus a thin server with a service account. Weigh Google's
   OAuth consent and verification limits (sensitive and restricted scopes, the 7-day token expiry for unverified apps on
   consumer accounts, "Internal" apps on Workspace), update delivery, and what happens when a connector changes.
2. **Sheets as the database.** Is the executor design (check "before" cells, re-read, write, read back, per-device
   numbering, SİLİNENLER, waiting list) sound at this scale? What breaks first (quota, concurrent edits, tab size, the
   formulas the office keeps in the same files)? Which guard is missing before the first real run?
3. **Maintainability.** The layer rules, the plan/executor split and the spec-per-slice discipline: what would you
   simplify or remove so one person can keep it alive for years? Anything over-engineered?
4. **Security and privacy.** Client names and amounts never go to a model; the Gmail plug can only make drafts; API keys
   live on the device. Review the privacy gate and the key handling, and the İçtihat service's token and `--herkese` mode.
5. **İçtihat.** Is a self-hosted keyword index (SQLite FTS5, about 12–30 GB on a small server) the right size of solution
   for the Soorgla replacement, or is there a better and cheaper structure (hosted copy, embeddings only for reranking, a
   different engine)? How should it be packaged for colleagues and exposed to Claude (MCP)?
6. **Order of work.** Given the owner-side blockers (connector probe, OAuth client, second-device test, rule
   confirmation), what is the shortest safe path to a first live run on a copy of the sheets, and then to the real ones?

## 6. How to run and check

```bash
npm install            # once
npm run tam            # types, layer rules, 1,450 tests, build, size check, fake build, 22 browser journeys
npm run sahte          # build the fake-office page into dist-sahte/
npx vite preview --outDir dist-sahte   # click through it with a made-up office (connection file id baglantiDosyasiId000001)
cd hizmet/ictihat && python3 -m venv venv && venv/bin/pip install pyarrow && venv/bin/python -m unittest test_ictihat
```

Nothing is on GitHub: the repository has no remote. The owner will create two repositories (private app, public links)
and says when to push.
