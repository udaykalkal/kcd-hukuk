# Setup, deployment and maintenance

The running note for the owner: what exists, what each piece needs, what changes between the test on this Mac and the real
deployment, and how the program is kept alive. Decision: `docs/KARARLAR.md` Y-48. Updated as work proceeds; the log is at the end.

## 1. The shape, in one picture

```
lawyer's browser (Mac, Windows, iPhone)
        │  opens one link, signs in with their own Google account (identity only)
        ▼
   the relay  ── serves the page · checks the lawyer is in EKİP · holds the office Google access
        │         holds the model key · queues writes per file · stores no record
        ▼
   Google (office account): the sheets, Drive folders, calendars  ← lawyers also edit the sheets by hand
```

A lawyer never sees a client id, a key, a token, a file id or an install. Everything technical lives in the relay and is
set up once by the owner.

## 2. What has to exist (inventory)

| Thing | What it is for | Where it lives now | Who can change it |
|---|---|---|---|
| Office Google account | owns the sheets, folders, calendars; approves the relay once | `asenadogan@gmail.com` | owner |
| Google Cloud project | lets the relay call Google | `KCD Hukuk`, id `kcd-hukuk-515707` (a second project with the same name, made by hand, is unused and can be deleted) | owner, in console.cloud.google.com |
| Sign-in client | the relay's identity towards Google | client `KCD aktarici` in that project; id and secret in `hizmet/aktarici/veri/ayar.json` (not in git) | owner |
| Office approval | the long-lived permission Google gave the relay | `hizmet/aktarici/veri/jeton.json` (not in git) | made by approving at `/aktarici/giris`; removed at myaccount.google.com › Security › Third-party access |
| The relay | serves the page, passes requests on | this Mac, `http://localhost:8787` | `node hizmet/aktarici/aktarici.mjs` |
| The page | the program | `dist/index.html`, built by `npm run build` | code in this repository |
| Connection file | tells the program which workbooks to use | test: the copy in the folder "KCD 2.0 DENEME KOPYALARI"; real: `KCD BAĞLANTI DOSYASI 2.0` | `baglanti` in the relay settings |
| Source code | everything above is rebuilt from it | this folder only; no GitHub yet (Y-43) | owner |

Still to be created for the real deployment: a hosting account, a web address (domain), one model key for the office, and
(only if İçtihat is wanted) one small rented server. GitHub is optional (owner, 24.11.2026): it would only be a second copy
of the source. Without it the source lives on this Mac alone, so the folder must be in a backup (Time Machine or a Drive
copy); losing the Mac must not mean losing the program.

## 3. What changes between the test and the real deployment

| Topic | Test (now) | Real | What has to be done at the switch |
|---|---|---|---|
| Address | `http://localhost:8787`, this Mac only | `https://<office address>` | add the new return address to the sign-in client in Google Cloud; approve once more at the new address |
| Google app mode | "Testing": approval expires after 7 days, only listed testers | "In production" (unverified is enough, because only the office account ever approves) | the Branding page needs a homepage and a privacy page on the office address, then "Publish app". The owner sees Google's "not verified" screen once and continues |
| Where the secrets are | two files on this Mac | the host's secret store | copy the client id and secret in; approve again there (the approval is not copied) |
| Who can open the page | whoever sits at this Mac | only people in EKİP, after "Sign in with Google" | build the login step (plan 4a.4). Adding a lawyer = one EKİP row plus sharing the sheets with them |
| Which sheets | copies | the real workbooks | change `baglanti` to the real connection file, after the rehearsal on copies passed (plan 4.2) |
| Writes at the same moment | not protected between devices | one writer per file at a time | plan 4a.2 (one batched write) and 4a.3 (lock in the relay) before the real sheets |
| Updates | rebuild by hand | one command on the owner's Mac (`npm run yayinla`, to be built): it runs every check, publishes to `deneme`, and on a second confirm to `canlı`; lawyers get it on the next reload. A failed check publishes nothing. GitHub is not needed for this | set up once with the hosting account |

