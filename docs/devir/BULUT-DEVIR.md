# Cloud handover — everything a cloud session needs (25.11.2026, late night)

The owner is away from the laptop until further notice and steers you from the phone (Claude app, Code tab). The laptop is
OFF: no office copies, no local relay, no signed-in Google browser, no helpers running. You work on GitHub branches only.
Read this whole file once, then `AGENTS.md`, then the "CLOUD HANDOVER" section at the top of `docs/PLAN.md`.

## 0. Hard rules (never break; they come from the owner)

1. **Never push to `main`.** A push to `main` runs `.github/workflows/yayin.yml`, which deploys to the live site the lawyers use.
   Work on `faz5/entegrasyon` and on `faz5/*` branches. Never run `npm run yayinla`, `gcloud`, or any deploy.
2. **The program never deletes a file** (owner: "ZERO chance"). No delete, trash, "empty", or temp-file-then-remove path in Drive,
   ever. The relay guard `silmeIstegiMi` (hizmet/aktarici/aktarici.mjs) and the page's `copeAt` → `silme_yasak` must stay.
   Records are "kaldırıldı"/"Birleştirildi"/pasif, never removed. Your own scripts delete nothing either.
3. **Nothing that can bill is switched on.** No paid model as a default, no new Cloud service, no bigger machine. A paid model is
   used only through a key a person added and a model they chose. Propose costs and wait for the owner's yes.
4. **Lawyers are non-technical.** Zero setup on their side: no keys, ids, installs. Turkish UI in plain words.
5. **Nothing is "done" from tests alone.** In the cloud you can only look at the made-up build. Say plainly in your reports what
   was looked at and what still needs a walk on the office copies; list those in PLAN.md under "needs a walk".
