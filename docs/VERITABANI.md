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

## 8. The starting data set, the calendars, and the end of the sheets (owner, 24.11.2026 night)

The owner: build the starting database from the sheets; what lies before today is history, not work ("sonuç
girilmedi" on old hearings and the data findings are noise); from today onwards everything matters and every record
should be complete; the same for Gelir and Masraf with their dashboards; pick up everything from the two office
calendars and the to-do lists; no duplicates between the calendar and görevler; events can be made from the program
for me or teammates; and once the database is complete the sheets are no longer relevant.

### 8.1 One line in time: the devir günü (T)

Everything is imported; T only decides what is *work* and what is *history*.

| Kind | Before T | From T on |
|---|---|---|
| Müvekkiller, dosyalar | all imported in full (they are the office's memory); closed ones as closed | — |
| Duruşmalar | imported as history; one without a result gets `sonuç: devir öncesi, girilmemiş` and raises nothing | active: appear on Bugün and Takvim, ask for their result afterwards |
| Görevler | done ones as done; open ones whose day has passed are **archived as "devir öncesi"**, not shown as Geciken | active |
| Süreler | passed ones archived the same way | active |
| Notlar, yazışmalar, emsaller, belge kayıtları, özetler | all imported | — |
| Gelir (anlaşma, taksit, tahsilat, makbuz), Masraf | all years imported: the dashboards need the history | — |
| Data findings (the 395) | settled once in the import's cleaning report, never shown on Bugün | new ones are prevented by typed fields |

**The one safeguard.** Throwing away "noise" must not throw away a live obligation. The import therefore produces a
short list for the lawyers to glance at once: open süreler whose last day fell in the 30 days before T, open görevler
of the last 14 days, and hearings of the last 14 days without a result. Each can be revived with one click; the rest
stay archived.

### 8.2 Complete records ("fill all the relevant details")

After the import an **enrichment pass** fills what the sheets left empty, from what the office already has:
- the next hearing of a dosya from the duruşma list and the calendars;
- the Drive folder, found by the dosya's number or esas under the müvekkil's folder, linked (never created twice);
- müvekkil links repaired where a name was typed instead of a number; the responsible lawyer from the dosya's history;
- court names and esas numbers written one way ("İstanbul 3. Asliye Ticaret Mahkemesi", "2025/385");
- stage and a first Dava özeti proposed by the Agent from the dosya's documents — as proposals a lawyer accepts.

Every active dosya gets a **completeness line** (what is missing: müvekkil link, court, esas, responsible lawyer, Drive
folder, next step, ücret anlaşması) and the office gets one worklist "Eksik bilgiler", most important first. Nothing is
invented: a field is filled only from a source that is named beside it.

### 8.2b One way of writing everything (owner, 25.11.2026)

Owner: "clean and upload the full DB once the naming for dosya, müvekkil etc. is decided, so they all look the same
format; work on the existing data so every görev, müvekkil, dosya sticks to the same naming rules; future manual adds
from the app should follow the same."

**The rules** (one module, `alan/yazim`, pure and tested; the importer, the forms and the commands all call it):

| What | Written as | Examples of what it corrects |
|---|---|---|
| Person (müvekkil, karşı taraf, kişi) | "Ad Soyad", Turkish capitals (İ/ı, I/ı), one space | "NUMAN ÖZBEY", "numan  özbey" → "Numan Özbey" |
| Company | each word capitalised, the kind at the end in one spelling: "A.Ş.", "Ltd. Şti.", "San. ve Tic." | "MARBEL MERMER LTD ŞTİ", "Marbel Mermer Limited Şirketi" → "Marbel Mermer Ltd. Şti." |
| Several people in one name | one record each, tied to the dosya — never "1- … 2- …" in one cell | "1- SERHAT … 2- ORHAN …" → two müvekkil records |
| Court | "İl N. Mahkeme adı", capitals by rule, number with a dot | "İSTANBUL 23. İŞ MAHKEMESİ", "istanbul 23 iş mah." → "İstanbul 23. İş Mahkemesi" |
| Esas / karar no | "YYYY/N", no spaces, no "E." / "K." | "2025 / 385 E." → "2025/385" |
| Dosya konu | sentence case, no trailing full stop, no court or party repeated in it | "ALACAK (İŞÇİ İLE İŞVEREN…)" → "Alacak (işçi ile işveren ilişkisinden kaynaklanan)" |
| Görev / toplantı / not text | starts with a capital, single spaces, dates "GG.AA.YYYY", hours "SS:DD"; where the row came from goes to its own field, not into the sentence | "17/11/2026 09:25 duruşması (… ) (Drive incelemesi — kontrol edin)" → "17.11.2026 09:25 duruşması (…)", source "Drive incelemesi" |
| Sorumlu, atayan, katılan | the team's short name (EKİP), never a full name | "Gökçe Coşkuner Bayram" → "GCB" |
| Büro, durum, tür, aşama, kanal | a value of the short list, in the list's spelling | "derdest", "DERDEST" → "Derdest" |
| Day and hour | stored ISO, shown "GG.AA.YYYY" and "SS:DD" | "17/11/2026", "17.11.26" |
| Money | a number with two decimals and a currency | "1.250,5 TL" → 1250.50 TRY |
| Phone, e-mail, TCKN / VKN, IBAN | "+90 5XX XXX XX XX"; lower case; digits only (checked); "TR.. .... …" (checked) | |
| Record numbers | "D-0347", "M-0289", "G-0074": letter, dash, at least four digits, no device tag | "G-0074-kk" → "G-0074" (at the import) |
| Drive folder and file names | as today: "<no> <ad>" for folders, "<tarih> <müvekkil> <esas> <başlık> vN" for files | |

**Three places they act:**

1. **The import** (the starting data set, §8.1): every value passes the rules; the cleaning report lists each change
   as old → new, grouped by rule, and a separate short list of what a person must decide (a name that may be two
   people, a court the rules cannot place, a sorumlu not in the team list). Nothing ambiguous is guessed.
2. **Existing data, before the import** — "Yazım düzeltme" in Ayarlar › Veri: the same rules run over the current
   tables, show the list of proposed corrections (count per kind, each old → new), and apply the accepted ones through
   ordinary commands (Geri al works, the activity line says "Yazım düzeltildi"). Run on the copies now; on the real
   tables only at cut-over or when the owner says so.
3. **Every add and edit from the app**: the form shows the corrected form as the lawyer leaves the field ("Şöyle
   kaydedilecek: İstanbul 23. İş Mahkemesi") and the command stores only the corrected form, so a record typed in
   capitals, pasted from UYAP or written by the Agent ends up the same. A value the rules refuse (a sorumlu outside the
   team, a wrong TCKN) is refused with the reason, as today.

A rule never changes meaning: it changes capitals, spacing, punctuation, the spelling of a known list value and the
form of a number. Anything else is a proposal.

### 8.2c The first load is clean, and nobody is asked to tick a list (owner, 25.11.2026)

Owner, on the "3.081 düzeltme · 242 soru" card: "this you will have to solve all on your own at the first DB
preparation … we need to start from clean, organised data."

So at the first load into the database **every correction of §8.2b is applied automatically**, and **every question
is settled by a rule decided here**, not put to a person. What a rule cannot make certain is kept exactly as typed in
a field of its own and counted in the report; nothing is guessed and nothing is lost. The decisions:

| What was asked | Decision |
|---|---|
| Several parties in one name — numbered ("1- A 2- B", "1) A 2) B"), or separated by ";" or " / " | They are separate parties: each name cleaned by the naming rules, kept as a list (in a table cell: joined with "; "). "ve diğerleri" stays as a mark, not a name. A single numbered item ("2. Matbaacılar") is one name. |
| A hyphen with a space on either side between two full names or a name and a company ("BFM Metal - Furkan Dügen", "Egeos Spa- Berrak Akkoç", "Haksan - Zorkaya") | Two parties, as above. |
| A hyphen with no spaces inside one name ("Muscan-Gül Kentsel", "Paribu-Kriptomeda", "Ku-Tem", "Servi-Usa") | One name, hyphen kept. |
| A müvekkil record whose own name is several people | Stays one müvekkil record with its number (dosyalar point to it); its name becomes the list. No number is created or changed. |
| A client label in the Gelir table that fits no müvekkil ("Ali Bey", "Sevda Abla", "İhtiyari", "Modavizyon" …) | It is a label, not a link: kept in `muvekkilEtiketi`, the link left empty. No müvekkil record is invented from a label. Dashboards group by the link when there is one, else by the label. |
| A label that fits several müvekkil ("APS": M-0081, M-0249) | Tied when one candidate's name equals the label once the company kind is removed, or when the row's dosya belongs to one of them; otherwise kept as a label. The pairs go to the one list a person is shown: **possible duplicate müvekkil records** (a merge is a decision about a client, so it is offered, not done). |
| "2023/23587 Sor No", "2026/41 D.İş", "2025/14 İflas" | The number is the esas; the word becomes the number's kind (Soruşturma, Değişik iş, İflas). |
| "2013/26205 Eski 2025/18866 ESAS" | esas 2025/18866, former esas 2013/26205. |
| "3015/250151001988" | Not a court esas: kept as typed, esas empty. |
| durum "Aday" | A real state of a müvekkil (not yet a client): added to the list. |
| "15.11.2026 10:55" in a date cell; "2026-11-24T22:06:00+03:00" | Read as day and hour. |
| "22/072025" | 22.07.2025 (one separator missing, no other reading). |
| "13/20/2025", "31/09/2024" | No such day: kept as typed, the date empty. |
| sorumlu "ALİ YÜCEAKTAŞ", "MÖ" | People who are not in the team now: kept as typed in the name field, the assignment empty. |
| "+1 (310) 710-8662" | A number abroad is a valid number: stored in international form. |
| Two numbers in one phone cell | First and second number. |
| A capital word with "I" in a Turkish name ("TASARRUF MEVDUATI SİGORTA FONU") | Turkish: when any other word of the same name has a Turkish letter, the whole name follows Turkish capitals. |

After these, the first load reports: corrections applied (by rule, with counts), values kept as typed (by kind, with
the values), and one short list for a person — possible duplicate müvekkil records. "Yazım düzeltme" keeps its
tick-list only for the tables while they still live in Sheets; in the database "Tümünü uygula" applies everything in
one run and writes one history entry.

### 8.2d Everything is mapped to its müvekkil (owner, 25.11.2026)

Owner: "map every detail for the müvekkil from the data — mali, duruşma, gelir, masraf, everything. That is what I
meant by one clean full DB to start with."

**The rule.** In the clean database no record floats: every dosya has its müvekkil (or müvekkiller); every duruşma,
süre, tebligat, görev, toplantı, not, belge, özet and emsal reaches a müvekkil through its dosya or directly; every
anlaşma, taksit, tahsilat and masraf has its müvekkil, and its dosya when the row names one. The first load is
accepted only when the report line **"müvekkile bağlanamayan kayıt"** is 0 for every kind.

**Money rows are tied when it is certain, and the unambiguous ones by the program itself** (owner, 25.11.2026, correcting
the first version of this section: "gelir and masraf are real money, every entry must be accurate"; then: "you can see
there are müvekkils available for the majority of them"). For an anlaşma, taksit, tahsilat or masraf row:
- **Tied by the program** by (a) a müvekkil number in the row, (b) the exact name of one müvekkil (also without its
  company kind, also among its other names), (c) the row's own dosya number, whose müvekkil it takes, or (d) the rule
  **"kesin öneri"**, one pure function `kesinEslesme(ad, bağlam)` (`src/alan/aktarim/kesin.ts`) used by the import, by the
  Eşleşmemiş list and by every Mali query. After the usual folding (case, Turkish letters, titles, punctuation, company
  kinds), a row with no number and no dosya is tied to müvekkil X when the typed name is X's name or short name (b), OR
  exactly one ACTIVE müvekkil is a candidate and the name has two words or more, all whole words of X's name, OR is one
  word of four letters or more that is the first word of X's name, OR the candidates are exactly the members of one
  group of likely duplicates (the smallest number). Never automatic: one word that is not the first word ("Cengiz"),
  two or more different candidates, two parties in one name ("Haksan; Zorkaya", "Egeos Spa- Berrak Akkoç"), generic
  words (`src/sema/genelAd.ts`: Arabuluculuk, Danışmanlık, Diğer, Muhtelif …), titled names ("Ali Bey"), a candidate that
  is pasif, silindi or Birleştirildi, and a pair a person rejected. A dosya row is never tied by (d).
  The record carries `eslesme: { yol: "kesin_oneri", neden, otomatik: true }` (`muvekkilEslesme: "otomatik"`); the
  program's reading of the sheets gives the same `eslesme: { yol, neden }` in the read model and writes nothing. The
  import report counts "Otomatik bağlanan: N satır · toplam" per kind, apart from the rows tied by number.

  | Typed name | Müvekkil records | Result |
  |---|---|---|
  | Cengiz Yılmaz | MEHMET CENGİZ YILMAZ | automatic (all words of one name) |
  | Nergiz Göktay | Şahver Nergiz Göktay | automatic |
  | Ahmed Ashhab | AHMED NAEL JAWDAT ASHHAB | automatic |
  | Borsan, Haksan, Darine | BORSAN CNC SANAYİ, HAKSAN MAKİNA, Darine Hamze | automatic (first word, no other client has it) |
  | APS | APS Teknoloji Ltd. (M-0081), APS Teknoloji A.Ş. (M-0249), likely duplicates | automatic, to M-0081 |
  | Cengiz | MEHMET CENGİZ YILMAZ | stays, suggestion kept (not the first word) |
  | Modavizyon | Modavizyon Ajans, Modavizyon Matbaa | stays (two candidates) |
  | Haksan; Zorkaya, Egeos Spa- Berrak Akkoç | — | stays (two parties) |
  | Arabuluculuk, Diğer, Muhtelif, Ali Bey | — | stays (generic word, title) |
  | Mehmet Said Nutku | none | stays (no candidate) |
  | Borsan | only a Birleştirildi/pasif Borsan | stays |
- **Review.** The automatic ties are not hidden: in the Eşleşmemiş pop-up the chip "Otomatik bağlananlar (M)" lists them by
  typed name → müvekkil with the reason, count, total and "Tabloda yazan". "Doğru" writes MÜVEKKİL NO into the rows (an
  ordinary tie, `kayitMuvekkileBagla`); "Yanlış — ayır" returns the group to Eşleşmemiş and stores the pair (typed name,
  müvekkil) under the AYARLAR key `eslesmeReddedilen` so it is never tied again; "Hepsini doğrula" asks once and runs in
  parts with one undo. The badge of the "Eşleşmemiş" button and the Gelir and Masraf cards count only the truly
  unmatched rows; a line under the card ("M satır otomatik bağlandı · gözden geçir") opens the pop-up on that chip.
- **Everything else stays "Eşleşmemiş"**: the row keeps the name it was typed with (`muvekkilEtiketi`), has no
  müvekkil link, and carries the program's **suggestion** when it has one (a whole-word part fitting one müvekkil;
  a party of exactly one dosya; a group of likely-duplicate records) with the reason. No müvekkil record is created by
  the program.
- **A person settles it**, in the program (Mali › Eşleşmemiş, and from the import's report): rows grouped by the
  typed name with their count and total; for a group or a single row — "Müvekkile bağla" (pick the müvekkil; then,
  optionally, one of **that müvekkil's** dosyalar, or "dosya seçmeden"), "Öneriyi kabul et", or "Yeni müvekkil
  oluştur" (the Yeni müvekkil form filled with the name; the rows are tied to the new record). Every tie is an
  ordinary command: who, when, undoable, in the history. A tie can be changed later the same way.
- The dashboards show "Eşleşmemiş" as its own line with its total, so no money disappears from a sum and none is
  credited to the wrong client. The load's check for money is: tied + eşleşmemiş = all rows, and the sums per year
  equal the tables' — not "eşleşmemiş = 0".
For the other kinds (dosya, duruşma, süre, görev, not, belge …) the rule above stands: they reach a müvekkil through
their dosya; a dosya whose müvekkil cell fits no record is listed the same way ("Eşleşmemiş dosya") with the same
three actions.

**The müvekkil's whole picture.** For every müvekkil the import builds and checks an index: its dosyalar (open and
closed), hearings (past with result, upcoming), süreler, görevler, notes, belgeler, anlaşmalar with their taksitler,
tahsilatlar (sum, by year), masraflar (sum; passed on; collected), balance, first and last activity, sorumlu. The
Müvekkil page shows exactly this index; the dashboards sum it; the report lists müvekkil records with nothing at all
attached (kept, marked "kayıt yok") and the records created in step 5 as the worklist "Eksik bilgiler".

**Checks the load must pass:** for each kind, rows in the tables = records in the database = records reachable from
a müvekkil; the sum of tahsilat and of masraf per year in the tables = the sums in the database = the sums over all
müvekkiller; no müvekkil number used twice; no record tied to a müvekkil that does not exist.

### 8.3 Gelir and Masraf

Imported in full with the typed shape of §2: each tahsilat with its date, amount in kuruş, KDV and stopaj apart, the
müvekkil and (where known) the dosya, e-SMM as cut / not cut / not needed with number and date; each masraf with who
paid, for which dosya, passed on or not, collected or not. The import proves itself with a **reconciliation**: totals
per month and per müvekkil from the database beside the sheets' own totals, every difference listed with its cells.
The dashboards (`docs/KURULUM-VE-BAKIM.md` §4c: Gelir by year and month with comparisons, open receivables, makbuz
not cut; Masraf by müvekkil and dosya, not yet passed on, not yet collected) are built on the database, not on sheets.

### 8.4 The calendars and the to-do lists

Sources: the three calendars of the office account (table below). Each lawyer's own calendar and Google Tasks can be
added later after that lawyer's one-time consent (task 4a.7); they are not needed for the office's work.

**What the calendars really are (looked at 24.11.2026 in the office account, a few entries of each).** The owner
meant the three calendars of the office account, not Google Tasks:

| Calendar | Holds | How an entry looks |
|---|---|---|
| **KCD- Duruşmalar & Toplantılar** | hearings and meetings, with an hour | "İst. Anadolu 21 Sulh Hukuk Mhk- 2023/1701 (… vesayet)": court, esas, a hint of the client or subject in brackets |
| **KCD- To-Do List** | work to do, as all-day entries that often span several days | "<client> - Tanık Beyanına Karşı Beyan Dlk." from the 10th to the 25th: the span is the period, its last day the deadline; others read "Görev · …" |
| **AYH-Takvim** | the AYH büro's deadlines, all-day spans | "Asena - Bakırköy 15. İş Mah. 2025/270 Esas - Tanık Beyanına Karşı Beyan - …": the lawyer's first name, court, esas, what is due; sometimes "D.T. 18.11.2026" in the text |

So the "to-do list" is a calendar, readable with the office's one approval (no per-person consent needed for it).
Many entries carry a stamp of the old program in their text ("— kcdAI —", "Sorumlu: …", "Dosya: …", and an id such as
`hea-…` for a hearing or `tsk-…` for a task): the import reads the stamp first, because it names the dosya and the
kind exactly, and it is how an entry the old program made is recognised as the same hearing or task already in the
sheets. Rules the samples add:
- a timed entry in "Duruşmalar & Toplantılar" with a court and an esas is a duruşma; without them, a toplantı;
- an all-day entry spanning several days is a **süre**: its first day is the start, the day before its end is the
  last day (Google stores the end as the day after); a one-day all-day entry is a görev;
- a first name before the first dash ("Asena -", "Ahmet-") is the responsible lawyer;
- court names are abbreviated every which way ("Mhk", "Mah.", "İst.", "Bakirkoy"): matching folds letters and expands
  the usual abbreviations before comparing with the dosya's court and esas.

**Bringing in.** Every event from 30 days before T onwards (and all future ones) is read and sorted:
- *duruşma / keşif / inceleme*: the title or text carries a court and an esas number → matched to the dosya by court +
  esas, else by müvekkil name; becomes a `durusma` (or is linked to the one already there);
- *süre*: "son gün", "süre", a deadline wording → `sure`;
- *toplantı*: has guests, a place or a meeting link → `gorev` of kind toplantı with its people;
- *görev / hatırlatma*: the rest, and every to-do item → `gorev`.
What cannot be matched to a dosya or müvekkil goes to one inbox ("Eşleşmeyen takvim kayıtları") for a person to place
or dismiss; nothing is guessed.

**No duplicates, by construction.**
1. A record and its calendar event are tied by the event's id, stored on the record; from then on they are one thing.
2. Every event the program creates is stamped (a private property holding the record's number): the program never
   brings its own events back in as new.
3. Before a calendar item becomes a new record it is compared with what exists — same dosya, same day, same hour for a
   hearing; same dosya, same day and the same words (folded, without dates) for a görev. A match is linked, not copied.
4. The same hearing in both office calendars, or on a lawyer's own calendar and the office's, is one record with
   several event ids.
The copies show why this matters: the sheet already holds dozens of görevler such as "11.11.2026 09:35 duruşmasına
katılım (Drive incelemesi — kontrol edin)" that restate a hearing; at the import these are folded into their hearing.

**Which side is right.** The program's record is the truth; the calendar is how it is shown outside. A change made in
the program updates the event. A change made directly in Google Calendar (a hearing moved) is picked up and shown as
"Takvimde değişmiş: 10:30 → 11:15 · Kabul et / Geri al"; it is never applied silently to a court date.

**Which calendar an entry goes to (owner, 24.11.2026: "we would need to write to those calendars depending on what
we select as büro, KCD or AYH, for görev, meetings, duruşma, whatever is actionable").** In real use the program
writes to the office's real calendars; the read-only binding is only how the test copies are set up.

| Büro of the record | Duruşma, toplantı | Görev, süre, tebligat deadline |
|---|---|---|
| KCD | KCD- Duruşmalar & Toplantılar | KCD- To-Do List |
| AYH | AYH-Takvim | AYH-Takvim |

**Every entry says what it is (owner: "AYH-Takvim: all AYH things can go there, but marking what kind of event it
is").** Because one calendar can hold every kind, the kind is the first word of the title and also the entry's
colour, in both bürolar:

| Kind | Title | Colour in Google Calendar |
|---|---|---|
| Duruşma | "Duruşma · <mahkeme> <esas> · <müvekkil>" with the hour | red |
| Toplantı | "Toplantı · <konu> · <müvekkil or dosya>" with the hour | blue |
| Süre | "Süre · <ne> · <dosya>" all day on the safe last day ("son gün <tarih>" in the text) | orange |
| Görev | "Görev · <ne> · <dosya>" all day on its due day | grey-green |
| Tebligat | "Tebligat · <tür> · <dosya>" on the day it counts as served | yellow |

The text of the entry carries the dosya line, the responsible lawyer and a link back to the record in the program.
When the import reads the calendars, the same first word (and the old program's "Görev ·" titles) tells the kind.

The büro comes from the dosya (or the müvekkil); a record tied to neither asks "Hangi büro?" in the form, with the
person's own büro pre-chosen. The table lives in settings (today TAKVİMLER, later `ayarlar.takvimler`) and is edited
in Ayarlar › Büro, so a calendar can be added or swapped without a programmer. **To do at the cut-over:** in the real
connection file AYH's calendar is marked YAZMA = YOK today (the old program only read it); it is set to VAR on the
owner's word, since AYH work is to be written there too.

**Making events from the program.**
- Every duruşma, süre, görev and toplantı has "Takvime ekle / Takvimde" with: which office calendar, and **who** — me,
  one or more teammates (they are added as guests, so it appears in their own calendars and phones), and outside
  e-mails for a toplantı.
- "Yeni › Toplantı / Etkinlik": title, day and hour, place or video link, people, the dosya or müvekkil it belongs to,
  reminder.
- A new duruşma is put on the office calendar by default with the responsible lawyer as guest; a süre is put as an
  all-day entry on its safe day with a reminder three days and one day before.
- Removing or finishing the record removes or closes the event; a person removed from the record is removed as guest.

#### The calendar choice on each record (owner, 24.11.2026: "option to add or not to calendar as well")

Every add and edit window of a duruşma, toplantı, görev and süre has one line, **Takvime ekle**: on or off, and who
is invited.

| Kind | Default | Who is invited by default |
|---|---|---|
| Duruşma | on | the people in "Katılan" |
| Toplantı | on | the sorumlu, plus the teammates chosen |
| Süre | on (all-day, on the safe last day) | the sorumlu of the dosya |
| Görev with a day | as the person last chose | the sorumlu |
| Görev without a day | off, and the line says a day is needed | — |

How it works, in one mechanism for all four kinds (the hearing reconciler of `docs/MIMARI.md` §7, widened):

- The record is the truth; the calendar entry is made equal to it. A command only marks the record dirty; the
  reconciler creates, moves, renames or cancels the entry afterwards. A failed Calendar call never undoes a save: the
  record stays dirty and is tried again, and the row shows "Takvime yazılamadı · yeniden dene".
- The record keeps its choice and its entry in one cell (TAKVİM KİMLİĞİ) until the database holds them as fields:
  empty = no entry (for a duruşma: default, entry wanted); `yok` = switched off; `ekle` = wanted, not written yet;
  otherwise the entry's id. Extra invited teammates follow after `|` as short names.
- Which calendar: the büro of the dosya and the kind (table above in this section). A record with no dosya uses the
  büro of the person.
- The entry: title starting with the kind, the kind's colour, description with büro, dosya and the marker line
  `KCD-ID: <kayıt no>/m-<kind>`, by which a lost id is found again and by which an import never doubles it.
- Tamamla: a görev's entry gets "✓ " before its title; a süre's and a toplantı's stays as it is. Kaldır or switching
  the line off: the entry is cancelled (cancelled, not destroyed), only when it carries our marker.
- Changing the day in the program moves the entry and guests are told once. Changing it in Google Calendar does not
  change the record: it comes to Gelen kutusu as a proposal.
- On each row a small calendar mark shows the state: in calendar, waiting, off.

### 8.5 When the database is complete: the sheets end

This replaces the earlier plan of writing back into the office's old sheets every night.

1. **Before the devir günü** the import can be run again and again on the copies, then on the real sheets, until the
   cleaning report and the reconciliation are clean. The sheets are still what the office uses.
2. **On the devir günü** the last import runs, the office checks the short lists of §8.1, and the program switches to
   the database. The old sheets are locked (view only) and kept as the archive; nothing reads them again.
3. **From then on** nothing is imported from or written to those sheets. What remains is the **nightly backup**: a new,
   dated, readable workbook in "9- KCDAI / Yedekler" (one tab per kind of record, plain columns), plus the settings
   tab, 30 daily and 12 monthly kept. It is for people and for recovery; the program never reads it, except in a
   deliberate, rehearsed "Yedekten geri yükle".
4. **Removed from the program at that point:** reading and writing sheets from the page, the bağlantı dosyası and its
   eleven tabs, the waiting list and the conflict handling made for cells, the "tablo düzeni" format step, the
   Sheets allow-list of the relay. `docs/MIMARI.md` is rewritten for it. The importer stays as a tool.

## 8.6 Stage 3, decided 25.11.2026: the tables move into the database as they are, then the typed model follows

Taken under the owner's "you make decisions": the fastest safe way off Google Sheets, without rewriting the program.

**What the code says.** Everything the program does goes through one narrow door, the Sheets plug (`SheetsPlug` in
`src/google/sheets.ts`: `oku`, `okuCok`, `yaz`, `yazCok`, `bilgi`, `yapi`, `duzenle`). Reading the office (`baglan`),
re-reading after a save (`yenile`), the executor with its conflict check and read-back (`yurut`), the numbering and
some hundred places that read the store all stand on it. A typed store as the *truth* would mean re-pointing all of
them at once: weeks, with every command at risk.

**Decision.** Two steps instead of one.

- **3a — the same tables, kept in the database.** Each tab of each workbook is stored as it is (its heading row and
  its rows of cells), and a second Sheets plug (`sheetsDb`) answers the same seven calls from the database through
  the relay. The program does not change: same commands, same conflict check, same journeys. What changes for the
  office: opening the program is one request instead of dozens, a save is a fraction of a second, the 48-requests-a-
  minute budget and its "bekliyor" waits disappear, and Google Sheets is no longer needed for the program to work.
- **3b — the typed model becomes the truth, screen by screen.** The typed collections of §2 are produced from the
  tables by the conversion that already exists (`aktarimKur`): kept current after every save as a second copy, used
  first by the dashboards, the nightly backup and the reports, then by each screen as it is moved over. A screen
  moves only when its numbers from the typed copy equal the ones from the tables.

**Layout in the database (3a).** `ortam/<ortam>/tablo/<workbook role>~<tab id>~<part>`: one document per tab, cut
into parts of 250 rows so no document nears Firestore's size limit; `ortam/<ortam>/tabloDurum/surum`: a counter that
goes up with every write; `ortam/<ortam>/gecmis/<id>`: one line per write (who, when, which tab, which rows, before
and after). Reads: the relay keeps the tabs in memory and checks the counter (one read) before answering; a page
that already holds the current counter gets "unchanged". Writes: one transaction per `yazCok` / `duzenle`, which
re-checks the cells the caller read (the executor's own "bekçi" check, made atomic), writes the parts, the history
line and the counter. No delete exists: a removed record is archived exactly as today (SİLİNENLER), and a tab is
never dropped.

**Moving in.** "Tabloları veritabanına kopyala" (yönetici, trial environment first): the relay reads every bound
workbook once through Sheets and writes the tabs into the database; a count per tab and a cell-by-cell comparison of
a sample are shown. The connection setting `kaynak` (`tablo` | `veritabani`) chooses the plug at start-up; on the
copies it is switched to `veritabani` and all journeys and the screen walk are repeated. Naming corrections ("Yazım
düzeltme") are applied in the database after the copy, not in the sheets. The real tables are copied only at
cut-over; from then the sheets are an archive and the nightly backup workbook (§8.5) is written from the database.

**What stage 2 (the typed import) is for now:** it is 3b's converter and the cleaning report; its trial data in
`ortam/deneme` stays as the first typed copy.

**Cost.** Per save: about four writes (parts, history, counter). Per opening: one counter read, or about forty
document reads on a cold relay. An office of five stays far inside the free allowance; the daily write ceiling of
the door applies to this path too.

## 9. What comes after

Stage 2: the importer on the copies (§8.1) with its cleaning report, the three short lists and the Gelir / Masraf
reconciliation. Stage 3: the enrichment pass and the completeness worklist (§8.2). Stage 4: the program on the database
behind the same commands. Stage 5: calendars in both directions (§8.4). Stage 6: the nightly backup workbook and a
rehearsed restore. Then a week on the copies with the team, and the devir günü (`docs/PLAN.md` 4a.8).
