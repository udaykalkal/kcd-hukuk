# The office database

How the records are stored today. Section numbers are cited by comments in the code: keep them.

## 1. Rules of the design

1. The record's number (`D-0118`, `M-0042`) is its identity. It is never changed and never given twice.
2. Money is whole kuruş inside the program; a date has one form on screen (GG.AA.YYYY).
3. Nothing of the office's is deleted. A removed record is archived (SİLİNENLER); a table, tab, row or column is never removed. The one
   delete the database door has (`parcaSil`) removes only old numbered versions of a tab's parts, which are internal copies (§2).
4. A write is all or nothing and is refused when somebody else changed the cells in between.
5. Every write leaves one history line.
6. The program's record is the truth; calendar entries are made equal to it.
7. A daily ceiling of 18,000 writes keeps the database inside the free write allowance.
8. **Only the relay reads and writes.** The page asks the relay; the relay checks who is asking.

## 2. Collections

Firestore `(default)`, europe-west1. Everything is under `ortam/<ortam>/`. The office works in `canli`; the server opens it
only with `KCD_DB_CANLI=1`. The code still knows the name `deneme`, which the tests use.

| Path | What |
|---|---|
| `tablo/<file>~<tab id>~<part>` | rows of one tab, up to 250 rows (at most 900,000 bytes) per document, as JSON text |
| `tablo/<file>~<tab id>~v<n>~<part>` | the same part under the naming that carries a version `n` (a whole number from 1). **Written** only by a write too big for one commit (a restore, a bulk import, anything over 400 writes or 9 MB): all parts of the tab are created under the tab's next number, never over an existing document. A tab reads this naming only when the pointer below names version `n` for that tab; parts of any other version are ignored; a part missing from the pointed version is an error (`tablo_bozuk`), never a half table. After the pointer has moved, the versions of that tab other than the new one and the one just replaced are removed (the one delete path, below) |
| `tabloDosya/<file>` | the table file: name, locale, metadata, its tabs with sizes and dressing |
| `tabloDurum/surum` | a counter that goes up with every write |
| `tabloDurum/surum` field `parcaSurumu` | the pointer of the versioned parts: a JSON text `{"<file>~<tab id>": n}` naming the current version per tab. Absent until the first big write. It moves **last**, in the same commit as the counter, so a write that stops earlier leaves the old version whole. A pointer that cannot be understood stops the read (`tablo_bozuk`) instead of being guessed at. The first time a tab that still has today's names gets a pointer, its old parts are overwritten with the empty mark `{ bos: true }` in the same commit (never deleted) |
| `tabloDurum/bakim` | the maintenance switch |
| `tabloDurum/yedek` | what is known about backups, restores and downloads |
| `tabloDurum/acilan` | `{ json }`: the ids of the workbooks the relay opened itself (the new year's expense ledger, `masraf-<year>-<12 hex>`) with year, who and when. Only the route `masraf-defteri-ac` writes it, in the same commit that registers the ledger in the settings file; the allow-list of workbooks (`KCD_TABLOLAR`) accepts these ids besides the configured ones; the backup and the restore count them in |
| `ekipFoto/<id>` | `{ foto }`: one team photo in its own record, as a small jpeg, png or webp data URL (at most 45,000 characters). `<id>` is `f` and the first 30 hex characters of the SHA-256 of the data URL (the relay makes it; the same picture always has the same id; ids of 8 to 40 letters, digits, `-`, `_` are read). A team row's photo cell then holds `foto:<id>`. Created by the relay when a picture is saved and by the administrator's move (`docs/MIMARI.md` §8); never overwritten, never removed (a replaced photo leaves its old record unreferenced); `GET /aktarici/foto/<id>` serves it, the backup carries it and the restore writes it back. While one team cell still holds an inline picture a cell may be long; after the last one is moved a team cell longer than 400 characters is refused |
| `taslak/<id>` | one draft of a case (2.29): `sahip` (the writer's e-mail, from the sign-in), `dosyaNo`, `ad`, `guncel`, `surum`, `arsiv`, `kayit` (the draft as JSON text, at most 400,000 bytes: its paragraphs, up to 3 versions, never the text of files attached from a computer). `<id>` is `t` and 32 hex digits. Written only by its writer, only from the version it was started from (else `cakisma`, nothing written); every save is one write against the daily ceiling; no history line; **never removed** (a deleted draft is `arsiv: true`). `GET /aktarici/taslaklar` lists them without the text: one's own, and others' that are not archived. The list is read once per relay process and kept by its own writes |
| `oranIzleme/durum` (+ `parcalar/<i>`) | the review store of the official-figure proposals (`oranDeposu.mjs`): one gzip JSON text cut into parts of up to 300,000 bytes (at most 16; the head document holds `adet` and a SHA-256 `ozet`), written with a version precondition so two writers never mix. Fields (`surum: 3`): `oneriler`, `eksikKaynaklar`, `yayinlar`, `adaylar` (what the readers read literally), `ilanlar` (gazette-index announcements, one per day and address), `ilanKararlari` (decisions on them), `reddedilenler` (the office-wide rejections, below), `islenenler` (proposals a person decided: saved, corrected and saved, or the row written by hand; `{ anahtar, tablo, a, b, kim, tarih }`, at most 500, newest last; added in 2.20.1), `sonDeneme` (the daily check's claim), `sonKontrol`, `asgariHata`, `hata`. It holds proposals and decisions, never a table figure: a figure becomes real only through the table writer. **It is not in the backup** and a restore does not touch it |
| `gecmis/<id>` | one line per write: who, when, which file and tabs, which action, how many cells. No cell values |
| `kota/<day>` | the day's write count |
| `dosyalar`, `muvekkiller`, … | typed collections left by the trial import, which was removed on 28.11.2026. **No code reads or writes them** and they are not in the backup. They stay until the owner has them deleted |

### Table files and their tabs

| File (role) | Tabs |
|---|---|
| Dosya | DAVALAR, İCRA, SORUŞTURMA, ARABULUCULUK |
| Müvekkil | MÜVEKKİLLER |
| Duruşma | DURUŞMALAR (every hearing; the date says past or upcoming), older BİTEN `<year>` |
| Uygulama | GÖREVLER, NOTLAR, SÜRELER, TEBLİGAT, ÖZET, ETKİNLİK, EMSALLER, BELGE KAYITLARI, YAZIŞMALAR, HATALAR |
| Gelir | tahsilat, anlaşma and TAKSİTLER tabs, and the older year grids |
| Masraf (per year) | the ledger and its helper tabs |

**An optional column.** DAVALAR and İCRA may hold one column that older tables do not have: **MÜVEKKİLİN SIFATI** (field `sifat`,
alias `SIFAT`, one word from a list: dava `Davacı`, `Davalı`, `Müdahil`; icra `Alacaklı`, `Borçlu`; empty means "not said"). It is not
added when an office is opened. The first save that carries a value adds its heading as the new last column of that tab, in the
same write (`docs/MIMARI.md` §6); no existing row is rewritten. Until then the column is absent and reads as empty.

Files that hold records have a SİLİNENLER tab. The columns of every tab are described in `src/sema/`; the source
contracts are in `docs/sozlesme/`.

**The one delete path.** `parcaSil` (`veritabani.mjs`) removes documents named `ortam/<env>/tablo/<file>~<tab id>~v<n>~<part>` and nothing
else: it checks every name against that shape before anything leaves and refuses the whole call otherwise (`silme_yasak`). It never
removes today's part names, a workbook document, a record, a photo, a history line or anything outside `tablo`, and it never touches
Drive. It counts against the day's write ceiling like a write. Every other request that would remove rows, columns or tabs is still
refused.

### The office settings file

Called "connection file" (`baglanti`) in the code; the relay names it with `KCD_BAGLANTI`.

| Tab | Holds | Written through the program by |
|---|---|---|
| SÜRÜM | layout version | nobody |
| BÜROLAR | offices | nobody |
| KLASÖRLER | Drive folders by role, with a write flag (`yedekler` is the backup folder) | yönetici, the template-folder row only |
| TABLOLAR, SEKMELER | which file and tab is which kind | nobody |
| TAKVİMLER | calendars per office | yönetici: the TAKVİM ID and YAZMA cells of existing rows (`docs/BAKIM.md` §8) |
| NUMARALAR | highest number given per series | the numbering call |
| AYARLAR | settings, one key per row, JSON values (see below for `asistanModelleri`) | any member; `asistanModelleri` only a yönetici |
| EKİP | people, e-mail, role, active, photo | yönetici (a member writes only the photo cell of their own row) |
| ETKİN | which installation was last seen; left from the earlier layout | nobody |

**`asistanModelleri` (the model roles).** The AYARLAR row of that key holds a JSON text `{ "roller": [ { "id", "ad", "varsayilanEfor", "adaylar": [ { "saglayici", "model", "ucretli" } ] } ] }`:
up to 12 roles of up to 8 candidates; `id` is `[A-Za-z0-9_-]{1,40}`; `varsayilanEfor` is `low`, `medium`, `high` or `ise_gore`; `ucretli` is
`true` unless it says `false`. Only a yönetici writes it. The older form `{ "hizli": { "anahtar", "model" }, "ayrintili": { … } }` is read
as two roles and is not rewritten by the program until the office saves the roles (`docs/MIMARI.md` §13.2).

**Row keys of the tariff tables (release 2.20).** An official table that holds values by name keeps its old **undated row** `<ad>` and gains rows beside it, never
instead of it: yearly `<yıl> · <ad>` (`2027 · Genel KDV oranı`) for the calendar-year tariffs and dated `<başlangıç> – <bitiş> · <ad>` (ISO days) for the tariffs that start
on their publication day. The undated row is the fallback for every day before the first yearly or dated row of that name; nothing stored is rewritten and an old backup restores
as before. The 13 yearly and 7 dated tables, the way a day picks a row and the two income-tax tables are in `docs/MIMARI.md` §15.3; who enters which row when is `docs/BAKIM.md` §13.
Two dated rows of one value may not overlap (the entry is refused with `satir_var`). Rate tables (interest) are not changed: a row per day from which a rate holds.

**Office-wide rejection of a proposal (`reddedilenler`).** In the review store above, `reddedilenler` is a list (at most 500, newest last) of
`{ anahtar, tablo, a, b, alan?, bitis?, kaynak, kim, tarih, neden }`: who rejected which proposal, when and why (`neden` up to 500 characters). `anahtar` is the proposal's identity
(`oneriAnahtari`, the same text on the relay and the page, or `aday|<tablo>|<satir.a>|<satir.b>` for a reader's literal candidate). A proposal whose key is on the list is
hidden for every session and is not counted for a member; the same table with another day or figure is a new proposal. `red-geri-al` takes an entry out again. It replaces the browser-only
"Yoksay" (`localStorage kcd.oran.yoksay`) as the record; nothing in the tables changes.

**Decided proposals (`islenenler`, 2.20.1).** Same store, same shape as a rejection without a reason. `POST /aktarici/oran/islendi` adds keys of real proposals; nothing removes them (a figure saved by mistake is taken back with "Geri al" of the save, and the page shows the proposal again once the table holds no row for its period). The key is the proposal's own, so the daily check does not bring a decided proposal back and another figure is a new one.

**Typed rows of NOTLAR.** A row of the notes list is a plain note when its type column (`tur`) is empty or an ordinary word. Two prefixes make it a **record that happens to live in
NOTLAR**; no column was added, no stored row is rewritten, an old backup restores as before, and an older program shows such a row as an ordinary note:

| `tur` | What the row is |
|---|---|
| `hesap\|<json>` | a saved calculation and the table periods it read (below). `hesap\|[]` says the calculation read no table. |
| `borclu-odeme\|<json>` | a debtor payment on an icra file (D-1): `{ "gun": "YYYY-MM-DD", "tutar": <kuruş>, "evre": "once" \| "sonra" \| "satis", "yer": "icra" \| "haricen", "not"?: text }`; the row's text begins "Borçlu ödemesi ·". It is **the file's record**, never income: Mali reads only the Gelir and Masraf tabs, so a debtor payment never reaches it. Only an icra file takes one; the day may not be later than today; the note is at most 200 characters and holds no T.C. number. It is created by the first save (`borcluOdemesiEkle`) and taken out like any note (`borcluOdemesiKaldir`, the row is kept in SİLİNENLER as for any note). |

Neither kind is a note of the lawyers' writing: neither is handed to the assistant as the file's notes (`docs/GIZLILIK.md`), and the plain notes list of a file must leave both out.

**The confirmations store.** A lawyer's yes beside a row the program holds as data is kept in the office settings (AYARLAR), one row per kind, the value a JSON text that maps an id to
`{ "kim": name, "zaman": ISO time }`: `hukukiSatirOnayi` (the legal rows A1…A5 of the paper checker and B1…B22 of the drafting notes) and `tarifeGunuOnayi` (the tariff-day rows, one per table,
`docs/MIMARI.md` §15.4). They are merged like `ofisOnay` (the office approval of a calculator): what two people wrote at about the same time is joined by id, and an id is taken out only on purpose (`cikar`). Written by the `avukatOnayiTopluYaz` command (one or many ids, each with the lawyer's name and the moment). With none stored the rows are exactly as the program ships
them. A calculator's office approval (`ofisOnay`) of one of the 13 calculators changed in 2.20 does not count when it is older than 02.12.2026 (`docs/MIMARI.md` §15.7).

**A saved calculation's period.** A calculation saved as a note (NOTLAR) can carry, in the note's type column (`tur`), the text
`hesap|<json>` instead of the plain `not`: the JSON is a list of `{ "tablo", "gun", "alan"?, "bas", "bit"?, "deger"? }`, one per dated table the
calculation read (`gun`: the day asked, `bas` and `bit`: the row's period, all `YYYY-MM-DD`). It lets the program tell later that the
table's period for that day has been replaced (`hesapDonemiEskidiMi`, `src/alan/hukuk/hesapDonemi.ts`). No column was added and no
record rewritten; an old note keeps its plain type and reads as "unknown", never as stale. The note history shows such a note as "Hesap".
Since 2.20 one note format serves all 74 calculators (`hesapNotu`, `docs/MIMARI.md` §15.7) and each period carries the figure it read (`deger`), so a replaced single value is noticed too; the one calculator page (`HesapEkrani`) writes it on "Dosyaya kaydet". The line "Yeni oranla karşılaştır" (`hukuk/EskiHesapSatiri.tsx`) is drawn under such a note in the file's notes list.

## 3. The write path

1. The page sends ranges and, for the cells its guard read, their fingerprint (`beklenen`).
2. The relay loads the current state (kept in memory while the counter has not moved).
3. It refuses with `bakimda` during maintenance, `cakisma` if the fingerprint no longer matches, `silme_yasak` for
   any request that would remove something.
4. One commit carries the changed parts, the file document if its shape changed, the history line, the day's write
   count and the version counter, bound to the version it read. If another write got in first, it tries once more and
   then answers `yeniden_dene`.

Cells that are no longer needed after a restore or import are marked empty. Only the old versions of a tab's parts left by a big write
are removed, by the one path described in §2.

Reading: `ofis` returns every tab of the asked files in one answer.

## 4. Numbering

Series have one or more capital letters (`D`, `M`, `E`, `T`, `G`, `N` …). The relay takes numbers from NUMARALAR: the
larger of the stored ceiling and the highest number the page sees, plus the count asked. It runs in the same queue as
writes, so two devices never get the same number. Old numbers may carry a two-letter device tag; new ones do not need
one. A restore never lowers a ceiling.

## 8. Data rules

### 8.1 Clean start date

One office date (`temizBaslangic`). Reminders about **missing information** count only records dated on or after it.
Older records stay and can be searched. Deadlines, overdue work and payments are not affected.

### 8.2b One way of writing everything

One module (`src/alan/yazim`) is used by the import, the forms and the commands.

| What | Written as |
|---|---|
| Person | "Ad Soyad", Turkish capitals, single spaces |
| Company | words capitalised, the kind in one spelling ("A.Ş.", "Ltd. Şti.") |
| Court | "İl N. Mahkeme adı" ("İstanbul 23. İş Mahkemesi") |
| Esas / karar no | "YYYY/N" |
| Sorumlu | the person's short name from EKİP |
| Durum, tür, aşama, kanal | a value of the list |
| Money | two decimals |
| Phone, e-mail, T.C./vergi no, IBAN | one form each, checked |

A rule changes capitals, spacing, punctuation and the spelling of known values, never meaning. Anything else is shown
as a proposal. **Yazım düzeltme** (Ayarlar › Veri ve bakım) runs the same rules over existing rows, with undo.

### 8.2c Values that do not fit
1. Choice fields have their allowed values only in prose (`docs/sozlesme`); they become real lists in the schema.
2. `kaynak`, `bagli` and a few others are typed differently in different tabs; one type each.
3. The record-number heading is `KCD NO` in code and "<ana büro> NO" in the documents; one rule.
4. Device tags are two characters in code, three in the documents; moot for new numbers (§4), kept for old ones.
5. ETKİNLİK numbers: code and documents disagree; it becomes `gecmis` anyway.
6. Settings with no reader (`sabahOzeti`, `sureHatirlatma`, `takvimBuro.*`, `uslupOrnekleri`): each is
   either wired to something or dropped.
7. Gelir, Masraf and TAKSİTLER are read-only in code today; their writers are built on the database, not on the sheets.
8. KARARLAR exists in the real file without a schema; confirm it is dropped.

What a rule cannot make certain is kept as typed and counted in the import report; nothing is guessed. Several parties
in one cell become a list. A client label that fits no müvekkil stays a label; no müvekkil is invented from it.

### 8.2d Everything is mapped to its müvekkil

Records reach a müvekkil through their dosya or directly. A money row is tied automatically only when it is certain:
a müvekkil number, an exact name, the row's own dosya, or the single rule in `src/alan/aktarim/kesin.ts` (one active
candidate by whole words or by a distinctive first word, or a group of likely duplicates). Never automatic: two
candidates, two parties in one name, generic words, titled names, passive or merged records, a pair a person rejected.
Automatic ties are listed for review (**Doğru** / **Yanlış — ayır**). Other rows stay "Eşleşmemiş" with a suggestion,
and are shown as their own line so that no money leaves a total.

### 8.4 Calendars

| Büro | Duruşma, toplantı | Görev, süre, tebligat |
|---|---|---|
| KCD | the KCD hearings and meetings calendar | the KCD to-do calendar |
| AYH | AYH-Takvim | AYH-Takvim |

The calendars actually used are those bound in TAKVİMLER with a write flag. The kind is the first word of the title and
sets the colour. Each entry carries a marker line `KCD-ID: <number>/m-<kind>`.

One cell of the record holds the choice: empty (default), `yok` (off), `ekle` (wanted, not written yet) or the
entry's id; invited teammates follow after `|`. A failed calendar call never undoes a save; it is tried again. An
entry is cancelled only if it carries the marker.

### 8.5 Backups

`hizmet/aktarici/yedek.mjs`. One ZIP per backup in the office's `yedekler` folder:

- `not.json`: format, date, day, environment, program version, and per tab its rows and checksum;
- one JSON file per tab under `tablolar/`;
- when team photo records exist: one `fotolar/<id>.json` per photo, listed in `not.fotolar` with a checksum. A backup made before
  photo records existed has none; a restore writes them back, and never removes one.

- when case drafts exist: one `taslaklar/<id>.json` per draft, listed in `not.taslaklar` with a checksum, proved like the rest. A
  restore brings back the drafts the database no longer has and **never writes over one that is there** (it is as new or newer).

Left out: the old password and key tabs. Model keys are not in the database at all.

- Started by the first yönetici of an Istanbul day, or by hand. A lock allows one at a time.
- Counted only after it is read back, opened and compared.
- Restore needs the day typed; it freezes writes, backs up the present state, writes, compares and unfreezes. EKİP,
  KLASÖRLER and TAKVİMLER stay as they are now; number ceilings never go down. Half done leaves maintenance on.
- Surplus (older than 30 days beyond one a month for a year) is listed only.
- Limit 50 MB per ZIP (`ZIP_SINIRI`); the single-piece fallback route only up to 5 MB.
- Two routes to Drive since 2.19.2: the resumable upload (the bytes go only into an address Google itself has just given the relay, `docs/MIMARI.md` §8), and, when that fails before a file
  can exist, one piece. The record in `tabloDurum/yedek` (`son`, `sonBasarili`, `gecmis`) carries `ad`, `bayt`, `tablo`, `satir`, `dosyaId`, `durum` (`tamam`, `dogrulanamadi`, `basarisiz`), and since 2.19.2 also
  `yol` (`oturumlu` or `tek-parca`), `oturumHatasi` (what the first route said when the second wrote the file), and for a failed one `hata`, `adim`, `http`, `oturumAnahtarlari` (names only),
  `kimlikUzunlugu`, `oncekiAdim`, `oncekiHata`; `ikinciKopya` when the second copy is switched on. No value of an upload address is stored.

Steps for people: `docs/BAKIM.md` §4.

### 8.6 The tables in the database

The program reads and writes tables through one plug (`SheetsPlug`, `src/google/sheets.ts`). Its real form is
`sheetsDb`, answered by the relay from the layout of §2. The first load was done once with a one-time import tool kept in git history.

A typed model (one collection per kind of record) was designed as a later step. Only its trial import exists.
