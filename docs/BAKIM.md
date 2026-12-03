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

There is no publish script on the machine (it was removed in 2.22, R-30: it went live at once, with no try-out at the candidate's own address). The workflow is the only way: it builds the new version without traffic at its own address (tag `aday`), checks `/aktarici/durum` and `/aktarici/saglik` (the database is readable: it answers `{"db":true}`, no sign-in, nothing else) there, and only then moves traffic.

**After publishing** (the publisher, in this order):

1. Open the address, sign in, and walk Bugün, one dosya, Takvim, Mali, Belgeler and Ayarlar.
2. `/aktarici/durum` must answer with `"aktarici": true`.
3. **After a publish that touches records or backups** (a change in how records are stored, in `yedek.mjs`, `drive.mjs` or `koruma.mjs`, or in the backup card; always after a patch like 2.19.2):
   sign in as an administrator, press **Ayarlar › Veri ve bakım › Yedekleme › Şimdi yedekle** and read the card. It must end in *doğrulandı*. If it says
   *başarısız* or *doğrulanamadı*, read the sentence and the grey "Ayrıntı:" line under it (the step, the code and, when Google answered, its status), copy both to
   support (§12), and do not call the publish done; the cases are in §4, "When a backup fails". A card that says *tek parça yolla alındı* in the detail line is a good backup
   that took the fallback route (§4): note it, it is not an error.

**A new relay file must be copied by the `Dockerfile`.** The image copies the relay's files one by one (`hizmet/aktarici/*.mjs`,
one line each); a module that is not listed is missing in production. `hizmet/aktarici/dockerfile.test.mjs` fails when a module
the relay imports is not copied. The modules and what each holds: `docs/MIMARI.md` §1. Release 2.19 added four
(`roller.mjs`, `rolCalistir.mjs`, `anahtarSaglik.mjs`, `ikinciKopya.mjs`); their `COPY` lines are in the `Dockerfile` now, and the
next new module needs its own line the same way.

`npm run tam` has a 10-minute limit and needs both browsers (`npx playwright install chromium webkit`). It also runs the
relay tests (`node --test hizmet/aktarici/*.test.mjs`, alone as `npm run sunucu-test`), so one exit code covers the page and
the server. The Python tests of the case-law service (`hizmet/ictihat`) are not part of `tam`: the GitHub workflow runs them
in its own step (`arama`), which must pass before the build.

### 2a. Before publishing release 2.19

Release 2.19 changes how big writes are stored (`docs/MIMARI.md` §8). Immediately before the publish: (1) write down the revision that is
live; (2) take a backup (Ayarlar › Veri ve bakım › Yedekleme › **Şimdi yedekle**) and wait until it shows *doğrulandı* (§4,
"Proof"); a backup that shows *başarısız* or *doğrulanamadı* is not enough; (3) note the backup's file name in the publish
record. Only then publish. The owner's word for the publish is still needed (§2).

## 3. Rolling back

```bash
gcloud run revisions list --service kcd-hukuk --region europe-west1 --project kcd-hukuk-515707
gcloud run services update-traffic kcd-hukuk --to-revisions=REVISION=100 \
  --region europe-west1 --project kcd-hukuk-515707
```

Write down the revision that is live before every publish. The next publish moves traffic to the newest version again.

**Rolling back across 2.20.1.** Release 2.20.1 adds the field `islenenler` to the rate review store (`oranIzleme/durum`, `docs/VERITABANI.md`). An older revision
(2.20 and before) does not know the field: it reads and writes only the fields it knows, so the first time it saves the store (a check or a rejection) `islenenler` is dropped. Nothing in a table changes and
rejections stay. The effect is small and visible: a proposal that was saved with a corrected figure, or whose row was written by hand with another figure, waits again once; a proposal saved as proposed is still hidden by
the figure in the table. Going forward again keeps working (the field is simply empty).

**Careful at the move to the database.** Revision `kcd-hukuk-00107` and older still work with the old spreadsheets.
Going back to one of them after the office has started working on the database means that what was entered since is
not in the spreadsheets. Decide this with the owner, not alone.

