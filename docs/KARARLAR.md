# Decisions for the rebuild

Product decisions come from `~/Documents/KCD Hukuk 1.0/docs/URUN-KARARLARI.md` (K-numbers) with the answers in
`docs/codex/05-KARAR-ISTEYEN-SORULAR.md` (Q-numbers) applied; a Q answer beats a K decision. This file records only
what the rebuild decided on top of that, and how contradictions between those documents were settled.

## Architecture (owner, 22.11.2026)

| # | Decision |
|---|---|
| Y-01 | Clean start in this repository. The old repository is read-only reference and the parity answer key. |
| Y-02 | The visible kayıt no is the record identity. Row metadata is tamper evidence only, and only if the probe proves it survives sorting and paste. Until then, format steps that write row metadata (old steps 1, 10, 21) are not carried. |
| Y-03 | All work in the old repository is frozen: `is/P-dort-paket` and the 26 `park/*` branches. Useful parts are mined into the slice they belong to. |
| Y-04 | The waiting list, device presence, leases and the follow-up dirty set live in the Claude app database, keyed by device id. Profiles and keys on this computer are only the stand-in until `KCD HESAPLAR` is read through the cell check (Y-27). |
| Y-05 | Format updates are numbered steps recorded per file in `kcd-duzen` metadata, each recognised by its effect (K-099). |
| Y-06 | Lawyer-unconfirmed rules ("karşı taraf süresi", SORUŞTURMA AŞAMA vs DURUM, per-kind status words) are built on the current defaults marked "Onay bekliyor"; a lawyer confirms before cutover. |
| Y-07 | Undo, retry and conflict work by cell values (section 4 of `MIMARI.md`). There are no row versions. |
| Y-08 | Folder names stay Turkish. No later rename. |
| Y-09 | Soorgla is removed from the product; every K/Q decision about it is void, and the SOORGLA DURUMU column is never added. Case-law search will come from a separate service built over the open dataset `mrfg/turkish-court-decisions` (11,045,085 decisions from Yargıtay, Danıştay, AYM and UYAP Emsal, 1962–2026, 5.5 GB Parquet, CC0-1.0, identifiers already masked). It is too large for the page, so it runs as its own search service reached through an MCP connector by the `ictihat` plug. Until it exists, the Hukuk İçtihat tab shows nothing. The Mevzuat tab has no source and is out of scope. |
| Y-27 | E-POSTA and ŞİFRE select who is at the keyboard. That is not authentication: reading the password requires the Google sign-in, a different credential, and the password is plaintext. Colleagues who can open the sheet can read it. `KCD HESAPLAR` has no PIN column. The workbook is `1uSPQub1J7QcCciLhpaOYcNdb9YfFCe3mNzFlVJAe6pE` in `10- OFİS TABLOLARI` (`1D5K5c3WSJ8ELccbweRVmJn5APy1QEIr6`). Tabs: `HESAPLAR` (E-POSTA, AD, ŞİFRE) and `ANAHTARLAR` (E-POSTA, SAĞLAYICI, HAT, ANAHTAR). SAĞLAYICI is any name the person types. HAT is `ofis` or `deneme`. Many key rows per e-mail. No SİLİNENLER tab. The other six workbooks have no login tab. This workbook is not in the client read cache and is never sent to a model. The computer profile remains the stand-in until a read of it passes the same cell check as every other save. That stand-in is not the product's connection. Y-21 is not this selector. |

## Confirmed defaults (owner, 22.11.2026)

The owner accepted every default below. Where a spec marks one of these "Onay bekliyor", it is now settled; the
in-app confirmation of each deadline rule (item 4) stays a lawyer's action in the app.

