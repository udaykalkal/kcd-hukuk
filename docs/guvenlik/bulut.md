# KCD Hukuk – Cloud security audit (read-only), 26.11.2026
Project kcd-hukuk-515707, europe-west1. Only read-only gcloud commands and 18 requests to the live site were used. Nothing was changed. Secret values are masked.
Caveat: the `gcloud compute instances describe` output printed the VM metadata value `ictihat-anahtar` (see C-01) into this audit session. It is not repeated here.

## Counts: CRITICAL 0, HIGH 0, MEDIUM 4, LOW 9, INFO 6

## FINDINGS

### MEDIUM
**C-01 MEDIUM – Case-law service token sits in plain text in VM metadata.**
Impact: anyone with `compute.instances.get` on the project, or any process on the VM, can read the token that protects the case-law service. It is also a second copy next to Secret Manager `kcd-ictihat-anahtari-be`. It appeared in this audit's output, so treat it as exposed.
Evidence: `gcloud compute instances describe kcd-ictihat ... --format=yaml` shows metadata keys `ictihat-anahtar` (value `Izuf…[masked]`), `ictihat-py`, `startup-script`. The startup script writes it with `al ictihat-anahtar` into `/var/lib/ictihat/ayar.json` (mode 600).
Fix: (1) Generate a new token. Add it as a new version of Secret Manager `kcd-ictihat-anahtari-be` (console: Secret Manager, the secret, New version) and set it on the VM. (2) Make the VM read the token from Secret Manager, or accept metadata as the lesser exposure. (3) Disable the old secret version. (4) Redeploy Cloud Run so `latest` is picked up. Rotating at least once is advised.

**C-02 MEDIUM – Default compute service account has roles/editor.**
Impact: the Cloud Build and Cloud Run builder identity can change almost anything in the project. If a build step is hijacked, the whole project is open.
Evidence: project IAM: `serviceAccount:17788212540-compute@developer.gserviceaccount.com` has `roles/editor` and `roles/run.builder`. It has only a SYSTEM_MANAGED key, so no leaked user key. The VM does not use it (VM has no service account).
Fix (after confirming a deploy still works on a test branch): `gcloud projects remove-iam-policy-binding kcd-hukuk-515707 --member=serviceAccount:17788212540-compute@developer.gserviceaccount.com --role=roles/editor`. If a build then fails, grant only the missing roles, for example `roles/logging.logWriter`, `roles/artifactregistry.writer`, `roles/storage.objectViewer`.

**C-03 MEDIUM – Live site sends no security headers.**
Impact: the page can be framed by another site (clickjacking). There is no CSP to limit script injection, no `nosniff`, no Referrer-Policy and no Permissions-Policy. HSTS is missing, but `.run.app` is on the browser HSTS preload list, which lowers that risk.
Evidence: `curl -s -D- https://kcd-hukuk-17788212540.europe-west1.run.app/` returned only `content-type`, `cache-control: no-store`, `date`, `server: Google Frontend`. The 2496-byte HTML has no CSP meta tag. `grep` of `hizmet/aktarici/aktarici.mjs` finds `x-content-type-options` only on one streaming route.
Fix: add one response-header function in the relay for all responses: `x-content-type-options: nosniff`, `x-frame-options: DENY` with `content-security-policy: frame-ancestors 'none'`, `referrer-policy: no-referrer`, `permissions-policy: camera=(), microphone=(), geolocation=()`, `strict-transport-security: max-age=31536000; includeSubDomains`. Add a full CSP (scripts, connect-src to accounts.google.com and own origin) after testing, because the page is one inlined HTML.