**After release 2.19 is live: back to 2.18.1 only (`kcd-hukuk-00194`), never to anything older.** Release 2.19 stores a write too
big for one commit (a restore, a bulk import, opening a new year's ledger) as a numbered version of the tab with a pointer
(`docs/MIMARI.md` §8). The reader for that pointer came with 2.17, but in 2.17 and 2.18 (`kcd-hukuk-00188`, `kcd-hukuk-00191`) it
accepted tab numbers of at most nine digits, and Google's tab numbers go up to ten: on a store with such a pointer those two
revisions refuse to read (`tablo_bozuk`). Patch 2.18.1 corrected that one pattern (found by the full check while 2.19 was being
integrated), so 2.18.1 reads **and writes** such a tab correctly; its table store is otherwise the code of 2.17. Proof:
`hizmet/aktarici/tabloSurum.test.mjs`, "ROLLBACK (proof)" and "tabs with REAL ten-digit sheet ids", and the 2.18.1 test in
`tabloDeposu.test.mjs`. Release 2.16 and earlier do not know the pointer at all. Nothing is lost by a refusal (the records stay
as they are), but the program does not work on such a revision. The first big write can come at any time, so the rule holds from
the moment 2.19 is live. Other things to know when going back to 2.18.1:

- Team photos saved as their own record (`foto:<id>`) are still shown (2.17 added the reader); a photo saved by an older page
  is written in the old form, which 2.19 reads too.
- The assistant's roles: if the office's model setting has been saved in the new form (`{ roller: [...] }`), 2.18.1 does not
  read it: it finds no "Hızlı" and "Ayrıntılı" and offers the full model picker. Nothing is lost; the setting stays, and moving
  forward again brings the roles back.
- An older revision does not write the second backup copy (§4a).

**After release 2.20 is live: back to 2.19.2 (`kcd-hukuk-00203`) is possible; nothing in the table store changed shape.** What an older revision does with the new things:

- The rate review store (`ortam/<env>/oranIzleme/durum`): 2.19.2 writes back only the seven fields it knows, so its next save drops `reddedilenler` (the office-wide rejections),
  `adaylar`, `ilanlar`, `ilanKararlari` and `sonDeneme`. Rejected proposals then reappear for review and the announcements disappear until the next check of 2.20. No table figure is
  touched; every figure still needs a person's approval.
- A debtor payment (`borclu-odeme|…`) and a saved calculation (`hesap|…`) are notes with a special type column. An older page shows a debtor payment as a plain note whose text starts
  "Borçlu ödemesi ·" and does not offer it to a calculation; nothing is lost.
- The settings rows `hukukiSatirOnayi` and `tarifeGunuOnayi` (a lawyer's yes beside the frozen rows) are not read by an older page; they stay stored.
- Tariff rows entered by the new keys (`2027 · …`, `<başlangıç> – <bitiş> · …`, §13) are shown by an older page as rows, but an older calculator reads only the undated row.

A rollback changes the program only. Data is brought back with a restore (§4).

### 3a. The photo move (administrator, only on the owner's word)

Team photos used to sit inside the team table's rows. A new or changed photo is now stored as its own record by itself. Old ones are
moved by `POST /aktarici/foto/tasi`, which the administrator's button calls: Ayarlar › Ofis › card **Ekip fotoğrafları** (only an
administrator sees it, and only while inline photos remain), "N fotoğraf taşınmayı bekliyor" › **Fotoğrafları taşı** › the window asks
"N fotoğrafı taşı" (it says nothing is deleted and that a backup first is advised). Rules for the move, from the code
(`fotoYolu.mjs`, `FotoTasimaKarti.tsx`):

1. It touches real office data: **run it only after the owner says yes for that moment**; take and verify a backup first (§4).
2. A first call without `tasi` only counts: how many inline photos are found (and how many are not valid pictures). The card makes
   this call by itself when the administrator opens the page; it changes nothing.
3. The second call (`{ "tasi": true }`), made only by pressing "N fotoğrafı taşı", moves them one row at a time: it stores the record,
   reads it back, and changes the row's cell only if the cell still holds that same picture. A row that fails stays as it was and is listed
   (the card says how many moved, were skipped or could not be moved).
4. It can be run again as often as needed; the second run finds nothing left. It stops at once if maintenance is on (`bakimda`).
5. When no inline photo is left the team table's cell limit becomes small (400 characters), so a long text there is refused.
6. Nothing is deleted: a photo record is never removed, and the old picture text leaves the row only after its record was read back.
7. A backup taken after the move carries the photo records (`fotolar/<id>.json`); a restore writes them back.

## 4. Backups and restore

**What a backup is.** One ZIP in the office's backup folder in Drive, named `KCD Yedek 2026-11-26.zip`. Inside: one
JSON file per table and a note file (date, program version, rows per table, a checksum per table); when team photo
records exist (a photo saved or moved since release 2.19 is one, `docs/MIMARI.md` §8) it also holds one `fotolar/<id>.json` per photo. It holds client
data. It holds **no** model keys and no old password tab.

**Where it goes.** The folder is the writable `yedekler` row of the office's folder settings (KLASÖRLER). With no
folder bound there is no backup.

**When.** The first yönetici who opens the program on an Istanbul day starts the daily one. There is no scheduler: a
day without a yönetici has no automatic backup. Anyone listed as yönetici can also press **Şimdi yedekle**.

**Upload and restore.** A backup goes up to Drive as a new file each time, by one of two routes (patch 2.19.2). The first is the
resumable upload: the details first, then the bytes into the session address Google gives back; the relay's Drive door lets those bytes
through only into an address Google itself has just given it (a ledger in memory: five minutes, eight addresses, each used once, §8 of
`docs/MIMARI.md`). If that route fails **before a file can exist** and the ZIP is at most 5 MB, the same bytes go up in one piece, the
way backups were written until 2.15; after any answer that may have written the file there is no second try. A restore first saves what is in the database as a safety backup. If that cannot be made (`yedek_once_alinamadi`), the
restore stops; only when that copy was too big, the administrator is asked once whether to go on without it.

**Proof.** A backup counts only after it was read back from Drive, opened and compared with the database. Settings
show *doğrulandı*, *başarısız* or *doğrulanamadı*. Act on the last two the same day.

**Size limit.** A backup over 50 MB (`ZIP_SINIRI` in `hizmet/aktarici/yedek.mjs`; the ZIP is built in memory) is refused with a message; it
is never cut. Up to 5 MB (`TEK_PARCA_SINIRI`) the single-piece fallback exists as well; a larger backup has only the first route. (Earlier
text in this file and in `docs/VERITABANI.md` and `docs/PLAN.md` named 5 MB as the refusal limit; the code says 50 MB.)

**When a backup fails** (2.19.2). The card says in words where it stopped ("Drive'a yazma başlatılırken", "Drive'a yazılırken", "Geri okunurken", …)
and shows for the administrator one line "Ayrıntı: kod · adım · http · …". The record in `tabloDurum/yedek` (`docs/VERITABANI.md` §8.5) holds the
same: `hata`, `adim`, `http` when Google answered, and for a session address the door refused only the **names** of its query keys and the length of
its id (never a value). Reading it: `drive_yasak` = the relay's own door refused the request (a code problem, not Drive: send the detail line to
the maintainer); `oturum_adresi` = Drive gave no usable upload address; `yedek_yazilamadi` = Drive said no to writing (the folder is not shared
with the office account, or is read-only); `yedek_klasoru_yok` / `yedek_klasoru_copte` = the folder is gone or in the trash (§9c); `yedek_dogrulanamadi`
= the file was written but did not match the database: do not trust it, take another; a code the page does not know is shown as the code itself.
A backup written by the fallback carries `yol: "tek-parca"` and `oturumHatasi` (what the first route said): it is good and proved, and the detail line says so.

