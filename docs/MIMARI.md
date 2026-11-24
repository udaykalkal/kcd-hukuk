# KCD Hukuk 2.0 — Architecture

The one architecture file. Folder notes link here; they do not repeat it.

## 1. What the program is

One inlined HTML page, served by a small relay that holds the office Google access and stores no record (`hizmet/aktarici/`, `docs/KARARLAR.md` Y-48; this is the product host and it wins over the host paragraphs below where they differ). There is no office database and no public website. Every lawyer's laptop reads and writes the same workbooks. The sheets are the only shared record, so a cell written on one laptop is the cell the others read. Lawyers also edit the sheets by hand. Sync is two-way (§4).

The page is the Mac application, the Windows application, the local page, a Claude artifact, or a Codex artifact. An iPhone install is this same page added to the home screen from Safari. A raw GitHub download of an unsigned iPhone package is not a host. This repository has no iOS project. A person uses whichever of these hosts they have.

Which host is running is decided only in `google/ortam.ts`. Screens never call a host. The executor sees four plugs (`sheets`, `drive`, `calendar`, `gmail`) and one model plug. Each host fills those plugs or leaves one empty. An empty plug makes that service unavailable. It never causes a second spreadsheet or a second Drive file to be created.

A Claude artifact fills the plugs through `window.claude.use("mcp").callTool` on the viewer's connectors, and the model through `claude.use("sample")`. Sheets is usable there only when the connector can read and write a range of cells. A connector that returns the whole sheet as an export is read-only. Gmail is the draft tool only. Claude sayfası is a choice only when this same HTML page is already open inside Claude. The button does not launch Claude. The local window cannot become an artifact.

Codex can show the page. It has no in-page Google bridge. The Google plugins of Codex run in the Codex session, not in the published HTML, so that page does not fill the plugs and cannot write Sheets or Drive.

Each plug is filled from its own source, chosen once at connect (`google/plug.ts`, Y-41): Sheets from the Claude connectors or the Google sign-in, the model from `claude.use("sample")` or an API key. A page may use one source for Sheets and another for the model. A source that cannot prove itself ready is passed over and its reason shown; a plug nobody can fill stays empty.

The Mac application, the Windows application and the local page fill the plugs by the office Google sign-in. The local page reaches Sheets and Drive through a Google Cloud OAuth client, a token store on that computer, and a REST adapter in `src/google/`. `window.claude.use` is only the Claude host. `google/ortam.ts` returning `"uygulama"` does not itself read a cell.

E-POSTA and ŞİFRE select who is at the keyboard. That selection is not authentication: reading the password requires the Google sign-in, which is a different credential, and the password is plaintext. Colleagues who can open the office sheets can read the passwords and the keys. PIN (4–6 digits, salted SHA-256, readable by the office) is only a lock screen, not security, and it is not the login. Each person has a profile. A person may have several keys and picks one in settings.

Those profiles and keys have an office workbook, `KCD HESAPLAR` (`1uSPQub1J7QcCciLhpaOYcNdb9YfFCe3mNzFlVJAe6pE`), in `10- OFİS TABLOLARI` (`1D5K5c3WSJ8ELccbweRVmJn5APy1QEIr6`). `HESAPLAR` is E-POSTA, AD, ŞİFRE. `ANAHTARLAR` is E-POSTA, SAĞLAYICI, HAT, ANAHTAR. SAĞLAYICI is whatever name the person types. HAT is `ofis` or `deneme`. One e-mail may have many key rows. There is no PIN column and no SİLİNENLER tab. The other six workbooks have no login tab. There are no per-person permissions. The profile and the keys stored on this computer remain the stand-in until a read of `KCD HESAPLAR` goes through the same cell check as every other save (§4). This stand-in is not the product's connection. Opening without Google shows nothing.

GitHub Releases are how each laptop would take a new program the next time it opens, after unsaved typing. An update replaces the program only, not the Google login, the profile, the keys, or the decision archive. There is no remote yet. The updater is not in this repository.

The plans, the executor and the cells do not change with the host. Case law is the public decision archive as its own search, not a search inside this page (`docs/KARARLAR.md` Y-09). A decision is sent to the model only when the lawyer ticks it. On a Claude artifact, small coordination data lives in `claude.use("db")`. In the applications it lives on the computer. Neither store holds a copy of the records. Chats live in memory only. An unsaved petition lives in memory only. Refresh drops both. The waiting list for sheet edits may survive (§8).

