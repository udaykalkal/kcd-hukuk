# KCD Hukuk 2.0 — Architecture

The one architecture file. Folder notes link here; they do not repeat it. Section numbers are cited by comments in
the code: keep them.

## 1. What the program is

```
browser ── one HTML page ──► relay (hizmet/aktarici, Cloud Run) ──► Firestore      office records
                                      │                        ──► Google Drive    documents, backups
                                      │                        ──► Google Calendar
                                      │                        ──► Secret Manager  model keys, office approval
                                      │                        ──► model providers
                                      └──────────────────────────► case-law service (hizmet/ictihat, own machine)
```

- **The page** is one inlined `index.html` built from `src/`. It holds no Google token and no model key, and it calls
  only its own host.
- **The relay** serves the page to signed-in team members, checks who is asking on every request, and is the only
  door to the data. Run it with exactly one instance: its locks live in memory.
- **The relay's modules** (`hizmet/aktarici/`). `aktarici.mjs` (about 500 lines) is the thin router and the set-up; the routes
  keep their paths, only the code moved (17-S-01). Each module is a plain file the `Dockerfile` copies by name, so a new
  module is added there too (`dockerfile.test.mjs` fails when it is not).

  | Module | Holds |
  |---|---|
  | `aktarici.mjs` | the router, the set-up, the table and backup routes, the maintenance switch |
  | `oturum.mjs` | sign-in and sessions: the signed cookie, session life, the team list, the origin check of a write, the one-line service log |
  | `sayfalar.mjs` | the pages the relay writes itself (sign-in, folder linking, privacy) and the install tags |
  | `kasa.mjs` | the vault and the keys (office approval, model keys), the JSON helpers, the one-writer-at-a-time lock |
  | `modelAdaptor.mjs` | the model adapters: which provider a key belongs to, one answer or a stream, a key's model list |
  | `modeller.mjs` | the key and model routes (`GET /aktarici/roller`, a model request that names a role), per-person limits and usage counts |
  | `roller.mjs` | the office's model roles: reads the setting (new and old form), orders the attempts of a role (§13.2) |
  | `rolCalistir.mjs` | runs one question through a role's own list, with the hand-over rules and times (§13.2) |
  | `anahtarSaglik.mjs` | what is known of each office key's health, kept in memory (§13.2) |
  | `ikinciKopya.mjs` | the optional second copy of a backup in a storage bucket, create-only (§8, "Second backup copy") |
  | `drive.mjs` | the Drive door (no delete: `silmeIstegiMi`; since 2.19.2 it also keeps the upload-session ledger, §8 "The backup's way to Drive"), folder roots, reading copies, the calendar list, zip and UDF readers |
  | `belgeYolu.mjs` | the document routes (`/aktarici/belge/…`) and the calendar routes |
  | `pdfYap.mjs` | the PDF of a paper (`POST /aktarici/belge/pdf`, a signed-in member): written in Node from the page's own lines, with the fonts in `yazi/` inside the file; nothing leaves the server; a letter the fonts lack refuses the whole file |
  | `buroKur.mjs` | `POST /aktarici/buro` (administrator): asks Google about a pasted calendar or folder and only then writes the büro, calendar and folder rows; a büro is switched off, never removed |
  | `oranlar.mjs` | official rates and the Resmî Gazete: the proposals, the review, `POST /aktarici/oran/metinden-adaylar`, the daily check, the office-wide reject (§15.7) |
  | `ictihatYolu.mjs` | the case-law proxy to the machine (`ictihatUyku.mjs` switches it) |
  | `fotoYolu.mjs` | `GET /aktarici/foto/<id>`; the writer that turns a picture into its own record; the administrator's move `POST /aktarici/foto/tasi` (§8, "Team photos") |
  | `tabloDeposu.mjs` | the table store (`docs/VERITABANI.md` §8.6), including the versioned writer (§8); `veritabani.mjs` is the one door to Firestore |
  | `koruma.mjs` | pure security checks (limits, the team-row rules, the photo address rules) |
  | `yedek.mjs`, `zip.mjs` | backups and their ZIP files; `klasorBagla.mjs` links the program's Drive folders again |
  | `hesapDayanaklari.mjs`, `hesapGazete.mjs`, `asgariKaynak.mjs`, `resmiOran.mjs`, `oranDeposu.mjs`, `yayinIzleme.mjs` | readers and the store of the official-figure proposals (nothing writes a table without a person's approval) |
  | `numaraDenetimi.mjs`, `sayfaOnbellek.mjs`, `modelProfili.mjs` | the relay's second wall for phone and identity numbers, the cached page, optional per-model policy |

- **Records** are kept as tables (files → tabs → rows of cells) in Firestore (`docs/VERITABANI.md`). The page's data
  plug is `google/sheetsDb.ts`. The names `sheets`, `sekme` (tab) and "connection file" (`baglanti`, the office
  settings file) come from the time the records were spreadsheets. The program no longer talks to a spreadsheet
  service; the size check fails the build if it does.
- **Signing in** is Google at the relay. The person is the active EKİP row of that e-mail. Yöneticiler are named in
  the relay's settings.
- **Two offices in Drive:** KCD is where the program writes. AYH is a client office: read only, in every folder under
  it.
- **Case law** is a separate search service over the open dataset `mrfg/turkish-court-decisions`, on a machine that is
  switched by hand.

Not the product, but still in the code: plugs for running the page inside a Claude artifact or with a local Google
sign-in, a model-less sign-in chooser, and the made-up office used by tests.

The made-up office (`npm run sahte`) is a separate build. `cekirdek/yapi.ts` folds its code out of the real page.

## 2. Modules and import direction

Imports point down this list only. A module never imports one below it.

| # | Folder | Holds | May import |
|---|---|---|---|
| 1 | `cekirdek/` | money (Kurus), dates (injected clock, Europe/Istanbul), Turkish text folding, record ids, deadline rules, error codes with their one Turkish text table, answer types | nothing |
| 2 | `sema/` | one description per tab kind: field types, headings and their aliases, derived columns | 1 |
| 3 | `google/` | plugs to the outside: table store, Drive, Calendar, backups, model, device storage. Real adapters and fakes | 1 |
| 4 | `gizlilik/` | the privacy gate: `hazirla` is the only way to build a model request | 1, 2 |
| 5 | `veri/` | read path (table → records), the `Plan` type, the one executor | 1, 2, 3 |
| 6 | `alan/<slice>/` | the domain: commands are pure planners, queries live in `sorgu*.ts` | 1, 2, other slices, 5 (types only) |
| 7 | `oturum/` | connect, the in-memory store, profile, waiting list, calendar follow-up. No React | 1–6 |
| 8 | `servis/` | export, document reading, agent, case law. Returns results. It never writes a cell itself: where it changes records (`birlestirKos`, `eslesmemisKos`, `gorevTemizleKos`, `yazimKos`, `topluIceAktar`, `belgeDrive`, `kayitKlasoru`) it runs a named command through `oturum` (§4) | 1–7 |
| 9 | `ui/` | `ds/` design system (`docs/TASARIM.md`), `kancalar/` hooks, `app/` shell, `ekranlar/` screens | 1, 7, 8; from 6 only `sorgu*` files and types |

Screens never import a planner: `oturum` exposes the command list and runs a command by name.

`araclar/katman.mjs` (part of `npm run kontrol`) fails on: an import against this order, React outside `ui/`, a write
to `window`, a connector tool name outside `google/`, a privacy stamp made outside `gizlilik/`, and a column heading
(an all-capitals string) outside `sema/` and tests. A line that really needs one carries
`// katman: baslik-degil`. A file over 400 lines is a warning.

## 3. Core types

```ts
type Kurus = number & { readonly __b: "kurus" };      // whole kuruş
type KayitNo = string & { readonly __b: "kayitNo" };  // "D-0118": the record's identity
type Adim =                                           // one step of a plan (veri/plan.ts)
  | { tur: "yaz" } | { tur: "ekle" } | { tur: "sil" } | { tur: "tasi" }
  | { tur: "sekmeAc" } | { tur: "hucre" } | { tur: "satirAc" };   // fields: see the file
type Yanit<T = void> =                                // cekirdek/yanit.ts
  | { durum: "yazildi"; komutId: string; deger?: T; uyarilar?: HataKodu[] }
  | { durum: "bekliyor"; komutId: string; kod: HataKodu }
  | { durum: "kismen"; komutId: string; kod: HataKodu; yazilanDosyalar?: string[] }
  | { durum: "cakisma"; komutId: string; cakismalar: Cakisma[] }
  | { durum: "reddedildi"; kod: HataKodu; alanlar?: string[]; p?: Record<string, string> };
```

Answers are plain data: they can be logged, stored and retried. Undo is `geriAl(komutId)`.

## 4. How a write works

A command is a pure planner: `(store, input, now, who) → Plan | Red`. It validates and builds cells. It calls
nothing.

The executor (`veri/yurutucu.ts`) runs the plan, one file at a time:

1. Read the headings, the record-number column and the target rows.
2. Find each record by its number. Every cell the plan expects must still hold the value the session read.
3. Any difference is a conflict: nothing is written to that file.
4. Read the touched cells again just before writing, and send their fingerprint with the write. The relay refuses the
   whole write if they have changed, so nothing can slip in between.
5. The relay commits the changed parts, one history line and a version counter together, or nothing.
6. Read the cells back. **Kaydedildi** is said only when they match; otherwise **Kaydedilmedi** with the reason.

A retry decides by state: the new value is there → done; the old value is there → apply; anything else → conflict.

- New record numbers are taken at the relay from the numbering tab, one request at a time.
- A record is never deleted. Removing copies the row to the file's SİLİNENLER tab, or sets a status word. The number
  is never given again.
- Undo is the inverse plan, run as a normal command. It lasts as long as the session.
- A change that cannot be sent (no connection, maintenance, a limit) waits in the waiting list and is retried.

## 5. Identity, money, time

- The record number is the key, unique within its file.
- Money is `Kurus` everywhere. Text with a comma exists only at the table edge and on screen. More than two decimals
  is refused, never rounded.
- "Today" comes from one injected clock in Europe/Istanbul. No module reads the system date directly.

## 6. Schema drift and the one optional column

Columns are found by normalised heading and aliases. An unknown column is kept and never overwritten. A missing column
makes its fields unavailable and the commands that need them refuse (`sutun_yok`). A duplicate heading or a missing
record-number heading makes the tab read only.

The program does not rewrite or reshape a stored table. There is **one exception**, a short allow-list in
`veri/istegeBagliSutun.ts`: the optional column **MÜVEKKİLİN SIFATI** (field `sifat`) on DAVALAR and İCRA (the client's side,
`dosyaSifati`). Nothing adds it on opening an office. The first save that carries a value for it adds its heading as the **new
last column** of that tab, in the same write as the value; an empty value needs no column. The heading cell must still be
empty when the write is guarded, so a second person adding the same heading meets a conflict and then finds it present. A
column not on the list that is missing still refuses with `sutun_yok`. An old table without the column, and an old backup
without it, read and restore as before.

(The numbered format steps recorded per file as `kcd-duzen` belong to the time the records were spreadsheets; no code in
`src/` or `hizmet/` runs them any more.)

## 7. Follow-ups (Calendar, Drive)

The record is written first and never fails because of a follow-up. Changed records go into a dirty set; one
reconciler (`oturum/takip.ts`) derives the wanted calendar entry, finds the existing one, and creates, updates or
cancels it, then writes the id back. One run at a time. An entry without the program's marker line is never changed,
even when a record holds its id. A page takes switched calendar bindings only with a full read of the office. The relay
sends no invitation outside the office.

Documents: a new document is a new Drive file. A file the program made is replaced only if nobody changed it since it
was read. **Sunuldu** records the channel and date; the program files nothing on UYAP and sends no mail. The program
never deletes or trashes a Drive file, and the relay refuses a request that would.

## 8. Storage

- **Server:** records in Firestore; keys and the office approval in Secret Manager. See `docs/VERITABANI.md`.
- **Page memory:** the snapshot of the office, the Asistan's conversations (also kept on the device, see §13), the undo list.
- **Browser storage** (prefixed `kcd2:`, every call may throw): preferences; unsaved drafts (below; a draft of a case is also kept in the database), the Asistan's conversations (§13) and the waiting list, all encrypted with a key that cannot
  be exported. A browser that cannot encrypt keeps nothing. With **Ortak bilgisayar** on, nothing is kept.

**Drafts.** A change to a draft is shown at once and written to this device one second later (`OTOMATIK_SAKLAMA_MS`,
`ui/ekranlar/belge/taslakDurum.ts`); a tab that is hidden or closed does not wait for that second; Çıkış and a change of person
write the drafts too. The person's drafts come back when the same person signs in again on this device, also after a reload.
At most 25 per person, only the last 5 versions of a draft, 30 days (`taslakKalici.ts`). On **Ortak bilgisayar**, or in a browser that cannot encrypt, nothing is written and an unsaved draft is lost on
reload.

**Case drafts in the office database (2.29, owner 05.12.2026).** This replaces the rule of 26.11 for drafts that belong to a
case; a draft without a case and the Asistan's conversations still never leave the device. The device stays the first home of a
draft; the page sends a copy 15 seconds after the last change (at the latest after a minute while typing goes on), when the tab is
hidden, and once more at Çıkış (waiting at most 5 seconds). The record's name there is `t` and 32 hex digits kept beside the
draft (the local `b3` repeats on every computer); the sign-in decides whose it is, and the page says whose it believes it is
(`beklenen`), so a sign-in changed in another tab takes nothing over. A save names the version it started from. Changed on two
computers, both are kept: the text on this computer stays where it is under "(bu bilgisayardaki)" and the other comes in beside
it. Deleted here is archived there, never destroyed. The text of files attached from the computer (`ekler`) is never sent; at
most 3 versions and 400,000 bytes go, a bigger draft stays on the device and the lawyer is told. A shared computer receives the
case drafts into memory only. Colleagues read a case's drafts on the Belgeler tab of the dosya and can only take their own copy.
Code: `ui/ekranlar/belge/taslakEsitle.ts` (the rules), `taslakDurum.ts` (when), `google/taslak.ts`, `hizmet/aktarici/taslakYolu.mjs`
(routes `GET /aktarici/taslaklar`, `GET` and `POST /aktarici/taslak/<id>`). A page learns of another computer's change when it is
opened, signed in or looked at again after a minute; there are no live updates.

**Table parts and versions.** A tab is stored in parts of up to 250 rows. There are two namings: today's
`tablo/<file>~<tabId>~<part>` and a versioned one, `tablo/<file>~<tabId>~v<n>~<part>`, with a pointer
`tabloDurum/surum.parcaSurumu` (a JSON text `{"<file>~<tabId>": n}`) that says which version of a tab is current
(`tabloDeposu.mjs`). Reading (`tamYukle`): where the pointer names a version, that version is read whole and parts of any other
version are ignored; where it names none, today's names are read as before; a missing part, or a pointer it cannot understand, is
an error (`tablo_bozuk`), never a half table. Release 2.17 read both forms; release 2.19 writes the versioned one, **but only where it must**:

- **An ordinary edit stays in place.** A write that fits one commit (under 400 writes and 9 MB, the door's counter included) changes
  its parts under the names the pointer says (the pointed version, or today's names where there is no pointer), adds the history
  line and moves the counter. No new version, the pointer untouched. It costs the same four documents as in 2.17 (part, history,
  counter, the door's day counter); this keeps the daily write ceiling (§10) where it was.
- **A write too big for one commit** (a restore, a bulk import, anything over those limits) makes a version. All parts of each
  changed tab are created (`exists: false`, never overwritten) under the tab's next number (one past every version that exists,
  pointed or not); the pointer and the counter move **last, in one commit** that also carries the workbook document and the history
  line. A write that dies before that commit leaves only unpointed parts, which no reader looks at: the old version stays whole.
  The first time a tab that still has today's names is pointed, those old parts are overwritten with the empty mark
  `{ bos: true }` in the same commit, so a reader from before 2.17 finds them missing and refuses instead of serving old rows.
  A restore is one such write across all its workbooks.
- **Clean-up.** After the pointer has moved, the versions of that tab other than the new one and the one just replaced are removed
  through `kapi.parcaSil` (`veritabani.mjs`), **the only delete the database door has**. It accepts only a name of the shape
  `ortam/<env>/tablo/<file>~<tabId>~v<n>~<part>` (`SURUMLU_PARCA`); anything else refuses the whole call (`silme_yasak`) before
  anything leaves. These are database records, never a Drive file. A removal that fails is not an error: the next big write of
  that tab finishes it.
- Two writers at once: one wins, the other is told to retry (`yeniden_dene`); nothing of either is mixed.
- Going back: `docs/BAKIM.md` §3. The tests are `hizmet/aktarici/tabloSurum.test.mjs` (with fixture copies of the 2.17 reader and writer).

**Team photos.** A photo cell of a team row (EKİP) holds either the picture itself (a small jpeg, png or webp data URL, at most
45,000 characters) or the text `foto:<id>`. The picture of a reference lives in its own record `ortam/<environment>/ekipFoto/<id>`.
`GET /aktarici/foto/<id>` (`fotoYolu.mjs`) answers it with its content type and `cache-control: private, max-age=300`: 401
`giris_yok` when not signed in, 405 for any other method, 404 `foto_yok` for an id of the wrong shape, an unknown id, or a record
that is not a small picture. The page's one function for either form is `fotoAdresi` (`alan/kisi/foto.ts`).

- **Writing.** A write into the team table that carries a picture (the member's own photo cell, or an administrator's row) is
  changed by the relay after the existing rule has judged it allowed: the picture is stored as its own record (created, never
  written over, read back and compared) and the cell gets `foto:<id>`. `<id>` is `f` plus the first 30 hex characters of the
  SHA-256 of the data URL, so the same picture always has the same id. A picture that cannot be stored fails the whole write (502
  `foto_okunamadi`, 409 `foto_cakisma`) and the cell stays as it was. Records are never removed: a replaced photo leaves its
  old record unreferenced (the backup carries photo records).
- **The administrator's move.** `POST /aktarici/foto/tasi` (administrator only: 401 `giris_yok`, 403 `yonetici_degil`, 409
  `baglanti_yok`). Body `{}` only counts the inline pictures still in the team rows; `{ "tasi": true }` moves them one row at a time:
  store the record, read it back, re-read the cell, change the row only if that cell still holds that picture. A row that fails
  is left as it was and reported. It can be run again safely (the second run finds nothing). It stops at the first `bakimda`.
  **It touches real office data: it runs only on the owner's word at that time** (`docs/BAKIM.md` §3a). The page side is the
  card "Ekip fotoğrafları" in Ayarlar › Ofis (`ayarlar/FotoTasimaKarti.tsx`, administrator only, drawn only while photos remain): it asks for
  the count by itself (body `{}`, changes nothing); the move starts only when the administrator presses "N fotoğrafı taşı" in the window
  "Fotoğrafları taşı".
- **Limit.** `EKIP_HUCRE_EN_COK` (400, `koruma.mjs`): once no inline picture is left in the team table, a write of any other
  team cell longer than 400 characters is refused (403 `baglanti_yazma_yasak`); while one is left, the old rule stands.

**The backup's way to Drive (patch 2.19.2).** The daily backup could not reach Drive: the second step of the two-step upload (the bytes,
`PUT` into the upload session Google had just opened) was refused by the relay's own Drive door, which until 2.19.1 judged that address by
a guessed pattern (`upload_id` of 8 to 300 letters, digits, `-`, `_`, and only listed query keys). The records stayed in the database;
what was missing was the daily copy in Drive (CHANGELOG 2.19.2). What holds now:

- **The session ledger** (`oturumDefteri`, `koruma.mjs`; used by `drive.mjs` through `driveOncesi` / `driveSonrasi`). When Google answers the
  request that opens an upload session (`POST /upload/drive/v3/files?uploadType=resumable`, answer 200) the address in its `location`
  header is remembered, exactly as given, if it has the shape of Google's upload address (https, `www.googleapis.com`, exactly the upload
  path, a non-empty `upload_id`, nothing else hidden in the address). A `PUT` is let through only into an address that is in the ledger;
  the address is spent by that one `PUT`. Memory only; five minutes; at most eight addresses; a restart forgets them. No pattern guesses
  the shape of Google's session address: the door accepts what Google just gave this relay and nothing else. Every other rule of the
  door stands, and nothing in it deletes, moves, shares or overwrites.
