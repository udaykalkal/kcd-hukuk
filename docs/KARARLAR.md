# Decisions in force

What the product holds to. The Y numbers are cited by comments in the code. Older documents with the full history of
each decision are in git.

## The owner's standing rules

- The program never deletes a Drive file.
- Nothing that can be billed is switched on without the owner's yes.
- Nothing is published without the owner's word.
- AYH Drive is read only: in Drive the program writes only under KCD. From 27.11.2026 the program may write AYH’s
  dates into AYH’s calendar (AYH-Takvim); this changes the old “AYH is read only” rule for the calendar only.
- Calendar entries typed by hand are left alone: the program never changes them, links them to a record, or makes a
  second copy of a date the person leaves to them (27.11.2026).
- The database replaces the spreadsheets. The program does not read or write a spreadsheet (26.11.2026).

## Product and hosting

| # | Decision |
|---|---|
| Y-48 | Lawyers are asked for no id, key, address or install. The product is one page served by a small relay that holds the office Google access. Lawyers use personal Google accounts. |
| Y-49 | The person is whoever signed in with Google at the relay: the active EKİP row of that e-mail. |
| Y-50 | Nothing depends on one computer: Google Cloud in the office's own project, in Belgium. Each person may store a model key at the relay. |
| — | The service runs as exactly one instance. |
| — | No scheduler: the daily backup is started by the first yönetici of the day (26.11.2026). |
| — | Backups are database backups in the office's Drive folder; the program only lists old ones (26.11.2026). |
| — | The case-law machine is switched by hand; it does not wake or sleep by itself (26.11.2026). |

## Records and writing

| # | Decision |
|---|---|
| Y-02 | The visible record number is the identity. |
| Y-07 | Undo, retry and conflict work by cell values (`docs/MIMARI.md` §4). |
| Y-23 | A wrong payment is not deleted: it is corrected by a checked edit, or archived and entered again. |
| Y-28 | Money in a masraf cell is the text a lawyer reads; the program calculates in whole kuruş and never rounds an extra decimal. |
| Y-30 | The live masraf ledger is written only when `masrafCanliYaz` is on. Default off; the owner turns it on. |
| Y-39, Y-40 | Column marks (who writes, privacy) follow the contracts in `docs/sozlesme/`. |
| Y-44 | A format step adds a new column at the far right of its tab and starts only on a person's confirmation. |
| Y-46 | A written command can be undone for as long as the session lives. |
| — | A removed record is in no list and nothing plans on it; its row stays with its copy in the removal log, and its number is never issued again. A saved document that was not sent is removed with “Sil” and brought back with “Geri al”; the Drive file is never touched (05.12.2026). |

## The office's work

| # | Decision |
|---|---|
| Y-10 | "Karşı taraf süresi" marks the other side's deadline; its safe day is our first action day. |
| Y-11 | Every dosya kind uses the same five states: Derdest, İstinaf, Yargıtay, Karara çıktı, Kapandı. |
| Y-13, Y-37 | Deadline rules ship unconfirmed; a lawyer confirms each in the program. |
| Y-14 | The 20 July case: the safe day is 17.07; 20.07 is shown as the disputed reading. |
| Y-15 | A tebligat is refused without "Evraktan kontrol ettim". |
| Y-17 | Bugün warns of a deadline 3 days ahead. |
| Y-19 | A hearing moved in Google Calendar is reported, never applied by itself. |
| Y-22 | A summary over 2,000 characters is refused, not cut. |
| Y-29 | No OCR and no dictation. A scan is listed as unreadable. |
| — | “Back” goes to where the lawyer was, with its tab, search, filters and scroll (owner, 05.12.2026). |
| — | Quick things do not flicker and longer waits say what is happening: nothing for 0.3 s, what was shown stays 0.4 s, a slow page names its step; “Vazgeç” only where something is being read. A save button says it is saving and cannot be pressed twice. Movement only explains a change, at one of two speeds, and has a still version; amounts and dates never animate (owner's yes to the plan, 05.12.2026; 2.33). |

## The assistant

| # | Decision |
|---|---|
| — | “＋” holds what is attached, the office's templates and one line “Görevler” with every task; a typed “/” lists the tasks at once (owner, 05.12.2026; replaces “one list for both ways of opening”). |
| — | An empty conversation offers three or four calm starts; they go once the lawyer writes or chooses a task. “Emsal bul” is not among them; none is the filled button (owner, 05.12.2026). |
| — | The assistant's mark and the box's edge wear the look's own colour: no ring of several colours, nothing turning (owner, 05.12.2026). |
| — | With a paper open there is no button that opens a document: the paper is written into (“İmlece ekle”, “Taslağa uygula”) or its whole text is replaced (“Belgeyi bununla değiştir”, with “Geri al”; the old text stays as a version). An answer that already is a paper says “Belgeyi aç” and opens that paper, never a copy (owner, 05.12.2026). |
| — | The program itself reads what a sentence asks: a question, a new paper, a change of the open paper, or a record. Anything it is not sure of stays a question. “…alım mı” is a question; beside an open paper another paper needs words that say another (“yeni”, “ayrı”, “başka bir”, “bir tane de”) (2.32, 05.12.2026). |
| — | A change with nothing selected and nothing named is asked of the whole paper in sight; only the changed paragraphs are shown and put over it, on the lawyer's press. An answer too small to be the paper never replaces it (2.32). |
| — | A record asked in a sentence only opens that record's form with what the sentence says; no deadline is computed from a sentence and nothing is saved without the form's button (2.32). |
| — | On a calculator the Asistan is offered only once something is typed: a check of a result, or an estimate where an official table is missing, plainly marked as no result. It never changes the program's figures and is never written into a note, report or print (owner, 05.12.2026; 2.33). |
| — | A template that marks no place has no fixed text: a paper written from it takes it as an example and is not checked against it (2.33). |
| — | The line under the box is one short true sentence, “Gelir tutarı, T.C., telefon ve IBAN modele gitmez.”; the rest is behind “Ayrıntı”, which says that names are sent (owner, 05.12.2026). |

## Search and models

| # | Decision |
|---|---|
| Y-09 | Case law comes from the office's own search service over the open dataset `mrfg/turkish-court-decisions`. There is no other case-law source. |
| — | Hearings stay in one table (DURUŞMALAR); the date says past or upcoming. No yearly table; old BİTEN tables are read and edited where they stand (owner, 27.11.2026). |
| — | No paid model by default. |
| — | Names are sent to a model (drafting needs them); numbers that identify a person or account are masked (`docs/GIZLILIK.md`). |

## Replaced

| # | Was | Now |
|---|---|---|
| Y-27, Y-36 | an e-mail and password row in a sheet chose the person | Google sign-in (Y-49). Only the made-up test build still shows it |
| "the sheets stay the database" (part of Y-48) | spreadsheets as records | the database |
| Y-31, Y-35, Y-41, Y-43 | a local page, several hosts, host chosen per plug | the relay is the product |
| Y-33 | morning summary as mail drafts | the program uses no mail access |
