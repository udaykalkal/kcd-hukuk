# MÜVEKKİL LİSTESİ — data contract

**Purpose.** The office's client register. One client (gerçek or tüzel kişi) is one row. The sheet is mostly a mirror
the program writes; the office may edit a few columns by hand. A client exists because of its Drive client folder or
because the program opened it. A row typed by the office only **proposes** a client.

**Spreadsheet.** One file **shared by all büros**. The client's büros are in `BÜRO`, and each büro has its own folder
column.

**Tabs.** `MÜVEKKİLLER` (kind `liste`), plus `SİLİNENLER` (same template as in OFİS DOSYA LİSTESİ §6; its kayıt-no
column holds `M-` numbers and receives merged-away rows). The tab is matched by normalised title, so `MUVEKKILLER`
(the spelling in the old documents and the format-step table) binds to the same tab. A new file is created with
`MÜVEKKİLLER`.

**Whole-file rules** (same as OFİS DOSYA LİSTESİ):
- Locale `tr_TR` and time zone `Europe/Istanbul`, else the file is read-only.
- Header row 1. Merged title rows are skipped.
- Columns are found by heading plus aliases. Unknown columns are kept and never written. Formula cells are read-only.
- There is no `AYRINTI` column.
- **No T.C. kimlik number is ever written into this file or taken from it** (old design D-29; R1-ALAN-HEDEF §3 [K]).

**Legend.** *Required* `Evet`: the heading must be present or the tab is read-only, and a row without a value is an
integrity item. `Hayır`: optional (`sutun_yok` when missing). *(step)* = added by a format step.

---

## 1. MÜVEKKİLLER (`sema/muvekkil-muvekkiller`)

### 1.1 Summary

| Item | Value |
|---|---|
| Tab title | `MÜVEKKİLLER` (normalised match; `MUVEKKILLER` binds too) |
| Tab kind | `liste` |
| Header row / first data row | 1 / 2 |
| Kayıt-no column | First column. Heading `<ana büro kodu> NO` (fallback `KAYIT NO`), alias `MÜVEKKİL NO`. Scheme `M-` + 4+ digits, e.g. `M-0012`, no device tag. Max + 1 under the file lease with a read-back uniqueness check (MIMARI §5). Numbers in `SİLİNENLER` and merged-away numbers are never reused. |
| Holds | Every client with an `M-` number, Aktif, Pasif or Aday. Not held: demo records, arabuluculuk parties (never clients, old design D-27), numbers merged into another client. |
| New rows | **Inserted** directly after the last row that has a kayıt no, inheriting the format of the row above (K-134). Never appended blindly. The program never sorts the tab. |
| Created by | Program only: a new Drive client folder (proposal → accepted), "Yeni müvekkil", or an accepted typed row. A row typed by the office is an inbox proposal (1.5). |
| Row metadata | Not relied on (Y-02). Step `muvekkil.gizliKimlik` writes it only as tamper evidence, if the probe passes. |

### 1.2 Columns

Order in a new file: `<büro> NO`, `AD / UNVAN`, `TÜR`, `BÜRO`, `DURUM`, `SORUMLU AVUKAT`, `TELEFON`, `E-POSTA`, `ADRES`,
`VERGİ NO`, `DİĞER ADLAR`, one `<büro> KLASÖRÜ` per büro of the profile, `DERDEST DOSYA`, `TOPLAM DOSYA`,
`MASRAF SAYFASI`, `NOTLAR`, `SON GÜNCELLEME`, `KAYNAK`, then the step columns. An office file may lack `VERGİ NO` and
`KAYNAK`; their steps add them.

