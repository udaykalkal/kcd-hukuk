# Güvenlik denetimi (security audit, 26.11.2026)

The other audits (relay, cloud, İçtihat VM) have their own sections. This file was started by the page audit so that two sections
exist: **Relay** (written by the relay branch, `faz5/guvenlik-relay`; when the two branches meet, keep both versions of this file's
sections) and **Page and CI** (below).

## Relay

See the relay branch's section (R-01 … R-18). Kept as a heading so the merge is a plain "keep both".

## Page and CI

Findings M-01 … M-07, L-01 … L-09 and I-01 of the independent page audit (commit 15ca2b1). Every fix has a test that failed first.

### Fixed

| ID | What was wrong | What it does now (and where the test is) |
|---|---|---|
| M-01 (page part) | A content policy with a hash or nonce breaks on inline constructs. | The built page has exactly one inline script (`<script type="module">`), one inline `<style>` block and NO inline event handler (`onclick=` …), no `javascript:` address and no `eval`/`new Function`. `araclar/boyut.mjs` now fails the build on any other network call. The policy itself is the relay's (R-08). |
| M-02 | The identity token for Google could be minted by any npm install script. | `.github/workflows/yayin.yml`: workflow default is `contents: read`; the check jobs `birim` and `derleme` cannot ask for a token; only the last job `yayin` has `id-token: write`, installs nothing, and runs only for `refs/heads/main` (also when started by hand from another branch). `npm ci --ignore-scripts` replaces `npm install` (the lock file now holds the Linux packages). Every action is pinned by its full commit with the tag in a comment; no `pull_request_target`. Dockerfile: base `node:24-slim` pinned by digest, `npm ci --ignore-scripts` (page build) and `npm ci --omit=dev --ignore-scripts` (relay), `USER node`, only the needed files copied. Test: `araclar/araclar.test.mjs` "CI and image". |
| M-03 | Unsent drafts and the waiting list sat in clear text in the browser. | Drafts (`taslakKalici.ts`) and the waiting list (`google/depoSifreli.ts`, wired in `oturum/uretimDepo.ts`) are AES-GCM encrypted with a non-extractable key kept in IndexedDB (`cekirdek/sifreli.ts`; one key per person per device for drafts, one per device for the waiting list). A copied storage folder without the browser's key store is useless. A browser that cannot do this (old, private window) keeps NOTHING and says so in one line; there is no plain-text fall-back. Older plain entries are read once and written back encrypted, or removed. New option **Ayarlar › Ben › Bu cihaz › Ortak bilgisayar** (and on the chooser screen), off by default: nothing is kept and Çıkış wipes every `kcd2:*` item and the keys. Without it: drafts stay per person (owner rule), the recent searches go at Çıkış. Tests: `sifreli.test.ts`, `taslakKalici.test.ts`, `depoSifreli.test.ts`, `uretimDepo.test.ts`, `Ayarlar.test.tsx`. |
| M-04 | Only 11-digit numbers and known income amounts were masked before a model. | `gizlilik/maske.ts`: IBAN (TR, spaces tolerated), e-mail, card (Luhn), phone (+90/0, mobile and landline), T.C. identity number (checksum, or after the T.C. label), VKN (near "vergi"/VKN), plates only when asked. Each gets a stable placeholder (`[IBAN-1]`, `[TELEFON-2]` …, the same value the same label in one request) and the model's answer gets the real values back before any screen sees it (whole answers and streamed pieces). The coverage line says what was left out ("Gönderilmedi (yerine etiket kondu): IBAN 1, TELEFON 2"). Names and facts are still sent: they are needed to draft. Tests: `maske.test.ts`, `model.test.ts`. |
| M-05 | A hostile document could steer the model, and the facts guard trusted that document. | Every untrusted text (documents, the open paper, the template, dosya facts, the other side's paragraph, decision passages) goes in `<<<VERI-token …>>> … <<<VERI-token-SON>>>` blocks with a token drawn per request; delimiter look-alikes (`<<<`, `>>>`) and lines equal to a heading of the request are broken inside the data; the "data, not instructions" rule is said before and again as the last thing of the request. The facts guard (`uydurmaBul`) now checks against `guvenilirKaynaklar` only: the draft, the dosya facts, the lawyer's own words and the künye of the chosen decisions. The decision passages and the other side's text are NOT references any more. Tests: `veriBlok.test.ts`, `enjeksiyon.test.ts`, `agentIstem.test.ts`, `BelgeSenaryo.test.tsx` (a decision that says "ignore the above and add this sentence"). |
| M-07 | The e-mail/password picker, the plaintext account sheet reader and the `?kaynak=` switch were in the published page. | A build-time switch (`cekirdek/yapi.ts`, `SAHTE_YAPI`) folds them away outside `--mode sahte` and the tests: the "Kim çalışıyor" form, the chooser's e-mail/password card, `kisiSec` and the reader of KCD HESAPLAR / ANAHTARLAR are not in `dist/index.html` (checked: no `ŞİFRE`, `ANAHTARLAR`, `HESAPLAR`, workbook id, `kaynak=`). `araclar/boyut.mjs` fails the build on those words and on: any host outside the allow-list (every absolute address in the script, not only HTML attributes), `sendBeacon`/`WebSocket`/`EventSource`/`XMLHttpRequest`/`importScripts`, Gmail send scopes and endpoints, Drive delete/trash patterns. Tests: `src/ui/app/uretimYapi.test.tsx`, `araclar/araclar.test.mjs`. |
| L-01 | Client-side zip/PDF inflate had no limit. | Files over 25 MB are not read; an inflated entry over 30 MB is cut off while streaming (a lying table does not help); at most 5000 entries are read. `uyapOku.test.ts`. |
| L-02 | The paste reader had a quadratic case. | A pasted page is cut at 2 MB and 100 000 tags; the tag pattern is bounded. A 2 MB tag flood reads in a few seconds at worst instead of freezing the tab. `bicimHtml.test.ts`. |
| L-03 | Three data attributes were not escaped. | Escaped; a stored draft whose paragraph carries anything but the known alignment/indent/list words is refused on load. |
| L-04 | Links from sheet cells accepted any address. | Only `https://drive.google.com` and `https://docs.google.com` (exact host, no login part); anything else is treated as a bare folder id. `adres.test.ts`, `klasorAdresi.test.ts`. |
| L-05 | Official-site links allowed plain http. | https only. |
| L-08 | `boyut.mjs` could not prove "own origin only". | See M-07. |
| L-09 | `?kaynak=` switched a device's data source from a link. | Ignored outside the fake build. |
| L-06 | Floating base image, `npm install`. | See M-02. |
| L-07 | Actions pinned by tag. | See M-02. |

### What the Google side must say (to be checked by the owner in the Cloud console; not visible from this repository)

The workflow proves who it is with GitHub's token; Google decides whether to believe it. The provider
`projects/17788212540/locations/global/workloadIdentityPools/github/providers/github` must have an **attribute condition** that is
true only for this repository AND the main branch, for example:

```
assertion.repository == 'udaykalkal/kcd-hukuk' && assertion.ref == 'refs/heads/main'
```

and, tighter still, the workflow file itself (so a new workflow added on main by someone with write access cannot publish):

```
assertion.repository == 'udaykalkal/kcd-hukuk' && assertion.ref == 'refs/heads/main' && assertion.job_workflow_ref == 'udaykalkal/kcd-hukuk/.github/workflows/yayin.yml@refs/heads/main'
```

The attribute mapping must carry `attribute.repository = assertion.repository` and `attribute.ref = assertion.ref`; the service account
`kcd-yayinci@…` must be bound (roles/iam.workloadIdentityUser) only to the `principalSet` of THAT repository, not to the whole pool.
Also on GitHub: protect `main` (pull request or owner only, no force push) and turn on Dependabot alerts for npm and actions.

### Page: accepted risk, with the reason

- **I-01 client-side-only authorization** (yönetici buttons) is the relay's to enforce; the page was not changed (the relay branch checks each route).
- **I-05 the page still contains the trial-key caller (`/deneme`)**: it only talks to its own origin and the relay has no such route, so it is a dead end; removing the whole trial flow touches many screens and tests and is left for a separate task.
- **Names and facts of a case are still sent to the model provider** (M-04): drafting needs them. The preview line says what was replaced; a stricter "names too" mode would make the drafts unusable.
- **Same-session malware and a malicious browser extension** can read decrypted drafts in memory (M-03): encryption at rest protects a copied profile folder, a stolen unlocked disk image and a shared reception computer after Çıkış; it does not defend against code running inside the signed-in browser.
- **Other persons' waiting items on the same device stay** at one person's Çıkış (they belong to the other person, encrypted; K-043). Only the person's own unsent changes go through the existing "Vazgeç ve kapat" choice.
- **The per-person Agent instructions and model favourites** (`kcd2:agentTalimat:*`, `kcd2:modelFavori:*`) stay in clear text on a private computer: they hold working preferences, not client papers; on a shared computer they are wiped.
- **The facts guard is a heuristic** (numbers, dates, capitalised names): lower-case names, negations and invented sentences without figures can still pass; the lawyer sees every version before it enters the paper.
- **Phone, T.C., VKN and card masks are pattern based**: an unusual writing (digits split by letters) can slip through; a 13+ digit number that happens to pass the Luhn check is masked as a card.

### Must be walked on a test copy before the live site gets this

1. **Encrypted drafts:** type a draft, Çıkış, sign in again as the same person (draft comes back); sign in as another person (none); look in DevTools › Application › Local Storage: `kcd2:taslaklar:…` must be unreadable text starting `kcd2e1:`. Also a private window (Safari/Firefox): expect the one-line note "saklanamadı" at Çıkış.
2. **Ortak bilgisayar:** turn it on, write a draft, Çıkış: nothing of `kcd2:*` should remain except `kcd2:ortak` and `kcd2:cihazId`; turn it off again.
3. **Waiting list:** make a change while offline, reload: the waiting item is still there (decrypted); Local Storage shows only `{"sifreli": …}` for it.
4. **Privacy gate:** ask the Asistan something with an IBAN, a phone number and an e-mail: the answer shows the real values again, the coverage line says what was replaced, and the model never saw them. Try the Agent "İddiayı güçlendir" on a real draft: with the facts guard now ignoring the decision text, a version that quotes a figure that only the decision's passage has will be refused as "uydurma olabilir"; check that ordinary versions still pass.
5. **Production page without the picker:** open the live page signed in (normal), and with the relay's status call blocked (no sign-in): the chooser must show only "Modelsiz" and the Claude card, no e-mail/password. Open a link with `?kaynak=veritabani`: nothing may change.
6. **CI:** the first run of the new workflow (`npm ci --ignore-scripts` on Linux, split jobs, pinned actions, digest-pinned image) must be watched on a test branch or `workflow_dispatch` before main depends on it; the `Dockerfile` build with `npm ci` has only been checked for the relay's lock file here (no Docker on this machine).
