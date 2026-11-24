# The office database: stage 1, its shape (proposal for the owner, 24.11.2026)

Status: **decided (see §7), nothing built yet.** The database is switched on and empty (Firestore `(default)`, europe-west1, only
the relay can reach it; `docs/KURULUM-VE-BAKIM.md` §4h-b). This document is stage 1 of `docs/PLAN.md` 4a.8: the shape of
the store and what happens to the bağlantı dosyası. The field-by-field inventory it is built from is
`docs/VERITABANI-ENVANTER.md` (8 workbooks, about 45 tabs, 23 kinds of record, 451 fields, read from `src/sema` and
`docs/sozlesme`). When this is agreed, `docs/MIMARI.md` is changed to match, and only then is code written.

## 1. Rules of the design

1. **One collection per kind of record**, not per sheet tab. Four tabs of dosya (dava, icra, soruşturma, arabuluculuk)
   are one collection `dosyalar` with a `tur` field; twelve month grids of gelir are rows of `tahsilatlar` with a date.
2. **Every field has one type**, taken from the schema and tightened: a date is a date (`YYYY-MM-DD`), an hour is an
   hour, money is whole kuruş, yes/no is true/false, a choice is one of its listed values, a link is the other record's
   id. A cell that does not fit (for example e-SMM "Kesilmedi" in a yes/no column) is not guessed: the import lists it
   and a person decides once.
