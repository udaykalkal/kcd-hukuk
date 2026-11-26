# Güvenlik denetimi (security audit, 26.11.2026)

The other audits (cloud, page, İçtihat VM) append their own sections below the relay's. Relay findings are R-01 to R-18 of the
independent review. Every fix has a test that failed first: `hizmet/aktarici/koruma.test.mjs` (pure checks), `hizmet/aktarici/guvenlik.test.mjs`
(the relay end to end, fake Google, fake clocks), `hizmet/ictihat/test_guvenlik.py` (İçtihat VM, run from that folder: `python3 -m unittest test_guvenlik`).
The checks themselves live in `hizmet/aktarici/koruma.mjs`.

## Relay: fixed

| ID | What was wrong | What it does now |
|---|---|---|
| R-01 HIGH | Any team member could rewrite KLASÖRLER, TAKVİMLER and EKİP (Sheets passthrough and `/db/tablo/yaz`), widening their own access. KLASÖRLER was open by default. | The connection file's tabs are written only as follows: AYARLAR by everybody; EKİP by a yönetici; KLASÖRLER by a yönetici and only the template-folder row (one row, id/name/write cells, or a whole row of role "uygulama şablonları", every value checked: a Drive id, VAR or empty); TAKVİMLER and every other tab by nobody. Structure changes (batchUpdate) on the connection file are the yönetici's. Same rule on `/db/tablo/yaz` and `/db/tablo/duzenle`. A blank or unreadable YAZMA cell means read only (fail closed). |
| R-02 HIGH | A zip bomb in an uploaded UDF could freeze or kill the one instance. | Inflating stops at 20 MB whatever the header says; at most 1000 entries and 50 MB declared in all; names with `..`, a leading `/`, a backslash or NUL refuse the whole archive; the base64 size is judged before decoding. Tested with a real 80 MB-in-80 KB bomb. |
| R-03 MEDIUM | The "never delete" guard did not cover the Sheets passthrough (deleteSheet, deleteDimension, `:clear`...). | Any `delete*`, `remove*`, `trim*`, `cut*` request in a batchUpdate, `:clear`, `:batchClear` and the DELETE method are refused (403 `silme_yasak`) in every workbook. The page does not use any of them. |
| R-04 MEDIUM | The Drive guard was a regex on the body. | Every request to Drive is checked against an allow-list of the exact shapes the program uses (read details, list, export, download, create a folder or file with exactly one parent, copy into the reading cache, upload a NEW file, read the connection file's tabs); query keys and body keys are allow-listed, so no move, share, overwrite or `trashed` can pass in any spelling. |
| R-05 MEDIUM | Nothing limited what a person could spend. | Per person: 8 model calls a minute, 300 a day, question up to 400 KB, 2 at the same time (6 in all); a member's effort is capped at `xhigh` (a yönetici may use `max`); a key test counts too. `makine/kapat` is the yönetici's; `makine/ac` is 3 presses per 10 minutes per person. All constants are in `KOTA` (koruma.mjs). The clock is injectable in tests. |
| R-06 MEDIUM | OAuth state had no expiry or cap and was not tied to the browser (login CSRF). | The state is signed, good for 10 minutes and once, at most 1000 wait at the same time, and it is tied to the browser by an HttpOnly `kcd_s` cookie. |
| R-07 MEDIUM | A session lived 30 days, could not be ended on the server, and logout was a GET. | 12 hours at most from sign-in, 2 hours without a request (renewed by use, at most every 5 minutes, never past the 12 hours). Each session has its own id: sign-out (now a POST from the page) ends it on the server. `POST /aktarici/oturum/hepsini-kapat` ends all of one's own sessions; `POST /aktarici/oturum/iptal` (yönetici) ends a person's at once; a person removed from EKİP loses every old cookie for good. The ban list is in memory and `veri/oturum-iptal.json`; `KCD_OTURUM_ONCESI` (ms) ends every session issued before that moment. GET on the sign-out address only shows a button. |
| R-08 + C-03 MEDIUM | No security headers. | Every response (page, JSON, errors, redirects, streams, icons) carries a content security policy, HSTS, nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP and CORP same-origin, and `cache-control: no-store` unless a route says otherwise. See "Deliberate differences" below for the script rule. |
| R-09 MEDIUM | Calendar writes could invite outsiders. | `sendUpdates=none` always; only the query keys the page uses; only the event fields the page writes (no conference, organizer, source, attachments, recurrence); attendees are kept only when on the team, a bound calendar, a yönetici, or in a domain listed in `KCD_OFIS_ALANLARI`. |
| R-10 MEDIUM | Token in logs; files briefly readable; key store race. | The İçtihat access token is never printed (start-up message, comment, page text, README); the key files are created with mode 0600; key store changes run one at a time (two people saving at once no longer lose a key). A browser still gets only the last four characters of a key. |
| R-11 MEDIUM | Any Google account could become "the office". | The office approval asks for the account's identity and, when `KCD_OFIS_HESABI` (or `ofisHesabi` in settings) is set, stores the approval only if the account is that one. |
| R-12 LOW | The "other provider" address check was string-based. | The name is resolved when saved and again before every call, and every address must be public (not 10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, 100.64/10, ::1, fc00::/7, fe80::/10, mapped IPv4, ...); a name that does not resolve is refused; redirects are never followed (all providers). |
| R-13 LOW | İçtihat VM: unbounded body, parse errors, non-ASCII header. | Body up to 5 MB (413), bad lengths and years answer 400, bytes compare, no CORS headers. (`hizmet/ictihat/test_guvenlik.py`) |
| R-14 LOW | A yönetici could forge `kim` on archive. | The relay sends `{kim: session e-mail}` itself. |
| R-15 LOW | No time limit on Google calls; parent cache unbounded. | 30 s limit on Drive, Sheets passthrough, team list and batchGet calls; the parent cache holds 20 000 entries for 10 minutes at most. |
| R-16 LOW | A backup could be written into any folder id. | The folder must be a KLASÖRLER row of role "yedekler" that is writable. |
| R-17 LOW | Almost no audit log. | One JSON line per sign-in, refused sign-in, sign-out, session ban, quota refusal, VM open/close, key change, İçtihat admin action, office approval refused. Never a code, key, body or text. |
| R-18 INFO | `KCD_ADRES` could be http in production. | The relay does not start when `KCD_ADRES` is set and is not https (a local http://localhost address is fine). |

## Deliberate differences from the brief

- **Script rule uses hashes, not a per-response nonce.** The page's inline script is allowed by its SHA-256 hash (computed once per page version).
  Same protection (only this exact script runs, no `'unsafe-inline'`, no `eval`), but the compressed copy and the 304 answers keep
  working. A nonce changes every response, which would force a fresh 2 MB compression per visit and break the browser's cached copy
  (a cached page would carry an old nonce and be blocked). The test `R-08: derlenmiş sayfa ...` loads the built `dist/index.html`
  through the relay and checks every inline script is covered, and that there is no external script, inline handler or external resource tag.
  `style-src` keeps `'unsafe-inline'` because the page's React code sets `style` attributes and the build puts its CSS in `<style>` tags; a style cannot run code.
  Walked in a real browser: the page loads and runs under the policy (no violation in the console).
- **Question size is 400 KB, effort cap for members is `xhigh`, not `high`.** Decisions of up to 300 000 characters can be pasted together; the owner's rule
  "highest effort for legal work" is kept for the yönetici and one step below for members. Both numbers are constants in `KOTA`.

## Relay: accepted risk, with the reason

- **Cookie name stays `kcd_o`** (not `__Host-kcd_o`): the prefix needs `Secure`, which breaks the plain-http local development copy; the cookie is `HttpOnly; SameSite=Lax`, `Secure` on https, with a fixed 12 hour life now.
- **AYARLAR is writable by every member** (the office settings the page edits). Nothing the relay trusts is read from that tab. A member can still change a setting for everybody (Sheets version history is the undo).
- **A yönetici can still restructure the connection file** (batchUpdate) and write EKİP freely: the yönetici is the trust boundary.
- **DNS rebinding between the check and the connection** is narrowed (checked before every call) but not removed: pinning the resolved address needs a custom HTTP agent or a new dependency, and the key is the owner's own to an owner-typed address.
- **Ban list is lost when a host wipes its disk at a restart** (Cloud Run): cookies live 12 hours at most and a removed team member is cut by the EKİP check on every request. Set `KCD_OTURUM_ONCESI` to the time of an incident to end everything issued before it.
- **Model keys of all people sit in one Secret Manager secret** (R-10c): Google encrypts it at rest; the IAM binding must stay limited to the service account (cloud audit). Old versions are still destroyed on write (a mistaken write has no undo); changing that is a Cloud setting, not code.
- **The office refresh token keeps the full drive/sheets/calendar scopes** (R-10d): `drive.file` cannot reach existing files. The no-delete rule is code deep: the allow-list of R-04 is the guard, so who may deploy matters.
- **R-14 `/kaldir` and `/indir` on the İçtihat VM delete package files there** (admin only, whitelisted source names, the data re-downloads): left as it is, to be confirmed by the owner. No hash check of downloads (needs a pinned revision, not a code fix).
- **R-15 per-IP rate limit and `/belge/ara` call fan-out** are not added (needs a new design; the per-person model quota covers the expensive path).
- **R-13 İçtihat VM still listens on plain HTTP on 0.0.0.0:8765**: safe only while the firewall keeps the port internal (cloud audit); not changed here.
- **R-18 OAuth client:** the extra test redirect URI is a Google Cloud setting, removed by the owner, not by code.
- **Without `KCD_OFIS_HESABI` the office approval is stored as before** (so the live site cannot be locked out); the relay logs `ofis_hesabi_tanimsiz`. Set it to the office's Google address to enforce R-11.

## Must be walked on a test copy before the live site gets this

1. **Sign in, work for two hours, sign out** (sessions are now 12 h / 2 h, sign-out is a POST): sign out from Ayarlar › Ben, then from the "Başka hesapla giriş yap" link on the waiting page.
2. **The whole page under the policy** (a real browser, desktop and phone): open every screen once; look at the console for "Refused to ..." lines. Done for the start page only so far.
3. **Template folder (Ayarlar › Takvim ve Drive)** as a yönetici, and the team screen (Ayarlar › Yönetim) as a yönetici AND as a member: a member's EKİP edit is now refused by the relay.
4. **Lawyers' longest model question** (a 300 000-character decision plus a draft) is under 400 KB; a 429 shows the page's "limit" message, a 413 shows its generic "unreachable" message (the page does not name `istem_buyuk`/`kota_*` yet).
5. Ayarlar settings still save for a member (AYARLAR), and the nightly backup folder is the bound "yedekler" row.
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
