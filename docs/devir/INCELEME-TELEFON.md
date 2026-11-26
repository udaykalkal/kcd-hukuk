# Review of the product (phone session, 26.11.2026)

Asked by the owner: an unbiased review, own work included; each finding with a solution and its benefit.
Read: code only, at commit `a32e3f4` (plus `DEVIR-TELEFON.md`; one search of `VERITABANI.md`). Nothing below is fixed unless it says so.

## A. Before switch night

| # | Finding (evidence) | Solution | Benefit |
|---|---|---|---|
| 1 | The real environment cannot be used. Page is fixed to `deneme` (`src/google/sheetsDb.ts`); the relay reads the team from `KCD_DB_ORTAM`; `dbCanli` has no environment variable and the host's settings file lives in `/tmp`, so `canli` is always refused. Setting only `KCD_DB_ORTAM=canli` would split team and data. | One relay setting for the environment plus one to open `canli`; the page takes the name from `/aktarici/durum`. | The switch is one setting; trial and real data cannot mix. |
| 2 | **Backup and restore built (T3), tested on stand-ins only.** Still open: before-values in history, a real rehearsal. Found: today no backup runs by itself, there is no restore, and the history line keeps no old values (`tabloDeposu.mjs`). Task 3 plans a daily backup and a restore. | Build them (T3); also keep before-values in history; a restore must not lower the record-number counters; rehearse one restore. Consider starting the daily backup for any signed-in member (spec says yönetici). Firestore point-in-time recovery is billable: owner decides. | A wrong overwrite can be undone. |
| 3 | Rolling back to the previous version after the switch shows the old sheets: everything entered since is missing there. | Decide: roll back only before anyone types; later, fix forward. Or build an export back. | No silent loss. |
| 4 | **Fixed (T2).** Branch was half-way: the relay still reads team, folder roots and calendars from the sheets while the page writes the database. | Task 2 (in progress). Do not publish before it ends. | One source of truth. |

## B. Security and data

| # | Finding | Solution | Benefit |
|---|---|---|---|
| 5 | **Fixed (26.11, test first).** **Proven by a script:** if Secret Manager answers one read with an error while someone saves an AI key, the store is rewritten with only that key and the older secret version is destroyed (`gizliKasa.oku` returns null, `anahtarDeposu.hepsi` treats it as empty). | A failed read throws; never write after it; test. Small. | Keys cannot vanish. |
| 6 | "Sign out everywhere" and ended sessions are kept in `/tmp`, so a restart or publish forgets them (a removed member is still blocked by the team list). | Keep them in the database. | A lost device stays signed out. |
| 7 | The code needs exactly one server instance (comment above the write lock; sign-in state is in memory), but the publish command does not set it. | Add `--max-instances 1` to the deploy step, or check the setting in the cloud. | No random sign-in failures or lock gaps. |
| 8 | Any signed-in member can read and overwrite every record, fees included, and rename tabs outside the settings workbook (`db/tablo/*`). Deleting is blocked. The old pass-through also used the office account. | Decide roles; enforce on the server (structure changes: yönetici; fees: named people). | Smaller damage from a mistake or a stolen session. |
| 9 | Names and free text such as addresses go to the AI provider as they are; IBAN, ID/tax numbers, phones, e-mail, cards are masked (`gizlilik/maske.ts`, by design). | Lawyer's KVKK decision; state it in the privacy text; optionally mask names. | Known, defensible data flow. |
| 10 | **Fixed (T2/T3), lawyer approval open.** The server's privacy page still says records live in Google Sheets and the program keeps no copy. | Rewrite (T2/T4). | True statement. |

## C. Legal content

| # | Finding | Solution | Benefit |
|---|---|---|---|
| 11 | All 33 deadline rules are `avukatOnayi: "hayir"` (screen warns). | One lawyer review, mark approved. | Warnings disappear only where earned. |
| 12 | From the code: a period ending 30–31 August on a closed day moves into September and gets no judicial-recess extension and no "disputed" warning (20 July has one). The date shown is the earlier, safer one. | Lawyer decides; add warning and test. | No surprise either way. |
| 13 | 43 official figures end on 31.12.2026 (T1 report). | Enter 2027 figures before 1 January. | Calculators keep working. |

