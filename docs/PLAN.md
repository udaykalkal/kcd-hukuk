# KCD Hukuk 2.0 — state and open items

Short on purpose: what runs today, how to go back, and what is still to do. The history of how it was built is in git.

## What runs today
- **Built, not published: 2.34** on `is/2.34-yonlendirme` (05.12.2026): under an Asistan answer to a decision, sum or last-day question, one line
  offers İçtihat (topic filled in), the matching calculator or Süre hesabı. No server change, no new stored data beyond the answer’s own mark
  in the encrypted conversation. Not tried: a real model, the signed-in live program, the real İçtihat service, a real phone. Publishing needs a yes.
- **Live: release 2.33, revision `kcd-hukuk-00272-qik`, published 05.12.2026** (tag `yayin-2026-12-05-00272`; waiting and motion, the Asistan on calculator pages, suggestions apply again over a paper written from an unmarked template). Rollback: 2.32 = `kcd-hukuk-00269-pol` (tag `yayin-2026-12-05-00269`). Not walked signed in on the live address.
- Before it: release 2.32, revision `kcd-hukuk-00269-pol`, published 05.12.2026 (the assistant reads sentences better; a calm waiting line).
- Before that: release 2.31, revision `kcd-hukuk-00266-kin`, published 05.12.2026 (removal really removes, “Sil” on a saved document, “Back” to where the lawyer was, no second paper beside an open one).
- Before that: release 2.30, revision `kcd-hukuk-00263-xoh`, published 05.12.2026.
- Earlier: release 2.21, revision `kcd-hukuk-00212`, published 03.12.2026 (tag `yayin-2026-12-03-00212`; the design pass: every screen redrawn, Klasik mavi default, Grafit added). Older release tags were removed on 03.12.2026; every older release is still in `main`'s history.
  (`docs/MIMARI.md` §8, `docs/BAKIM.md` §4). Before them release 2.18.1 (`kcd-hukuk-00194`, 02.12.2026: 2.18 plus one server fix), 2.18 (`kcd-hukuk-00191`, 02.12.2026) and
  2.17 (`kcd-hukuk-00188`, 01.12.2026). Belgium (europe-west1). The release tags are `yayin-<date>-<revision>`. With 2.19 live the program can be rolled back to 2.18.1 (`kcd-hukuk-00194`)
  only, never to anything older (`docs/BAKIM.md` §3).
- **2.20 (live):** every calculator knows its file, its tables and its sources (`docs/MIMARI.md` §15). Done and tested in the code: the one catalogue (74 + 3 packages),
  what a file offers a calculator, one table reader with yearly and dated row keys, the tariff-day rule as data, the one result shape and its door, packages, one saved-note format, debtor payments as typed note rows,
  the daily rate check, the gazette announcements, office-wide rejection and the bulk commands, source marks and paragraph numbers in the assistant, the neutral side menu. The screens are built too: the one calculator page `HesapEkrani` (ledger, packages, "Tarife günü", a temporary figure, "Yeni oranla karşılaştır"; it replaced `GenelHesap` and `ModulSayfasi`), the table editor `TabloYanEditor`, the decision sheet `OranKarari`, the end-user Resmî tablolar and two-week Gündem, bulk Ofis onayları and Avukat onayları, the debtor-payment form and its Geçmiş line, "Klasik mavi" in the picker, the backup card naming the route. Not looked at in a browser by this document pass. The records of how the 16 changed calculators and packages were checked are `docs/hesap-onay/2.20-*.md`.
- The office's records are in the Firestore folder `ortam/canli`: the page reads and writes it, the server reads its settings
  from it and backs it up. The old spreadsheets are no longer updated.
