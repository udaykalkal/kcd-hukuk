# KCD Hukuk relay and İçtihat service: security review (read-only, code only)

Scope read: hizmet/aktarici/{aktarici,tabloDeposu,veritabani,yedek,ictihatUyku,sayfaOnbellek}.mjs, resmiOran.mjs (key handling), hizmet/ictihat/ictihat.py (HTTP handler, add/archive/index/download/remove paths), Dockerfile.
NOT done: no live probing, no Google Cloud/IAM/firewall inspection, no review of the browser page code (src/). Statements about the deployed cloud setup come from docs only.
Line numbers: aktarici.mjs unless noted.

## 1. Route table (relay, `/aktarici` = KOK)

"Member" = valid signed `kcd_o` cookie AND still on the EKİP list (checked each request, list cached 60 s). "Admin" = e-mail in KCD_YONETICILER. Unsafe methods also need `Origin == own address` (line 1061).

| Method | Path | Auth | Role | What it can touch |
|---|---|---|---|---|
| GET | /gizlilik, /kurulum.webmanifest, /simge-{180,192,512}.png | none | - | static text/icons |
| GET | /, /index.html | none gets login page; member gets app | member | the whole app HTML; 200 "setup" page if office link missing |
| GET | /aktarici/durum | none | - | `kurulu`, `giris` booleans; for members also connection-file id and own e-mail |
| GET | /aktarici/oturum/giris | none | - | redirect to Google (identity only); stores a `state` |
| GET | /aktarici/oturum/cikis | none | - | clears cookie (GET) |
| GET | /aktarici/giris | cookie | Admin | starts office OAuth (all 3 scopes, offline) |
| GET | /aktarici/geri | state | none/Admin | sign-in callback, or stores the office refresh token (admin only) |
| GET/POST | /aktarici/oran/{anahtar,durum,kontrol} | cookie | Admin | TCMB key, rate proposals |
| GET/PUT/DELETE | /aktarici/anahtar[?kapsam=ofis&id=] | cookie | member (own keys); Admin for kapsam=ofis and provider `diger` | model key store (key never returned, last 4 only) |
| GET/POST | /aktarici/anahtar/modeller, /anahtar/dene | cookie | member | uses own or office key against provider |
| POST | /aktarici/model | cookie | member | spends own or OFFICE model key; streaming option |
| GET | /aktarici/kullanim | cookie | Admin | per-day per-person call/token counts |
| GET | /aktarici/gazete?gun= | cookie | member | fixed host resmigazete.gov.tr |
| GET/POST | /aktarici/ictihat/{ara,karar,durum,kaynaklar,makine,uyan} | cookie | member | case-law VM (search, read, heartbeat, status) |
| POST | /aktarici/ictihat/karar | cookie | member | adds a decision (text, Drive file id or uploaded file) |
| POST | /aktarici/ictihat/makine/ac, /makine/kapat | cookie | member (!) | starts / stops the Compute Engine VM |
| POST | /aktarici/ictihat/{indir,kaldir,guncelle}, /karar/<id>/arsivle | cookie | Admin | load / remove sources, archive a decision |
| POST | /aktarici/belge/kaydet, /belge/klasor | cookie | member | NEW file / folder in a bound writable Drive root |
| GET | /aktarici/belge/{kokler,liste,ara,metin} | cookie | member | read under bound Drive roots |
| GET/POST | /aktarici/db/tablo/{bilgi,yapi,oku,ofis,yaz,duzenle} | cookie | member | whole tab store (all allow-listed workbooks) |
| POST | /aktarici/db/tablo/{kopyala,yedek} | cookie | Admin | copy a workbook in; write backup workbook to a given Drive folder |
| GET/POST | /aktarici/db/{durum,kayit,aktar} | cookie | Admin | Firestore counts, one record, import |
| GET/POST/PATCH/DELETE | /aktarici/takvim, /takvim/v3/calendars/<id>/events[/<ev>] | cookie | member | only calendars listed in TAKVİMLER; write only if YAZMA=VAR; DELETE becomes PATCH cancelled |
| POST | /aktarici/numara | cookie | member | NUMARALAR counter of the connection file |
| any | /aktarici/sheets/v4/spreadsheets/<id>[...] | cookie | member | Google Sheets passthrough, id must be in KCD_TABLOLAR if set |