- **Two routes** (`yedek.mjs`, `yedekDrive.yukle`). First the session route (open, then the bytes). If it fails **before a file can
  exist** (the session is not opened or its address is unusable, or the bytes are refused by the door or answered with an error status)
  and the ZIP is at most `TEK_PARCA_SINIRI` (5,000,000 bytes), the same bytes go up in one piece (`uploadType=multipart`), the route
  that wrote the backups until 2.15. After a 2xx answer to the bytes, or with no answer at all, there is no second attempt (a file may
  exist). A ZIP above 5 MB has no fallback. The refusal limit of a backup itself is `ZIP_SINIRI` (50,000,000 bytes).
- **What a backup records.** The record (`tabloDurum/yedek`, `son`, `gecmis`) now carries `adim`, the step it stopped in (`klasor`,
  `anlik`, `foto`, `liste`, `oturum`, `bayt`, `tek-parca`, `geri-okuma`, `karsilastirma`), `http` when Google answered with a status, and,
  when the door refused a session address, only the **names** of its query keys and the length of its session id (`oturumAnahtarlari`,
  `kimlikUzunlugu`), never a value. A backup written by the fallback is a good backup and carries `yol: "tek-parca"` and
  `oturumHatasi` (what the session route said); one written by the first route carries `yol: "oturumlu"`. When the fallback fails too the
  record also carries `oncekiAdim` and `oncekiHata`. The page (`ayarlar/yedekMetin.ts`) says the step in words and shows one quiet detail
  line for the administrator; a code it does not know is shown as the code, never as "unknown". The codes `drive_yasak`, `oturum_adresi`
  and `yedek_kod_bilinmiyor` were added to `cekirdek/hata.ts`.