The office's existing sheets are the contract. The old repository `~/Documents/KCD Hukuk 1.0` is read-only
reference: its column definitions, deadline rules and writer protocol are re-specified here, never copied by name.

Drive shows two offices. KCD is this office, and it is the only place the program writes. The spreadsheets live in
KCD, in the folder `10- OFİS TABLOLARI` (`1D5K5c3WSJ8ELccbweRVmJn5APy1QEIr6`): the expense list, the hearing list, the application log, the client list,
the case list, the income sheet, and `KCD HESAPLAR`. A new sheet, a new Drive file, and a calendar event are created only under KCD. A folder outside KCD is refused.

The six mapped heading lists (DAVALAR, İCRA, SORUŞTURMA, ARABULUCULUK, MÜVEKKİLLER, DURUŞMALAR) still match. No mapped heading was renamed or removed. Each of those grids has one KCD NO and no repeated heading.

`KCD UYGULAMA KAYITLARI` has GÖREVLER, NOTLAR, SÜRELER, TEBLİGAT, ÖZET, ETKİNLİK, KARARLAR, EMSALLER, BELGE KAYITLARI, YAZIŞMALAR, HATALAR and SİLİNENLER. KARARLAR on that file is a decisions tab (KCD NO, ANAHTAR, TÜR, KARAR, PARMAK İZİ, HEDEF, KİM, TARİH, AYRINTI), not the dropped product log. Gelir has a TAKSİTLER tab. The program does not write TAKSİTLER yet. Y-25 is not re-decided here.

The live Masraf file is already the ledger named 2026-MASRAF DEFTERİ, with archive tabs. This program still does not write it. The reader treats a kayıt that remains only in SİLİNENLER, or only in an archive tab, as retired. The writer still never deletes a row (Y-24).

AYH is another law office and a client of KCD. On Drive it is the folder `YUCEAKTAS HUKUK`
(`1O28PZQTGbDKwm_mi16WGuscpx9P7owEh`): client list, powers of attorney, lists and reports, templates, and
accounting. Read-only covers that folder and every folder inside it, not only the AYH root. The program may read a file there when the lawyer ticks it. It never creates, renames, replaces, or
deletes anything under AYH, and it never writes an AYH spreadsheet. Drive may still show a lawyer as a writer
there; the program refuses the write anyway. Before any real Drive write the program walks the parents until it knows the folder is under KCD and not under AYH. `klasorYazilabilir` refuses AYH and every folder whose parent walk includes it, and it refuses a folder whose walk does not reach KCD. No live Drive write runs from that rule. Work done for AYH is a KCD record. A second workbook that would
receive a moved case is not this office's layout.

## 2. Modules and import direction

Imports point down this list only. A module never imports one below it.

| # | Folder | Holds | May import |
|---|---|---|---|
| 1 | `cekirdek/` | `para` (Kurus), `tarih` (injected clock, Europe/Istanbul), `metin` (Turkish folding), `kayit` (KayitNo, RowRef, Deger), `sure` (deadline rules as data + one pure calculator), `hata` (codes and the one Turkish text table), `yanit` (answer types) | nothing |
| 2 | `sema/` | one template per tab kind: field types, heading aliases, dynamic tab names (`BİTEN {yil}`), AYRINTI JSON fields, derived and formula columns (read-only), format steps | 1 |
| 3 | `google/` | plugs: `sheets`, `drive`, `calendar`, `gmail`, `claude`, `ictihat` (later), `depo` (app db + browser storage). Each has a real adapter, a fake, and one contract test run against both | 1 |
| 4 | `gizlilik/` | pure `hazirla(istek) → { govde: Temiz, iz } \| Red`. The `claude` and `ictihat` plugs accept only `Temiz` | 1, 2 |
| 5 | `veri/` | read path (file → rows → records), heading map, integrity checks, the `Plan` type, the one executor, request budget | 1, 2, 3 |
| 6 | `alan/<dilim>/` | vertical slices: `dosya`, `muvekkil`, `durusma`, `sure`, `kayitlar`, `bugun`, `gelir`, `masraf`, `belge`, `hukuk`, `ayar`. Commands are pure planners; queries live in `sorgular.ts`; derived-column functions | 1, 2, other slices, 5 (types only) |
| 7 | `oturum/` | connect, the in-memory store, the profile (§1), waiting list, devices, refresh, the follow-up reconciler. Wires `veri`, `alan`, `google`. No React | 1–6 |
| 8 | `servis/` | export, document reading/OCR, agent, case law. Returns results; never writes sheets | 1–7 (plug read methods; AI only via `gizlilik`) |
| 9 | `ui/` | `ds/` design system, `kancalar/` (`useOturum`, `useSorgu`, `useKomut`, `useBekleyen`), `app/` shell, `ekranlar/` screens | 1, 6 (`sorgular.ts` only; types anywhere), 7, 8 |