**Keeping.** All backups of the last 30 days, then one a month for a year. The program only **lists** the others as
surplus; a person removes them in Drive.

**Monthly download.** Drive and the program sit on the same Google account. Once a month a yönetici downloads a backup
(Yedekler › İndir) and keeps it somewhere safe. Settings remind after 31 days.

### 4a. The second backup copy (off until switched on)

The Drive backup lives in the same Google account as the program (§4, "Monthly download"). The second copy puts the same ZIP,
under the same name, into a storage bucket in Belgium, so that a lost Drive does not lose every backup. It is **off**: with the
setting empty or missing nothing leaves the program and nothing changes on screen. It is created by a person in Google Cloud once;
the program never creates a bucket or a role (it has no cloud credentials, and must not be given any).

**One-time steps** (the owner's word first; they change the live service):

1. In Google Cloud › Cloud Storage create a bucket in the region **europe-west1 (Belgium)**, access control "uniform", "prevent
   public access" on. Write its name down (3 to 63 characters: small letters, digits, `-`, `_`). The program cannot check the
   region: choose it right.
2. On **that bucket only** (not the whole project) give the service account that Cloud Run `kcd-hukuk` runs as the role
   **Storage Object Creator** (`roles/storage.objectCreator`). It can create objects; it cannot read, list, overwrite or delete.
   Do **not** give Storage Object Admin, Storage Admin, Storage Object User or Storage Object Viewer.
3. Set the service's environment variable `KCD_YEDEK_KOVASI` to the bucket name, for example
   `gcloud run services update kcd-hukuk --update-env-vars KCD_YEDEK_KOVASI=<name> --region europe-west1 --project kcd-hukuk-515707`.
   This makes a new revision of the same program; the publish commands use `--update-env-vars`, so a later publish keeps the
   setting. To switch the copy off again remove it: `--remove-env-vars KCD_YEDEK_KOVASI`.
4. Optionally, a retention rule on the bucket (nothing can be removed for N days even by a person) and a lifecycle rule for old
   copies, as the owner decides. The program needs neither.
5. Take a backup (§4) and look at the result: no "ikinci kopya alınamadı" and the file in the bucket.

**What the program does.** After a Drive backup was written and proved, it sends the same ZIP to the bucket in one request that
only creates (`ifGenerationMatch=0`: an object of that name is never written over). It checks the answer: the size and the MD5
the bucket reports must be those of the ZIP sent (a role that only creates cannot read the file back). If the copy fails, the backup
record carries `ikinciKopya: { durum: "alinamadi", ileti: "ikinci kopya alınamadı", neden }`, with `neden` one of `yetki` (role
missing), `kova_hata`, `zaten_var` (a file of that name is already there), `baglanti`, `karsilastirma`, `kova_adi`, `kova_yasak`.
The Drive backup is never failed or changed by it. A restore from the bucket is done by hand: a person downloads the ZIP and gives
it to the restore (§4). The backup card (Ayarlar › Veri ve bakım) shows one line: "İkinci kopya: … alındı ve boyutu doğrulandı", or
"İkinci kopya alınamadı", the reason in words and "Drive’daki yedek etkilenmedi."; nothing is drawn while the setting is empty.

**Price, verified** (Google Cloud Storage pricing page, region list set to Belgium `europe-west1`, read on 01.12.2026): Standard
storage $0.000027397 per GiB per hour (about $0.020 per GiB per month); an upload (Class A operation) $0.005 per 1,000; a read
(Class B) $0.0004 per 1,000. The free monthly allowance was not counted for Belgium. A backup is refused above 50 MB (§4), so 50 MB is
the upper bound: 90 daily backups at 50 MB are 4.4 GiB, **about $0.09 a month** at the very most; at a tenth of that (5 MB each, 0.44 GiB, the
size when this price was agreed) about $0.01; the operations (about 30 uploads a month) cost under $0.001. Read the page again on the day it is switched on; prices change. The owner
agreed to this price on 01.12.2026 (evidence file 17-I-03, not in the repository).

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
| Backup size | 50 MB (refused above; the single-piece fallback only up to 5 MB, §4) |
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
| `KCD_YEDEK_KOVASI` | name of the storage bucket for the second backup copy; empty or missing = off (§4a) |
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
- **Tariff rows by their keys (release 2.20): who enters what, when.** A table that holds values by name takes a new year or a new tariff as a NEW row
  and keeps the old one; a calculation reads the row that holds its tariff day, and a 2026 calculation does not change when a 2027 row is entered
  (`docs/MIMARI.md` §15.3). The undated row stays as the fallback for every day before the first yearly or dated row. A person enters the rows in Hukuk ›
  Resmî tablolar (one by one, or pasted in one go by the bulk command) and each figure needs an Onayla; the key is typed as written below.

  | Tables | Key of a new row | When | Where the figure comes from |
  |---|---|---|---|
  | `harclar`, `icra-harclari`, `damga-vergisi`, `veraset-tarifesi`, `tapu-harci`, `sinai-mulkiyet-ucretleri` | yearly: `2027 · <value name>` | January: the communiqués and the TPMK tariff for 2026 were found on the gazette index of 31.12.2025 | by hand from the notice; the daily check shows one line when the index announces it |
  | `sgk-parametreleri`, `kdv-oranlari`, `stopaj-oranlari`, `deger-artis-istisna`, `trafik-sigorta-limitleri`, `sermaye-giderleri`, `gecikme-zammi` | yearly, as above | January (SGK and the minimum wage: each period) | by hand; no source is watched |
  | `gelir-vergisi`, `gelir-vergisi-ucret-disi` | yearly (as before) | January | proposed by the GİB reader from its page |
  | `aaut-maktu`, `aaut-dilim`, `aaut` | dated: `<başlangıç> – <bitiş> · <value name>`, the tariff's own first and last day | when the new AAÜT is published (04.11.2025 last time) | by hand from the notice; the index announces it |
  | `arabuluculuk`, `gider-avansi` | dated, as above | when the new tariff is published | by hand (the gider avansı family is in the matcher, but its notice has not yet been seen on a real index page) |
  | `arabuluculuk-dilim`, `tanik-ucreti` | dated, as above | when the new tariff is published (the Adalet notices of 26.12.2025 last time) | proposed by their readers (two minimum figures; the witness fee's lower and upper limit); the rest by hand |

  Which day of a calculation decides which row is the table of `docs/MIMARI.md` §15.4; rows still waiting for a lawyer print "avukat onayı bekliyor". **The reminders of
  `yenilemeNotu.ts` know only `yasal-faiz`, `ttk-1530`, `gecikme-zammi`, both `gelir-vergisi` tables, `harclar` and `icra-harclari` (yearly) and the autumn tariffs by an end date written in a row
  key without a value name; they do not read the new dated key `<başlangıç> – <bitiş> · <ad>`.** For the other yearly tables and for dated rows nobody is reminded: the
  list above is the reminder, and the owner or the maintainer checks it in January and after each tariff notice.
- **The yearly step that remains: the address of the new year's notice.** The daily check finds a figure by reading a known address, not by searching (the ministry's PDFs have new
  media paths and the gazette's notices an address made of the day and the item number, found only through the day's index, for which no reader without a real page exists). Each
  source lists its addresses as data in `TARIFE_KAYNAKLARI` (`hizmet/aktarici/hesapDayanaklari.mjs`; the newest year wins). **Each year, after the notice is published (late December for
  the Adalet notices, whenever the ministry puts its new kıdem list up), add ONE line `{ yil, adres }` to `izle` and, where the source has one, to `oku` of that source**: `veraset`,
  `damga`, `kidem`, `bilirkisi`, `arabuluculuk`, `tanik` (the last has `oku` only). Until it is added the administrator's status lists the source in `adresiEksik` and its reader proposes
  nothing (a gazette announcement of a notice dated in or after the newest listed year silences the list). The line is code, so it is a small release; it is not a table entry.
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