- The records were moved from `ortam/deneme` on 28.11.2026 and cleaned the same day (BAKIM §9a, §9b): test records out,
  finished hearings in the one DURUŞMALAR list, the old client expense pages, monthly income tables and unused older files
  left behind. `canli` holds the 7 files the program uses and is the only folder: `deneme` was deleted by hand the same day
  (owner's yes), and with it the unused older files, which no backup holds.
- Backups made before that clean-up (named `(deneme)`, and the `(canli)` ones of 28.11.2026 up to 11:27) hold the old shape:
  restoring one brings the test records and old pages back. `(canli)` files dated before 28.11.2026 hold an unused trial
  copy: the program hides and refuses them.
- Checked 28.11.2026: delete protection on, rules deny every browser or phone client, the server's account has only the database
  role, one server instance. Point-in-time recovery and scheduled backups are off (both cost money: needs the owner's yes).
- 166 official figures and 75 office approvals were loaded (recorded 01.12.2026; Ayarlar › Ofis › Ofis onayları). Records of how each was
  checked: `docs/hesap-onay/`. Security audit and its fixes: `docs/guvenlik/`.
- Office models, as recorded on 01.12.2026: Hızlı = Nemotron 3.5 Lightning, Ayrıntılı = Nemotron 3 Ultra (a person with no own choice
  uses Hızlı). From 2.19 the office may keep named roles with a next choice inside its own list (`docs/MIMARI.md` §13.2); only an
  administrator changes the setting.
- Case-law machine `kcd-ictihat` (europe-west1-b): off unless someone presses Aç; it bills while on. Deletion protection is on.
  Firewall: only port 8765 from the app's subnet and SSH through Google's tunnel.
- Limits: 18,000 database writes a day (the program's own ceiling), backups up to 50 MB (`ZIP_SINIRI`; the single-piece fallback only up to 5 MB), sessions 12 hours (`docs/BAKIM.md` §7).

## Going back
`gcloud run services update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions <revision>=100`
Only the newest five versions are kept (the publish removes older ones; the image store keeps the newest ten images). Take the
revision name from Google Cloud › Cloud Run › kcd-hukuk. Do not go back to a version from before 28.11.2026 13:30: it would
write backups without checking that their folder is alive. Publish a fix instead of going back where possible. The rule after
2.19 is in `docs/BAKIM.md` §3.

## Open items

**Needs the owner's word**
- Seen, not changed: in the template check an open paragraph at the top can swallow fixed lines below it, so an added paragraph may be reported as a missing fixed one (`alan/belge/sablonUyum.ts`, `BEDEL`).
- Kept on purpose, may be worth the owner's word: in a marked template the Asistan cannot reword a paragraph that already left the template, also one the lawyer added (rule of 2.11, `servis/belgeGuven.test.ts`).
- Asked, not built: keeping the page format of a Word template that marks no place (today the text only takes its language and layout as an example).
- 2.20 is published. Next: the look-and-alignment pass on every screen and pop-up (after the owner and the assistant have talked it through; drawings first, look-only changes).
- The publish check since 02.12.2026: unit tests in twelve groups, 120 s each; short jobs may take 15 minutes; browser journeys take entry animations to their end before measuring a window (the build machine's WebKit can leave them at time 0). `.github/workflows/tani.yml` runs chosen journeys on the build machine by hand and publishes nothing. Start a fresh run, never "rerun failed"; switch the publish workflow off only after the run is seen completed.
- Confirm the two things in 2.19 a careful owner may want to hear about: the database door now has **one** delete path, for old
  numbered versions of a table's parts only (`parcaSil`, never Drive, `docs/MIMARI.md` §8), and each office key is tried daily with a
  call that sends no question (`docs/MIMARI.md` §13.2).
- Switch on the second backup copy: a bucket in Belgium and a create-only role are made by a person in Google Cloud
  (`docs/BAKIM.md` §4a; verified price about $0.01 a month). Off until then.
- The team-photo move (`docs/BAKIM.md` §3a) runs only on the owner's yes at that moment.
- Cloud: (1) test that the app reaches the case-law machine with the new token through the narrow firewall, then disable token
  version 1 (`kcd-ictihat-anahtari-be`); (2) remove the Editor role of the default compute account (replace by the few roles a
  deploy needs, then test a deploy); (3) Data Access audit logs and alerts (small cost); (4) GitHub branch protection;
  (5) remove the extra OAuth redirect URI of the old test address in the Google console.
- Billing upgrade before the Google Cloud free trial ends (about 22.02.2027); a budget alert; switch the case-law machine off when
  idle; the WhatsApp support group.

**Questions for a lawyer** (one line each; until a lawyer writes "evet" and a date beside a row, a finding that rests on it is only a warning "avukat onayı bekliyor")
- A1: are the law numbers and short names right: 6098 TBK, 4721 TMK, 6100 HMK, 2004 İİK, 5237 TCK, 5271 CMK, 6102 TTK, 4857 İş K., 2577 İYUK, 6325 HUAK, 6502 TKHK?
- A2: are Yargıtay civil chambers 13 to 23 closed, from which date, so that a 2022-or-later decision of one is probably invented?
- A3: criminal appeal (CMK m.273) is two weeks from service of the reasoned judgment ("7 gün" is the old rule)?
- A4: appeal in enforcement law (İİK m.363) is two weeks ("10 gün" is the old rule)?
- A5: civil appeal to Yargıtay (HMK m.361) is two weeks from service ("1 ay" is the old rule)?
- B1: suretyship (TBK m.583): maximum amount, date and the word "müteselsil" in the surety's own handwriting?
- B2: employee release (TBK m.420): at least one month after termination, each claim itemised, payment in full through a bank?
- B3: settlement, waiver, acceptance, release (HMK m.74): the power of attorney needs a special authority?
- B4: the settlement or payment offer to the other side: confidential, not an admission, a last day for written acceptance, rights reserved if refused?
- B5: the conciliation minutes signed by the lawyers and parties have the force of a court decision (Avukatlık K. m.35/A)?
- B6: a jurisdiction agreement is valid only between merchants or public legal persons (HMK m.17)?
- B7: sale promise of real estate and construction-for-share contracts need the official form at a notary (TMK m.706, TBK m.237, Noterlik K. m.60, m.89)?
- B8: in labour, commercial money, consumer and rent disputes mediation is a condition of the action and the final minutes must be in the file (7036 m.3; TTK m.5/A; 6502 m.73/A; 6325 m.18/B)?
- B9: in a criminal file where the client is suspect or defendant, counsel is "müdafii", not "vekili" (CMK m.2)?
- B10: in the evidence section "Yemin" is offered only if the lawyer says so, and no bare "sair deliller" list (HMK m.194)?
- C: decided on 01.12.2026 on the owner's delegation (say if you disagree): the court header keeps the office's apostrophe and only the wrong vowel is fixed; the deadline service type starts on "Seçin"; a tax-penalty reduction moves both last days to the next working day (VUK m.18); Yİ-ÜFE on the acquisition side uses the month before acquisition, **which rests on memory of the Revenue Administration's guide and should be confirmed**.
- L1: should the fixed national days (01.01, 23.04, 01.05, 19.05, 15.07, 30.08, 29.10) also apply to years before 2025 (from 2018), or stay a warning only? (The holiday table ends in 2030: extend it by January 2029.)
- L2: is the enforcement collection fee (tahsil harcı) computed on the debt (100.000 gives 104.550) or on the amount collected including the fee (104.766,89), and does its base include the attorney fee, the enforcement costs and the application fee? A real cover sheet of a closed icra file settles it.
- L3: is the Masraf defteri meant to be the whole book whatever the filters, or to follow the period and office filters (built so)?
- L4 (answered in 2.20 by building it; the check is the next list): the inheritance form now asks for the four grandparents one by one and their descendants. It stays "Ofis onayı bekliyor" until a lawyer checks the eleven worked examples.
- S: compare the four severance-ceiling figures the reader proposes (2025 H1 46.655,43; 2025 H2 53.919,68; 2026 H1 64.948,77; 2026 H2 73.729,87) with the Ministry's list before any Onayla.
- **Opened in 2.20, each waits for a lawyer's yes (`docs/hesap-onay/2.20-*.md`, one record each; the lawyer's sheet is the open legal questions in `docs/PLAN.md` parts D and E):**
  - D (tariff day): which day decides each of the 15 tariff tables still waiting (arabuluculuk, arabuluculuk-dilim, harclar, icra-harclari, gider-avansi, tanik-ucreti, damga-vergisi, veraset-tarifesi, tapu-harci, sermaye-giderleri, sinai-mulkiyet-ucretleri, kdv-oranlari, stopaj-oranlari, deger-artis-istisna, trafik-sigorta-limitleri)? Until then each result says "tarife günü: avukat onayı bekliyor".
  - Third zümre (TMK m.497): grandparents on one side both dead, one with descendants and one without: whose share is the second one's half (the descendants' of the first, or the other side's)? The branch stays locked.
  - Third zümre: do "dead without descendants: the other of the side takes the half" and "no heir on a side: the other side takes it" match the paragraphs of m.497, and is the "kol" counting that of m.496/2?
  - Is the criminal-procedure witness-fee tariff of the gazette of 26.12.2025 (CMK m.61, 130,00 to 200,00 TL a day) the one a civil court applies for the `tanik` calculator (HMK m.265)? Until answered, the proposal says a lawyer confirms the amount for civil cases.
  - Mahsup (CMK m.109/6): two days of house arrest count as one and an odd day is dropped: is that the right reading, and is it the house-arrest days alone that are halved?
  - Erteleme under 12: is the answer "Ceza sorumluluğu yoktur (TCK m.31/1)" the wording to show?
  - Sermaye artırımı: in which cases does the stamp-duty exemption apply (the program only offers the switch)?
  - İcra vekâlet ücreti in the icra dosya hesabı: is the "takip miktarı" the asıl alacak plus the interest before the takip, and does the three-quarters rule for payment within the süre apply to it as in the stand-alone calculator?
  - Packages: are fazla mesai, hafta tatili and UBGT to be counted on the çıplak wage by default, and the vekâlet ücreti of the işçilik package on a full-acceptance assumption?
  - A mediation file counts as "ended without agreement" (so "Devam dosyası aç" is offered) when its final minutes are written or its stage says so (`akilliEylem.ts`, since 2.17): is a written final minute alone enough, or must the stage say so in words?
- Calculators: the cases the tools refuse (`src/alan/hesap/gizli.ts` and its callers) need the signed rule before they answer again; still open from the audit: traffic limits by vehicle group, support loss split, one-tenth rounding, 360/365-day custody year. The new rent-difference calculator waits for a lawyer. The two annual TÜFE rows were corrected on 28.11.2026 to the TCMB page's 32,61 and 31,51.

**Known gaps found while documenting 2.20 (code, not lawyer questions)**
- The autumn tariff reminder ("Tarife … günü bitti; yenisi henüz girilmedi", `ui/ekranlar/hukuk/yenilemeNotu.ts`) reads a period only from a row key with no value name or from the expert-fee form; it does not read the new dated key `<başlangıç> – <bitiş> · <ad>`, and it knows only seven yearly tables. Nobody is reminded for the other yearly tables or for dated rows (`docs/BAKIM.md` §13 has the list to check by hand).
- Rolling back to 2.19.2 loses the office-wide rejections: that relay writes only seven fields of the rate store (`oranIzleme/durum`), so its next save drops `reddedilenler`, `adaylar`, `ilanlar`, `ilanKararlari` and `sonDeneme`; rejected proposals come back for review. No table figure is touched (`docs/BAKIM.md` §3).
- In the kira package the line named "Kira artışı" shows the new rent, not the increase.

**Official figures** (2.19 readers, `hizmet/aktarici/hesapDayanaklari.mjs`): readers exist for the mediation fee tariff, one row of the
expert fee tariff and the severance ceiling. None exists for the AAÜT (its tables are a PDF the program cannot decode), nor for the
court-fee, stamp-duty or inheritance-tax notices (none was found in the gazette index from 01.10.2025 to 01.12.2026), nor for the 13
court rows of the expert tariff (they are a picture). The gazette address of each reader must be given by hand each year.

**Records** (office, 28.11.2026): AYH dosyas without a status (60 enforcement, 12 investigation); investigation files D-1097, 1098, 1100,
1102, 1104, 1105, 1106, 1108 without a client; most income entries not linked to a client record (and none has a day); hearings without a
dosya; expense dates X-0016, 0034, 0264, 0629, 0651, 0735; clients M-0081 and M-0249 share a name; hearings awaiting a result; spelling
suggestions (Yazım düzeltme); document draft BK-0001-5z (no dosya: keep or withdraw).

**Product**: dark mode, narrow screens and Excel export seen once more; real template read; session-expiry behaviour; templates and the
"ofis girecek" figures (the office); not built by decision: deposit/guarantee calculator, appeal/power-of-attorney/withdrawal/settlement
document kinds (to be named by the owner). The style check (`araclar/stilKontrol.mjs`) is run by hand: it is not yet part of `npm run tam`
(`docs/TASARIM.md` §4).

**GitHub** (27.11.2026): `main` is the program and the default branch; the old release branch was retired. Publishing starts only by
hand and the workflow is switched off until the owner asks to publish.