| # | Rule |
|---|---|
| Y-10 | KARŞI TARAF SÜRESİ = "Evet" marks the other side's deadline; its GÜVENLİ SON GÜN is our first action day. |
| Y-11 | Every dosya kind writes the same five DURUM words: Derdest, İstinaf, Yargıtay, Karara çıktı, Kapandı. Per-kind chains are display only; a kind change keeps DURUM. |
| Y-12 | SORUŞTURMA: AŞAMA carries the stage chain; a new soruşturma starts at "Şikâyet". |
| Y-13 | Deadline rules ship unconfirmed; a lawyer confirms each in Hukuk › Süre kuralları, stored in AYARLAR `sureKuralOnayi.<id>`. In-force dates stay empty until filled. |
| Y-14 | 20 July case: the safe day is 17.07; 20.07 is shown as the disputed reading. |
| Y-15 | A tebligat is refused without "Evraktan kontrol ettim". |
| Y-16 | "Adli tatilde görülen iş" is pre-ticked for labour cases with our employee client as plaintiff, family cases (nafaka, velayet) and non-contentious matters; the lawyer can untick. |
| Y-17 | Bugün shows "deadline approaching" 3 days before. |
| Y-18 | A closing date in the future or before the opening date is refused. |
| Y-19 | A hearing moved in Google Calendar is reported, never applied; the lawyer chooses. |
| Y-20 | The Masraf ÖDEYEN / TAHSİL EDİLECEK word lists and the Gelir grid convention ("(A)" for mediation, lawyer abbreviations) are as written in `docs/sozlesme/`. |
| Y-21 | Any other active team member with a PIN may confirm a PIN reset. That reset is not a login. E-mail and password select who is at the keyboard; they are not authentication. PIN (4–6 digits, salted SHA-256, readable by the office) is only a lock screen, not security (Y-27, MIMARI §1). |
| Y-22 | An özet over 2,000 characters is refused, not cut. |
| Y-23 | A wrong payment is not deleted. ANLAŞMA NO / TAKSİT NO is corrected by a revision-checked edit of those cells, or the old kayıt is copied to SİLİNENLER and a new kayıt is added. The old kayıt no is never reused. |
| Y-24 | The live file is already the ledger named 2026-MASRAF DEFTERİ, with archive tabs. This program still does not write it. The reader treats a kayıt that remains only in SİLİNENLER, or only in an archive tab, as retired. The writer still never deletes a row. |
| Y-25 | Each TAKSİTLER row gets its own kayıt no (Y-02). |
| Y-26 | One dosya list per büro (K-055, Q-19). |
| Y-28 | A masraf cell is the text the lawyer reads: Turkish money such as 250.000,00, and a date as GG.AA.YYYY. The program calculates in integer kuruş and writes that display text back. It never writes a raw kuruş integer and never rounds an extra decimal. `kurusOku` refuses more than two decimals; a value that cannot be formatted is not written and the screen stays Kaydedilmedi. Archived client tabs are history, not a second ledger, and are not parsed to invent a paste. The live ledger is 2026-MASRAF DEFTERİ: it is read and not written. A write is proven on a copy that re-reads the touched cells first; if any cell differs, nothing is written. A row is never deleted. An unknown column is kept. |

## Contradictions settled by precedence (Q beats K)

| Topic | Winner | Loser |
|---|---|---|
| PIN storage | Q-03: office-wide salted hashes in EKİP. The hash is readable by the office and is not protection. | K-075 |
| Duplicate dosya / müvekkil | Q-17: allowed after a typed confirmation | K-153 |
| Resmî tatiller | Q-28: read-only | K-185 |
| Drive places | Q-40: AYARLAR `driveYerleri` | K-073 |
| New columns | Q-04 ALACAK TUTARI (İCRA), Q-14 DAVA DEĞERİ (DAVALAR) are added to the format steps | K-101 list |

## Approved defaults (owner, 23.11.2026)

The owner approved every default in `docs/TESLIM-PLANI.md` §4. D-1 is Y-29 through D-9 is Y-37.

| # | Decision |
|---|---|
| Y-29 | OCR and dictation are not rebuilt. A scan is listed "okunamadı: taranmış" before any Claude run. Dictation is not built. |
| Y-30 | Every masraf command is built and proved on a copy. The live 2026 ledger write stays off behind `masrafCanliYaz`, default false. The owner turns it on at cutover. |
| Y-31 | The local page uses Google OAuth for Sheets, Drive, Calendar and Gmail compose. The client id is entered in settings or `.env.local`. No client secret is stored in the repository. The Claude host stays a second adapter. |
| Y-32 | The dry count of values that exist only in the old app's database runs in the carry-over step. If that count is zero, the carry-over run is skipped. |
| Y-33 | The morning summary and the 3-day reminder are Gmail drafts on the lawyer's first connect of the day. They are never a send. The weekly e-mail stays dropped. |
| Y-34 | The pointer to a bağlantı dosyası decides which file set is bound. A copy set has its own bağlantı dosyası. There is no "active copy" button. |
| Y-35 | This delivery builds the local page only. Mac and Windows wrappers wait until the owner picks them. An iPhone install is not built. Codex has no Google bridge. |
| Y-36 | E-mail and password select who is at the keyboard. That is not authentication. No extra login is built. |
| Y-37 | A lawyer confirms each of the 27 deadline rules inside Hukuk › Süre kuralları. The rules ship "Onay bekliyor". |