Screens never import a planner: `oturum` exposes the command list and runs a command by name.

`araclar/katman.mjs` (part of `npm run kontrol`) fails on: an import against this order, React outside `ui/`, any
write to `window`, a connector tool name outside `google/`, a column heading (an all-capitals string literal)
outside `sema/` and tests — a line that legitimately needs one carries `// katman: baslik-degil`. File length over
400 lines is a warning.

## 3. Core types

```ts
type Kurus = number & { readonly __b: "kurus" };          // integer; lira text only at the sheet edge (sema type "para") and in ds formatting
type KayitNo = string & { readonly __b: "kayitNo" };      // "D-0118" — THE record identity
type RowRef = { dosya: string; sekmeId: number; kayitNo: KayitNo };
type Hucre = { alan: string; once: Deger; sonra: Deger }; // once = the value this session read
type Adim =
  | { tur: "yaz"; ref: RowRef; hucreler: Hucre[] }
  | { tur: "ekle"; sekme: SekmeRef; kayitNo: KayitNo; degerler: Record<string, Deger> }
  | { tur: "sil"; ref: RowRef; mod: "silinenler" | "durum" } // silinenler: append a copy to SİLİNENLER; the source row stays. durum: a status word on the same row. Neither deletes a row.
  | { tur: "tasi"; ref: RowRef; hedef: SekmeRef }               // e.g. a past hearing recorded on BİTEN {yil}: add in hedef. The source row is not deleted.
  | { tur: "sekmeAc"; dosya: string; ad: string; sema: string }  // e.g. the new year's BİTEN or Gelir grid; recognised as applied when the tab exists
  | { tur: "hucre"; dosya: string; sekmeId: number; adres: string; once: Deger; sonra: Deger } // grid tabs (ayIzgarasi) only: a cell by address
  | { tur: "satirAc"; dosya: string; sekmeId: number; satir: number };                         // grid tabs only: insert a row inside a block's SUM range
type Plan = { komutId: string; ad: string; kim: string; at: string; adimlar: Adim[]; kirli: RowRef[] };
type Yanit<T = void> =
  | { durum: "yazildi"; komutId: string; deger?: T; uyarilar?: HataKodu[] }
  | { durum: "bekliyor" | "kismen"; komutId: string; kod: HataKodu }
  | { durum: "cakisma"; komutId: string; cakismalar: { ref: RowRef; alan: string; tablodaki: Deger; benimki: Deger }[] }
  | { durum: "reddedildi"; kod: HataKodu; alanlar?: string[]; p?: Record<string, string> };
```

Answers are plain data: they can be logged, stored and retried. Undo is `geriAl(komutId)`.

## 4. How a write works

A command is a pure planner: `(store, girdi, simdi, kim) → Plan | Red`. It validates, then builds cells from the
schema. It never calls a plug.

The executor runs a plan once per spreadsheet file. Every host that fills the sheets plug uses this executor. Codex does not: it has no sheets plug (§1). Two saves at the same moment are decided by the cells, not by who arrived first
in the program. No executor runs until this re-read guard has been proven on a copy. The live office files are not the place that proof is done.

A Sheets batch update is not rejected by Google when the file revision moved. The guard is a re-read of the touched cells immediately before the write. Drive file replace is different and still requires the Drive revision that was read (§7).

1. One snapshot read: the heading row, the kayıt-no column, the target rows.
2. Resolve each kayıt no to its row; check every heading still maps to its field; check each `once` equals the
   current cell (normalised). Stamp, formula and derived columns are not compared. The write lists only cells this session read.