## D. My own work in this session

| # | Finding | Solution | Benefit |
|---|---|---|---|
| 14 | `npm run tam` has not exited 0 here (120 s limit); steps were run one by one, journeys on Chromium only (no WebKit = iPhone engine). | A GitHub check run on this branch, or the laptop. | Real proof. |
| 15 | `araclar/ice-aktar.mjs` has never run against real Google; the file list is given by hand; the token method is untested. | Rehearse on copies. | No surprise on switch night. |
| 16 | Test files for removed features were deleted (oauth, plug, sheets.rest, request budget, data-source panel). | Reviewer confirms nothing still-needed went with them. | Coverage is known. |
| 17 | The page no longer slows its own requests; the server stops all writes after 18,000 a day (resets 03:00 Istanbul). | Show today's count and warn at 80 % (T3 data card). | No unexplained "cannot save". |
| 18 | **Partly done (T3).** Technical words ("tablo") remain in the yönetici's tools. | T3. | Plain Turkish. |
| 19 | I reviewed my own changes myself. | A separate reviewer if wanted (uses more allowance). | Fresh eyes. |

## E. Speed and cost (measured or read in code; nothing changed)

Built page: 2.13 MB; as served 610 KB (brotli 9). The start-up read is already compressed and repeat visits get "not changed".

| # | Finding (evidence) | Solution | Benefit | Effort / risk |
|---|---|---|---|---|
| O1 | Only the start-up read is compressed (`aktarici.mjs`, route `db/tablo/ofis`). Reads, read-backs and other answers travel uncompressed. | Compress every large JSON answer, without blocking the server (async zlib). | Much less mobile data, faster saves (ratio not measured). | Small / low. Do first. |
| O2 | After a cold start, requests that arrive together each load the whole database (`tabloDeposu.yukle` does not share a load in progress); the two collections load one after the other. | Share one load; load both together after reading the counter. | Faster first screen, fewer database reads. | Small / low. |
| O3 | One save can take: read tabs, guard read, write, then a read-back of the whole tabs (`yurutucu.ts`), although the server re-checks the guard itself. | Server answers the write with the written cells; send the guard with the write. | Up to half the requests per save. | Medium / touches data safety: after switch night, tests first. |
| O4 | One counter for the whole database: any write by anyone makes every device download its data again. | One counter per workbook. | Unchanged data is answered "not changed". | Medium / medium. |
| O5 | Page is compressed on the server at level 9; level 11 gives 569 KB (takes 2.7 s, so do it at build time). | Precompress in the build. | 41 KB (7 %) less per download. | Small / low. |
| O6 | Staff photos are built into the page (74 KB as text). | Keep photos with the profile in the database (fits T3 "photo change"). | Smaller page; a new photo needs no publish. | Small–medium / low. |
| O7 | Start-up asks twice in a row (settings, then the rest). | The server returns both in one answer. | One round trip less. | Small–medium / low. |
| O8 | The publish command sets no minimum instance, so unless set in the cloud the first visitor waits for a start. | One warm instance. | No first-visit wait. | **Billable: owner decides.** Not switched on. |

Not worth it now: splitting the single-file page (changes the design); React is the largest library and expected. Test run: 313 s on this 2-core machine (71 % test bodies); the cloud check already splits it in six.

## Checked, no finding
`npm audit` 0 (both packages) · security headers and page policy present · sessions signed, 2 h idle / 12 h total · document routes limited to bound folders · no delete path in the database · document HTML escaped · holiday list covers 2025–2030.

## Not reviewed
Calculator arithmetic, screen speed on a real phone, screens by eye, İçtihat server, iPhone, live cloud settings, `docs/` other than named above.
