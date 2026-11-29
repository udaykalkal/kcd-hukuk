# KCD Hukuk 2.0

The office program of KCD Hukuk (Turkish law office): one web page over a Firestore database and the office's Google Drive,
served by a small Cloud Run service in Belgium. Start with `README.md`, then `docs/MIMARI.md` (architecture, wins over everything),
`docs/BAKIM.md` (deploy, backups, rollback) and `docs/PLAN.md` (state and open items). The program is on `main`.

Rules that never bend:
- Never push `main` without the owner's word; work on a short branch. Publishing is separate and starts only on purpose:
  never publish or deploy without the owner's word for that publish. On a yes in chat the assistant starts it (`docs/BAKIM.md`
  §2), so the owner never has to open GitHub. Never use or ask for cloud credentials.
- The program never deletes a Drive file: no delete, trash or "temporary file removed afterwards" code path, ever (`silmeIstegiMi`).
- Nothing that can produce a bill is switched on without the owner's yes (no paid model by default, no new service, no bigger machine).
- Real office data is only touched with the owner's explicit yes.
- A defect fix starts with a failing test. A task is done only when `npm run tam` exits 0. Check the exit code, not filtered output.
- Look at a screen in a real browser (desktop and narrow) as a lawyer would before calling it done; say plainly what was not looked at.

## Reviewing an existing screen

- Inventory the current screen from its implementation and a running example. Include every tab, toolbar, menu, shortcut, field, result action and route back to the lawyer’s matter.
- Map each existing action to the proposed screen. Record anything deliberately removed or combined and the reason. Keep one clear entry point to each workspace.
- Exercise the lawyer’s main task on desktop and a narrow viewport with representative data. Check meaningful alternate states such as missing data, a stale version, no search results, an unavailable source and a change waiting for approval.
- For a document, test direct editing, formatting, comparison and the transition after acceptance. For a calculator, use the current catalogue, trace the inputs to the engine output and show the applicable period and source when a published figure is involved.
- Deliver an interactive path or view for each tab. Distinguish operations exercised in the browser, actions inventoried from source and external services simulated in the preview.