## Schema marks settled (23.11.2026, P1.3)

Four contract rows disagreed. The winner is the one the contract's own wording supports; the losing rows were corrected.

| # | Decision |
|---|---|
| Y-39 | SİLİNENLER SİLEN is `ad` (it holds the EKİP short name). SON GÜNCELLEME is `ad` in every file (the stamp ends with the short name). The SİLİNENLER kayıt-no column is `kayitNo`, not `bag:D` (the template serves every record kind). ÖZET is `serbest` everywhere except the Gelir file, where it is `gelirPara` (the override in `gelir.md`). The tab kind of SİLİNENLER is `arsiv`. |
| Y-40 | Headings with no contract row take their marks from Y-27 and the privacy words of `genel.md` §0. HESAPLAR and ANAHTARLAR: writer `ofis`; E-POSTA `eposta`/`iletisim`; AD `metin`/`ad`; ŞİFRE and ANAHTAR `metin`/`kimlik` (never sent to a model); SAĞLAYICI `metin`/`-`; HAT `secim`/`-`. Müvekkil KCD KLASÖRÜ and AYH KLASÖRÜ follow `<büro> KLASÖRÜ`: `metin`, `program`, `-`. EKSTRE and MUTABAKAT columns are `program`; names (SEKME) are `ad`, amounts `-` (masraf amounts are not `gelirPara`), AÇIKLAMA `serbest`. Year-grid TOPLAM and GENEL TOPLAM are `formul`, `ofis`, `gelirPara`. |
| Y-41 | The host is chosen per plug, once per connect, never per page. The same page runs as a Claude artifact (connectors for Sheets, Claude for the model), as the local page (Google sign-in for Sheets, an API key from ANAHTARLAR for the model), or as a mix. `oto` takes the first source that proves itself ready; a source the person names is never silently replaced. A Sheets source must describe the connection file and read a range (an export-only connector fails). A write never switches source half-way and a plug nobody can fill stays empty; it never becomes a second spreadsheet. |
| Y-42 | The 2.0 connection file is `KCD BAĞLANTI DOSYASI 2.0` (`19YRPc7Vs-yCrgBJaewMqYzHeIEsbA7p35x1sghhZsBs`), made 23.11.2026 in `9- KCDAI` with exactly the 11 tabs and columns of `baglanti-dosyasi.md`: locale tr_TR, time zone Europe/Istanbul, one SÜRÜM row with SEMA 1, every tab bound by numeric sheet id, TÜR words are the folded tab titles, the Gelir tabs bind themselves, the 37 archive client tabs of the Masraf file are not bound. The old `KCD Hukuk BAĞLANTI DOSYASI` is 1.0 material and is left untouched; `9- KCDAI` is free for other 2.0 files (owner, 23.11.2026). |
| Y-43 | Publishing uses two NEW GitHub repositories, created by the owner: one private for this app's source, one public for the links (the page address and update notes). The old repositories are removed by the owner later and nothing is copied from them. Nothing is pushed, published or linked until the owner says every check is green and the real-sheet run on copies has passed (PLAN Phase 4 and 5). This repository has no remote until then. |
| Y-44 | The format run always adds a new column at the FAR RIGHT of its tab, never inserted beside its anchor, until the old app (which binds columns by letter) is retired. The contract's "right of <heading>" is cosmetic; every step's effect is recognised by the heading, wherever it sits. The run never starts by itself: a plan first (no write), then one confirm by the chosen person typing their own short name. |
| Y-45 | Written while building the dosya and müvekkil commands. (1) DERDEST DOSYA counts every dosya that is not Kapandı and leaves out a mediation where we are the mediator; the contract (`muvekkil-listesi.md`) wins over the spec example where `karar` lowered it, so `karar`, `istinaf`, `temyiz` do not change it. TOPLAM DOSYA has the same exclusion. (2) The soruşturma first stage is the sheet's own word `Şikayet / ihbar`, and the stage words are the contract's (`Bilirkişi / delil`, `KYOK`, `İtiraz`). (3) The count is written as the number of rows now plus the change, so a count that drifted is put right in the same plan. (4) The executor stops the whole plan when any file conflicts or cannot be read before the first write, writes the file that creates or retires records first, and writes a file only after the earlier ones were written and read back: a client's count is never changed without its dosya. (5) Only the commands that take a new number re-read their files first (`dosyaAc`: dosya and müvekkil; `muvekkilEkle`: müvekkil); a number taken in between plans the command again, at most three times, and the lost attempt is not put on the waiting list. |
| Y-46 | A written command can be undone from its answer (`Geri al`) for as long as the session lives: the inverse plan is kept in memory only and forgotten on Çıkış, a change of person and a disconnect. Undo conflicts per cell like any command. After a write, a partial write or a conflict the touched files are read again, so a screen never shows what the sheet no longer holds. A retired kayıt (in SİLİNENLER) is not a live row for any planner or count. |
| Y-47 | Open for the owner: "type change" (`dosyaTurDegistir`) cannot work while a number in SİLİNENLER hides every row that carries it. Proposal: a SİLİNENLER row hides only the row of its KAYNAK SEKME. Until decided the command is not built and nothing else depends on it. Also decided while building the removals: a record is refused removal while any live row of any bound tab links to it; a merge writes the other rows first and retires the absorbed client last, so a stop half way leaves two clients and never a dangling link. |