**C-04 MEDIUM – No Data Access audit logs and no alert policies.**
Impact: reads of secrets, Firestore and IAM-sensitive calls are not logged, so a leak could not be investigated. Nobody is alerted about unusual activity.
Evidence: project IAM policy has no `auditConfigs`. `gcloud logging buckets list`: `_Default` 30 days, `_Required` 400 days locked. `gcloud monitoring policies list` returned nothing. A budget exists (see I-04).
Fix: Console, IAM & Admin, Audit Logs: enable Data Read and Data Write for Secret Manager and Cloud Datastore/Firestore (cost is small at this size; confirm with the owner first). Create an alert policy on Cloud Run 5xx rate and on IAM SetIamPolicy log entries, with an email channel.

### LOW
**C-05 LOW – Firewall `default-allow-internal` opens all ports to the whole 10.128.0.0/9 range.**
Impact: port 8765 on the VM is reachable from any host inside the default VPC (only token protects it). Nothing from the internet reaches it. No other VMs exist today.
Evidence: `default-allow-internal 10.128.0.0/9 tcp:0-65535,udp:0-65535,icmp` (priority 65534, applies to all instances). The service runs `--herkese --port 8765`.
Fix: create an allow rule for tcp:8765 from the Cloud Run Direct VPC egress range `10.132.0.16/28` (reserved serverless range) targeted at tag `ictihat`, then delete `default-allow-internal` (owner decision: this is a delete of a firewall rule, not a Drive file). Test the case-law screen afterwards.

**C-06 LOW – `default-allow-icmp` allows ping from 0.0.0.0/0.**
Impact: the VM's public IP answers ping, which reveals it exists. Low risk.
Fix: `gcloud compute firewall-rules delete default-allow-icmp` (owner yes needed) or restrict source to 10.128.0.0/9.

**C-07 LOW – VM has a public IP (104.199.51.237) with no inbound use.**
Impact: only reachable for ping. The IP is probably needed for outbound downloads from huggingface.co and apt, since no Cloud NAT or router exists.
Evidence: `compute instances list`: EXTERNAL_IP 104.199.51.237; `compute routers list`: none. Firewall allows only IAP SSH (35.235.240.0/20, tcp:22, tag ictihat) and the two default rules above. No rule allows 0.0.0.0/0 to 22, 3389 or 8765. `default-allow-ssh` and `default-allow-rdp` are not present.
Fix (optional, costs a little): Cloud NAT instead of the external IP. Otherwise accept as is.

**C-08 LOW – Project-wide SSH key and no OS Login.**
Impact: the `uday:ssh-rsa …` key in project metadata applies to every VM; OS Login is not enforced (`enable-oslogin` absent), so SSH access is tied to a key file, not to the Google account. Only reachable through IAP, so exposure is low.
Fix: `gcloud compute project-info add-metadata --metadata enable-oslogin=TRUE` then remove the `ssh-keys` item; give `roles/compute.osLogin` to the owner only if SSH is still needed. Serial port: `serial-port-enable` not set (OK).

**C-09 LOW – VM hardening gaps.**
Evidence: `shieldedInstanceConfig`: secure boot false, vTPM true, integrity monitoring true; `deletionProtection: false`; `canIpForward: false` (OK); no service account (OK, `--no-service-account`); boot disk `autoDelete: false` (OK).
Fix: `gcloud compute instances update kcd-ictihat --zone europe-west1-b --deletion-protection`; secure boot needs the VM stopped: `gcloud compute instances update kcd-ictihat --zone europe-west1-b --shielded-secure-boot` (Debian 12 supports it; test that the service starts).

**C-10 LOW – Cloud Run SA can create and destroy versions of two secrets.**
Evidence: `kcd-anahtarlar-be` and `kcd-ofis-jetonu-be` give `kcd-aktarici@` `secretAccessor`, `secretVersionAdder` and `secretVersionManager`. Version manager can disable or destroy versions. If the relay is compromised, it can destroy the office token.
Fix: drop `secretVersionManager` if the relay only adds versions: `gcloud secrets remove-iam-policy-binding kcd-ofis-jetonu-be --member=serviceAccount:kcd-aktarici@kcd-hukuk-515707.iam.gserviceaccount.com --role=roles/secretmanager.secretVersionManager` (same for `kcd-anahtarlar-be`). First check the relay code does not disable old versions on rotation.