If the Google Cloud project itself is ever changed (the other project, another Google account, a Workspace later): a new
client id and secret go into the relay settings and the office account approves once more. Nothing in the sheets changes
and the lawyers notice nothing. The same single step repairs a lost approval (below).

## 4. Recommended hosting

- **Relay and page: a managed "serverless" host (Cloudflare Workers).** There is no machine to patch or restart, HTTPS and
  the address are handled, the free tier covers an office of this size, and a per-file write lock is a built-in feature
  there. The relay is one small file; moving it from this Mac to that host is a rewrite of its outer shell, not of its rules.
  Client data passes through in transit and is not stored; logging of request bodies stays off.
- **Login: "Sign in with Google", identity only.** That permission class shows no warning. The relay accepts a person only
  when their e-mail is an active row of EKİP in the connection file. No password is stored anywhere; `KCD HESAPLAR`
  (plaintext passwords and keys) is retired.
- **Model (Asistan): one office key held by the relay.** Lawyers type no key. The privacy gate in the page stays as it is.
- **İçtihat: separate, optional, later.** It holds only public court decisions, so it can sit on one small rented server
  without touching client data. If it is down, the office program still works. Lawyers see a search box only.
- **Two copies of the deployment: `deneme` (bound to the copies) and `canlı` (bound to the real sheets).** A new version
  goes to `deneme` first.

Not chosen: running the relay on an office computer (it must be on, reachable and patched), per-lawyer Google approval in
the browser (warning screens, weekly re-approval in testing mode), the Claude artifact as the product (a paid seat per
lawyer, connector shapes outside our control), Google Workspace (owner's decision, 24.11.2026: personal accounts only).

## 5. How it is maintained

**Who:** one maintainer (the owner), working through coding sessions. The checks are the safety net: nothing is deployed
unless `npm run tam` passes (about 40 seconds).

| When | What | How |
|---|---|---|
| Every change | checks, then `deneme`, then `canlı` | `npm run yayinla` after the hosting step; the previous version stays one command away (`geri al`) |
| A lawyer joins | add the EKİP row (in the program), share the Drive folder `10- OFİS TABLOLARI` with their Google address | 2 minutes, no technical step |
| A lawyer leaves | make them passive in EKİP (the program hands their open work to a successor), unshare the folder | 2 minutes |
| The office approval is lost | the page says the office connection must be renewed; the owner opens `/aktarici/giris` and approves | 2 minutes. Causes: the approval was removed in the Google account, the account was locked, or (testing mode only) 7 days passed |
| Every week | automatic copy of the workbooks into the `yedekler` folder, the last 8 kept | to be built with the hosting step; Google's own version history stays the first line |
| Every January | new-year tabs, Resmî tablolar, the Masraf file of the year | the program opens the tabs (K-083); the tables are entered in Hukuk › Resmî tablolar |
| Twice a year | update packages, run `npm run tam` | a coding session |
| Something looks wrong | Ayarlar › Bağlantı ve durum shows the dry-connect report and the Denetim list; a lawyer copies the report and sends it | no client value is in that report |

**Recovery from nothing:** the source folder (or its backup) plus four secrets (Google client id and secret, model key, İçtihat key)
rebuild everything; the records were never anywhere but the sheets. The four secrets belong in the owner's password manager.

## 6. Costs (rough, per month)

Hosting of the relay: free tier. Address (domain): about 1 €. Model usage: by use. İçtihat server, if wanted: 5–10 €.
Google: nothing new with personal accounts.

## 7. Known risks and open points

- Long-lived approval for an unverified app in production mode is expected to hold but is unproven until the hosting step.
- Everything depends on one Google account: it needs a strong password and 2-step verification, and a second person who can recover it.
- Personal accounts mean no admin control over the lawyers' Google security, and no business data agreement with Google.
- One office account means one shared Sheets quota (about 60 reads and 60 writes a minute); the relay's queue is where this is handled.
- A hand edit in the sheet in the same second as a program write can still be overwritten; the read-back detects it afterwards.
- Gmail drafts in each lawyer's own mailbox are not possible with personal accounts; the program offers copy / open-in-mail instead.

## 8. Log

**24.11.2026**
- Google Cloud project `KCD Hukuk` (`kcd-hukuk-515707`) created; Sheets, Drive and Calendar switched on.
- Consent screen: app name KCD Hukuk, audience External, mode Testing; tester `asenadogan@gmail.com`. "Publish app" is
  closed until the Branding page has a homepage and a privacy link.
- Sign-in client `KCD aktarici` (type Web application), return address `http://localhost:8787/aktarici/geri`.
- Office approval given on this Mac for Sheets, Drive and Calendar events.
- Relay and page wiring built on branch `faz4/aktarici`.
- Copies for the test, in the Drive folder "KCD 2.0 DENEME KOPYALARI (24.11.2026)" (`1HwOsZrXVNcOxnaZ84SDeGLARFvJ47WWU`):
  the connection file (`1KBmU_dzJK-yJ5kNptctX7ILZzg1gTaoAI2tOLaBfyOY`) and the six workbooks; TABLOLAR of the copied
  connection file points at the copies. The relay's allow-list holds only these and `KCD HESAPLAR` (read for the person
  list; its id is fixed in the code); the real case list answers 403 through the relay.
