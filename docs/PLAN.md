# Plan and open work

The one task list. A task is done when its exit check passes on `main`.

## Phase 0 — Decide and probe

- [x] Architecture decisions (`KARARLAR.md` Y-01…Y-08).
- [ ] 0.1 Data contract: `docs/sozlesme/`, one file per sheet file, one section per tab: headings, aliases,
      types, the kayıt-no scheme, AYRINTI fields, derived and formula columns, format steps. Each tab section maps
      one-to-one onto a `sema/` file. Sources in the old repository: `src/app/130`–`137`, `158`, `164`, TAMLIK
      table B, `R1-TABLO-DUZENI-VE-MASRAF.md` (the 64 format steps).
- [ ] 0.2 Product spec: `docs/spec/`, one file per slice, built from URUN-KARARLARI with the Q answers applied,
      the R1 documents, EKRAN-GOREVLERI and IC-YUZEY-KARARLARI. Every rule cites its K / Q number. Every command
      has worked examples (input → planned cells, or refusal code) that become its tests.
- [ ] 0.3 Platform probe: a small artifact on the real Claude runtime against copies of the office sheets. It
      answers: does row metadata survive sort / cut-paste / filter-sort / row copy; is `update_spreadsheet` atomic;
      does the app db have a conditional write; is the Sheets quota shared between devices and what a quota error
      looks like; full-read time on real sizes; bundle size with the PDF / Word / UDF libraries. Only Asena can
      publish it, so schedule it first.
- Exit: probe answers written into `MIMARI.md`; `SOZLESME.md` frozen as version 1.

## Phase 1 — Foundation and a read-only app

- [x] Scaffold: Vite single-file build, strict TypeScript, Tailwind, React; module folders of `MIMARI.md` §2;
      `araclar/katman.mjs` (module rules), `araclar/boyut.mjs` (published page), `araclar/sureli.mjs` (time limits);
      `npm run kontrol` and `npm run tam`.
- [ ] `ui/ds/` copied from `ui/src/ds` of the old repository with its tests and gallery: the mock-data import removed,
      `Izgara.tsx` split.
- [ ] `cekirdek/`: para, tarih, hata, yanit, kayit started; metin and sure to come.
- [ ] `sema/` for every tab (read side).
- [ ] `google/sheets` and `google/depo` with fakes (seeded from the old `audit/tests/sahte-google.mjs`) and contract tests.
- [ ] `veri/` read path and integrity checks; `oturum/` connect, profile + PIN.
- [ ] Screens read-only: shell, Bağlan, Dosyalar, Dosya, Müvekkiller.
- [ ] Dry-connect report: problem kinds and counts in the office's own sheets, no values.
- Exit: the office opens copies of its real sheets read-only in WebKit.

## Phase 2 — Write path and the Dosya slice

- [ ] `veri/` executor, inverse plans (undo), waiting list, request budget, format steps.
- [ ] `alan/dosya` and `alan/muvekkil` planners: open, edit a field, status events, close / reopen, merge.
- [ ] Parity check: the same fake office through the old engine and the new planners; the written cells must match.
- Exit: conflict, undo, retry, waiting list across a reload, second device — all green in vitest and Playwright.

## Phase 3 — Slices, each usable when it lands

1. [ ] Duruşma and Takvim, with the Calendar reconciler.
2. [ ] Süre and Tebligat (deadline tests with hand-calculated dates from the old `sure-kurallar` and `sure-kanun`).
3. [ ] Görev, Not, Yazışma.
4. [ ] Bugün (pure queries over the store).
5. [ ] Gelir: TAHSILAT ledger, ANLAŞMA / TAKSİTLER, the year grid as a view the program keeps filled.
6. [ ] Masraf: MASRAF DEFTERİ and helper tabs; the one-time conversion as a separate tool.
7. [ ] Belgeler: Drive, templates, PDF / Word / UDF export.
8. [ ] `gizlilik/` and Asistan (Claude).
9. [ ] Hukuk: seven tabs, Soorgla.
10. [ ] Ayarlar and Denetim.

## Phase 4 — Cutover

- [ ] Lawyer confirms the Y-06 defaults.
- [ ] Rehearsal on copies of the office sheets; the format run on the real files; publish.
- [ ] Archive the old repository.