Everything else: 404 (or 401 first for the sheets path pattern). Unauthenticated reachable beyond health/login: only the static/public rows above plus `/aktarici/durum` (low value).

İçtihat VM (ictihat.py, plain HTTP on 0.0.0.0:8765, Bearer token):
| Method | Path | Auth |
|---|---|---|
| GET | / (info page), /saglik | none |
| OPTIONS | any | none (CORS `*`) |
| GET | /durum, /kaynaklar, /ara, /karar | token |
| POST | /canli, /karar, /karar/<id>/arsivle, /guncelle, /indir, /kaldir | token (no per-user role: the relay is the only role check) |

---
## 2. FINDINGS

### R-01 HIGH: any team member can rewrite the program's own access configuration (KLASÖRLER, TAKVİMLER, EKİP) and widen their own access
- Impact: a normal lawyer can make the relay read and write ANY folder or calendar the office Google account can reach, or add outside Google accounts to the team. The Drive "bound roots", read-only flag (AYH) and calendar YAZMA flag are not a real boundary.
- Where: guard data is read from the connection sheet at lines 817-837 (`koklerAl`, `takvimlerAl`), `ekipOku` 1002-1018; but the same sheet is writable by every member through the Sheets passthrough (1644-1691, only checks the workbook id against KCD_TABLOLAR) and through `/db/tablo/yaz|duzenle` (tabloDeposu.mjs 531-562; `tabloIstegi` 690-724 lets any member write).
- Attack: member sends `PUT /aktarici/sheets/v4/spreadsheets/<connection file>/values/KLASÖRLER!A9:E9?valueInputOption=RAW` with a new row (any Drive folder id, role "müvekkil kökü", YAZMA blank). Within 5 minutes (cache) `/belge/liste?klasor=<id>` and `/belge/metin?id=` read that tree, `/belge/kaydet` writes into it. Note `klasorKokleri` line 195 is fail-OPEN: `yazma` is true unless the cell starts with "Y" (YOK), so a blank/odd value means writable. For TAKVİMLER set YAZMA=VAR. For EKİP add any gmail address, who can then sign in (admins are env-only, so no admin takeover).
- Fix: (1) in the relay deny non-admin writes to the config tabs. In the Sheets proxy, when `tablo === a.baglanti` and the user is not a yönetici, allow only GET (and the `numara` route does its own counter write). Simplest robust form: put the guard rows in a separate workbook that is NOT in KCD_TABLOLAR and is read only server-side, or in `ayar`/env. (2) Same rule in `tabloIstegi` for tabs named KLASÖRLER/TAKVİMLER/EKİP (reject `yaz`/`duzenle` ranges whose tab matches unless `yonetici`). (3) Make `klasorKokleri` fail-closed: `yazma = String(r[yazma]).toLocaleUpperCase("tr-TR").startsWith("V")` (VAR/EVET) like `takvimSatirlari` does.

### R-02 HIGH: ZIP/UDF decompression bomb freezes or kills the single relay instance
- Impact: any signed-in member can take the whole program down for everyone (Cloud Run is one instance, max=1).
- Where: `zipOku` line 215 `inflateRawSync(veri)` with no output cap, reached from `udfMetni` (226) via `/ictihat/karar` with `dosya` (1392-1393 -> `yuklemedenMetin` 893-897) and `metinOku` (930-932).
- Attack: upload a ~25 MB-or-less base64 `.udf` (zip) whose `content.xml` entry deflates to several GB. The call is synchronous and allocates the whole output: event loop blocked, then out-of-memory crash. Also `Buffer.from(g.dosya.icerik, "base64")` of a 30 MB body adds memory.
- Fix: `inflateRawSync(veri, { maxOutputLength: 20_000_000 })` (throws RangeError, already caught -> null); better use async `inflateRaw` via `util.promisify`. Also reject when the central-directory uncompressed size (offset +24) exceeds 20 MB.

