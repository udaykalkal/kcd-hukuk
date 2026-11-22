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
