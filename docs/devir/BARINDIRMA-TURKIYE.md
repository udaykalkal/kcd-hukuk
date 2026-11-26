# Hosting everything in Turkey — research note, 26.11.2026 (owner's side question)

Status: RESEARCH ONLY. Nothing was bought, moved or switched on. Prices come from third-party comparison pages and vendor pages
read on 26.11.2026; they exclude VAT in several cases and must be checked with the seller before any decision.

## What runs where today (checked with gcloud)
- App + relay: Cloud Run `kcd-hukuk`, europe-west1, 1 vCPU, 512 MB, at most 1 instance.
- Database: Firestore (trial environment `deneme`, permanent switch is the "LAST TASK" in PLAN.md).
- İçtihat: one VM `kcd-ictihat` (e2-standard-2, 100 GB disk, 21 GB used, us-central1), search index (Tantivy), switches itself off
  when idle, so today it costs mostly the disk.
- Office data and sign-in: Google Sheets, Drive, Calendar, Gmail, Google sign-in. Models: the key a person adds (Claude etc.).

## What CAN move to Turkey
App, relay, database and İçtihat fit on ONE ordinary virtual server (4 vCPU, 8 GB RAM, 100 GB NVMe is enough for the index and
the app). Istanbul providers found: Turhost (Türk Telekom Gayrettepe Tier III, daily backups kept 30 days), Natro, Digicloud,
Infrawire, Bulut DC, İsim Kayıt, Sadece Hosting. Cheapest entry plans are about 200–450 TL/month; a 4 vCPU / 8 GB / 100 GB plan is
listed around USD 17–19/month (Turhost VPS 4 ≈ 17 USD, Sadece Hosting CLOUD SH-4 ≈ 19 USD; Istanbul location of the second one is
not stated). Realistic total: ABOUT 700–1,500 TL/month (≈ USD 20–40) for one server with backups, plus our own time.
Turkcell and Türk Telekom corporate clouds: price by quote only (no public list).

## What CANNOT move
- Google Sheets / Drive / Calendar / Gmail / Google sign-in: Google services, not hostable in Turkey. Only the Sheets part could go
  away, by finishing the database cut-over; Drive, Calendar and sign-in stay with Google.
- The language model: stays with its vendor abroad (every call already passes `gizlilik/hazirla`, which removes unticked documents,
  amounts and 11-digit numbers).
- So "everything in Turkey" is not possible while the office uses Google Workspace.

## Hyperscalers
Google Cloud announced a Türkiye region (with Turkcell, Ankara) for 2028–2029; AWS has an Istanbul Local Zone (compute and local
storage, controlled from Frankfurt); no confirmed Azure region. None is a cheap option today.

## Law (not legal advice)
After the 2024 KVKK change, sending data abroad is allowed with safeguards (standard contracts); no source found that forces a law
office to host in Turkey, but sector rules vary and the attorney secrecy duty applies. A KVKK specialist or the Bar should confirm.

## Costs we would take on by self-hosting
Moving Firestore to a self-run database is a rewrite of the data layer; backups, patches, security, monitoring and uptime become our
job (today Google does them); the "program never deletes a file" rule and the backup job need a new home. A single server is a
single point of failure.

## Recommendation
Not now. Finish the database cut-over first (it removes the Sheets dependency and makes any later move to a plain database server
a smaller job). If the office wants Turkey-only hosting for the app, database and İçtihat, do it as one planned task: one Istanbul
VPS with daily backups, after a KVKK specialist says whether it is needed. Needs the owner's yes for any cost.

Sources: analizai.com VPS price comparison 2026; verinokta.com VPS comparison; digicloud.tr; infrawire.net; bulutdc.com (page not
readable); whtop.com plan pages for Turhost and Sadece Hosting; Google Cloud blog "new Google Cloud region coming to Türkiye";
Daily Sabah "Big Tech bets on Türkiye"; mbkaya.com KVKK pieces; kvkk.gov.tr standard contracts; Turkcell corporate cloud pages.