## Hosting (owner, 24.11.2026)

| # | Decision |
|---|---|
| Y-48 | The people who use the program are lawyers with no technical knowledge: nothing may ask them for a client id, a key, a token, an address or an install. The product host is therefore the page served by a small relay (`hizmet/aktarici/`). The relay holds the office Google access (one approval by the owner, on the office account) and passes the page's Sheets, Drive and Calendar requests on; it stores no record. The page holds no Google token. Lawyers stay on personal Google accounts; no Workspace. The sheets stay the database. This replaces "there is no office server" (MIMARI §1) and Y-31 (sign-in in the page), and it demotes the Claude artifact from product host to an optional one; its code stays until the relay has passed on copies. First proof runs on the owner's Mac (`http://localhost:8787`), with the Google app in testing mode; hosting, the lawyers' own login, the write lock and one batched write per file are the steps after it. |
| Y-49 | On the relay host the person is whoever signed in with Google at the relay: the active EKİP row of that e-mail. No e-mail and password box, and `KCD HESAPLAR` is not read (this replaces Y-27 and Y-36 on this host). The relay gives the program page only to a signed-in member, asks Google for identity only, and lets only an owner named in its settings start the office approval. The page connects at open on this host (this replaces "never connects by itself", K-027, there). |
| Y-50 | Nothing may depend on one computer. The relay and the page run on Google Cloud (Cloud Run, Secret Manager, Firestore, Cloud Build) in the office's own project; the source lives in a private repository that Cloud Build watches. Each person may store their own model key at the relay; the owner gets a control panel. Details and the order of work: `docs/KURULUM-VE-BAKIM.md` §4 and §11. |

## Dated facts (22.11.2026)

Taken out of `docs/MIMARI.md`. They are not rules. Y-29…Y-37 stay free for the approved defaults.

| # | Fact |
|---|---|
| Y-38 | On 22.11.2026 the `KCD HESAPLAR` header row was frozen and its data rows were empty. Adding that workbook did not modify the other six workbooks. The local read cache was refreshed from these sheets. Some Masraf source rows were removed after they were archived. |

## Still to check against the old documents during Phase 0

- YAZIŞMALAR YÖN / KİM (K-163) and GELİR KISALTMASI (K-076) have no format step.
- Hukuk has seven tabs (Q-48), not six.
- The action list is rebuilt per slice from the requirements; the old counts (36 vs 52) are not a target.
- The 80 scenarios and the sheet register of the original plan exist only in git history
  (`git show 05e86c1^:docs/arsiv/YENIDEN-TASARIM-PLANI.md` in the old repository).
