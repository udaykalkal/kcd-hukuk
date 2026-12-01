# Maintenance

For the person who keeps the program running. Google Cloud project `kcd-hukuk-515707`, Cloud Run service `kcd-hukuk`,
region Belgium (`europe-west1`). Drive and Calendar are Google services of the office account; their location is not
set by us.

**Nothing is published, deleted or switched on without the owner's word.**

## 1. The parts

| Part | Where |
|---|---|
| Page and service | Cloud Run `kcd-hukuk` (built from the repository's `Dockerfile`) |
| Office records | Firestore `(default)` database |
| Secrets | Secret Manager |
| Documents and backups | the office Google account's Drive |
| Calendar entries | Google Calendar |
| Case-law search | Compute Engine machine `kcd-ictihat`, zone `europe-west1-b` |

**Exactly one instance.** The service must run with at most one instance (`--max-instances 1`): the locks that keep
writes, numbers and backups in order live in its memory. The publish commands do not set this; check it after any
change to the service:

```bash
gcloud run services describe kcd-hukuk --region europe-west1 --project kcd-hukuk-515707
```

## 2. Publishing

**Uploading never publishes.** `.github/workflows/yayin.yml` starts only by hand: on GitHub open **Actions** ›
**Denetle ve yayınla** › **Run workflow**, branch `main`. It runs all checks and then deploys; a failed check publishes
nothing. The workflow may be switched off on GitHub (it was, on 27.11.2026): switch it on first with
`gh workflow enable yayin.yml`.

The run deploys the new version with no traffic (tag `aday`), checks it at its own address, moves traffic to it, checks
again and goes back to the previous version by itself if that check fails; then it tags the commit
`yayin-<date>-<revision>`.

**The owner does not do this on GitHub:** after their yes in chat, the assistant switches the workflow on, runs
`gh workflow run yayin.yml --ref main`, watches the run to its end, reports it, and switches the workflow off again. One
yes covers one publish.

By hand, from a checkout of `main`, with `gcloud` signed in:

```bash
npm run yayinla        # npm run tam, the service tests, gcloud run deploy, traffic to the newest version
```

After publishing: open the address, sign in, and walk Bugün, one dosya, Takvim, Mali, Belgeler and Ayarlar.
`/aktarici/durum` must answer with `"aktarici": true`.

**A new relay file must be copied by the `Dockerfile`.** The image copies the relay's files one by one (`hizmet/aktarici/*.mjs`,
about thirty lines); a module that is not listed is missing in production. `hizmet/aktarici/dockerfile.test.mjs` fails when a module
the relay imports is not copied. The modules and what each holds: `docs/MIMARI.md` §1.

`npm run tam` has a 10-minute limit and needs both browsers (`npx playwright install chromium webkit`). It also runs the
relay tests (`node --test hizmet/aktarici/*.test.mjs`, alone as `npm run sunucu-test`), so one exit code covers the page and
the server. The Python tests of the case-law service (`hizmet/ictihat`) are not part of `tam`: the GitHub workflow runs them
in its own step (`arama`), which must pass before the build.

## 3. Rolling back

```bash
gcloud run revisions list --service kcd-hukuk --region europe-west1 --project kcd-hukuk-515707
gcloud run services update-traffic kcd-hukuk --to-revisions=REVISION=100 \
  --region europe-west1 --project kcd-hukuk-515707
```

Write down the revision that is live before every publish. The next publish moves traffic to the newest version again.

**Careful at the move to the database.** Revision `kcd-hukuk-00107` and older still work with the old spreadsheets.
Going back to one of them after the office has started working on the database means that what was entered since is
not in the spreadsheets. Decide this with the owner, not alone.

A rollback changes the program only. Data is brought back with a restore (§4).

## 4. Backups and restore

**What a backup is.** One ZIP in the office's backup folder in Drive, named `KCD Yedek 2026-11-26.zip`. Inside: one
JSON file per table and a note file (date, program version, rows per table, a checksum per table); when team photo
records exist (none are written yet, `docs/MIMARI.md` §8) it also holds one `fotolar/<id>.json` per photo. It holds client
data. It holds **no** model keys and no old password tab.

**Where it goes.** The folder is the writable `yedekler` row of the office's folder settings (KLASÖRLER). With no
folder bound there is no backup.

**When.** The first yönetici who opens the program on an Istanbul day starts the daily one. There is no scheduler: a
day without a yönetici has no automatic backup. Anyone listed as yönetici can also press **Şimdi yedekle**.