| Heading | Aliases | Type | Required | Writer | Privacy | Notes |
|---|---|---|---|---|---|---|
| `<büro> NO` | `MÜVEKKİL NO`, `KAYIT NO` | `kayitNo` | Evet | program | - | 1.1. A hand edit raises an inbox item. Warning-protected (`muvekkil.koruma`). |
| `AD / UNVAN` | `AD SOYAD / UNVAN`, `AD SOYAD`, `UNVAN`, `AD` | `metin` | Evet | ikisi | ad | Name or company title. A rename typed in the sheet is applied, and the old name is added to `DİĞER ADLAR` in the same plan. Refused (cell kept, not applied, inbox): an emptied name; a name that is another client's name ("aynı kişi mi? Veri denetimi'nde birleştirin"); a T.C. kimlik number in the cell. |
| `TÜR` | — | `secim` | Hayır | ikisi | - | `Gerçek kişi` (Kişi, Gerçek) · `Tüzel kişi` (Şirket, Tüzel). Words already used in the office's rows are kept as typed (Açık sorular 7). |
| `BÜRO` | — | `coklu` | Hayır | ikisi | - | Office codes joined with `+` (up to four codes). Read as the same value: ` + `, `/`, ` / `, `, `, reversed order; `ORTAK` / `Ortak` = all codes. The program writes the union of the client's own büros, the büros of its folders and the büros of its dosyalar (excluding ARABULUCU dosyalar), in profile order. A value typed by the office is an inbox proposal: a büro follows from folders and dosyalar, and a typed büro never moves the main folder. |
| `DURUM` | — | `secim` | Hayır | ikisi | - | `Aktif` · `Pasif` · `Aday`. `Aday` is written only by the program; typed by the office it is refused (inbox). A client is never deleted: "delete" writes `Pasif`. |
| `PASİF NEDENİ` *(step `muvekkil.pasifNedeni`)* | — | `metin` | Hayır | ikisi | serbest | Right of `DURUM`. Written with `Pasif`. |
| `SORUMLU AVUKAT` | `SORUMLU` | `secim` | Hayır | ikisi | - | A team member from EKİP (connection file): full name or code read as that member. The program writes the full name. Names already in the office's rows are kept as typed. |
| `TELEFON` | — | `telefon` | Hayır | ikisi | iletisim | Free form. Fewer than 7 digits typed by the office → refused (inbox). |
| `E-POSTA` | `EPOSTA`, `MAİL` | `eposta` | Hayır | ikisi | iletisim | Several addresses joined with `, `. Read: split on `,`, `;` or spaces, duplicates removed. An invalid address typed by the office → refused (inbox). |
| `ADRES` | — | `metin` | Hayır | ikisi | iletisim | |
| `İLETİŞİM NOTU` *(step `muvekkil.iletisimNotu`)* | — | `metin` | Hayır | ikisi | iletisim | How to reach the client (hours, person, channel). |
| `VERGİ NO` *(step `muvekkil.vergiNo` for files that lack it)* | — | `metin` | Hayır | ikisi | kimlik | Tüzel kişi only. Plain-text cell, so a leading zero is kept. Exactly 10 digits; spaces, dots and dashes are allowed and stripped; the last digit must pass the vergi kimlik check digit. Refused (inbox): a valid 11-digit T.C. kimlik number; a wrong length or check digit; a value on a row whose `TÜR` is not `Tüzel kişi`. The program writes it only for a tüzel kişi with a valid number. |
| `VERGİ DAİRESİ` *(step `muvekkil.vergiDairesi`)* | — | `metin` | Hayır | ikisi | - | Right of `VERGİ NO`. |
| `YETKİLİ` *(step `muvekkil.yetkili`)* | — | `metin` | Hayır | ikisi | ad | Contact person of a tüzel kişi. |
| `DİĞER ADLAR` | — | `metin` | Hayır | ikisi | ad | Aliases joined with `; `. Read: split on `;` or new lines, spaces collapsed, duplicates (same name in any word order) removed, the client's own name dropped. An alias that is another client's name → refused (inbox, merge proposal). |
| `<büro> KLASÖRÜ` (one per büro, e.g. `A KLASÖRÜ`) | — | `metin` | Hayır | program | - | Links `https://drive.google.com/drive/folders/<id>` of the client's folders under that büro's client root, joined with `; `. Read: `/folders/<id>` links, `?id=<id>`, or bare ids of 6+ characters. A folder created or found by the follow-up reconciler is written back as an ordinary plan (MIMARI §7). A hand edit raises an inbox item. Folder ids are the hard duplicate-detection key (1.3). |
| `DERDEST DOSYA` | — | `turetilmis` | Hayır | program | - | Number of the client's open dosyalar across OFİS DOSYA LİSTESİ (`DURUM` Derdest, İstinaf, Yargıtay or Karara çıktı). ARABULUCU dosyalar are not counted. A whole number. Rewritten in the same plan as any dosya change that alters it. Never compared. |
| `TOPLAM DOSYA` | `DOSYA SAYISI` | `turetilmis` | Hayır | program | - | Number of all the client's dosyalar, same exclusions. Never compared. |
| `MASRAF SAYFASI` | — | `metin` | Hayır | program | - | The client's tab in the masraf file (legacy). Read for display only; no command writes it (Açık sorular 6). |
| `NOTLAR` | — | `metin` | Hayır | ikisi | serbest | A T.C. kimlik number typed here → refused (inbox). |
| `FARKLI KİŞİLER` *(step `muvekkil.farkliKisiler`, code only)* | — | `bag:M` | Hayır | ikisi | - | Kayıt nos of clients for which a "possibly the same client" warning was dismissed, joined with `; `. Written on both rows. |
| `SON GÜNCELLEME` | — | `damga` | Hayır | program | ad | `dd.mm.yyyy HH:MM · <profil kısa adı>`. Never compared. Warning-protected. |
| `KAYNAK` *(step `muvekkil.kaynak` for files that lack it)* | — | `secim` | Hayır | program | - | `uygulama` · `tablo` · `Drive`. Written once. A hand edit is written back. Warning-protected. |