### R-03 MEDIUM: Sheets passthrough lets any member run destructive sheet operations; the "never delete" guard does not cover it
- Where: `HEDEFLER` regex line 51 allows `.../values/<range>` (this matches `A1:Z9:clear` i.e. `values/<range>:clear`), `:batchUpdate` and `values:batchUpdate`. `silmeIstegiMi` (162) is called only from `driveIste` (812); the passthrough uses `getir` directly (1655, 1676), Calendar uses `getir` (1616).
- Impact: a member (or a bug in the page) can send `batchUpdate` with `deleteSheet`, `deleteDimension`, `deleteRange`, `deleteProtectedRange`, or `:clear` a whole tab (client records). The DB store refuses exactly these (tabloDeposu.mjs 549-552) but the Sheets path does not. Not a Drive file deletion, so the literal rule holds, but it is the same class of loss (Sheets version history is the only recovery). I found no `deleteDimension`/`deleteSheet`/`batchClear` usage in `src/`, so blocking is free.
- Fix: in the passthrough (before line 1654) when path ends `:batchUpdate`, parse the JSON body and refuse (403 `silme_yasak`) if any request key matches `/^(delete|remove|trim|cut)/i` (deleteSheet, deleteDimension, deleteRange, deleteNamedRange, deleteProtectedRange, deleteConditionalFormatRule, deleteDeveloperMetadata, cutPaste, trimWhitespace); refuse any path matching `/:clear$/i` or `/:batchClear/i`. Also add the same check inside `silmeIstegiMi` so one function covers all.

### R-04 MEDIUM: `silmeIstegiMi` is a thin pattern match, not a guarantee
- Where: lines 162-168.
- Gaps: (a) body test is a regex on raw text: `{"trashed" : true}` is caught but JSON-escaped keys (`"trashed":true`) or `trashed` in a Buffer after the first 4000 bytes, a stream or typed-array body are not; (b) not covered: Drive PATCH that MOVES (`addParents`/`removeParents` query), content overwrite via `PATCH /upload/drive/v3/files/<id>`, permission changes (`POST /files/<id>/permissions`, i.e. sharing), `files.update` with `labels`; (c) false positive for a search containing "emptyTrash" (harmless). Today every body passed to `driveIste` is built by the relay, so there is no known user-reachable bypass; this is defence-in-depth only.
- Fix: invert it to an allow-list in `driveIste`: allow only `GET`, `POST` to `.../files` (create), `POST .../files/<id>/copy`, `POST /upload/drive/v3/files?uploadType=multipart`; reject every other method/path and any `addParents|removeParents|trashed|permissions` in URL or body. Parse JSON bodies instead of regexing.

### R-05 MEDIUM: nothing limits what a member can spend (model keys, VM)
- Where: `/model` 1274-1314; body cap 30 MB (1052); no per-person/day quota (counts only, 1279-1283); `modelCagir` max_tokens 32000, effort default "max" (707); `/ictihat/makine/ac|kapat` 1362-1365 are member-level and the only guard is a global 60 s in-process timer (ictihatUyku.mjs 7, 30-34).
- Impact: any member (or a stolen cookie) can burn the OFFICE model key (`anahtarBul` falls back to `ofis`, 1247) with 30 MB prompts at max effort, in parallel, 24x7; or repeatedly stop the case-law VM while others search, or leave it running (the PLAN says it bills while on).
- Fix: per-person daily limits kept in the relay (count and input size, e.g. prompt <= 400 KB, <= N calls/day, 2 concurrent streams per person), make `makine/kapat` Admin-only (or only allowed when `uyku.durum` is idle), keep `ac` member-level but rate-limited per person, log who pressed it.

