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

## 4. Target: everything on Google Cloud, nothing on one computer (owner, 24.11.2026, Y-50)

The owner's rule: a computer can crash or be replaced, so neither the running program nor its source may depend on the Mac.

| Piece | Where it lives | Notes |
|---|---|---|
| The relay and the page | **Google Cloud Run**, in the project `kcd-hukuk-515707` | no machine to patch; HTTPS and an address (`…run.app`) included; one instance, so the per-file write lock is simple; expected to stay inside the free allowance at this size |
| Secrets (Google client, cookie secret, office model key) | **Secret Manager** | never in the code, never in the page |
| The office approval and each person's own model key | **Firestore** (encrypted at rest), written only by the relay | a person's key is never sent back to a browser |
| Building and publishing | **Cloud Build**: a change to the source builds, runs every check, and publishes; a failed check publishes nothing | no tool has to be installed on any computer |
| The records | the office's Google Sheets, as today | unchanged |
| The source code | a private repository that Cloud Build watches | see "Source" below |
| Weekly backup of the workbooks | a scheduled Cloud Run job copying into the `yedekler` Drive folder | last 8 kept |

**Needed from the owner before this can be switched on:** a billing account linked to the Google Cloud project (Google
asks for a card even when the usage stays free; checked 24.11.2026: "This project has no billing account"). Only the
owner can enter it.

**Source.** Google's own code hosting is, to our knowledge, closed to new customers, and its replacement is priced for
large companies. The practical home for the source is a private GitHub repository (free), which Cloud Build watches. This
also lets the work continue from any computer or from a cloud session if the Mac is gone. Until it exists, the source is
on the Mac only: that is the one piece still at risk today. (Owner decision Y-43 already foresaw a private repository.)

