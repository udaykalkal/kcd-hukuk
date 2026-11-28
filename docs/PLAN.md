# KCD Hukuk 2.0 — state and open items

Short on purpose: what runs today, how to go back, and what is still to do. The history of how it was built is in git.

## What runs today (28.11.2026)
- Live: the latest publish from `main` (GitHub › the publish run names the Cloud Run revision), Belgium (europe-west1). The office's
  records are in the Firestore folder `ortam/canli`: the page reads and writes it, the server reads its settings from it and
  backs it up. The old spreadsheets are no longer updated.
- The records were moved from `ortam/deneme` on 28.11.2026 by copy (BAKIM §9a). `deneme` holds them as they were at the move and
  is no longer written; it is deleted by hand once the owner says so. Backups named `(deneme)` are this office's own history
  and can be restored. `(canli)` files dated before 28.11.2026 hold an unused trial copy: the program hides and refuses them.
- Checked 28.11.2026: delete protection on, rules deny every browser or phone client, the server's account has only the database
  role, one server instance. Point-in-time recovery and scheduled backups are off (both cost money: needs the owner's yes).
- 166 official figures and 75 office approvals are loaded (Ayarlar › Ofis › Ofis onayları: all approved). Records of how each was
  checked: `docs/hesap-onay/`. Security audit and its fixes: `docs/guvenlik/`.
- Office models: Hızlı = Nemotron 3.5 Lightning, Ayrıntılı = Nemotron 3 Ultra (a person with no own choice uses Hızlı).
- Case-law machine `kcd-ictihat` (europe-west1-b): off unless someone presses Aç; it bills while on. Deletion protection is on.
  Firewall: only port 8765 from the app's subnet and SSH through Google's tunnel.

## Going back
`gcloud run services update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions <revision>=100`
- `kcd-hukuk-00122-dzg`: the last version that works in `deneme`. Only while `deneme` still exists; it shows the records as they
  were at the move, so anything saved after the move is not seen there. Switch Bakım off there before working.
- `kcd-hukuk-00121-gxj` and older must not be used any more: they know nothing of the move (and `00118` and older read from a
  copy that no longer exists, `00107` and older work with the old spreadsheets). Publish a fix instead of going back where possible.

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