**Upload and restore.** A backup goes up to Drive as a resumable upload (the details first, then the bytes), a new file each
time. A restore first saves what is in the database as a safety backup. If that cannot be made (`yedek_once_alinamadi`), the
restore stops; only when that copy was too big, the administrator is asked once whether to go on without it.

**Proof.** A backup counts only after it was read back from Drive, opened and compared with the database. Settings
show *doğrulandı*, *başarısız* or *doğrulanamadı*. Act on the last two the same day.

**Size limit.** A backup over 5 MB is refused with a message; it is never cut. If this appears, the upload has to be
changed in `hizmet/aktarici/yedek.mjs` before backups work again.

**Keeping.** All backups of the last 30 days, then one a month for a year. The program only **lists** the others as
surplus; a person removes them in Drive.

**Monthly download.** Drive and the program sit on the same Google account. Once a month a yönetici downloads a backup
(Yedekler › İndir) and keeps it somewhere safe. Settings remind after 31 days.

### Restore

1. Tell everyone to stop working.
2. Ayarlar › Veri ve bakım › Yedekleme › Yedekler › **Geri yükle**, and type the day the window shows.
3. The program switches maintenance on, saves the present state as its own backup, writes the chosen one, compares,
   and switches maintenance off.
4. Today's sign-in list, folders and calendars are kept. Record-number counters never go down.

A backup taken **before a calendar switch** (§8) brings back records without their “no calendar entry” mark while the
new calendars stay bound: the next save or **Takvimi yeniden eşitle** would add dates that were typed by hand. After
such a restore open **Takvimleri değiştir** before anyone works, keep the choices, and leave those dates unticked.

If it stops **before** writing, nothing changed. If it stops **half way**, maintenance stays on: run the restore again.
Use **Yine de bitir** only if you have checked the data yourself. The state from just before is the file whose name ends
in `geri yükleme öncesi`.

A restore writes many records and counts against the day's write ceiling (§7). It is refused before it starts if
there is not enough room.

### Restore into an empty database

1. Set `KCD_YEDEK_KLASORU` to the Drive id of the backup folder (used only while the database holds no settings).
2. `KCD_BAGLANTI` must name the same settings file as before.
3. Sign in as a yönetici (nobody else can while the team list is empty), then restore.

### Rehearsal

**A restore has so far only been tested with made-up data and stand-ins for Google.** Before the office relies on it,
take a backup on the real setup, restore that same backup, and check the row counts and a few records. Repeat once a
year and after any change to the backup code.

## 5. Maintenance switch

Ayarlar › Veri ve bakım › Bakım. While on, the page's table writes, document saves and calendar writes are refused,
and a strip at the top says **Bakım**. Reading works.

## 6. The case-law machine

- Switched by hand from the app. **Aç** can be pressed by any member (a few times in ten minutes); **Kapat** only by a
  yönetici.
- **It bills while it is on.** It does not switch itself off; the old sleep timer is deliberately disabled. Make closing
  it somebody's daily habit. Its disk bills even while it is off.
- The service never deletes or resets the machine.
- Sources and updates: Ayarlar › Asistan ve İçtihat (yönetici). Installation notes: `hizmet/ictihat/README.md` and
  `hizmet/ictihat/KURULUM.md`.

## 7. Limits