**Sign-in (built 24.11.2026, Y-49).** The relay gives the program only to a signed-in member. "Google ile giriş yap" asks
Google for identity only (no access to the person's Drive, mail or calendar). The e-mail must be an active row of EKİP in
the connection file, or an owner named in the relay settings. The page then knows who is at the keyboard and connects by
itself: no e-mail and password box, no "Tablolara bağlan" press. `KCD HESAPLAR` is no longer read on this host. While the
Google app is in testing mode every member must also be listed as a tester in Google Cloud; after "Publish app" that list
is not needed.

**Each person's own model key (to build).** Ayarlar › Asistan › "Anahtarım": the person pastes their key once. It goes to
the relay, is stored under their e-mail, and is used only by the relay when that person asks the Asistan something. It
can be replaced or removed, never read back. If the office sets one shared key, people without their own use that one.

**Control panel for the owner (to build), Ayarlar › Yönetim, owners only:**
who is in the team and when each last signed in; end one person's sessions or everyone's; switch the whole office to
read-only in one click; state of the office Google connection and "renew"; which connection file is bound (`deneme` or
`canlı`); the running version and "go back to the previous one"; "back up now"; requests and model use per person; the
Denetim list as a download.

**İçtihat** stays separate and last: one small machine in the same Google Cloud project, public decisions only.

Not chosen: an office computer as the server, per-lawyer Google approval in the browser, the Claude artifact as the
product, Google Workspace (owner: personal accounts only), a host outside Google (owner: Google Cloud).

## 4b. Keys, Asistan and Agent, templates, case-law search (owner, 24.11.2026; design, not built)

### Where API keys live

One place, at the relay, never in a sheet and never in a browser.

| Key | Who sets it | Where in the program | Used when |
|---|---|---|---|
| A person's own model key | that person | Ayarlar › Asistan › "Anahtarım" | that person asks the Asistan or the Agent something |
| The office model key | an owner | Ayarlar › Yönetim › "Ofis anahtarları" | a person without their own key asks |
| Other office keys (case-law service, any later provider) | an owner | the same panel | by the relay only |

Rules: a key is typed once and sent to the relay over HTTPS; it is stored encrypted in Firestore under the person's e-mail
(or under "ofis"); it is never sent back, the screen shows only the provider, the last four characters and the date; "Dene"
makes one tiny test call and says whether the key works; "Kaldır" deletes it. A person's key is used only for that person.
The relay keeps a count of calls and tokens per person per day, never the text. `KCD HESAPLAR › ANAHTARLAR` is retired.

### How Asistan and the Agent work on this host

1. The lawyer opens **Asistan** (whole office or one dosya) or the **Agent** dock on a Dosya page (the same conversation,
   fixed to that dosya), and picks the job: Sor, Rapor, Yaz, Düzenle, Eksik, Araştır, E-posta.
2. **Okunacak belgeler:** the dosya's Drive folder is listed through the relay; nothing is ticked by default; only ticked
   files are read, and the screen shows the running total.
3. The page builds the request and passes it through the **privacy gate** (`gizlilik/hazirla`): unticked documents, scans,
   Gelir amounts and bare 11-digit numbers do not go out; a refused request says why and nothing is sent.
4. The cleaned request goes to the relay (`/aktarici/model`). The relay picks the key (the person's own, else the
   office's), calls the model, and passes the answer back. It stores neither the question nor the answer.
5. The answer is a **proposal**: text with sources. Quotes are checked against the documents read ("doğrulandı" /
   "doğrulanamadı"), and a coverage line says what was read, what was not, and that amounts were hidden.
6. Nothing is written until the lawyer presses a button: "Belge olarak aç" (a draft in the editor), "Görev yap", "Süre
   öner", "Özet olarak kaydet", "Müvekkile yaz" (opens the mail text to copy or send from the lawyer's own mail). Each
   button runs the ordinary command of the record's own slice, with the same guards as any hand entry.
7. Chats live in memory and are cleared on Çıkış; nothing of a conversation is stored at the relay or in a sheet.
   **Unsaved drafts are different (owner, 26.11.2026):** on Çıkış or when another person takes the keyboard they are written to
   this device only, under the person's own key `kcd2:taslaklar:<e-posta>` (browser storage; never the relay, a sheet or Drive).
   The same person signing in again on the device gets them back, listed in Belgeler as "Taslak · kaydedilmedi". Kept: drafts
   changed or never saved (a draft saved to Drive and unchanged lives in Drive), at most 25 per person (oldest dropped), the
   last 5 versions of each, 30 days (older ones are dropped on load). Another person never sees them. If the device refuses
   (full, private window) Çıkış still works and says "Taslaklar bu cihazda saklanamadı". Ayarlar › Ben › Bu cihaz ›
   "Taslaklarımı bu cihazdan sil" removes the person's device copies (never a Drive file). The Çıkış card says: "Taslaklarınız bu cihazda sizin için saklanır."
   Cleaning a shared computer: that button, or clear the site data of the browser.

To build: the relay's model route and key store, the Drive source through the relay, then the screens' wiring. The privacy
gate, the quote check, the coverage line and the request builder already exist with tests.

### Templates (Şablonlar)

- Templates are ordinary files in **one Drive folder of the office** (owner, 26.11.2026: the folder already exists; map it once
  and it works from then on; it can be changed later). No template is stored in the program. The folder is the root row with
  role `uygulama şablonları` in the connection file's KLASÖRLER tab, for the main büro. It is office-wide, not per device.
- **Mapping (built):** Ayarlar › Takvim ve Drive › "Şablon klasörü" shows the folder's name (a link) and "N şablon", or
  "Seçilmedi". Only the yönetici has the buttons: "Seç" / "Değiştir" opens a folder chooser (starts at the office's Drive roots,
  shows only folders, tap to go in, path on top to go back up, a search box for the level, "Bu klasörü seç"; a small folded
  "Bağlantı yapıştırarak seç" is the fallback). The pick is shown first (name, how many template files of which kind) and nothing
  is written until "Bu klasörü kullan". "Değiştir" reopens at the place above the mapped folder with it marked and replaces the
  same row. "Eşlemeyi kaldır" (with a confirmation) only empties the id and name cells of that row; no Drive file or folder is
  touched. The Şablonlar tab's "Klasörü seç" opens the same chooser; others read "Şablon klasörünü yönetici seçer."
- **How the row is written:** the program had no way to write KLASÖRLER, so `src/oturum/sablonEsleme.ts` does the smallest thing:
  through the existing Sheets plug it reads KLASÖRLER, finds the row (role + main büro) and writes its KLASÖR ID, AD BAĞLANDIĞI
  ANDA (and YAZMA = VAR when blank) cells, or adds one row at the end when there is none. Then the connection is read again so
  the screens show the mapping at once. This is the program's only write to KLASÖRLER; the other roots stay hand work.
- **List (built):** Belgeler › Şablonlar lists the folder's files live through the relay (name, kind, date, size), with a search
  box and "Yenile". Supported: Word (.docx), Google Docs, UDF, text (.txt); other files are shown dimmed ("Bu tür şablon olarak
  kullanılamaz"). "Listeden kaldır" hides a template for everyone (the AYARLAR key `sablonGizli`, a list of Drive ids that only
  grows; "Gizlenenler" shows them with "Geri getir"); the file is never touched. "Şablon ekle" (only where the relay may write to
  the folder) uploads a new Word/UDF/text file; it never overwrites (a same-named file is refused) and nothing is deleted.
- **Use (built):** "Bununla yaz" opens Yeni › Belge with that template chosen (a dosya is optional). Yeni › Belge shows the mapped
  templates as the top group "Ofis şablonları" above the built-in kinds; the line about the Şablonlar tab shows only while no
  folder is mapped. Making the draft reads the file's text through the relay into paragraphs (headings, numbered items and the
  signature get the editor roles) and finds the open parts: `[DOLDURULACAK: x]`, `[x]` (2+ letters), `{{x}}`, `<<x>>`, `«x»`
  and runs of 3+ dots or underscores. Names the program knows (müvekkil, karşı taraf, mahkeme, esas no, vekil, tarih/bugün, konu)
  are filled **exactly from the dosya, without a model**; others (and known ones with no fact) become `[DOLDURULACAK: x]`. The
  draft keeps the template's own paragraphs with the open parts marked as its pattern, so "Şablona uygun" holds the fixed text,
  language and numbering to 100 %. Text the relay had to shorten is refused, never half used.
- **Free text:** the Asistan then helps only with the free text, as a proposal.
- **Out:** Word, UDF and PDF; "Drive'a kaydet" puts the file in the dosya's folder and adds the BELGE KAYITLARI row;
  "Gönderildi" records UYAP, e-posta or elden with the date. The program never files on UYAP itself.
- **To check on the real Drive:** (1) the Şablon folder must lie under a Drive root the relay serves (the roots with roles müvekkil
  kökü, arabuluculuk kökü, uygulama şablonları, UYAP gelen, dosyasız çalışmalar); if it does not, the chooser cannot reach it and
  a yönetici adds the row to KLASÖRLER by hand once; (2) that the relay lets the page write the KLASÖRLER cells of the connection
  file; (3) a real Word and a real Google Docs template read into sensible paragraphs; (4) a UDF made by the program opened in
  the UYAP editor, and a Word file opened in Word. The relay keeps the root list for 5 minutes; the program does not rely on it
  for the mapped folder.

### Case-law search (İçtihat) on Google Cloud, connected for everyone

The data is the open set of 11 million decisions on Hugging Face. No lawyer downloads anything.

- **One small machine in the same Google Cloud project** (Compute Engine, about 50 GB disk, no public address) runs the
  search service that already exists and has tests (`hizmet/ictihat/`). It downloads the data from Hugging Face itself,
  once, and builds the index on its disk.
- **The relay is the only door:** `/aktarici/ictihat/…` checks the lawyer's sign-in, adds the service's key (held in
  Secret Manager) and passes the search on over the project's private network. The key and the machine's address never
  reach a browser.
- **In the program:** Hukuk › İçtihat is a search box that just works for every signed-in member; the connect form and
  the download list disappear for lawyers. Choosing which sources are loaded moves to the owner's panel.
- Only the lawyer's search words go there, never a client name or a document (the existing rule). If the machine is down,
  the tab says so and the rest of the program is untouched.
- Rough cost: 15–25 USD a month for the machine and disk. Order: Danıştay, AYM and Emsal first (about 9 GB), measure, then
  Yargıtay (12–22 GB).
- Alternative to weigh later: Google BigQuery could hold the decisions with no machine at all and very low cost, but its
  text search has no relevance ranking of the kind lawyers expect; unverified, so the built service comes first.

## 4c. Gelir and Masraf: dashboards, and a simpler Gelir sheet (owner, 24.11.2026; design, not built)

The owner: "for gelir and masraf we should have dashboards, a table alone makes no sense… we can change the sheet format…
you can redo the sheets and then replace the ones in ofis tabloları". New sheets are built and filled in the test folder
first; the office's files are swapped only on the owner's word.

### What the data really is (read from the copies, values masked)

**Gelir.** The truth today is the hand-kept year grid (tabs 2024–2027): twelve months side by side, each a list of "name,
amount", about 11 payments a month, a SUM under each month and one year total. `KCD Tahsilatlar` (391 rows, 35 months) is
a list made from that grid, and almost all of its 25 columns are empty: TARİH 0 of 391, DOSYA NO 0, MÜVEKKİL NO 1, KDV,
STOPAJ, PARA BİRİMİ, DÖVİZ, ÖDEME ŞEKLİ, MAKBUZ, ANLAŞMA NO all 0, SORUMLU 51, e-SMM "Kesilmedi" on every row. Net and
brüt are always equal. There are 133 different client names, typed freely, some with "(A)" for mediation. `KCD Anlaşmalar`
and `TAKSİTLER` have no rows at all. So a payment today is three facts: the month, a name, an amount.

**Masraf.** `MASRAF DEFTERİ` is already one clean ledger: 744 rows, every one with a client number, 742 with a date, 147
money-in (advance) and 597 money-out (expense), 183 tied to a dosya. NEVİ is free text. BELGE DURUMU is used but untidy
(VAR 603, YOK 74, also "YES", "NO", "yok", one sentence). ÖDEYEN, AVUKATA ÖDENDİ, TAHSİL EDİLECEK, YARGILAMA GİDERİ,
MAKBUZ and SORUMLU are empty on every row. The helper tabs (balances per client, one client's statement, the
reconciliation) work. About 37 old per-client tabs are still in the file as history.

### Gelir: the new sheet

One list, one row per payment, only columns somebody will fill:

| Column | Notes |
|---|---|
| KCD NO | given by the program |
| TARİH | the day; for the 391 old rows, the first day of their month, marked as "gün bilinmiyor" |
| MÜVEKKİL NO · MÜVEKKİL | chosen from the client list, so a client's income can be added up; the 133 free names are matched once (by name) and the unmatched ones listed for the owner |
| DOSYA NO | optional |
| TÜR | Vekâlet ücreti · Arabuluculuk · Danışmanlık · Diğer ("(A)" in an old name becomes Arabuluculuk) |
| TUTAR | one amount in TL (net and brüt were never different) |
| AVUKAT | whose income it is, when the office wants that split |
| MAKBUZ | Kesildi · Kesilmedi |
| ÖDEME ŞEKLİ · NOT | optional |
| KAYNAK · SON GÜNCELLEME | where an old row came from (the grid cell); the stamp |

Gone: the year grid as the place where money is typed, the pointer column to it, the currency columns, separate KDV and
STOPAJ columns, and the two empty tabs. The grid's look stays as a **view**: a tab "ÖZET" in the same file, made by
formulas from the list (months down, years across, totals, change against last year), so the sheet is still readable on
its own. Agreements and instalments come back later as their own small list, when the office starts recording them; they
are what "expected against collected" needs.

Proof before any swap: for every month of every year, the sum of the new list equals the SUM cell of the old grid (the
same kind of reconciliation the Masraf move used).

### Gelir: the dashboard (Mali › Gelir)

1. **Now:** this month, last month and the change; this year so far against the same months of last year; the average of
   the last 12 months; the best month.
2. **Years side by side:** one line per year over the twelve months (and a cumulative view), so a slow or strong season shows.
3. **Year × month table:** what the grid showed, with totals and year-on-year change. A click on a month opens its payments.
4. **Clients:** the ten largest this year and overall with their share; how many clients paid each month; new against returning.
5. **By type and by lawyer**, once those columns have values.
6. **Receipts not issued:** how many payments and how much still say "Kesilmedi".
7. Later: agreed against collected, and instalments overdue.

Amounts never go to a model (the existing rule).

### Masraf: what changes

The ledger stays. Small repairs: BELGE DURUMU becomes VAR · YOK only (the stray values are corrected once); a KATEGORİ
column is added beside the free NEVİ text (Harç · Gider avansı · Tebligat ve posta · Bilirkişi ve keşif · Vekâlet harcı
ve pulu · Noter · İcra masrafı · Yol · Diğer), filled once by keywords and corrected by hand, so spending can be grouped;
the six never-used columns are hidden, not deleted, until the office decides which it wants (ÖDEYEN is the useful one: it
says when a lawyer paid from their own pocket); the old per-client tabs move to an archive file once the reconciliation
shows no difference.

### Masraf: the dashboard (Mali › Masraf)

1. **Now:** money held for clients (the sum of positive balances), money clients owe (the sum of negative ones), how many
   clients owe, spent this month, expenses without a document (count and amount).
2. **Clients:** advance, expense, balance, last movement, and how long a debt has stood (0–30, 31–90, over 90 days),
   largest debt first; "Ekstre" makes the statement for that client.
3. **Over time:** spent against received by month, and year against year.
4. **By category and by dosya:** where the money goes; the costs of one dosya in one place (for a costs claim).
5. **To fix:** rows without a date, without a document, marked "İncelenecek".

A client's page then shows both: what they paid in fees and where their expense balance stands.

### Order

1. The new Gelir file in the test folder, the 391 rows moved and reconciled; the ÖZET tab.
2. The program reads the new list; the Gelir dashboard.
3. The Masraf repairs on the copy; the Masraf dashboard.
4. The owner checks the numbers against what the office knows; then the swap in `10- OFİS TABLOLARI`.

## 4d. Full care, documents from Drive, and UYAP (owner, 24.11.2026)

### Full care on every task (built)

Every request to every model now also says: this is legal work and a small mistake can cost a right; read everything given
before starting; before answering re-read the own text and check, one by one, every name, date, amount, number and court
against its source, every quote letter for letter, every statute and article, contradictions and missing parts, whether
every part of the request was met, and whether dates and deadlines agree; mark what stays uncertain; end with "Kontrol
edilecekler" when something needs the lawyer's eye. The effort setting is the highest by default; the person may lower it
in the dropdown. This costs more time and tokens per question, by the owner's choice.

To add when documents are connected (next): the program's own second check, which does not rely on the model. The quote
check that already exists (`alintiDogrula`) compares every quoted passage with the document it names and marks
"doğrulanamadı" on the screen; a second pass can ask the model to review its own draft against the sources before the
lawyer sees it.

### Choosing documents from Drive when asking for a dilekçe (to build next)

1. **Drive through the relay** (the address list already allows it): list a folder, search by name, read a file.
2. **"Okunacak belgeler" picker** on Asistan and in "Yeni belge": opens at the dosya's own folder; a client switch shows
   that client's folders and every dosya under them; search across the whole office Drive by file name; tick one or many,
   from different folders and different clients; a running count and size; "Geçen seferki seçim". Nothing is ticked by
   default, and only ticked files are read (the existing rule). The AYH folder stays read-only.
3. **Reading the text:** Google Docs and Word files directly; PDFs, including scanned ones, by letting Google Drive itself
   convert a temporary copy to text (Drive does the character recognition), so no reader has to be shipped in the page;
   the temporary copy is removed at once. A file that gives no text is listed as "okunamadı" before anything is sent.
4. **Templates** come from the office's template folder in the same picker ("Şablonla yaz").
5. The request then carries the dosya's fields, the ticked documents and the template through the privacy gate, with the
   directions for "write a document with a template", and the answer opens as a draft in the editor. The quote check runs
   on the draft.

### UYAP and tebligat (a plan in three steps; nothing built)

UYAP's lawyer portal has no programme interface for an office to call: a lawyer signs in with e-imza, mobil imza or
e-Devlet. Storing a lawyer's UYAP sign-in or signature in the program is ruled out. What can be done, safest first:

1. **Bring in what UYAP gives the lawyer** (first): a downloaded evrak (UDF or PDF) or an exported list is dropped on the
   dosya; the program reads the court, esas, document kind and dates, proposes the tebligat record and the deadline, and
   the lawyer confirms with "Evraktan kontrol ettim" (the existing rule). No connection to UYAP at all.
2. **A browser add-on as the "plug-in"** (second): while the lawyer is signed in to UYAP in their own browser, the add-on
   reads the lists already on their screen (new evrak, tebligat, hearings, safahat) and hands them to the program, which
   shows them under Bugün as items to accept. It never signs in, never clicks, never files anything. To check before
   building: UYAP's terms of use on automated reading, and how stable its pages are.
3. **UETS (PTT e-tebligat):** it notifies by e-mail and SMS; reading those notices from the office mailbox would give an
   early warning, but needs a mail permission class the program does not hold today. Decide after steps 1 and 2.

These facts about UYAP and UETS are from general knowledge and have not been checked against their current terms.

## 4e. The screens: what is wrong and what to do (owner, 24.11.2026: "no tones, no colours, no groupings, no filters… a mess and unproved")

**Diagnosis, from the code.** The design system is there and unused: colour tokens (`src/ui/gorunum/tokens.css`), coloured
chips (`.chip.good / warn / bad / accent`), a büro badge. The screens draw every status as a plain grey chip. The Dosyalar
list has nine columns (karşı taraf, merci, esas no, durum, sorumlu, sonraki duruşma, süreli iş) but the table is 3,307 px
wide in a 996 px area, so only "Kayıt no" and "Müvekkil" are ever seen. There are two filters (durum, sorumlu), no
grouping, no sort, no counts on the tabs. Inside a dosya, Belgeler shows a bare Drive link, several buttons say "Yazma
kapalı", and "Süre listesi okunmadı" appears although the list is read.

**Dosyalar list (sketch shown to the owner).** Counts on the tabs; one search over client, other side, court, esas and
kayıt no; saved views as chips ("Benim dosyalarım", "Bu hafta duruşmalı", "Süresi yaklaşan") beside status chips; group
by client (also by lawyer, court or status) with the group's count and what is coming up; sort by next hearing; each row
two lines (what the case is and the other side; court and esas), a coloured status (Derdest blue, İstinaf / Yargıtay
amber, Karara çıktı green, Kapandı grey), the next hearing with its urgency in colour (tomorrow red, within a week
amber), and the lawyer's initials. On a phone the same rows stack as cards.

**Dosya page.** A header that says at a glance what the case is, where it stands and what comes next (status in colour,
next hearing, open deadline, lawyer); the stage line as a real stepper; then four working areas, each proved on the
copies: **Belgeler** (the files of the dosya's Drive folder listed in place, open, upload, "Yeni belge", "Şablonla yaz",
saved documents with their state), **İş** (tasks, notes, deadlines with their buttons working), **Mali** (this dosya's
fees and expenses), **Geçmiş** (the activity line). The side panel keeps Bilgiler and the Agent, where documents are
ticked and a draft is written into the editor and saved to the dosya's folder.

**The same pass for every screen:** status and urgency in colour, counts, grouping, filters that match how the office
looks for things, empty states that say what to do, nothing that says "Yazma kapalı".

**How it is proved.** A checklist per screen in this file; every row tried on the copies in a real browser (and at phone
width), ticked only when the sheet or the Drive folder shows the result. The dosya chain is the first one: open a dosya →
see its Drive documents → tick some → ask for a dilekçe with a template → read the draft → save it to the folder → the
BELGE KAYITLARI row appears.

**On a design tool (Sketch, Figma):** not needed to get there. The program already has its own design system in code;
the work is applying it. Sketches are drawn here and agreed before a screen is rebuilt.

## 4f. Pop-ups, drop-downs and windows on every screen (owner, 24.11.2026: "fix all screens, all pop-ups, everything able to be resized easily")

**What was wrong.** Every pop-up was the same bare box: no title bar, no close button, no padding, labels and fields
running into each other, drop-downs drawn by the browser. "Yeni" was the worst case (the owner's screenshot).

**Done 24.11.2026.**
- One shared window, `src/ui/ds/Pencere.tsx`: title, close button, Escape closes, the body scrolls, the bottom-right
  corner is dragged to resize, and the size a person gives a window is remembered on that device. On a phone it is a
  full-width sheet from the bottom.
- "Yeni" moved onto it: what is being added is a row of tabs, the form sits under it, buttons at the bottom right.
- Every other pop-up (takvim, duruşma sonucu, mali, belge, belge seçici, büro, neden, resmî tablolar, içtihat kararı,
  oturum sonu) moved onto the same window; short pairs of fields (date and time, amount and date) sit side by side.
  Looked at on the copies: Yeni, Takvim kaydı, Okunacak belgeler.
- Every drop-down in the program now has one look (also the ones that had no style at all).
- Asistan: the empty middle column that only said "Kaydedilmedi. Yazma kapalı." is gone; the document pane appears
  when a draft is opened as a document, and can be dragged wider.

**Left (in order).**
1. Side panels and split screens: every divider draggable, widths remembered (dosya page, belge window, Asistan).
2. A pass per screen with a checklist here: every pop-up and drop-down opened at desktop and phone width, long lists
   scroll inside the window, the keyboard works (Tab order, Enter sends, Escape closes), nothing is cut off.
3. Dead entries removed or built: the six "Yeni" kinds without a form, every button that says "Yazma kapalı".

## 4g. One sign-in that connects everything (owner, 24.11.2026)

**The wish.** A lawyer signs in once with Google and Drive, Gmail, Calendar and Sheets are all there; at sign-out it
all goes away.

**Where it stands.** Sheets and Drive already work this way: the lawyer signs in with Google (identity only), and the
office's one approval, held by the relay, serves the office's sheets and folders to every signed-in member. Nobody
connects anything. Sign-out clears the session; nothing stays in the browser.

**What is missing, and the design.**
- **Office calendar** (hearings, deadlines): add Calendar to the office approval. The owner approves once more; every
  member then has it at sign-in. No per-person step.
- **Each lawyer's own Gmail and own calendar**: these belong to the person, so Google asks that person once. The
  design is one Google screen at the very first sign-in that asks for everything together (identity + own calendar +
  mail); the relay keeps that person's permission on Google Cloud (Secret Manager), never in the browser. Every later
  sign-in is one click with no questions. Sign-out ends the session and the relay stops using the permission;
  "Bağlantımı kaldır" in Ayarlar revokes it at Google for good.
- **Cost of mail access.** Reading mail is a class of permission Google treats as "restricted". Without Google's paid
  security review the app stays "unverified": it works, limited to 100 people, and each lawyer sees Google's warning
  page once at first sign-in. Sending mail only is a lighter class. So the first decision is what mail is for:
  *send from the program* (light), or *read incoming mail* such as tebligat notices (restricted). Start with send +
  calendar; add reading only if the UYAP/UETS plan (§4d) needs it.

**Decided 24.11.2026 (owner): read and send.** The first sign-in asks for reading and sending mail and the person's
calendar together. Consequences accepted with it: the app stays "unverified" (Google's warning page once per lawyer,
at most 100 people) unless the paid security review is done later; the relay must hold each person's permission
encrypted on Google Cloud and never hand mail to the browser beyond what the screen shows; mail text passes the same
privacy gate as documents before it reaches a model.

**Order.** Office calendar through the relay → the one-screen first sign-in with own calendar and mail-send → Ayarlar
shows what is connected, with one button to remove it.

## 4h. A middle store between the program and the sheets (owner's thought, 24.11.2026; assessed, not built)

**The thought.** Keep the day's work in a fast store on Google Cloud; once a night, at 00:00, write everything to the
Google Sheets, carefully and completely.

**Assessment: feasible, free at this size, and it would remove most of today's weak points.**

| Today (sheets are the store) | With a middle store |
|---|---|
| Opening reads 6 files, 36 tabs | One read, well under a second |
| A write takes about 4 s and can meet a conflict | A write takes a fraction of a second; the store locks properly |
| Two devices can take the same new number (4a.3) | Cannot happen: numbering is one transaction |
| Sheets' request budget can refuse | Not involved during the day |
| Loose cells ("Kesilmedi" read as yes/no, text in number columns) | Cleaned once on the way in, typed from then on |
| No live update between devices | A change shows on the other screen at once |

**What it would be.** Firestore in the same Google Cloud project, in Europe. The always-free allowance (1 GB,
50,000 reads and 20,000 writes a day) is far above this office's use (about 2,500 rows in all). Cloud Scheduler (three
jobs free) starts the nightly run. Nothing new for a lawyer to see or sign in to.

**The nightly run, built so it cannot half-finish.** (1) Take a snapshot of the store. (2) Read each sheet. (3) If a
sheet was changed by hand since last night, stop for that sheet and list the differences for the owner; never
overwrite. (4) Write only the changed rows, one batch per file. (5) Read the sheet back and compare every cell with the
snapshot. (6) Record the result; any difference shows as a banner to the owner in the morning and the run repeats. A
"Şimdi eşitle" button does the same on demand, so the sheets need not be a day behind when someone wants them.

**The one rule that makes "perfect" possible.** The program becomes the only writer; the sheets become the office's
readable ledger and backup, protected against typing. If people keep editing the sheets by hand, every night has
conflicts to judge, and no design makes that flawless. Hand edits can still be brought in on purpose ("Tablodan al").

**What it costs.** It replaces the data layer (`src/veri`, the executor, conflict handling) and changes the rule in
`docs/MIMARI.md` that the sheets are the source of truth. The screens, the commands and the rules of the office stay.
It is a phase of its own, not a patch.

**Recommendation.** Do it, after the screens are finished and before the office moves over, in three proofs on the
copies: (a) import the copies into the store with a cleaning report (every cell that had to be interpreted is listed);
(b) run the whole program and its 22 journeys on the store; (c) run the nightly write to the copy sheets for a week and
compare cell by cell each morning. Only then decide. Until that decision nothing here changes how the program works.

## 4h-b. The office database in full: what it holds, and what it does to Ayarlar and the bağlantı dosyası (owner, 24.11.2026; design, nothing built)

### What is stored

**1. Everything the sheets hold today, one collection per tab, every field typed.**

| Today (sheet · tabs) | In the database |
|---|---|
| OFİS DOSYA LİSTESİ · davalar, icra, soruşturma, arabuluculuk, emekli | `dosyalar` (one collection, a kind field), each with its sides, court, esas, status, stage, lawyer, Drive folder, links to müvekkil and to earlier / related dosya |
| MÜVEKKİL LİSTESİ | `muvekkiller` (person or company, contact, status, conflict notes) |
| DURUŞMA LİSTESİ | `durusmalar` (date and hour as a real time, court, dosya, who goes, result, next date) |
| OFİS GELİR TABLOSU | `anlasmalar`, `taksitler`, `tahsilatlar`, `makbuzlar` (money in kuruş, e-SMM as cut / not cut / not needed) |
| MASRAF DEFTERİ | `masraflar` (who paid, for which dosya, passed on to the client or not, collected or not) |
| KCD UYGULAMA KAYITLARI · 11 tabs | `gorevler`, `notlar`, `sureler`, `toplantilar`, `ozetler`, `emsaller`, `belgeKayitlari`, `yazismalar`, `tebligatlar`, `resmiTablolar`, `islemGunlugu` |

**2. What the bağlantı dosyası holds today** (see below): offices, people, folders, calendars, numbering, settings.

**3. What has no proper home today** and is lost or stuck on one device:

| New in the database | Today |
|---|---|
| Each person's choices: model and effort, saved views and filters, window sizes, light / dark | In that one browser; gone on another device |
| Profile: name, role, photo (the picture itself in Drive, its link here) | No photos; role in a sheet |
| Asistan conversations, per dosya, kept 30 days | In memory; gone on refresh |
| Drafts being written (autosaved every few seconds) | "Sayfa yenilenince silinir" |
| Agent results: dava özeti with its sources, emsal candidates with their scores, the citations of a draft | Only the summary text |
| The history of every record: who changed what, before and after, with undo | A log tab, partial |
| UYAP inbox items and their states; tebligat follow-up | Nothing |
| Reminders and what was shown to whom | Nothing |
| Model use per person and day; sign-ins | Relay memory, lost at restart |
| Hukuki gündem of each day; rate and tariff tables with their dates | A sheet tab / nothing |
| The nightly run: what was written to which sheet, the comparison result, the backup's size and row counts, hand edits found | Does not exist |
| Numbering (the next D-, M-, E- number), taken inside one transaction | A sheet cell; two devices can take the same number |

**Never in the database:** API keys and Google permissions (Secret Manager; the database keeps only name, provider,
last four characters, who, when); the documents themselves (Drive; the database keeps name, kind, date, link, which
dosya); the case-law collection (its own machine).

### How the program reaches it

Only the relay talks to the database, with its own service account; a browser can never read it directly. This moves
the permission rules (who may see income, who may change the team) from the browser to the server, where they cannot
be bypassed. A change made on one device is pushed to the others. The Sheets calls of the page disappear; Sheets are
written only by the nightly run.

### What happens to the bağlantı dosyası

Today the program cannot start without it: it says which sheets, tabs, folders, calendars, people and settings exist.

| Its tab | Where it goes | Why |
|---|---|---|
| SÜRÜM | The database's own version number | Upgrades are applied by the program, in order |
| BÜROLAR | `burolar` | A setting, edited in Ayarlar |
| EKİP, E-POSTA | `kisiler` | Sign-in is checked here; adding a lawyer by Gmail is instant |
| ETKİN | Dropped; presence comes from live connections | It was a workaround |
| KLASÖRLER | `ayarlar.klasorler` | Which Drive folders the office uses, and for what |
| TAKVİMLER | `ayarlar.takvimler` | Same |
| NUMARALAR | Counters inside the database | Safe numbering |
| AYARLAR | `ayarlar` | One place |
| TABLOLAR, SEKMELER | `esitlemeHaritasi`: which collection is written to which sheet and tab at night | The only part that still concerns sheets |

So after the cut-off day the bağlantı dosyası is **not needed to run the program**. Until then it is the source the
import reads. Afterwards the nightly run may write a read-only sheet "KCD AYARLAR (kopya)" so the office can still see
its settings in a sheet; nothing reads it.

### What happens to Ayarlar

| Today | With the database |
|---|---|
| **Bağlantı ve durum**: "Tablolara bağlan", "Yeniden oku", 6 files · 36 tabs report, "Tablo düzenini denetle", profile switch | **Veri ve eşitleme**: the database's state; last night's run per sheet (written, compared, differences); "Şimdi eşitle"; last backup (date, size, rows) and "Yedekten geri yükle" for the yönetici; hand edits found in a sheet, each to accept or discard; data findings, each fixed in place |
| **Büro ve ekip**: reads and writes the EKİP sheet | Same screen on the database: add by Gmail, role, office, photo, make passive; takes effect at once |
| **Ben** | Profile and photo; own choices that follow the person to every device; what is connected (Gmail, calendar) with "Bağlantımı kaldır" |
| **Asistan** | Keys (as now), office instruction, style samples, own model use |
| — | **Yönetim** (yönetici only): who signed in, model use per person, the history of changes with undo, the cut-off day steps, spending against the free limits |
| "Bu bilgisayarın anahtarı", pasting a connection file, "Nasıl açalım?" | Gone |

### Cost and the no-bill rule

Firestore's always-free allowance (1 GB stored, 50,000 reads and 20,000 writes a day) is far above four lawyers' use:
a working day is estimated at a few thousand reads and a few hundred writes. Because the project has billing switched
on for the trial, anything beyond the free allowance would be charged, so: a budget alert at a very low amount, a
daily count shown in Yönetim, and reads designed per screen (one query, not one per row). **Switching Firestore on is a
new Cloud service and waits for the owner's yes** (`AGENTS.md`).

### What must be decided before building

**Decided 24.11.2026 (owner: "yes we can switch").** Done the same evening: Firestore service enabled in
`kcd-hukuk-515707`; the database `(default)` created in **europe-west1 (Belgium)**, the same region as the hosted
service, native mode, **delete protection on, point-in-time recovery off** (that is a paid extra); the hosted service's
own account `kcd-aktarici@` given the database-user role, so only the relay can reach it and no browser can; a budget
alert "KCD Hukuk · düşük uyarı" of 100 TRY a month on the project with e-mails to the billing owner at 10, 50 and 100
percent (it counts what would really be charged, after the trial credit). The database is empty; nothing in the
program uses it yet. The location cannot be changed later.

1. ~~Yes to switching Firestore on~~ — yes (above).
2. The cut-off rule: from that day the sheets are protected and nobody types into them.
3. How long conversations and history are kept (proposal: conversations 30 days, history for the life of the dosya).
4. Whether the office wants the read-only settings sheet.

## 4i. Thought through as a lawyer: emsal while writing, UYAP, and every screen's life cycle (owner, 24.11.2026)

The owner: "think like a real lawyer… all screens would be used by real people… clean, flawless, complete, with logic
and life cycle." This section is the design; the tasks are in `docs/PLAN.md` Phase 5.

### A. Emsal karar while writing a dilekçe

What a lawyer does by hand today: reads the file, names the legal question, searches, opens twenty decisions, keeps
three, copies the künye and one passage, and worries whether the quote is exact and whether a contrary decision exists.
The program does the same steps, in the open, and the lawyer decides at each one.

1. **"Emsal bul"** in the document window (and in the Agent panel of a dosya). The Agent reads the draft and the
   dosya's summary and states the **legal questions** it sees (two to four), each with the search words it will use.
   No names, no identity numbers: the search words pass the privacy gate. The lawyer edits or adds a question.
2. **Search** in the office's own machine (Yargıtay, then Emsal, Danıştay, AYM). About thirty candidates per question.
3. **Suitability 0–100** for each candidate, from a fixed rubric so that scores mean the same thing every time:
   same legal question 40 · similar facts 25 · weight of the court (İBK and HGK above a daire, a daire above BAM, BAM
   above a local court; the right daire for this kind of case) 15 · how recent 10 · how clearly reasoned and quotable
   10. Beside the score: one sentence of why, and **lehe / aleyhe / nötr** for our side. Contrary decisions are shown,
   not hidden: a lawyer must know them. The score is the model's estimate and is labelled so.
4. **Open the whole decision** beside the draft. Künye on top (daire, esas, karar, tarih). The passage the Agent
   found relevant is highlighted and scrolled to; "sonraki ilgili bölüm" steps through the others; a find box
   searches the text. A passage is highlighted only if it is found word for word in the stored text.
5. **"Dilekçeye ekle"**: the lawyer selects text (or takes the highlighted passage) and it goes in at the cursor, in
   the office's citation form: künye, then the passage in quotation marks, unchanged. The program, not the model,
   copies the words. A summary in the lawyer's own sentence can be asked for separately and is never put in quotes.
6. **The draft remembers its citations.** Before saving or exporting, **"Atıf kontrolü"** re-reads every cited
   decision: the künye exists, the quoted words are still found exactly. Anything that fails is marked in the draft.
7. **Kept for next time.** A decision that was used is saved to the dosya's Emsal list and to the office's Emsal
   library with its legal question as a tag, so the next similar case starts from the office's own choices.

Life cycle of a candidate: *aday → incelendi → eklendi* or *elendi* (with one word why). Honest limits, shown on the
screen: the collection is not every decision; a later İBK or a change of law can overrule what is found; the lawyer
reads the decision before relying on it.

### B. UYAP

**What is possible.** UYAP gives lawyers no program interface. The Avukat Portal is entered with e-imza or mobil imza,
which the program must never hold. So "connecting UYAP" cannot mean a server that logs in for the lawyer. It can mean
three things, and the tab shows which of them each person has.

| Level | How it connects | What the lawyer does | State |
|---|---|---|---|
| 1. Bring in | Files downloaded from UYAP (evrak .udf / .pdf, a dosya's zip, safahat) dropped on the UYAP tab or into the "UYAP Gelen" Drive folder | Download in UYAP, drop here | Always available; build first |
| 2. Browser add-on | An add-on in the lawyer's own browser. While the lawyer is in the Avukat Portal it offers "KCD'ye gönder" for the dosya, evrak, safahat and duruşma lists on the page | Install once; sign in to UYAP as always | After checking UYAP's terms of use; UYAP page changes can break it |
| 3. e-Tebligat notice | The lawyer's mail (reading mail is decided, §4g) is watched for UETS "tebligat geldi" notices | Nothing | After §4g |

**The UYAP tab** (always there; a line at the top says "Bağlantınız: dosya getirerek / eklenti kurulu / e-tebligat
bildirimi açık"):
- **Gelen**: everything brought in, newest first, with its state.
- **Tebligatlar**: each with the date it arrived, the date it counts as served, and the last day of the period.
- **Duruşma farkları**: where UYAP's hearing dates differ from the office's duruşma list.
- **Gönderilecekler**: drafts ready to be filed.

**Life cycle of an incoming paper.**
1. *Geldi*: the file is read (UDF text directly; PDF and scans through Drive).
2. *Tanındı*: court, esas no, kind of paper (tensip, bilirkişi raporu, cevap dilekçesi, ara karar, gerekçeli karar,
   tebligat, duruşma zaptı), its date. Shown for correction.
3. *Eşleşti*: matched to a dosya by court and esas no. No match: "Hangi dosya?" with the closest ones, or "Yeni dosya aç".
4. *Öneriler*, each one a tick box, nothing written before the lawyer confirms:
   - file it in the dosya's Drive folder under the office's naming;
   - a **süre** from the office's deadline rules (cevap 2 hafta, istinaf 2 hafta, bilirkişi raporuna itiraz 2 hafta,
     …) counted from the service date, with the rule named;
   - for e-tebligat: served at the end of the fifth day after it reached the address; the period starts then. The
     screen shows both dates and the arithmetic;
   - the next hearing date into the duruşma list and the calendar;
   - a görev for the responsible lawyer; a short summary of the paper in the dosya's history.
5. *Onaylandı → dosyalandı*: written in one command, undoable, logged.
6. *Kapandı* when its süre is done or it needed none.

**Life cycle of an outgoing dilekçe.** *Taslak* → *kontrol* (empty fields, Atıf kontrolü, attachments listed) → *UDF
hazır* ("UYAP'a yüklemek için indir"; the lawyer signs and files in UYAP) → *sunuldu* (the lawyer marks the date and
evrak number, or the add-on reads it) → the next expected step becomes a watch item (karşı tarafın cevabı, tensip).

**Never:** the program does not sign, does not file, does not keep UYAP passwords, e-imza PINs or sessions.

These statements about UYAP and UETS rules are from general knowledge; the periods and the fifth-day rule are
confirmed against the office's 27 deadline rules and current law before they are built.

### C. Every screen, by what a lawyer comes to do

| Screen | Why the lawyer opens it | The item's life | Must never happen |
|---|---|---|---|
| **Bugün** | "What must I do today, what is about to be missed?" | A due item: yaklaşıyor → bugün → gecikti → yapıldı / ertelendi (with reason) | Six hundred old hearings drowning today's two; a missed süre not on top |
| **Dosyalar** | Find a case in seconds; see which need attention | açıldı → derdest → karar → istinaf / temyiz → kesinleşti → kapandı → arşiv | A closed case looking open; the same case twice |
| **Dosya** | Everything about one case and the next step | Belgeler, süreler, duruşmalar, görevler, mali, geçmiş, each with its own life | A button that does nothing; a document that cannot be opened in place |
| **Müvekkil** | Who they are, their cases, what they owe | aday → müvekkil → pasif; çatışma kontrolü at the start | A conflict of interest noticed after the vekâlet |
| **Takvim** | Hearings and deadlines by day and week; who goes | planlandı → hazırlık → yapıldı → sonucu girildi (ertelendi → new date) | A hearing without its result; two lawyers in two cities at one hour unnoticed |
| **Belgeler** | Write, find, send | taslak → kontrol → son hâl → imzalandı / sunuldu → tebliğ | A quote that is not in the source; a draft lost on refresh |
| **Mali** | Who paid, who owes, what the office spent | anlaşma → taksit / tahsilat → makbuz (e-SMM) → kapandı; masraf: yapıldı → müvekkile yansıtıldı → tahsil edildi | Money typed twice; a makbuz not cut and not noticed |
| **Hukuk** | Find law and decisions; calculate | arama → karar → emsale kayıt; hesap → dosyaya kayıt | A calculation on an outdated rate without saying so |
| **Asistan / Agent** | "Read these and write / check / find" | soru → belgeler → taslak → kontrol → belge olarak aç → kaydet | An answer that invents a decision or a date; a failure with no reason |
| **UYAP** | Bring in what the court sent; send what we wrote | §B above | A tebligat seen late; a süre counted from the wrong day |
| **Büro / Ayarlar** | People, permissions, keys, what is connected | davet → üye → pasif | Someone who left still able to sign in |

### D. The Dosya page (owner's screenshot, 24.11.2026: "this screen is ugly… an Agent tab that summarises what this dava is about and what stage, once, saves it, and I can update it by hand")

**What is wrong today.** The stage line is eight empty circles; "Süre listesi okunmadı" although it is read; the süre
form is a row of loose boxes; Belgeler shows a bare Drive address and "Kaydedilmedi. Yazma kapalı."; the side panel is
a long form of mostly empty lines; the Drive folder is a raw link running off the panel.

**The page as a lawyer needs it.**
- **Header**: what the case is, court and esas, status in colour, the responsible lawyer, and one line "Sıradaki:
  24.11.2026 10:30 duruşma" in the urgency colour. Actions that work: Müvekkile yaz, Yeni belge, İşlemler.
- **Dava özeti (new, at the top).** Written once by the Agent from the dosya's own documents and sheet rows, then
  **saved with the dosya**, so it is there for everyone and costs nothing to show again. It says, in the office's
  plain Turkish: what the dispute is and what is asked; who the sides are; what has happened so far in order; **the
  stage now**; what comes next and by when; open risks and missing papers. Under it: who wrote it and when ("Agent ·
  24.11.2026 · 6 belge okundu" or "Elle düzenlendi · GC · 25.11.2026").
  - **"Özeti yaz"** when there is none; **"Güncelle"** later: the Agent reads only what is new since the last
    summary and proposes the changed lines, shown as before / after; the lawyer accepts or edits.
  - **"Düzenle"**: the lawyer changes the text by hand at any time; a hand edit is never overwritten without being
    shown.
  - The stage the summary names can be applied to the stage line with one click (the lawyer confirms).
  - A note when new papers arrived after the summary: "Özetten sonra 2 yeni belge var · Güncelle".
  - Kept in the office's own records (a row per dosya in KCD UYGULAMA KAYITLARI: text, date, author, the documents
    it was based on), through a command like every other write, undoable.
- **Stage line** as a real stepper with the current stage filled and dated.
- **Belgeler** listed in place from the Drive folder (name, kind, date), open, tick for the Agent, upload, "Yeni
  belge", "Şablonla yaz".
- **İş**: süreler, görevler, notlar with working buttons; the süre form as a proper small window.
- **Mali** and **Geçmiş** for this dosya.
- **Side panel**: Bilgiler showing only filled fields (the rest behind "Tümünü göster / Düzenle"), **Agent** (ask
  about this case; Emsal bul; the summary's source list), **Belge** (the writing window beside the case).

### E. Hesaplamalar (owner, 24.11.2026: "calculators are not good or detailed, and they should be")

A lawyer does not trust a number without its working. Every calculation therefore has the same four parts:
**inputs** asked in the order a lawyer thinks of them, with the dosya's own dates and amounts offered; **the working**
shown line by line (each period, its rate, its days, its amount) so it can be checked and put in front of a court;
**the basis** (which law, which tariff or rate table, in force from which date); and **what to do with it**: save to
the dosya, copy as a paragraph for a dilekçe, print, or redo with one input changed.

| Calculation | What "detailed" means here |
|---|---|
| Faiz | Yasal, ticari avans, sözleşme; rates that changed over time split into periods, each on its own line; partial payments deducted on their dates (TBK 100) |
| İşçilik alacakları | Kıdem (tavan of the exit date, damga), ihbar (weeks by seniority, gelir and damga), fazla mesai, yıllık izin, UBGT; brüt and net; giydirilmiş ücret built from its parts |
| Harç ve gider avansı | Başvurma, peşin, karar ve ilam, istinaf and temyiz; nispi and maktu by this year's tariff; what is paid now and what later |
| Vekâlet ücreti | AAÜT of the year of the judgment: maktu by court, nispi by brackets shown bracket by bracket, icra, seri dava, kısmi kabul for both sides |
| İcra dosya hesabı | Asıl alacak, takip öncesi and sonrası faiz, tahsil harcı by stage, vekâlet, masraf; partial collections in order; the balance on any date |
| Kira artışı | Twelve-month TÜFE average of the renewal month; five-year rule; the new rent and the difference owed |
| Tazminat | Destekten yoksun kalma and iş göremezlik with the life table and method named; değer kaybı; marked as an estimate that an expert will redo |
| Others | Miras payı by heirs present, infaz and koşullu salıverme, arabuluculuk ücreti, zamanaşımı and hak düşürücü süre |

Rates and tariffs live in Resmî tablolar with their yürürlük dates; a result made with a table that has not been
updated for the date in question says so in red. Each formula is confirmed by the office against a worked example
from a real (closed) file before it is offered, and its tests keep that example.

**How each screen is finished.** One screen at a time: (1) the lawyer's tasks on it written as a checklist here;
(2) a sketch agreed with the owner where the layout changes; (3) built (cheaper model, from a full brief); (4) every
row of the checklist tried on the copies at desktop and phone width by the main session; (5) merged only when the sheet
or Drive shows the result.

## 4j. Audits, screen by screen (the eight questions of `docs/PLAN.md`)

### Bugün (walked 24.11.2026: local copies at desktop and phone width; hosted at desktop)

1. **Logic.** A day's rows come from duruşmalar (their date), süreler (the safe last day, else the last day), görevler
   (their due day); a closed süre or görev is absent; "Benim" = I am responsible for the record or its dosya, or nobody
   is. Urgency: red at three days or less, amber at seven. *Open:* the default is whatever the person chose last; a
   new person starts on "Benim" — to confirm. A toplantı is told from a görev by its kind; no toplantı existed on the
   copies to see it. A hearing shows the court as its title: the müvekkil would be more useful first — to change.
2. **Flow.** A row opens its dosya; a görev is ticked in place; "Sonucu gir" on today's hearings. *Missing:* nothing
   leads from a hearing to preparing it (the dosya's Agent); no "yeni görev / süre" from this screen.
3. **Integrations.** Sheets (through the page's one read); Resmî Gazete through the relay — worked on the hosted site;
   on a weekend it shows the last issue; unreachable shows the service's own sentence. Calendar is not read here yet.
4. **Redundancy.** Takvim shows the same hearings by week: Bugün is the list of what is mine and near, Takvim the
   calendar of everything — both stay, but the row and its colours must be one component (today two). Hukuk › Gündem
   shows the same gazette in full: Bugün links to it.
5. **Data.** The only write is ticking a görev (a command, undoable, logged). Counts are counted from the same rows
   that are shown.
6. **Edge cases.** No rows: one sentence. Eight overdue rows: folded to five. The copies hold many görevler made
   automatically long ago ("… duruşmasına katılım (Drive incelemesi — kontrol edin)") that are all overdue: a matter of
   cleaning the data, proposed as a bulk "kapat" on the work-off screen. 619 old hearings without a result: one line.
7. **Permissions and privacy.** Everyone sees everyone's agenda under "Herkes" (the office is four people; to
   confirm). Nothing leaves the office: the gazette request carries only a date.
8. **Speed.** Opens with the page's read; the gazette is a second request (kept by the relay for the day).

### Asistan page (walked 24.11.2026: local at desktop and phone width; hosted at desktop with the NVIDIA key)

1. **Logic.** A request = job + the lawyer's sentence + ticked documents + optional şablon; the privacy gate removes
   income amounts and 11-digit numbers before anything is sent; the draft is named after the kind of paper
   ("Kira Bedelinin Tespiti Davası Dilekçesi" on the test).
2. **Flow.** Six cards fill the box without sending → Gönder → the answer streams → "Belge olarak aç" splits the page →
   edit, save → "Belgeyi kapat" returns to the conversation. All walked on the hosted site; the request took about
   90 s. *Missing:* choosing a dosya as the context from here ("Bağlam: tüm büro" is fixed), so a draft made here goes
   to the "dosyasız" folder.
3. **Integrations.** Model (answer, slow, empty, stopped, no key — each has its sentence); Drive picker; Drive save.
4. **Redundancy.** The same conversation component serves the dosya's Agent panel; the cards are the same six. The
   page is for work that belongs to no dosya yet; with a dosya chosen it should hand over to that dosya's panel
   instead of being a second way to do the same thing — to build with the dosya chooser.
5. **Data.** Nothing is written until "Drive'a kaydet". The conversation lives in memory and is gone on refresh (the
   database stores it).
6. **Edge cases.** No key: a clear line and a link to Ayarlar. In the split view the model drop-down is cut short at
   1280 px — to tidy. Fifteen documents is the limit, said in words.
7. **Permissions and privacy.** What leaves the office: the request text and the text of ticked documents, to the
   provider of the chosen key, after the gate. The note under the composer says so once.
8. **Speed.** The page itself is instant; the model decides the rest (first words 50–90 s with the NVIDIA model).

## 4k. Where everything runs and how the owner manages it (asked 24.11.2026)

Everything runs inside **one Google Cloud project, "KCD Hukuk" (`kcd-hukuk-515707`)**, owned by the office account,
reached at console.cloud.google.com with that account. Two things live outside it: the code (GitHub, private
repository `udaykalkal/kcd-hukuk`) and the office's own files (Google Drive and Sheets).

| What | Where in the console | What the owner can do there |
|---|---|---|
| The program itself (page + relay) | Cloud Run › service `kcd-hukuk` (europe-west1) | see it is up, read its log, go back to an earlier version ("Revisions" › "Manage traffic") |
| Case-law search machine | Compute Engine › VM instances › `kcd-ictihat` | stop / start it (stopped, it uses almost no credit; İçtihat then says it cannot search) |
| Office database | Firestore › `(default)` | look at the data once it is in use; never edit by hand |
| Keys and permissions (Google approval, session secret, API keys) | Security › Secret Manager | see that they exist and when they changed; values are not meant to be opened or edited |
| Sign-in screen (name, logo, who may sign in) | Google Auth Platform › Branding / Audience | upload the logo; the list of lawyers is NOT here, it is in the program (Ayarlar › Büro ve ekip) |
| Money | Billing › Reports, Budgets & alerts | see what was spent from the credit; the 100 TRY alert; "Upgrade" is the only button that can ever lead to a charge |
| Logs of everything | Logging › Logs Explorer | who signed in, errors, model calls (never their text) |
| Publishing | GitHub › `udaykalkal/kcd-hukuk` › Actions | each change is checked and published there by itself; a red run means that change did not go live |

Day to day none of this needs opening: the program's own **Yönetim** panel (planned, 4a.4) will show the same things
in plain Turkish (is everything up, last publish, last night's sync and backup, use against the free limits, model use
per person) with the two safe actions (stop / start the case-law machine, go back one version).

## 4l. Export to Excel: what it holds, who may, privacy (26.11.2026)

- **Where:** Ayarlar › Veri › "Verileri dışa aktar". Only a yönetici can open it; everyone else sees the card dimmed with "Dışa aktarmayı yönetici yapar".
- **What it holds:** the tables the signed-in person's session has read, one sheet per table, plus the first sheet "Okunuşu" (the
  guide: sheets, row counts, column meanings, the selection, time, who, version). It reads from the program's own store, which is
  the same whether the office works on the Google Sheets or on the database, so nothing changes when the source is switched.
  A sheet with no schema (a Gelir year grid, an old masraf client tab) is written as the cells it holds.
- **Columns:** the contract's Turkish headings (`docs/sozlesme/`); only the columns the real sheet has. Beside each müvekkil / dosya id a
  readable name column ("Müvekkil adı", "Dosya adı") is added. "Kimlik sütunlarını da yaz" off drops the id columns and keeps the names.
- **Cells:** money is a number in TL with two decimals (number format `#,##0.00`, shown 1.234,56 on a Turkish Excel); dates are real
  dates (gg.aa.yyyy); yes/no is Evet/Hayır. Every text is stored as an inline string, so a cell starting with `=`, `+`, `-` or `@` is text and never a formula.
- **Date range:** applies to a table's own record date (the first date field of its contract: dava tarihi, duruşma tarihi, tahsilat
  tarihi …). Tables with no date, and rows with an empty date, are always written.
- **Safety:** it only reads. It writes nothing to a sheet, to Drive or to the database, and deletes nothing; the one thing written is the
  audit line "Dışa aktarıldı · N tablo · M satır" in ETKİNLİK (shown in Ayarlar › Yönetim › Denetim kaydı, type "Dışa aktarma").
- **Privacy:** the file holds client information (names, phones, amounts). It is built in the browser and downloaded to that device;
  the program does not keep a copy. The window says so. Whoever exports must store it safely and not share it. Over 500,000 rows the window warns before it starts.

## 5. How it is maintained

There is no screen-lock setting (owner, 26.11.2026). Only the 2-hour idle sign-out and "Ortak bilgisayar" protect an unattended computer.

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
| 1 | **Speed.** One command = about 20 requests in strict sequence, 14 seconds, each request about 0.8 s. (Correction: the first note blamed the program's own pacing; the request budget does not pace, it only refuses. Why those requests took 0.8 s instead of the usual 0.27 s is not explained; a later run of the same command measured 0.27 s each.) The whole client tab (119 KB) is read five times in one command | design |
| 2 | **Half-written row possible.** One row's cells go out as three separate writes. **Fixed 24.11.2026 (4a.2):** one batched request per file | design (4a.2) |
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

Steps 1–3 need no new account and no decision from the owner. Step 4 needs billing on the Google Cloud project and the
private repository (§4).

## 11. The whole programme (owner, 24.11.2026: "test and audit almost everything, improve everything")

Work is done in this order; each line ends with a check a lawyer could repeat on the copies.

| Stage | What | Done when |
|---|---|---|
| A. Foundation | Sign-in with Google (built), Cloud Run, Cloud Build, secrets, backup, the owner's control panel, each person's model key | a new computer needs only a browser; the Mac can be switched off |
| B. Trust | Fast and whole writes, the per-file lock, the data-reading defects (§9: 1–6, 9) | a command takes under 2 seconds; two people cannot overwrite each other; Bugün shows tens of items |
| C. Every screen, one by one | Bugün, Dosyalar, Dosya, Müvekkil, Takvim, Mali (Gelir, Anlaşma, Masraf), Belgeler, Hukuk, Asistan, Ayarlar: for each, every button either works on the copies or is removed; every "Yazma kapalı" stub is finished or taken out | a written checklist per screen in this file, each row tried on the copies and ticked |
| D. Outside services | Drive (documents, folders), Calendar (hearings), the model (Asistan, privacy gate), Word and UDF files opened in Word and in the UYAP editor | each proved on test folders and a test calendar |
| E. Devices | Two people at once, an iPhone, a Windows laptop, a slow connection, a lost connection | the waiting list and conflict screens behave as written |
| F. Law | The 27 deadline rules confirmed by a lawyer; the calculators checked against known cases | each rule marked confirmed in the program |
| G. Rehearsal and go-live | A normal office day on the copies; then the real sheets read-only for a week; then writing, Masraf last | plan 4.2–4.3 |

- **Evening:** the owner set the target: everything on Google Cloud, sign-in with Google, each person's own model key, a
  control panel, and a full audit of every screen (§4, §11). Checked: the Google Cloud project has no billing account;
  this Mac has no `gcloud` and no Docker, so publishing has to run in Cloud Build.
- **Sign-in built and tested (9 relay tests, 6 new program tests):** signed cookie, EKİP check, the program page withheld
  from a stranger, owner-only office approval, person chosen from the proved e-mail, connect at open. Relay settings now
  also come from the environment (`KCD_ISTEMCI_ID`, `KCD_ISTEMCI_SIRRI`, `KCD_BAGLANTI`, `KCD_TABLOLAR`,
  `KCD_YONETICILER`, `KCD_OTURUM_SIRRI`), which is what Cloud Run will use. Owner named locally: `asenadogan@gmail.com`.
- **Sign-in tried live:** "Google ile giriş yap" → the program opened already connected and greeted the person by name;
  no password box, `KCD HESAPLAR` not read. Small flaw: while it connects by itself the first screen still says
  "Tablolara bağlanın" for a few seconds instead of "okunuyor".
- **4a.2 done: one write request per file.** The plug has `yazCok` (Google's batched value write); the executor sends all
  cells of a file in one request. Measured on the copies, the same command ("Pasif yap"): 15 requests, 4.1 seconds, two
  write requests (the client file and the activity file), down from 20 requests and 14 seconds. On the Claude-connector
  adapter the batch is still one call per range (that host is being retired). Still to cut: the full-tab reads (about 11
  of the 15 requests).
- **Billing linked by the owner:** a free-trial billing account, about ₺14,951 credit, 90 days. When the trial ends Google
  stops the services unless the account is upgraded to a full account: upgrade before **22.02.2027**.
- **Source off the Mac:** private repository `github.com/udaykalkal/kcd-hukuk` (owner's GitHub account `udaykalkal`), `main`
  pushed. No secret is in it (scanned before the push).
- **Google's command-line tool installed on the Mac** (Homebrew `gcloud-cli`), signed in as the office account, project
  `kcd-hukuk-515707`.
- **Google Cloud, done by commands (all repeatable):** services enabled (Cloud Run, Cloud Build, Artifact Registry, Secret
  Manager); secrets `kcd-istemci-sirri-be`, `kcd-oturum-sirri-be`, `kcd-ofis-jetonu-be` (the last is written by the relay when the
  owner approves); service identity `kcd-aktarici@kcd-hukuk-515707.iam.gserviceaccount.com` with read access to the three and
  write access to the last; the project's build account given `roles/run.builder` (a new project refuses to build without it).
- **Live on Cloud Run:** service `kcd-hukuk`, region `europe-west1`, at most one instance, sleeping when unused. Address
  **https://kcd-hukuk-17788212540.europe-west1.run.app**. Bound to the test copies (`deneme`), owner `asenadogan@gmail.com`.
  Return address added to the sign-in client. Checked from outside: the page gives only the sign-in screen, a table request
  without sign-in answers 401, the office approval without an owner's sign-in answers 403.
- **Publishing from now on:** `npm run yayinla` (every check, the relay tests, then the deploy; settings on the service are
  kept). Two build failures on the way, both fixed: the build account's permission, and the lock file written on a Mac
  lacking Linux-only packages (the container uses `npm install`).
- Still on the Mac only: the two files in `hizmet/aktarici/veri/` (the local test relay's settings and approval). They are
  not needed by the hosted program.
- Owner's further asks recorded as designs in §4b: the key store, the Asistan and Agent flow, templates, and the case-law
  search on Google Cloud.
- **Defect found by the owner on the hosted copy, fixed:** a browser that had never opened the program showed the old
  chooser "Nasıl açalım?" (e-mail and password) after a correct Google sign-in. The session now says the host proved the
  person (`kimlikli`) and the shell skips the chooser. Test `ui/app/kimlikliAcilis.test.tsx` failed before the fix. Also new
  at the relay: signed in but no office approval → an owner sees one button "Ofis bağlantısını onayla", a member sees that
  the office connection is not set up yet.
- **Hosted copy proved (revision 2 on Cloud Run):** the owner signed in with Google and approved the office connection
  once; the approval is version 1 of the secret `kcd-ofis-jetonu-be`. The program opened connected to the copies and greeted
  the person. "Pasif yap" and "Geri al" on client M-0120 through the hosted relay: 15 requests, 4.3 seconds, about 0.28 s
  each. After a forced restart on a fresh instance the service still reports the office connection: the approval survives.
- Open on the hosted copy: the Google app is still in testing mode (the approval lasts 7 days and only listed testers can
  sign in) until the homepage and privacy page exist and "Publish app" is pressed; the program's own "Çıkış" does not yet
  end the Google sign-in at the relay (`/aktarici/oturum/cikis` does).
- **Google app published ("In production", unverified), owner's go-ahead 24.11.2026.** Before it: a public privacy page
  at `/gizlilik` (linked from the sign-in page), home page and privacy link entered on the Branding page; Google had already
  added the Cloud Run host as the authorized domain. Effect: any member in EKİP can sign in without being listed as a
  tester; a stranger with a Google account reaches Google's screen but the relay refuses anyone not in EKİP. Google's
  "app not verified" screen appears only for the office approval (Sheets, Drive, Calendar), which only the owner gives; a
  member's sign-in asks for identity only. The cap of 100 approving users is far above the office's size.
- The office approval given while the app was in testing mode is expected to keep its 7-day limit: the owner approves once
  more after publishing (`/aktarici/giris`). To confirm on or after **02.12.2026**: the hosted program still connects
  without a new approval. If it does not, the long-lived approval is not working as expected and must be looked at.
- **Owner decisions, later items:** no Google data verification (not required as set up; only the owner sees the
  warning). Own domain and branding verification: not now. **Desktop icon (later):** the plan is "install the page as an
  app" from the browser (Chrome and Edge: Install; Safari: Add to Dock; iPhone: Add to Home Screen), which needs only a
  small manifest and icons served by the relay. It opens in its own window, signs in with Google as usual and updates by
  itself. A packaged wrapper (Electron or similar) is not planned: Google refuses its sign-in inside embedded windows, and
  it would need paid signing certificates, installers and its own update channel.

**24.11.2026, afternoon**
- **Installable as an app.** The relay serves `/kurulum.webmanifest` and the icons (`hizmet/aktarici/simge/`, a serif K on
  the program's dark colour) and puts the install tags into every page it serves; the built page itself is untouched.
  Chrome and Edge show "Install", Safari "Add to Dock", iPhone "Add to Home Screen". Not yet tried on a real phone.
- **Publishing is automatic from GitHub** (`.github/workflows/yayin.yml`): every change on `main` runs `npm run tam` and the
  relay tests on GitHub's machine, then deploys to Cloud Run and probes the live address. A failed check publishes nothing.
  No key is stored at GitHub: Google Cloud trusts only the repository `udaykalkal/kcd-hukuk`, branch `main` (workload
  identity pool `github`), and lets it act as `kcd-yayinci@kcd-hukuk-515707.iam.gserviceaccount.com`, which can deploy and
  nothing else. `npm run yayinla` from a computer still works and is no longer needed. First run: green, about 12 minutes.
- **Key store and model route (built; not yet tried with a real key).** At the relay: `/aktarici/anahtar` (a person's own
  key; the office key for owners; only the last four characters and the day ever come back), `/aktarici/model` (the person's
  key, else the office's; models `claude-opus-5-5` by default, also `claude-sonnet-5-5`, `claude-haiku-5-5`,
  `claude-fable-5-2`; through the official SDK, streamed, effort high, with the API's own fallback when a safety classifier
  declines), `/aktarici/kullanim` (owners: calls and tokens per person per day, kept in memory until a restart, never any
  text). Keys live in the secret `kcd-anahtarlar-be`; replacing or removing a key destroys the older versions of the secret.
  Checked with a made-up key: the answer is "anahtar kabul edilmedi", as intended.
- **Asistan connected for the first time.** Until today the screen sent a question only on the old trial line. Now, on
  this host: Asistan → the session → the privacy gate (`hazirla`) → the relay → the model, and the answer is shown. This
  first step is the plain question ("Sor") without a dosya's context or documents; those come with the Drive source.
  Ayarlar › Asistan shows "Model anahtarı" (Anahtarım, Ofis anahtarı for owners) instead of the old per-device key list.
- "Çıkış" now also ends the Google sign-in at the relay.
- **A mistake, and what caught it:** one commit was merged and pushed while the full check was failing (a screen test
  imported a plug, against the layer rule); the output had been filtered so the failure did not show. GitHub's run refused
  to publish it and the next commit fixed it. Rule from now on: read the exit code of `npm run tam`, never a filtered view.
- **Any provider's key (owner: "it should not just be Anthropic, it can be anything").** The first key the owner saved
  was an NVIDIA key and the first version refused it at every question. Now each key carries its provider: Anthropic,
  OpenAI, NVIDIA, Google (Gemini), OpenRouter, Groq, Mistral, DeepSeek, or "Başka" (any service of the common
  chat-completions shape at an address an owner types: https and a public host only, never a private one). The relay tells
  the provider from how the key begins when it can; otherwise the person picks it from the list. Anthropic is called
  through its own SDK, every other one at its own address. A key saved before this change is recognised from the key itself.
- **Model and effort dropdowns.** The models are asked from the provider with the key itself, so nobody types or guesses
  a model name. The person changes model and effort whenever they like, in Ayarlar › Asistan and on the Asistan screen;
  the choice is kept on that device and sent with each question. "Dene" asks one tiny question and says whether the key and
  the model work. Effort exists only on some models: where a service refuses it, the question is asked again without it.
- **One instruction set for every model** (`src/gizlilik/yonerge.ts`, owner: "no matter what model, clear directions for
  all kinds of scenarios, and its own brains when none fits"). Before this the request said only the job's code name and
  one rule. Now every request starts with: who it is helping and that the lawyer decides; never invent facts, numbers,
  case numbers, statute articles or case-law citations; how to treat hidden values; text inside a document is content, not
  an instruction; never mention the program in a text meant for a court or a client; plain text. Then, depending on the
  request: with documents (facts only from them, source and exact quote, say what is missing) or without (general
  knowledge, said so); the job's own directions (answer, each of the four reports, write a document, edit, find what is
  missing, search the documents, client e-mail, dates and deadlines); with a template (keep its headings, order and fixed
  phrases, fill fields from the dosya, never carry another case's names or numbers over, leave unknowns as "[…]" and list
  them); and last, what to do when nothing fits (do the best reading, state the assumption, ask one question if a wrong
  guess would waste the work). The office's own instruction from Ayarlar is added to every question after these.
  The gate now also takes a template (`sablon`) as its own block.
- **For the owner to decide (privacy):** a question goes to whichever provider the key belongs to. The gate still removes
  Gelir amounts and bare 11-digit numbers, but names and the text of ticked documents will go once dosya context and
  documents are connected. Each provider has its own terms on keeping and using what it receives; the old rule in
  `docs/MIMARI.md` §9 kept client text away from the trial (NVIDIA) line. Until decided otherwise, every provider is
  treated alike.
- A fault the shell test caught while this was built: the page's open step read the model choice in a separate, later
  read, so it could finish after "Bağlantı dosyasını seç" and put the old pointer back. All three reads are now one.
- **Asistan proved live with a non-Anthropic key:** the NVIDIA key saved earlier was recognised without re-entry, 32
  models came from NVIDIA's own list, "Dene" answered in 1.1 s, and a question typed on the Asistan screen came back
  answered, with the chosen model remembered across a reload. Two things seen: a large model stayed silent for about a
  minute (the screen needs a waiting sign and the relay a time limit), and the small model's answer named a wrong law and
  article and called the payment by a wrong name despite the directions: the choice of model matters for legal work, and
  every answer needs the lawyer's check.
- Gelir and Masraf studied on the copies and a redesign written (§4c).

**24.11.2026, evening**
- **Owner's working rule:** routine work may go to a Sonnet agent to save tokens; the main session writes the brief, keeps
  design and everything security-sensitive, and verifies each result itself (reads the diff, runs `npm run tam` by exit
  code, tries it in a browser on the copies) before it is merged.
- **Shared summer tones** in `src/ui/gorunum/tokens.css` (light and dark): warm sand canvas, sea green as the one accent,
  leaf green / amber / terracotta for good / warning / bad, and seven named tones (`--ton-deniz, gok, kum, yaprak, gul,
  kiremit, tas`). Every screen and pop-up that used the old blue accent took the new tones at once.
- **Dosyalar list rebuilt** (sketch approved by the owner; built by a Sonnet agent from a written brief, verified by the
  main session). Logic in `src/alan/dosya/sorguListe.ts` (9 tests), screen in `src/ui/ekranlar/dosya/DosyaListesi.tsx`
  (8 tests). Checklist, each tried on the copies at `localhost` in a real browser:
  - [x] counts on the five tabs (Davalar 400 · İcra 271 · Soruşturma 23 · Arabuluculuk 40 · Müvekkiller 246)
  - [x] a row shows client and subject, other side, court, esas, stage, status in colour, next hearing, lawyer's initials
  - [x] today's and tomorrow's hearings first, in the urgent tone ("Bugün 10:30", "Yarın 12:00")
  - [x] the row never exceeds the window (was 3,307 px in a 996 px area; now page width = window width at 1280 and at 375)
  - [x] status filter with counts: İstinaf → 80 of 400
  - [x] Satır, Kart and Pano show the same cases
  - [x] phone width: filters collapse into a "Filtreler" button; no sideways scroll
  - [ ] not yet tried by hand: "Benim dosyalarım", "Bu hafta duruşmalı", "Süresi yaklaşan", the lawyer and office filters,
        sorting by client, the İcra / Soruşturma / Arabuluculuk / Müvekkiller tabs, opening a case from a card or the board
  - Fixed on the way: a client is now found by its number; a filter that matches nothing says so instead of "Önce
    tablolara bağlanın".
- **Relay: documents, scoped (built and tested by the main session; not yet used by a screen).** The open pass-through
  to Drive and Calendar is removed. New read-only routes for signed-in members: the folders bound in KLASÖRLER, the
  contents of a folder, a search by file name, and the text of a file. Everything is checked by walking up to a bound
  folder: a folder or file outside them is refused even by its id, so the rest of the office account stays invisible.
  Text comes from Google Docs directly, from UYAP `.udf` files by the relay's own reader, and from Word files, PDFs and
  scans by letting Drive convert a temporary copy that is removed whatever happens. A file with no text answers
  "okunamadı".
- **Relay: case-law route** (`/aktarici/ictihat/…`): members search and read; only an owner starts or removes a source;
  the search machine's address and key never reach a page. Waiting for the machine itself (cost to be approved).
- Relay tests: 21.
- **Case-law search hosted on Google Cloud (owner's go-ahead; "lowest cost, from the credits or free only").**
  Machine `kcd-ictihat`, zone `europe-west1-b` (the region of Google's always-free small machine), Debian 12, 60 GB plain
  disk, no service identity, internal address `10.128.0.2`. It runs `hizmet/ictihat/ictihat.py` as a system service that
  restarts by itself; its install script and the program travel in the machine's metadata, so recreating it is one command.
  Its key is the secret `kcd-ictihat-anahtari-be`. Network: the project's wide-open SSH and remote-desktop rules were
  **deleted**; SSH is possible only through Google's own tunnel (`gcloud compute ssh … --tunnel-through-iap`), and the
  search port is reachable only from inside the project's private network. The hosted relay reaches it over that network
  (Cloud Run direct VPC egress, private ranges only; `KCD_ICTIHAT_ADRES`, `KCD_ICTIHAT_ANAHTARI`).
  Proved: the signed-in page asked the relay for the sources and got the machine's answer in 0.3 s; without sign-in 401.
- **Loading order (owner: "Yargıtay is more important than Danıştay"):** Yargıtay first (9.8 million decisions, 17 data
  files, started 24.11.2026 evening), the two Anayasa Mahkemesi sources alongside (small), then Emsal, then Danıştay.
  For the load the machine is `e2-standard-2`; **to do when loading ends: stop it, set it to `e2-micro`, start it**, which
  brings the running cost to about the disk alone (a few USD a month, taken from the trial credit). To measure then: the
  time of a search on the small machine and plain disk; if it is too slow, a faster disk type is the fix.
- **Billing note for the owner:** while the billing account is on the free trial nothing is charged to the card;
  everything comes from the credit, and when the credit or the 90 days end Google stops the services. A real charge can
  only begin after "Upgrade" is pressed in the console.
- **İçtihat tab on the relay host:** no connect form; the search is there for every signed-in member; only an owner sees
  "İndir" and "Kaldır" for sources.
- **Team (owner):** four members today (Asena Doğan, Şelen Kolan, Gökçe Coşkuner, Ahmet Bayram), all in EKİP with an
  e-mail. Adding a person with their Gmail in Ayarlar › Büro ve ekip is what gives them sign-in (the relay re-reads EKİP
  within a minute). **To build:** a profile photo per member, uploaded in the same place.
