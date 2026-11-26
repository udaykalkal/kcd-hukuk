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