- **First run against live Google:** the page, served by the relay, connected with nothing typed and read 6 files · 36 tabs ·
  2,450 rows. The dry-connect report shows 395 values the reader could not read (date, amount or selection): to be looked
  at before the real sheets (which tabs, which columns; a reader gap or real data).
- Drive folders and calendars in the copied connection file are still the real ones. The relay page has no Drive or
  Calendar source yet, so nothing can reach them; they must be pointed at test places before those sources are wired.
- **Write proof on the copies (client M-0120 of the copied MÜVEKKİL LİSTESİ), all through the page and the relay:**
  "Pasif yap" wrote DURUM, PASİF NEDENİ and the stamp, read back, and added its ETKİNLİK line; the sheet held the values.
  "Geri al" put the row back. A cell of the same row changed directly in the sheet behind the page was caught as a
  conflict ("Tablodaki değer siz okuduktan sonra değişmiş"), nothing was written, and "Tablodakini koru" kept the sheet.
  A write sent with another site's origin was refused by the relay (403). The real client list stayed refused (403).
- **Found during the proof, to fix before the real sheets:**
  1. 395 unreadable values in the dry-connect report (above).
  2. One command took about 20 seconds: roughly 14 requests, paced by the request budget. Fewer re-reads and one batched
     write (plan 4a.2) are needed for the program to feel instant.
  3. The three cells of one row went out as three separate writes (seen in the network list); a stop between them would
     leave half a row. Plan 4a.2.
  4. The green "Kaydedildi" message and its "Geri al" button are drawn white on white in a real browser; the red conflict
     message is readable. The button works when pressed.
  5. The Müvekkiller quick filter does not find a client by its number (M-0120), and its empty state says "Önce tablolara
     bağlanın" while connected.

## 9. Test on the live copies (24.11.2026): what works and what does not