### R-06 MEDIUM: no rate limiting or lifetime on OAuth `state`; login CSRF
- Where: `googleaGit` 1070-1076 stores every state in the `durumlar` Map (956) with no expiry or cap; `/geri` 1121-1127 is not tied to the browser that started it.
- Impact: (a) unauthenticated `GET /aktarici/oturum/giris` in a loop grows memory without bound (small, but unauthenticated on a one-instance service); (b) login CSRF: an attacker who is a team member starts a flow, signs in with their own Google account, and gives the victim the callback URL `/aktarici/geri?state=S&code=C`; the victim's browser is then signed in as the attacker (victim types client data into the attacker's session identity in the history log, `kim` fields). Low likelihood, real for an insider.
- Fix: store `{tur, bitis: now+10min}` and cap the Map (drop expired, max ~1000); set a short-lived `HttpOnly; SameSite=Lax` cookie `kcd_s=<state>` at `googleaGit` and require it equals `state` at `/geri`. Optionally add PKCE (`code_challenge`) and `nonce` and verify `id_token.nonce`.

### R-07 MEDIUM: session cookie cannot be revoked; 30-day fixed life; logout is a GET
- Where: `oturumImzala/oturumOku` 258-281, `OTURUM_SURESI` 959, logout 1112-1115.
- Impact: a stolen cookie (malware, shared PC) works for up to 30 days; logout only deletes the browser copy. The only server-side kill is removal from EKİP (checked every request, good) and it fails open when the list cannot be read (994-999). GET logout lets any page log users out (nuisance). No cookie rotation.
- Fix: add a per-session id `s` and a server-side deny-list/`gecerliSurum` per person (a revision number kept in memory or Firestore that logout and "sign out everywhere" bump); shorten to 8-12 h with sliding renewal (re-issue cookie when more than half expired); make logout `POST` with the Origin check; rename cookie `__Host-kcd_o` (needs `Secure`, `Path=/`, no Domain, already true when https).

