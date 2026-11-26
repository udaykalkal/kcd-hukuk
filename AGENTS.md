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
- ONLY THIS REPOSITORY (owner, 26.11.2026). Everything needed is in this repository and its GitHub history. Do NOT open,
  read, search, copy from or refer to `~/Documents/KCD Hukuk 1.0`, `~/Documents/kcd-hukuk-desktop` or any other old KCD
  folder, file, artifact or chat. Where an old note in `docs/` says "old" or points to 1.0, ignore that pointer and work from
  what this repository says now. The old folders are removed at the final clean-up, after the owner confirms.
- The office's real sheets are touched only through copies until Phase 4.
- SAFETY RULE: the program never deletes a file (owner, 24.11.2026: "never be able to delete a file from the app, ZERO chance").
  No code path may delete or trash anything in Drive: the relay refuses every such request at the one function all Drive
  calls pass through (`silmeIstegiMi`, with its test), and the page-side `copeAt` always answers `silme_yasak`. Do not add
  a delete, a trash, an "empty", a temporary file that is removed afterwards, or a way around the guard, for any reason.
- Nothing that can produce a bill is switched on by the program or by a coding session on its own (owner, 24.11.2026):
  no paid model as a default, no new Cloud service, no larger machine, no billing upgrade. A paid model is used only
  through a key a person added and a model they chose. Anything else that costs money is proposed with its cost and
  waits for the owner's yes.
- Nothing is called done from tests alone (owner, 24.11.2026, said more than once: "check everything, every component, every
  screen; think as an end user, like a lawyer"). Before a screen, pop-up or component is reported as done, the main session
  opens it in a real browser on the copies and uses it as the lawyer would: the WHOLE page it sits in, not only the changed
  part; desktop and narrow width; every button, menu, drop-down and pop-up on it opened once; an empty case and a full
  case; the result looked for in the sheet or in Drive. What was not looked at is said plainly, never implied. The list of
  screens and their state is `docs/PLAN.md` "Screen walk".
- The walk is not only about looks (owner, 24.11.2026: "not just that: the logic, the flow, the integrations, redundancy,
  everything"). For each screen the eight questions of `docs/PLAN.md` "Audit of each screen" are answered in writing:
  logic, flow, integrations, redundancy, data, failure, permissions, speed.
- DESIGN BAR (owner, 25.11.2026: "world class … every screen, every tab, every pop-up, every logic"): a screen that works
  but looks careless is not done. Before a screen is published its look is judged as hard as its function: one row of
  equal cards, amounts never wrap, no figure twice, no near-empty panels, tables instead of bare lists, no raw record
  ids as titles, the same kit parts as the finished screens. The brief to a helper gives the exact layout.
- WHO MANAGES (owner, 25.11.2026): the managing role does not depend on the model. If the session is not running on
  Fable (its allowance is used up), it runs on Opus at high effort, and that session holds the same role: it designs,
  briefs Sonnet helpers for the simpler tasks, checks every result itself and answers for the work. It starts from
  `docs/PLAN.md` and continues the first open task; it does not wait for Fable to return.
- GOLDEN RULE (owner, 25.11.2026): simpler tasks always go to a Sonnet helper; the main session briefs it, checks the
  result itself (diff, `npm run tam` by exit code, the browser) and answers for it. A helper's report is never the proof.
- Token use is kept low (owner, 24.11.2026). Well-specified implementation goes to a cheaper model; the main session designs,
  briefs and verifies. Read by search and line range, not whole large files. Checks write to a log; read the exit code and
  the tail. Reports are short.