6. **Design bar ("world class, every screen, every tab, every pop-up, every logic"):** one row of equal cards, a card with no
   value is not drawn, amounts never wrap (tabular figures), no figure shown twice, no near-empty panels, tables instead of
   bare lists, no raw record ids as titles, no sentence where the program talks about itself (no "okuma", "hücre", "yazma
   kapalı", sheet cell refs, model ids), names and courts shown with the display rules, the same kit parts everywhere.
   The full specification is the UX review: `docs/devir/UX-INCELEME-2026-11-25.md` (read the section for each screen).
7. **Safety of data:** the office's real sheets/calendars/Drive are never touched from the cloud. Tests use the made-up office.
8. **Golden rule:** simpler tasks go to Sonnet helpers (if your cloud session can spawn agents); you brief, read the diff,
   run the checks yourself and answer for the result. A helper's report is never the proof. Keep token use low: search and
   read by line range, run checks to a log and read the exit code + tail, short reports.

## 1. Setting up the cloud checkout

```
git fetch origin
git checkout faz5/entegrasyon          # = the laptop's local main + this handover
npm ci                                 # node_modules is not in git
npx playwright install chromium webkit # the browser journeys in `npm run tam` need them (if the environment allows)
```
If Playwright browsers cannot be installed, run `npm run kontrol` (types, layer rule, unit tests) and say that the journeys
did not run; they run again on the laptop.

## 2. The checks (judge by exit code, never by filtered output)

- `npm run kontrol > /tmp/kontrol.log 2>&1; echo exit=$?` — tsc, layer rule (`araclar/katman.mjs`), colour lint, vitest
  (limit 120 s for the unit tests).
- `npm run tam > /tmp/tam.log 2>&1; echo exit=$?` — kontrol + build + size check + made-up build + 24 browser journeys incl.
  an axe accessibility check (limit 600 s). Merge into `faz5/entegrasyon` only on exit 0.
- `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` — NO DEAD CODE (owner): non-test findings must be zero; remove
  what a change leaves unused.
- Relay tests: `node --test hizmet/aktarici/aktarici.test.mjs hizmet/aktarici/veritabani.test.mjs hizmet/aktarici/tabloDeposu.test.mjs`.
- A defect fix starts with a test that fails. A failing journey is first reproduced with a small script before code changes.
- On the laptop the unit tests hit the 120 s limit only under heavy load (11 helpers at once); a quiet cloud machine should pass.
  If vitest itself is slow in the cloud, do NOT raise the limit; report it.

## 3. Looking at screens in the cloud (made-up build only)

`npm run sahte` builds the made-up office into `dist-sahte`; serve it with `npx vite preview --outDir dist-sahte --port 4173`.
First screen "Büroyu aç"; then Ayarlar › Veri: connection file `baglantiDosyasiId000001`, "Seç", "Tablolara bağlan", person
`ayse@example.test` / `gizli1` (made-up build only; this gate is NOT the product login — the product login is Google sign-in at
the relay). If your environment has a browser tool, look at 1366×768 and 390 px; else use Playwright screenshots in a script
(see how `araclar/yolculuk.mjs` drives the page). The made-up office has few rows (one dosya, five clients, 12 tahsilat, 8 masraf),
so many states can only be judged on the copies later: list them.

## 4. Repository map (what lives where)

- `docs/MIMARI.md` architecture (wins over everything), `docs/KARARLAR.md` decisions, `docs/PLAN.md` the one task list,
  `docs/VERITABANI.md` database design, `docs/KURULUM-VE-BAKIM.md` hosting and maintenance.
- Layers (enforced): `src/cekirdek` → `src/sema` → `src/google` → `src/gizlilik` → `src/veri` → `src/alan` → `src/oturum` →
  `src/servis` → `src/ui`. `src/ui` may import only cekirdek, oturum, servis and `src/alan/<slice>/sorgu*.ts` (queries).
  ALL-CAPS string literals of 4+ letters (sheet headings) only in `src/sema` (or with `// katman: baslik-degil` INSIDE the
  JSX tag/expression — never after a closing `>`: that prints the comment on screen; a test now guards it).
- Kit: `src/ui/ds/` (Pencere with sizes S/M/L/XL, Tablo with resizable/chosen columns, Ayirici dividers, YanPanel, Sekmeler,
  Kart, Rakam, SayfaliListe, TarihAlani, ParaAlani, AcilirMenu with MenuOgesi/MenuAyirac, Cubuklar charts). Tokens:
  `src/ui/gorunum/tokens.css`. Icons: `src/ui/app/Ikon.tsx` + map `src/ui/ikonHaritasi.ts`.
- Display helpers: `src/alan/yazim/sorgular.ts` (`gorunenMahkeme`, `gorunenTaraf`, `tarafKisa`, müvekkil display name).
  Turkish sort: `src/cekirdek/sirala.ts` (`trKarsilastir`, `trSirala`). Test-record hiding: `src/oturum/deneme.ts`.
- Relay (Node, Cloud Run): `hizmet/aktarici/` (aktarici.mjs, veritabani.mjs Firestore door, tabloDeposu.mjs).
- Case-law engine (separate VM, not touched from the cloud): `hizmet/ictihat/`.

## 5. Work to do, in order

### A. Finish and merge the three pushed branches (UI)
For each: `git merge origin/<branch>` into `faz5/entegrasyon`, resolve keeping both sides' intent, check every item below
against the code (finish what is missing, test first), checks, push `faz5/entegrasyon`.
1. `faz5/ux-dil` — wording sweep U34 (`docs/devir/dil-listesi.md` lists every change). Then the Mali leftovers:
   MaliSayfa "Masraf defteri bu okumada yok"/"Kaydedilmedi. Deftere yazılmadı." → "Masraf defteri şu an gösterilemiyor" /
   "Sayfayı yenileyip yeniden deneyin."; "{sekme} okunmadı" → "{sekme} şu an gösterilemiyor"; MaliOzet "N satır" → "N masraf";
   remove the MaliSayfa allow-list entry in `src/ui/dilYasaklari.test.ts`. Also check the Eşleşmemiş/OtomatikListe "N satır".
2. `faz5/ux-mali-2` — Mali second pass. Items (from the walk on the office copies): (1) the Masraf tab's "Eşleşmemiş" button
   showed 157 (the tahsilat count) while its pop-up said none — it must count masraf rows only; (2) count 0 → draw nothing (no
   button, no "Bütün satırlar bir müvekkile bağlı."); (3) "Alacağın yaşı" stacked bar spans the card (was a 12 px blob),
   segments proportional, amounts in tooltips; (4) client names in display case in every Mali table incl. "Masraf defteri",
   and foreign particles: "SALEH BIN SALEH; HILAL NOMAN BIN SALEH" → "Saleh bin Saleh; Hilal Noman bin Saleh"; (5) the lone lock
   icon on Müvekkile göre sits beside the period select; (6) Turkish sort (`trKarsilastir`) in Mali + Eşleşmemiş, sort label
   "Ada göre"; (7) Pencere legacy sizes dar/genis removed (S/M/L/XL only); (8) Mali + Eşleşmemiş tables on the kit `Tablo`
   keeping the sticky first column (opaque in every row state — the owner saw amounts showing through it), sorting, totals,
   phone two-line rows. The helper stopped while merging main: merge `faz5/entegrasyon` into it first.
3. `faz5/ux-cila-1` — 15 polish items: Takvim (no overlap of "Gün boyu" and 08:00; max 2 lanes + "+N"; narrow items show time
   only with full tooltip; phone header in 3 rows; "Google Takvim bağlı değil" only in the ⋯ menu for a yönetici); Müvekkil
   (title and courts in display case; compact "Süren dosyalar" rows; no raw ids in Açıklama; phone cards as one scrolling
   strip; back link and breadcrumb → `#muvekkiller`); Dosya page Agent tree takes the free height; no "Bütün dosyalar bir
   müvekkile bağlı."; Dosyalar stage chip mapped via `src/alan/dosya/sorguAsama.ts` (never "C22 yapılacak"); esas shown
   "2018/590 E." not "ESAS"; Müvekkiller A–Z by the displayed name (rows starting "1- MEHMET KADI 2- …" sorted wrong); task
   clean-up window: no "0" card, label "gün başlıktan alınacak", one-sentence note.

### B. Remaining UI from the review (`docs/devir/UX-INCELEME-2026-11-25.md`, PLAN Phase 5U)
- Icons still to wire: Dosyalar row marks by kind (`dosyaIkonu`, `muvekkilIkonu`), Bugün cards and Takvim legend by kind,
  Mali empty-state art and "Ekle" icons, Pencere `ikon` in MaliFormlari and Eşleşmemiş "Müvekkile bağla".
- Fold remaining media queries to the four breakpoints 600/900/1200/1600 (screens.css, mali.css, others; ~20 places).
- "Dosyayı birleştir" in the Dosya İşlemler menu: new command like `muvekkilleriBirlestir` (src/alan/muvekkil/birlestirKomut.ts):
  never delete, mark the going record "Birleştirildi" with a pointer, move its rows, one undo, refusals in plain Turkish.
- Asistan: no raw model ids for lawyers; the office names models in Ayarlar ("Hızlı", "Ayrıntılı"), a lawyer sees ≤2 choices.
- `src/ui/app/Giris.tsx` (made-up build gate) still says "Codex": remove the word (it is only the test harness).
- Go through every unticked Phase 5U row in PLAN.md and every row of the review; tick only what is built AND looked at.
- Phase 5 screens not yet rebuilt to the bar: walk each in the made-up build against the review (Belgeler, Hukuk tabs,
  Asistan page, Ayarlar groups, Yeni forms) and fix what fails the design bar.

### C. Non-UI work that does not need the office copies (PLAN "Also pending from the earlier session of 25.11")
- Database stage 3b: keep the typed copy (`src/alan/aktarim/`, Firestore `ortam/deneme`) current after each save; nightly
  backup workbook code (write to "9- KCDAI / Yedekler", new file per night, never delete old ones); drafts kept in the
  database so a reload does not lose an unsaved draft; sign-in list read from the database instead of the EKİP sheet; one
  write ceiling shared by the typed import and the tables (18,000/day). Build with unit tests against the fake Firestore
  (`hizmet/aktarici/firestoreSahte.mjs`); the live trial waits for the laptop.
- 4a.9e/4a.9b/4a.9c leftovers in PLAN that are pure logic: build and test now.
- Plan Phase 5 in order where possible without real data: 5.3 Emsal while writing, 5.3b adding new karars from the app (design +
  relay route + page, no VM change without the laptop), 5.9c calculators by field of law, 5.9d official tables by connector,
  5.4e "Yeni adds everything", 5.13 speed pass. UYAP (5.5/5.10) waits for the owner's decisions.
- Keep `docs/PLAN.md` honest: tick finished work, add "needs a walk on the copies" lines.

### D. What only the laptop can do (do NOT attempt; list it)
Walking on the office copies, Google sign-in, Drive and Calendar writes, the case-law VM, the database trial on Firestore,
deploy. When the laptop is back the main session merges `faz5/entegrasyon` into `main`, runs `npm run tam`, walks every
"needs a walk" item on the copies, and asks the owner before deploying.

## 6. Reporting to the owner (phone)
Short, plain English the owner can read on a phone: what is done, what is left, what needs the laptop. No long logs. Push
`faz5/entegrasyon` after every finished piece so nothing is lost if the session ends.