### R-08 MEDIUM: no security headers
- Where: `yanit` 1041-1045, `sayfaYaniti` (sayfaOnbellek.mjs 26), icons, manifest. Only `cache-control` and content-type are set; `x-content-type-options` only on the NDJSON stream (1287).
- Impact: no CSP (any XSS in the page, e.g. from case-law text or Drive names, gets full power, and the page can talk to any host), no `frame-ancestors`/`X-Frame-Options` (clickjacking; partly softened by SameSite=Lax), no HSTS, no Referrer-Policy (Drive ids appear in some URLs), no Permissions-Policy, no nosniff on JSON responses.
- Fix: one helper adds to every response: `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'` (single inlined page needs 'unsafe-inline' unless nonces/hashes are added later; test it), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains` when `kendi` is https. Do not set CORS headers (none today, which is correct).

### R-09 MEDIUM: calendar write can invite outsiders / set arbitrary event fields
- Where: 1590-1619; body is forwarded raw (`govde`, 1612-1614) and `u.search` is forwarded unchanged.
- Impact: a member can create/patch events with `attendees` of any external address and `sendUpdates=all` in the query, so Google mails invitations/updates from the office account (phishing or spam from the firm's identity); also `conferenceDataVersion`, `guestsCanModify`, etc.
- Fix: allow-list query keys (`timeMin,timeMax,singleEvents,orderBy,maxResults,pageToken,fields,showDeleted`) and force `sendUpdates=none`; parse the body and allow only `summary,description,location,start,end,reminders,colorId,status,extendedProperties`; reject `attendees`, `conferenceData`, `source`, `organizer`.

### R-10 MEDIUM: secrets and tokens at rest and in logs
- (a) ictihat.py line 1477 prints the access token to stdout (the Dockerfile comment says the same: "visible in the log"); on the VM it lands in journald. Fix: print only a hint or "token in ayar.json".
- (b) `ayar.json`/`jeton.json`/`anahtarlar.json` are written with `writeFileSync` then `chmod 0600` (374-378, 434): brief window with default umask. Python `token_al` 802-804 same. Fix: `writeFileSync(path, data, {mode:0o600})` / `os.open(..., 0o600)`.
- (c) All model keys of all people live in ONE JSON blob in one Secret Manager secret, plaintext inside (Google encrypts at rest, but anyone with `secretmanager.versions.access` reads every key). Read-modify-write without a lock (`yaz` 452-456) can lose a key when two people save at once; the code also DESTROYS old secret versions (409-412) so a mistaken write has no undo. Fix: serialise writes with the existing `kilitli`, keep the previous version for 24 h, and restrict the IAM binding to the one service account.
- (d) The office refresh token has the full `drive`, `spreadsheets`, `calendar.events` scopes (43-47); the delete rule is therefore only code deep. Consider `drive.file` is impossible for existing files, so keep the guard allow-list (R-04) and limit who can deploy.
- (e) The key is shown to the owner of that key as `son4` only: OK.

### R-11 MEDIUM: office OAuth consent is not tied to the intended Google account
- Where: `/geri` ofis branch 1140-1145: any account the admin signs in with becomes "the office"; scopes do not include `openid email`, so the account is never checked.
- Impact: an admin who consents with a personal Google account silently connects that personal Drive/Sheets/Calendar; the program also loses the office link. Fix: add `openid email` to the ofis scope, read the id_token e-mail and compare with an env `KCD_OFIS_HESABI`; refuse otherwise.

### R-12 LOW: custom-model provider (`diger`) SSRF protections are string-based
- Where: `tabanGecerli` 539-550 (admin only, good). It blocks IP literals and `.internal/.local`, but a public name that resolves to 10.x/169.254.x (for example `10.132.0.2.nip.io`) passes; `fetch` follows redirects and nothing pins the resolved IP.
- Impact: an admin (or an attacker with an admin cookie) can make the relay send requests with `Authorization: Bearer <key>` to internal HTTPS services and read model names back (`modelListesi` returns `data[].id`). The metadata server is http-only and needs a header, so it is not reachable this way.
- Fix: resolve the host with `dns.lookup` before use and refuse private/link-local/loopback results, pass `redirect: "error"` in `uyumluCagir`, `uyumluAkis`, `modelListesi`, and re-check on every call (DNS rebinding).

### R-13 LOW: İçtihat VM handler: unbounded body and a few unhandled errors
- ictihat.py 1365-1367: `Content-Length` is trusted: huge/negative value makes `rfile.read(n)` allocate or hang one thread (needs the token). 1349-1353: `int(q.get("yil_bas"))` raises on non-numbers (returns a dropped connection, traceback in stderr). `hmac.compare_digest(str,str)` raises TypeError on a non-ASCII `Authorization` header (1313). Plain HTTP and `0.0.0.0` bind with CORS `*` (1302): token travels unencrypted inside the VPC; safe only while the firewall keeps 8765 internal (docs say it does).
- Fix: `n = min(max(int(...),0), 5_000_000)`, reject otherwise with 413; wrap parameter parsing in try/except -> 400; compare `h[7:].encode()` with `token.encode()`; drop `Access-Control-Allow-Origin: *` (the relay is not a browser); bind to the VM's internal IP, not 0.0.0.0, when possible.

### R-14 LOW: İçtihat `kim` and some fields are client-controlled on admin routes; archive trust
- Relay forwards the raw browser body for `/karar/<id>/arsivle`, `/indir`, `/kaldir`, `/guncelle` (1376, 1399): `kim` in `arsivle` can be forged by an admin (audit trail). On `/karar` POST the relay overwrites `kim` with the session e-mail (1397): good. Fix: for arsivle build the body `{kim: kisi}` in the relay.
- `/kaldir` (ictihat.py 1396-1407) deletes package files and index folders on the VM (`os.remove`, `rmtree`) and `indir` removes downloaded parquet (670). It is admin-only and whitelisted by source name (no traversal), but it is a delete path in a codebase whose rule is "no deletion"; confirm that the owner accepts it for the VM (the data re-downloads). Also downloads from Hugging Face have no hash check (supply chain, parquet parsed by pyarrow): pin a revision/commit in `TABAN` and verify sizes.

### R-15 LOW: unbounded or slow work from authenticated users
- `/belge/ara` 1512-1524: up to 60 results x (up to 16 Drive calls each, all in `Promise.all`) per request: call amplification and Drive API quota burn; `ust` Map (808, 1508) grows with every Drive item ever listed (no cap) and its parent info is never refreshed, so a file moved out of a bound root stays "inside" until restart.
- `/gazete` caps its cache (1333) and its fetch (20 s): fine.
- `kullanim`, `durumlar`, `ust`, `yolda` Maps unbounded (see R-06).
- Most upstream `getir` calls (Drive, Sheets passthrough, Secret Manager) have no timeout (only models and TCMB do): a hung Google connection holds a handler. Fix: `AbortSignal.timeout(30_000)` inside `driveIste` and the passthrough; cap `ust` at ~20k entries with TTL 10 min; limit `/belge/ara` to 10 parallel parent walks.
- No global rate limit anywhere (login, model, search, Drive). Add a tiny per-IP + per-person token bucket (e.g. 120 req/min) in `isle`.

### R-16 LOW: Drive search/folder and backup folder inputs
- `/belge/ara` (1515) and all `q=` strings use `tirnak()` (escapes `\` and `'`) and ids are regex-validated: no `q=` injection found. `tirnak` does not strip newlines, which Drive ignores.
- `/db/tablo/yedek` (tabloDeposu.mjs 718-720, yedek.mjs 96, 131): the backup folder id is any id the admin sends (regex only), not checked against the bound roots, so an admin session can write a backup workbook into any folder. Fix: require `kokuBul(klasor)` with `yazma` true (the relay already has this function).

