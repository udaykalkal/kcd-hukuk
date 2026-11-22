# KCD Hukuk 2.0

Law-office program for KCD: one inlined HTML page (Claude artifact) over the office's Google Sheets.

Read before any change:

1. `docs/MIMARI.md` — the architecture. It wins over everything else in this repository.
2. `docs/KARARLAR.md` — decisions taken for the rebuild.
3. `docs/PLAN.md` — the one task list. Work on the first open task of the current phase.

Rules:

- `main` is always green. One branch per task, merged when its exit check passes. No parked branches.
- A defect fix starts with a test that fails.
- Checks have time limits (`docs/MIMARI.md` §11). A check over its limit is a defect, fixed before new work.
- Never run two browser test suites at once.
- the old repository (clone it read-only when needed: `git clone https://github.com/udaykalkal/kcd-hukuk-yeni.git /tmp/kcd-eski`; all "old" paths are relative to it) is read-only reference. Re-specify behaviour from it; never copy its globals or
  helpers by name.
- The office's real sheets are touched only through copies until Phase 4.
