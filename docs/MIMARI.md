# KCD Hukuk 2.0 — Architecture

The one architecture file. Folder notes link here; they do not repeat it.

## 1. What the program is

One inlined HTML page published as a Claude artifact. Four people share one Claude login and one Google identity.
Google Sheets is the only record store and lawyers also edit it by hand. Drive, Calendar and Gmail (drafts only)
are reached through `window.claude.use("mcp").callTool(server, tool, input)`; so is the case-law search service
(`ictihat`), a separate project that does not exist yet (`docs/KARARLAR.md` Y-09). Claude completions
go through `claude.use("sample")`. Small coordination data lives in the app database `claude.use("db")`.

The office's existing sheets are the contract. The old repository (the old repository (clone it read-only when needed: `git clone https://github.com/udaykalkal/kcd-hukuk-yeni.git /tmp/kcd-eski`; all "old" paths are relative to it)) is read-only
reference: its column definitions, deadline rules and writer protocol are re-specified here, never copied by name.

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
| 7 | `oturum/` | connect, the in-memory store, profile + PIN, waiting list, devices, refresh, the follow-up reconciler. Wires `veri`, `alan`, `google`. No React | 1–6 |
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
  | { tur: "sil"; ref: RowRef; mod: "silinenler" | "durum" }
  | { tur: "tasi"; ref: RowRef; hedef: SekmeRef }               // e.g. a past hearing to BİTEN {yil}: add in hedef, then remove from the source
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

The executor runs a plan once per spreadsheet file:

1. One snapshot read: heading row, kayıt-no column, target rows.
2. Resolve each kayıt no to its row; check every heading still maps to its field; check each `once` equals the
   current cell (normalised). Stamp, formula and derived columns are not compared.
3. Any mismatch → `cakisma`; nothing is written to that file.
4. One batch write.
5. Read back the touched cells. A mismatch makes the result uncertain and the change is retried.

A retry decides by state: the cell holds `sonra` → already applied; holds `once` → apply; anything else → conflict.
A new row whose kayıt no already exists counts as applied. There are no row versions: a hand edit changes no
version. A hand edit landing between steps 1 and 4 can still be overwritten; this is best effort, stated honestly.

Undo is a stored inverse plan (its `once` is what was written), run as a normal command, so it conflicts if
someone changed the cells since.

No earlier copy of the sheets is kept between reads, so rules never compare "before" with "now" across sessions.
A row is found by its kayıt no in the current read: if it is gone, a plan that touches it is refused with
`kayit_yok`; if it moved, it is simply found at its new place.

## 5. Identity, money, time

- The visible kayıt no is the key. M- and D- numbers are max+1 under a file lease with a read-back uniqueness check;
  other kinds carry a device tag. A duplicate number makes those rows read-only and raises an inbox item. A
  hand-typed row without a number becomes an inbox item with "Numara ver". Row metadata is optional tamper evidence,
  used only if the Phase 0 probe proves it survives sorting and paste.
- Money is `Kurus` everywhere inside the program. The schema's `para` type is the only converter to and from the
  cell. More than two decimals is refused, never rounded.
- "Today" comes from one injected clock in Europe/Istanbul. No module reads `Date` directly.

## 6. Schema drift and format steps

Columns are found by normalised heading plus aliases. An unknown column is kept and never written. A missing
column makes its fields unavailable and the commands that need them refuse with `sutun_yok`, offering the format
step. A duplicate heading or a wrong sheet locale makes that tab read-only.

Format changes are numbered steps. Each file records the ids of the steps applied to it in its own metadata
(`kcd-duzen`); a step is recognised by its effect, never deletes, and a failure stops only that file. A sheet
written by a newer program version opens read-only.

## 7. Follow-ups (Calendar, Drive)

The sheet is written first and never fails because of a follow-up. After a plan commits, its `kirli` rows go into a
persisted dirty set. One reconciler derives the wanted event or folder from the current record, finds an existing
one by its stored id or a `KCD-ID` marker, and creates, updates or removes it. A new id is written back to the
sheet as an ordinary plan. Undo marks the same rows dirty again. Gmail drafts are never deleted.

The same reconciler keeps derived tabs current: after a TAHSILAT change (by a command or a hand edit seen at the
next read) it plans the Gelir year grid cells with the pure grid function, as an ordinary plan. At Bağlan it also
runs date-driven jobs, such as opening next year's tabs in the last week of December (K-083). Generated formula
tabs (Masraf helper tabs) have tab kind `formulSekmesi`: the program writes their formulas once, never their values.

## 8. Storage

Browser storage (prefixed `kcd2:`, every call may throw): the connection-file pointer, this device's preferences,
the chosen profile, and the device id.

App database (`depo` plug), every key namespaced by device id because the login is shared: the waiting list,
device presence, leases for background jobs, and the follow-up dirty set. No copy of records is stored anywhere.
When the database is unreachable the waiting list lives in memory and closing the page warns.

## 9. Privacy

`gizlilik/hazirla` drops every Gelir money field and identity field, masks 11-digit numbers in document text,
refuses any document the lawyer did not tick. For `ictihat` it sends only the lawyer's query terms and filters: no
names, no document text, no Gelir data. The
lawyer's own typed amounts are not masked. It returns the payload and a log line; the session stores the line.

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