### R-17 LOW: audit logging is almost absent
- Only model failures are logged (590, 596, 666, 676, without keys: good). Not logged: sign-in success/failure, denied e-mail, 403/401 bursts, admin actions (key store changes, VM start/stop, import, source removal, backup), Drive writes. Firestore keeps a history line for tab writes (who/what: good).
- Fix: one `olay(tur, kisi, ayrinti)` function printing a JSON line to stdout (Cloud Logging) for: login ok/denied (e-mail, no code), logout, every admin route, VM ac/kapat, key add/delete (id and provider only), `kaydet`/`klasor` (folder id, name length), 403s. Never log bodies, keys or the `code`.

### R-18 INFO: login flow facts worth knowing
- `id_token` is decoded without signature check (1131) and `iss`/`exp` are not checked. This is acceptable ONLY because it comes straight from Google's token endpoint over TLS in the code exchange; keep it that way, never accept an id_token from the browser. `aud` and `email_verified` are checked; allow-list check is on the e-mail (case-folded). `hd` is not used (fine, EKİP is the gate).
- Redirect URI comes from KCD_ADRES, not from the Host header (good); `Secure` flag depends on KCD_ADRES being https (1064): make it mandatory in production (fail startup if `KCD_ADRES` set and not https).
- The extra deneme redirect URI on the OAuth client is still open per PLAN: remove it.

