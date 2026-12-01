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
| 2 | `sema/` | one description per tab kind: field types, headings and their aliases, derived columns, format steps | 1 |
| 3 | `google/` | plugs to the outside: table store, Drive, Calendar, backups, model, device storage. Real adapters and fakes | 1 |
| 4 | `gizlilik/` | the privacy gate: `hazirla` is the only way to build a model request | 1, 2 |
| 5 | `veri/` | read path (table → records), the `Plan` type, the one executor | 1, 2, 3 |
| 6 | `alan/<slice>/` | the domain: commands are pure planners, queries live in `sorgu*.ts` | 1, 2, other slices, 5 (types only) |
| 7 | `oturum/` | connect, the in-memory store, profile, waiting list, calendar follow-up. No React | 1–6 |
| 8 | `servis/` | export, document reading, agent, case law. Returns results; writes no records | 1–7 |
| 9 | `ui/` | `ds/` design system, `kancalar/` hooks, `app/` shell, `ekranlar/` screens | 1, 7, 8; from 6 only `sorgu*` files and types |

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

## 6. Schema drift and format steps

Columns are found by normalised heading and aliases. An unknown column is kept and never overwritten. A missing column
makes its fields unavailable and the commands that need them refuse. A duplicate heading or a missing record-number
heading makes the tab read only.

Format changes are numbered steps recorded per file (`kcd-duzen`). A step is recognised by its effect, never deletes,
and a failure stops only that file.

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
- **Page memory:** the snapshot of the office, chats, the undo list.
- **Browser storage** (prefixed `kcd2:`, every call may throw): preferences; unsaved drafts (written on Çıkış or when
  another person signs in, at most 25 per person, 30 days) and the waiting list, both encrypted with a key that cannot
  be exported. A browser that cannot encrypt keeps nothing. With **Ortak bilgisayar** on, nothing is kept.

An unsaved draft is lost on reload unless it was saved to Drive.

**Relay route that makes a workbook: `POST /aktarici/db/tablo/masraf-defteri-ac` `{ yil }`** (`tabloDeposu.masrafDefteriAc`). The only way
the page causes a new workbook to exist. Any signed-in member; refused during maintenance; `yil` must be the relay clock's Istanbul
year or one before or after (else 400 `masraf_yili_gecersiz`). It makes one empty copy (tabs, headings, dressing) of the newest
`masraf:<year>` ledger under an id the relay makes (`masraf-<year>-<12 hex>`), and in ONE commit registers it (TABLOLAR and SEKMELER
rows of the settings file, the record `tabloDurum/acilan`), under the environment's lock. A year that already has a ledger answers it
(`acildi: false`). Nothing is deleted: a workbook left unregistered by a failure is registered by the next call. The page then reads the
connection again and writes the expense (`komutKos`): one action for the lawyer.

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
- **Dated tables** (`alan/hukuk/tablolar.ts`): `tabloDegeri(depo, ad, tarih, alan?)` answers the figure of a table row that
  holds on a given date, or nothing.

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
- **The relay:** the page sends the job name as `is`. A chosen effort wins; otherwise the job decides (`kota.eforSinirla`,
  `hizmet/aktarici/koruma.mjs`): `medium` for duzenle, emsal, takvim, cevap, eposta, arastir, `high` for the rest; never `max`
  by itself, and a person's ceiling still applies. An empty model answer is `bos_yanit`: there is no hidden second call.
- **Names:** with **Taraf adlarını maskele** on, full party names and, for names of several words, each single word of three
  letters or more written with a capital first letter are replaced by labels (`gizlilik/maske.ts`, `adAdaylari`).

## 14. Frozen engine

From release 2.16 these files are called by later releases and not edited (an engine change request goes to the integrator):
`cekirdek/veriBlok.ts`, `cekirdek/yapiliYanit.ts`; all of `gizlilik/`; in `alan/belge/` `belgeKontrolu.ts`, `sablonKilidi.ts`,
`kagit.ts`, `belgeTurleri.ts`, `agentIstem.ts`, `secimAgent.ts`, `alanOnerisi.ts`, `emsal.ts`; `alan/asistan/turKur.ts`;
`alan/hukuk/kontrolKurallari.ts`, `belgeNotlari.ts` (rows may be confirmed on a lawyer's word); `servis/asistanIste.ts`,
`asistan.ts`, `dilekceZinciri.ts`. The list is `donmus.dosyalar` in `araclar/seritler.json`.

The lane guard `node araclar/seritKontrol.mjs <release> <lane> [base]` (e.g. `2.16 S yayin/2.16`; `frozen` as lane checks only
the frozen list) exits 1 when the branch changes a file outside its lane's `izinli` globs in `araclar/seritler.json`, a file in
its `haric`, or a frozen file. The freeze applies to releases 2.16 to 2.19, except lane 2.16 K1, which brought the engine in.
