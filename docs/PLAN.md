# KCD Hukuk 2.0 — state and open items

Short on purpose: what runs today, how to go back, and what is still to do. The history of how it was built is in git.

## What runs today (01.12.2026)
- Live: version 2.16, `kcd-hukuk-00185` (commit `97c9a77`), published 01.12.2026; before it 2.15 (`kcd-hukuk-00182`). Belgium
  (europe-west1). Last backup: 28.11.2026 23:57, verified. Open work: `docs/denetim/` on the owner's computer. The office's
  records are in the Firestore folder `ortam/canli`: the page reads and writes it, the server reads its settings from it and
  backs it up. The old spreadsheets are no longer updated.
- The records were moved from `ortam/deneme` on 28.11.2026 and cleaned the same day (BAKIM §9a, §9b): test records out,
  finished hearings in the one DURUŞMALAR list, the old client expense pages, monthly income tables and unused older files
  left behind. `canli` holds the 7 files the program uses and is the only folder: `deneme` was deleted by hand the same day
  (owner's yes), and with it the unused older files, which no backup holds.
- Backups made before the clean-up (named `(deneme)`, and the `(canli)` ones of 28.11.2026 up to 11:27) hold the old shape:
  restoring one brings the test records and old pages back. `(canli)` files dated before 28.11.2026 hold an unused trial
  copy: the program hides and refuses them.
- Checked 28.11.2026: delete protection on, rules deny every browser or phone client, the server's account has only the database
  role, one server instance. Point-in-time recovery and scheduled backups are off (both cost money: needs the owner's yes).
- 166 official figures and 75 office approvals are loaded (Ayarlar › Ofis › Ofis onayları: all approved). Records of how each was
  checked: `docs/hesap-onay/`. Security audit and its fixes: `docs/guvenlik/`.
- Office models: Hızlı = Nemotron 3.5 Lightning, Ayrıntılı = Nemotron 3 Ultra (a person with no own choice uses Hızlı).
- Case-law machine `kcd-ictihat` (europe-west1-b): off unless someone presses Aç; it bills while on. Deletion protection is on.
  Firewall: only port 8765 from the app's subnet and SSH through Google's tunnel.

## Going back
`gcloud run services update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions <revision>=100`
Only the newest five versions are kept (the publish removes older ones; the image store keeps the newest ten images). Take the
revision name from Google Cloud › Cloud Run › kcd-hukuk. Do not go back to a version from before 28.11.2026 13:30: it would
write backups without checking that their folder is alive. Publish a fix instead of going back where possible.

## Open items (later)
Next is release 2.17: not started, it waits for the owner's word. Its plan folder is `docs/denetim/plan/` on the owner's computer.
Calculators (lawyer): the cases the tools now refuse (`src/alan/hesap/gizli.ts` and its callers) need the signed rule before
they answer again; still unblocked from the audit: traffic limits by vehicle group, support loss split, one-tenth rounding, 360/365-day
custody year. The two annual TÜFE rows were corrected on 28.11.2026 to the TCMB page's 32,61 and 31,51. The new rent-difference calculator waits for a lawyer.
Records (office, 28.11.2026): AYH dosyas without a status (60 enforcement, 12 investigation); investigation files D-1097, 1098, 1100, 1102, 1104, 1105,
1106, 1108 without a client; most income entries not linked to a client record (and none has a day); hearings without a dosya;
expense dates X-0016, 0034, 0264, 0629, 0651, 0735; clients M-0081 and M-0249 share a name; hearings awaiting a result;
spelling suggestions (Yazım düzeltme); document draft BK-0001-5z (no dosya: keep or withdraw).
Cloud: (1) test that the app reaches the case-law machine with the new token through the narrow firewall, then disable token
version 1 (`kcd-ictihat-anahtari-be`); (2) remove the Editor role of the default compute account (replace by the few roles a
deploy needs, then test a deploy); (3) Data Access audit logs and alerts (small cost: needs the owner's yes); (4) GitHub branch
protection; (5) remove the extra OAuth redirect URI of the old test address in the
Google console (owner).
Product: dark mode, narrow screens and Excel export seen once more; real template read; session-expiry behaviour; templates and
the "ofis girecek" figures (the office); not built by decision: deposit/guarantee calculator, appeal/power-of-attorney/withdrawal/
settlement document kinds (to be named by the owner).
Owner: billing upgrade before the free trial ends (about 22.02.2027); WhatsApp support group; lawyers may review the decided
defaults; switch the case-law machine off when idle.
GitHub (27.11.2026): `main` is the program and the default branch; the old release branch was retired. Publishing
starts only by hand and the workflow is switched off until the owner asks to publish.