---
## 3. VERIFIED OK (looked at and found sound)
- Every data route sits behind a session check (`kisi`) before any work: oran, anahtar/model/kullanim, gazete, ictihat, belge, db/tablo, db/*, takvim, numara, sheets passthrough. Unauthenticated surface = static pages/icons/manifest, `/durum`, login redirects.
- Session cookie: HMAC-SHA256 over the payload, `timingSafeEqual`, payload carries expiry, `HttpOnly`, `SameSite=Lax`, `Secure` on https, no cookie value reflected anywhere; secret random 32 bytes (or env). Fresh cookie at login, no pre-login session (no fixation).
- Removed team members are cut off within a minute (`ekiptenCikmis` on every request).
- CSRF: non-GET requests require `Origin` exactly equal to the app address (1061, 250-253); no CORS headers are emitted, so other sites cannot read responses; GETs do not change state (VM start/stop need POST).
- Yönetici-only routes are enforced on the server (`yoneticiMi`) for oran, kullanim, ofis keys, `diger` provider, db/aktar|durum|kayit, kopyala, yedek, ictihat indir/kaldir/guncelle/arsivle, office OAuth. The role list is env-only: a member cannot edit it.
- Key store: key returned to the browser only as `son4`; key references are `kendi:<id>` (own) or `ofis:<id>`, so nobody can name another person's key; PUT builds the record field by field (no mass assignment); id/limits/regex on every field; key stored lowercase-owner; max 8 per owner.
- Drive: all `q=` strings use `tirnak` and validated ids; new files only (no overwrite), `mime` regex-checked before it enters a multipart header, file names stripped of `/ \ control chars`; folder reads/writes go through `kokuBul` (walks up to 16 parents) and the `yazma` flag; the relay refuses DELETE/trash URLs/`"trashed":true` before sending (apart from R-04 gaps). Calendar DELETE is turned into reversible `cancelled`. No code path calls Drive delete; `copeAt` not present in the relay.
- SSRF: the only caller-influenced outbound targets are the whitelisted Sheets path (`hedefAdres` blocks `..` and non-matching paths, host fixed), Calendar (id must be listed), the fixed gazette host (date regex), and the admin-only `diger` provider (see R-12). No request is made to a URL taken from a request body otherwise. Path traversal on the İçtihat proxy is blocked by exact whitelists plus WHATWG URL normalisation of `..`/`%2e%2e`.
- Header/response splitting: no user value reaches a response header or `location`.
- JSON parsing: every `JSON.parse` is inside try/catch; unexpected types are checked before use. Body cap 30 MB on all routes through `govdeOku`.
- Errors: handler is wrapped (`isle(...).catch` 1694-1699); responses carry only short codes (`kod`), never stack traces or upstream text; process does not die on a rejected promise from handlers.
- Tab store: delete/remove/trash request kinds refused (`silme_yasak`), unknown kinds refused, environment `canli` closed unless configured, workbook id regex and allow-list, daily write ceiling, optimistic locking, history line per write, no delete in the database door.
- Backup workbook: creates new dated workbook, never overwrites a filled tab, marker written last, folder id regex-validated (but see R-16).
- Model calls: streaming has idle, first-text and total deadlines and aborts on client close; non-stream path has a deadline; model/effort values are clamped to allowed sets; provider error text is not echoed.
- İçtihat service: token compare uses `hmac.compare_digest`; SQL uses bound parameters everywhere seen (`karar_getir`, `_ofis_*`, `_ara_fts`; the only f-string SQL joins fixed fragments); `mahkeme` is regex-escaped before the tantivy regex; source names are whitelisted before touching file paths; access log is silenced so queries do not reach logs; archive keeps rows (nothing deleted for decisions); relay never exposes the VM address or token to the browser.

## 4. Counts
CRITICAL 0, HIGH 2 (R-01, R-02), MEDIUM 9 (R-03 to R-11), LOW 5 (R-12 to R-17 grouped: R-12, R-13, R-14, R-15, R-16, R-17 = 6), INFO 1 (R-18).
Corrected tally: CRITICAL 0 / HIGH 2 / MEDIUM 9 / LOW 6 / INFO 1.
