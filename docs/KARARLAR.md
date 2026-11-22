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
| Y-04 | Device keys live in browser storage. The waiting list, device presence, leases and the follow-up dirty set live in the Claude app database, keyed by device id. |
| Y-05 | Format updates are numbered steps recorded per file in `kcd-duzen` metadata, each recognised by its effect (K-099). |
| Y-06 | Lawyer-unconfirmed rules ("karşı taraf süresi", SORUŞTURMA AŞAMA vs DURUM, per-kind status words) are built on the current defaults marked "Onay bekliyor"; a lawyer confirms before cutover. |
| Y-07 | Undo, retry and conflict work by cell values (section 4 of `MIMARI.md`). There are no row versions. |
| Y-08 | Folder names stay Turkish. No later rename. |
| Y-09 | Soorgla is removed from the product; every K/Q decision about it is void, and the SOORGLA DURUMU column is never added. Case-law search will come from a separate service built over the open dataset `mrfg/turkish-court-decisions` (11,045,085 decisions from Yargıtay, Danıştay, AYM and UYAP Emsal, 1962–2026, 5.5 GB Parquet, CC0-1.0, identifiers already masked). It is too large for the page, so it runs as its own search service reached through an MCP connector by the `ictihat` plug. Until it exists, the Hukuk İçtihat tab shows nothing. The Mevzuat tab has no source and is out of scope. |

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
| Y-21 | Any other active team member with a PIN may confirm a PIN reset. |
| Y-22 | An özet over 2,000 characters is refused, not cut. |
| Y-23 | A payment's ANLAŞMA NO / TAKSİT NO is not edited; the payment is deleted and entered again. |
| Y-24 | Masraf is read-only until the one-time conversion to MASRAF DEFTERİ is done. |
| Y-25 | Each TAKSİTLER row gets its own kayıt no (Y-02). |
| Y-26 | One dosya list per büro (K-055, Q-19). |

## Contradictions settled by precedence (Q beats K)

| Topic | Winner | Loser |
|---|---|---|
| PIN storage | Q-03: office-wide salted hashes in EKİP | K-075 |
| Duplicate dosya / müvekkil | Q-17: allowed after a typed confirmation | K-153 |
| Resmî tatiller | Q-28: read-only | K-185 |
| Drive places | Q-40: AYARLAR `driveYerleri` | K-073 |
| New columns | Q-04 ALACAK TUTARI (İCRA), Q-14 DAVA DEĞERİ (DAVALAR) are added to the format steps | K-101 list |

## Still to check against the old documents during Phase 0

- YAZIŞMALAR YÖN / KİM (K-163) and GELİR KISALTMASI (K-076) have no format step.
- Hukuk has seven tabs (Q-48), not six.
- The action list is rebuilt per slice from the requirements; the old counts (36 vs 52) are not a target.
- The 80 scenarios and the sheet register of the original plan exist only in git history
  (`git show 05e86c1^:docs/arsiv/YENIDEN-TASARIM-PLANI.md` in the old repository).
