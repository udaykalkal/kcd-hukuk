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
- `~/Documents/KCD Hukuk 1.0` (all "old" paths are relative to it) is read-only reference. Re-specify behaviour from it; never copy its globals or
  helpers by name.
- The office's real sheets are touched only through copies until Phase 4.
- Nothing that can produce a bill is switched on by the program or by a coding session on its own (owner, 24.11.2026):
  no paid model as a default, no new Cloud service, no larger machine, no billing upgrade. A paid model is used only
  through a key a person added and a model they chose. Anything else that costs money is proposed with its cost and
  waits for the owner's yes.
- Token use is kept low (owner, 24.11.2026). Well-specified implementation goes to a cheaper model; the main session designs,
  briefs and verifies. Read by search and line range, not whole large files. Checks write to a log; read the exit code and
  the tail. Reports are short.
