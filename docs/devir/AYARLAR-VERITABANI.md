# Ayarlar for the database-only product (proposal, 26.11.2026)

Owner: "we will switch to the database completely and get away from Sheets; the settings tab would need to be done all over again,
maybe simplified; get it done if we have a clean first load, an absolutely clean database ready loaded."

## Today (six groups) → proposed (four)

| Today | Proposed | What happens |
|---|---|---|
| Ben | **Ben** | profil, görünüm (look, açık/koyu), Taslaklarımı bu cihazdan sil, Çıkış |
| Büro ve ekip | **Ofis** | ekip ve yetkiler, büro bilgileri |
| Takvim ve Drive | **Ofis** | Drive klasörleri (incl. Şablon klasörü), takvim |
| (Yönetim › Ofis onayları, new) | **Ofis** | approvals of calculators and deadline rules |
| Asistan ve anahtarlar | **Asistan ve İçtihat** | models, keys, office models |
| (İçtihat durumu, machine switch) | **Asistan ve İçtihat** | machine Aç/Kapat and status, sources, İçtihat kararları yönetimi |
| Veri (Bağlantı ve durum) | **Veri ve bakım** | durum, Son yedek / Şimdi yedekle, dışa aktar |
| Yönetim | **Veri ve bakım** | düzeltme, aktarım, denetim (yönetici only) |

## Disappears (exists only for Sheets) — owner 26.11: no temporary 'Eski bağlantı' section; the new Settings is built database-only on the release branch `faz5/surum`, the live Sheets version keeps its Settings until cut-over night
Bağlantı dosyası and 'Tablolara bağlan'; the 'Veri kaynağı' card; the e-posta/şifre person picker (Google sign-in decides the
person); the made-up office entry; Sheets quota texts; the KLASÖRLER and AYARLAR writers (the template-folder mapping becomes one
database row).

## Rules
One place per setting. At most 6 cards per page. Yönetici-only cards marked and hidden from others. Every card says in one line what it
changes for the whole office and what it changes only on this device. Nothing here ever deletes Drive files.

## Clean first load: acceptance (staging copy first, nothing written to the office sheets)
1. One repeatable command loads the real tables into an empty database.
2. Import report: zero unresolved 'Eşleşmemiş', every correction, tie and merge listed.
3. Counts per table equal the Sheets'; money totals equal to the kuruş; any difference stops the load.
4. All persons, yetkiler and bürolar present.
5. Loaded as database rows: folder roots, template-folder mapping, calendar mapping, AYARLAR keys (`ofisOnay`, `ofisOnayGecmis`,
   `sablonGizli`, model choices), Resmî tablolar figures.
6. Every screen walked as a lawyer on the loaded database (desktop, phone, dark).
7. Restore test: backup workbook → empty database → same counts.
8. Rollback: the old revision plus the frozen sheets ('ARŞİV – …', view-only).

Then the owner names the day (PLAN.md 'LAST TASK'); the simplified Settings goes live in the same release.
