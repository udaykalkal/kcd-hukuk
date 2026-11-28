# KCD Hukuk 2.0 — state and open items

Short on purpose: what runs today, how to go back, and what is still to do. The history of how it was built is in git.

## What runs today (27.11.2026)
- Live: the latest publish from `main` (GitHub › the publish run names the Cloud Run revision), Belgium (europe-west1). The office's
  real data is the Firestore environment `deneme` (despite the name): the page reads and writes it, and since 27.11.2026 the server
  reads its settings from it and backs it up. The old spreadsheets are no longer updated.
- The environment `canli` is a stale copy (last written 26.11.2026 21:39); nothing uses it. Until the publish of 27.11.2026
  night the server was set to it: calendar, folder and team settings came from it, and the backups named `(canli)` hold that copy,
  not the office's later work. Do not restore from them expecting current data.
- 166 official figures and 75 office approvals are loaded (Ayarlar › Ofis › Ofis onayları: all approved). Records of how each was
  checked: `docs/hesap-onay/`. Security audit and its fixes: `docs/guvenlik/`.
- Office models: Hızlı = Nemotron 3.5 Lightning, Ayrıntılı = Nemotron 3 Ultra (a person with no own choice uses Hızlı).
- Case-law machine `kcd-ictihat` (europe-west1-b): off unless someone presses Aç; it bills while on. Deletion protection is on.
  Firewall: only port 8765 from the app's subnet and SSH through Google's tunnel.

## Going back
`gcloud run services update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions <revision>=100`
- `kcd-hukuk-00120-kwr`: the version before the old sign-in screen and the spreadsheet-era tools were removed.
- `kcd-hukuk-00119-2zx`: the version before hidden test records were kept off the calendar (settings and backups correct).
- `kcd-hukuk-00118-ljp`: the version before the database setting was corrected; `kcd-hukuk-00111-dvp`: older still. Both read
  settings and take backups from the stale copy, so publish a fix instead of going back where possible.
  `kcd-hukuk-00107-rsg`: the old spreadsheets version (loses every edit made in the database since the switch).

## Open items (later)
Cloud: (1) test that the app reaches the case-law machine with the new token through the narrow firewall, then disable token
version 1 (`kcd-ictihat-anahtari-be`); (2) remove the Editor role of the default compute account (replace by the few roles a
deploy needs, then test a deploy); (3) Data Access audit logs and alerts (small cost: needs the owner's yes); (4) GitHub branch
protection and the first run of `.github/workflows/yayin.yml`; (5) remove the extra OAuth redirect URI of the old test address in the
Google console (owner).
Product: dark mode, narrow screens and Excel export seen once more; real template read; session-expiry behaviour; templates and
the "ofis girecek" figures (the office); not built by decision: deposit/guarantee calculator, appeal/power-of-attorney/withdrawal/
settlement document kinds (to be named by the owner).
Owner: billing upgrade before the free trial ends (about 22.02.2027); WhatsApp support group; lawyers may review the decided
defaults; switch the case-law machine off when idle.
GitHub (27.11.2026): `main` is the program and the default branch; the old release branch was retired. Publishing
starts only by hand and the workflow is switched off until the owner asks to publish.