| Limit | Value |
|---|---|
| Database writes per day (the program's own ceiling) | 18,000; the count starts again at 00:00 UTC (03:00 Istanbul) |
| Sign-in session | at most 12 hours; ends after 2 idle hours |
| Backup size | 5 MB |
| Model questions | limited per person per minute and per day (`hizmet/aktarici/koruma.mjs`) |

## 8. Settings and secrets

Environment of the Cloud Run service:

| Name | What |
|---|---|
| `KCD_ADRES` | the public https address; set on every publish |
| `KCD_YONETICILER` | e-mails of the yöneticiler, comma separated |
| `KCD_OFIS_HESABI` | the office Google account whose approval is accepted |
| `KCD_BAGLANTI` | id of the office settings file inside the database |
| `KCD_DB_ORTAM` | the database folder the program works in; set to `canli` on every publish, the same name the page uses (`src/google/ortamAdi.ts`); any other value makes the server refuse the page |
| `KCD_DB_CANLI` | `1` on every publish; without it the server keeps the folder `canli` shut |
| `KCD_TABLOLAR` | if set, the only table files the service will read or write (ids, comma separated), plus the new-year expense ledgers the service opened itself (`tabloDurum/acilan`); not changed per year |
| `KCD_YEDEK_KLASORU` | backup folder, only for an empty database |
| `KCD_OFIS_ALANLARI` | e-mail domains treated as the office's own in calendar entries |
| `KCD_ISTEMCI_ID`, `KCD_ISTEMCI_SIRRI` | the Google sign-in client |
| `KCD_OTURUM_SIRRI` | signs the session cookie |
| `KCD_OTURUM_ONCESI` | sessions begun before this time (milliseconds) are ended |
| `KCD_OFIS_GIZLISI` | name of the secret that holds the office approval |
| `KCD_ANAHTAR_GIZLISI` | name of the secret that holds the model keys |
| `KCD_ICTIHAT_ADRES`, `KCD_ICTIHAT_ANAHTARI` | address and access key of the search service |
| `KCD_ICTIHAT_VM` | `projects/<p>/zones/<z>/instances/<name>`: the machine the switch works on |

- Secret values are never written into the repository, a message or a screenshot.
- Model keys go in through Ayarlar and never come back to a browser (only the last four characters are shown).
- If the key store cannot be read, the program refuses to save a key rather than write over the others.
- The office approval asks Google for Drive and calendar-event access only. An approval given earlier still carries
  the old spreadsheet permission until a yönetici approves again.

**Adding a field has no screen.** The layout tool was removed on 28.11.2026: a change that needs a new column or section
in the database brings its own step.

**Folders have no screen.** Apart from the template folder, the folder bindings (KLASÖRLER, including the backup
folder) cannot be changed from the program, and the service refuses such a write. They arrive with the first load. Check
them before that day; changing them later needs a maintainer step that has no tool yet.

**Calendars: Ayarlar › Ofis › Takvim › Takvimleri değiştir (yönetici only).**

- The screen chooses, for each office row of TAKVİMLER, one of the calendars **already in that tab**, and whether the
  program writes there. The service lets a yönetici write only the TAKVİM ID and YAZMA cells of existing rows; a new id
  must be empty or already in the tab. A calendar that is in no row any more cannot be chosen again from the screen, and
  a calendar that was never bound still needs a maintainer step that has no tool yet.
- Rows of no office (ASIL) that attach a calendar read-only are emptied when that calendar is chosen for an office.
- Order after the confirmation: every record left unticked is marked “no calendar entry”; only when all are written is
  TAKVİMLER changed, in one write; the office is read again; the calendars are made equal. A failed step stops the rest
  and the window says how far it got. Nothing deletes a calendar.
- Do it when nobody else is working, and ask everyone to reload the page afterwards: an open page keeps the old
  calendars until it is reloaded. Do not press **Takvimi yeniden eşitle** on a second device while the switch runs.
- An unticked record that is later moved or cancelled changes nothing in the calendar: the hand entry is moved by hand.
  A new hearing day opened while entering a result is a new record and gets its own entry.

**A setting without a screen.** Writing into the live masraf ledger stays off until the office settings key
`masrafCanliYaz` is `true`. The owner decides when.

## 9. First load (once)

The database was loaded once (26.11.2026) from the cleaned office tables with a one-time import tool that is kept in git history
(`araclar/ice-aktar.mjs`, removed from the tree). After any big change: check counts and money totals, check the folder and
calendar bindings, take a backup and rehearse a restore.

## 9a. The folder `canli` (moved once, 28.11.2026)

The records used to be in `ortam/deneme`. Firestore can not rename a folder, so with Bakım on they were copied into
`ortam/canli` (`tablo`, `tabloDosya`, `gecmis`, `tabloDurum`), read back and compared; then the program was pointed at
`canli`. The copy step is in git history (`hizmet/aktarici/tasima.mjs`, removed from the tree). Nothing was removed by the
program. A page left open from before is told to reload.

## 9b. The clean-up before production use (done once, 28.11.2026)

With Bakım on, `canli` was emptied by hand in Google Cloud and written again from `deneme` by a one-time page: without 45
agreed test records, with the 218 finished hearings moved into DURUŞMALAR, without the old client and helper expense pages,
the monthly income tables, the unused older files and two empty calendar lines, and with plain file names. It was read back
and compared, and checked row by row. `deneme` was then deleted by hand (owner's yes). The tool is in git history
(`hizmet/aktarici/temizlik.mjs`, removed from the tree).

## 9c. The program's Drive folders

Backups, templates, UYAP incoming and work without a file each live in a folder inside the program's own folder (KCDAI).
If one is moved to the trash or removed, a yönetici opens `/aktarici/klasorler`, which shows how each stands, and pastes the
link of the replacement folder. Backups are refused while their folder is in the trash or gone. Emptying the Drive trash
destroys whatever is in it, backups included.

## 10. People

- Add or remove a person in Ayarlar › Ofis › Ekip. A removed or passive person is signed out within about a minute.
- A yönetici is added or removed only in `KCD_YONETICILER`.

## 11. Monthly cost

No measured figure is recorded here yet. Once a month read the Google Cloud billing report and write it down.

| Item | How it is charged |
|---|---|
| Case-law machine | while on, plus its disk always; expected to be the largest item |
| Cloud Run | per use; sleeps when nobody works |
| Firestore | free daily allowance; the write ceiling above stays inside the free writes |
| Secret Manager, Cloud Build, stored images | small, per use and storage |
| Model use | billed by each model provider to the owner of the key |

Also check that the billing account is active and has a budget alert.

## 12. Support

A support message in the WhatsApp group must contain: **the screen**, **the time**, and **a screenshot without client
names**. Add what was pressed if known.

For the maintainer: the service writes one JSON line per sign-in, refusal and administrator action to Cloud Logging
(field `olay`).

## 13. Yearly

- **Calendar of known dates.** The reminder rules are in `src/ui/ekranlar/hukuk/yenilemeNotu.ts`; the figures themselves are entered in
  Hukuk › Resmî tablolar and each needs a person's approval (Onayla).
  - **1 January** (the program reminds from 15 January with "{year} tarifesi henüz girilmedi"): the yearly tables: Yasal faiz,
    TTK 1530 faizi, Gecikme zammı, the two Gelir vergisi tarifesi tables (ücret, ücret dışı), the court-fee and enforcement-fee
    tables (`harclar`, `icra-harclari`). The two half-yearly tables, **Asgari ücret** and **Kıdem tazminatı tavanı**, also get their January figure.
  - **1 July** (reminder from 15 July with "Temmuz {year} değeri henüz girilmedi"): the new Asgari ücret and Kıdem tazminatı tavanı figures.
  - **Autumn**: the tariffs that are renewed in the autumn: AAÜT, Arabuluculuk ücret tarifesi, Bilirkişi ücreti, the witness fee and
    the expense advance. They have no calendar date: each is judged by its own end date, and the program says "Tarife {date}
    günü bitti; yenisi henüz girilmedi" once that day has passed.
  - **About 22.02.2027**: the Google Cloud free trial ends (`docs/PLAN.md` says before about 22.02.2027; the owner upgrades billing
    before it, and checks the exact day in the billing console).
  - **Restore rehearsal**: every three months (next bullet) and after any change to the backup code (§4, Rehearsal).
- **Every three months, a restore rehearsal.** (1) In Ayarlar > Yedek download the newest backup and see that it opens. (2) In a
  trial folder restore that backup with "Geri yükle". (3) Check that the row counts equal the
  note in the backup and that a few records really open. (4) Write down the date and the result. There is no trial folder
  today (`deneme` was deleted on 28.11.2026, §9b): step 1 can always be done; steps 2 and 3 need a trial folder made first,
  on the owner's word. Never rehearse on `canli` without the owner's word: a restore replaces today's records.
- **The new year's expense ledger opens by itself** on the first expense of that year; nobody has to do anything in December. The
  page asks the relay (`POST /aktarici/db/tablo/masraf-defteri-ac`, any signed-in member, only the relay clock's Istanbul year or the
  year before or after), which makes ONE empty workbook named `<year>-MASRAF DEFTERİ` with the newest ledger's tabs and headings,
  adds its rows to the office settings file (TABLOLAR role `masraf:<year>`, SEKMELER) and notes its id in the database
  (`tabloDurum/acilan`, `docs/VERITABANI.md`) so `KCD_TABLOLAR` need not change per year. The lawyer sees "{yıl} masraf defteri
  açıldı; masraf kaydedildi." once. A mistyped year (2207) is refused ("Masrafın tarihini kontrol edin…"); with no connection the
  expense is not saved and not put into another year's ledger. The ledger opened this way is writable at once; the `masrafCanliYaz`
  switch keeps guarding the ledgers that existed before. The backup and the restore include it. If something stops halfway
  (workbook made, not registered) the next expense registers that same workbook, never a second one; nothing is deleted. Expenses
  of the old year still show and can still be edited, corrected and removed in their own ledger. Payments (tahsilat) and
  instalments need no new tab: they go to the flat KCD Tahsilatlar and TAKSİTLER tabs for every year.
- Refresh the pinned server image and the packages (see the note in `Dockerfile`), then run all checks.