**Second backup copy (off by default).** `ikinciKopya.mjs`. The setting `KCD_YEDEK_KOVASI` (the name of a storage bucket) is empty
or missing: nothing leaves the machine. When it is set, after a backup has been written to Drive **and proved** there
(`yedek.mjs`, `uret`), the same zip is sent to that bucket under the same name with one request:
`POST https://storage.googleapis.com/upload/storage/v1/b/<bucket>/o?uploadType=media&name=<name>&ifGenerationMatch=0`, with the
service's own token from the metadata server (no key file). `ifGenerationMatch=0` makes it create-only: an object of that name is
never written over (answer 412, reported as `zaten_var`). `kovaIstegiDenetle` refuses every other shape before it leaves (any
delete, put, patch, copy, rewrite, compose, listing, other bucket, other host, extra parameter). The copy is checked by what the
bucket says it stored: the same size and the same MD5 as the zip that was sent (a role that only creates cannot read it back).
A failure shows as the field `ikinciKopya` of the backup record, `{ durum: "tamam" | "alinamadi", ad, zaman, neden?, ileti? }`
with `ileti` "ikinci kopya alınamadı" and `neden` one of `yetki`, `kova_hata`, `zaten_var`, `baglanti`, `karsilastirma`,
`kova_adi`, `kova_yasak`; it never changes the Drive backup's own result. The field is absent when the feature is off. Steps to
switch it on: `docs/BAKIM.md` §4a. The backup card on Ayarlar › Veri ve bakım shows the field as one line
(`ayarlar/yedekMetin.ts`, `ikinciKopyaMetni`).

**Relay route that makes a workbook: `POST /aktarici/db/tablo/masraf-defteri-ac` `{ yil }`** (`tabloDeposu.masrafDefteriAc`). The only way
the page causes a new workbook to exist. Any signed-in member; refused during maintenance; `yil` must be the relay clock's Istanbul
year or one before or after (else 400 `masraf_yili_gecersiz`). It makes one empty copy (tabs, headings, dressing) of the newest
`masraf:<year>` ledger under an id the relay makes (`masraf-<year>-<12 hex>`), and in ONE commit registers it (TABLOLAR and SEKMELER
rows of the settings file, the record `tabloDurum/acilan`), under the environment's lock. A year that already has a ledger answers it
(`acildi: false`). Nothing is deleted: a workbook left unregistered by a failure is registered by the next call. The page then reads the
connection again and writes the expense (`komutKos`): one action for the lawyer.

**Büros.** The rows of BÜROLAR, TAKVİMLER and KLASÖRLER gain new entries only through `POST /aktarici/buro`
(`takvim-dene`, `klasor-dene`, `kaydet`, `anahtar`). It reads Google (never writes there), refuses a folder that is a drive
root, already bound, inside a private bound folder or around one, and writes nothing unless every check passed. The büro
switch on the page is a view filter, not an access rule: everyone who can sign in sees every büro's records.

## 9. Privacy

Every model request is built by `gizlilik/hazirla`. Documents the lawyer did not tick are refused. Income amounts and
11-digit numbers are hidden; IBAN, phone, T.C. number, labelled tax number, e-mail and card numbers are replaced by
labels and restored in the answer. Names stay, unless **Taraf adlarını maskele** is on (§13). Text from documents is marked as data, not instructions. The case-law
service receives only search words and filters, plus a decision a lawyer adds. See `docs/GIZLILIK.md`.

## 10. Limits

The database has a daily write ceiling kept by the relay (18,000). Whole workbooks are written in batches. The start-up
read is one request, answered from memory while nothing changed. Model requests are limited per person. A refused
request backs off and waits (`veri/bekleme.ts`).

## 11. Tests and their time limits

Every check has a time limit. A check over its limit fails, and a slow test is treated as a defect.

| Check | Command | Limit | Contents |
|---|---|---|---|
| While working | `npm test` | seconds | vitest on changed files |
| Before every commit | `npm run kontrol` | 2 min | types, layer rules, colours, all vitest |
| Before a task is done | `npm run tam` | 10 min | `kontrol`, build, size check, made-up build, browser journeys |
| The relay | `node --test hizmet/aktarici/*.test.mjs` | — | sign-in, guards, table store, backups, the new year's expense ledger (`masrafDefteri.test.mjs`) |

- Commands are pure planners: their tests compare plans, with no browser.
- Conflict, retry and undo are tested once, on the executor.
- Journeys run in WebKit and Chromium on the built made-up page, one browser at a time.
- The size check fails above 3,670,016 bytes, on an unknown host or network call, on a mock name, on a Drive delete or
  Gmail send, and on any spreadsheet service address or word.