3. Any mismatch → `cakisma`; nothing is written to that file. The screen says Kaydedilmedi, with the reason.
4. Immediately before the write, re-read the touched cells.
5. If any touched cell differs from the value that was read, write nothing. The screen stays Kaydedilmedi, with the reason. The answer is `cakisma`.
6. If they still match, write those cells only.
7. Read back the touched cells with the same normaliser. Kaydedildi is said only when that read-back matches. A mismatch makes the result uncertain and the change is retried. A retry that has not matched is not Kaydedildi.

The screen has those two sentences and no third. Kaydedilmedi names the reason. Kaydedildi comes only after a matching read-back. An unsaved draft is not called Kaydedildi.

A retry decides by state: the cell holds `sonra` → already applied; holds `once` → apply; anything else → conflict.
A kayıt no that already exists anywhere in the file is that kayıt’s one current row. An `ekle` does not add a second row with the same number in another tab.
There are no row versions. A hand edit seen at the re-read is a new cell value, and step 5 refuses to overwrite it. A hand edit between the re-read and the write can still be overwritten, and the read-back only detects it afterwards. A new row touches no existing cell, so two computers can append the same new kayıt no, and a duplicate then makes that file read-only. Drive replace still requires the Drive revision that was read, and the 0b probe list must include that revision check.

Undo is a stored inverse plan (its `once` is what was written), run as a normal command, so it conflicts if
someone changed the cells since.

No earlier copy of the sheets is kept between reads, so rules never compare "before" with "now" across sessions.
A kayıt no is unique in the file, not per tab. A row is found by that number in the current read of the whole file. A hearing that remains only on a BİTEN tab is that hearing's current row. If the number is in SİLİNENLER, the kayıt is retired even when the source row is already gone. If it is in neither a current tab nor SİLİNENLER, a plan that touches it is refused with `kayit_yok`.

The writer never deletes a row. A retirement this program performs appends a copy to that file's SİLİNENLER and leaves the source row. A number in SİLİNENLER is never issued again. The SİLİNENLER headings are SİLİNME TARİHİ, SİLEN, NEDEN, KAYNAK SEKME, KAYNAK SATIR, KCD NO, ÖZET. `KCD HESAPLAR` has no SİLİNENLER tab. The `sil` step is this copy, or a DURUM word on the same row. It does not remove the source row.

## 5. Identity, money, time

- The visible kayıt no is the key, and it is unique in the file, not per tab (§4). D- and M- numbers are office numbers taken from the sheet inside the same checked write, not max+1 in each laptop's memory. They carry no device tag. Event numbers may stay device-tagged. A duplicate number makes those rows read-only and raises an inbox item. A
  hand-typed row without a number becomes an inbox item with "Numara ver". A kayıt no in SİLİNENLER is never issued again, even when the source row is already gone (§4). Row metadata is optional tamper evidence,
  used only if the Phase 0 probe proves it survives sorting and paste. A tab with no kayıt-no heading is read-only (§6).
- Money is `Kurus` everywhere inside the program. The schema's `para` type is the only converter to and from the
  cell. More than two decimals is refused, never rounded.
- "Today" comes from one injected clock in Europe/Istanbul. No module reads `Date` directly.

## 6. Schema drift and format steps

Columns are found by normalised heading plus aliases. The unknown-column rule: a heading that is not in that tab's writable field list is unknown. It is kept and never overwritten. A missing
column makes its fields unavailable and the commands that need them refuse with `sutun_yok`, offering the format
step. A duplicate heading, a missing kayıt-no heading, or a wrong sheet locale makes that tab read-only.

Format changes are numbered steps. Each file records the ids of the steps applied to it in its own metadata
(`kcd-duzen`); a step is recognised by its effect, never deletes, and a failure stops only that file. A sheet
written by a newer program version opens read-only.

## 7. Follow-ups (Calendar, Drive)

The sheet is written first and never fails because of a follow-up. After a plan commits, its `kirli` rows go into a
persisted dirty set. One reconciler derives the wanted event or folder from the current record, finds an existing
one by its stored id or a `KCD-ID` marker, and creates, updates or removes it. A new id is written back to the
sheet as an ordinary plan, so two devices creating the same folder conflict on that cell and only one id is kept.
The extra folder is reported. It is not linked. Undo marks the same rows dirty again. Gmail drafts are never deleted.