3. **A link holding several records is a list**, not a text joined with ";" (müvekkil numbers of a dosya, bağlı
   dosyalar, a person's bürolar).
4. **The record number the office knows stays the id** (`D-0118`, `M-0042`, `E-0508-k2`). Nothing is renumbered.
5. **Every record carries** who made it and when, who changed it last and when, and a version number that goes up on
   each change (two people saving at once: the second is told, nothing is lost).
6. **Every change is also a line in `gecmis`** (who, when, which record, before, after, which command). Undo reads it.
   The dosya's "Geçmiş" tab is this, filtered.
7. **Reads are designed per screen.** Each screen gets what it shows in one or two queries; lists carry the few fields a
   row shows, the full record is read when it is opened.
8. **Only the relay reads and writes.** The page asks the relay; the relay checks who is asking and what they may see.

## 2. Collections

### From the office's sheets

| Collection | From (sheet · tabs) | Id | Main links | Notes |
|---|---|---|---|---|
| `dosyalar` | OFİS DOSYA LİSTESİ · DAVALAR, İCRA, SORUŞTURMA, ARABULUCULUK | `D-…` | → müvekkiller (list), → bağlı / önceki dosya (list), sorumlu → kisiler | `tur`, court, esas, sides, konu, durum, aşama, Drive folder id (not the address), closing date and reason, labels |
| `muvekkiller` | MÜVEKKİL LİSTESİ | `M-…` | → farklı kişiler (list of M) | person or company, contact, durum, çatışma notes |
| `durusmalar` | DURUŞMA LİSTESİ (its tabs) | `E-…` | → dosya, kim gidecek → kisiler | date and hour as one moment, court, şekil, sonuç, next date, calendar event id |
| `sureler` | UYGULAMA KAYITLARI · SÜRELER | `E-…` | → dosya, → tebligat | rule id, start, last day, safe day, durum |
| `tebligatlar` | · TEBLİGAT | `T-…` | → dosya | kind, arrival, deemed date |
| `gorevler` | · GÖREVLER | `G-…` | → dosya or müvekkil, sorumlu | due day and hour, durum, kind (görev / toplantı) |
| `notlar` | · NOTLAR | `N-…` | → dosya or müvekkil | |
| `etkinlikler` | · ETKİNLİK | `H-…` | → dosya | what happened; becomes part of `gecmis` after the cut-off |
| `ozetler` | · ÖZETLER | `OZ-<dosya>` | → dosya | text, who, when, **plus new:** the documents it was written from |
| `emsaller` | · EMSALLER | `EM-…` | → dosya | künye, link, **plus new:** legal question, score, lehe / aleyhe |
| `belgeKayitlari` | · BELGE KAYITLARI | `BK-…` | → dosya | Drive file id, kind, durum (taslak / sunuldu), channel, date, evrak no |
| `yazismalar` | · YAZIŞMALAR | `YZ-…` | → dosya or müvekkil | |
| `hatalar` | · HATALAR | `HT-…` | | the program's own error notes |
| `anlasmalar`, `taksitler`, `tahsilatlar` | OFİS GELİR TABLOSU · anlaşma rows, TAKSİTLER, the year and month grids | `A-…`, per anlaşma, `T-…` | → müvekkil, → dosya | money in kuruş; KDV and stopaj as their own fields; e-SMM as cut / not cut / not needed, with its number and date |
| `masraflar` | MASRAF DEFTERİ (per year) | `X-…` | → dosya, → müvekkil, ödeyen → kisiler | amount, kind, passed on, collected; the three helper tabs become queries, not data |
| `resmiTablolar` | AYARLAR `resmiTablo.*` keys | name + in-force date | | rates and tariffs with their yürürlük dates (today they sit in settings and raise a false warning) |
| `silinenler` | SİLİNENLER of each file | the record's id | | a record that was removed keeps its number here, so the number is never given again |

`E` is shared by duruşma and süre, `T` by tebligat and tahsilat: the counter is per **series**, not per collection (§4).

### From the bağlantı dosyası

| Collection / place | From its tab |
|---|---|
| `burolar` | BÜROLAR |
| `kisiler` | EKİP + E-POSTA (and the sign-in check) |
| `ayarlar` (one document per key) | AYARLAR, KLASÖRLER, TAKVİMLER |
| `sayaclar` | NUMARALAR (as the starting floor) |
| `esitleme/harita` | TABLOLAR + SEKMELER: which collection is written to which sheet and tab at night |
| the database's own `surum` | SÜRÜM |
| — (dropped) | ETKİN |

### New, with no home today

| Collection | What it holds | Replaces |
|---|---|---|
| `gecmis` | every change: who, when, record, before, after, command | the partial log; makes undo and "Geçmiş" real |
| `kisiler/<kişi>/tercihler` | model and effort, saved list views and filters, window sizes, theme, "Benim / Herkes" | nine `kcd2:` keys in one browser |
| `taslaklar` | drafts being written, saved every few seconds, with their versions and citations | memory; "sayfa yenilenince silinir" |
| `sohbetler` | Asistan conversations, per dosya or general, kept 30 days | memory |
| `uyapGelen` | papers brought in from UYAP and their state | nothing |
| `hatirlatmalar` | what is to be shown to whom, and whether it was seen | nothing |
| `kullanim` | model use per person and day; sign-ins | the relay's memory (lost on restart) |
| `gundem` | each day's Resmî Gazete titles (and later court announcements) | the relay's memory |
| `esitleme/gece/<tarih>` | each nightly run: what was written where, the comparison, differences found | does not exist |
| `yedekler` | each backup: date, file in Drive, size, row counts | does not exist |
| `anahtarOzetleri` | name, provider, last four characters, who, when (never the key) | the key vault's list |
| `bekleyen` | a change made while the connection was down, to be sent when it is back | the device's waiting list |

## 3. The bağlantı dosyası

Today the program cannot start without it. After the cut-off day it is not needed to run the program. Tab by tab:

| Tab | Today | After | Why |
|---|---|---|---|
| SÜRÜM | layout version, must be 1 | the database's `surum` | upgrades are applied by the program in order |
| BÜROLAR | offices, colour, main office | `burolar`, edited in Ayarlar | a setting |
| TABLOLAR | which spreadsheet is which | `esitleme/harita` | only the nightly run needs it |
| SEKMELER | which tab is which kind, header row, first data row | `esitleme/harita` | same |
| KLASÖRLER | Drive folders by role | `ayarlar` | edited in Ayarlar; the relay's folder check reads it |
| TAKVİMLER | calendar ids per office | `ayarlar` | same |
| NUMARALAR | a hand-kept floor for the next number | `sayaclar`, started from max(floor, highest number in use) | numbering becomes safe (§4) |
| AYARLAR | settings as JSON text in cells | `ayarlar`, typed | no more "tanınmayan ayar" for the program's own keys |
| EKİP | people, role, office, e-mail, active, PIN hash | `kisiler` | sign-in is by Google; the PIN hash is not carried over |
| ETKİN | which copy of the program is the active one | dropped | there is one program, on the server |
| E-POSTA | the office's Gmail address | `ayarlar` | a setting |

Until the cut-off day the file stays as it is and the import reads it. Afterwards the nightly run can write a
read-only sheet "KCD AYARLAR (kopya)" if the office wants to see its settings in a sheet; the program never reads it.
The relay's setting `KCD_BAGLANTI` and the browser's pointer `kcd2:baglanti` disappear.

## 4. Numbering

Today: read the sheet, take the highest number, add one; a floor is kept by hand in NUMARALAR; two devices can take
the same number, which is why numbers carry a two-letter device tag (`E-0508-k2`).

In the database: one counter per series (`D`, `M`, `E`, `T`, `G`, `N`, `H`, `A`, `X`, `EM`, `BK`, `YZ`, `HT`) in
`sayaclar`, increased inside the same transaction that creates the record. Two people can never get the same number.
New numbers therefore need no device tag; existing tagged numbers stay as they are. Removed records keep their number
in `silinenler`.

## 5. What is in the browser today, and where it goes

| Today | Goes to |
|---|---|
| `kcd2:modelSecimi`, `kcd2:tercihler`, `kcd2:dosyaGorunum`, `kcd2:bugunFiltre`, `kcd2:ray`, `kcd2:pencere:*` | the person's `tercihler` (follow the person; the browser keeps a copy for speed) |
| `kcd2:baglanti`, `kcd2:profil`, `kcd2:cihazlar/*`, `kcd2:cihazId` | gone (sign-in and the server know who and where) |
| `bekleyenler/*` | `bekleyen` |
| `kcd2:ictihat` | gone (the relay is the only door to the case-law machine) |
| **`kcd2:profiller` (passwords and API keys in plain text) and `kcd2:yz` (an API key)** | **removed now, not at the cut-off:** left over from before Google sign-in; the hosted program does not need them. Task 4a.5. |

## 6. Found on the way: to settle before the import

1. Choice fields have their allowed values only in prose (`docs/sozlesme`); they become real lists in the schema.
2. `kaynak`, `bagli` and a few others are typed differently in different tabs; one type each.
3. The record-number heading is `KCD NO` in code and "<ana büro> NO" in the documents; one rule.
4. Device tags are two characters in code, three in the documents; moot for new numbers (§4), kept for old ones.
5. ETKİNLİK numbers: code and documents disagree; it becomes `gecmis` anyway.
6. Settings with no reader (`otomatikKilit`, `sabahOzeti`, `sureHatirlatma`, `takvimBuro.*`, `uslupOrnekleri`): each is
   either wired to something or dropped.
7. Gelir, Masraf and TAKSİTLER are read-only in code today; their writers are built on the database, not on the sheets.
8. KARARLAR exists in the real file without a schema; confirm it is dropped.

## 7. Decisions (24.11.2026: the owner handed them over — "you make decisions and solve these")

1. **The shape of §2 is the shape.** One collection per kind of record; the new collections as listed.
2. **The bağlantı dosyası goes as in §3.** A read-only sheet "KCD AYARLAR (kopya)" IS written by the nightly run: it
   costs nothing and lets the office see its settings where it is used to looking.
3. **New numbers carry no device tag** (`E-0509`, not `E-0509-k2`); existing numbers are untouched.
4. **Retention:** Asistan conversations 30 days; drafts until saved or deleted by the lawyer; the history of a record
   for the life of its dosya; nightly reports 90 days; backups 30 daily and 12 monthly.
5. **The cut-off rule:** from that day the sheets are protected against typing and written only by the nightly run;
   a change someone still makes in a sheet is found the next night and shown to the yönetici to accept or discard.

These stand unless the owner changes them. `docs/MIMARI.md` is updated to say so when stage 2 starts.

## 8. What comes after this document is agreed

Stage 2: the import of the copies with a cleaning report (every cell that had to be interpreted, listed). Stage 3: the
program on the database behind the same commands. Stage 4: the nightly write to the sheets with read-back, and the
daily backup to "9- KCDAI / Yedekler". Then a week on the copies, the rehearsal, and the cut-off day (`docs/PLAN.md`
4a.8).