- On GitHub the type check runs as its own job and the unit tests in eight parts; only the last job, which runs no project
  code, may publish.

`main` is always green. There is no list of known failures.

## 12. The office picture and the file history

- **One cached picture** (`ofisFotografi`, `oturum/ortak.ts`): built once per store (a `WeakMap` keyed by the store) and reused
  until the store changes. Screens read it through `useSorgu`; they do not walk the tables themselves.
- **File history** (`alan/dosya/gecmis.ts`): `dosyaGecmisi(foto, kayitNo)` is the whole list for the Geçmiş tab,
  `sonOlaylar(foto, kayitNo, adet)` the short list (8 by default). Both read the picture.
- **The client's side** (`sifat`, heading `MÜVEKKİLİN SIFATI`, on DAVALAR and İCRA; the soruşturma file kept it already):
  `dosyaSifati(foto, kayitNo)` (`alan/dosya/sorguSifat.ts`) returns the stored word as the assistant's engine takes it (dava `Davacı`,
  `Davalı`, `Müdahil`; icra `Alacaklı`, `Borçlu`), or an empty text when it is not said, the file is unknown or retired, or the
  table has no such column. It writes nothing. The word is written by the ordinary write path (§4); the column itself is added by
  the one exception in §6.
- **Dated tables** (`alan/hukuk/tablolar.ts`): `tabloDegeri(depo, ad, tarih, alan?)` answers the figure of a table row that
  holds on a given date, or nothing. Since 2.20 it is the only way a calculator reads a table (§15.3).

## 13. The assistant's engine

- **One decision:** `turKur` (`alan/asistan/turKur.ts`) is pure. From the place, the file, the document, the job (`is`), the
  sources and the text it returns either "allowed" with the engine job, the output mode, where the answer goes, the effort,
  the question and whether the two-step drafting applies, or "blocked" with one sentence and what to pick. Screens import it
  only through `alan/asistan/sorgular.ts` and draw what it returns.
- **Three prompt modes** (`gizlilik/yonerge.ts`): `duz` (prose), `belge` (clean text for a paper: yaz, eposta, duzenle) and
  `yapili` (only the asked format: emsal, takvim, gozden).
- **The request's shape** (`gizlilik/hazirla.ts`, still the only builder): today's date, the file facts, every document, the
  open draft, the selection and the earlier talk each in a fenced data block (a fence the text cannot close), documents
  labelled `[B1]`, `[B2]`, a fair share of the character budget per document (`gizlilik/kes.ts`), and a smart cut that keeps the
  end of a long paper.
- **The structured-answer reader** (`cekirdek/yapiliYanit.ts`): strips `<think>` and code fences, reads `@@KEY` records and
  numbered blocks, falls back to the first balanced JSON object.
- **The checker** (`alan/belge/belgeKontrolu.ts`) runs on every answer that becomes or touches a paper. Kinds: `sifat_ters`,
  `tutum`, `atif`, `olgu`, `alinti`, `etiket`, `mevzuat`, `uygulama_dili`, `eski_sablon_sizintisi`. Levels: `hata`, `uyari`,
  `bilgi`. **It never corrects text; it shows.** Legal facts are data rows in `alan/hukuk/kontrolKurallari.ts` and
  `belgeNotlari.ts`. A finding that rests on a row with no lawyer's approval (`avukatOnayi` empty) is a warning with the
  words "avukat onayı bekliyor", not an error.
- **Template lock** (`alan/belge/sablonKilidi.ts`): the program fills the fields it knows from the record; every other gap gets
  a code (`ALAN_n`) and the model is asked for the gap values only.
- **Two-step drafting** (`servis/dilekceZinciri.ts`, rule in `alan/asistan/zincirKurali.ts`): a plan with checked facts, then
  the paper from them. Only for a petition without a template, and only with two or more documents, more than 30,000
  characters of source, or an unusual paper.
- **Depth (05.12.2026):** every question is thought through deeply; no screen, job, role or person chooses less, and an effort
  a page left open still sends is not looked at. Claude is asked with effort `xhigh` and 64.000 tokens of room (`DERIN_EFOR`,
  `modelAdaptor.mjs`); a model that answers 400 to that is asked again with `high`, then with no effort, at 32.000. The common
  chat-completions shape is asked for `high`, and without the field where the service refuses it. Only the search digest and
  "Dene" ask for `low`. `max` is not used. The page sends the job name as `is` (it decides whether the web may be searched).
  An empty model answer is `bos_yanit`: there is no hidden second call.
- **Names:** with **Taraf adlarını maskele** on, full party names and, for names of several words, each single word of three
  letters or more written with a capital first letter are replaced by labels (`gizlilik/maske.ts`, `adAdaylari`).

### 13.1 The turn function, its places and the screens

- **Jobs** (`TurIs`, from `zincirKurali.ts`): `sor`, `ozetle`, `karsilastir`, `takvim`, `eksik`, `arastir`, `gozden`, `emsal`, `dilekce`,
  `eposta`, `rapor`, `duzenle`. `sor` is plain writing and has no command. Each maps to one engine job (`MotorIs`: `cevap`, `ozet`,
  `rapor`, `yaz`, `duzenle`, `eksik`, `arastir`, `eposta`, `takvim`, `emsal`, `gozden`) and one prompt mode.
