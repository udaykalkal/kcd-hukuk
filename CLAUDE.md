# KCD Hukuk 2.0 — read this first (every Claude session: laptop, phone, cloud, any model)

**Scope, without exception: work ONLY from this repository (`KCD Hukuk 2.0` / GitHub `kcd-hukuk`). Never open or use
`KCD Hukuk 1.0`, `kcd-hukuk-desktop` or any other old KCD material.** The current handover is `docs/devir/DEVIR-TELEFON.md` (26.11.2026 late: the task queue T1–T5 for a phone/cloud session; read it FIRST), then `docs/RELEASE-PLAN.md`.

@AGENTS.md

## Where to start
1. `docs/PLAN.md` — the one task list and the current state (top sections: the latest handover, "Apple look",
   "Cost pass", "TEST REVISION ON CLOUD RUN"). Continue the first open task unless the owner says otherwise.
2. `docs/devir/BULUT-DEVIR.md` — the full working brief (rules, setup, checks, repository map, what needs the laptop).
2b. `docs/devir/APPLE-ORNEKLER.md` + `docs/devir/ornekler/*.webp` — the owner-approved Apple samples: THE visual target for every screen.
3. `docs/devir/UX-INCELEME-2026-11-25.md` — the owner's UX review: the specification for every screen.
4. `docs/MIMARI.md`, `docs/KARARLAR.md`, `docs/VERITABANI.md` — architecture, decisions, database.

## How the owner wants to work (standing, from the owner)
- The owner and the lawyers are non-technical. Report in short, simple English; say plainly what was and was not checked.
- You are the managing engineer: design, brief Sonnet helpers for simpler tasks, check their work yourself (diff, `npm run tam`
  by exit code, the screen in a browser) and answer for it. If Fable is not available, Opus at high effort holds the same role.
- Work on a `faz5/*` branch (current integration branch: `faz5/entegrasyon`). **Never push `main` and never deploy
  (`npm run yayinla`, `gcloud run deploy` with traffic) without the owner's explicit word** — a push to `main` publishes.
- **The program never deletes a file.** Nothing that can bill is switched on without the owner's yes.
- Every screen, tab, pop-up and control the lawyers see follows the Apple style, the chosen look (Gökyüzü, Lagün, Zümrüt,
  Alacakaranlık) and light/dark — nothing native-looking, no program talk on screen, no figure shown twice.
- Before calling anything done: walk the whole page as a lawyer would, desktop and phone width.
- Keep `docs/PLAN.md` current after every finished piece, and push the branch so the next session (laptop, phone or cloud) can
  pick up from GitHub.