Done in the browser on the page served by the relay, against the copies. One made-up client (M-0289, "DENEME AKTARICI
MÜVEKKİL") was left in the copied client list.

**Works**

- Connect with nothing typed; all six files read (36 tabs, 2,450 rows) in a few seconds; the page keeps no copy.
- Bugün, Dosyalar, the Dosya page, the Müvekkil page, Mali (Gelir, Anlaşmalar, Masraf), Belgeler, Hukuk, Ayarlar and the
  Denetim list all open on real data without an error in the browser console.
- Writes through the full guard: make a client passive, undo it, add a client (the number came from the sheet and the
  NUMARALAR floor: 288 → M-0289), each with its ETKİNLİK line and its SON GÜNCELLEME stamp.
- A hand edit behind the page is caught as a conflict and nothing is overwritten.
- The relay refuses the real workbooks, any address outside its list, and a write from another site.

**Does not work yet, or is wrong (each is a task; a defect starts with a failing test)**

| # | Finding | Kind |
|---|---|---|
| 1 | **Speed.** One command = about 20 requests in strict sequence, 14 seconds. Google itself answers in about 0.3 s; the rest is the program pacing itself (about 0.8 s per request) and reading the whole client tab (119 KB) five times in one command | design |
| 2 | **Half-written row possible.** One row's cells go out as three separate writes | design (4a.2) |
| 3 | **391 false "unreadable value" items.** The e-SMM column of KCD Tahsilatlar holds a word such as "Kesilmedi"; the schema reads it as yes/no. The other 4: 3 in MASRAF DEFTERİ, 1 in the Gelir SİLİNENLER, not yet looked at | defect (schema) |
| 4 | **Bugün is flooded.** "Karar bekleyen" shows 1,012 items: 617 are old hearings without a result (back to 2024) and 395 are finding 3. A lawyer cannot use an inbox of a thousand lines; old hearings need one bulk decision or a cut-off date | product rule |
| 5 | **Gelir shows "Son 12 ay: 0,00 TL".** The real ledger rows have AY (for example "Ocak 2026") and an empty TARİH; the totals are computed from TARİH only | defect |
| 6 | **Takvim week view** lists 221 result-pending hearings whatever the week, titled by their raw number ("E-0062-q7w") without court, client or date | defect |
| 7 | **Dosyalar list** is 3,307 px wide in a 996 px area: the long client names push court, esas, status and next hearing off the screen | defect (layout) |
| 8 | **The green "saved" message is invisible** (white on white), never closes by itself and follows the person from page to page; its "Geri al" works but cannot be seen | defect |
| 9 | **Undo is not in the activity log.** "Geri al" and "Tablodakini koru" write no ETKİNLİK line, so the log still says the client was made passive | defect (audit) |
| 10 | **Yeni menu:** Görev, Duruşma, Not, Süre, Tahsilat and Belge do nothing and say nothing; only Dosya and Müvekkil open. The Yeni müvekkil form is unstyled | unfinished |
| 11 | **"Yazma kapalı" stubs** on the Dosya page (Müvekkile yaz, Belge yükle, süre buttons), the Hukuk süre calculator's save, Asistan (no model source) and "Süre listesi okunmadı" although SÜRELER is read | unfinished |
| 12 | Müvekkiller quick filter does not find a client by number; its empty state says "Önce tablolara bağlanın" while connected | defect |
| 13 | On a phone the Gelir amount column is off the screen | defect (layout) |
| 14 | The person picker still asks for the `KCD HESAPLAR` e-mail and password | replaced by 4a.4 |

**Not exercised in this pass:** new dosya, hearing, görev, tahsilat, anlaşma and masraf writes; Drive, Calendar and the model
(no source on the relay page yet); two devices at once; a real phone; the format run ("Tablo düzeni").

## 10. Improvement plan, in order

1. **Make a write fast and whole (findings 1, 2).** Read only the touched rows instead of whole tabs, drop the pacing between
   requests of one command, send one batched write per file, and let the relay hold a short lock per file while a command
   runs. Target: a command in under 2 seconds, about 5 requests. This also closes the two-devices gap (4a.2, 4a.3).
2. **Fix what makes the real data look wrong (3, 5, 6, 4).** e-SMM words, totals from AY when TARİH is empty, the Takvim week
   list, and a rule for old hearings without a result. After this, Bugün should show tens of items, not a thousand.
3. **Fix what a lawyer sees first (7, 8, 12, 13, 9).** List widths, the invisible message, the filter, the phone column, the
   undo line in the log.
4. **Login and hosting (4a.4, finding 14).** "Sign in with Google" checked against EKİP, the relay on a managed host, the
   `deneme` and `canlı` copies, one publish command, the weekly backup, Google app to production.
5. **Wire the remaining sources through the relay:** Drive (documents), Calendar (hearings), the model (Asistan). Before
   that, point the copied connection file's folders and calendars at test places.
6. **Finish the unfinished entry points (10, 11)** and exercise every write kind on the copies, then two devices and a phone.
7. **Remove what the relay replaced (4a.5)** and rehearse a normal office day on the copies (plan 4.2) before the real sheets.
8. İçtihat on its own small server, last.

Steps 1–3 need no new account and no decision from the owner. Step 4 needs the hosting account and the office address.