- **Places** (`TurYeri`) and who passes them. `sayfa`, `dosya`, `belge`: `AsistanKonusma` (`yer`; the Asistan page, the file's side panel
  `Dosya.tsx`, the document window's Asistan tab `BelgeYanIcerik.tsx`); the conversation's own type is `KonusmaYeri` (those three).
  `secimBalonu`: the selection bubble (`belge/secimAgentKanca.ts`, job `duzenle`). `ozetKart`: `dosya/OzetKart.tsx`.
  `muvekkilRaporu`: `dosya/MuvekkilRaporu.tsx` and, one file per question, the all-files report `dosya/MuvekkilTopluRapor.tsx` (both through `dosya/raporModel.ts`; the client-report line in `Dosya.tsx`). `korunanSablon`: `belge/KorunanBelge.tsx`.
  The last three answer into a form field (`hedef: "formAlani"`, `tekAtim`), as does the bubble (`tekAtim`, no thread).
- **What the function holds** (`turKur.test.ts` has the table): what each job lacks gives one sentence and, where a pick fixes it, an
  action (`dosyaSec`, `belgeSec`, `ikiBelgeSec`, `yaziYaz`): `karsilastir` needs exactly two documents; `ozetle`, `takvim`, `arastir` need at
  least one document (the folder's proposed documents count); `duzenle` needs a visible, unfiled document and a selection (the bubble is the
  selection); `sor`, `arastir`, `dilekce`, `eposta` need text (a protected template needs none). The answer's place: `belgeKarti` for
  `dilekce`, `eposta`, `rapor`; `secim` for `duzenle`; else `konusma`. `imlec` (the "İmlece ekle" offer) only when the answer is a paper and
  a document is on screen and not filed. Effort: a fixed one wins; else `medium` for `duzenle`, `eposta`, `takvim`, `arastir`, `emsal`, a short
  petition, a protected template, and a `sor` with at most one source under 20,000 characters; `high` otherwise.
  `klasordenOner`: in a file whose folder holds documents, with nothing chosen, for `ozetle`, `eksik`, `takvim`, `arastir`, `dilekce`.
  `niyetOner` only suggests another job for the typed sentence; a person presses it.
- **How a screen mounts it.** `ui/ekranlar/asistan/AsistanKonusma.tsx` holds the state (box text, job, documents, template, decisions),
  builds the facts with `turGirdisi.ts`, calls `turKur`, and hands the result to `Besteci` (the composer) and `KonusmaYerlesimi` (the
  layout: in a file the conversation fills and the composer sits at the bottom; on the Asistan page a greeting with the composer under it,
  which drops to the bottom once there are messages). It sends through `servis/asistanIste.ts`. No job decision is made in a component.
- **The composer** (`Besteci.tsx`) draws exactly three controls: ＋ (the source menu: file or folder documents, "Bilgisayardan ekle", "İçtihat
  ekle"; a line that does not apply is not drawn), `/` (the command list; also opened by typing `/`), and send. Above the box: the context line,
  the chips (the job, the report kind, documents, template, decisions, computer files, the mask), each removable. Enter sends, Shift+Enter
  a new line. A need of the job is shown beside send with the fixing button; send is off until it is met. The commands are the data in
  `komutlar.ts` (`KOMUTLAR`). A command sets the job of one turn and leaves the typed text as it is; after a send the job returns to `sor`.
- **Shared cards** (`asistan/YanitKartlari.tsx`): `MesajKarti` (an answer with Kopyala and, by case, "Taslağa uygula" / "İmlece ekle", "Belge
  olarak aç", "Nota kaydet", "Süre olarak ekle"), `BekleyenYanit` (the waiting line: what is read, "Yazıyor…", seconds, Durdur), `YanitSatiri`
  (the one answer line: how many documents were read, the ones cut or left out, the office role, seconds; never a provider or model id)
  and `HataKarti`; model refusals use `ortak/ModelHataKarti.tsx`. An error is a card, never a message of the thread: the thread is
  as it was and the question and job return to the box. `OzetKart`, `MuvekkilRaporu` and `SecimAgent` use the same waiting line or error card.
- **A draft from the first character** (`belge/taslakDurum.ts`, `bosTaslakAc(dosyaNo, kim, simdi)`): a new blank page named "Adsız taslak ·
  dd.MM hh:mm" is held in memory only, not in the list and not on the device. `taslakYaz` moves it into the list the first time it carries typed
  text, inserted text, a new name, a citation and the like; opening the editor and leaving stores nothing. `taslakBul(id)` finds it meanwhile.
- **The selection bubble** (`belge/SecimAgent.tsx` `SecimBalon`, placed by `secimBalonYeri.ts`, mounted in `KagitEditor.tsx`): shown under a
  non-empty selection of an editable document when a model is available (a filed "Sunuldu" paper is refused by `turKur`). Four presets (Sadeleştir, Güçlendir, Kısalt, Resmî dile
  çevir), a free line, "3 seçenek", "Tüm belgeyle", and the last three instructions as chips. It asks `turKur` (`secimBalonu`); the proposal
  card (`SecimKarti`) lists each version with Uygula, and Geri al once one is in. "Emsalle güçlendir" lives in the İçtihat tab
  (`belge/EmsalleGuclendir.tsx`).
- **Where conversations are kept** (`belge/sohbetDurum.ts`, `asistan/sohbetKalici.ts`): in page memory, one for the Asistan page and one per file
  (by `kayitNo`, the same wherever the file's Asistan is drawn). `sohbetKisiKoy(eposta)` (called by `AsistanKonusma`) brings back the
  person's conversations from the device; each change is written about one second later (`SOHBET_SAKLAMA_MS`), and when a tab is hidden or
  closed at once. On the device (`kcd2:sohbetler:<e-mail>`, one entry per person) they are encrypted like drafts (`cekirdek/sifreli.ts`);
  at most 20 conversations of 30 messages, 30 days (`yasliMi`), the shape of every entry checked on load, an unencrypted entry removed.
  The live target and before/after of an answer are not kept. Nothing is kept on **Ortak bilgisayar** or when the browser cannot encrypt.
  Çıkış, a change of person and the hourly clock go through `sohbetDeposu` (a `CihazMetniDeposu`): Çıkış writes under the person's key and
  empties memory; "Yeni sohbet" removes that conversation from memory and, a moment later, from the device. The model is sent the last six
  messages of the conversation.

### 13.2 Model roles (release 2.19)

The office names a short list of **roles** (for example Hızlı, Ayrıntılı, or "Uzun belge"); each is an ordered list of models, so
that replacing a key never orphans a role and a refused model has a next choice.

- **The setting.** The AYARLAR row `asistanModelleri` (compared lower-case; only a yönetici writes it, `koruma.mjs`) holds the JSON text
  `{"roller":[{"id","ad","varsayilanEfor":"low|medium|high|ise_gore","adaylar":[{"saglayici","model","ucretli"}]}]}`: up to 12 roles,
  8 candidates each; `id` is `[A-Za-z0-9_-]{1,40}`; `saglayici` is one of the providers in `SAGLAYICILAR` (`modelAdaptor.mjs`). A
  candidate is paid (`ucretli`) unless it says `ucretli: false`. The old form
  `{"hizli":{"anahtar":"ofis:<id>","model"},"ayrintili":{…}}` (or a text `"ofis:<id>|<model>"`) is read, on every read and never
  written back, as roles `hizli` ("Hızlı", `ise_gore`) and `ayrintili` ("Ayrıntılı", `high`) with one candidate each
  (`roller.mjs`, `rolleriCoz`; the page side is `oturum/asistanModeller.ts`, the pure parsing is `alan/ayar/rolAyari.ts`).
- **Which role answers (05.12.2026).** `varsayilanEfor` no longer sets any depth; it stays in the setting because older releases
  require it, and the page reads it only here (`sunulanRoller`): with nothing chosen the role `ayrintili` answers, else the first
  role marked `high`, else the first. Beside `ayrintili` the role `hizli` is neither offered, listed nor sent, and the stored names “Hızlı” and “Ayrıntılı” are shown as
  “Büro modeli” (`rolGorunenAdi`).
- **In the request.** The page names `rol: "<id>"` and sends no key or model with it; `anahtar` and `model` in the body are ignored
  when `rol` is given. The page sends a role only when the setting is in the new `{ roller }` form (`istekRolu`): with the old setting,
  an own key or no roles the request is exactly the old one. A role uses the **office's** keys only.
- **Finding a key.** The relay itself finds an office key of the candidate's provider that is not known to be refused
  (`denemeler`): for each candidate in the role's own order, that provider's keys, a working or untried key first. A candidate with
  no usable key is skipped. "Anahtarı yenile" (`PUT /aktarici/anahtar?kapsam=ofis` with `yenile: true`) swaps the secret and keeps
  id, name and roles.
- **The next choice** (`rolCalistir.mjs`). When an attempt is refused (`anahtar_red`), rate-limited (`limit`), has no such model
  (`model_yok`), the provider fails (`saglayici_hata`, `ulasilamadi`, `bos_yanit`, `zaman_asimi`) or shows no sign of life (no
  thinking, no text) for 45 seconds while another attempt is still to come, the next attempt **of the same role** is tried (the
  last attempt, with nobody to hand over to, has 300 seconds). Once thinking has started, every sign of it starts a 180-second
  silence limit again, and the thinking may last 600 seconds in all before the first word. Claude is asked for
  `thinking: { type: "adaptive", display: "summarized" }` so its thinking can be heard (the default sends none of it). It never
  moves on after the first piece of text, after a refusal of the content (`model_reddetti`), a too long question or a stop by the
  person, and never to a model that is not in the role. `AKIS_ILK_METIN_MS` (600 s) stays the adapter's own backstop for the
  common provider shape, and an answer that is not streamed has 300 seconds (`MODEL_SURESI_MS`).
- **What comes back.** The plain answer is `{ text, model, rolAdi, yedek }`; the stream's last line is
  `{ bitti: true, model, rolAdi, yedek }`: `model` is the model that really answered, `rolAdi` the role's `ad`, `yedek` true when it
  was not the role's first candidate (a first candidate skipped for want of a key counts). Without `rol` the last line is as before.
  The page keeps it by the answer's trace (`oturum.yanitRolu`) and the line under an answer shows the role name and "yedek model"
  (`YanitSatiri`); never a provider or a model id. `GET /aktarici/roller` (any signed-in member) lists the roles with
  `kullanilabilir` per candidate (a usable office key exists); no key is ever in an answer.
- **Whose key was refused.** A 401 or 409 of the model route and the stream's `{ kod: "anahtar_red" }` line carry
  `anahtarSahibi: "ofis" | "kendi"` (never the key or its name).
- **Key health** (`anahtarSaglik.mjs`). Every office key in the key list carries `saglik: { durum: "calisiyor" | "reddedildi" |
  "limit_dolu" | "ulasilamadi", zaman } | null`. A key is tried when it is added or renewed and once a day, on the first
  administrator `GET /aktarici/anahtar` of that day, with **one call that spends no tokens**: the provider's list of models
  (`ucretsizDene`). The server never sends a question to a model on its own. A provider with no such free call gets no verdict
  (`null`); a real request refused with 401 or 403 on an office key marks that key `reddedildi`. Verdicts are kept in memory only
  (a restart asks again). `GET /aktarici/anahtar/modeller` lists an Anthropic key's models from the provider, with the built-in list
  as the fallback.
- **The screens** (administrator): Ayarlar › Asistan ve İçtihat has the **Roller** card (`ayarlar/RollerKarti.tsx`: a role's name,
  its "Ayrıntı düzeyi", its models in the order they are tried, each marked Ücretli until the administrator marks it free; the lawyers
  see only role names), the key rows with the state word and its time (Çalışıyor, Kabul edilmedi, Sınır doldu, Ulaşılamadı,
  Henüz denenmedi) and the roles each key serves, and one flow after adding an office key (`ModelEkleme.tsx`: its models listed with
  search, ticked, marked, put into roles). A role whose every key was refused puts one line on the administrator's Bugün
  (`bugun/AnahtarUyarisi.tsx`).

- **Providers added in 2.20.1** (`SAGLAYICILAR`, `modelAdaptor.mjs`; documented at docs.z.ai and commandcode.ai/docs/provider, not observed with real keys). `zai`: `https://api.z.ai/api/paas/v4`, no model-list call is documented, so `listeYok` (no free try: `deneme_yok`, state stays "Henüz denenmedi"), the models are the program's own list and `ucretsiz` marks the two its pricing page prices "Free"; no effort field (`eforYok`). `commandcode`: `https://api.commandcode.ai/provider/v1`, key tried by `GET /models` (free), models from that list (those whose `supported_endpoints`, when given, include chat/completions), no price claim; 403 `upgrade_required` ("Go plan with no credits") is `kredi_yok`, never `anahtar_red`. Provider error answers carry `ayrinti` (the provider's message, one short line, key material cut out by `guvenliAyrinti`); a 429 with code 1113 is `bakiye_yok`, not `limit`. `POST /aktarici/anahtar/dene` with `ucretsiz: true` (what "Dene" sends) uses only the free list call. A role candidate of `diger` also names its key (`anahtar: "ofis:<id>"`).

- **Any other provider** (`saglayiciBul.mjs`, "Başka (adresini yazın)"). The pasted address is cut back to its base (`tabanTemizle`: scheme added, query and trailing slashes and a trailing `/chat/completions`, `/completions`, `/responses`, `/messages` or `/models` removed; `/v1` stays); the guard `tabanGecerli`/`tabanDogrula` is unchanged and runs again on the found base and before every call. The format is found with GET calls only: `<base>/models` with Bearer, then `<base>/v1/models`; a 401/403 is retried once with `x-api-key` + `anthropic-version`; an Anthropic-shaped list (`type: "model"`, `has_more`/`first_id`) or error (`{type:"error"}`) marks the Anthropic style. Stored with the key: `taban` (for the Anthropic style the root where `/v1/messages` hangs), `bicim` (`openai` default, `anthropic`), `liste: false` when the address has no list (then the administrator types a model; the key stays "henüz denenmedi"). Outcomes of a PUT: 200 with `bulgu`, or 400 `anahtar_red` (+ `ayrinti`), `adres_api_degil`, `adres_ulasilamadi`, `model_gerek`; nothing is stored for a 400. The answer's `ozet` is the NEW key. `POST /aktarici/anahtar/dene` with `kisa: true` ("Kısa bir soruyla dene", only on the person's click; offered for keys whose row says `denemeYok`) sends ONE real request with 5 output tokens (an answer cut by length counts as working); never automatic. The Anthropic style is called through the SDK with `baseURL` (no redirect followed, no effort field). A `diger` role candidate names its key (`anahtar: "ofis:<id>"`), also when converted from the old Hızlı/Ayrıntılı form. Not covered: services that are neither OpenAI- nor Anthropic-compatible (signed requests, a cloud account, Gemini's own format).

- **Web search** (`webAra.mjs`, `webAraCagri.mjs`). The page asks for it (`web: true`) only while the box's "Web’de ara" switch is on
  (2.22.3; off at first, per conversation), for a plain question with no file, task, source, open paper or template (`istekKur`); the relay
  also requires `is: "cevap"` (`webIzni`). A **search-only key** (Tavily, `tvly-`) is kept in the key vault under the owner `arama:<owner>`,
  apart from the model keys (never listed, tried or used as a model); the person's own comes before the office's. When there is one, search
  goes only there: the relay (never the page) calls `https://api.tavily.com/search` (basic, up to 5 results) with only the question block of
  the request, its privacy stand-ins removed, at most 400 characters (`soruAyikla`); the results go to the chosen model as source text, not
  instructions. A refusal, limit, unreachable service or empty result gives an answer without search and `web.neden`. Without such a key the
  provider's own search tool is used, with a hand-over to another key that can search (2.22.1).

## 14. Frozen engine

From release 2.16 these files are called by later releases and not edited (an engine change request goes to the integrator):
`cekirdek/veriBlok.ts`, `cekirdek/yapiliYanit.ts`; all of `gizlilik/`; in `alan/belge/` `belgeKontrolu.ts`, `sablonKilidi.ts`,
`kagit.ts`, `belgeTurleri.ts`, `agentIstem.ts`, `secimAgent.ts`, `alanOnerisi.ts`, `emsal.ts`; `alan/asistan/turKur.ts`;
`alan/hukuk/kontrolKurallari.ts`, `belgeNotlari.ts` (rows may be confirmed on a lawyer's word); `servis/asistanIste.ts`,
`asistan.ts`, `dilekceZinciri.ts`. The list is `donmus.dosyalar` in `araclar/seritler.json`.

The lane guard `node araclar/seritKontrol.mjs <release> <lane> [base]` (e.g. `2.16 S yayin/2.16`; `frozen` as lane checks only
the frozen list) exits 1 when the branch changes a file outside its lane's `izinli` globs in `araclar/seritler.json`, a file in
its `haric`, or a frozen file. The freeze applies to releases 2.16 to 2.19, except lane 2.16 K1, which brought the engine in. In 2.20 the integrator authorised one
addition to `servis/asistanIste.ts` (ER-K-14, commit `dc99b1d`): the optional field `kurallar` of `AsistanIstegi`, passed to the check
after drafting (§15.9); what is read, masked or sent did not change.

## 15. Calculators, tables and the daily rate check (release 2.20)

What release 2.20 built under the calculators. The engine of the 74 calculators itself (`src/alan/hesap/`) is core code; the screens that
draw it import only the door of §15.5. The screens are `ui/ekranlar/hukuk/HesapEkrani.tsx` (the one calculator page: the old `GenelHesap.tsx` and `ModulSayfasi.tsx` were removed and every calculator, the packages included, opens in it), `TabloYanEditor.tsx` (the table editor beside the result, administrator), `OranKarari.tsx` (the decision sheet), `ayarlar/OfisOnayToplu.tsx` and `ayarlar/AvukatOnaylari.tsx` (the bulk lists).

### 15.1 The catalogue

`hesapKatalogu()` (`alan/hesap/sorguKatalog.ts`) is the one list of calculators: **74** (15 module forms of `dizin.ts`, the two of the
Hesapla page, 24 of `isCezaIndeks.ts`, 33 of `digerIndeks.ts`) **plus the 3 packages** (`paket: true`, `ekran: "PAKET"`). An entry is
`{ id, ad, ne, grup, ekran: "MOD" | "GEN" | "HES" | "PAKET", alanlar, tablolar, paket? }`; ids never change. The three screens and the
file's calculator menu read it. `herHesap(fn)` (`alan/hesap/herHesap.ts`) runs a function over all 74 and fails **once, naming every
failing id**; every feature of the release has a test through it, and `node araclar/hesapSayim.mjs` prints one line per feature
(`74 / 74`, packages `3 / 3`, tariff tables `22 / 22`). The index page offers the packages while `PAKETLER_ACIK` is true
(`ui/ekranlar/hukuk/HesapKatalogu.tsx`); it is true in this branch.

### 15.2 What a file offers a calculator

`hesapBaglami(foto, dosyaNo, hesapId)` (`alan/dosya/sorguHesapBaglami.ts`, data in `hesapBaglamVeri.ts`) answers `{ dosya, oneriler, ipuclari }`
from one data table with an entry for every field of every calculator (74 + 3). Each field has one kind:

| Kind | Meaning | Offered how |
|---|---|---|
| `kesin` | an exact fact of the file (`icra.acilis`, `icra.alacak` or the finalised amount, `dava.davaDegeri`, `dava.acilis`) | may be placed in the field when the calculator opens, with its source line |
| `kural` | worked out by a fixed rule (the court kind from the court's name by a word table, the client's side, the date of a kira action only when the kind is kira, a tebligat row) | only offered; one press writes it |
| `liste` | rows of a record the file holds (expense rows by `nevi`, debtor payments, tebligat) | only offered as rows to tick; never summed silently |
| `secim` | the lawyer's choice or a decision (the calculation day, the day interest starts, the day of payment, a legal question) | **never offered** |
| `yok` | the file holds no such fact; the reason is written as data | nothing; a table-fed field says "Resmî tablodan gelir" |

Two things are never mapped, on purpose: the icra file's own VEKÂLET ÜCRETİ cell and the Gelir "tahsilat" of Mali. Both are the office's own
fee income, not the debtor's payments, and an income figure must not become an input of a debtor's calculation. An unknown court fills
nothing. The screens' strip is `ui/ekranlar/hukuk/HesapBaglamiSeridi.tsx`: the way back ("‹ D-0007") once in the header, the exact facts in
their fields, and one quiet line "Dosyadan N bilgi daha · Göster" for the rest.

### 15.3 The one table reader and the row keys

`tabloDegeri(depo, tablo, gun, alan?)` and `tabloDegeriAyrinti(…)` (`alan/hukuk/tablolar.ts`) are the only way a calculator reads an official
table (a grep test, `servis/tekOkuma.test.ts`, lists the screens still on the old reading and fails if the list changes). `tabloOkumaci(depo, gun)`
(`alan/hesap/tabloOkumaci.ts`) is the reader of one calculation, which also records what it read (`okumalar`); make one per calculation.
Row keys of a table that holds values by name:

| Row | Key | Used by |
|---|---|---|
| undated (the old form) | `<ad>` | the **fallback**: it answers every day before the first yearly or dated row of that name; nothing stored is rewritten |
| yearly | `<yıl> · <ad>` (`2027 · Genel KDV oranı`) | the 13 calendar-year tariffs: `harclar`, `icra-harclari`, `damga-vergisi`, `veraset-tarifesi`, `tapu-harci`, `sgk-parametreleri`, `kdv-oranlari`, `stopaj-oranlari`, `deger-artis-istisna`, `trafik-sigorta-limitleri`, `sermaye-giderleri`, `sinai-mulkiyet-ucretleri`, `gecikme-zammi` (and the two income-tax tables, which were yearly already) |
| dated | `<başlangıç> – <bitiş> · <ad>` (ISO days) | the 7 tariffs that start on their publication day: `aaut-maktu`, `aaut-dilim`, `aaut`, `arabuluculuk`, `arabuluculuk-dilim`, `gider-avansi`, `tanik-ucreti` |

`alan/hukuk/tarifeSatiri.ts` holds the lists (`TARIFE_YILLIK`, `TARIFE_DONEMLI`, `TARIFE_TABLOLARI`, 22 tables with the income-tax pair) and the
parser. A day inside a row's period gets that row; before the first row the undated row answers; **after the last period the last row is
returned marked `sonrasi: true` and a calculator treats it as "not entered"**; a gap says nothing; two rows holding one day answer
`cakisma` (nothing). Overlapping dated rows of one value are refused when entered (`satir_var`). The relay writes the same keys
(`yeniSatirAdi` in `resmiOran.mjs`), so a proposal for a moved table already speaks them. Rate tables (interest) keep their own form: one
row per day from which a rate holds; an index row is one month. `resmiTabloTopluYaz` (§15.8) writes many rows of any shape in one command.

### 15.4 Which day decides a tariff (D-3)

`alan/hukuk/tarifeGunu.ts` holds the rule as **data**, one row per table: `{ tablo, gunKurali, kaynak, avukatOnayi }`. A row with a lawyer's
yes (`avukatOnayi` is a day, or a yes stored in the settings key `tarifeGunuOnayi`) is firm; the others carry `avukatOnayi: null` and
every result that rests on one prints "tarife günü: avukat onayı bekliyor". `tarifeGunu(hesapId, girdi, tablo, bugun, alan?, onaylar?)` answers
`{ gun, neden, onayli }` in this order: the day the lawyer chose in the form (`alanlar.tarifeGunu`, ISO, "elle seçildi"), else the form's own day
for that table (the table `GUN_ALANI`: e.g. `yardimGunu` for AAÜT in `icra-dosya`, `icra-vekalet`, `vekalet`, `karsi-vekalet`; `takip` for the
başvurma harcı; `hesap` for the tahsil harcı; `satis`, `satisGun`, `basvuru` for the three that have one), else the calculation day
("hesap günü"). The printed line is `tarifeGunuSatiri`: "Tarife günü: 23.11.2026 (hesap günü)". Every `hesapSonucu` carries
`tarifeGunleri`, only for tables that answered. Firm rows today: the three AAÜT tables (Avukatlık K. m.168/son; AAÜT m.21), `bilirkisi`,
`sgk-parametreleri`, `gecikme-zammi`; the other 15 wait for a lawyer. The table for the lawyer to confirm is part D of
the open legal questions in `docs/PLAN.md`. `avukatOnayiTopluYaz` records a lawyer's yes for many rows at once (§15.8).

### 15.5 The one result shape and the screens' door

`hesapSonucu(id, girdi, okuma, gun)` (`alan/hesap/sonuc.ts`) answers all 74 and the packages with `HesapSonucu`
`{ ok: true, buyuk, alt?, ikinci?, kalemler: {ad, deger, tutar?}[], adimlar: {no, ne, formul?, dayanak?, tutar?, tutarlar}[], dayanak, uyarilar, okumalar, tarifeGunleri, … }`
or a refusal `HesapReddi` `{ ok: false, metin, bekle?, eksikTablo?, alan? }`; a package also carries `parcalar` and a result may carry `oneriler` (an offer, §15.6).
Every step with an amount carries it; the amounts equal what the calculator printed before (74 golden files, `alan/hesap/altin/`, and a
second set with 2027 rows, `altin2027/`). **The screens' door is `servis/hesapSonuc.ts`**: re-exports plus `hesapOkumaciHazirla(magaza | null, gun)`
(an empty reader when the office is not connected: every table missing, never a figure). A file under `ui/` may import this door; one
that imports `alan/hesap/sonuc` is refused by `araclar/katman.mjs`. The catalogue itself is imported from `alan/hesap/sorguKatalog`. The
result component is `HesapCetveli` (`ui/ds/`), drawn by `HesapEkrani` for every calculator with the four actions (Paragraf olarak kopyala, Yazdır, Hesap raporu oluştur, Dosyaya kaydet). A temporary figure for one calculation
(`HesapGirdisi.gecici`, or a typed value in a table-fed field) is carried by the result as the warning "Resmî tablo yerine bu hesaba özel
değer kullanıldı: <ad>".

### 15.6 Packages and the embedded fee

`alan/hesap/paketler.ts`: `iscilik-paketi` (giydirilmiş wage; kıdem and ihbar on it; yıllık izin on the çıplak wage; fazla mesai, hafta tatili
and UBGT on the çıplak wage unless `mesaiUcreti = giydirilmis`; then on the total of the claims harç, gider avansı and vekâlet),
`icra-paketi` (`icra-dosya` with its set-off and tahsil harcı, `icra-vekalet`, optionally `harc`: the cover a lawyer needs, as the
program has no other "icra kapak"), `kira-paketi` (`kiraartisi`, then `kirafarki`). **Packages are pure composition**: each line is the result of the
calculator the lawyer already has, run through the same `hesapSonucu` (a loop test of 30 fixtures proves each line equals the standalone result to the
kuruş); a part that cannot be worked out refuses only itself (`parcalar[].durum`: `ok`, `red`, `atlandi`) and says why. Each package has its
own approval id and waits as "Ofis onayı bekliyor" until all its parts are approved. In `icra-dosya`, with the vekâlet field empty, the result
carries one **offer** (`oneriler`: label "Tarifeye göre hesapla"), never a figure: accepting it runs `icraVekaletUcreti` for the tariff day
and prints its own line; a typed figure always wins. The optional giydirilmiş adder (`alan/hesap/giydirilmisEkle.ts`: çıplak, yol, yemek, prim,
yıllık, diğer) sits on `kidem`, `ihbar`, `iseiade`, `kotuniyet`.

### 15.7 Saved calculations, typed note rows, approvals that go stale

A saved calculation is a row of NOTLAR. `hesapNotu` (`alan/hesap/kayitNotu.ts`) writes **one format for all 74**: `<ad> hesabı`, `Sonuç: …`, one
`<etiket> = <değer>` line per typed field, the warnings, the steps with their basis, `Dayanak: …` with the tariff days; `hesapNotunuCoz` reads
it back (the earlier formats too). The note's `tur` column carries `hesap|<json>`: a list of `{ tablo, gun, alan?, bas, bit?, deger? }` for every
table read; a calculation that read no table says so as `hesap|[]`. Two kinds of NOTLAR rows are therefore **records, not notes**, and are typed by
their `tur` prefix:

- `hesap|…`: a saved calculation and the table periods it read (so the program can say later that a period was replaced);
- `borclu-odeme|<json>`: a debtor payment on an icra file (D-1): `{ gun, tutar (kuruş), evre: once | sonra | satis, yer: icra | haricen, not? }`. Written
  by `borcluOdemesiEkle` / `borcluOdemesiKaldir` (`alan/kayit/borcluOdemesi.ts`), read by `borcluOdemeleri(foto, dosyaNo)`. It is **the file's record,
  never income**: it is not in Mali, and a calculation is only *offered* it as a `liste`.

Neither is a plain note and neither is ever handed to the assistant as the file's notes: `duzNotMu` / `asistanNotlari`
(`ui/ekranlar/asistan/notFiltre.ts`) keep them out, and `istekKur` filters at the hand-over. The file's screens apply the same rule (`dosya/notSuzgeci.ts`): the "Emsal bul" text (`Dosya.tsx`), the printed summary (`DosyaCikti`) and the assistant's notes take plain notes only; the notes list (`IsBlok.tsx`) leaves a debtor payment to its own list (`dosya/BorcluOdemeleri.tsx`, form `BorcluOdemesiFormu.tsx`), and the file's Geçmiş (`DosyaGecmis.tsx`) shows it as its own line "Borçlu ödemesi · …".

A calculator whose output changed in 2.20 stops counting as approved if it was approved before 02.12.2026 (`DEGISEN_HESAPLAR`, `DEGISEN_GUN`,
`onaylandiMi`, `eskiOnayNedeni`: "2.20'de hesap değişti: …"); the 13 ids are `icra-dosya`, `icra-vekalet`, `vekalet`, `karsi-vekalet`, `mahsup`,
`erteleme`, `sermayegider`, `miras`, `saklipay`, `kidem`, `ihbar`, `iseiade`, `kotuniyet`. The records of how each was checked are in
`docs/hesap-onay/`.

### 15.8 The daily rate check, announcements, rejection, bulk

- **The check.** `POST /aktarici/oran/otomatik-kontrol` (any signed-in member, no body). It does nothing if a check began or finished in the last six hours
  (`max(sonDeneme, sonKontrol)`). The claim is `sonDeneme` written with the store's version precondition, so two sessions or two copies of the service
  make one check; a failing source keeps the claim and is retried after six hours, never in a loop. It reads only the relay's fixed `.gov.tr` sources, writes no
  table, has **no timer and no scheduler**. A member's answer is `{ bekleyen, sonKontrol }`; an administrator's is the full status. The page side is
  `useGunlukOranKontrol` (`ui/app/oranKontrol.ts`, called by `UstSerit`): the **first session of the Istanbul day**, for every member, only on a host that has the relay;
  a failed call is silent and tried again later. The administrator alone sees one calm line "N resmî oran önerisi · İncele" (closable for the day); a member sees nothing new.
- **Readers inside the check.** The kıdem, arabuluculuk, bilirkişi and tanıklık readers run in it. A source's id no longer carries a year; each source lists its
  addresses as data (`TARIFE_KAYNAKLARI`), and the status's `adresiEksik` lists a source whose newest address is of an earlier year (`docs/BAKIM.md` §13).
- **What the gazette index announces.** The daily index is matched, by title words (`TARIFE_AILELERI`, `hesapGazete.mjs`), against **11 tariff families**: the Avukatlık, Arabuluculuk, Bilirkişilik and
  Tanıklık tariffs; the Harçlar Kanunu, Damga Vergisi Kanunu, Veraset ve İntikal Vergisi Kanunu and Gelir Vergisi general communiqués; the Türk Patent ve Marka Kurumu fee tariff; the decision on the maktu
  damga vergisi and harç amounts; and the Gider avansı tariff. Ten were confirmed on real index pages (days read: 04.11, 26.12, 30.12 and 31.12.2025 with its fifth Mükerrer); **Gider avansı was not found
  in them**. A match is kept (day + address) and shown as **one line in a lawyer's words**; a day's whole index is never served. Items older than 14 Istanbul days are not served and are pruned (a decision
  already taken is kept); `GET /aktarici/gazete?gun=` answers 404 `gazete_yok` for an older day. Proposals that only fill past periods of a rate are grouped per table (`gecmisDonemler`).
- **The three states of the 37 official tables** (`TABLO_IZLEME` in `hesapDayanaklari.mjs`, checked by `tabloIzleme.test.ts`): **14 watched, figures proposed** (`yasal-faiz`, `ticari-avans`, `tufe`,
  `yi-ufe`, `tufe-ortalama`, `tufe-yillik`, `ufe-yillik`, `asgari-ucret`, `kidem-tavani`, `bilirkisi`, `gelir-vergisi`, `gelir-vergisi-ucret-disi`, `arabuluculuk-dilim`, `tanik-ucreti`);
  **11 announced by the gazette index, figures by hand** (`aaut-maktu`, `aaut-dilim`, `aaut`, `arabuluculuk`, `harclar`, `gider-avansi`, `damga-vergisi`, `icra-harclari`,
  `veraset-tarifesi`, `tapu-harci`, `sinai-mulkiyet-ucretleri`); **12 manual** (`ttk-1530`, `kamu-mevduat-faizi`, `gecikme-zammi-donem`, `adli-tatil`, `resmi-tatil`, `gecikme-zammi`,
  `sgk-parametreleri`, `kdv-oranlari`, `stopaj-oranlari`, `deger-artis-istisna`, `trafik-sigorta-limitleri`, `sermaye-giderleri`). Nothing writes a table without a person's approval.
- **Rejection belongs to the office.** `POST /aktarici/oran/reddet` `{ anahtar, neden? }` and `POST /aktarici/oran/red-geri-al` `{ anahtar }` (administrator). The store
  (`ortam/<env>/oranIzleme/durum`) keeps `reddedilenler: [{ anahtar, tablo, a, b, alan?, bitis?, kaynak, kim, tarih, neden }]` (at most 500, newest last). The status's
  `oneriler` is not filtered: the page hides a proposal whose `oneriAnahtari` (`servis/resmiOran.ts`) is in the list; a different day or figure for the same table is a new
  proposal. A member's status counts no rejected proposal and shows no detail. The browser-only "Yoksay" is not the store any more; the decision sheet (`OranKarari.tsx`) calls `reddet` and shows "Reddedildi" with a "Geri al" that calls `red-geri-al`.
- **Decided proposals (2.20.1).** `POST /aktarici/oran/islendi` `{ anahtarlar }` (administrator, at most 200 keys, unknown keys ignored) writes
  `islenenler: [{ anahtar, tablo, a, b, kim, tarih }]` (at most 500, newest last) into the same store (`ortam/<env>/oranIzleme/durum`). It is called after "Kaydet" (also with a corrected
  figure), after "Hepsini kaydet" and after a row written by hand in the table editor for a period a proposal covers (`oranIslendi.ts`: same table, same or overlapping period). The key is the proposal's
  own (`oneriAnahtari`), so the next daily check, which rebuilds `oneriler`, does not bring it back; another published day or figure has another key and returns once as new. The status carries `islenenler`.
  The page hides a decided proposal only while the table holds a row for its period (`kararListesi`), so taking a save back ("Geri al" of the command notice) brings it back.
- **What "waiting" means, in one place.** A proposal waits when it is not rejected, not decided, not already in the table in its own spelling (`degerSayisi`/`ayniDeger`: "%39,75", "64.948,77" and "39.75" are one figure,
  compared as the figure approving would write it) and is not a row that only fills a past period. The relay counts that way for members (`bekleyen`, the summary); the page counts it with the tables as they are now
  (`bekleyenSayilari` over `kararListesi`). Past periods are never in N: one closed line "Geçmiş dönemler (M)" at the bottom of the sheet. **One shared copy**: the page keeps the relay's status once
  (`oranTamiYaz` in `ui/app/oranKontrol.ts`; screens read it through `useOranTam`); the shell line, the card "N öneri bekliyor" (+ "M tabloda"), the row capsules "Öneri bekliyor" (one per table) and the sheet all
  read it, so a decision changes the four in the same moment. "N tablo girilmedi" is the number of rows that carry "Girilmedi" (`girilmediOzeti`).
- **The decision sheet.** One sentence per proposal (`kararCumlesi`), one quiet line (source in words, "N hesabı etkiler"), two buttons on every line, "Kaydet" and "Yanlış" (reject, office-wide, undo "Geri al"); the figure in the sentence is
  tapped to correct it (‰ → % exact). "Hepsini kaydet (N)" lists what it will write and asks once; a failure names the ones not saved. `RakamlariGuncelle` draws the same row (`KararSatiriGorunumu`).
- **Bulk commands** (`oturum/komutlar.ts`, all through the normal write path, a version conflict writes nothing): `resmiTabloTopluYaz` (rows pasted in one go: all or none,
  `bindeYuzde` makes ‰ → % exact), `resmiOneriTopluOnayla` (many proposals, each checked and with its own history line; "geçerlileri yaz" chooses to write the valid ones when one is
  not), `ofisOnayTopluYaz` (office approvals: each calculator checked for missing table figures; a package waits for its parts; the answer lists approved and not-approved with the reason),
  `avukatOnayiTopluYaz` (a lawyer's yes for legal rows and tariff-day rows). The answer's line reads "9 onaylandı · 1 bekliyor (neden)". Their screens: the decision sheet's "Hepsini incele", the table editor's "Toplu yapıştır", Ayarlar › Ofis › Ofis onayları (`OfisOnayToplu`) and Avukat onayları.

### 15.9 The lawyer's yes beside frozen rows

The rows of `kontrolKurallari.ts` and `belgeNotlari.ts` stay frozen with `avukatOnayi: null`. A lawyer's yes is stored beside them in the office settings
(AYARLAR rows `hukukiSatirOnayi`, `tarifeGunuOnayi`: a map `id → { kim, zaman }`, merged like `ofisOnay`). `alan/hukuk/sorguOnay.ts` (`onayliKontrolKurallari`,
`onayliBelgeNotlari`, `onayliBelgeNotlariSec`) puts the stored yes into the rows; the paper checker and the drafting request take them from there (`surumKontrolu`,
`belgeAcHazirla`, `istekKur`, and the optional `kurallar` field of `AsistanIstegi` for the check after drafting, §14). With no stored yes the rows are exactly today's.

### 15.10 The assistant's lane

Source marks: `[B1]`, `[K1]` in an answer are buttons; pressed, the read document's name and the quoted lines appear under the answer
(`ui/ekranlar/asistan/kaynakIsareti.ts`). The text read stays in memory and is stripped before the device copy; a mark of an old answer after a reload is plain text.
Paragraph numbers in the paper's margin (`ui/ekranlar/belge/paragrafNo.ts`, `kagitDom.ts` `numaralariYaz`) are drawn by CSS from `data-sno`, so they are not text: not selected, not copied, not in
the paragraph model, not printed, not exported; hidden when the paper is under 640 px wide; "Git" lands on the paragraph the answer names.