### 1.3 Value rules

- Empty cells and placeholders: OFİS DOSYA LİSTESİ §1.6 (`-`, `—`, `N/A`, … are empty).
- **T.C. kimlik.** Any valid 11-digit T.C. kimlik number (first digit not 0, passing the official checksum) in
  `AD / UNVAN`, `TELEFON`, `E-POSTA`, `ADRES`, `DİĞER ADLAR`, `NOTLAR` or `VERGİ NO` is never taken into the program.
  The program removes such numbers from any text it writes into this file.
- **Normal forms** (so that a different spelling is not a change): e-mail separators → `, `; aliases → `; `-joined
  de-duplicated list; vergi no → digits only; names compared with Turkish fold and collapsed spaces.
- **Duplicate-detection key** (not identity): the owner of the folder ids in the `<büro> KLASÖRÜ` cells. For a typed
  row without folders, a valid `VERGİ NO` that belongs to exactly one client. **Names never decide**: a matching name
  only lists candidates.
- Two clients with the same name are allowed after a typed confirmation (Q-17, beats K-153).

### 1.4 Integrity rules

| Condition | Effect |
|---|---|
| Wrong locale or time zone; duplicate heading; kayıt-no or `AD / UNVAN` heading missing | Tab (or file) read-only (MIMARI §6). |
| The same kayıt no on two rows | Those rows are read-only, plus an inbox item (MIMARI §5). |
| A row typed by hand without a kayıt no | Never a client by itself. One inbox item with the row's values and candidates (folder or vergi no match = certain; name match = candidate only): "Yeni müvekkil + klasör" · "Mevcut müvekkil" · "Yok say". A name that is a party in an arabuluculuk the office runs as arabulucu is flagged (neutrality). Accepting writes the new kayıt no into **that** row, not a second row. |
| A kayıt no the program does not know | Inbox: "müvekkil yalnız Drive klasöründen ya da uygulamadan açılır". |
| A kayıt no merged into another client | The row goes to `SİLİNENLER` with `NEDEN` `BİRLEŞTİ → M-…` (merge is done in Veri denetimi after a typed `BİRLEŞTİR`). If the row comes back by hand: inbox. |
| A kayıt no of a record not kept in this list (demo, arabuluculuk party) | Inbox: "bu satırı silin". |
| A known row vanished | The client is never deleted. Inbox: "Satırı geri yaz" · "Müvekkili pasif yap". |
| A cell typed by the office fails a check (name, `DURUM` = `Aday`, telefon, e-posta, vergi no, alias, T.C. kimlik) | That cell is not applied and not overwritten for that row. One inbox item with the reason. Values the program wrote are never refused. |
| `BÜRO` typed by the office | Inbox proposal; never applied by rule. |
| Drive client folder renamed, moved, trashed or nested in another client's folder | Name proposal (old name kept as alias) / büro by rule / marked + inbox / merge proposal — produced by the Drive follow-up, written as ordinary plans. |

### 1.5 Format steps touching this tab

`muvekkil.gizliKimlik` (1) hidden row id on every row · `muvekkil.pasifNedeni` (2) `PASİF NEDENİ` right of `DURUM` ·
`muvekkil.iletisimNotu` (3) `İLETİŞİM NOTU` · `muvekkil.vergiNo` (4) `VERGİ NO`, plain-text format · `muvekkil.vergiDairesi`
(5) `VERGİ DAİRESİ` right of `VERGİ NO` · `muvekkil.yetkili` (6) `YETKİLİ` · `muvekkil.kaynak` (7) `KAYNAK` ·
`muvekkil.farkliKisiler` (code only, not in the 64-step table) `FARKLI KİŞİLER` · `muvekkil.koruma` (8) warning
protection on kayıt no, `SON GÜNCELLEME`, `KAYNAK` · `muvekkil.baslikSabit` (9) header row frozen.

### 1.6 Sources