**C-11 LOW – GitHub deploy trust is by repo NAME and any push to main deploys.**
Evidence: provider `github` condition `assertion.repository=='udaykalkal/kcd-hukuk' && assertion.ref=='refs/heads/main'` (good: pinned to repo and branch). `kcd-yayinci@` can act as `kcd-aktarici@` (`serviceAccountUser`), has `compute.networkUser` and `run.sourceDeveloper` project-wide.
Impact: whoever can push to main (or if the GitHub account or repo name is taken over) can deploy code that runs as the runtime account. Matches the documented design.
Fix: require branch protection and 2-step sign-in on the GitHub account (check on GitHub; not readable here). Optionally add `assertion.repository_id=='<numeric id>'` to the condition.

**C-12 LOW – Cloud Run request timeout 900 s and concurrency 80 on an unauthenticated service.**
Impact: slow-request abuse would hold the single instance; cost is capped by max one instance.
Evidence: `timeoutSeconds: 900`, `containerConcurrency: 80`, template `maxScale: 1`, min instances not set (0). Service-level annotation `maxScale: 20` is overridden by the revision (effective max 1).
Fix: only if no route needs 15 minutes (the case-law download stream may): `gcloud run services update kcd-hukuk --region europe-west1 --timeout 300` (this changes the service: owner decides, do not do it from this audit).

**C-13 LOW – Source bucket does not enforce public access prevention; legacy project roles present.**
Evidence: `run-sources-kcd-hukuk-515707-europe-west1`: PAP `inherited`, uniform access True, soft-delete 7 days, only project Owner/Editor/Viewer legacy roles, no allUsers.
Fix: `gcloud storage buckets update gs://run-sources-kcd-hukuk-515707-europe-west1 --public-access-prevention`.

### INFO
**I-01** `allUsers` has `roles/run.invoker` on `kcd-hukuk` and ingress is `all`. This is necessary: the site is public and does its own Google sign-in. The unauthenticated routes tested all return 401/403/404 (see probe). No change.
**I-02** The only Owner is the personal Gmail account `asenadogan@gmail.com`; it is also the only admin (`KCD_YONETICILER`). Make sure that account has 2-step verification (or a hardware key) and a recovery option; losing it locks the office out.
**I-03** About 40 old Cloud Run revisions remain (00105 serves 100 %; 00109 and others are newer but not serving). No revision tags are left (the `deneme` tag is gone). They do not bill. Newer-numbered but non-serving revisions are not exposed because traffic is pinned.
**I-04** Billing budget exists: `KCD Hukuk · aylık 1000 TL` with 50 %, 90 %, 100 % current and 100 % forecast thresholds. Notification recipients were not read.
**I-05** Firestore (default): delete protection ENABLED, point-in-time recovery DISABLED. Enabling PITR costs storage; owner decision.
**I-06** Enabled APIs not obviously needed by this app: bigquery* (7), dataform, dataplex, analyticshub, backupdr, apptopology, servicenetworking, sql-component, pubsub, containerregistry (legacy), cloudtrace, telemetry, oslogin. Most were enabled by default. Optional: `gcloud services disable <api>` for bigquery*, dataform, dataplex, analyticshub, backupdr, apptopology, servicenetworking (owner yes needed; check dependencies first). Needed: run, cloudbuild, artifactregistry, secretmanager, sheets, drive, firestore, compute, iap, iam, iamcredentials, sts, logging, monitoring, calendar-json (if used).