Choosing a Drive folder is not a save. The folder id written back to the sheet is a separate cell write (§4). It does not by itself mean the document was saved. Kaydedildi for a document is said only when the file is in the chosen folder and a Drive read-back matches. A new petition is always a new file, named with the kayıt no, never a file found by a similar title. A Drive file the program already created is replaced only when its revision still equals the revision that was read.
Otherwise the file is left as it is and the lawyer is offered a new file beside it. Two people saving at once therefore get two
files, and the sheet rows point at each of them. The program does not upload a whole spreadsheet back to Drive. Gönderildi records UYAP, E-posta, or Elden, plus a date. The program does not file on UYAP and does not say that it did. A folder outside KCD is refused
before the plug is called. AYH, including every folder inside it, is never that folder. The parent walk in §1 is required before the write.

The same reconciler keeps derived tabs current: after a TAHSILAT change (by a command or a hand edit seen at the
next read) it plans the Gelir year grid cells with the pure grid function, as an ordinary plan. At Bağlan it also
runs date-driven jobs, such as opening next year's tabs in the last week of December (K-083). Masraf helper tabs are `formulSekmesi` (§1). Gelir's TAKSİTLER tab exists and the program does not write it yet.

## 8. Storage

Browser storage (prefixed `kcd2:`, every call may throw): the connection-file pointer, this device's preferences,
the chosen profile, and the device id. The profile rule is §1.

App database (`depo` plug), every key namespaced by device id because the login is shared: the waiting list,
device presence, leases for background jobs, and the follow-up dirty set. No copy of records is stored anywhere.
When the database is unreachable the waiting list lives in memory and closing the page warns. Chats and an unsaved petition live in memory only. Refresh drops both. The waiting list may survive.

The client read cache holds the office lists for development. It does not hold `KCD HESAPLAR` or `ANAHTARLAR`.

## 9. Privacy

Every model call goes through `gizlilik/hazirla`. Unticked documents, scans, Gelir amounts, and standalone 11-digit numbers do not go out. Amounts the lawyer typed in the question stay. The trial line (`deneme`) refuses a case, an esas, a document, a client name, and an identity number. The trial proxy (`/deneme`) exists only in the dev server, and the published page has no NVIDIA host. `KCD HESAPLAR` and `ANAHTARLAR` are never sent. For `ictihat` the payload is only the lawyer's query terms and filters: no names, no document text, no Gelir data. A decision goes out only when the lawyer ticks it (§1). `hazirla` returns the payload and a log line; the session keeps the line in memory.

## 10. Quota

About 60 Sheets requests a minute are shared by every device. Each device gets a share of 48 divided by the active
devices. Saves go first, then the user's refresh, then background reads. Quota errors back off. Peers are told
which kayıt nos changed and re-read only those rows.

## 11. Tests and their time limits

Every check has a time limit. A check that runs over its limit fails, and a slow test is treated as a defect.

| Check | Command | Limit | Contents |
|---|---|---|---|
| While working | `npm test -- --watch` | seconds | vitest on the changed files only |
| Before every commit | `npm run kontrol` | 2 min (aim 30 s) | type check, lint, all vitest |
| Before merging a task | `npm run tam` | 10 min | `kontrol`, build, size check, the browser journeys |
| Weekly, by hand | `npm run gercek` | 15 min | contract tests and a smoke run against the real connectors on copies of the office sheets |

What keeps them fast:

- Commands are pure planners. Their tests compare a plan with the expected cells: no plug, no fake, no browser.
  Each spec example (`docs/spec/`) becomes one such test.
- Conflict, retry, undo and partial failure are properties of the one executor and are tested once, on the
  in-memory fake sheets plug, not once per command.
- Contract tests run against the fake every time and against the real connector only in `gercek`.
- vitest runs in parallel. Only browser suites are exclusive, and there is one: the merge journeys, in WebKit and
  Chromium on the built page with fake plugs — fresh device and connect, each form reaching its cell, undo,
  conflict, a second device, the waiting list across a reload, privacy refusal. New behaviour gets a vitest test,
  not a new journey.
- The size check fails above 3,670,016 bytes, on any external URL, on a mock name in the published page, and on a
  Gmail send tool.

A task is done when `tam` passes and its line in `docs/PLAN.md` is ticked. There is no other ledger to update.
`main` is always green. There is no list of known failures.
