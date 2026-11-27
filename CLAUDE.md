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