## LIVE SITE PROBE (18 requests, from this Mac)
| Request | Result |
|---|---|
| HEAD `/` | 200, headers: content-type text/html, cache-control no-store, server Google Frontend. No CSP/HSTS/XFO/nosniff/Referrer/Permissions-Policy |
| GET `/` | 200, 2496 bytes, same headers, no CSP meta |
| GET `/` with `Origin: https://evil.example` | 403 `{"kod":"kaynak_red"}` (foreign origin refused even for the page) |
| GET `/aktarici/ictihat/makine` (no session) | 401 `{"kod":"giris_yok"}` |
| GET `/robots.txt`, `/nope-404-xyz`, `/.git/config`, `/.env`, `/okuma.json` | each 404 `{"kod":"adres_yok"}` (no stack trace, no version) |
| GET `/aktarici/db/tablo/yedek` (no session) | 401 `{"kod":"giris_yok"}` |
| POST same, no session, no Origin | 403 `{"kod":"kaynak_red"}` |
| POST same with `Origin: https://evil.example` | 403 `{"kod":"kaynak_red"}`, no `access-control-allow-*` headers |
| OPTIONS same with Origin evil + request-method | 403 `{"kod":"kaynak_red"}`, no CORS headers (no echo of origin) |
| TRACE `/` | 405 Google-generated HTML error page (not reaching the app) |
| GET `/aktarici/oturum/giris` | 302 to `accounts.google.com/o/oauth2/v2/auth?...scope=openid+email&state=<random>&prompt=select_account`; no Set-Cookie at this step |
| `http://…/` | 302 to the https URL |
| POST 2 MB body to `/aktarici/db/tablo/yedek` | 403 `kaynak_red` in 0.47 s, no crash |
| TLS | TLSv1.3, ALPN h2, cert `CN=*.a.run.app`, Google Trust Services WE2, valid 03.11.2026 to 26.01.2027 |
No `X-Powered-By`; `Server` is only `Google Frontend`. Session cookie flags were not observed live (no login done); in code, `aktarici.mjs:1064` sets `kcd_o=…; Path=/; HttpOnly; SameSite=Lax; Max-Age=…; Secure` (Secure when the address is https). Not tested: authenticated routes, rate limiting on login.

## VERIFIED OK
- Cloud Run runs as dedicated `kcd-aktarici@`, not the default compute account; max 1 instance, 1 CPU / 512 MiB, startup CPU boost, VPC egress `private-ranges-only` (only private addresses go through the VPC, so the VM is reached internally and internet traffic does not).
- Secrets are passed as `secretKeyRef` for `KCD_ISTEMCI_SIRRI`, `KCD_OTURUM_SIRRI`, `KCD_ICTIHAT_ANAHTARI`; `KCD_OFIS_GIZLISI` and `KCD_ANAHTAR_GIZLISI` hold only secret NAMES. The other env values (sheet IDs, client ID, VM path, admin email) are not secrets.
- `kcd-aktarici@` has one project role, `roles/datastore.user`; no Owner/Editor; can read only its own 5 secrets (each secret has a per-secret binding, no project-wide secretAccessor); can start/stop/get only `kcd-ictihat` through the custom role `ictihatUyandirici` (permissions: `compute.instances.get/start/stop`), bound on the instance only.
- Service-account keys: only SYSTEM_MANAGED keys on all three accounts; no user-managed keys.
- Secrets: 5 secrets, each 1 enabled version, replication only europe-west1, no allUsers or user members.
- Artifact Registry `cloud-run-source-deploy`: no IAM bindings, no public reader.
- Firewall: no rule allows 0.0.0.0/0 to 22, 3389 or 8765; SSH only from IAP range to tag `ictihat`.
- VM: no service account, `canIpForward: false`, no serial port, vTPM and integrity monitoring on, boot disk kept on delete.
- Workload Identity pool condition is limited to one repo and `refs/heads/main`.
- Unauthenticated routes, sensitive-file paths and cross-origin requests are all refused with 401/403/404 and no data leak; 2 MB body rejected quickly.
- Firestore delete protection on; billing budget with alerts exists.

## NOT CHECKED
Billing budget recipients; authenticated behaviour; GitHub branch protection; whether the case-law service refuses requests without its token (not reachable from outside); monitoring notification channels (none found); old Docker image sizes in Artifact Registry.