K-101, K-134, K-153 (beaten by Q-17); Q-17; KARARLAR Y-02, Y-05; R1-ALAN-HEDEF §3. old:
`src/app/133-tablo-muvekkil.js:1-21` (sheet role, two-way and app-only columns), `:23-35` (tab title and role, TÜR words),
`:40-61` (T.C. kimlik, vergi no check digit), `:62-99` (e-mail and alias normal forms), `:122-161` (counts, arabuluculuk
parties), `:163-193` (what the list holds, büro, folders), `:211` (key), `:215-252` (EKİP and büro words), `:284-402`
(columns), `:404-409` (new-file headings), `:411-444` (tab description), `:455-627` (cell checks, rename → alias),
`:659-746` (typed, merged, vanished rows); `src/app/154-motor-yazma.js:64-80, 1240-1263` (`M` without device tag,
numbering, insert position); `src/app/170-motor-eylem.js:560-577, 733` (count mirrors); `src/app/110-kimlik-cekirdek.js:244-272`
(folder / vergi no duplicate rule); `src/app/156-motor-duzen.js:34-54`; `docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:101-109`;
`docs/denetim/TAMLIK.md:1708-1729` (B3).

---

## Açık sorular

1. **Tab title.** The code names the tab `MÜVEKKİLLER` (old: `src/app/133-tablo-muvekkil.js:25-26`); the format-step
   table and the task text say `MUVEKKILLER` (old: `docs/tasarim/R1-TABLO-DUZENI-VE-MASRAF.md:102-109`). Both bind
   through the normalised match. Confirm the office's real title on the copy (PLAN 0.3), and that new files use
   `MÜVEKKİLLER`.
2. **Rules that need the previous value.** Several old rules compare the cell with the program's value **and** with a
   stored "last agreed" value, to decide whether the office changed it: the checks run only on office changes, a
   rename carries the old name into `DİĞER ADLAR`, a vanished row is noticed (old: `src/app/133-tablo-muvekkil.js:495-507`;
   the same base drives vanished and moved rows in the other two files). MIMARI §8 stores no copy of records, and §4
   compares only with the value read in this session. Proposed: checks run on every read value (an invalid cell is
   unreadable whoever wrote it); a rename is noticed only within a session (refresh vs store); vanished rows are found
   from references (a `bag:M` in OFİS DOSYA LİSTESİ pointing to a missing number). MIMARI should state this.
3. **Typed rows vs "Numara ver".** MIMARI §5 gives a hand-typed row without a number the action "Numara ver". For a
   client, numbering means opening a client, and the old rule is that a client comes only from a Drive folder or the
   program, with three choices including a folder (old: `src/app/133-tablo-muvekkil.js:693-740`). Is "Numara ver" on a
   müvekkil row the same as "Yeni müvekkil + klasör"?
4. **`BÜRO`: derived or edited?** The program computes it from folders and dosyalar, but it is listed as two-way with
   office edits as proposals (old: `src/app/133-tablo-muvekkil.js:310-330, 171-179`). If it is effectively derived, it
   should be `turetilmis` (never compared). If the lawyer may set a büro with no folder or dosya, it is `ikisi`.
5. **Hidden row id step vs Y-02.** Same as OFİS DOSYA LİSTESİ question 2 (step `muvekkil.gizliKimlik`).
6. **`MASRAF SAYFASI`.** No command writes it (TAMLIK B3, "legacy per-client masraf link"). After the masraf ledger
   conversion (PLAN Phase 3.6) the per-client tabs are archived. Keep the column read-only, have the conversion
   rewrite it, or retire it?
7. **Open `secim` lists.** `TÜR`, `DURUM` and `SORUMLU AVUKAT` accept any word already present in the office's rows as a
   valid value (old: `src/app/133-tablo-muvekkil.js:215-225, 253-260`). The shared vocabulary defines `secim` as a
   closed list. Either the lists are closed (and old words become inbox items at the dry-connect report, PLAN Phase 1),
   or `secim` needs an "office words allowed" flag. In the dosya list, `SORUMLU AVUKAT` is `metin` kept as typed: should
   the two lists treat it the same way?
8. **`FARKLI KİŞİLER` step.** In the old code (old: `src/app/156-motor-duzen.js:49-50`) but not in the 64-step table.
   It needs a number in the authoritative step register.
9. **Arabuluculuk parties.** They are not clients and are not in this list (old design D-27). The old program kept them
   as hidden client records in its own database. MIMARI §8 stores no records outside the sheets, so they exist only as
   the text of `BAŞVURAN` / `DİĞER TARAF(LAR)` in OFİS DOSYA LİSTESİ. The reverse conflict check (a new client vs
   parties of mediations run as arabulucu) then reads those cells. Confirm.
10. **Privacy marks.** `İLETİŞİM NOTU` is marked `iletisim`, `YETKİLİ` `ad`, `VERGİ NO` `kimlik`, `VERGİ DAİRESİ` none.
    MIMARI §9: `ictihat` requests carry only query terms, and Claude requests drop "identity fields". Confirm that `kimlik`
    covers `VERGİ NO` only (T.C. kimlik never exists in the sheets).
