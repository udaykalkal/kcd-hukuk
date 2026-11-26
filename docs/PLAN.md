# Plan — step by step

- **Toplu içe aktar + onay verisi (faz5/toplu-ice-aktar, 26.11):** Ayarlar › Yönetim › "Toplu içe aktar" (yönetici): JSON `{rakamlar, onaylar}` pasted or chosen, strict check against the Resmî tablolar definitions and the calculator list, dry run (Yeni / Değişecek / Aynı / Hata), Uygula writes through the same commands as by hand (`resmiTabloSatirEkle/Duzelt`, `ayarYaz` ofisOnay + ofisOnayGecmis with the note "Doğrulayan: Claude Code (yönetici adına, tarih) · …"), one audit line "Toplu içe aktarıldı · N rakam · M onay" (new command `topluIceAktarildi`), approval refused when its calculator still needs a figure; idempotent. Data from the six reports: `docs/devir/hesap-onay/rakamlar.json` (166 figures, HIGH/MEDIUM only), `onaylar.json` (66 approvals), human table `HESAP-ONAY-KAYDI.md` (9 calculators left pending for a lawyer's decision, figures the office must enter). Tests: `topluIceAktar.test.ts`, `TopluIceAktar.test.tsx`. NOT done: the window in a real browser at desktop and phone width; nothing applied to any real office. NOT merged.
- **Güvenlik / relay (faz5/guvenlik-relay, 26.11):** R-01…R-18 of the independent audit fixed or recorded, tests first (`koruma.test.mjs`, `guvenlik.test.mjs`, `hizmet/ictihat/test_guvenlik.py`), `npm run kontrol` exit 0. Report and accepted risks: `docs/devir/GUVENLIK-DENETIMI.md`. NOT merged, NOT deployed. BEFORE the live site gets it, walk on a test copy: sign-in/sign-out and the new 12 h / 2 h session, the whole page under the new content security policy (only the start page was loaded in a real browser), the team and template-folder screens as yönetici and as member, a very long model question. Optional settings to switch the new checks fully on: `KCD_OFIS_HESABI` (the office's Google address), `KCD_OFIS_ALANLARI` (office e-mail domains allowed as calendar guests).

- **Ofis onayları (faz5/ofis-onay, 26.11):** in-app office approval checklist, Ayarlar › Yönetim › "Ofis onayları" (replaces ticking the paper `docs/devir/OFIS-ONAY-LISTESI.md`). One row per calculator and per deadline-rule family (`sure:hmk|iik|iyuk|cmk|diger|tatil`), grouped as in Hesapla; name, what the calculator works out, "Kontrol:" line, Bekliyor / Onaylandı · kişi · gün, Onayla (asks "Bu hesabın sonuçlarını ofis olarak onaylıyor musunuz?") and Geri al (yönetici only; everyone reads), search, "Yalnız bekleyenler", counters once. Storage: office-wide AYARLAR keys `ofisOnay` (id → {kim, zaman}, merged with the sheet on write, `cikar` removes one id) and `ofisOnayGecmis` (append-only, last 200). Effect: the capsule "Ofis onayı bekliyor" (Hesapla index, calculator header) shows only while the id is not approved, then a quiet "Ofis onayladı · gün"; an approved `sure:` family also marks its rules approved in `sureKurallari` (old per-rule `sureKuralOnayi.*` still works). Rows that need a figure (AAÜT, harç, gecikme zammı, kıdem tavanı, veraset, KDV/stopaj, gelir vergisi, damga) have a disabled Onayla and "Önce Resmî tablolar'a rakamı girin" until the table holds a figure. Code: `src/alan/hesap/ofisOnay.ts`, `src/cekirdek/sure/onayAilesi.ts`, `src/servis/ofisOnay.ts`, `src/ui/ekranlar/ayarlar/OfisOnaylari.tsx`, `src/ui/ekranlar/hukuk/OnayIsareti.tsx`. Tests next to each. NOT seen in a real browser (desktop and phone width, look of the long list); "yönetici only" is enforced on the screen, not in the sheet.

- **Three small owner decisions (faz5/kucuk-kararlar, 26.11):** (1) `gorunenEsas` prints "E." only for a plain year/number, all else as typed (tests in gorunum.test.ts); (2) İçtihat Düzelt / Aramadan çıkar moved to Ayarlar › Yönetim › "İçtihat kararları" (`ayarlar/KararYonetimi.tsx`, one registry line in GrupSayfalari); (3) Müvekkil header hides the Aktif chip. Done in code with tests; not walked in a browser. DEVIR §5 items 1-3 answered.
- **Verileri dışa aktar (faz5/disa-aktar, 26.11):** owner request "a button in Settings to export all of the database as an Excel, or tick what to export". Done in code with tests: Ayarlar › Veri card "Verileri dışa aktar" (yönetici only; others see it dimmed with "Dışa aktarmayı yönetici yapar") opens a window with a tick list of every table of the session in the lawyer's groups (Müvekkiller · Dosyalar · Duruşmalar ve takvim · Görevler · Mali · Belge kayıtları ve tebligatlar · Kişiler, ekip ve yetkiler · Eklenen içtihat kararları · Ayarlar/Resmî tablolar/ofis onayları · Silinenler · Diğer), row counts, Hepsini seç / Hiçbirini seçme, a date range, "Kimlik sütunlarını da yaz" (and "Temiz başlangıçtan önceki eski kayıtları da dahil et" once the office has a `temizBaslangic` setting). One file `KCD Veri YYYY-AA-GG SS-DD.xlsx` built in the browser from the session's store (so it works on the Sheets and on the database), first sheet "Okunuşu", one sheet per table, Turkish headings, ids with a name column beside them, money/dates as real numbers/dates, no formula ever. Audit line "Dışa aktarıldı · N tablo · M satır" through the new `disaAktarildi` command. Files: `src/servis/xlsx.ts` (writer), `veriKatalog.ts` (tables, groups, selection), `veriDisaAktar.ts` (rows, file), `src/ui/ekranlar/ayarlar/VeriDisaAktar.tsx`. NOT looked at: the file opened in real Excel / Numbers / Google Sheets; the window in a real browser at desktop and phone width; the 500,000-row warning with a real file; the card on the live office's real tables. Main session to walk these.
- **Şablon klasörü (faz5/sablon-klasoru, 26.11):** done in code with tests, `npm run kontrol` exit 0: (1) Ayarlar › Takvim ve Drive › "Şablon klasörü" card (everyone sees; yönetici: Seç / Değiştir / Eşlemeyi kaldır with confirm) with a folder CHOOSER (starts at the Drive roots, folders only, path, search, "Bu klasörü seç", confirm step showing name and N şablon dosyası, paste-a-link fallback); the mapping row (role `uygulama şablonları`, main büro, YAZMA VAR) is written into KLASÖRLER by `src/oturum/sablonEsleme.ts` through the Sheets plug (the program had no KLASÖRLER writer; one row replaced, never doubled; forgetting only blanks id and name). (2) Şablonlar tab lists the folder live (kind, date, size, search, Yenile, empty and error states, unsupported kinds dimmed), "Listeden kaldır" via AYARLAR `sablonGizli` (office-wide, grow-only list, "Geri getir"), "Şablon ekle" (create only, same name refused). (3) "Bununla yaz" opens Yeni › Belge on the template; "Ofis şablonları" is the top group; `src/alan/belge/sablonBelge.ts` finds the open parts and fills the known names exactly (no model); the draft's `kalip` is the template's own text so "Şablona uygun" holds it 100 %. NOT built: item counts per folder in the chooser (not cheap). NOT seen on screen: no browser walk (the made-up build has no Drive source, so the chooser cannot be walked there). Needs the real Drive: the Şablon folder must lie under a root the relay serves; the page must be allowed to write KLASÖRLER cells; a real Word / Google Docs template read into sensible paragraphs; see docs/KURULUM-VE-BAKIM.md "Templates".
- **Editor layout, paper first (faz5/editor-yerlesim, 26.11):** header is one row (name, one status chip, Drive'a kaydet, ⋯ holding İndir/Yazdır/İçtihat/Belge paneli); format toolbar is one scrolling row (top on desktop, bottom on phone); paper is a 54rem sheet, text ≥ 1rem, line-height 1.55, phone full-bleed with 8 px gutters; Agent area is a dock under the paper (own scroll, ≤ 45 %, slim "Agent" row when closed, × and Esc, bottom sheet with handle on phone); paragraph pill sits in the paper's right margin (hidden on phone). Done in code + layout tests (`BelgeYerlesim.test.tsx`), `npm run kontrol` exit 0. NOT seen on screen: no browser walk yet (390x844 paper ≥ 65 %, 1280x800 paper widths, dock over a real proposal, all four looks, dark).
- **İddiayı güçlendir sends the reasoning, not the header (faz5/karar-pasaj, 26.11):** before asking the model the panel reads the FULL text of each chosen decision (3 best by score, tick/untick; the existing 'Kararı aç' plug call, 2 at a time, 15 s each; a failed one is dropped with a note; none readable = model not asked) and cuts from it the best two windows (about 800 characters each, by the search words folded and suffix-tolerant plus legal cue words, never the first lines unless they score; at most 1,600 per decision, 5,000 in all) with `src/alan/belge/kararParca.ts` (12 tests). The prompt says cite only from those passages, number and date exactly, else YETERSIZ_KAYNAK. The panel shows 'Kullanılan kısım' (collapsible) per decision and the note 'Seçili metin ve N kararın ilgili kısımları gönderilir (yaklaşık X karakter).' DONE in code + tests, `npm run kontrol` exit 0. NOT SEEN ON SCREEN: no browser walk, no real service or real model call; the new `.bw-sen-pasajlar` block has no CSS of its own (layout helper's work); window choice is a word-count heuristic, a reasoning without the search words falls back to the best guess and is flagged 'zayıf eşleşti'.

- Görünüm 3 (26.11): (1) every case-law result (İçtihat, Emsal picker, belge İçtihat list) starts with a quiet source label from one map `src/servis/kaynakAdi.ts` (tested for every source id); citation text unchanged. (2) Fluid type: every `--fs-*` token is a rem `clamp()` (desktop up to +20 % at 1600 px, phone from -6 %); `yaziOlcegi.test.ts` guards it; fixed heights next to text became `min-height`. (3) Sign-in page restyled with the app's tokens, light/dark, card, fluid text, Gizlilik link. Tests and `npm run kontrol` pass; NOT seen on screen (worktree cannot run the browser).
- Belge türleri (26.11, branch `faz5/belge-turleri`): the "Yeni › Belge" Tür list is one typed registry `src/alan/belge/belgeTurleri.ts` (tests next to it). Eight kinds, each with its own skeleton: Dava dilekçesi, Cevap dilekçesi, Beyan dilekçesi (dava, icra), İtiraz dilekçesi (icra), Soruşturma dilekçesi, İhtarname, Sözleşme, Boş sayfa (one empty paragraph, no pattern). Old names (Dilekçe, Talep, Şablonsuz) still load and map to the new ones. Every structured kind keeps its own fixed pattern, so "Şablona uygun" works for all. The dialog filters the list by the dosya's türü (grouped Dava / İcra / Soruşturma / Her dosyada before a dosya is chosen), shows a one-line description, preselects nothing, enables "Taslağı başlat" only when a kind (and a dosya, if the kind needs one) is chosen, and says in plain Turkish what is missing. İhtarname, Sözleşme and Boş sayfa start without a dosya (opened from the Belgeler list). "Kısa talimat" is truly optional. Journey "Emsal bul" now clicks "Cevap dilekçesi" first. NOT built: office templates in the dialog. Missing for it, as a new task: (a) the relay cannot list the files of the chosen Drive template folder, and the folder chooser in Ayarlar › Takvim ve Drive does not exist yet (the Şablonlar tab only shows "Şablon klasörü seçilmedi"); (b) reading a Word / Google Docs template into paragraphs with fixed text, numbering and styles kept (Word-template import); (c) then these templates go at the top of the Tür list under "Ofis şablonları" and win over the built-in kinds, with the draft keeping the template's text 100 %. Kinds not covered, to be named by the owner: istinaf, temyiz, vekâletname, feragat, uzlaşma tutanağı. NOT seen on screen (worktree cannot run the browser).

The one task list. Do the steps in order. Do not skip ahead. Tick a step (`[x]`) in the same commit that finishes it.


## People's pictures (faz5/avatar, owner 26.11.2026: "extract the photos of Asena, Ahmet, Gökçe and Selen from the website … change manually by individuals" and "the photo of the lawyer must show everywhere someone is owner/responsible")
- DONE in code with tests (tsc, katman, renk, vitest; under heavy machine load only timing tests of the hukuk screens time out and pass alone). NOT merged, NOT deployed.
- Part A: four portraits taken ONCE from the firm's public team page https://kolancoskuner.av.tr/ekibimiz/ (`wp-content/themes/kolan-coskuner-dogan/assets/img/team/{asena-dogan,ahmet-bayram,gokce-coskuner-bayram,selen-kolan-imir}.jpg`, 900x1125 JPEG, 59-91 KB), identified by the names in the page's own image alt text, checked by eye; cut square on the face to 256x256 JPEG q80 (12-17 KB each, `src/assets/avatars/*.jpg`; `sips` cannot write WebP, so JPEG). `src/alan/kisi/varsayilanFoto.ts` matches a written name (folded, titles out, second surname optional, first name + surname initial, never first name alone). The firm's fifth person on that page (Şevin Kolan Gedik) was not asked for and not taken.
- Part B: kit part `ds/Avatar.tsx` (xs 20 / sm 24 / md 32 / lg 48, tone from `--ton-*`, `avt*` css in `gorunum/avatar.css`); `ui/app/KisiAvatar.tsx` (`KisiAvatar`, `KisiEtiketi`) resolves a value through the person directory (`rehber.resim`: own photo, built-in, initials; `RehberSaglayici` builds it once from EKİP). Placed in: rail profile, Bugün greeting and Herkes rows, dosya list rows (+ müvekkil rows), dosya header and müvekkil header (replaced the initials chip), görev and not rows, Takvim list rows and the entry window, Sonuçsuz duruşmalar, KayitSecici, belge rows and preview, Sürümler, müvekkil Genel hareketler, Denetim, the team list. NOT shown: Mali (no person is shown on those rows today), süre rows (no person field on them), calendar grid cells (too small, the window shows it).
- Part C: EKİP gets an OPTIONAL column FOTOĞRAF (contract `docs/sozlesme/baglanti-dosyasi.md`, düzen step 79 `baglanti.ekipFotograf`; read defensively, `foto_sutunu_yok` when the file has none). Command `ekipFoto` (own photo only; a yönetici may only clear another person's). Ayarlar › Ben › Profil: Fotoğrafı değiştir (type, size, real file bytes, decode and dimension checks, drag + zoom, 256 px WebP/JPEG within 30 KB and 45,000 characters, never SVG), Varsayılana dön; Büro ve ekip: picture per person + "Fotoğrafı varsayılana döndür" for the yönetici.
- Seen in a real browser (the made-up office, desktop and phone width, light): the upload window with a generated test picture, save, the rail, Bugün greeting, görev row, team list, Ben card. NOT seen: dark mode, a real photo of a real person on screen, dosya/müvekkil rows and headers with a sorumlu (the made-up office has none), the Takvim, belge and Denetim placements (tests only), a real office sheet.
- Still to do by the main session: run the yönetici's düzen on the copy so EKİP gets FOTOĞRAF; walk the screens above with real data.
## Security: page and CI (faz5/guvenlik-sayfa, independent audit 26.11.2026) — DONE on the branch, NOT merged, NOT deployed

Fixed with tests first: M-02 (CI split, `npm ci --ignore-scripts`, pinned actions, digest-pinned Dockerfile), M-03 (encrypted drafts and
waiting list, "Ortak bilgisayar"), M-04 (privacy gate masks IBAN/phone/T.C./VKN/card/e-mail with restorable labels), M-05 (fenced data,
facts guard no longer trusts hostile text), M-07 + L-08 + L-09 (test-only picker/account reader/`?kaynak=` folded out of the published
page; `araclar/boyut.mjs` reads hosts and calls in the whole script), L-01..L-05. M-01 and M-06 belong to the relay branch.
Details, the Google-side condition the owner must check and the list to WALK ON A TEST COPY FIRST: `docs/devir/GUVENLIK-DENETIMI.md` › "Page and CI".
Open: merge with `faz5/guvenlik-relay` (the file `docs/devir/GUVENLIK-DENETIMI.md` and `Dockerfile` may conflict: keep both); walk the
list; then the owner's word to publish.

## Drafts kept per person (faz5/taslak-kalici, owner 26.11.2026: "keep drafts after Çıkış: YES, per person")
- Done in code and tests (tsc, katman, renk, full vitest green when the machine is not loaded; under load 38 two timing tests time out on their own and pass alone): on Çıkış or a change of person the unsaved drafts (changed or never saved; not those already in Drive) are written to this device under `kcd2:taslaklar:<e-posta>` (`taslakKalici.ts`), memory is emptied, the same person signing in gets them back. 30 days dropped on load, 25 per person (oldest dropped, a quiet note), 5 versions kept, corrupted JSON and a refused store never break Çıkış ("Taslaklar bu cihazda saklanamadı"). Ayarlar › Ben › Bu cihaz: "Taslaklarımı bu cihazdan sil" (confirm pop-up, never Drive).
- NOT seen in a real browser (Çıkış, second person, return, phone width). Main session to walk it. Not merged, not deployed.
## Clean start + Hukuki gündem links (owner, 26.11: "I do not want to see old things … from today onwards what is missing I would care about"; branch `faz5/temiz-baslangic`)
- DONE (tests first; `npm run kontrol` exit 0; NOT yet walked in a real browser by the main session, NOT merged): one office setting `temizBaslangic` (AYARLAR, a `YYYY-AA-GG` JSON string, default 2026-11-26, changed by the yönetici in Ayarlar › Veri › "Temiz başlangıç", which also has "Eski kayıtlar: N eksik bilgi" opening the list of what the date took out). One pure function `yeniMi(kayitTarihi, baslangic)` in `src/alan/temiz/baslangic.ts` (no date or an unreadable date = old; an instant with a zone is judged by its Istanbul day). Nothing is deleted or hidden from search; records only stop being nagged about.
- CHANGED to use the start date (a nag about missing information, by the record's own date): Bugün "N eski duruşmanın sonucu girilmemiş" and the row flag "Sonucu gir" (hearing date); Bugün "N veri bulgusu" (a finding counts only through its record's date: dosya açılış for "müvekkili bulunamadı", "Sıradaki işi yok" and a repeated KCD NO; müvekkil OLUŞTURMA for "olası aynı müvekkil"; a finding with no date, e.g. a row without a number, is old); the Eşleşmemiş buttons and the Mali Özet badges (row date, else its month; older rows wait behind a quiet "Eski kayıtlar · N" button and stay in the pop-up list); "Müvekkilsiz dosya" (dosya açılış).
- LEFT ON PURPOSE (deadline, money or sync signals, not missing data): süre yaklaşıyor, Geciken (overdue süre/görev) and Gözden geçir, Vadesi geçti / Gecikti payments and taksit, unpaid fees, "Müvekkile bildirilmedi" (a duty from new events), "Tabloda değişti", "Yazılamayan değişiklik", "Bir kayıt ofis dosyasından silinmiş" (a change of this device is never hidden). Placeholder words inside one record ("Müvekkil girilmemiş", "Aşama girilmemiş", "Ayrıntı girilmemiş") are not counters and stay. The aktarım report ("Son 14 günde … sonucu girilmemiş", "Eşleşmemiş" tab) is an import preview and stays.
- The made-up office (`sahteBaglanti.json`) stores 2000-01-01 so the old screens' tests keep their meaning; test rows that are nagged about now carry a date (an undated row is old).
- Hukuki gündem links: `GazeteMadde.url` is filled from the issue page's own link (resolved against that day's `resmigazete.gov.tr/eskiler/YYYY/MM/YYYYMMDD.htm`); `maddeBaglantisi` = the item's own link if it is on an official host (resmigazete, anayasa, mevzuat, yargitay, danistay, kararlarbilgibankasi.anayasa; http/https only, no login part), else the day's issue built from the item's date, else plain text. No path is ever guessed. Bugün card and Hukuk › Gündem rows are links (`target=_blank`, `rel="noopener noreferrer"`, ≥44 px row, focus ring, external-link icon).
- Still to do by the main session: walk Bugün (desktop + phone) with real data, Ayarlar › Veri card, a Mali page with old and new unmatched rows; then merge.

## Editor layout round 2 (faz5/editor-yerlesim-2)
- Done (tests + `npm run kontrol` exit 0): phone open draft hides page title row AND bottom tab bar (body class `belge-acik`; header back arrow `Dosyaya dön` is the way out; chosen over auto-hide on scroll); closed dock row 44 px; dock closed on every draft and never opens on resize; paragraph pill no longer forced by the old `top: auto !important` corner rule; dock content bottom padding + safe area, primary action rows sticky; header title shrinks first, status chip is "Taslak" below 900 px (full text in tooltip), never cut; Yeni > Belge sheet no sideways scroll.
- NOT seen in a real browser: paper scroller >= 65 % at 390x844, pill beside the caret paragraph, sticky action rows in the open dock, header at 800 px. Main session to walk these.

## PHONE / CLOUD HANDOVER 26.11.2026 ~08:20 (START HERE — follow THIS list, not the first unticked box further down)

The owner closed the laptop and steers from the phone. Work in a cloud session, which has no `gcloud`, no office copies and
no Google sign-in. Work on `faz5/*` branches and merge them into `faz5/entegrasyon`. **NEVER push `main`**, because that
publishes the live site. The laptop session publishes later, on the owner's word. The 12-hour autonomy window ended
~10:30 on 26.11.

Rules: AGENTS.md + CLAUDE.md, especially these:
- Nothing ever deletes a Drive file.
- Nothing billable is switched on.
- A defect fix starts with a failing test.
- `npm run tam` is judged by the exact text `exit=0`, never by a grep that also matches `exit=1`.
- Golden rule: Sonnet helpers do the simpler tasks; the main session checks everything itself.
- Walk screens in the made-up build: `npm run sahte`, then serve `dist-sahte`, at 1366 and 390, light and dark.

Full brief: `docs/devir/BULUT-DEVIR.md`.

Look: `docs/devir/APPLE-ORNEKLER.md` with its samples, and `docs/devir/UI-ENVANTER.md`.

Many boxes further down are from Phases 0–4 and are overtaken: the relay, Cloud Run and the database replaced them. Do
not work on 0b, 2.x, 3.x, 4.1x, 4.2–4.4 or 4a.1b unless this list names them.

### STATE FOR THE PUBLISHING CLAUDE (written 26.11.2026 afternoon, laptop session) — READ THIS FIRST
- **PUBLISHED 26.11.2026 on the owner's word:** `main` = 8feec7a, workflow "Denetle ve yayınla" run 45777921703 = success, live = Cloud Run
  revision `kcd-hukuk-00095-4cc`; SECOND PUBLISH (Emsal null-field fix, main 0bc984e, run 45781377478 = success) => live = `kcd-hukuk-00096-m8q`, KCD_ADRES live. Live screens looked at (signed in, phone width): Dosyalar, Bugün, Mali Özet, Müvekkiller (traffic "latest" again, KCD_ADRES = the live address). Looked at after publishing (signed in, phone
  width): Dosyalar loads 400 davalar with stage chips. NOT yet looked at on live: the rest of the screens (the walk was on `deneme`).
  `faz5/entegrasyon` is AHEAD of `main` by the Emsal null-field fix (7182113) and notes: not published. `deneme` still runs 00097
  (older than live by the same commits).
- **THIRD PUBLISH 26.11 (owner's word): UYAP reading fixes, main 7e42241, run 45784133986 = success, live = `kcd-hukuk-00097-f8b`**, KCD_ADRES live. Live screens after this publish NOT re-looked at (code change was in the UYAP reader only; Hukuk › UYAP tab not tried on live with a real file). `deneme` (00097-til) is now older than live.
- **FOURTH PUBLISH 26.11 (owner's word): the calculator check, main 51959b4, run 45785939251 = success, live = `kcd-hukuk-00098-tgc`**, KCD_ADRES live. Tried on live (signed in): Süre hesabı HMK istinaf with arrival today → UETS served on the 5th day 01.12.2026, deadline 15.12.2026, hand-checked OK, "Onay bekliyor" shown; İhbar tazminatı, 01.01.2020–31.12.2022 (exactly 3 years), 30.000 TL, damga 0,759 % → 6 weeks, brüt 42.000,00, damga 318,78, net 41.681,22: hand-checked OK. NOT tried on live: the other ~66 calculators (veraset, gecikme zammı, zamanaşımı…). LESSON: a browser tab opened before a publish keeps running the OLD script until it is reloaded (my first ihbar try on an old tab still showed 8 weeks for exactly 3 years); lawyers with a long-open tab must reload (⌘R) after each publish — consider a "new version" banner.
- **26.11.2026 night, live = revision kcd-hukuk-00115-wdq (faz5/surum):** 166 figures and 75 office approvals loaded into the real database through Toplu içe aktar (read back equal; Ofis onayları 75 onaylandı, 0 bekliyor); fonts smaller (desktop about 13px like the sidebar, phone body 14–15px; test floors adjusted); money figures never cut off on a phone; the highlighted-words Agent (selection bar, 1–3 alternatives, Uygula/Geri al, facts guard) merged and tried live; office models set (Hızlı = Nemotron 3.5 Lightning, Ayrıntılı = Nemotron 3 Ultra) and a person with no own choice uses Hızlı. Rollback target if needed: kcd-hukuk-00111-dvp (database, before these) or 00107-rsg (old sheets).
- **DATABASE SWITCH DONE 26.11.2026 ~21:50 (owner's word "switch to the cleaned data"): live = revision kcd-hukuk-00111-dvp (branch `faz5/surum`).** The live app reads and writes ONLY the real database (`KCD_DB_ORTAM=canli`, `KCD_DB_CANLI=1`), loaded from the CLEANED copies ("KOPYA - …", not the raw originals of 22.11) with `araclar/ice-aktar.mjs --ortam canli --canli-yaz --yaz`: 7 files, every tab read back and equal; the copies had not changed since. Rehearsed before: staging load, backup and a restore on the real environment (data identical afterwards; the restore bug and the page-overrides-environment bug were fixed on `faz5/yedek-geri`, merged). Office account for approvals: `asenadogan@gmail.com`. ROLLBACK (loses edits made in the database after the switch; the sheets are NOT updated any more): `gcloud run services update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions kcd-hukuk-00107-rsg=100` (that revision reads the copies). The sheets are not edited or renamed by the program; ask the lawyers not to edit them. OPEN: paste `docs/devir/hesap-onay/rakamlar.json` and `onaylar.json` into Ayarlar › Ofis › Toplu içe aktar (yönetici); cloud pass (token rotation, firewall, Editor role, VM deletion protection, audit logs); repository clean-up (merge `faz5/surum` into `faz5/entegrasyon`, delete merged branches, remove worktrees); remove the extra OAuth redirect URI; billing trial ends about 22.02.2027.
- **PUBLISHED 26.11 late (owner's word): live = revision kcd-hukuk-00107-rsg** (security fixes relay+page, avatars, Excel export, calculator fixes, clean start, gündem links, office approvals list, greeting). Smoke: page 200, API 401 unsigned, CSP header present, no log errors; test tag `deneme` removed (test address 404). Everyone signs in once again (sessions 12 h / 2 h idle). ROLLBACK: `gcloud run services update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions kcd-hukuk-00105-dwd=100`. NEXT (single agent at a time, owner's order 26.11): (1) bulk-import tool + verified figures/approvals from `scratchpad/hesap-onay/*.md` (copy the six reports into docs/devir/hesap-onay/ first: they live only in the scratch folder), enter and approve; (2) database-only code on branch `faz5/surum`; (3) database-only Settings; (4) documentation and clean-up (RELEASE-PLAN G4/G5); (5) security re-audit; (6) rehearsal and switch night. Still open: remove the extra OAuth redirect URI for the old test address in the Google console; rotate the İçtihat VM token and narrow the firewall/Editor role (cloud audit C-01, C-02, C-05; needs a quick cloud pass).
- **OWNER 26.11 late: (1) TEAM PHOTOS** extracted once from the Kolan Coşkuner site (Asena, Ahmet, Gökçe, Selen), shown as a small Avatar wherever a person is owner/responsible (dosya, müvekkil, duruşma, süre, görev, takvim, belge, sürümler, denetim), each person can change their own (branch `faz5/avatar`). **(2) G3 IS DONE BY CLAUDE CODE:** verify, enter the 2026 figures, approve calculators with a source note, put the standard templates in the folder (see RELEASE-PLAN G3). **(3) SECURITY HARDENING (G2b)** with three independent audits (relay, page, cloud + live probe) then fixes. Reports in `docs/devir/GUVENLIK-DENETIMI.md` and `docs/devir/HESAP-ONAY-KAYDI.md`.
- **RELEASE PLAN (owner, 26.11 night: "the database part is activated once all things are done, it is the last task so after that it stays clean; GitHub and the folder must also be clean, with product documentation and change log, think as a product release to the end user"):** see `docs/RELEASE-PLAN.md` (gates G1 feature freeze → G2 every screen walked → G3 office confirms figures → G4 documentation set → G5 repository, folder and cloud clean-up → G6 release candidate + dress rehearsal on a staging database → G7 cut-over night LAST → G8 first weeks). It WINS on ORDER over the two sections below: the final clean-up comes BEFORE the cut-over, and the shipped code is already database-only (built on the release branch `faz5/surum` cut at the feature freeze; the new Settings is database-only with NO temporary Sheets section, the live Sheets version keeps its Settings until the night) (the Sheets reading code is removed from the release; rollback = the previous revision plus the frozen sheets), so step 3 of the LAST TASK ('Sheets path stays readable for one month … then removed from the code') is replaced. The five open decisions were ANSWERED by the owner on 26.11 night (order: clean-up first and cut-over last; Sheets code removed from the release; WhatsApp group for support; the owner alone rehearses; the old 1.0 folders are already deleted) — recorded at the end of that file.
- **OWNER 26.11 night: NO Cloud Scheduler (question 4).** The nightly backup of the database into Drive (`yedek.mjs`, route `POST /aktarici/db/tablo/yedek`, folder '9- KCDAI / Yedekler') is started by the FIRST signed-in yönetici page of each Istanbul day, exactly like the daily rate check (at most once in 24 h; a same-named workbook means the day is done; the check is one Drive list). No new Google service, no cost. Built together with the database switch (before it, the real data lives in the Sheets, which Google versions). If nobody opens the app one day nothing changed, so no backup is needed that day. Show 'Son yedek: <tarih>' and a 'Şimdi yedekle' button in Ayarlar › Veri.
- **OWNER'S DECISIONS on the nine questions (26.11 evening):** agreed with the recommendations except: (7) the case-law disk IS shrunk (100 GB → 40 GB, old disk then deleted so it stops billing) and (6) NO TCMB key (official rates stay typed by hand; the avans series code `TP.APIFON4` stays "doğrulanacak"). To build, in order: backup nightly (4, needs owner's last look at Cloud Scheduler cost), office checklist (8), drafts kept per person after Çıkış (5), Müvekkil "Aktif" chip only when not Aktif (3), print esas "2026/41 E." only for plain year/number else as typed (1), İçtihat Düzelt/Aramadan çıkar to Yönetim (2), the DB switch on a quiet weekend after 4 and 8 (9).
- **CASE-LAW MACHINE NOW IN BELGIUM, DONE AND VERIFIED (26.11 night):** VM `kcd-ictihat` (e2-standard-2) is in europe-west1-b with the 40 GB disk `kcd-ictihat-be` (internal 10.132.0.2); Cloud Run (live 00099) uses `KCD_ICTIHAT_ADRES=http://10.132.0.2:8765` and `KCD_ICTIHAT_VM=projects/kcd-hukuk-515707/zones/europe-west1-b/instances/kcd-ictihat`; the wake-up role was re-bound to `kcd-aktarici`. Same search on both machines gave 9,820,145 Yargıtay decisions and the same answer before the old ones were deleted. DELETED (owner's word): US VM, 100 GB and 40 GB US disks, the temporary snapshot. Checked after: one VM, one disk, no snapshots, no custom images. Everything of ours runs in europe-west1 (Cloud Run, bucket, VM, disk); Sheets/Drive are Google's own; secrets use Google's default replication (not yet changed). A search through the live app by the owner was not seen by me.
- **NEW TAX CALCULATORS (26.11 night, merged into entegrasyon, tam exit 0, 4303 tests, NOT published):** KDV hesabı, Serbest meslek makbuzu ve stopaj, Gelir vergisi (yıllık tarife); two new Resmî tablolar (KDV oranları, Stopaj oranları). WALKED in the fake build: KDV only (1.000 TL at %20 = 200 / 1.200, correct; look is consistent). The duplicate-figure defect (KDV and gelir vergisi sub-lines) is FIXED. ALSO WALKED: makbuz/stopaj (1.000 brüt, %20/%20 → stopaj 200, net 800, KDV 200, toplam 1.200, ödenecek 1.000: correct; empty-table banner shown) and gelir vergisi in its EMPTY case only (banner, fields). NOT WALKED: gelir vergisi with a full tariff on screen, narrow width, dark/other looks, the two new tables' entry screen in Resmî tablolar. Not built: depozito/teminat (no rule in the repository), damga for kira/taahhütname/beyanname. Office must enter the 2026 KDV and stopaj rates and check the gelir vergisi year (rows 17–22 of OFIS-ONAY-LISTESI).
- **NOT YET SEEN ON SCREEN (26.11 night):** the İçtihat On/Off switch (`MakineDugmesi`) is merged into entegrasyon (tam exit 0, 4284 tests, 30 journeys) but appears only when the page is served by the relay with a signed-in person; the fake build shows the local connect form instead. The owner or a laptop session must open the live app after the next publish: status text, Aç / Kapat (with the confirmation), the off-state line in İçtihat search, narrow width, the four looks, light/dark, and one real start and stop. NOT published yet (live = 00099, which still has the old auto-wake page).
- **AGENT ON DRAFTS, SLICE 2 (26.11 night, merged into entegrasyon, tam exit 0, 4325 tests, NOT published):** `sablonUyum.ts` (check + restore, pure), the line 'Şablona uygun' / 'Şablondan ayrıldı · N yer' with Düzelt and Geri al under the paper, Ctrl/Cmd+J opens the Agent box on the paragraph under the caret, last 10 instructions per person kept on the device. NOT SEEN ON SCREEN (the fake build needs office data to make a şablon draft: do it on the live app or with the journey data): the line, Düzelt, the shortcut hint, the history chips, new CSS `.bw-sablon` / `.bw-gecmis`, narrow width, dark. FORMER FLAW, FIXED (branch `faz5/duzelt-fix`): Düzelt now puts back ONLY the fixed text and keeps the value typed in each open part (also with several open parts, and a rewritten start or ending), found by the fixed pieces that survived; where the open part cannot be told for certain (the rewritten text shows up twice, or too little of it is left) nothing is guessed: the template's paragraph comes back, the line says 'N yer elle kontrol edilmeli' and shows the paragraph's earlier text under it (Geri al brings it back). Not seen on screen. Drafts made before this change have no template and show no line. NOT BUILT: 'Bu iddiayı güçlendir' (needs the owner's yes: sends more text to the model), scenarios 3–6 and 8–10.
- **AGENT SCENARIOS, DEFECT FIXES (26.11, branch `faz5/guclendir-duzelt`, kontrol exit 0, NOT merged, NOT published):** found by the owner on the real test copy with the real model. DONE in code with tests first: (1) a refusal is never a version: the prompts make the model start such an answer with `YETERSIZ_KAYNAK: <reason>`; `yanitiCoz` treats that marker, an explanation/apology sentence (`üretilememektedir`, `yer almamaktadır`, `yer verilmemiştir`, `maalesef`…), a text under 15 characters or one sharing no key word with the selection as NO version; the panel shows `Bu kararlar iddiayı desteklemiyor: <reason>` with `Başka karar ara` and `Kararları değiştir` and no Uygula (same guard for `Karşı tarafa cevap`: `Model bu paragrafa cevap üretemedi: …`); (2) search: the claim's own concepts lead (lexicon extended with rent, eviction, consumer, labour terms; dosya subject only a tiebreaker; TBK 344 added for rent concepts), the source defaults to Yargıtay (Danıştay for administrative papers, every source only when the paragraph speaks of anayasa / temel hak / bireysel başvuru / norm), one automatic retry with the two strongest terms when under 3 results or a weak best score (`Sorgu genişletildi: …`), score and matching terms under each decision chip; (3) all three panels show `Model düşünüyor… N sn` and, after 60 s, `Yavaş model; Durdur ile vazgeçebilirsiniz.`; (4) `Taslağı gözden geçir` shows rows with a coloured label (Eksik / Tutarsız / Dayanaksız), grouped, with `Git` when a paragraph is named (also read from `3. paragraf` / `[3]` in the text, and from plain `Eksik:` lines). NOT SEEN ON SCREEN (desktop, narrow, light/dark, the new `.bw-sen-*` rules, with the real model); the score threshold (35) and the guard word list are guesses to tune on the real model; the real service's score scale was not checked.
- **TEST COPY WALK 26.11 night (revision 00107, tag deneme, 0 % traffic; live = 00100; owner signed in):** SEEN OK: Google sign-in on the Belgium secrets; the new sign-in page (light + dark, card, app blue button); İçtihat tab with the switch (Hazır / Kapat sheet / real stop and real start of the Belgium VM; Kapalı / Aç; off-state line with its own Aç); a real search through the Belgium machine (15 results) with the 'Yargıtay' source label on every card; fluid type (body 16.0 px at 360, 13.8 at 900, 15.6 at 1600; step at the 600 px layout change); KDV and makbuz calculators in the fake office. FIXED during the walk: the chip flashed back to the old state after Aç/Kapat (relay now trusts the press for 45 s). NOT SEEN: everything that needs a model (Şablona uygun line, Düzelt, Ctrl+J, history chips, the four Agent actions, the emsal search box with chips): the owner's real clients are in the real dosya list and the walk would have sent a real client's details to the model; walked only to the draft editor in the made-up office (unsaved draft works, Agent tab says 'Asistan henüz hazır değil' without a model). ALSO SEEN: on a phone the editor's format toolbar takes half the screen. Dark mode and 360 px of the other new screens, gelir vergisi with a full tariff: not walked.
- **PUBLISHED 26.11 night (owner's word "Yes, publish"): live = revision kcd-hukuk-00105-dwd (commit 50f2774 of faz5/entegrasyon; `main` NOT pushed by this session).** Deployed with `--no-traffic` and the live KCD_ADRES, then `update-traffic --to-revisions kcd-hukuk-00105-dwd=100`; smoke: page 200, API 401 unsigned, no errors in the logs, the new sign-in page is served; settings of the revision checked (live address, Belgium VM `http://10.132.0.2:8765` + zone europe-west1-b, the five `-be` secrets). ROLLBACK in one command if needed: `gcloud run services update-traffic kcd-hukuk --region europe-west1 --project kcd-hukuk-515707 --to-revisions kcd-hukuk-00100-tbx=100`. Tag `deneme` REMOVED (owner's word, 26.11 night): the test address returns 404, live stays 100 % on 00105. STILL OPEN: remove the extra OAuth redirect URI `https://deneme---kcd-hukuk-17788212540.europe-west1.run.app/aktarici/geri` from the OAuth client 'KCD aktarici' in the Google Cloud console (APIs & Services › Credentials; cannot be done from the command line). NOT SEEN after publishing: a real sign-in on the live address and the live screens (needs the owner to sign in); the case-law machine is ON and bills until someone presses Kapat.
- **TEST COPY 00109 WALK (26.11 night, tam exit 0, 4522 tests + 2 skipped, 30 journeys; NOT PUBLISHED, live = 00100):** SEEN OK on the real test copy with the owner signed in: the 8 document types in the new dialog (grouped, described, nothing preselected; phone: one column, footer visible); Cevap dilekçesi opens with its own structure; phone editor 390x844: paper scroller 674 px = 80 % of the screen (page title and tab bar hidden while a draft is open; dock closed by default), one-row header with back arrow, toolbar at the bottom; İddiayı güçlendir: query from the claim ('emsal kira', 'fahiş kira', 'kira bedeli', TBK 344), source Yargıtay by default, 5 relevant Yargıtay 3./6. HD decisions with scores, top 3 ticked, FULL decision texts fetched (~4,800 characters sent, 'Kullanılan kısım' boxes), the real model (nvidia/nemotron-3-ultra) read the passages and answered with a reasoned refusal (they do not support the one-sided test claim) shown as 'Bu kararlar iddiayı desteklemiyor' with 'Başka karar ara' / 'Kararları değiştir' and no Uygula; Şablon klasörü: the owner picked 'KCD Hukuk şablonları' in the new chooser (mapping written, card shows 'Değiştir' / 'Eşlemeyi kaldır', Şablonlar tab says '0 şablon · klasör: KCD Hukuk şablonları'). OWNER DECISION: the 'Karşı tarafa cevap' button is hidden (`CEVAP_ACIK = false` in BelgeSenaryo.tsx; the free Agent box writes replies; its 3 UI test groups are skipped meanwhile). FIXED after the walk: the model's 'ek0/ek1' labels in the refusal reason are shown as the decisions' own names. NOT SEEN: a real template file read ('Bununla yaz' needs a file in the template folder); the Şablona uygun line after an applied edit on the new types; dark mode and 360 px of the new screens; gelir vergisi with a full tariff; the Agent bar at 390 px with the dock open.
- **SECRETS NOW BELGIUM-ONLY (26.11 night, owner's yes):** the five secrets were copied (hash-checked identical) to `kcd-anahtarlar-be`, `kcd-ictihat-anahtari-be`, `kcd-istemci-sirri-be`, `kcd-ofis-jetonu-be`, `kcd-oturum-sirri-be` (user-managed, europe-west1, same IAM incl. the relay's add-version rights), Cloud Run revision 00100 points at them (env `KCD_OFIS_GIZLISI`, `KCD_ANAHTAR_GIZLISI` hold the new names), the old multi-region ones are DELETED. Smoke test: page 200, API 401 unsigned, startup log shows the sign-in addresses. NOT SEEN: a real Google sign-in and a key save by a person. The test tag `deneme` (revision 00097) still names the OLD secret names and will not start new instances: remove the tag in the test-revision clean-up. Every resource of ours is in europe-west1: Cloud Run, bucket, image repository, VM, disk, secrets.
- **OWNER ASKED 26.11:** a switch in the app to turn the case-law machine ON or OFF by hand and show its real status, instead of it switching itself off (`uyku` in ictihat.py) and waking on its own. **BUILT 26.11 on `faz5/ictihat-makine` (not merged, not published, not looked at in a signed-in browser):** the relay reads the real state (`GET /aktarici/ictihat/makine`: kapali / kapaniyor / baslatiliyor / isiniyor / hazir) and starts or stops it only on a person's press (`POST makine/ac`, `POST makine/kapat`, stop only, once a minute); the heartbeat and the search no longer start it; the İçtihat header has one Aç / Kapat switch with a confirm pop-up, and a search screen with the machine off shows one line with Aç. The VM's own auto-sleep timer is OFF on purpose (`hizmet/ictihat/KURULUM.md`).
- **OPEN LISTS HANDED OVER 26.11 (owner: "add to the plan or let an agent check how to fix"):**
  - *Calculators* (session `verify-every-calculator`, branch `faz5/hesap-2`): office must confirm or enter: new AAÜT in force 03.11.2026 (code still has the 2025 test figures); veraset table needs cumulative bracket limits; infaz method (code 365-day years vs TCK m.49 360); release day and the 4.6.2025 cutoff for 1/10; kıdem tavanı 01.07–31.12.2026 (press only); which life table and technical rate courts accept for destek (TRH-2010/PMF-1931 not found, tests use a made-up table). Limits of that check: official mevzuat.gov.tr texts could not be read (secondary sources), no screen opened in a browser (the veraset card with its 4 new fields is the first to look at), 2025 and 2028+ bayram days missing in `src/cekirdek/sure/tatiller.ts` (some 2025 dates wrong), no stand-alone KDV / stopaj / gelir vergisi / damga / depozito calculator (gap, not a wrong number). The agent was asked to fix what is fixable, prepare `docs/devir/OFIS-ONAY-LISTESI.md` for the rest, and design/build the missing pure-arithmetic calculators. "Ofis onayı bekliyor" stays.
    - **Update (branch `faz5/hesap-3`, not merged):** A done: bayram days (Ramazan, Kurban, arife) added to `tatiller.ts` for 2025, 2028, 2029, 2030 with tests; 2025, 2028, 2029 now complete; 2030 stays UNCERTAIN (Kurban 13-16 Nisan 2030 only calculated, the check tool disagrees) so the program still warns for 2030. B done: `docs/devir/OFIS-ONAY-LISTESI.md` (one table for the office to tick). Left: NEXT CALCULATOR TASK = build the missing stand-alone KDV, stopaj, gelir vergisi, damga and depozito (TBK 342) calculators (gap, not built); the office still has to enter/confirm the list; no screen walked in a browser.
  - *Agent on drafts* (branch `faz5/agent-sablon`, not merged): DONE in code and unit tests: pure `sablonaUygunMu` / `sablonaGeriDon` (`src/alan/belge/sablonUyum.ts`, 14 tests: unchanged, open part filled, fixed word changed, fixed paragraph deleted, paragraph added, heading role changed, numbering changed, language switched, dosya names corrected); a draft made from a şablon keeps its template (`kalip`); after the first applied Agent edit one quiet line under the paper says "Şablona uygun" or "Şablondan ayrıldı · N yer" with "Düzelt" (fixed text back, open parts kept) and "Geri al"; Ctrl/Cmd+J opens the Agent box on the paragraph under the caret (hint in the box); the last 10 instructions per person stay on the device (`kcd2:agentTalimat:<e-posta>`, no sheet write) as chips under the box. NOT done: nothing of this was walked in a browser (desktop, narrow, light/dark); the check compares words only (a restored paragraph whose fixed ending was rewritten gets its open value back as the "[DOLDURULACAK]" mark); a draft made before this change has no template and shows no line; AGENT SCENARIOS (a)–(d) (26.11, branch `faz5/agent-senaryo`, owner said go; kontrol exit 0, NOT merged, NOT published): DONE in code with tests: one compact segmented control under the paper (`BelgeSenaryo.tsx`, prompts + guards in `src/alan/belge/agentIstem.ts`, tests with a fake model, no real call): (a) "İddiayı güçlendir" searches the İçtihat service the window already has (the selected words, else the paragraph), shows the decisions as chips (click removes one) and the line "Seçili metin ve N karar özeti gönderilir", only then asks the model for 1–3 versions that may cite only those decisions; with no İçtihat it says "İçtihat kapalı; önce açın." and sends nothing; (b) "Karşı tarafa cevap" (selected or pasted paragraph, reply added as a new paragraph in the draft's style); (c) "Taslağı gözden geçir" (whole draft sent, said in the note; list of observations, each jumps to its paragraph, text never changed); (d) all of it works on a draft not saved to Drive and writes nothing to a sheet or Drive. Every version passes the facts guard (a figure, date, amount, decision number or capitalised name found in no source is refused and the version is not shown; a heuristic) and, for a şablon draft, a check that it does not leave the şablon; Uygula puts it in as one undo step and one line in Sürümler, Geri al takes it out. NOT SEEN ON SCREEN: everything above (desktop, narrow, light/dark, the new `.bw-sen*` CSS, the chips, the segmented control with three long labels at phone width), and no real model or real İçtihat service was called. NOT done: the guard is word/figure based (a rewritten fact in other words passes); (a) cites from the short ementa the search returns, not the full decision text; (b) inserts after the caret, not after the other side's paragraph if it is elsewhere. Scenarios beyond these four (earlier list 3–6, 8–10) are undefined in the repository: TO BE NAMED BY THE OWNER. EMSAL SEARCH WORDS (26.11, branch `faz5/emsal-sorgu`, owner request: the Agent must know what the written context is, find the words properly OR let the lawyer type them): DONE in code with tests: pure `emsalSorgusu(secim, baglam)` (`src/alan/belge/emsalSorgu.ts`, 16 tests: labour, family, enforcement, criminal, short selection leaning on headings/subject, nothing usable) derives a short query (two or three legal concepts from a lexicon of about 55, one article as "4857 sayılı İş Kanunu 17", else the plain content words; party names, dates, amounts, dosya numbers and filler left out; the service joins words with AND so the query stays short) and the chamber the paper implies; the "İddiayı güçlendir" panel shows it in an editable box "Aranacak ifade", removable chips, the chamber chip, a source select (Tümü/Yargıtay/Danıştay/Emsal), "Yeniden öner" and "Ara"; the chamber is only a hint (searched again without it when it finds nothing); works with nothing selected (lawyer types); empty derivation says "Aranacak ifade bulunamadı; yazın." and focuses the box; searching never calls the model. NOT SEEN ON SCREEN (desktop, narrow, light/dark, the new box, chips and select); the lexicon is hand-made (a concept not in it falls back to plain words); a manually typed query that has an inflected word may match less than its stem; no real İçtihat service was called.
- **CALCULATOR CHECK (was) merged into `faz5/entegrasyon` (ccb6c87), not yet published at that time:** all ~68 calculators checked by hand-worked examples, 12 defects fixed (details and the list the office must confirm: `docs/devir/HESAP-DOGRULAMA.md`). tam exit=0 on the merged tree (checked by the laptop session itself). No screen was walked after the calculator changes: before publishing, open Hukuk › Hesapla and try a few calculators (ihbar, gecikme zammı, veraset, zamanaşımı) in the browser. The new AAÜT (in force 03.11.2026) is still to be typed into Resmî tablolar by the office/yönetici. 2025 bayram days are missing in `src/cekirdek/sure/tatiller.ts`.
- (The notes below say "live = 00091, unchanged": that was true until this publish.)
- **Branch to publish: `faz5/entegrasyon`** (contains everything incl. the phone session's U3/U4/U9/U10 and A2 work). `npm run tam`
  = `exit=0` at the last code commit (a0f2852 + the 2+2 Mali fix). Live `main` = d78dc2c (revision 00091) is UNCHANGED.
- **The same build is on the hidden test version**: Cloud Run revision `kcd-hukuk-00097-til`, tag `deneme`, 0 % traffic, address
  https://deneme---kcd-hukuk-17788212540.europe-west1.run.app (own KCD_ADRES set; Google sign-in works there). Live traffic is now
  PINNED to `kcd-hukuk-00091-jkg` (was "latest"); `npm run yayinla` / the workflow deploys and moves traffic itself as before.
- **Walked on the test version, real data, signed in, read-only:** see "26.11.2026 walk" under A1/A2 below. Ticked: U3, U4, U9, U10
  (each with what was NOT seen). One fault found and fixed: Mali Masraf tile amount cut at 1000 px (tile rows of four go 2 + 2 below
  1200 px, `mali.css` + test in `maliTablo.test.ts`).
- **NOT looked at (do these before or right after publishing):** dark mode (app theme is per device, ignores the browser), print sheet
  "E.", arabuluculuk toplantı colour in real Google Takvim, Dosya side panel with a draft behind the Agent, anything that writes,
  Bugün "Benim" with mixed spellings.
- **Not started:** A item 3 (walk U12, U18, U19, U34), item 4 (UYAP GELEN tab, PDF text via relay), item 5 (değer artışı calculator
  on `yi-ufe`), item 6 (clean-up + product documents). The nine owner questions in `docs/devir/DEVIR-2026-11-26.md` §5 are
  UNANSWERED — ask before building anything that touches them.
- **Clean-up still owed (owner's condition):** remove tag `deneme` and the extra OAuth redirect URI when the test version is no
  longer used. The Cloud Run service has `deneme` at 00097 and live pinned at 00091.
- **Publishing:** only on the owner's word. Fast-forward `main` to `faz5/entegrasyon` on the laptop; the workflow sets the live
  address and moves traffic. Check live afterwards.
- **Side question answered (research only):** hosting everything in Turkey — see `docs/devir/BARINDIRMA-TURKIYE.md` (app + db + İçtihat fit on
  one Istanbul VPS ≈ 700–1,500 TL/month; Google Workspace and the model cannot move; recommendation: not now). Owner decides.
- **U34 scan 26.11:** program-talk scan of 13 screens on the test version found nothing (one "Google Sheets" in the yönetici-only Veri kaynağı card). U12/U18/U19 (resizing, tables, parts) NOT yet walked.
- **Bug report 26.11 (owner): "gave the dilekçe to the Agent, in Emsal the program crashed".** Not reproducible in the made-up build (script run: Dilekçe yaz → Belge olarak aç → Emsal bul → Taslağa ekle works, no console error). Likely cause found in the code: the case-law service returns null for an empty esas/karar/tarih/court and `atifMetni` called `.trim()` on it. Fixed at both ends with tests (`servis/ictihat.ts`, `alan/belge/atif.ts`); tam exit=0. NOT confirmed against the real service; if it crashes again, ask for the exact steps and the red error text (browser console).
- **Owner rules for the Agent on drafts (26.11, sent to the session `agent-secili-metin`):** (1) a şablon is followed 100 % in format AND language (fixed text, headings, numbering, styles stay; Agent fills only open parts; "Şablona uygun" check after each edit); (2) design from a lawyer's working day (rewrite a selection, strengthen a claim with emsal on the selection, reply to the other side, whole-draft review, works on unsaved drafts). Not built yet.
- **Gotchas learned today:** `faz5/u-tarama` is checked out in `.claude/worktrees/agent-a283b3a612e443c32` with stray staged edits
  (not from this session; do not commit from there). The tam unit step takes ~40 s on the laptop (the 2-core cloud machine was the
  slow one). Media queries must sit on 599/899/1199/1599 (`kirilimlar.test.ts`). macOS `sed -i` needs `''`; use python for edits.

### Agent on highlighted text (branch `claude/vigilant-elgamal-bb3f45`, 26.11.2026, from entegrasyon 8feec7a)
- [x] Selection bar (5 actions + "3 seçenek" + free text + recent instructions), 1–3 alternatives old/new, Uygula (swap between
  alternatives), Geri al per application, one Sürümler line. Pure part `src/alan/belge/secimAgent.ts` (+test), screen
  `SecimAgent.tsx`, `secimAgentKanca.ts`, `BelgeSecimAgent.test.tsx`. The request goes through `asistanIste` → gate like all others.
- `npm run tam` exit=0. Walked on the made-up build (`?sahte=model`, desktop 1280 and phone 390): select → bar → 3 seçenek → Uygula → Geri al, no console errors.
- NOT looked at: a real model giving three versions (the made-up model gives one), dark mode and the other looks, the small dock window,
  a real device's touch selection handles. Instruction history is kept only while the page is open (not saved to the sheet).
- Added after the owner's desk-work note: facts guard (numbers, dates, amounts, esas/madde numbers missing from a version are named before Uygula),
  şablon guard (fixed parts touched are named; edit keeps each paragraph's role/alignment/indent, tested; the screen says plainly that the
  şablon's fixed wording and language are NOT checked automatically in this slice), Esc closes the bar.
- NEXT SLICES (not built): 2 "Bu iddiayı güçlendir" (Emsal bul on the selection + Taslağa ekle at that place; needs the owner's yes: sends more to the model);
  3 reply to the opponent's paragraph point by point; 4 "Eksik var mı?" whole-draft review; 5 Atıf kontrolü from the bar; 6 tone/format by court
  and kind + lawyer's style examples; full şablon fidelity check ("Şablona uygun" / list + Düzelt, per-template tests); 8 compare/accept sentence by
  sentence; 9 keep typing while it thinks (partly: only the Durdur exists) and offline line; 10 one plain line of what was sent; a keyboard shortcut to
  open the bar; persistent instruction history.
- Not built (owner's list): review of the whole draft (gaps, contradictions, missing evidence, citations); persistent instruction history.

### State
- LIVE = origin/main d78dc2c = Cloud Run revision kcd-hukuk-00091.
- `faz5/entegrasyon` is ahead of live by:
  - 84479e6: list-card headers wrap on a phone; unit tests pass, tam not run
  - this handover note
  - the removed stray file `src/alan/bugun/sorgular.test.ts-E`
- What went live today: `CHANGELOG.md`.

### A. Code work the cloud session can do now, in this order
1. **Finish branch `origin/faz5/u-tarama`** (helper WIP e472a42, NOT checked: tam and tsc were not run). Merge
   `origin/faz5/entegrasyon` into it first.
   - **U3, done in part (Display casing).** Names, courts, parties and esas go through `gorunenTaraf` /
     `gorunenMahkeme` / `gorunenEsas` / `tarafKisa` / `mahkemeKisa`.
     - Done on the branch:
       - Bugün (esas, court lines, "Olası aynı müvekkil")
       - Takvim items
       - Belgeler (dosya label, client)
       - the KayitSecici card
       - Mali › Anlaşmalar client cell
       - the Duruşma form dosya drop-down
     - Left to do:
       - Eşleşmemiş (window subtitle, drop-down options `s.ad · no`, dosya options `d.ad`, the `oneriAdi` chip)
       - Müvekkil page leftovers
       - print sheets (`src/alan/belge/kagit.ts`)
       - Mali Tahsilat/Gelir tables (check each, they may go through `adDe`)
       - Bugün leftovers
     - Leave raw on purpose:
       - the record's Bilgiler tab
       - `dosyaEtiketi` in `src/alan/kayit/kural.ts` (it is written into cells)
       - model context text
   - **U4, not started (One person directory).** "AD", "Asena" and "Asena Doğan Kalkal" must be one person in every
     grouping and filter: Mali › Sorumluya göre, every Filtre "Sorumlu" list, the "Diğer" bucket. Check every grouping
     uses `rehberKur` (`src/alan/kisi`), with a test of mixed spellings per grouping.
   - **U9, not started (One kind colour map).** Duruşma Deniz, Süre Kiremit, Görev Kum, Toplantı Gök, Arabuluculuk Gül.
     The app's kind→tone map and the Google Calendar `colorId` written for events must come from ONE table, with a test.
     If events are written without a colour, add the colour to the existing write path; no new Google call.
   - **U10, not started (Colour jobs).**
     - Amounts in ink.
     - Only an owed balance is red, and with words. Done today for Müvekkiller rows, Masraf and Mali "Avans fazlası";
       check the rest.
     - The durum chip shows only when the durum is not Derdest.
     - The stage chip is shown.

     Sweep: Dosyalar rows, Dosya header, Müvekkil page, Mali.
   - **STATE 26.11.2026 midday (cloud session, branch `faz5/u-tarama`, pushed, NOT merged into `faz5/entegrasyon`):**
     - U3 done in code: Eşleşmemiş, print sheets (`kagit.ts`; the DOSYA NO now prints "2026/41 E." — owner to confirm),
       Mali form drop-downs. Müvekkil page and Bugün were already fine. Left raw on purpose as listed above.
     - U4 done in code: Takvim items and its Sorumlu filter, and Bugün "Benim", go through `rehberKur` (screens import it
       from `src/alan/kisi/sorgu.ts`). Müvekkiller list, Dosyalar and Mali already did. `acikSureler({kim})` compares raw but no
       caller passes `kim`. The directory places "AD" only when "AD" is a short or Gelir name, not as initials of a full name.
     - U9 done in code: the Google colour of an arabuluculuk dosya's duruşma and toplantı is arabuluculuk (4); test ties every
       kind of the Takvim page to a `RENK` entry.
     - U10 done in code: Mali amounts in ink; owed balance red with "borçlu" (Müvekkile göre column and phone cards); no
       "Derdest" chip on the Dosya header; stage chip on Dosyalar rows; "Vadesi geçen taksit" in ink. Left on purpose: the
       Müvekkil page header still shows the müvekkil's own "Aktif" chip (a test asserts it) and "Gecikti" stays red.
     - **Checks that ran:** `tsc` (also `--noUnusedLocals`), layer rule, colour lint, the full unit suite (333 files, 3,946
       tests, all pass), `vite build --mode sahte`, and the 30 browser journeys in WebKit and Chromium incl. axe. The journey
       "bir form hücresine ulaşır" was changed to expect NO Derdest chip after Geri al (U10 rule c).
     - **Checks that did NOT give `exit=0`:** `npm run tam` itself. In this cloud machine (2 cores) the unit tests take
       ~4 min 50 s against the 120 s limit, so `kontrol` stops there. The limit was NOT raised. Run the real `tam` on the laptop
       before any merge into `main`.
     - **Looked at in the made-up build (Chromium, 1366 and 390, light):** Bugün, Dosyalar, Dosya page, Müvekkiller, Takvim,
       Mali. No console errors. Dark mode was NOT looked at (the app did not follow the browser's dark setting).
     - **Needs a walk on the office copies (made-up data is too thin):** the stage chip and a Dosyalar row with court/esas;
       an owed balance in Mali "Müvekkile göre" and its phone cards; two chips (stage + durum) at phone width; the Takvim
       Sorumlu filter and Bugün "Benim" with real mixed spellings; an arabuluculuk toplantı's colour in real Google Takvim;
       the print sheet "E." change. Phone Mali: the Masraf tile labels are cut off ("Masraf gideri · 8 …") — see A2 item 5.
     - Rows U3, U4, U9, U10 are NOT ticked: they are built and tested, not yet walked on real data.
   - **A2, the five small faults — built and tested on `faz5/u-tarama` (26.11.2026 midday), NOT merged, not walked on copies:**
     1. Escape closes only the top `Pencere` (a small stack in `src/ui/ds/Pencere.tsx`; test `Pencere.test.tsx`). Other Escape
        listeners (`YanPanel`, `Kabuk`, `AraPenceresi`) were not touched.
     2. "Taslağa ekle" in the Dosya page's Agent › Emsal bul: the open draft's handle (`onKol` in `BelgePencere`) now reaches the
        Agent; the draft stays mounted (hidden) behind the Agent view. The click through the whole flow was not tested.
     3. İçtihat has no "Yönetici" button; Kaynaklar is read only. "İçtihat kaynakları" and "İçtihat güncelleme" are rows in
        Ayarlar › Yönetim (only in an office-relay session). "Düzelt" and "Aramadan çıkar" on decisions stay on the İçtihat
        page: owner to say if they move too. The old own-REST İçtihat mode has no entry point for source management now.
     4. Ayarlar › Yönetim is ONE list, one row per tool (`YonetimSatiri.tsx`); "Veri kaynağı" stays a card below it.
     5. Mali Masraf tiles stay equal in one row down to 900 px, then 2 + 1 (three tiles cannot make 2 + 2); phone labels
        wrap. Side effect seen at 1000 px: the mixed-currency Tahsilat amount is cut with an ellipsis.
     - **Needs a walk (yönetici view and real data, desktop and phone, light and dark):** the Yönetim list and the windows it
       opens, the Dosya side panel with a draft behind the Agent, Mali at 900–1000 px.
   - **26.11.2026 laptop:** `npm run tam` on `faz5/u-tarama` = `exit=0` (unit step 38 s here, so no speed defect; 3,972 tests, 30 journeys). Merged into `faz5/entegrasyon` (fast-forward) and pushed. Made-up office connected in the browser pane (Dosyalar opens, one dosya only). Still NOT walked on the office copies: needs the new build on the `deneme` tag or a local sign-in with real data; U3/U4/U9/U10 stay unticked.
   - **26.11.2026 walk on the test version (tag `deneme`, revision 00095 = the checked build; signed in as the office; real data;
     read-only):** SEEN OK at phone width: Dosyalar rows with the stage chip (Ön inceleme, Karar); Dosya page without a "Derdest"
     chip; Mali › Müvekkile göre owed balances red with "borçlu", other amounts in ink; Takvim Sorumlu filter lists each person once
     (counts add up), kind colours one per kind; Ayarlar › Yönetim is one list incl. İçtihat kaynakları / güncelleme. At 1000 px:
     Mali, Müvekkil page, Dosyalar fine. FOUND AND FIXED (test first; a first fix missed the card, the second was tried on the live page and works, then tam exit=0): Masraf tile amount "159.573,88 TL" was cut with
     an ellipsis at 1000 px; a Mali tile row of four now goes 2 + 2 below 1200 px. NOT looked at: dark mode (the app theme is per device, did not follow the browser), the print sheet,
     an arabuluculuk toplantı in Google Takvim, the Dosya side panel with a draft behind the Agent, anything that writes. On a
     phone, rows with a stage chip cut the court/esas line sooner than before (small; left). Rows U3, U4, U9, U10 stay unticked
     until the owner has also looked.
   - **When the four rows are done:** run tam (exit=0), merge into `faz5/entegrasyon` and write a short note on each
     row. Tick a row only after walking it in the made-up build.
2. **Small faults found while walking today (each a test first, then the fix):**
   - Pressing Escape while "Sunuldu olarak işaretle" is open on top of the document preview closes BOTH windows; it should
     close only the top one. Check the kit `Pencere` stacking for every window opened from another.
   - On the Dosya page, "Taslağa ekle" in the Agent panel's Emsal bul is unreachable: a draft opened in the side panel
     replaces the Agent view, and no draft handle is passed. Pass the open draft's handle so "Taslağa ekle" appears there.
   - Hukuk › İçtihat still has a "Yönetici" button on the search card (U31 says the yönetici part moves to Ayarlar).
     Move the case-law admin bits (Kaynaklar' yönetici actions, güncelle) under Ayarlar › Yönetim. Lawyers keep
     "Kaynaklar" (read only) and "Karar ekle".
   - Ayarlar › Yönetim tool cards ("Yazım düzeltme", "Müvekkil birleştir", …) are cards with a lone "Aç" button. Make them
     one ListeKarti, one row per tool (title, state as subtitle, chevron), the way the samples show settings.
   - Mali › Masraf card: the three tiles wrap 2 + 1 at ~1000 px wide. Let the tiles stay equal in one row down to
     ~900 px, then 2 + 2.
3. **U-rows still partly open:** U12, U18, U19, U34. These are built; they need a walk in the made-up build, then a
   tick or a fix.
4. **UYAP level-1 follow-ups (5.5):**
   - **26.11 sample-paper test (owner's request), branch `faz5/uyap-pdf`:** four real public PDFs (bilirkisilik.adalet.gov.tr, kept only in a scratch folder, not in the repository) + five made-up UDF papers (tensip, ara karar, gerekçeli karar, e-tebligat, cevap). FOUND AND FIXED (tests first, synthetic PDFs of the same structure): (1) text inside page forms (`/Type /XObject /Subtype /Form`) was skipped → 3 of 4 PDFs gave nothing; (2) Turkish single-byte code page decoded as Latin-1 (İ→Ý, Ş→Þ…); (3) text placed letter by letter (Tm/Td per letter) came out one letter per line: now laid out by position; (4) "…MAHKEMESİNE" heading and "DOSYA NO : x/y E." not recognised; (5) two-word place names marked doubtful; (6) the next hearing was taken as the paper's own date. After the fix all four PDFs give clean text with esas/karar found. NOT done: scanned PDFs / text drawn as outlines (needs OCR; the screen says "Okunamadı" and the fields are filled by hand), a real UYAP-made UDF (none is published; UDF structure tested with made-up files), PDF reading through the relay, the "UYAP GELEN" tab.

   - **26.11 check of the owner's question "is there a Google connector / people log in with their IDs":** no Google connector for UYAP exists
     and no public UYAP Avukat Portal API for third parties was found (lawyers sign in to UYAP with e-imza / mobil imza; third-party tools
     work through the lawyer's own portal session; 59 institutions have closed integrations). So level 1 stays as built: the lawyer
     drops the UDF/PDF into the program; the program never logs in to UYAP, never files, never says it did (MIMARI §6). Asking the
     Adalet Bakanlığı / Türkiye Barosu Bilişim Komisyonu about an official interface is the owner's call.

   - Keep the brought-in list in a new "UYAP GELEN" tab of the office's records file instead of only for the session.
     Fields: kind, court, esas, dates, dosya, state, Drive file. Follow the sheet/schema pattern in `src/sema/`, through
     the executor. Never delete rows; mark them "Kapandı".
   - PDF text through the relay's Drive reading needs a relay change (`hizmet/aktarici`). Build it with tests; it goes
     live with the next laptop publish.
5. **Official rates (5.9d):**
   - Let the değer artışı kazancı calculator read Yİ-ÜFE index numbers from the new `yi-ufe` table instead of typed
     numbers.
   - In `hizmet/aktarici/resmiOran.mjs` the avans series code `TP.APIFON4` is a guess. Leave it marked
     "doğrulanacak"; the owner's first EVDS key verifies it.
6. **Final clean-up and product documentation** (the section further down; it comes before the cut-over):
   - repository tidy, without the old 1.0 folder (laptop + owner)
   - `docs/` product documentation for the owner and the lawyers
   - CHANGELOG kept current
   - remove obsolete audit and handover documents only after their content is in the product docs; move them under
     `docs/arsiv/`, never lose history
   - mark the overtaken Phase 0–4 boxes as "overtaken" with one line each

### B. Needs the laptop (do NOT attempt from the cloud)
- **Publish** what is merged into `faz5/entegrasyon`: fast-forward `main` and push. The workflow sets the live address
  and moves traffic itself now.
- **Walk on the office copies** everything marked "needs a walk", including the UYAP Drive save on a real dosya and the
  Emsal flows with a real model. Do not send real client data to a model only to test; use the test dosya D-9001.
- **Case-law server:** any change to `hizmet/ictihat/ictihat.py` must ALSO be stored in the server's setting
  (`gcloud compute instances add-metadata kcd-ictihat --zone us-central1-a --project kcd-hukuk-515707
  --metadata-from-file ictihat-py=hizmet/ictihat/ictihat.py`), then copied in place, followed by
  `systemctl restart ictihat`. The boot script rewrites the file from that setting on every start.
- **The test revision** (tag `deneme`, revision 00089, KCD_ADRES set to its own address, extra OAuth redirect URI) is
  kept for the cut-over and removed after it.
- **Remove the old `~/Documents/KCD Hukuk 1.0` folder** only after the owner confirms.

### C. Waiting for the owner's decision (ask; do not build)
1. A nightly backup trigger needs Cloud Scheduler, a new Google service. It is free for 3 jobs, but it needs the owner's
   yes. The writer is already built and works.
2. ANSWERED 26.11: drafts are kept after Çıkış, per person, on this device only (not in the database); see "Drafts kept per person".
3. TCMB EVDS key: the owner creates a free EVDS account and adds the key in Hukuk › Resmî tablolar › "Anahtar ekle".
   Until then the rate feed is off.
4. The case-law disk: it is now 21 GB used of 100 GB. A smaller disk would cost less; the old disk is never deleted
   without the owner.
5. The office confirms the deadline rules (5.11) and the calculators marked "Ofis onayı bekliyor".
   **Calculator verification DONE 26.11 (branch `faz5/hesap-dogrulama`, tam exit=0):** `docs/devir/HESAP-DOGRULAMA.md` + group files. 12 defects
   fixed with tests first; uncertain points listed there for the office. Still to do: type the new AAÜT (03.11.2026) and the veraset
   cumulative limits into Resmî tablolar; add 2025 and 2028+ bayram days to `src/cekirdek/sure/tatiller.ts`; walk the veraset card (4 new
   fields) in a browser; get official texts checked by a lawyer (tools could only read secondary sources).
6. **LAST TASK, the database cut-over:** on a day the owner names, after hours. See "LAST TASK" below.

## STATE 26.11.2026 ~01:00 (older) — owner's 12-hour autonomy window, 25.11 22:30 → 26.11 10:30

The owner said to keep implementing and publishing without asking until ~10:30 on 26.11. After that, publishing needs the
owner's word again. `main` = `faz5/entegrasyon` = live (Cloud Run, traffic to latest). What changed for the office is in
`CHANGELOG.md`.

In progress on helper branches (merge each into `faz5/entegrasyon`, run tam by exit code, walk, publish):
- `faz5/kucuk-bosluklar`: small gaps (1–6 done), Yazdır on calculator cards, old duplicate calculator cards removed, and
  "Faiz · kısmi ödemeli" renamed to "Faiz". Its `hizmet/ictihat/ictihat.py` change must be copied to the case-law server
  after merging.
- `faz5/hesap-diger`: family, rent, damages, company and tax calculators (5.9c, last part).
- `faz5/resmi-oran`: 5.9d, decided. The official rates come from TCMB EVDS, which is free and needs a key a person
  creates. This covers the ticari avans rate and the monthly TÜFE and Yİ-ÜFE indices. The relay checks once a day while
  the app is open, and the yönetici sees "Onayla / Yoksay"; nothing is applied on its own. All other tariffs stay
  confirmed entries, with a "2027 tarifesi henüz girilmedi" reminder from 15 January (and from 15 July for asgari ücret
  and kıdem tavanı). The legal-data connector used while building is not used by the program.
- `faz5/uyap-1`: 5.5 level 1, the UYAP tab in Hukuk. A lawyer drops a UDF or PDF, and the program recognises the court,
  esas no and paper kind and matches it to a dosya. It then proposes the Drive copy, the süre, the hearing, the görev
  and a note, all written in one command after the lawyer confirms. Level 1 keeps the list only for the open session.

Case-law server, DONE 26.11 ~07:30: the old full-text tables are gone from all three databases (Yargıtay 20.5 → 13.0 GB,
disk 28 → 21 GB used); search answers from the live app. FOUND AND FIXED: the server's boot script writes `ictihat.py` from the
instance setting `ictihat-py` on every start, which still held the old file, so each wake undid the install and the auto-off
command (`uyku`) failed (the server would have stayed on). The setting now holds the repository file
(`gcloud compute instances add-metadata kcd-ictihat --metadata-from-file ictihat-py=hizmet/ictihat/ictihat.py`); RULE: every
change to `hizmet/ictihat/ictihat.py` is deployed that way, then copied in place and `systemctl restart ictihat`. `uyku --dene`
answers again. The 100 GB disk can now be made smaller (owner's call; never delete the old disk without the owner).
Older note: the old full-text tables are being dropped, a script that compacts the databases one by one
(`/tmp/fts-temizle.log`). While it runs, the 20-minute auto-off timer is stopped; the script turns it on again at the
end. Check `systemctl is-active ictihat-uyku.timer` afterwards. SSH works only with `--tunnel-through-iap`.

Publishing note (26.11): the workflow now always sets the live KCD_ADRES and moves traffic to the newest version, so a hidden test deploy can no longer break the live sign-in. Test version refreshed to 00089 (tag deneme) for the cut-over; it costs nothing while unused.
Still open after these: Ayarlar › Asistan ve anahtarlar is cluttered for the yönetici (cut model names, raw model tree) · 5.4 Emsal-while-writing remainder · 4a.8 stage 3b (typed copy, drafts in the database; the
nightly backup trigger needs Cloud Scheduler = a new service, so it needs the owner's yes) · the Phase 5U rows still to
tick · test-revision clean-up (tag `deneme`, extra OAuth URI) · smaller VM disk (deferred; never delete the old disk
without the owner) · final clean-up and docs · LAST: database cut-over.
4a.5 (remove what the relay replaces) waits until 4a.4 is fully passed.

## CLOUD HANDOVER (25.11.2026, late night — older, kept for reference)

**Read `docs/devir/BULUT-DEVIR.md` first: the full cloud handover (rules, setup, checks, every task).** The UX review it
refers to is `docs/devir/UX-INCELEME-2026-11-25.md`; the helper brief is `docs/devir/yardimci-ortak-brif.md`.

You are continuing on **branch `faz5/entegrasyon`** (= the laptop's local `main`, ~107 commits ahead of `origin/main`).
The owner is away from the laptop and steers you from the phone. Hard rules for this period:
- **Never push to `main`** (a push to main deploys to the live site, `.github/workflows/yayin.yml`). Work on
  `faz5/entegrasyon` (merge finished work into it) or on `faz5/*` branches pushed to origin. No deploy, no `gcloud`.
- No access to the office copies, Drive or Google sign-in from the cloud: walk screens only in the made-up build
  (`npm run sahte`, then serve `dist-sahte`), and write down what still needs a walk on the copies when the laptop is back.
- Everything else in AGENTS.md holds (tests first for defects, no dead code, `npm run tam` exit 0 before a merge, no
  delete paths, nothing billable). Simpler tasks to Sonnet helpers if the cloud session offers them; you verify.

**Merged into `faz5/entegrasyon` today (all six UX screens + extras):** Bugün (U20), Dosyalar list + Müvekkiller rail item
(U21, U15), Dosya page + Agent panel (U22, U23), Müvekkil page (U24), Takvim (U25), Gelir/Masraf dashboards (U27, U28,
U26 leftovers), resizing (U18, U19), Turkish sorting + imported-task clean-up tool (U5, U6), icons + parts rule (U12),
test records hidden everywhere (U1 fix: the raw grid too), walk fixes (Süre hesabı comment printed on screen, journeys
follow `.dyh-chips`, links in text underlined for axe). Walked on the office copies at 1366 and 375: Bugün, Takvim,
Müvekkil, Dosya page, Dosyalar, Müvekkiller, Mali Gelir/Masraf/Müvekkile göre, task clean-up window, Süre hesabı.

**Pushed but NOT merged yet (merge each into `faz5/entegrasyon`, resolve, run tam):**
1. `faz5/ux-dil` — U34 wording sweep (+ `src/ui/dilYasaklari.test.ts`). After merging, apply its Mali leftovers:
   MaliSayfa.tsx "Masraf defteri bu okumada yok" → "Masraf defteri şu an gösterilemiyor" / "Sayfayı yenileyip yeniden
   deneyin."; "{sekme} okunmadı" → "{sekme} şu an gösterilemiyor"; MaliOzet "N satır" → "N masraf"; then drop the
   MaliSayfa allow-list entry in dilYasaklari.test.ts.
2. `faz5/ux-mali-2` — Mali second pass (Masraf Eşleşmemiş button counted tahsilat; zero-count draws nothing; "Alacağın
   yaşı" bar full width; client names in display case incl. "bin"/foreign words; lone lock icon; Turkish sort in Mali
   and Eşleşmemiş; Pencere sizes S/M/L/XL only; Mali tables on the kit `Tablo`). May be unfinished: read its log, check
   each item, finish what is missing.
3. `faz5/ux-cila-1` (latest c74a942) — polish of 15 walk findings (Takvim lanes/+N, hour label, phone header, Google Takvim status to
   yönetici ⋯; Müvekkil display names, compact Süren dosyalar row, raw ids in Açıklama, phone card strip; back link
   `#muvekkiller`; Agent tree height on the Dosya page; no "Bütün dosyalar bir müvekkile bağlı."; stage chip mapped
   (no "C22 yapılacak"); "2018/590 E." instead of "ESAS"; Müvekkiller A–Z by displayed name; task clean-up card labels).
   May be unfinished: check each of the 15 against the code.
Then: `npm run tam` exit 0 on `faz5/entegrasyon` (the 120 s unit-test limit failed only under heavy load on the laptop).

**Then continue the plan in this order** (details further below in this file):
a. Icons still to wire (from the icons branch report): Dosyalar row marks by kind (`dosyaIkonu`, `muvekkilIkonu`),
   Bugün cards and Takvim legend by kind, Mali empty-state art and Ekle icons, Pencere `ikon` in MaliFormlari and
   Eşleşmemiş "Müvekkile bağla"; fold the remaining media queries to 600/900/1200/1600 (screens.css, mali.css …).
b. DONE 25.11 (needs a walk on the copies): "Dosyayı birleştir" in the Dosya İşlemler menu. Command `dosyalariBirlestir`
   (src/alan/dosya/birlestirKomut.ts): same kind and same clients only; every row that names the going dosya (hearings, notes,
   tahsilat, anlaşma, links) names the staying one; the going dosya stays in its sheet as "Birleştirildi" with a pointer; its Drive
   link goes into the staying dosya's note; the clients' counts are written again; lines of the going dosya in the live masraf
   ledger stop the merge (the program never writes that ledger). Run in parts like the client merge (one undo). Merged dosyalar
   leave the lists and their number opens a "birleştirildi → D-xxxx" page. Walk: do one merge and one undo on a copy, with a
   hearing, a tahsilat row and a Drive folder.
c. DONE 25.11 (needs a walk with a real office key): Asistan model names. The owner names two models of the office's keys in
   Ayarlar › Asistan ("Asistan modelleri": Hızlı, Ayrıntılı; AYARLAR key `asistanModelleri`); a lawyer then sees only a
   Hızlı/Ayrıntılı switch (or "Model: Hızlı" in a dosya panel), no model id and no effort level; an answer's footer names the model
   by the same word. With none named, the full picker stays as before. Walk: set both on a copy, ask one question each way.
d0. DONE 25.11 (relay code, unit-tested on fakes; the live run waits for the laptop): the backup workbook writer
   `hizmet/aktarici/yedek.mjs` + route `POST /aktarici/db/tablo/yedek` (yönetici only; body `ortam`, `klasor` = the Drive folder id of
   "9- KCDAI / Yedekler"). One new workbook "KCD Yedek YYYY-AA-GG" per night, one tab per database tab, RAW text, never deletes
   or overwrites (a same-named workbook means tonight is done). BACKUP FOLDER CREATED 25.11 (laptop): "9- KCDAI / Yedekler", Drive id `1klmerPdKFI4ql4t086jKsPyzt69rY3E6`. A trial run from the laptop relay answers `db_yok` (the database is reachable only from Cloud Run), so the first real run needs a deploy (or a no-traffic test revision — owner decides). NOT built: the nightly trigger (needs Cloud Scheduler = deploy)
   and the folder id setting in Ayarlar; pruning old backups (30 daily/12 monthly) is for a person, the program never deletes.
d. Data side (section "Also pending from the earlier session of 25.11" below): everything there that does not need the
   office copies or Google can be built and unit-tested now (stage 3b typed copy kept current, nightly backup workbook
   code, drafts kept in the database, sign-in list from the database); the walks wait for the laptop.
e. Remaining Phase 5U rows not ticked, then Phase 5 tasks in order (5.3 Emsal, 5.3b karar ekleme, 5.5 UYAP, 5.9c/d …).
Keep this section current: tick what you finish, list what needs a walk on the copies.

**When the laptop is back (main session):** merge `faz5/entegrasyon` into local `main`, run tam, walk on the office
copies everything listed as "needs a walk", then ask the owner about deploy (`npm run yayinla` or push main).

**TEST REVISION ON CLOUD RUN (25.11.2026, owner said yes, "remove it at the end once no longer used"):** revision
`kcd-hukuk-00070-xip`, tag `deneme`, 0 % traffic, address https://deneme---kcd-hukuk-17788212540.europe-west1.run.app (its
KCD_ADRES points there). OAuth client "KCD aktarici" got the redirect URI `https://deneme---kcd-hukuk-17788212540.europe-west1.run.app/aktarici/geri`.
CLEAN-UP WHEN DONE (do all three): (1) `gcloud run services update-traffic kcd-hukuk --remove-tags deneme …`; (2) remove that
redirect URI in the console; (3) BEFORE THE NEXT REAL DEPLOY the service template carries KCD_ADRES = the test address: deploy with
`--update-env-vars KCD_ADRES=https://kcd-hukuk-17788212540.europe-west1.run.app` (or the live sign-in breaks).
DATABASE MODE CHECKED on the test revision (25.11, owner signed in): start-up 2 requests, last answer at 0.97 s (Sheets: 14);
Bugün, Dosyalar, a Dosya page, Mali Gelir, Müvekkiller, Takvim all load from the trial database with the same figures as Sheets mode.
Nothing was written in this check. FIRST BACKUP RUN: workbook "KCD Yedek 2026-11-25" created in Yedekler with all 88 tabs, then
Google's per-minute write quota stopped it (429 `kota`), tabs empty; and the writer would never finish it (a same-named workbook
counts as done). FIXED and merged (faz5/yedek-kota); rerun on revision 00071 completed the same workbook in place: 83 tabs, 4,891 rows, 7 requests, 7 s; a second run skipped (2 requests, marker read back). Content checked in the sheet. Was: fix in work on `faz5/yedek-kota` (few requests, retry on 429, a completion marker, complete a partial workbook in
place — never delete). Then redeploy the test revision and run it again.
Found while deploying it: the Dockerfile did not copy `yedek.mjs` → the server crashed on start; fixed with a test.

## LAST TASK — cut-over to the database for good (owner, 25.11.2026: "at some point clean all data and cut off, permanently switch
to full DB usage instead of reading from Sheets — last task in the plan, after everything is done")
Runs only after every other task (including the final clean-up below) is done, on a day the owner names, after hours.
1. Freeze: announce a short pause; the program shows "Bakım" and accepts no writes for the hour.
2. Clean load from the REAL tables (not the copies): copy the tables into `ortam/canli` (3a), apply every naming correction, the
   typed import with all ties, the Eşleşmemiş auto-ties the lawyers confirmed, merges they accepted; keep the import report.
   Compare counts and totals table by table (money to the kuruş) — any difference stops the cut-over.
3. Switch: `kaynak = veritabani` for everyone, `ayar().dbCanli` on; the Sheets path stays readable for one month only as a
   fallback, then is removed from the code (plan 4a.5 / stage 3 "remove the Sheets path").
4. The office sheets are frozen, not deleted: renamed with "ARŞİV – " and set view-only for the team; the nightly backup workbook
   from the database replaces them as the readable copy.
5. Calendars: rows YAZMA=VAR for the office calendars; Drive client folders become writable for the program as decided.
6. Walk every screen on the live site the same day; keep the old revision ready to roll back for a week.
7. Update CHANGELOG, MIMARI, BAKIM; close the plan.

## SETTINGS REDESIGN FOR THE DATABASE-ONLY PRODUCT + CLEAN FIRST LOAD (owner, 26.11 night: "we will switch to the database completely and get away from Sheets; the settings tab would need to be done all over again, maybe simplified … get it done if we have a clean first load, absolutely clean DB ready loaded")
Part of the LAST TASK (after step 3), proposal in `docs/devir/AYARLAR-VERITABANI.md`. Order: (A) the clean first load is READY and passes its acceptance list; (B) the owner names the day; (C) the cut-over runs; (D) the simplified Settings goes live in the same release (it is built and walked on the test copy against the loaded database BEFORE the day).
A. CLEAN FIRST LOAD, acceptance (all must hold on a staging copy of the database, nothing written to the office sheets): one repeatable command loads the real tables (not copies) into an empty database; the import report has ZERO unresolved Eşleşmemiş rows and lists every naming correction, tie and merge; counts per table equal the Sheets' and money totals equal to the kuruş (any difference stops); every person, yetki and büro present; the folder roots (müvekkil kökü, uygulama şablonları, UYAP gelen, …), the template-folder mapping, the calendar mapping, the AYARLAR keys (`ofisOnay`, `ofisOnayGecmis`, `sablonGizli`, model choices, office keys reference) and the Resmî tablolar figures are LOADED as database rows (no Sheet left to read them from); the loaded database is walked screen by screen as a lawyer; a restore test (backup workbook → empty database → same counts) passes; rollback plan = the old revision plus the frozen sheets.
B/C. As in LAST TASK 1–7.
D. SIMPLIFIED SETTINGS (from six groups to four; Sheets words and steps disappear): **Ben** (profil, görünüm and açık/koyu, 'Taslaklarımı bu cihazdan sil', Çıkış) · **Ofis** (ekip ve yetkiler, büro bilgileri, Drive klasörleri incl. Şablon klasörü, takvim, Ofis onayları, Resmî tablolar link) · **Asistan ve İçtihat** (models and keys, office models, İçtihat machine Aç/Kapat and status, sources, İçtihat kararları yönetimi) · **Veri ve bakım** (durum, 'Son yedek' and 'Şimdi yedekle', dışa aktar, düzeltme/aktarım/denetim for the yönetici). REMOVED because they only exist for Sheets: 'Bağlantı dosyası', 'Tablolara bağlan', the 'Veri kaynağı' card, the e-posta/şifre person picker (Google sign-in decides the person), the fake-office entry, quota texts, KLASÖRLER/AYARLAR sheet writers (`sablonEsleme.ts` becomes a database row write). Each group is one page with at most 6 cards; yönetici-only cards are marked and hidden from others; every setting has one place only.

## Final clean-up and product documentation (owner, 25.11.2026: "at the end of the project clean the folder, remove everything
unnecessary, a proper product documentation, remove unnecessary audit documents … maintain a change log … a proper structure …
also remove the older KCD Hukuk folder, non-active")
Last task, after the cut-over is stable. Nothing in Drive is touched; only the code repository and the laptop.
1. Repository structure: one clear layout (`src/`, `hizmet/`, `araclar/`, `docs/`), no leftover scripts, no dead code
   (`tsc --noUnusedLocals`), no stale branches (merged `faz5/*` deleted on GitHub), no `.claude/worktrees` leftovers.
2. Documentation, rewritten for the people who keep the product: `README.md` (what it is, how to open it), `docs/URUN.md` (the
   product for the office: screens, roles, what each does), `docs/MIMARI.md` (kept current), `docs/BAKIM.md` (deploy, backups,
   costs, the case-law server, who to call), `docs/KARARLAR.md` (decisions). Audit, review, walk and handover documents that only
   served the build (`docs/devir/*`, old audits, the walk tables, the 24.11/25.11 status blocks in PLAN) are removed from the tree
   — git history keeps them. PLAN.md becomes a short "open items" list.
3. `CHANGELOG.md` from now on: one entry per publish (date, version, what changed for the lawyers in plain words, what changed
   underneath), written by the session that publishes. Start it at the first publish of Phase 5U with a summary of everything since
   revision kcd-hukuk-00068.
4. The old folder `~/Documents/KCD Hukuk 1.0` (read-only reference until now): first check nothing in 2.0 still points at it
   (AGENTS.md "old paths", tests, scripts), archive it (a zip kept where the owner chooses), then remove the folder — this is a
   delete on the laptop: ask the owner once more right before doing it.
5. `CLAUDE.md` and `AGENTS.md` trimmed to the rules that stay true after the build (no phase-specific notes).

**PUBLISHED 25.11.2026 ~23:55 (owner's 12-hour go-ahead): revision kcd-hukuk-00074 with the live address — the Apple rebuild,
Agent/İçtihat in the Belge window, Yeni for every kind, write lock, team check on every request. Case-law server on demand
INSTALLED and tested: role bound, KCD_ICTIHAT_VM set, new ictihat.py + ictihat-uyku timer on the VM (previous file kept as
ictihat.py.onceki); server stopped by hand → the live app's wake call started it → search answered in 4 s.**

## PUBLISH CHECKLIST (run at the owner's word, in this order)
1. `npm run tam` exit 0 on the branch being published; merge into `main`.
2. Deploy with the LIVE address: `--update-env-vars KCD_ADRES=https://kcd-hukuk-17788212540.europe-west1.run.app,KCD_ICTIHAT_VM=projects/kcd-hukuk-515707/zones/us-central1-a/instances/kcd-ictihat`
   (the service template still carries the test address from the test revision).
3. Case-law server on demand (code merged 25.11, `hizmet/ictihat/KURULUM.md`): the custom role `ictihatUyandirici`
   (compute.instances.get + start only) exists; bind it on the VM to `kcd-aktarici@…` (the binding failed on 25.11 only because the
   new role had not propagated yet — retry); install the new `ictihat.py` and the `ictihat-uyku` timer on the VM ONLY AFTER the new
   relay is live (the old live relay cannot wake a sleeping server); `uyku --dene` first. Internal address 10.128.0.2 stays across
   stop/start.
4. Walk the live site signed in; then remove the test revision tag `deneme` and its redirect URI (see TEST REVISION section).
5. Write the CHANGELOG entry.

## Cost pass before and after cut-over (owner, 25.11.2026: "make sure everything is optimized for costs at the end — hosting,
Drive, the İçtihat server with millions of decisions …"). Nothing that bills is switched on without the owner's yes; every
item below is proposed with its cost and waits for that yes.

**Today (read 25.11.2026):** Cloud Run `kcd-hukuk` europe-west1, max 1 instance, scales to zero; Firestore (default) with the
program's own ceiling of 18,000 writes/day (free tier 20,000); case-law VM `kcd-ictihat` us-central1-a **e2-standard-2,
100 GB pd-standard, always on** — by far the largest running cost; Cloud Build for each deploy; container images kept in
Artifact Registry; Drive on the office's Google account. Billing account is the **Google Cloud free trial** (≈ ₺14,850
credit, 89 days left on 25.11): when the trial ends or the credit is used, Google closes the trial billing account and the
services stop unless the owner upgrades — a date to put in the calendar NOW, decided by the owner well before.

To do, in this order, each measured before/after with the billing report:
1. DONE 25.11: budget "KCD Hukuk · aylık 1000 TL" (owner's amount), alerts at 50 / 90 / 100 % and at a forecast of 100 %,
   counted before credits so the warnings show real usage. Was: **Budget and alerts** (free): a budget on the billing account with e-mail alerts at 50 / 90 / 100 % of a monthly amount the
   owner sets; a separate alert on the İçtihat VM's project spend. Owner sets the amount.
2. **İçtihat VM:** (a) drop the old FTS tables still occupying ~12 GB (`yeniden-dizinle <kaynak> --fts-sil`) and size the disk to
   the real need (tantivy index + rows + 20 % room) — a disk cannot shrink in place: new smaller disk, copy, swap, keep the old
   one until the owner says (the program never deletes; this is the maintainer's step with the owner's yes); (b) machine:
   measure CPU/RAM under real searches; e2-standard-2 → e2-medium or e2-small if the index stays warm in RAM; (c) schedule:
   stop at night and weekends (instance schedule) if the office accepts the first-search warm-up (~seconds); or move search
   to Cloud Run with the index on a bucket if that is cheaper at office volume; (d) committed-use or spot only if it stays on;
   (e) region: us-central1 is cheap; keep unless latency matters.
   **BUILT 25.11 (branch `faz5/ictihat-uyku`, not yet installed): the machine sleeps when nobody works** (owner: "it should only
   work when someone is working on the app"). A visible, signed-in page beats `POST /aktarici/ictihat/uyan` at load and every
   5 min (`useIctihatNabzi`, one timer in Kabuk); the relay (`hizmet/aktarici/ictihatUyku.mjs`) reads the VM status and
   STARTS it if off (once a minute at most), or bumps its clock with `POST /canli`; a search that cannot reach it answers
   `ictihat_uyuyor` and the screen shows "Arama hazırlanıyor — yaklaşık 1 dakika" and retries every 10 s for 3 min. The VM
   (`ictihat.py uyku`, systemd timer every 2 min) powers itself off when up over 15 min and idle over `KCD_ICTIHAT_UYKU_DK`
   (20). The relay never stops or deletes anything. Needs: env `KCD_ICTIHAT_VM=projects/<p>/zones/<z>/instances/<name>` on
   Cloud Run and a custom role "KCD ictihat uyandirici" (`compute.instances.get` + `compute.instances.start` only) on that VM
   for the relay's account; install steps in `hizmet/ictihat/KURULUM.md`. The first search after a quiet period waits for the
   boot and index warm-up (about 1-2 min). Check before relying on it: the VM's address must not change on start.
3. **Cloud Run:** keep min instances 0 and max 1–2; CPU only during requests; check memory size (smallest that keeps p95 time);
   one region. Cloud Build: free 120 build-minutes/day — deploy only on finished work. Artifact Registry: keep the last 5
   images (a cleanup policy, owner's yes; these are build images, not office files).
4. **Firestore:** stays inside the free daily quota at office size (reads ~50k/day free, writes 20k/day): keep the start-up in
   one request, the screens reading the snapshot, the typed copy written only for changed rows; review the 18,000 ceiling.
5. **Drive:** backups are one workbook a night (~5k rows) — tiny; a person prunes to 30 daily + 12 monthly (the program never
   deletes). Read-cache folder "okuma önbelleği": check its size monthly.
6. **AI models:** no paid model by default (owner's rule). Each lawyer's own key; prompt caching on long dosya contexts;
   the cheaper "Hızlı" model as the default choice in Ayarlar; a monthly usage line per person in Ayarlar.
   Google credits: the free-trial credit covers **Vertex AI Gemini** (through the office's Cloud project) but **not** the Gemini
   API keys from AI Studio (Google's own FAQ). If the owner wants Gemini paid from the credit, it is a Vertex AI route with a
   spending cap — built only on the owner's word.
7. **Logging/monitoring:** default retention (30 days) only; no paid log sinks.
Write the measured monthly cost per item here after each step.

## Apple look (owner, 25.11.2026, from the phone: "every little component … filters, pop-ups, flows, icons, calendar, buttons, every little thing")

Decided: four looks built only from Apple's system colours, chosen in Ayarlar › Görünüm (saved on the device, no setup): **Gökyüzü** (blue, the base, no attribute), **Lagün**, **Zümrüt**, **Alacakaranlık**. No old look is kept. The old Deniz palette, its separate dark colour lists, the IBM Plex font, the underline tabs, the second toast and two hand-made copies of shared controls are deleted. SF Symbols and SF fonts cannot be bundled (Apple's licence): the interface uses the device's own system font (SF on Apple devices) and our own icon set.

Rules kept: text colours are Apple's accessible variants (4.5:1, `paletler.test.ts` checks every look in light and dark, the chart's two series too); fills, dots and edges use the standard system colours; one `light-dark()` token set; the colour lint stays (hex only in `tokens.css`).

Built and pushed (all tests, 24 journeys and axe green each time):
- [x] Tokens and the four looks, picker with small previews, adaptive logo (top rule takes the accent).
- [x] Buttons (quiet filled; the one primary), fields, segmented control, tabs (rounded track, chosen tab lifts), menus and the pop-over (frosted), the switch, toast (one clean copy, frosted), windows (frosted backdrop, rounder, bottom sheet with grab bar on a phone), calendar kinds in the bright colours.
- [x] Icons: coloured rounded tiles in lists (done); filled glyph for the chosen tab/rail item (done). Needs a walk.
- [ ] Large titles on phone top-level pages (done, needs a walk); grouped lists (Dosyalar, Dosya içi, Müvekkiller), swipe row actions NOT built on purpose (every row already has its tick / ⋯ menu with "Geri al"; a hidden swipe can fire by accident and cannot be tested without a phone: owner to decide), phone bottom tab bar polish.
- [ ] Month calendar: dots and day list already existed, chosen day now a filled circle (needs a walk); Mali chart cards: big-number cards and the months bar chart already exist; a ring chart is NOT built on purpose (checked against the data: the only part-to-whole is the clients' share of takings, a long tail of 247 clients with ten shown, which a ring shows badly and the share table already shows; `Tür` is mostly empty yet; revisit when Tür/Nevi are filled).
- [ ] Asistan as a chat (bubbles, source chips, suggestion chips; models shown only as Hızlı / Ayrıntılı).
- [ ] Filter panel, empty states, confirmation and undo bars, the sign-in gate, Belgeler, Hukuk.

Needs a walk on the office copies (numbers pass, eyes not yet): every screen in each of the four looks in light and dark; the tab row's scroll arrows over the new track; menu hover colours; a window on a phone as a sheet; the toast over the phone tab bar; Lagün and Zümrüt button text in light mode.

## Where we stopped (25.11.2026, night — resume from here; the 24.11 block below is older history)

**State of `main` (commit `ef406d5` or later): green. `npm run tam` passed at every merge (about 100 s; 24 browser
journeys in two browsers). NOTHING IS DEPLOYED: the live Cloud Run revision is still `kcd-hukuk-00068`, from before
Phase 5U.** Deploy = `npm run yayinla` (runs `tam`, the relay tests, then `gcloud run deploy kcd-hukuk … --project
kcd-hukuk-515707`, region europe-west1; gcloud is configured for that project). Only the owner says when. After a deploy,
walk the LIVE site signed in with Google (the owner signs in; never type credentials): the product login is Google at the
relay (Y-49); the e-posta/şifre gate "Nasıl açalım?" exists only in the made-up build used by `tam` and goes with 4a.5.

**Merged on main since the 25.11 review** (see Phase 5U below for the item list): data and trust (U1–U3), shared parts
(U7–U11, U13, U16, U17: ticked after a walk), ⌘K record search (U14), person directory (U4, wired into Mali), Hukuk
calculators (U31), Belgeler preview and per-person model favourites (U29, U30), the money and date fields, Yeni window and
Veri status sentence (U32, U33), Mali U26 (cards that repeat or are empty not drawn, counts name their period, Sil only in
the row ⋯, Durum column only when needed, KATEGORİ chart gated on data, one privacy lock), and the Yeni window picker as
**three group tabs (Takvim · Para · Kayıt) with one row of equal icon tiles** (owner chose "option A" from three mockups).
Icons used there were added to `src/ui/app/Ikon.tsx` (receipt, note, mail).

**IN FLIGHT when the session stopped (six Sonnet helpers, each in its own git worktree, UNCOMMITTED, never merged).**
They were started with the briefs `/private/tmp/claude-501/briefs/ortak.md` plus a task text (lost if /tmp is cleared; the
task is the PLAN item + the review section named below). Their sessions end with the conversation: do not wait for them.
For each: `cd` into the worktree, `git status` / `git diff`, read it, finish or fix it yourself (or brief a new helper),
`git add -A src` (never `node_modules`), `npm run kontrol` exit 0, `/private/tmp/claude-501/kcd-tam.sh <log>` exit=0
(machine-wide lock script: `L=…kcd-tam.lock; npm run tam`; recreate it if /tmp was cleared), walk it in the browser at
1366×768 and 390 px, `git merge main` into it (CSS import lines in `src/ui/stil.css` and `Kabuk.tsx` conflict), then ff-merge
into main. Worktrees are under `.claude/worktrees/`:

| Branch | Worktree | Plan item · review section |
|---|---|---|
| `faz5/ux-bugun` | `agent-a528b6dc314b89f2b` | U20 Bugün (cards in lawyer's nouns, Sonuç bekleniyor/Sırada, compact Geciken, gündem from one source, findings line for yönetici only) |
| `faz5/ux-dosyalar` | `agent-ac2f622b189f5bf1b` | U21 Dosyalar row/filters/phone, U15 Müvekkiller as a rail item, Müvekkiller list rows |
| `faz5/ux-dosya` | `agent-a9e6cb312dc7b84c8` | U22 Dosya page (sticky header, parties as title, stage stepper, tabs above the fold, İşlemler menu) + U23 Agent panel |
| `faz5/ux-muvekkil` | `agent-a464b7aa07893f382` | U24 Müvekkil page (start from the half-built `faz5/muvekkil-sayfa`, worktree `agent-a9dcf70f82d7ef2ee`) |
| `faz5/ux-takvim` | `agent-ac9c8a00c9d02eda0` | U25 Takvim (two-line items, kind edges, week number, weekends half width, Bugün always on) |
| `faz5/ux-mali-dash` | `agent-aa97d2ee23f2e4d12` | U27/U28 Gelir and Masraf dashboards; merge `faz5/ux-mali-pano` into it (holds the finished pure maths `src/alan/mali/pano.ts` + tests, deliberately NOT on main because nothing used it yet: no dead code) |

**Not started:** U12 (parts rule sweep), U18 + U19 (resizing: rail 56–280, side panel 300–640 collapsible, Asistan 35–70 %,
Takvim hour height, resizable remembered table columns, Sıkı/Rahat density, Pencere size classes), U5 (Turkish sorting in
every list; Dosyalar helper covers only its lists), U6 (imported-task clean-up tool with preview and Geri al; writes sheets:
copies only until the owner says), U34 rest (program-speak still on screen: `src/ui/kayitDurumu.ts` "Yazma kapalı.",
`SureBlok.tsx` "Yazma kapalı. Bir kopya revizyon…", Mali "Masraf defteri bu okumada yok / Kaydedilmedi", Belgeler
"Belge kayıtları bu okumada yok", Emsal "Emsaller bu okumada yok", `YAZMA_KAPALI` titles; note MIMARI §4 keeps the sentence
"Kaydedilmedi. <reason>" for a failed save), U26 leftovers (Eşleşmemiş pop-up cell-reference words → "Tahsilatlar tablosu, satır
93 · Tabloda aç" with cell refs in a fold; one date style in Mali "Son işlem"; the Gelir tab still repeats the net card until
U27 lands).

**Owner request, 25.11 night, not started: icons everywhere they help** ("they look cool"): extend `src/ui/app/Ikon.tsx`
with matching 16 px outline icons and use them for leading marks (kinds, rows, menu items, tabs, buttons) — also U12's
"meaningful leading marks". No outside icon font (the page must make no external requests); draw paths in the same style.
Do it AFTER the six branches above are merged (they edit the same screens).

**Rules that bit this session:** (1) no dead code (owner): `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`, remove
what a change leaves unused, never merge code nothing calls; (2) every merge only on `tam` exit 0, and "check what the tests
say" means a failing journey is first reproduced with a small script (see how `/private/tmp/claude-501/dbg/adim.mjs` served
`dist-sahte` with playwright) before touching code; (3) the made-up build's gate is not the login; (4) before publishing,
the four questions of "The check before every publish" below, on every screen; (5) nothing that can bill is switched on.
Preview server for browser walks: `.claude/launch.json` entry `kcd-sahte` (`npm run sahte` first; connection file
`baglantiDosyasiId000001`, person `ayse@example.test` / `gizli1` — made-up build only).

**Branches kept on purpose:** `faz5/ux-mali-pano` (see above). Older `faz5/*` branches and `.claude/worktrees/agent-*`
worktrees from before this session are history; `AGENTS.md` says "no parked branches", so delete merged ones when the
helpers above are done (`git branch -d`; worktrees with `git worktree remove` — never delete Drive files, ever).

**Also pending from the earlier session of 25.11 (data side; still open, in this order):**
1. Walk on the copies what was merged without a browser look: "Hepsini doğrula" in Otomatik bağlananlar, the two-user
   behaviour (a second person never sees a tie, rejection or dismissed pair again), the merge rewriting hearing
   party names and its undo, merged clients counted under the surviving record in Mali, the foreign-name casing.
2. Check the real tables for the kinds empty on the copies (anlaşma, taksit, not, tebligat, emsal, yazışma) — read only.
3. Database mode: WALKED 26.11 ~02:20 on the refreshed test version 00089 (current code), owner's sign-in: Bugün, Dosyalar, Müvekkiller, Mali, Takvim, Belgeler, Hukuk, Ayarlar open with no console error; Dosyalar 400/271/23/40 and every Mali figure equal to Sheets mode to the kuruş; Müvekkiller 246 vs 247 and Gelir eşleşmemiş 160 vs 158 differ (the trial database is the 25.11 copy; the sheet copies changed since; re-check after the clean load). Nothing written. Was: the full screen walk and the journeys with `kaynak=veritabani` (laptop). Built and unit-tested 25.11: who may
   sign in is read from the database's EKİP tab when the relay is started with `KCD_EKIP_KAYNAGI=veritabani` (`KCD_DB_ORTAM`, default
   deneme), falling back to the sheet when the database cannot answer (`ekipListesi` in aktarici.mjs); the typed import and the tables
   already share ONE daily write counter in the database (test added; the old note saying they did not was stale). The setting
   itself is made on the host at switch-over (a deploy: laptop).
4. Stage 3b: the typed copy kept current (not built: the first screens move only after the walk of 3); the nightly backup workbook —
   writer built (see d0 above), trigger and live run on the laptop. DRAFTS IN THE DATABASE: NOT built, needs the owner's word:
   VERITABANI.md §8 says "drafts until saved or deleted by the lawyer", while B-31 clears drafts from this computer on Çıkış, on a
   change of person and after 30 days, and the database has no delete. Keeping a draft server-side means the text of a legal
   document stays after Çıkış; ask whether that is wanted (and whether "deleted" may be a hidden marker).
5. At cut-over (owner's word): the same clean load from the real tables, then calendar rows YAZMA=VAR.

## Earlier status (24.11.2026, evening — kept for history)

**Live on the hosted site** (`main`, published): streaming answers, multiple API keys, the navy KCD logo, the Dosya
page with Dava özeti, the dosya's Agent panel, the rebuilt Belge window, the İçtihat screen, the readable notice card.

**Published since (the owner said "you do it, I am busy"):** Bugün rebuilt, the Asistan page rebuilt, Resmî Gazete
through the relay. Both screens walked on the local copies at desktop and phone width and on the hosted site at
desktop (a real request sent, opened as a document in the split view, closed again; the gazette shown from the hosted
service). Their audits are in `docs/KURULUM-VE-BAKIM.md` §4j with what is still open. The office database is switched on
and empty (§4h-b).

**Next steps, in order:**
0. (owner, 24.11.2026 night: "you make decisions and solve these") — the five database decisions are taken
   (`docs/VERITABANI.md` §7); the plain-text leftover is removed from the browser whenever the page runs behind the
   relay (`src/oturum/eskiKalinti.ts`; the old chooser code itself goes with 4a.5); **new requirement: a new müvekkil
   or dosya gets its number, its Drive folder and the link in the sheet by itself** (task 5.4d below).
1. Database stage 1 is written; next is stage 2 (the import of the copies with a cleaning report): `docs/VERITABANI.md` (the shape, the bağlantı
   dosyası tab by tab, numbering, what leaves the browser, eight things to settle, five decisions), built on
   `docs/VERITABANI-ENVANTER.md` (every field). Found on the way and to do now: `kcd2:profiller` and `kcd2:yz` keep
   passwords and API keys in plain text in the browser from before Google sign-in — remove (4a.5).
2. The open points of §4j: müvekkil first on a hearing row; one shared agenda row for Bugün and Takvim; a dosya chooser
   on the Asistan page; the split view's top row.
3. Down the "Screen walk" table: Belge window in dock mode and its untried actions, Dosyalar filters (5.5b), Takvim
   (5.7), Emsal while writing (5.3), calculators (5.9), Mali (5.8), UYAP tab (5.5).

**Case-law machine, found 24.11.2026 evening.** Yargıtay finished loading: 9,820,145 decisions, a 20.5 GB index.
The status check counted every row each time and hung the İçtihat screen; fixed (the count is read instantly and
remembered; the fixed file is on the machine and in its start-up data). **Searching Yargıtay is too slow to use:** a
new question took 122 s and another did not finish in 170 s; only a repeated question is fast (1.4 s). Cause: the
search engine in use (SQLite's full-text index) must read the whole list of every decision containing each word
before it can rank them, and the machine's disk is the cheapest, slowest kind. A faster disk alone would not be
enough (three to four times at best, and it costs money). The fix that is: rebuild the index with a search engine made
for "the best ten out of millions" (it skips most of each list), split by year so recent decisions are tried first.
That is a rebuild of `hizmet/ictihat` and some hours of machine time inside the trial credit; no new service. **Done the same evening:** the service now searches with tantivy 0.27 (25 tests; the
SQLite file keeps the texts); on the machine the small AYM source was rebuilt and answers in 0.03 s; **the Yargıtay
rebuild was started in the background** (`/var/lib/ictihat/yeniden-dizinle.log`, expected one and a half to three
hours, restartable with the same command: `cd /opt/ictihat && sudo KCD_ICTIHAT_KLASOR=/var/lib/ictihat
./venv/bin/python ictihat.py yeniden-dizinle yargitay`). When it ends: restart the service (`sudo systemctl restart
ictihat`), check `/durum` says tantivy for yargitay, time five new questions after emptying the machine's file cache,
then free the old index with `--fts-sil`, rebuild aym_bb the same way, and only then load Emsal and Danıştay. Until
then: AYM searches are fast; Yargıtay is offered but slow; Emsal and Danıştay are not loaded; the machine stays at its
present size (shrinking it would make this worse).

**Waiting for the owner:** the other three decisions in `docs/KURULUM-VE-BAKIM.md` §4h-b (the cut-off rule, how long
conversations and history are kept, the read-only settings sheet); upload of `tasarim/logo/google-onay-120.png` on Google's Branding page; the office's
confirmation of the deadline rules (5.11).

**Test data on the copies:** test dosya D-9001 with its own test Drive folder; test folder "DENEME · dosyasız
çalışmalar"; a test özet on D-0347; BELGE KAYITLARI rows BK-0001 and BK-0002. The case-law machine was at Yargıtay
file 17 of 17 (still to do: check it finished, load Emsal then Danıştay, shrink the machine to e2-micro).

## How to do every step (the loop)

```bash
cd "/Users/uday/Documents/KCD Hukuk 2.0"
git checkout main && git status --short          # must be clean apart from untracked docs/sozlesme, docs/spec
git checkout -b <branch named in the step>
# 1. read what the step lists
# 2. write the tests first (from the spec's "Örnekler" tables); run: npm test -- --run <file>   → they fail
# 3. write the code until they pass
npm run kontrol                                    # ≤ 2 min: types, module rules, all unit tests
npm run tam                                        # ≤ 10 min: kontrol + build + page check (+ journeys once they exist)
# tick the step in docs/PLAN.md
git add <the files you created or changed> docs/PLAN.md
git commit -m "<step number> <step title>"
git checkout main && git merge --ff-only <branch> && git branch -d <branch>
```

Rules while doing it:

- `docs/MIMARI.md` decides every structural question. If a step seems to need something it forbids, stop and ask
  the owner; do not work around it.
- The old repository `~/Documents/KCD Hukuk 1.0` (all "old" paths are relative to it) is read-only. Read it for behaviour and sheet layouts; never copy its
  helpers, globals or the mock engine.
- Money is `Kurus` (`src/cekirdek/para.ts`), today is `bugun(simdi)` (`src/cekirdek/tarih.ts`), errors are codes in
  `src/cekirdek/hata.ts` (add new codes and their Turkish text there), answers are `Yanit` (`src/cekirdek/yanit.ts`).
- Column headings are written only in `src/sema/`. Connector tool names only in `src/google/`. React only in `src/ui/`.
- A planner test needs no plug and no browser. If a test is slow, it is in the wrong place.
- Do not write new documentation. The spec and contract files are the documentation; fix them if they are wrong.

## Inputs that already exist

| What | Where | Status |
|---|---|---|
| Architecture | `docs/MIMARI.md` | done |
| Decisions | `docs/KARARLAR.md` | done |
| Sheet contract, one file per spreadsheet | `docs/sozlesme/*.md` | being written; commit what exists in step 0 |
| Product spec, one file per slice | `docs/spec/*.md` | being written; commit what exists in step 0 |

If a step needs a contract or spec file that does not exist, write that file first, in the same format as the
existing ones, from the old repository sources listed in the step. That is part of the step.

## Hosts

The first host that reads and writes is the local page on each laptop. The Mac and Windows apps are that same page later. Claude is a host only when this page is already open inside Claude. Codex shows the page and has no Google bridge. Those hosts stay listed in `docs/MIMARI.md` §1.

## Phase 0 — Inputs

- [x] **0. Commit the contract and spec files.** Branch `faz0/girdiler`. Read every file in `docs/sozlesme/` and
      `docs/spec/`. Fix anything that contradicts `docs/MIMARI.md` or `docs/KARARLAR.md` (Soorgla is out, Y-09).
      Commit them. Exit: `npm run kontrol`.
- [ ] **0b. Platform probe (owner, runs in parallel, does not block Phase 1).** A small artifact on the real Claude
      runtime against copies of the office sheets answers: does row metadata survive sort / cut-paste / row copy;
      is `update_spreadsheet` atomic; a Sheets batch update is not rejected by Google when the file revision moved, so prove the guard — a re-read of the touched cells immediately before the write, write nothing when any touched cell differs, and write those cells only when they still match (`docs/MIMARI.md` §4). A hand edit between the re-read and the write can still be overwritten, and the read-back only detects it afterwards. A new row touches no existing cell, so two computers can append the same new kayıt no, and a duplicate then makes that file read-only. Drive replace still requires the Drive revision that was read, and this probe list includes that revision check. Also: does the app db have a conditional write; is the Sheets quota shared between
      devices and what a quota error looks like; full-read time on real sizes. Only the owner's account can publish
      it. Results go into `docs/MIMARI.md`. This probe does not build the executor. Do not run it from a coding session.

## Phase 1 — Foundation and a read-only app

- [x] **1.0 Scaffold.** Module folders, `araclar/katman.mjs`, `araclar/boyut.mjs`, `araclar/sureli.mjs`,
      `npm run kontrol`, `npm run tam`.
- [x] **1.1 Design system.** Branch `faz1/ds`. Copy `~/Documents/KCD Hukuk 1.0/ui/src/ds/` to `src/ui/ds/` with its
      tests and gallery. Install only the packages its imports need, at the versions in the old root `package.json`.
      Replace imports of the old `lib/kurus` and `lib/format` with `src/cekirdek/para.ts` (add what is missing
      there, with tests). Delete the gallery's import of the old mock data. Split `Izgara.tsx` (970 lines) into files
      under 400 lines. Run component tests in jsdom (`// @vitest-environment jsdom` at the top of each `.test.tsx`).
      Exit: `npm run tam`.
- [x] **1.2 Heading and cell reading.** EXISTS — verify. Branch `faz1/metin`. `src/cekirdek/metin.ts`: heading normalisation (trim,
      collapse spaces, Turkish capitals). `src/cekirdek/tarih.ts`: read a cell date (dd.mm.yyyy text and Sheets
      serial numbers), write the SON GÜNCELLEME stamp. Rules: `docs/sozlesme/genel.md`. Exit: `npm run tam`.
- [x] **1.3 Schema types and every tab.** Branch `faz1/sema`. `src/sema/tip.ts`: the field types, writers, privacy
      marks and tab kinds exactly as `docs/sozlesme/*.md` uses them. Then one file per tab kind
      (`src/sema/davalar.ts`, `src/sema/durusmalar.ts`, …) built from the column tables. A test per file checks
      every heading and alias is unique after normalisation. Exit: `npm run tam`.
- [x] **1.4 Sheets plug.** Branch `faz1/google-sheets`. `src/google/sheets.ts`: the interface (read ranges, batch
      write, file metadata), the real adapter (`window.claude.use("mcp").callTool("Google Sheets", tool, input)`;
      tools `get_values`, `get_spreadsheet`, `update_values`, `update_spreadsheet`; old evidence
      `src/app/102-kapi-sheets.js:42-80`), and `src/google/sheets.sahte.ts`, an in-memory fake. One contract test
      file runs against the fake; it also runs against the real adapter when a real runtime is present. Every
      result is `Sonuc`; quota and network errors map to `kota` / `baglanti_yok`. Exit: `npm run tam`.
- [x] **1.4b Local page Google access.** Branch `faz1/google-yerel`. The local page is the first host. It reaches
      Sheets and Drive through a Google Cloud OAuth client, a token store on that computer, and a REST adapter in
      `src/google/`. `window.claude.use` is only the Claude host (step 1.4). `google/ortam.ts` returning `"uygulama"`
      does not itself read a cell. No client secret in the repository. This step is not done by calling the live API.
      Built here: `src/google/oauth.ts` (PKCE, token refresh, settings) and `src/google/sheets.rest.ts`; the Drive REST
      adapter joins in 3.7 on the same token. Exit: `npm run tam`.
- [x] **1.4c Plug resolver (artifact, API, or both).** Branch `faz1/plug-sec`. `src/google/plug.ts` picks each plug's
      source once per connect (Y-41); `src/google/anahtar.ts` is the model plug by API key. Tests cover artifact only,
      local page, the mix, an export-only connector, a missing sign-in, a named source, and nothing available.
      Exit: `npm run tam`.
- **Live-sheet mapping audit (23.11.2026, headings only, no values).** Every column of every tab of the seven
      workbooks in `10- OFİS TABLOLARI` maps to exactly one schema field: 23 tabs, no unknown column, no schema field missing (the
      `<büro> KLASÖRÜ` placeholder is the dynamic heading for KCD KLASÖRÜ and AYH KLASÖRÜ). Facts steps 1.6 and 1.7
      must honour: NOTLAR has its headings on row 2 (row 1 is the KVKK line); the Gelir file already has a `2027`
      grid tab, so year tabs are found by title pattern and `GELIR_YIL_SEKME` is not a list of allowed years; the
      Masraf file has about 37 archive client tabs that are history, not data (read-only, never parsed into the
      ledger); the Uygulama kayıtları file has a KARARLAR tab that stays ignored (K-082).
- [x] **1.5 App database plug.** Branch `faz1/google-depo`. `src/google/depo.ts`: browser storage (keys prefixed
      `kcd2:`, every call may throw) and the app db (`claude.use("db")`), every key namespaced by device id
      (`docs/MIMARI.md` §8). Fake and contract test as in 1.4. Exit: `npm run tam`.
- [x] **1.6 Read path.** Branch `faz1/veri-oku`. `src/veri/oku.ts`: `(sema, hucreler) → { kayitlar, sorunlar }`
      with the integrity rules of the contract (duplicate heading → tab read-only; duplicate kayıt no → rows
      read-only; row without a number → inbox item). Tests on hand-made cell grids. Exit: `npm run tam`.
      Built as `kayitlariOku` in `src/veri/oku.ts` (the old string reader `sema/oku.ts` stays until step 1.8 moves the
      queries onto it). Checked on the 22.11 local read cache: 1,035 rows in six tabs, all read, no problem found.
      Open: a plug that returns formatted text cannot tell a number cell from text that looks like a number, so the
      "amount typed as text" inbox item (genel §6.2) waits for the Masraf slice and the 0b probe.
- [x] **1.7 Session: connect and profile.** Branch `faz1/oturum-baglan`. `src/oturum/`: the connection-file
      pointer, reading the connection file (`docs/sozlesme/baglanti-dosyasi.md`), reading every tab into the store,
      Done so far: the clean 2.0 connection file exists (Y-42) and `baglantiCoz` (`src/oturum/baglanti.ts`) reads it, 21 tests.
      Also built: pointer and `acilisDurumu` (`isaretci.ts`), `baglan()` reading every bound file in order, two in
      flight, one batched request per file (`baglan.ts`), person selection from KCD HESAPLAR (`kisi.ts`), a batched
      `okuCok` on the Sheets plug and the file locale in `bilgi`. Not yet run against live Google.
      the person at the keyboard, chosen by e-mail and password (Y-27, `docs/MIMARI.md` §1, `docs/spec/oturum.md`). That choice is not authentication. PIN (4–6 digits, salted SHA-256, readable by the office) is only a lock screen, not security. Tests on the fake plugs. Exit: `npm run tam`.
- [x] **1.8 Read-only screens.** Branch `faz1/ekranlar-oku`. `src/ui/kancalar/` (`useOturum`, `useSorgu`),
      `src/ui/app/` shell and routes, screens Bağlan, Dosyalar, Dosya, Müvekkiller in `src/ui/ekranlar/`. Take the
      markup from the old `ui/src/features/` and `ui/src/app/`; data only through the hooks. Queries live in
      `src/alan/dosya/sorgular.ts` and `src/alan/muvekkil/sorgular.ts`. Exit: `npm run tam`.
      Built: the session (`src/oturum/oturum.ts`: open, choose file, connect, choose person, disconnect), the
      provider and `useOturum` / `useSorgu`, the connect panel in Ayarlar › Bağlantı ve durum, the shell reading
      only through the hook (the dev-only `/okuma.json` route is gone), and a client's dosyalar linked by kayıt no.
      The existing Dosyalar, Dosya, Müvekkil, Bugün, Takvim, Mali and Hukuk screens still read the raw-grid bridge
      `ofisIzgara`; each slice moves to the parsed records in its own step. Open: the Google sign-in screen for the
      local page (the REST adapter exists, no screen asks for the sign-in), so a local page without Claude shows
      "Google girişi yapılmadı" until step 1.9's fake build or that screen exists.
- [x] **1.9 Browser journeys.** Branch `faz1/yolculuk`. Add Playwright (old version 1.64.1). A second build,
      `vite build --mode sahte --outDir dist-sahte`, wires the fake plugs. The published `dist/` never contains
      them, and `araclar/boyut.mjs` checks that. `araclar/yolculuk.mjs` runs the journeys in WebKit and Chromium on
      `dist-sahte/index.html`; add it to `npm run tam`. First journey: fresh device → Bağlan → Dosyalar shows the
      fake office's files. Exit: `npm run tam` under 10 minutes.
      Built: `src/oturum/sahteKaynak.ts` (fake build only; the branch on the build mode is folded away in `dist/`,
      and `araclar/boyut.mjs` refuses the made-up office there), Playwright 1.64.1, six journeys in WebKit and
      Chromium: new device → Bağlan → Dosyalar, reload remembers the pointer and the person but not the rows, Google
      down shows nothing, no source says "Google girişi yapılmadı", one missing file blanks only itself, progress
      ticks while reading. Every journey also fails on a console error, a page error or any request that is not the
      page. A mutation check (stop hiding retired rows) turned the first journey red.
- [x] **1.10 Dry-connect report.** Branch `faz1/kuru-baglan`. Problem kinds and counts in the office's sheets, no
      values (`docs/spec/ayar.md`). Exit: `npm run tam`; then the owner opens copies of the real sheets read-only in
      Safari.
      Built: `baglantiDurumu` and `raporMetni` (`src/oturum/durum.ts`) and the "Kuru bağlantı raporu" in the connect
      panel with "Raporu kopyala": files, tabs, rows, kinds and counts of problems, unknown setting keys by name, the
      Masraf ledger by counts. Never a cell value (tested). Run over the 22.11 cache of the three list files: 1,035
      rows, 0 findings. Found on the way: the new connection file did not bind the Masraf SİLİNENLER tab (added to
      SEKMELER row 29), so retired ledger numbers were invisible. Still for the owner: open copies of the real
      sheets and press the button; that needs the Google sign-in screen or a Claude page (open items in 1.8).
- [x] **1.11 Device text.** Branch `faz1/cihaz-temiz`. B-31. Chats and drafts on this computer are cleared on Çıkış,
      on a profile change, and when older than 30 days. The waiting list stays until the end-of-session dialog.
      Reason: refresh already drops memory (§8); Çıkış, profile change and 30 days are not a step yet. OCR is not rebuilt. Exit: `npm run tam`.
      Built: `src/oturum/cihazMetni.ts` (the rules and a registry), `cikisYap`, `zamanKontrolu` and the change-of-person
      rule on the session, the chat and draft stores registered by the shell (`sohbetDurum.ts`, `taslakDeposu`), and
      Çıkış in Ayarlar calling the session. Only chats and drafts are cleared; the waiting list is not touched.

## Phase 2 — Writing

- [x] **2.1 Plan and executor.** Plan type EXISTS — verify. Branch `faz2/yurutucu`. `src/veri/plan.ts` (`Adim`, `Plan` from `docs/MIMARI.md`
      §3) and `src/veri/yurutucu.ts`, the executor of §4. Tests on the fake sheets plug, once for all commands:
      success; conflict on one cell writes nothing in that file; retry when already applied → `yazildi`; partial
      across two files → `kismen`; read-back mismatch → retried; undo runs the inverse plan and conflicts if the
      cells changed. Exit: `npm run tam`.
      Built: `src/veri/yurutucu.ts` (`yurut`, `geriPlan`), `hucre.ts` (canonical compare, text-safe write form),
      `sekmeOku.ts`; the shared `Adim` gained `neden` on `sil`. Steps understood: `yaz`, `ekle`, `sil` (silinenler).
      Proved on the fake (43 tests) and by three mutations (no guard, no read-back, no `once` check each turn tests
      red): success, retry, conflict writes nothing, sorted row, second writer after our write, a write that does not
      take, two files → `kismen`, quota and network waits, new rows after the last numbered row with the grid
      extended, duplicate and retired numbers, copy to SİLİNENLER without deleting, undo. Never run against Google.
- [ ] **2.1b Executor remainder.** Branch `faz2/yurutucu-kalan`. Not in 2.1: `tasi`, `sekmeAc`, `hucre`, `satirAc` and
      `sil` mod `durum` (refused today with `adim_desteklenmiyor`), the journal for multi-place operations (K-093),
      bulk > 20 rows in chunks with progress, refusing a merged cell (D-61) and tab deletion (K-137), formula writes
      in tr_TR only (K-087/088), and D-/M- numbers taken from the sheet inside the checked write. Each lands with the
      step that needs it (2.3 `sekmeAc`, 3.1 `tasi`, 3.5 grid steps) or here. Exit: `npm run tam`.
- [x] **2.2 Waiting list and quota.** Branch `faz2/bekleyen`. `src/oturum/bekleyen.ts` (plans kept in `depo` per
      device, replayed only after Bağlan), `src/veri/butce.ts` (`docs/MIMARI.md` §10). Exit: `npm run tam`.
      Built: `src/veri/butce.ts` (share 48 ÷ active devices, saves > refresh > background, back-off 2…60 s or Google's
      number, a budgeted plug, heartbeats judged by this device's own clock), `src/oturum/bekleyen.ts` (items under
      this device in the app database, memory when it fails, reasons in Turkish, the list, the amber chip, giving up
      with a second click, "Benimkini yaz"), `src/oturum/komut.ts`, and on the session `komutCalistir`, `bekleyenDene`,
      the end-of-session guard (Çıkış, change of person, disconnect), replay after Bağlan, `nabiz`. UI: the panel in
      Ayarlar › Bağlantı ve durum, the dialog, the chip, the close warning when the list is only in memory.
      Open, each with the step that needs it: the lease for one-at-a-time background jobs (D-60) comes with the
      follow-up reconciler (3.1); the "yazılmayı bekliyor" mark on a row (D-63) with 2.5; the ETKİNLİK lines of
      "Tablodakini koru" and "Vazgeç" (needs the kayıtlar slice, 3.3); a connect costs about 14 requests, more than a
      refresh's share when three or more devices are active, so the connect is not budgeted yet (decide with the
      0b probe numbers).
- [x] **2.3 Format steps.** Branch `faz2/duzen`. `src/veri/duzen.ts`: the numbered steps of
      `docs/sozlesme/genel.md`, each recognised by its effect and recorded per file in `kcd-duzen`. Exit: `npm run tam`.
      Built: the table of the 77 steps as data (`src/sema/duzen.ts`), recognition by effect, plan (read only) and apply
      one batch per step with a read-back that proves the effect, that no heading moved and no cell changed
      (`src/veri/duzen.ts`, `duzenIstek.ts`), a structure read on the Sheets plug (`yapi`: freeze, dropdowns, formats,
      protection, metadata) in the fake and both adapters, the session methods and the "Tablo düzeni" panel with the
      one named-person confirm (Y-44: new columns far right only). Proved on the fake with three mutations.
      Not done, with where it goes: step 1/11/25/35/63 (row metadata) wait for the 0b probe by design; the bağlantı
      dosyası steps 76–78 are in the table but the session does not yet feed that file in (the new file already has
      those columns); one ETKİNLİK line per step needs the kayıtlar slice (3.3); a file that records an unknown step is
      refused for the run but the reader does not yet open it read-only; the per-file lease comes with 3.1. The
      request shapes (protected ranges, validation, metadata through the connector) are the documented ones but
      unproven until the 0b probe and the first run on a copy.
- [x] **2.4 Dosya and müvekkil commands.** Branch `faz2/alan-dosya`. Pure planners in `src/alan/dosya/` (`komut.ts`
      dosyaAc and dosyaAlanDuzenle, `durum.ts` dosyaDurumIlerlet, dosyaKapat, dosyaYenidenAc, dosyaBuroTasi,
      bildirimGerekmiyor) and `src/alan/muvekkil/komut.ts` (muvekkilEkle, muvekkilAlanDuzenle, muvekkilPasifYap,
      muvekkilAktifYap, farkliKisiler); one test per "Örnekler" row of those commands (`ac.test.ts`, `duzenle.test.ts`,
      `durum.test.ts`, `muvekkil/komut.test.ts`), then through the real session on the fake office
      (`oturum/komutlar.test.ts`). `oturum.komut(ad, girdi)` runs a command by name: re-reads the files a new number
      comes from, plans, runs the plan, plans again with the next number when someone took it. Executor hardened on the
      way (Y-45). Not done, moved to 2.4b: see there. Deviations from the spec rows, each recorded in Y-45:
      `karar` does not change DERDEST DOSYA; the soruşturma first stage is the sheet's word `Şikayet / ihbar`.
- [x] **2.4b Rest of the dosya spec.** Branch `faz2/alan-dosya-kalan`. Done: `dosyaSil`, `muvekkilSil` (refused while any live
      row of any tab points at the record, the dependents found by the links in every bound file), `kayitGeriGetir`
      (a row that vanished while the session was open is written back from what was last read), `muvekkilBirlestir` with
      `birlestirmeOnizle` (links and labels in every tab first, the absorbed row retired last; the signature of the
      preview must match), `durumSatiri`, `olayOnerileri`. Removals and merges plan on every file read again. "Geri al" is
      offered only where the plan has an inverse (a removal has none yet). Moved to 2.4c: see there.
- [ ] **2.4c Left of the dosya spec.** Branch `faz2/alan-dosya-kalan2`. (1) `dosyaTurDegistir` is blocked by a rule that
      contradicts itself: a retired number hides every row that carries it, so `ekle` into the new tab followed by `sil`
      of the old row hides the new row too. Needs one decision (Y-47 proposal: a SİLİNENLER row hides only the row of
      its KAYNAK SEKME, so the same number can live on in another tab) and the reader, `emekliNumaralar`, the executor
      and the UI grid to follow it. (2) `deneme` removal that takes the record's dependents with it, and "Geri al" of a
      removal: need each slice's removal rule (Phase 3). (3) `siradakiAdim`, `bildirilmemisGelismeler`, the label
      mirrors on GÖREVLER / SÜRELER / TEBLİGAT / ÖZET / NOTLAR and the open süre / görev part of `acik_is_kaldi`: need
      the kayıtlar and süre slices (3.3, 3.4). (4) `tazele_gerekli`: the refresh before a merge makes it unnecessary;
      the 60-second read time is not kept. Exit: `npm run tam`.
- [x] **2.1c Executor steps for money files.** Branch `faz2/yurutucu-para`. Done: composite-key rows (TAKSİTLER: `<anlaşma>/<no>`, a leading "t" ignored) found, added, completed after an interruption and verified; `sil` mode `durum` (row stays, DURUM Silindi, nothing copied); `hucre` (one cell of a year grid by address, `once` / `sonra`, clash, read-back, an amount compares as an amount); the grid tab bound by kind `AY_TABLOSU`. **Not built on purpose:** `satirAc` (inserting a row into a month block and shifting pointers): a full block means no pair is placed and a warning says so (`izgara_dolu`); the person adds the row in the sheet and then `izgaraYerlestir` places the pair. Mutation checks: key, once-compare, already-applied.
- [x] **2.5 Writing from the screens.** Branch `faz2/ekranlar-yaz`. `useKomut` (one command id per press, a press while
      running is ignored), `useBekleyen` (the waiting list with a clock that runs out on screen), and one renderer for
      every answer (`KomutBildirimi`: written + Geri al, refused, waiting, partly written, conflict with Benimkini yaz /
      Tablodakini koru). `oturum.geriAl` runs the stored inverse; after every write or conflict the touched files are
      read again so the page shows the sheet. First real forms: Kapat / Yeniden aç on the dosya page, Pasif yap / Aktif
      yap on the müvekkil page. Browser journeys: a form reaches its cell and Geri al puts it back; a hand edit is shown
      as a conflict; no network, reload, retry. Not done: a true second device (the fake office is one page's memory;
      it needs two real sessions on one sheet, Phase 5) and the other forms (Phase 3 slices). Found and fixed on the
      way: the İşlemler menu closed on mouse-down so its items never fired in a real browser; a retired row was still
      counted and found by planners; copying a wide row into SİLİNENLER failed on a tab with fewer columns.
- [x] **2.6 Who changed a cell.** Branch `faz2/kim-degistirdi`. `oturum/degisim.ts`: after the files a command touched
      are read again, a cell that holds something else than before and was not written by that command is a mark
      (kayıt no, field, before, after, who, when). Who and when come from the row's SON GÜNCELLEME stamp, because no
      ETKİNLİK line is written yet (3.3); a row the command wrote itself names nobody. The dosya page marks the field
      ("Başka biri değiştirdi · SK · 23.11.2026 09:30 · önce: …", button Tamam). Marks live in memory and are forgotten
      on Çıkış, a change of person and a disconnect. Not done: marks on the other pages (they come with their slices),
      reading the name from ETKİNLİK (3.3), a re-read that is not caused by this person's write (4.x peers).
- [x] **2.7 Yeni and the palette.** Branch `faz2/yeni-palet`. `YeniMenu` is wired to commands: Yeni dosya (four kinds,
      the client, the court, esas, other side; a typed confirmation lifts the same-dosya and conflict refusals) and Yeni
      müvekkil (name, kind, phone, e-mail, vergi no). `n` opens Yeni except while typing or with a layer open; the
      palette lists Yeni dosya and Yeni müvekkil. The other kinds are listed and shut ("kendi bölümüyle gelir"): their
      forms come with Phase 3 slices. Not done: `/takvim`, `/eposta`, `/süre` in the palette (their forms do not exist
      yet, 3.x); the other global keys (`g` then a letter, `/`, `?`) belong to the shell step 4.1.

## Phase 3 — One slice at a time

For each slice below, one branch `faz3/<slice>`:

1. Read `docs/spec/<spec>.md` and the contract files of its tabs.
2. Complete the write side of those tabs in `src/sema/` if needed.
3. Write every command as a pure planner in `src/alan/<slice>/`, one test per "Örnekler" row.
4. Write the queries in `src/alan/<slice>/sorgular.ts`.
5. Build the screen in `src/ui/ekranlar/`, taking the markup from the old UI folder.
6. Add a journey only if `docs/MIMARI.md` §11 lists one for it.
7. Run `npm run tam`, tick the step, merge.

| # | Slice | Spec | Old UI folder (markup only) |
|---|---|---|---|
| [~] 3.1 | `durusma` + Calendar reconciler (`src/oturum/takip.ts`, `src/google/calendar.ts`). B-09 is this slice: a Calendar change comes back as a proposal and is not applied (Y-19). | `durusma.md` | `features/takvim` |
|  | 3.1a done | Hearing planners (`durusmaEkle`, `Tasi`, `AlanDuzenle`, `SonucGir` without süre / görev, `Iptal`, `TakvimKimligiYaz`, `bitenGecir`), the queries (`takvimAraligi` for hearings, `durusmaListesi`, `sonucuBekleyenler`, `durusmaZinciri`), `istenenEtkinlik` (pure), the executor's move (`sil` mode `temizle`: new row first, then the old one emptied) and completion of an interrupted new row. **3.1b left:** the süre / görev part of `durusmaSonucGir` (needs 3.2 / 3.3 stores), `takvimKarsilastir`, the Calendar plug (`src/google/calendar.ts`) and reconciler (`src/oturum/takip.ts`), the Takvim screen. |  |
|  | 3.1b done | `src/google/takvim.ts` (the Calendar plug: REST adapter over the Calendar API, no invitations re-sent; shared contract with the fake), `takvimKarsilastir` (pure), the reconciler `src/oturum/takip.ts` (wanted event, found by id or the `KCD-ID` marker, never twice, never another büro's read-only calendar, id written back as an ordinary command, a failed call leaves the hearing dirty and "Onar" repeats), the Takvim page: Yeni duruşma, Sonucu gir in three steps, "Yine de kaydet", the Calendar chip, month view. **Left of 3.1:** the Claude-artifact Calendar connector adapter and the Google sign-in token for the local page (both wait for the 0b probe and the sign-in screen, owner); inbox items for `takvim_*` differences (they need the inbox slice, 3.4); drag to re-time; guests picker (D-21); toplantı (D-22, with 3.3); the süre / görev part of the result sheet (3.2 / 3.3). |  |
| [ ] 3.2 | `sure` (calculator in `src/cekirdek/sure.ts`) + tebligat. EXISTS — verify. | `sure.md` | `ortak/hesap`, `ortak/sheets/SureSheet.tsx` |
|  | 3.2a done | The süre and tebligat planners are now reachable from the session: `sureBelirle`, `sureTamamla`, `sureIptal`, `tebligatKaydet` run by name on a store built from the files the session holds (`oturum/sureDepo.ts`); their plans, which name columns by heading, are turned into the schema's fields at the door (`oturum/baslikCevir.ts`, a heading the tab lacks stops the plan with `sutun_yok`). The süre block's Kaydet writes the calculated süre. **3.2b left:** the other bullets of the delivery plan (Evraktan kontrol screen, "Kuralı değiştir" list and hand-set date with a reason, "Yeniden hesapla" keeping a hand-set date, Yapıldı / UYAP'a verildi / Takvime ekle, the weekly re-check inbox items, kural onayı needs the connection file's settings tab id) and the check of every `sure.md` example row. |  |
| [ ] 3.3 | `kayitlar`: görev, not EXISTS — verify; yazışma, özet, emsal, etkinlik | `kayitlar.md` | `features/dosya` |
|  | 3.3a done | Every command of `kayitlar.md` §3 is reachable from the session: görev ×4, toplantı and not (the old planners, on a store built from the files: `oturum/kayitDepo.ts`) and the five new ones, `yazismaKaydet`, `ozetKaydet`, `emsalEkle`, `emsalCikar`, `hataKaydet`, one test per example row. The ETKİNLİK line is written by the runner for every command (last, never undone, skipped when its tab is missing or has lost a column; `hataKaydet` has none). The İş block writes görev and not. **3.3b left:** the Denetim kaydı and Geçmiş queries and screens, the Dosya page "Yazışma ekle" / "Müvekkil aradı" (with the call-back task), "Dilekçeyi yaz", the Emsal list and Özet screens, the toplantı form (D-22), the OLAY text rules of §3.11 (field names and old → new; now each command's own sentence), HATALAR from the session's error handler. |  |
| [x] 3.4 | `bugun` (queries only) | `bugun.md` | `features/bugun` | Done: `alan/bugun/sorgular.ts` (selamlama, kutucuklar, gelenKutusu, ajanda, bugunSureleri, bugunGorevleri, benimMi) over a store built from the session (`oturum/bugunVeri.ts`); the page is rebuilt on it (greeting, tiles, the one inbox with İşim / Veri, agenda with now-line, süreler, görevler to tick off, Benim / Herkes kept on the device). Inbox kinds built: sonuc, sure-yaklasiyor, bildirilmedi, siradaki-yok, tablo-degisti, bekleyen-takildi, satir-silindi, numara-yok, numara-iki-kez, baslik-sorunu, okunamadi, muvekkil-yok, ayni-muvekkil. **Not built (need their inputs):** takvim-yeni / -sil / -iki-kez (the reconciler's comparison is not yet read into the page), uyap and drive-klasor (outside listings, B-02), sure-elle-farkli, toplu-degisiklik, paylasim, takip-takildi, and tahsilat-bag, gelir-oneri, masraf-incelenecek (3.5, 3.6). The spec example for the 14-day tile counts a süre 17 days away; the rule (14 days) is followed.
| [ ] 3.5 | `gelir`: TAHSILAT, ANLAŞMA, TAKSİTLER, year grid | `gelir.md` | `features/mali`, `ortak/mali` |
|  | 3.5a done | The money helpers (`bol`, `oranla`) and the read side: `anlasmaListesi`, `siradakiTaksit`, `gelirDefteri`, `son12Ay`, `odemePlaniOzeti`, `taksitPlaniKontrol`, with their example tests. **3.5b is blocked, on purpose:** every writer of the gelir file needs executor steps that do not exist (`hucre` / `satirAc` for the year grid, composite-key rows for TAKSİTLER, `sil` mode `durum`). Writing a TAHSİLAT row without its grid pair, or an instalment without a row key, would leave the office's totals silently wrong, so `tahsilatKaydet`, `tahsilatDuzenle`, `tahsilatSil`, `anlasmaKaydet`, `taksitDegistir`, `anlasmaSil`, `izgaraOnerisiUygula` and `izgaraYerlestir` are not built until those steps are (new task 2.1c below). Not built either: the Mali screens' wiring to these queries. |  |
|  | 3.5b done (ledger side) | `tahsilatKaydet`, `tahsilatDuzenle`, `tahsilatSil`, `anlasmaKaydet`, `taksitDegistir`, `anlasmaSil` in `alan/gelir/komut.ts`, registered in `KOMUTLAR`, with the spec examples K1–K14, D1–D9, S1–S3, A1–A8, P1–P6, L1–L4 (grid-free) and five session journeys on the fake office (which now has KCD Tahsilatlar, KCD Anlaşmalar and TAKSİTLER with their headings). Numbers `T-` / `A-` come from the sheet re-read (`YENILENEN`). Amounts never appear in a refusal or an activity line. AY is written as the contract says (`Kasım 2026`), not as the spec example (`Kasım`). **Left by design:** the year grid is not written. The layout and SUM ranges are read from the sheet and `satirAc` is not built, so every grid-touching command returns the warning `izgara_elle` and the lawyer writes the pair by hand; `izgaraPlani`, `izgaraOnerisiUygula`, `izgaraYerlestir` and the Bugün items `izgara-eksik` / `tahsilat-bag` / `taksit_gecikti` are open (new task 3.5c). Not wired: the Mali screens. |  |
| [ ] 3.6 | `masraf`: MASRAF DEFTERİ; the one-time conversion as a separate tool | `masraf.md` | `features/mali` |
|  | 3.6a done | `alan/masraf/defter.ts` (masrafDefteri, muvekkilBakiyeleri, muvekkilEkstresi, bakiyeKontrol) and `alan/masraf/komut.ts` (masrafEkle, masrafDuzenle, masrafSil, masrafSilmeyiKaldir, avukataOdendi, masrafIncelendi, makbuzdanMasraf), registered; spec examples E1–E10, D1–D7, S1–S2, P1–P4, K1–K5, Q1–Q5 and three session tests. **Every writer refuses on the live ledger** (`masraf_canli_yazilmaz`): it opens only for a file whose TABLOLAR name is not `2026-MASRAF DEFTERİ`, or when AYARLAR `masrafCanliYaz` is true (Y-30); the fake office sets it. Numbers `X-` follow the NUMARALAR floor and the rows. Not built: `bakiye_satiri_yok` in the session (the helper tab is not read yet, so the warning shows only on a store that has it), the Mali › Masraf screen on these queries, the inbox items `muvekkil_no_yok`, `masraf_incelenecek`, `bakiye_farki`, `masraf_eski_sekme`. **3.6b open:** the one-time conversion tool (§5), run only on a copy with the owner. |  |
|  | 3.6b-1 done | The pure part of the one-time conversion: `alan/masraf/donusum.ts` `sekmeAnalizi` (one old tab: every line with content moves, reasons per line, kuruş reconciliation of old totals against the moved lines, states uygulanacak / uygulanmis / tasinmaz / bagli_degil, content outside A–O listed) and `onayKontrol` ("DEFTERE TAŞI" with Turkish rules, person in the team); spec examples C1–C9 as tests. **Assumptions to confirm on a copy with the owner:** the old tab has its headings in row 4 and lines from row 5, columns A–O, headings TARİH, NEVİ, GELİR, GİDER, BAKİYE (MÜVEKKİL NO optional); a text with a letter in an amount cell is a text amount. Not built: `masrafSekmesiTasi` (the plan), `tasimaDogrula`, `mutabakatFormulleri`, the tool's screen. Nothing here writes. |  |
|  | 3.6b-2 done | `alan/masraf/tasima.ts` `masrafSekmesiTasi`: one plan per old tab, a new ledger row per line (values as read, text amounts kept as text with DURUM İncelenecek and the reason words, KAYNAK SEKME / SATIR, numbers after the ledger's last), refusing a wrong word, a ledger not open for writing and a tab that cannot move. Not registered as a session command and not wired to a screen on purpose: it runs only with the owner on a copy (Q-42, Q-74), after the assumptions in 3.6b-1 are confirmed. Open: `tasimaDogrula`, `mutabakatFormulleri`. |  |
|  | 3.6b-3 done | `tasimaDogrula` (count, every amount, sums, the old tab unchanged since the analysis) and `mutabakatFormulleri` / `olcut` (MUTABAKAT rows with `;` separators, SUMIFS by KAYNAK SEKME, wildcard-safe criteria, differences `ROUND(x-y;2)`). The conversion tool's pure parts are complete (C1–C16 covered); what is left is the owner-run screen and the format steps (helper tabs, warning protection, "defter biçimi" mark). |  |
|  | 3.5d / 3.6c done | The Mali page rebuilt on the session store: `oturum/maliVeri.ts` (`maliGorunumu`), `ui/ekranlar/mali/MaliSayfa.tsx` (Gelir with the 12-month summary, Anlaşmalar with instalments and "Ödendi", Masraf with Defter / Bakiyeler) and `MaliFormlari.tsx` (Tahsilat ekle, Anlaşma ekle with an even monthly split via `bol`, Masraf ekle, reason forms for Sil). Amounts are typed as the lawyer reads them (`12.500,00`) and parsed by `kurusOku`; a bad amount stays in the form with its words. 5 component tests. **Defect found here and fixed:** the read after a write is all-or-nothing now (`dokunulanlariYenile` answers null if any file or the connection file could not be read again) and a refused read is retried up to five times after the budget's own wait (`yenileTekrar`, `bekle` injectable). Before, a plan touching two files kept the old connection file when only that read was refused. Test `oturum/bayat.test.ts` fails without the change. |  |
| [ ] 3.7 | `belge`: Drive (`src/google/drive.ts`), templates, PDF / Word / UDF export in `src/servis/` | `belge.md` | `features/belgeler` |
|  | 3.7a done | `alan/belge/komut.ts` (belgeKaydet, belgeGonderildi, belgeAlanDuzenle, belgeSil) and `alan/belge/liste.ts` (belgeListesi, dosyaBelgeleri, sablonListesi, driveDosyaAdi, sablonAdiTemizle), registered; the spec tables as tests (28) and two session tests on the fake office (BELGE KAYITLARI now has its headings there). Numbers `BK-` follow the NUMARALAR floor and the rows. **Open (3.7b):** the Drive plug (`google/drive.ts` real adapter, fake, contract), `disaAktar` PDF / Word / UDF, `belgeOku`, `paragrafRolleri`, the letterhead, the editor window and the Belgeler screen on these queries. Note: one webkit journey (ağ yok) timed out once in a full run and passed on the rerun; watch it. |  |
|  | 3.7b-1 done | The Drive plug `google/drive.ts`: `DrivePlug` (yukle, oku, listele, kopyala, copeAt), the connector adapter (tools create_file, download_file_content, search_files, copy_file, get_file_metadata, trash_file, parameter names from the connector schemas), the REST adapter for the local page (multipart upload, `arrayBuffer` optional on `GetirYanit`), the fake and one contract run on the fake and on the adapter over the fake's tools. Nothing is deleted: `copeAt` trashes only an empty file or folder (K-227); a missing folder id is `klasor_yok`, a missing or trashed one `klasor_bulunamadi`. **Unproven (0b probe, owner side):** the real connector's answer shapes (file object keys, size, download field names) are read defensively, not confirmed. Not built: the session's use of it (save → `belgeKaydet`), `disaAktar`, `belgeOku`, `paragrafRolleri`, letterhead, editor, Belgeler screen. |  |
|  | 3.7b-2 done | `alan/belge/rol.ts` `paragrafRolleri` with the four spec examples. Still open in 3.7b: `disaAktar` (PDF / Word / UDF), `belgeOku`, letterhead, editor window, Belgeler screen, the session path save → `belgeKaydet`. |  |
|  | 3.7c done | The Belgeler list on the store: `oturum/belgeVeri.ts`, `ui/ekranlar/belge/BelgeListesi.tsx` (search with Turkish folding, state filter, "Gönderildi" with channel and date, "Düzelt", "Taslağı sil" disabled with its reason for a sent document), 4 component tests. The Şablonlar tab and "Drive'a kaydet" from the editor are still the old closed stubs: they need the Drive plug in the session, a source for it, and `disaAktar`. |  |
|  | 3.7d done | `servis/disaAktar.ts`: a stored-zip writer (CRC-32 checked by a reader in the test), Word (.docx: parts, A4, margins 2,5 / 2 cm, Times New Roman 12, role looks, escaped text, letterhead lines on top) and UDF (`content.xml`: whole text once plus paragraph elements by offset). **Unproven:** the UDF element and attribute names are from memory of the UYAP editor's files; open one in the UYAP editor before relying on it (owner side). The Word file has been checked only structurally, not opened in Word; the letterhead logo is not drawn (lines only). **PDF is not built** (B-05: the owner picks the bundle-size trade-off). Still open: `belgeOku`, the session path editor → export → Drive → `belgeKaydet`, the Drive source in the session. |  |
|  | 3.7e done | `servis/belgeDrive.ts`: `belgeyiDriveKaydet` (export → upload to the dosya's folder or the `dosyasiz` place → `belgeKaydet`; a failed upload or a missing folder runs no command) and `belgeKlasoru`. 5 tests on fakes. Not wired to a button: the session has no Drive source yet (needs the connector tool names probed and the REST token on the local page), and the editor window has no export menu on it. |  |
|  | 3.7f done | The Drive source joined the session (`OturumKaynagi.drive`, `oturum.drive()`; production gives `driveClaude()` inside Claude, nothing on the local page until its sign-in exists) and the editor window's buttons: "Dışa aktar (Word)" downloads a .docx on this computer, "Drive'a kaydet" runs `belgeyiDriveKaydet` and says honestly whether it saved ("Kaydedilmedi … yeniden deneyin" otherwise). Both stay closed or say so when not connected. The Drive connector's real tool answers are unproven (0b probe). Not done: UDF in the menu, PDF, `Yazdır`, `Şablon ekle`. |  |
| [ ] 3.8 | `src/gizlilik/` + Asistan (`src/google/claude.ts`, `src/google/gmail.ts` drafts only) | `asistan.md` | `features/asistan` |
|  | 3.8a done | `google/gmail.ts`: `GmailPlug.taslakOlustur` only (no send, delete or read; the plug test checks its own source), the connector adapter (tool `create_draft`, fields **unproven**: the Gmail connector is not attached here), the REST adapter (drafts endpoint, UTF-8 raw message), the fake, one contract run on fake and adapter. Already present from before: `gizlilik/` (hazirla, belgeButcesi, kapsamSatiri, alintiDogrula, uygulamaDiliVar, modelSecenegi). **Open:** `gizlenecekTutarlar`, `asistanBaglami`, the `servis` wrapper that refuses `uygulama_dili` before a draft, the morning-summary and 3-day-reminder drafts, the Asistan screen on these. |  |
|  | 3.8b done | `oturum/gizlenecek.ts` `gizlenecekTutarlar` (schema `gelirPara` marks, floor 1 000 TL, unique, largest first), `servis/asistan.ts` `asistanBaglami` (whitelist, 8 süre / 5 hearings) and `musteriTaslagi` (refuses `uygulama_dili` before the Gmail plug). Open in 3.8: morning-summary and 3-day-reminder drafts on first connect of the day, the Asistan screen on these, the real model call path (`servis` → `claude.sor`) on a connected host. |  |
| [ ] 3.9 | `hukuk`: calculators EXISTS — verify; Resmî tablolar, Gündem (İçtihat waits for the case-law service; Mevzuat out of scope) | `hukuk.md` | `features/hukuk` |
|  | 3.9a done | **The connection file is now a writable store** (new, serves 3.9 and 3.10): `Magaza.baglantiDosyasi` (role `baglanti`, tabs AYARLAR and EKİP read with plain-text schemas, key = ANAHTAR / KISA AD), bound again after every write that touches it (`baglantiyiYenile`), `DosyaDeposu.baglantiTablolari`, and one executor allowance: a file with no SİLİNENLER (`silinenYok`) may take a new row. A new row there has no Geri al (the inverse would need SİLİNENLER); an edited cell does. Then `alan/hukuk/tablolar.ts`: the 10 office tables + 2 read-only, `resmiTablo`, `aautKarsilastir`, `tabloListesi`, `resmiTabloSatirEkle`, `resmiTabloSatirDuzelt`, `resmiTabloGuncelIsaretle` (spec tables as tests, 21) and three session tests that write the real AYARLAR tab of the fake connection file. Calculators (`hesap.ts`, `faiz.ts`) already existed with tests; not re-verified against every spec row here. Open: the Hukuk screen on these, inbox `tablo_bozuk`, Gündem and İçtihat sources. |  |
|  | 3.9b done | The Hukuk › Resmî tablolar tab on the saved tables: `servis/resmiGirdi.ts` (`resmiTabloGorunumu`, `resmiGirdiKur`: the saved tables as the typed forms the calculators already take), `ResmiTablolarKayitli.tsx` (rows, Satır ekle, Düzelt, Güncel olarak işaretle, Geçmiş) and the Hesapla tab reading them when connected; not connected, the old page-only values stay. 3 component tests and 1 bridge test. Open in 3.9: Gündem and İçtihat sources, the inbox item `tablo_bozuk`, the AAÜT line on the Gelir cards (`aautKarsilastir` is not shown anywhere yet). |  |
|  | 3.9c done (proof of concept) | **İçtihat service** `hizmet/ictihat/` (own README, Dockerfile, 13 Python tests; `python3 -m unittest test_ictihat` in a venv with pyarrow, not part of `npm run tam`): one file, per-source packs the app can start and remove (`/indir`, `/kaldir`), Turkish-folded BM25 search with rough suffix roots, exact phrases, court and year filters, token auth, `--herkese` to share on a network, no query ever leaves the machine. Measured on 143k real decisions (see the owner message); full-corpus size and speed are extrapolated, not measured. App side: `servis/ictihat.ts` (REST client, fake, 4 tests) and the Hukuk › İçtihat tab (connect form kept on the device, Kaynaklar with download / remove / progress, search, open a decision; 4 component tests). Checked once end to end: real service ↔ the app's client on the sample. **Open:** the MCP wrapper for use inside Claude (Y-09), the full download and a speed measurement on the whole corpus, a proper Turkish stemmer, hosting choice (own Mac vs small rented server), packaging for other people (installer or a hosted copy). |  |
| [ ] 3.10 | `ayar`: settings, team, connection status, Denetim | `ayar.md` | `features/ayarlar` |
|  | 3.10a done | `alan/ayar/komut.ts`: ayarYaz (shape checks for the known keys), ekipEkle, ekipDuzenle, ekipPasifYap (open dosyalar, open görevler and AKTİF in one plan), buroProfiliKaydet, driveYeriDegistir (refuses folders bound for another büro), ofisTalimatiKaydet (five earlier versions in the cell), uslupOrnegiEkle; 26 spec-table tests and three session tests that write the fake connection file. `GÖREVLER` joined the store (`kayitTablolari.gorev`). **Not built:** `denemeKaydiOlustur` / `denemeKaydiKaldir` (an older `servis/deneme.ts` exists and was not reconciled with the spec), the queries `ayarGorunum`, `baglantiDurumu`, `denetimKaydi`, `destekSayilari`, the Ayarlar screen on these, the inbox items `taninmayan_ayar`, `ayar_json_degil`, `son_aktif_uye`. A new EKİP or AYARLAR row has no Geri al (see 3.9a). |  |
|  | 3.10b done | "Büro ve ekip" of the Ayarlar page on these commands: `oturum/ayarVeri.ts`, `ui/ekranlar/ayarlar/BuroEkip.tsx` (team list with Kişi ekle / Düzenle / Pasif yap with a successor, büro profile per büro) and 4 component tests. The journey runner got `YOLCULUK_AD` (run one journey) and `YOLCULUK_AYRINTI` (full error text). The "ağ yok" journey was racy, not the page: after the reload and reconnect the page may write the waiting item by itself before the panel is looked at, and a page still starting may take the route back; the journey now accepts both and asks the route again. 8 of 8 reruns pass. |  |
|  | 3.10c done | `oturum/denetim.ts` `denetimKaydi` (ETKİNLİK newest first, kind by the line's words and command name, filter by kind and person) and the Denetim panel on Bağlantı ve durum. The kind classification is by words, so it is coarse: "Uyarıya rağmen" and "Dışa aktarma" appear only once the commands write those words. Still open in 3.10: `baglantiDurumu` lights, `destekSayilari`, DENEME records. |  |

- [ ] **3.11 Slice gaps the table does not name.** One branch `faz3/bosluklar`. Do not write the live 2026 masraf
      ledger. Do not rebuild Soorgla, Mevzuat, OCR, İçtihat, or a row delete.
      - D-03, D-04a. Every column and every field the program writes is mapped both ways, and a test proves it.
        Reason: the slices name their tabs and do not prove the map.
      - D-05, D-07. Bugün lists new UYAP / UETS evrak from a listing, and feeds "bildirilmedi", "Drive klasör" and
        "sıradaki işi yok". The program does not file on UYAP. Reason: 3.4 says queries only and does not name these feeds.
      - D-21, D-23. Calendar guests, and "Google Takvim'e yaz" / "Onar" re-run a record's Calendar side effect.
        Reason: 3.1 names the reconciler and not these two.
      - D-22. A toplantı / arabuluculuk meeting can be recorded. Reason: 3.3 does not name it.
      - D-02, D-25, D-30. The anlaşma keeps KDV / STOPAJ and its missing fields; a Gelir save does not write half a
        pair; GELİR KISALTMASI feeds the Ödeyen list. Reason: 3.5 names the tabs, and KARARLAR still has no format step for the kısaltma. Tahsilat field correction is this step. Masraf SORUMLU on the live ledger is not (Y-24).
      - F-01, F-02, D-28. The one-time carry-over counts through the command record. A second masraf carry-over cannot
        be checked, because the old per-client tabs and their kuruş totals are not in the copy. Do not invent those
        rows. Do not parse the 35 archived client tabs. The müvekkil ekstresi PDF is a read, not a ledger write.
        Reason: 3.6 names the conversion tool and not the missing totals.
      - D-34, D-35a, D-36, D-64, E-09. Templates keep their structure and a failed template undo is told; a new dosya
        folder name never ends "(undefined)"; the document window's dock, künye and Şablon ekle are honest; Drive
        listing uses Drive's own times and pages; the four Drive-service gaps (prune, "daha fazla", "listelenemedi",
        copy fallback on the Sheets budget) are closed. Reason: 3.7 names Drive and does not name these gaps.
      - D-38, D-41, D-42. An unreadable pick stops a Claude job, a document fence cannot be forged, and drafts split
        into their blocks; Asistan's document pane is the document window; an Agent rapor can be saved as the dosya's
        ÖZET. Reason: 3.8 does not name them.
      - D-31, D-50. Another Gelir / Masraf file is chosen through the bağlantı dosyası; the five settings rows that
        nobody read are either built or dropped by a recorded decision. Reason: 3.10 does not name them.
      Exit: `npm run tam`.

## Phase 4 — Cutover (owner present)

- [x] 4.1 Defaults confirmed by the owner (`docs/KARARLAR.md` Y-10…Y-26).
- [ ] **4.1b Needs a second computer, a phone, or a bench.** Do not fake these. Do not mark one done from a single laptop.
      - A-11, C-4, C-5, C-6. Screens run on the real modules; the 30-second WebKit stall is found on WebKit, or written
        down as gone with the old scenario; an old suite is retired only after a new check covers its behaviour; the
        old sources are deleted only after that. D-69 (no page globals) is inside C-4.
      - D-09, D-14, D-19, D-37, D-43, D-49, D-52, D-53, D-57. Each remaining screen row is built, dropped by a recorded
        decision, or named on a later step. D-37, D-43 and D-57 are the same completeness proof for Belgeler, Asistan
        and the shell; the old list left them beside the named screens.
      - E-01, E-02. Four devices on one bench, and a large office stays smooth.
      - E-03, E-03a. Phone 375 and tablet 768 on every screen: nothing cut, kayıt numbers on one line, "Son 12 ay"
        shows this month. E-03a is the layout detail E-03 does not spell out.
      - E-04. Esc closes, focus returns, and every control is reachable.
      - E-05, E-06, E-07, E-08, E-11, E-12, E-13, E-15, E-16, E-17, E-19, E-20. Writer, reader and residual notes, the
        UETS deemed day, and the polish of Bugün, Dosyalar, Dosya, Mali, Belgeler, Asistan, the palette and settings.
      - D-32. Four Mali behaviours (nevi move, warnings, bulk assign, strike-through) are proven on a copy. The live
        2026 ledger is not written. Reason: they have never been run, and 3.6 does not name the four.
- [ ] **4.1c Owner publishes.** G-01, G-02, G-03, G-04, G-05, G-06, G-07, G-08. The publishable file and its checksum,
      the capability declaration, the publish note, the Turkish guide, the rehearsal checklist, applying that rehearsal,
      the independent re-check, and a history scrub only on the owner's yes (Q-82). The user publishes. This step is
      not done in a coding session.
- [ ] **4.1d Before that publish.** D-56 waits until a newer publish exists; there is no remote yet, so the version
      fence is not built here. D-70: a check fails if a tracked file contains a real client name. Reason: G-08 scrubs
      history on the owner's yes; D-70 is the current tree.
- [ ] 4.2 Rehearse on copies of the office sheets: format run, a day of normal use on two devices.
- [ ] 4.3 Format run on the real files; publish `dist/index.html` as the artifact.
- [ ] 4.4 When every other step is ticked: delete the old folder (`rm -rf ~/Documents/KCD\ Hukuk\ 1.0`); its history stays on GitHub (udaykalkal/kcd-hukuk-yeni).

## Phase 4a — Relay host (Y-48)

- [x] **4a.1 Relay proof on copies.** Branch `faz4/aktarici`. `hizmet/aktarici/aktarici.mjs` (serves `dist/index.html`, Google approval once, passes only allowed Sheets / Drive / Calendar paths on, refuses a write from another site, optional per-file allow-list; `node --test hizmet/aktarici/aktarici.test.mjs`), `src/google/aktarici.ts` (the page finds the relay and sends its Sheets calls there), `src/oturum/uretim.ts` (the relay names the connection file, so nobody pastes an id). Exit: `npm run tam`, then on copies of the office sheets: connect, read every file, one write and its undo. Done 24.11.2026: read 6 files · 36 tabs · 2,450 rows; write, undo, conflict and the other-site refusal proved; results and the five findings are in `docs/KURULUM-VE-BAKIM.md` §8.
- [ ] **4a.1b Findings of the live test.** The fourteen findings and the order of work are in `docs/KURULUM-VE-BAKIM.md` §9–§10. Each defect starts with a failing test. Order: speed and whole writes (with 4a.2, 4a.3), the data-reading defects (e-SMM, AY totals, Takvim week, old hearings), what a lawyer sees first, then 4a.4.
- [x] **4a.2 One batched write per file** (`values:batchUpdate` in the plug; today one request per range can stop half way).
- [x] **4a.3 Write lock per file in the relay** (closes the gap between the last re-read and the write, and two devices taking the same new number). Built (branch `faz5/yazma-kilidi`, not merged, not deployed): (1) every write of a workbook through the relay runs under an in-process lock per spreadsheet (`kilitKur` in `hizmet/aktarici/aktarici.mjs`; Cloud Run stays at max 1 instance, a second instance would need a Firestore lock). The page sends `x-kcd-beklenen` (the guard's ranges and a short hash of what it read, `src/google/beklenen.ts`, same function as `beklenenOzeti` in the relay); inside the lock the relay reads the ranges again and answers 409 `cakisma` when the hash differs, writing nothing. `sheetsRest` maps that to `cakisma`; the executor then decides again from the cells (done / write again / real conflict). A header over 6 KB is left out (the write is still serialised). (2) `POST /aktarici/numara {dosya, onek, etiket, adet, en}`: under the same lock it raises the TAVAN of the series in NUMARALAR of the connection file (only that file) and answers the last number; `komutKos` plans, asks the relay for the numbers the plan needs (`ekle` steps of this device, plus the activity line), and plans again on them; offline or on any refusal it keeps the local numbering (the device tag keeps numbers apart). (3) The database path already refuses a stale commit (`tabloDeposu` counter precondition, test "yazma çakışması"). Tests: `hizmet/aktarici/yazmaKilidi.test.mjs`, `src/google/beklenen.test.ts`, `src/oturum/numaraAyir.test.ts`, `src/veri/yurutucu.tek.test.ts`. Not looked at in a real browser or on the live relay.
- [~] **4a.4 Hosting and the lawyers' login** — done 24.11.2026: Google sign-in checked against EKİP, Cloud Run, secrets, private repository, `npm run yayinla` (log in `docs/KURULUM-VE-BAKIM.md` §8). Left: Google app to production, publish from the repository without the Mac, Drive / Calendar / model / key store / control panel / İçtihat through the relay (§4b). Original line: (allow-list of e-mails; Google app to production; Drive, Calendar and the model through the relay; İçtihat behind it).
- [~] **4a.6 Pop-ups, drop-downs and windows** (`docs/KURULUM-VE-BAKIM.md` §4f). Done 24.11.2026: `src/ui/ds/Pencere.tsx`, every pop-up on it, one form layout and one drop-down look. Left: draggable dividers with remembered widths, a checklist per screen at desktop and phone width.
- [~] **4a.7 One sign-in connects everything** (§4g): office calendar through the relay; first sign-in asks once for the person's own calendar and mail-send; Ayarlar shows and removes the connection.
      DECIDED 25.11 (owner's 12-hour go-ahead): the office calendar through the relay is built and stays; per-person calendar and
      mail-send scopes are NOT requested now — they are "sensitive" scopes that make Google show an "unverified app" warning to
      lawyers and cap users until Google verifies the app (weeks, a review). Revisit only if a lawyer needs their own calendar.
- [ ] **4a.8+ (owner, 24.11.2026 night — supersedes the stage list below where they differ; design in
      `docs/VERITABANI.md` §8)**: (a) the starting data set from the sheets with a devir günü: everything imported,
      old open items archived as history, three short lists so nothing live is lost; (b) records completed by an
      enrichment pass and an "Eksik bilgiler" worklist; (c) Gelir and Masraf imported in full with a reconciliation,
      dashboards on the database; (d) the office calendars and the to-do lists brought in as duruşma / süre / toplantı
      / görev, with no duplicates (event id on the record, the program's own stamp, matching before creating), the
      program's record as the truth and calendar changes shown for acceptance; (e) "Takvime ekle" on every duruşma,
      süre, görev and toplantı for me or teammates, and "Yeni › Toplantı / Etkinlik"; (f) **when the database is
      complete the sheets end**: no nightly write-back into the old sheets, they are locked as the archive; a dated
      backup workbook goes to "9- KCDAI / Yedekler" every night; the Sheets path, the bağlantı dosyası and the cell
      conflict machinery are removed from the program. To confirm with the owner: which calendars "AYD and KYC" are
      (the connection file's bürolar are KCD and AYH).
- [ ] **4a.8 Office database, built toward a cut-off day** (§4h and the full design in §4h-b: every collection, what is
      new in it, the relay as its only door, the bağlantı dosyası tab by tab, the new Ayarlar, cost, and the four
      decisions the owner makes first; owner, 24.11.2026: "maybe one day the whole team
      decides on a cut-off and starts using just the app… build it carefully"). Stages, each proved before the next:
      (1) the store's shape written from the schema: **a collection for every tab the office has today, with every
      field typed** (dates as dates, money as kuruş, yes/no as yes/no, links to a dosya or müvekkil as links, who and
      when on every change), designed for the fewest reads per screen; with it an **analysis of the bağlantı dosyası**:
      today that sheet tells the program which sheets, tabs, folders, calendars, people and settings exist. With a
      database, people, settings, folders and numbering move into the database; what remains of the connection file is
      only the list of sheets the nightly run writes to, and it may not need to be a sheet at all. The analysis lists
      each of its tabs (SÜRÜM, BÜROLAR, KLASÖRLER, TABLOLAR, SEKMELER, TAKVİMLER, NUMARALAR, AYARLAR, EKİP, ETKİN,
      E-POSTA) with where it goes and why, and is agreed before anything is built; (2) import of the
      copies with a cleaning report; (3) the program reads and writes the store behind the same commands, all journeys
      green on it; (4) nightly write to the sheets with read-back and a morning report, "Şimdi eşitle"; (5) a week on
      the copies, compared cell by cell every morning; (6) rehearsal with the team; (7) **cut-off day**: the sheets are
      frozen and protected, the last import is checked by the office, from then on the program is the only writer and
      the sheets are the nightly ledger and backup; (8) **a daily backup of the whole database written to the office's KCD AI folder on Drive ("9- KCDAI", in a
      "Yedekler" subfolder) — a requirement (owner, 24.11.2026)**: one dated file per night after the sync, readable
      without the program (one sheet or JSON file per kind of record), 30 daily and 12 monthly copies kept, the
      morning report says the backup's size and row counts, a missing or smaller-than-yesterday backup is a red
      banner for the yönetici, and a restore from a backup is rehearsed on the copies before the cut-off day.
      Earlier wording: proof only: Firestore import of the copies with a cleaning report, the journeys on the store, a week of nightly writes compared cell by cell. A decision of the owner follows; `docs/MIMARI.md` changes only then.
- [ ] **4a.5 Remove what the relay replaces** (connector adapters, plug resolver, `KCD HESAPLAR` passwords and keys), only after 4a.1–4a.4 passed.

## Phase 5 — Every screen as a lawyer uses it (owner, 24.11.2026; design in `docs/KURULUM-VE-BAKIM.md` §4i)

One screen at a time, in this order. Each task: checklist in the note → brief → build → every row tried on the copies
at desktop and phone width → merge.

**The standard every screen and every pop-up is held to** (owner, 24.11.2026: "think as a real lawyer working all day;
all space is important real estate; every pop-up with its business logic and flow; colours, fonts, logic for each").
Before a screen or pop-up is built or rebuilt, these are written down for it and checked after:
1. **The job.** What the lawyer came to do here, in one sentence, and the three things done most often. Those three
   are reachable in one click and take the most space.
2. **The flow.** Where the lawyer comes from, what happens after each action, where they land next; no dead end, no
   control that does nothing, no explanation of the program's inner workings on the screen.
3. **The life cycle** of what the screen shows (its states, who moves it on, what must never happen).
4. **Space.** Nothing permanent that is used rarely: filters, calculators and forms fold away or open in a window;
   empty fields are not listed; the working area gets the width. At phone width the same job is still possible.
5. **The Agent on that screen** does that screen's work: on a dosya it writes a dilekçe from the dosya's documents
   with a şablon, summarises, finds emsal, extracts dates; on Takvim it prepares a hearing; on Mali it explains a
   balance. It never shows a request that goes nowhere.
6. **One look.** The shared tones for status and urgency, the serif for titles and paper, the same buttons, chips,
   windows and drop-downs everywhere; text in the lawyer's words.
8. **One product, one kit** (owner, 25.11.2026, with the Ayarlar rebuild: "the whole product needs to look as one
   product"). Every remaining screen (package 7: Müvekkil, Belgeler, Mali, Takvim, ⌘K, the sign-in pages) is built
   from the parts the finished screens already use, never from new look-alikes:
   - page = a title line, then **cards** (`Kart` in `src/ui/ds/ayarParcalari.tsx`: title, one muted sentence, a state
     line, at most two buttons); numbers as `Rakam`; tabs as `Sekmeler`; any list longer than a screen as
     `SayfaliListe` (search box, 50 a page);
   - a list of records = the Dosyalar list's bar (search, "Filtreler" with chips, saved views, sort, count) and its
     two-line rows with the status chip, the sorumlu chip and the next date;
   - a row of a record = `KayitEylemleri` (tick, "⋯", the calendar mark); a form = the "Yeni" forms with
     `YazimNotu` and `TakvimSecimi`; anything long or rare = a `Pencere`, full screen on a phone;
   - groups inside a page = the left list on desktop and a row of chips on a phone, as in Ayarlar; the address keeps
     the group, the filters and the open record;
   - a new part is added to the kit only when no existing one fits, and then every screen that needs it uses it.
   A screen is not done until it has been put beside Ayarlar, Dosyalar and a Dosya page at desktop and phone width
   and reads as the same product (same spacing, card edges, heading sizes, chip tones, button order).
7. **Proof.** Each row of the screen's checklist tried on the copies by the main session, at desktop and phone
   width, before it is called done.

**Work packages: what is built together** (owner, 24.11.2026 night: "check which requirements are similar, do them
together, and then proceed accordingly"). The tasks below stay as they are; this is the order and the grouping.

| # | Package | Tasks in it | Why together |
|---|---|---|---|
| 1 | **Kayıtlar ve takvim** — add, edit, complete, remove anything, and the calendar | 5.4e "Yeni" adds everything · 5.4f edit / complete / remove · 5.7 Takvim · one shared agenda row for Bugün and Takvim (§4j) · "Takvime ekle" for me or teammates · reading the three office calendars without duplicates (`VERITABANI.md` §8.4) · 5.4d folder link (finishing) | one set of forms and one row component serve every screen; the calendar is the same records seen from outside |
| 2 | **Veritabanı** — the office's data in one fast place | 4a.8 and 4a.8+ (shape, import with the devir günü, enrichment, reconciliation, the program on the database, nightly backup to KCD AI, the sheets end) · 5.8 Gelir and Masraf dashboards · 5.13 speed pass · safe numbering · conversations and drafts kept · 4a.3 (falls away) | everything slow or fragile today comes from the sheets; dashboards and speed need the database |
| 3 | **Yazım ve araştırma** — from a question to a filed paper | 5.3 emsal with scoring and Atıf kontrolü · 5.3a İçtihat panel (rest) · the case-law engine and loading Emsal and Danıştay · Belge window leftovers (5.4c) · dosya Agent leftovers (5.4b) · foreign-letter and citation checks | one flow: draft → check → cite → save → file |
| 4 | **UYAP ve süreler** — what the court sends and what it starts | 5.5 UYAP tab · 5.10 add-on and e-tebligat · 5.11 deadline rules confirmed · reading mail (part of 4a.7) | a tebligat is useless without the right süre, and the süre rules need the office's confirmation once |
| 5 | **Hesaplamalar ve resmî tablolar** | 5.9c every calculator · 5.9d tables by connector · Hukuk › Süre hesabı merged with the dosya's süre (§4j redundancy) | a calculator is only as right as its table |
| 6 | **Kişiler, giriş ve yönetim** | 4a.7 one sign-in · profile photos, Büro ve ekip · Yönetim panel · 4a.5 old sign-in code removed · 5.1c | all are about who a person is and what they may do |
| 7 | **Kalan ekranlar** | 5.5b Dosyalar filters · Müvekkil page · Belgeler list · Ayarlar · ⌘K · sign-in pages; each walked and audited | small, independent; done between the packages |

Order: **1 now** (it is what lawyers do most every day, and its forms are reused by the database), then **2** (the
root of speed and of the dashboards), then 3, 4, 5, 6, with 7 in between. Every piece is walked and audited before it
is called done.

**Screen walk** (owner, 24.11.2026: "you will have to check everything, every component, every screen, think as an
end user like a lawyer"). Every screen and every pop-up below is walked by the main session in a real browser on the
copies, as a lawyer doing that screen's job, at desktop and at narrow width, opening every control once. A line is
ticked only when the whole page was looked at, not the part that changed. State on 24.11.2026:

**Audit of each screen** (owner, 24.11.2026: "not just that: the logic, the flow, the integrations, redundancy,
everything"). The walk answers eight questions for every screen and pop-up, in writing, in the note; a screen is done
when all eight have an answer and what was found is fixed or listed:

1. **Logic.** Is every rule right for a Turkish law office? Dates and periods (tatil, adli tatil, e-tebligat's fifth
   day), money (kuruş, KDV, stopaj), numbering, status and stage changes, who is "Benim". Each rule checked against a
   worked example from a real closed file, and kept as a test.
2. **Flow.** Can the lawyer finish the job that brought them here without leaving, and does each action lead to the
   next sensible place? The day's journeys are walked end to end across screens (list below), not screen by screen only.
3. **Integrations.** Everything the screen touches outside itself, each tried in four states — works, slow, refused,
   unreachable: Sheets (read, write, conflict, undo), Drive (list, read every file kind, save, open), Calendar, Gmail,
   the model (answer, empty, slow, stopped, no key), the case-law machine, Resmî Gazete, later UYAP files. The screen
   says what happened and what to do, in the lawyer's words, in every state.
4. **Redundancy.** The same thing offered in two places or two ways; a sentence printed twice; two buttons with one
   effect; screens that overlap (Asistan page and the dosya's Agent, Hukuk › Süre hesabı and the dosya's Süre, Belgeler
   and a dosya's Belgeler, Takvim and Bugün); old code no screen uses any more. One way is kept, the rest removed.
5. **Data.** What is written where; is it undoable and logged; what if two people do it at once; what if the page is
   closed half way; does the sheet show exactly what the screen said.
6. **Failure and edge cases.** Empty, one, a thousand rows; very long names; missing fields; a dosya without a Drive
   folder; a müvekkil without a dosya; today at midnight and at year end.
7. **Permissions and privacy.** Who may see and do this (income, team, office keys); what leaves the office (to a
   model, to a provider) and whether the privacy gate covers it; nothing sensitive in an address, a log or a file name.
8. **Speed.** How long opening and each action take on the copies, and how many requests; anything over two seconds
   is explained or fixed.

**The day's journeys, walked end to end** (each a line in the note with its result):
- Morning: sign in → Bugün → open today's duruşma dosya → read the özet → prepare with the Agent.
- A tebligat arrives: bring it in → it is matched to a dosya → süre proposed and confirmed → shows on Bugün and Takvim.
- Write and file: dosya → Agent drafts from ticked documents and a şablon → edit in the Belge window → Atıf kontrolü →
  save to Drive → download UDF → mark "Sunuldu" → the dosya's history shows it.
- After a hearing: enter the result → next date → calendar → müvekkile bilgi notu.
- New client and case: çatışma kontrolü → müvekkil → dosya → Drive folder → ücret anlaşması → first tahsilat → makbuz.
- Month end: who owes what → reminders → masraf passed on → the Gelir and Masraf dashboards agree with the sheets.
- Research: İçtihat search → open a decision → add to the dosya's Emsal → cite it in a draft.
- Office: add a lawyer by Gmail → they sign in → see only what they should; remove them → they cannot sign in.

| Screen / pop-up | Rebuilt | Walked whole, desktop | Walked narrow | Open points |
|---|---|---|---|---|
| Sign-in pages (relay) | logo added | no | no | — |
| Bugün | yes (5.6) | yes (local and hosted) | yes (local) | audit questions; "Benim" default; old auto-made görevler fill Geciken; gündem sources beyond Resmî Gazete |
| Dosyalar list | first pass | yes (earlier) | yes (earlier) | filters take a third of the width (5.5b) |
| Dosya page | yes (5.4) | yes | no | Mali, Geçmiş placeholders; subfolders for the Agent |
| Dosya › Agent panel | yes (5.4b) | yes (hosted) | no | pre-ticked documents, Emsal bul |
| Belge window | yes (5.4c) | page mode yes | no | dock mode, Agent rewrite, İndir, Yazdır, Sunuldu not yet tried |
| Asistan page | yes | yes (hosted, with a real request) | empty state only | dosya chooser; split view's top row; audit in §4j |
| Yeni (dosya, müvekkil) | window done | yes | no | six kinds without a form |
| Takvim (+ kayıt, sonuç pop-ups) | pop-ups only | pop-up only | no | whole screen (5.7) |
| Belgeler list | no | no | no | — |
| Mali (+ tahsilat, anlaşma, masraf pop-ups) | pop-ups only | no | no | dashboards (5.8) |
| Müvekkil page | no | no | no | — |
| Hukuk › Süre hesabı, Hesapla | no | no | no | calculators (5.9) |
| Hukuk › İçtihat (+ karar window) | yes (5.2) | search and results yes | no | karar window, find-in-text, kaynaklar not tried |
| Hukuk › Emsal, Resmî tablolar, Gündem | no | no | no | — |
| Ayarlar › Ben, Büro ve ekip | no | no | no | photos |
| Ayarlar › Asistan (keys) | yes (5.1b) | yes (local) | no | "Dene" with a real key |
| Ayarlar › Bağlantı ve durum | no | seen once | no | becomes Veri ve eşitleme with the database |
| Ara / komut (⌘K) | no | no | no | — |
| Notice card (bottom right) | words fixed | no | no | closes itself after "done" |

- [x] **5.1 Dilekçe chain.** Proved on the hosted site 24.11.2026 with the office's NVIDIA key
      (`nemotron-3-ultra`): one UDF picked from Drive (search 3 s) → "Dilekçe ya da belge yaz" → the draft arrived
      as it was written (first text after about 50 s, 9,862 characters, finished in under 4 minutes) → "Belge olarak
      aç" → "Drive'a kaydet" → a 19 KB .docx in the test folder "DENEME · dosyasız çalışmalar" and row BK-0001 in
      BELGE KAYITLARI of the copy (Taslak, who, when). Left for the Belge window's own pass (5.4): it still shows
      "Kaydedilmedi. Yazma kapalı." beside "Drive'a kaydedildi"; the file is named after the question instead of the
      kind of paper; the window is cramped beside the conversation; the draft's quality and its citations are the
      model's and are not yet checked by anything (5.3 Atıf kontrolü); the real connection file has no place bound
      for documents without a dosya.
- [~] **5.1a Answers that arrive as they are written (streaming).** Built 24.11.2026 (relay and page, Durdur, seconds shown; limit is 60 s of silence, 15 minutes in all); proved on the hosted site with 5.1. Found 24.11.2026: with the NVIDIA key a short
      question is answered in 16 s by `nemotron-3-ultra`, but a real dilekçe request (the document, the instructions,
      a long answer) did not finish in the 3-minute limit. The relay should pass the provider's stream to the page:
      the lawyer sees the text appear, "Durdur" stops it, and the limit becomes "no new text for 60 s" instead of 3
      minutes in all. Only after this (or with a faster provider's key) can 5.1 be proved to the end.
- [ ] **5.1c Gemini from the office's own Google Cloud: NOT built in, NOT a default** (owner, 24.11.2026: "ensure no
      paid one; paid ones are only selected intentionally by using an API… so we do not get a bill unknowingly").
      Decision: the program never calls a model that bills the office's Cloud project on its own. A model is used
      only when a person has put a key under Anahtarlar and chosen that model; with no key, Asistan says "Model
      anahtarı yok" and does nothing. Gemini through the project (Vertex AI) stays an option the yönetici can switch
      on deliberately in Ayarlar, shown with the words "Ücretlidir, ofisin Google Cloud hesabına yazılır", with a
      monthly limit that stops it, and off by default. It is not enabled in the project until the owner says so.
      Facts kept for that day: it needs no key, works for every signed-in member, a European region can be chosen;
      a lawyer's own Gmail or Gemini subscription cannot be used by a program; a free AI Studio key can be added
      like any other key but must not be used with client documents (the free tier may use what is sent).
- [~] **5.1b Several API keys at once** (owner, 24.11.2026). Built: the relay keeps up to 8 keys per person and for
      the office (keys saved earlier still work), a key is added beside the others and removed one at a time, a
      question names its key, nobody can use another person's key; Ayarlar › Anahtarlar shows two lists with "Anahtar
      ekle", "Dene", "Kaldır"; the model drop-down is grouped by key. **Where keys live (owner asked): in Google Secret
      Manager of the office's own Cloud project (`kcd-anahtarlar`), encrypted; never in the browser, a sheet, a log or
      a backup; after adding, nobody can read one back. They do NOT move into the office database**, because the
      database is written to the sheets nightly and backed up to Drive in readable form; the database keeps only the
      name, provider, last four characters, who added it and when. Left: per model "answered when last tried".
- [~] **5.2 İçtihat screen.** Built 24.11.2026 (tests pass; not yet looked at on the hosted site). Search first (one box, court and year filters, source chips); results with künye, date and
      the matching lines; the whole decision in a window with find-in-text and "künyeyi kopyala"; sources management
      for the yönetici only, folded away.
- [~] **5.3a İçtihat within reach on every working page** — built and published 24.11.2026; walked on the hosted site
      at desktop width from the Asistan page: the "İçtihat" button beside "Belge seç" opens the window, a search on the
      AYM sources answered at once (20 results), a decision opened beside the results with find-in-text and "Künyeyi
      kopyala", "Sohbete ekle" put it in the composer as "⚖ <künye>". Not yet tried: sending a request with a decision
      as a source; "Dilekçeye ekle" from the Belge window; narrow width; ⌘K and Bugün entries are not built.
      Original task: (owner, 24.11.2026: "İçtihat falan gibi bir şey de var, o sayfada da
      bakabilmek için bir düşün"). A lawyer should not leave the page they work on to look up a decision. One shared
      "İçtihat" side panel (the search and decision view of Hukuk › İçtihat as a component) opens from: the Asistan
      page (a button beside "Belge seç"), the dosya's Agent panel, the Belge window (a tab again, this time working),
      and the ⌘K search ("içtihat: kira tespit"). In it: search, results with künye, the whole decision with
      find-in-text, "Künyeyi kopyala", "Sohbete ekle" (the decision becomes one of the request's sources, so the Agent
      can use and cite it), and inside the Belge window "Dilekçeye ekle" (verbatim, copied by the program). On Bugün,
      the gündem later also lists new decisions of the high courts. First step of 5.3; built before the scoring.
- [x] **5.3c Search speed and the best fifteen** (owner, 24.11.2026 night: "it needs to be very fast"; "just top 15
      … with scoring"). Done 25.11.2026: all three loaded sources are on the new engine; the service loads its
      index into memory at start and reads the candidates' rows and texts in parallel. Measured on the machine, ten
      questions never asked before, Yargıtay (9.8 million decisions): 0.4–0.8 s each; three sources together 1.3 s
      (the old engine: 59–122 s). Every search returns its best 15 with a 1–100 score, sorted. Left: after a restart
      the index needs about two minutes to be in memory again (searches in that time take 2–10 s); the old index
      still occupies ~12 GB on the disk (`yeniden-dizinle <kaynak> --fts-sil` frees it); Emsal and Danıştay are not
      loaded, and with them the indexes will no longer fit in this machine's memory — a larger machine or a faster
      disk costs money and waits for the owner's yes; results source by source as they arrive.
- [~] **4a.8 stage 2, started 25.11.2026.** Relay: the database's door is written and tested (`hizmet/aktarici/
      veritabani.mjs`: only a yönetici, only the collections of the design, only the trial environment `deneme` until
      the configuration opens the real one, 18,000 writes a day at most so the free allowance is never passed, no
      delete). A helper is building the conversion of the tables into typed records with the cleaning report, the
      three short lists and the panel "Veritabanına aktarım (deneme)". **First preview on the copies (25.11.2026, nothing
      written):** 2,318 records in 15 kinds (müvekkil 246, dosya 737, duruşma 75, görev 21, tahsilat 391, masraf 745 …),
      0 broken links, 0 duplicate numbers, the three short lists filled (7 open görev, 3 hearings without a result).
      Faults found reading the report, with the helper: 204 hearings skipped because of their long record numbers;
      ~2,000 questions that are only a lawyer's first name; company-name rules; no anlaşma or taksit came through;
      the report needs grouping. **Written 25.11.2026:** after three rounds of fixes the preview gives 2,522 records, 0
      skipped rows, 0 broken links, 0 duplicate numbers, 366 real questions; all 2,522 were written to `deneme` on the
      live site and every kind's count in the database equals the preview's (dosya 737, masraf 745, tahsilat 391,
      duruşma 275, müvekkil 246, etkinlik 71, görev 21 …). Five records read back: typed, linked and traceable to their
      cell. The day's write count is now kept in the database itself (25.11.2026), so a restart cannot start the allowance
      again. Open: a tahsilat read back without a date (check the column); the 366
      questions need a way to be answered; anlaşma, taksit, not, tebligat, emsal, yazışma are empty on the copies —
      check the real tables; then stage 3: the program reading the database.
- [~] **4a.9e A remark on every record that could not be tied** — CHECKED 25.11.2026: the remark is built (`not.ts`), shown on the rows and in the import report, searchable in Eşleşmemiş, and saved on the record in the database (`eslesmeNotu`). NOT done: the nightly backup workbook copies the database's tab grids only, and the remark lives on the record collections, so it is not in the backup yet (needs the backup to also write the records; to be built with the first clean load). (owner, 25.11.2026: "at least write somewhere in
      remarks, based on what is written in the sheets, so it is easy for them to assign"). Every eşleşmemiş tahsilat,
      masraf, dosya, duruşma or belge carries "Tabloda yazan": the cells of its own row that say whose it is — the
      typed client name, açıklama, nevi, the dosya or esas text, court, parties, date, amount, who entered it, and
      the tab and row it came from. Shown on the row in Mali › Eşleşmemiş and in the import's lists, searchable,
      kept on the record in the database (`eslesmeNotu`) and written beside the row in the nightly backup workbook.
- [~] **4a.9d Eşleşmemiş: money is tied only when certain, the rest by a person** — built and published 25.11.2026.
      On the copies: 287 money rows are not tied (tahsilat 279 rows · 6.164.779,09 TL under 85 typed names, many with
      a suggestion); accepting one suggestion tied its 3 rows and the total fell by their 184.000 TL. With the helper:
      a confirmation before a suggestion is applied, the list in the product's look, the Müvekkil page link, large
      groups in parts. Not walked: Müvekkile bağla with a dosya, Yeni müvekkil oluştur, undo, phone. Original: (owner, 25.11.2026: "unmapped in
      gelir can stay as unmapped with the name … ability to map manually to a müvekkil or create a new müvekkil …
      matching with müvekkil plus a dosya under it, or just müvekkil"). `docs/VERITABANI.md` §8.2d (corrected). Import:
      certain ties only, suggestions kept beside the row, nothing created. Program: Mali › Eşleşmemiş (grouped by
      typed name with count and total; Müvekkile bağla with an optional dosya of that müvekkil; Öneriyi kabul et;
      Yeni müvekkil oluştur), the same list for dosyalar with no müvekkil, "Eşleşmemiş" as its own line in the sums.
- [ ] **4a.9c Everything mapped to its müvekkil** (owner, 25.11.2026: "map every detail for the müvekkil … mali,
      duruşma, gelir, masraf, everything … one clean full DB to start with"). Rule, the five steps for a label with no
      müvekkil, the müvekkil's index and the checks the load must pass: `docs/VERITABANI.md` §8.2d. Touches: the
      import (4a.8 stage 2 — ties and created records, "müvekkile bağlanamayan kayıt: 0", sums equal per year), the
      first clean load (4a.9b), the Müvekkil page (shows the whole index: 5.9b), Mali and its dashboards (5.8: by
      müvekkil), the "Eksik bilgiler" worklist (4a.8+ b), Birleştir for possible duplicates.
- [ ] **4a.9b The first load is clean, with no list for the lawyers** (owner, 25.11.2026: "you will have to solve
      all on your own at the first DB preparation … start from clean, organised data"). Decisions for every kind of
      question: `docs/VERITABANI.md` §8.2c. Being built: the rules return no question for those shapes; "Tümünü
      uygula"; the import's report shows düzeltilen · olduğu gibi bırakılan · olası çift müvekkil (the only list a
      person sees). At the first load: copy the tables in (3a), apply everything, keep the report.
      **Trial load 25.11.2026 (copies → `ortam/deneme`, from the live site):** 2,775 records, 16 kinds, every count
      read back equal (müvekkil 247, dosya 737, duruşma 275, tahsilat 391, masraf 745, müvekkil özetleri 248 …);
      5,207 corrections applied in the typed copy, 9 kept as typed, 55 possible duplicate müvekkil pairs (offered,
      not merged), eşleşmemiş 278, all checks pass. 2,921 of the day's 18,000 writes used. Tahsilat now carries
      `donem` from TARİH, else from AY. Birleştir built and published 25.11.2026 (59 pairs on the copies, merge and undo
      walked). Still open: the kinds empty on the
      copies (anlaşma, taksit, not, tebligat, emsal, yazışma) checked on the real tables; the same load from the
      real tables at cut-over.
- [~] **4a.8 stage 3a — the tables in the database** — parts (1)–(3) built and published 25.11.2026; first trial on the
      live site: the seven workbooks of the copies were copied into `ortam/deneme` (2 s for the first; 88 tabs),
      "Karşılaştır" reported every workbook identical (about 34,000 filled cells); start-up measured in the same
      browser: Sheets 14 requests, last answer at 4.0 s — database 14 requests, 1.1 s; a görev added in database mode
      was saved and shown in 1.0 s; the whole trial cost 128 writes. This browser was switched back to "tablo".
      Left: one start-up request instead of 14 (`ofis` exists in the relay, the session does not use it yet); the
      full screen walk and the 22 journeys in database mode; who may sign in is still read from the EKİP sheet by
      the relay; the daily write ceiling is shared with the typed import; then the clean load (4a.9b, 4a.9c).
      Original task: (design: `docs/VERITABANI.md` §8.6, decided 25.11.2026).
      (1) relay: the tab store, the seven calls, the copy-in from Sheets, the history line, the write ceiling, no
      delete; (2) page: `sheetsDb` plug and the `kaynak` setting; (3) all unit tests and journeys green in both
      modes; (4) copy the copies in on the live site, switch the trial to `veritabani`, repeat the screen walk and
      time opening and saving; (5) stage 3b: the typed copy kept current, dashboards and backup first.
- [~] **4a.9 One way of writing everything** — steps 1–4 built 25.11.2026 (rules module with ~200 examples, scan,
      forms and commands, "Yazım düzeltme" in Ayarlar › Bağlantı ve durum). On the copies the scan proposes 3,072
      corrections and 253 questions; two were applied and written; the form note shows the corrected form. After the
      first scan five rule defects were found and fixed (the four lawyers' full names, short capital names, foreign
      words, "Sanayi", Title Case konu). Not done: apply all on the copies; the import calling the rules (step 5);
      "Tür" in the müvekkil form does not follow a company name; "WILLIAM SMITH" still becomes "Smıth"; the 253
      questions need a way to be answered in the panel (split a name into separate records). Original task: (owner, 25.11.2026: "all look the same format … existing data … future
      manual adds from the app also follow the same"). Rules and the three places they act: `docs/VERITABANI.md`
      §8.2b. Steps: (1) the rules module `alan/yazim` with a table of examples as tests; (2) a count of how far the
      copies' present data is from the rules, per kind; (3) forms and commands store only the corrected form;
      (4) "Yazım düzeltme" preview and apply on the copies; (5) the import (4a.8 stage 2) calls the same rules and
      its cleaning report lists every change; (6) on the real tables only at cut-over. Part of package 2.
- [~] **5.3b Keeping the case-law set current, from the app** — BUILT 26.11.2026 on `faz5/karar-ekle`, tests green; NOT yet
      installed on the VM, NOT walked in a browser on the copies. Done: VM (`hizmet/ictihat/ictihat.py`): source `ofis`
      ("Ofis kararları", same index and search, results marked), `POST /karar[?onizle=1]` (künye read from the header by
      regexes for Yargıtay / Danıştay / BAM / BİM / AYM, editable; duplicate = same mahkeme+daire+esas+karar refused as
      `zaten_var`; records who / when / dosya no; searchable at once), `POST /karar/<id>/arsivle` (hidden, kept on disk),
      `GET /kaynaklar` (count, newest decision, last check, `guncellenebilir`), `POST /guncelle?kaynak=` (only dataset files
      the package has not taken yet; nothing is deleted) and an automatic pass at start / hourly that updates a source whose
      last check is over 24 h old, in the background. Only the Hugging Face dataset sources have a fetcher (`guncellenebilir:
      true`); `ofis` has none and no court site is scraped. Relay: the new routes (members add; yönetici archives / updates),
      text from a pasted text, a Drive file (the documents' own reading) or a PDF / UDF from the computer (UDF read in the
      relay; a PDF is converted by Drive once and the copy kept in the reading cache). Page: Hukuk › İçtihat has "Karar ekle"
      (paste / file from the computer or Drive / künye only → editable künye + duplicate warning → Ekle), "Kaynaklar" (list
      card, "Şimdi güncelle" for yönetici), the capsule "Ofis kararı", "Aramadan çıkar" for yönetici; in a dosya's Belgeler
      list a file's ⋯ menu has "İçtihada ekle" (adds to the source and to the dosya's Emsal list; a decision already in the
      source can be tied to the dosya alone). Install steps: `hizmet/ictihat/KURULUM.md` §3. LEFT: install on the VM; walk
      the screens in a browser (desktop and narrow); correcting a decision's text after adding (only withdraw + add again
      for now); the Hukuk › Emsal tab's own "Emsal ekle" button is still disabled. Original text: (owner, 24.11.2026: "2 new karars from Yargıtay got
      added, how to add those to our data set from the app"). Three ways in, all ending in the same index:
      (1) **Otomatik güncelleme**: the case-law machine asks each source nightly for what is newer than its last
      decision and adds only those (no full reload); Hukuk › İçtihat › Kaynaklar shows per source the last decision
      date, the last check and "Şimdi güncelle". (2) **Karar ekle** by a lawyer: paste the text, or pick a PDF / UDF
      from Drive or the computer, or give the künye (daire, esas, karar, tarih) and let the program fetch it; the
      program reads the künye from the text, shows it for correction, warns when the same esas/karar already exists
      (no duplicates), and adds it to an "Ofis kararları" source that is searched with the rest and marked as such.
      (3) From a dosya: a decision received in the dosya (UYAP or a saved belge) → "İçtihada ekle", tied to the dosya
      and to its Emsal list. Added decisions are searchable within a minute, are kept in the nightly backup, and can
      be corrected or withdrawn from search (archived, never deleted). Only people with write rights add; every
      addition records who and when. No new paid service: runs on the existing machine.
- [~] **5.3 Emsal while writing** — BUILT and published 26.11 (faz5/emsal-yazarken), in the Belge window İçtihat tab. Not built: "Emsal bul" in a dosya's Agent panel; marks drawn on the paper itself. Not seen: real model answers, the real case-law server's missing-decision code. Original: (§4i A): legal questions from the draft → search → 0–100 score with reason and
      lehe / aleyhe → decision beside the draft with the passage highlighted → "Dilekçeye ekle" (verbatim, copied by
      the program) → Atıf kontrolü → saved to the dosya's and the office's Emsal.
- [~] **5.4 Dosya page** (§4i D). Built 24.11.2026 and tried on the copies (desktop): header with status tone and
      "Sıradaki", stage stepper, Sıradaki card, the süre list now read (the page's read lacked deadlines and
      summaries), süre form laid out, the dosya's Drive folder listed in place (folders open in place, files open in
      Drive), "Bu dosyada yazılanlar", side panel with filled fields only and a short Drive link, no dead buttons.
      **Dava özeti**: Düzenle → Kaydet wrote the summary to the copy and it came back after a reload with who and
      when. Tried "Güncelle" on the hosted site: the six documents were read in 6 s, then the request
      died at exactly 5 minutes with no text. Two causes, both fixed 24.11.2026: the hosting cut every request at 300 s
      (now 900 s, also in the publish commands), and the model chosen in that browser thought without ever writing
      (the screen now says "Model düşünüyor…", and an answer that has not started after 4 minutes is given up with
      the reason). Proved after the fixes with `nemotron-3-ultra` (effort Orta): text began
      within 90 s, a 1,862-character summary in the asked order with dates and the documents named arrived in about
      2 minutes and landed in the edit box unsaved with "Agent yazdı · 6 belge okundu". One defect of the model seen:
      a Korean word inside the Turkish text. So every model answer gets a check before it is shown as finished:
      letters outside the Turkish and Latin alphabets are marked for the lawyer (part of 5.3's controls). The süre calculator no longer sits open on the page (owner: "why is the süre calculator there?"): the
      card lists the open süreler and "Süre ekle" unfolds the calculator. Left: the Agent reads only the 12 newest
      files at the top of the folder (subfolders such as "1- Dilekçelerimiz" are not read yet); Mali and Geçmiş tabs
      are still placeholders; applying the summary's stage to the stage line; phone width not looked at; upload.
- [~] **5.4b The Agent panel inside a dosya.** Built 24.11.2026: the old stub is gone; one conversation component
      serves the Asistan page and the dosya; quick actions (Dilekçe yaz, Şablonla yaz, Belgeleri özetle, Süreleri
      çıkar, Eksikleri bul, Müvekkile yaz) fill the box without sending; the dosya's Drive documents are ticked in
      place; the answer streams; "Belge olarak aç" lands in the dosya's Belge tab tagged with the dosya. **Proved on
      the hosted site** on D-0347: two documents ticked, "Dilekçe yaz", a draft with the dosya's court, esas no and
      parties streamed in about 2.5 minutes and opened in the Belge tab. "Drive'a kaydet" was NOT pressed there: this
      dosya's folder is a real client folder (the save itself is proved in 5.1 on the test folder). Left:
      - the **Belge window** still carries old lines ("Kaydedilmedi. Yazma kapalı.", "Yazma kapalı. Kopya üzerinde…",
        a "Klasör" box saying "Dosya yüklenmedi", a disabled "Yazdır"): its own pass, with the standard above;
      - the document list in the panel is short while space below it is empty (it should take the free height);
      - documents opened or ticked in Belgeler are not pre-ticked; no "Emsal bul" yet (5.3);
      - a test dosya with its own test Drive folder on the copies, so saving from a dosya can be proved without
        touching a client's folder.
- [~] **5.4c Belge window** (owner chose it next, 24.11.2026). Built and tried on the copies on the test dosya D-9001:
      the paper is editable paragraph by paragraph (text, role, add, move, remove); "Agent'a düzelt" on a paragraph
      with a real model and an old / new diff; actions "Drive'a kaydet" (asks Word or UYAP .udf, says which folder),
      "İndir" (Word, UDF, PDF), a real "Yazdır", "⋯" with "Sunuldu olarak işaretle" and delete; one status chip
      (Taslak · bu cihazda / Drive'da · v / Sunuldu); Kontrol lists empty placeholders and letters outside Turkish;
      drafts named after the kind of paper; every "Yazma kapalı" line, the Klasör box and the empty tabs are gone.
      **Proved:** a new Talep draft in D-9001 came prefilled from the dosya (court, esas, sides), a paragraph was
      edited, "Drive'a kaydet" wrote a .docx named "<date> <client> <esas> <title> v2" into the dosya's own test
      folder and row BK-0002 with D-9001 in BELGE KAYITLARI. Left: the first saved file says v2 (should be v1);
      "Agent'a düzelt", İndir (UDF, PDF), Yazdır and "Sunuldu" tried on the hosted site; dock and phone width looked
      at; drafts still live only on this device until saved (the database fixes that).
- [~] **5.4g The paper is edited like Word** — built 25.11.2026 and tried in a real browser on the test dosya
      (desktop): typing, Enter, selecting, K / İ / A from the toolbar and from ⌘B ⌘U, centring, undo, and "Drive'a
      kaydet" as Word into the dosya's test folder. Found and fixed: the paragraph handle covered the line above; the
      first saved file said v2. On the live site (25.11.2026): numbered list, indent, leaving a list, a Word-like paste (bold, italic and bullets
      kept; font, colour, script and image dropped) and phone width (header overflow fixed). Not looked at: the
      saved file opened in Word and the UDF in UYAP, Yazdır, the Agent card under the paper, Safari. Decided by the helper and kept:
      lists are written as "•" / "1." with a hanging indent (not Word's own numbering); a paper marked Sunuldu is no
      longer editable. Known gaps: İndir › PDF answers "biçim yok"; a Gövde paragraph is left-aligned on screen and
      justified in the file. **Serious, older than this task:** a draft lives only in the page's memory — a reload
      before "Drive'a kaydet" loses it ("Taslak yok"), although the chip says "bu cihazda". Fix next: keep drafts on
      the device (and in the database when it comes). Original task: (owner, 25.11.2026, on the Belge window: "ability to edit and format like
      Word on top here"). One toolbar fixed above the paper: paragraph style (Başlık, Bölüm başlığı, Gövde, Madde, Ek,
      İmza), **K** *İ* A̲, left / centre / right / justified, bulleted and numbered list, indent, undo and redo,
      "Biçimi temizle". The paper is one continuous page: click anywhere and type, Enter starts a paragraph,
      Backspace at its start joins it to the one above, text can be selected across paragraphs; ⌘B ⌘I ⌘U ⌘Z work.
      Pasting from Word keeps bold, italic, underline and lists and drops fonts and colours. What is formatted on
      screen is what "Drive'a kaydet", "İndir" (Word, UDF, PDF) and "Yazdır" produce. "Agent'a düzelt", Kontrol,
      Alanlar and Sürümler keep working on the same paragraphs. Fonts, sizes, tables, images, page numbers and
      footnotes are a second step (the office's papers use one font and size by rule).
- [x] **SAFETY RULE — the program never deletes a file** (owner, 24.11.2026 night: "ZERO chance… it can read files,
      create new folders and save new files"). Built: the relay refuses every delete or trash request at the one
      function all Drive calls pass through (tested with eight ways of asking); reading a PDF or Word file no longer
      makes and removes a temporary copy — the converted copy is kept in "KCD Hukuk · okuma önbelleği" (which also
      makes the second read instant); the page's old "trash an empty file" function always refuses. Rule written in
      `AGENTS.md`.
- [~] **5.4d (walked on the local copies 24.11.2026 with an isolated test client folder):** "Dosyayı aç" for the test
      client made D-9002, the müvekkil folder "M-0289 …", inside it "D-9002 · <mahkeme> <esas>" with the four standard
      subfolders, the notice showed "Klasör açıldı" with its link; the müvekkil's link was written to its sheet row;
      **the dosya's link was still not in its row minutes later** — cause found and fixed 24.11.2026: a save
      that could not be written at once on a first attempt was answered "bekliyor" and then forgotten (never put on
      the waiting list), and a waiting save was never retried unless someone pressed "Şimdi yaz". Now it is recorded
      and retried by itself when its wait has passed (`src/oturum/komutKos.ts`, `oturum.ts`, test
      `otomatikDene.test.ts`). This was a way to lose any save, not only this link; the whole step took about 35 s — to speed up
      (the three sheet writes in one). Folder names now write an esas as 2026-77.
- [~] **5.4d New müvekkil / new dosya: number, folder and link by themselves** (owner, 24.11.2026). The number is taken
      automatically today (highest + 1; becomes a transaction with the database). New: on "Müvekkili ekle" a folder
      "<M-no> <ad>" is opened under the office's müvekkil kökü; on "Dosyayı aç" a folder "<D-no> · <konu or mahkeme and
      esas>" is opened inside that müvekkil's folder with the office's standard subfolders ("1- Dilekçelerimiz",
      "2- Duruşma Tutanakları", "3- Mahkeme Kararları", "4- Müzekkere Cevapları"); the folder's link is written into the
      row's DRIVE KLASÖRÜ cell in the same step; the confirmation says what was made with a link; if Drive refuses,
      the record is still saved and the screen offers "Klasörü şimdi aç". Existing records without a folder get the
      same button on their page. Relay: `POST /aktarici/belge/klasor` (only under a writable bound folder, the same
      name is never opened twice) — built and tested 24.11.2026. Page flow: in progress.
- [~] **5.4e — built 24.11.2026 and walked on the local copies:** eleven kinds (Dosya, Müvekkil, Duruşma, Görev,
      Toplantı, Süre, Not, Tahsilat, Masraf, Tebligat, Belge), none greyed out; the picker with the chosen dosya's
      details underneath; opened from a dosya page the dosya is pre-chosen; "Kaydedince bir tane daha ekle". Proved
      in the browser: a Masraf saved from the window into the copied ledger (X-0745 for the test client); the window
      at phone width. Found and fixed on the walk: **"Yeni" was hidden on a phone** (now a round plus in the top bar);
      the copied expense ledger was closed to writing by `masrafCanliYaz` (switched on in the copies only). Not yet
      tried in the browser: the other nine kinds' saves, keyboard use of the picker, "bir tane daha". Left from the
      design: Görev and Toplantı cannot be tied to a müvekkil, and the forms do not ask öncelik, toplantı people and
      place, which anlaşma a tahsilat pays, makbuz, who paid a masraf, yansıtılacak mı — the commands do not store
      them yet (they come with the database's fuller records); "Takvime ekle"; Takvim's and Mali's own add buttons
      still open their own pop-ups.
- [~] **5.4e "Yeni" adds everything (original task; second pass 25.11.2026: all but the items below)** (owner, 24.11.2026 night, looking at the window: "ability to add masraf, görev,
      event etc., and the relevant details underneath once selected"). Today only Dosya and Müvekkil work; six kinds
      are greyed out and Masraf and Toplantı are not offered at all. The window becomes the one place to add anything:
      - **Kinds:** Dosya, Müvekkil, Duruşma, Görev, Toplantı / Etkinlik, Süre, Not, Tahsilat, Masraf, Tebligat, Belge.
        No greyed-out kind: a kind is there when it works.
      - **"Neyle ilgili?" first**, for every kind that belongs to a dosya or müvekkil: one search box (type a name, a
        court, an esas or a number; not a list of 400), and once chosen **the details appear underneath**: for a
        dosya its müvekkil, court and esas, status, next hearing, responsible lawyer; for a müvekkil its open dosyalar
        and what it owes. Opened from inside a dosya or müvekkil page, it is already chosen.
      - **Then the kind's own fields, only the relevant ones:** Duruşma (day, hour, court from the dosya, şekil, who
        goes); Görev (what, due day, who, öncelik); Toplantı (title, day and hour, place or link, people, reminder);
        Süre (rule, tebliğ day and kind → the last day shown with its arithmetic before saving); Not; Tahsilat (amount,
        day, how, which anlaşma or taksit it pays, makbuz kesildi mi); Masraf (amount, day, kind, who paid, müvekkile
        yansıtılacak mı); Tebligat (kind, arrival day → proposes the süre); Belge (kind, şablon → opens the Belge
        window).
      - **"Takvime ekle"** on Duruşma, Görev, Toplantı and Süre (for me or teammates), on by default for Duruşma.
      - **After saving:** the notice says what was made with a link to it, and offers "Bir tane daha" for the same
        kind and the same dosya (three masraf in a row is common).
      - The forms that exist elsewhere (duruşma on Takvim, tahsilat / anlaşma / masraf on Mali, görev and not on the
        dosya's İş tab, süre on the dosya) are the same components here, not second copies (audit question 4).
      - **Second pass 25.11.2026 (branch `faz5/yeni-hepsi-2`, `tam` exit 0, looked at in a browser: Tahsilat, Masraf, Tebligat,
        Toplantı in Gökyüzü light at 1366 and 390 on the made-up build):** "Neyle ilgili?" is the ⌘K search itself (`ara`),
        and the chosen record shows the same card whether it was searched or came from the page (the second, shorter card is
        gone); a müvekkil card also shows the waiting taksit amount and the expense balance. Görev asks sorumlu and hour
        (hour only once a day is chosen: the command needs it); Toplantı asks place or link (kept in the row's note);
        Tahsilat asks which unpaid taksit it pays (fills the amount, closes the taksit) and the makbuz; Masraf asks who paid,
        makbuz/fatura state and "Müvekkile yansıtılacak" (written as TAHSİL EDİLECEK); Tebligat: with the day typed, a chosen
        rule works out the süre at once with its arithmetic and one save writes both rows. Tests per kind added in
        `YeniKalemler.test.tsx`. **Not done, because no sheet column or command holds it:** Görev öncelik, Toplantı reminder
        and people list (guests are the calendar line), Masraf KATEGORİ (the ledger has no such column; the kind is
        Masraf/Avans). Still open: Takvim's own add button and Mali's "Anlaşma ekle" window are separate pop-ups.
- [ ] **5.13 Speed pass over the whole product** (owner, 24.11.2026 night: "check everything and make everything **Defect to fix first (25.11.2026):** on the publishing machine the unit tests take about 80 of their 120 seconds and one run went over (a publish failed, the next passed); the slowest files are the UI tests (`KayitEylemleri`, `Ictihat`, `yazma`, `AsistanSayfa`, `BelgePencere`) — cut their waits, do not raise the limit.
      faster… how it can feel and be faster"). Measured first, then fixed, one line per item in the note:
      - *What is known already:* a save costs about a dozen Sheets requests and several seconds, and this device may
        make 48 requests a minute, so the fifth save in a minute is refused; opening reads 6 files and 36 tabs every
        time; a new dosya with its folder took 35 s; the first model words come after 50–90 s; Drive search was 27 s
        and is 3 s; Yargıtay search was minutes and is being rebuilt.
      - *Being faster:* the database removes the Sheets cost at its root (4a.8: a save in a fraction of a second, one
        read to open); until then: fewer re-reads per save, the three writes of a new dosya in one, the reading cache
        for PDFs (done), lists that draw only the rows on screen, the page file itself made smaller and cached by the
        browser, model keys timed and the slow ones marked.
      - *Feeling faster:* the screen changes at once and confirms after (a ticked görev, an added row) with a clear
        undo if the save fails; skeletons instead of blank pages; the last view shown instantly from the browser's
        copy while the fresh one loads; every wait over a second says what is happening and can be cancelled; no
        action ever blocks typing.
      - *How it is checked:* a table of timings per screen and action on the copies (open, first use, each save), a
        target beside each (open under 2 s, a save under 1 s felt, a list under 300 ms), and the same table again
        after each change.
      - *Timings, 25.11.2026 (`faz5/hiz`; made-up build `?sahte=vitrin,buyuk` = 405 dosya, 250 müvekkil, 800 tahsilat; Chromium,
        1366x768; tool: `npm run sahte && node araclar/hiz.mjs`):*

        | Screen / action | Before | After | Target |
        |---|---|---|---|
        | Dosyalar, 405 rows, open to first row | 74 ms (all 405 rows drawn) | 37 ms (21 rows drawn) | < 300 ms |
        | Dosyalar, scroll through the list | 56 fps, slowest frame 166 ms | 60 fps, slowest frame 19 ms | 60 fps |
        | Müvekkiller (250), open | 46 ms | 38 ms | < 300 ms |
        | Mali, open | 25 ms | 26 ms | < 300 ms |
        | Page file, raw / gzip / brotli | 1.58 MB / 483 kB / 426 kB | same (nothing dead found; see below) | repeat visit: no download |
        | Page, repeat visit | whole file again (`no-store`) | `no-cache` + ETag: 304, no body; first visit br/gzip | revalidate |
        | Page script time on a cold start | 30 ms | 30 ms | < 100 ms |
        | Tick a görev / add görev, not, tahsilat / tie a record | screen after the whole write and re-read | screen at once (0 ms), confirmed after; a refused write puts the screen back | felt < 1 s |

      - *What was done:* every list and table over 100 rows draws only the rows on screen (`ds/sanal.ts`: measured heights, arrows, Home, End,
        PageUp/PageDown move between rows that are not drawn yet, `aria-posinset` / `aria-setsize` on each drawn row; the card
        view of Dosyalar still comes in pages of 100); optimistic commands (`oturum/iyimser.ts`: görev ekle/tamamla/yeniden aç,
        not ekle, tahsilat kaydet, kayıt müvekkile bağla; the plan's cells are put into the store before the write, a refused
        write restores the store, a waiting or conflicting write keeps the screen and the waiting list offers "Şimdi yaz" as
        before); grey list shapes (`ds/YerTutucu`) while the tables are being read; `ds/BekleSatiri` (what is happening, and
        "Vazgeç" after one second) used in the Drive list of a dosya; the relay gives the page compressed once (brotli, gzip), with
        an ETag, `private, no-cache` and 304 (`hizmet/aktarici/sayfaOnbellek.mjs`, tested).
      - *Measured and NOT done:* splitting rarely used screens (Belge editor, Asistan, Hukuk) into lazy parts: the single-file build
        inlines them, `React.lazy` only defers running their code, and that saved nothing measurable (script time 30 ms either way),
        so it was tried and left out. No dead assets: the page holds two fonts (53 kB) and no pictures; CSS 210 kB and JS 1.37 MB are
        code in use. The last view is NOT kept in the browser's storage: the connection screen promises "Bu cihazda kopyası
        tutulmaz" for the office's records, so the view comes from the session's memory only (screens already reuse the store).
      - *Waits over a second, audit:* with a status line and a way out already: Eşleşmemiş (progress, Durdur), Birleştir (progress,
        Durdur), Yazım düzelt (progress, Durdur), Görev temizle (progress), the status chip "Okunuyor · n / m". Now also the Drive
        list of a dosya (Vazgeç). Still to do by the owners of those screens (not touched here): İçtihat search, Asistan answers,
        Belge editor saves, Hukuk calculators; use `BekleSatiri`.
- [~] **Calendar through the relay (package 1, slice C)** — built 24.11.2026: the relay's calendar door (only the
      calendars bound in TAKVİMLER; a write only where YAZMA says VAR; a removal is sent as "cancelled", no DELETE
      leaves the relay) and the page's calendar client through it, wired into the hosted page. Checked on the local
      copies against the real calendars **read-only**: KCD duruşma 27 entries in a ten-week window (26 with an hour,
      19 carrying the old program's stamp), KCD görev 2, AYH 4 (3 multi-day); a write to a read-only calendar is
      refused (403). **In both copied connection files the office calendars are now marked YAZMA = YOK**, so no test
      can put an entry into a real calendar. **Writing proved 24.11.2026 on the owner's new test calendar "KCD DENEME"**
      (bound in both copied connection files as the KCD büro's writable calendar; the real calendars stay bound
      read-only under AYH and a made-up büro "ASIL"): through the relay an entry was created with a guest and the
      program's stamp, moved to another hour, found again by its stamp, cancelled, and no longer shows in the
      calendar. Left: then the import of §8.4 as a preview list;
      "Takvime ekle" on görev, süre and toplantı; changes made in Google Calendar shown as proposals.
- [~] **5.4f Edit, complete, remove: every record, from wherever it is shown** — built and published 24.11.2026 night
      (one row component `KayitEylemleri` on Bugün, the dosya page and the Takvim list). Walked on the copies: Bugün
      görev tick / un-tick / Düzenle / Kaldır at desktop, Düzenle window and menu at phone width; dosya İş tab add and
      tick; süre add and Yapıldı; duruşma windows opened, not saved. Not walked: not actions, süre Düzenle / Kaldır,
      Takvim list, the live site. Open: the calendar choice (helper building it), "Arşivden geri getir" for removed
      görev / not / duruşma (no Geri al today), week and month views of Takvim, labels of the süre calculator are not
      tied to their fields and it stays open after a save. Original task: (owner, 24.11.2026 night: "ability to
      remove, edit or mark complete a görev, a meeting, a duruşma, a calendar event"). On Bugün, Takvim, the dosya's İş
      tab and in search, each görev, toplantı, duruşma, süre and not has the same three actions:
      - **Tamamla** in one click (a görev ticked; a toplantı "yapıldı"; a süre "yapıldı / UYAP'a verildi" with its
        date; a duruşma asks for its result and the next date, which becomes the next hearing);
      - **Düzenle** opens the same form "Yeni" uses, filled in (day, hour, people, text, dosya);
      - **Kaldır** asks once, with a reason for a duruşma or süre; the record is never destroyed: it moves to the
        archive with who, when and why, keeps its number, and can be brought back ("Geri al" at once, "Arşivden geri
        getir" later).
      Each of the three also changes the calendar entry tied to the record (moved, marked done, removed, guests told),
      and a change made in Google Calendar comes back as a proposal (`docs/VERITABANI.md` §8.4). A removed record is
      a data matter and is allowed; **files are never deleted** (the safety rule).
      **Calendar choice: built 25.11.2026** (one reconciler for duruşma, toplantı, görev and süre; the choice line on
      every add and edit form; the mark and "Takvime ekle / Takvimden çıkar" on each row; a second büro's calendar is
      written when its YAZMA is VAR). Walked on the copies against the KCD DENEME calendar: a görev created (title
      with its kind, day, colour, guest, marker), finished (title gets "✓"), taken off (cancelled); a duruşma and a
      toplantı created with hour, colour and place; the form at phone width. Found and fixed on the walk: no existing
      entry could ever be changed (the request method went out in lower case; hearings were affected too). Süre walked 25.11.2026: the row's "Takvime ekle" writes an all-day entry on the safe day (orange, marker). The süre calculator on the dosya page got its "Takvime ekle" line (on by default; walked: a süre saved from it
      arrived in the test calendar, the calculator closed). **Small defect left:** after a second calculation the line
      "Yazılacak cümle" still shows the previous süre's sentence. Not
      walked: a second büro in the browser, moving a day, guests other than oneself, the
      live site. Open: a blank YAZMA now means read-only — the real connection file must say VAR on KCD's rows before
      cut-over; after a reload a change not yet written is only picked up by "Onar" for open records; reminders;
      changes made in Google Calendar coming back as proposals; reading the office calendars in without duplicates.
      **Calendar choice on every form** (owner, 24.11.2026 night, on the "Görevi düzenle" window: "option to add or
      not to calendar as well"): each add and each edit window of a görev, toplantı, süre and duruşma has one line
      "Takvime ekle" — on or off, and for whom (me, the sorumlu, chosen teammates). Default: on for duruşma and
      toplantı, off for a görev without a day, as last chosen otherwise. On an edit the line shows whether the record
      already has a calendar entry; switching it off cancels that entry (cancelled, not destroyed).
- [~] **5.5 UYAP tab, level 1** — BUILT and published 26.11 (faz5/uyap-1); walked by the helper in the made-up build at 1366/390 in four looks. Not seen: Drive save on a real dosya, real UYAP files (PDF text may fail → "Okunamadı"), "Yeni dosya aç". The list lives only for the session; later a "UYAP GELEN" tab. Original: (§4i B): bring in files, recognise, match to a dosya, proposals (file, süre, hearing,
      görev) confirmed in one command; outgoing dilekçe states up to "sunuldu".
- [~] **5.9b (part) Müvekkil page and Belgeler list on the kit** — built and published 25.11.2026. Müvekkil: header
      with chips, counts, tabs Dosyalar / İş / Takvim / Belgeler / Mali / Bilgiler, "Yeni" with the client chosen.
      Belgeler: the Dosyalar list's bar, status chips, unsaved drafts first. The list bar, the filter panel and the
      dosya row are now shared parts. Looked at on the copies: Müvekkil (Dosyalar tab at desktop, İş tab on a phone),
      Belgeler list at desktop. Not walked: the other tabs, edit window, Pasif yap, the row menu, Belgeler on a phone.
      Not built: Birleştir on the page.
- [~] **5.12b Ayarlar, rebuilt** — built and published 25.11.2026. Walked on the copies: Veri, Ben, Asistan ve
      anahtarlar, Yönetim at desktop; the import window (Özet, Karar bekleyenler) at desktop and phone; the groups as
      chips on a phone. Not walked: Takvim ve Drive, Büro ve ekip, the Yazım window, Denetim, the other tabs. Small:
      the import card appears a moment after the others; the window's tab row is cut at the right edge on desktop.
      Yazım düzeltme and Denetim are now yönetici-only. Original task: (owner, 25.11.2026, on the import report: "ayarlar looks like a mess"). Ayarlar holds
      settings only, grouped as a lawyer thinks of them (Ben · Büro ve ekip · Asistan ve anahtarlar · Takvim ve
      Drive · Veri), each group one short page. Long tools leave the page: "Yazım düzeltme" and "Veritabanına aktarım"
      become one line each with a state and a button that opens the tool in its own window (counts as cards, the
      report in tabs: Özet · Düzeltmeler · Karar bekleyenler · Kısa listeler, each list searchable, 50 a page).
      Yönetici-only tools sit under one "Yönetim" heading that others do not see.
- [~] **5.5b Dosyalar list, second pass** — built and published 25.11.2026; walked on the copies at desktop and phone
      width (filters behind "Filtreler" with counts, chips, saved views, sort, the address keeps the state, empty state).
      With the helper: counts per tab, one line per lawyer, the search box's own line on a phone. Original task: (owner, 24.11.2026: "the filter takes so much of the screen"). Filters fold
      behind a "Filtreler" button; active filters show as chips above the list, each removable; the saved views stay
      as a short row of chips; the list takes the full width.
- [ ] **5.6 Bugün, rebuilt** (owner, 24.11.2026: "so stupid, line by line. It should show what I have today and the next
      two weeks: my meetings, my tasks, my süreler, my duruşma. On the right, hukuki gündem from Resmî Gazete and
      other places"). The job: "what must I do today and what is coming?" in one look.
      - **Left, wide: my agenda, today + 14 days, grouped by day.** "Bugün · Salı 24 Kasım", "Yarın", then each date.
        Under a day, in time order, one line each with its kind in colour: duruşma (hour, court, dosya, who goes),
        süre (last day, which rule, dosya; red at three days or less), toplantı, görev. A click opens the dosya; a görev
        is ticked in place; a duruşma has "Hazırlık" (opens the dosya's Agent). Empty days fold into "3 gün boş".
        "Benim / Herkes" switch; for Herkes each line shows the lawyer's initials.
      - **On top, only when there is something: "Geciken"**: a süre or görev past its day, each needing a decision
        (yapıldı, ertele with a reason).
      - **Four numbers** that are true: bugün, bu hafta, 14 günde süre, geciken.
      - **Not on this screen any more:** the 619 old hearings without a result become one line ("619 eski duruşmanın
        sonucu girilmemiş · Toplu işle") that opens a work-off screen (by year, bulk "sonucu bilinmiyor / arşiv");
        the 395 data findings move to Ayarlar › Bağlantı ve durum.
      - **Right: Hukuki gündem.** Today's Resmî Gazete (laws, regulations, decisions; the office's practice areas
        first), announcements of Yargıtay, Danıştay, AYM, and of the Barolar Birliği / İstanbul Barosu; each a headline
        with source and date, opening the source; "Tümü" goes to Hukuk › Gündem. Fetched once a day by the relay and
        kept; free. Which sources may be read by a program, and how, is checked on each source's own terms first.
      - The bottom-right notice had white words on a white card (the empty box with "Kapat" in the owner's
        screenshot): fixed 24.11.2026. A notice that only says "done" closes itself after a few seconds: to do.
- [ ] **5.7 Takvim.** Week and month that show hearings and deadlines; result entry; clashes.
- [ ] **5.8 Mali: dashboards and views by müvekkil** (owner, 25.11.2026: "gelir and masraf should have good
      dashboards and views based on müvekkil"; real money, so every figure must be traceable to its rows). Built from
      the kit (standard point 8), on the tables as they are today and on the database when the source is switched.
      - **Özet** (first tab): a period switch (Bu ay · Bu yıl · Geçen yıl · Tümü · iki tarih arası) and a büro /
        sorumlu filter; cards: tahsilat (net; brüt, KDV, stopaj beneath), masraf, müvekkillerden alınacak masraf
        (yansıtılan − tahsil edilen), vadesi geçen taksit, bu ay vadesi gelen taksit, e-SMM kesilmemiş tahsilat,
        eşleşmemiş (links to its tab); tahsilat by month as bars with last year beside it; masraf by nevi; the ten
        largest müvekkil by tahsilat; by sorumlu avukat.
      - **Müvekkile göre**: one row per müvekkil — tahsilat, masraf, yansıtılan, tahsil edilen masraf, bakiye, açık
        taksit, son işlem, açık dosya — sortable, searchable, filter chips (borçlu · alacaklı · hareketsiz · büro ·
        sorumlu), totals row, "Eşleşmemiş" as its own last row; a row opens the müvekkil's Mali tab.
      - **Dosyaya göre** and **Aya göre** (the year grid as a view, not a sheet): the same figures by dosya and by
        month; a cell opens the rows behind it.
      - **Müvekkil › Mali** (on the Müvekkil page): the client's statement — anlaşmalar with their taksit plan and
        what is paid, tahsilatlar, masraflar, balance over time; "Ekstre indir" (PDF / Excel) for sending to the
        client.
      - Every number opens the list of rows it is the sum of; every list can be downloaded (CSV); amounts never go
        to the model; who may see Gelir stays as it is today. Sums are checked against the tables in tests (the
        same totals the import's checks use).
      - Tahsilat, Anlaşmalar, Masraf, Eşleşmemiş stay as the working tabs for entering and correcting rows.
      **Layout decided 25.11.2026** (owner: "for gelir I should get it under gelir and for masraf under masraf …
      don't give me a table, give me a button with a notification so I can open the pop-up … also dashboard views
      there"): tabs Özet | Gelir | Masraf | Anlaşmalar | Müvekkile göre; no separate Eşleşmemiş tab. Each of Gelir and
      Masraf has its own dashboard strip on top and an "Eşleşmemiş" button with a count badge that opens the list in a
      pop-up (tie, new müvekkil, undo inside it). Dosya without müvekkil: the same button on the Dosyalar list.
      First dashboards (Özet, Müvekkile göre, Müvekkil Mali tab) published 25.11.2026; this layout is in work.
      Found on the walk and fixed the same day: a change that waited for the per-minute limit could be dropped by
      "Benimkini yaz" (activity-line number taken meanwhile) — `faz5/bekleyen-kayip`.

- [ ] **5.9 Hesaplamalar, rebuilt** (owner, 24.11.2026: "not good, not detailed, and they should be"). Design in
      `docs/KURULUM-VE-BAKIM.md` §4i E. One page per calculation; every result shows its steps line by line, the rate
      or tariff used with its date, and can be saved to a dosya, copied as a paragraph for a dilekçe, or printed.
      Order: faiz (yasal, ticari avans, değişen oranlarla dönem dönem) → işçilik alacakları (kıdem, ihbar, fazla
      mesai, yıllık izin, UBGT; tavan and vergi/damga) → harç ve gider avansı → vekâlet ücreti (AAÜT, nispi and
      maktu, icra) → icra dosya hesabı (tahsil harcı, takip sonrası faiz) → kira artışı (12 aylık TÜFE) → then
      tazminat (destekten yoksun kalma, iş göremezlik), değer kaybı, miras payı, infaz, arabuluculuk ücreti. Every
      rate comes from Resmî tablolar with its yürürlük date; a table that is out of date says so on the result.
- [ ] **5.9c Every calculator, in full detail, by field of law** (owner, 24.11.2026 night: "calculators are all
      incomplete… as much detail as possible for ceza, iş hukuku, corporate, every possible calculator, and correct").
      Each one follows §4i E (inputs, the working line by line, the basis with its date, save / copy / print), is
      checked against a worked example the office confirms, and is cross-checked during building against an
      independent calculation. The catalogue:
      - *Usul ve genel:* faiz (yasal, ticari avans, temerrüt, sözleşme; changing rates by period; partial payments by
        TBK 100), süre hesabı (tatil, adli tatil, e-tebligat), harçlar (başvurma, peşin, karar ve ilam, istinaf,
        temyiz), gider avansı, vekâlet ücreti (AAÜT: maktu, nispi, seri, kısmi kabul), karşı vekâlet, arabuluculuk
        ücreti, bilirkişi ve tanık ücretleri, damga vergisi, kamu alacağında gecikme zammı.
      - *İcra ve iflas:* dosya (kapak) hesabı on any date, takip öncesi ve sonrası faiz, tahsil ve cezaevi harcı by
        stage, icra vekâlet ücreti, partial collections in order, nafaka ve kira takibi, ihale teminatı ve bedeli,
        simple sıra cetveli.
      - *İş hukuku:* kıdem (tavan, damga), ihbar, fazla mesai, hafta tatili, UBGT, yıllık izin, giydirilmiş ücret,
        brüt ↔ net bordro, işe iade (boşta geçen süre, işe başlatmama), kötü niyet, ayrımcılık ve sendikal tazminat,
        iş kazasında sürekli iş göremezlik ve destekten yoksun kalma (life table and method named), SGK rücu.
      - *Ceza:* cezanın belirlenmesi in the order of TCK 61 (temel ceza, artırım, indirim, teşebbüs, iştirak,
        zincirleme suç, yaş, takdiri indirim), adli para cezası (gün × miktar, çevirme), erteleme ve HAGB koşulları,
        dava ve ceza zamanaşımı, infaz (koşullu salıverme oranı, denetimli serbestlik, mahsup, tekerrür), ön ödeme.
      - *Aile ve miras:* nafaka artışı, katılma alacağı ve değer artış payı, miras payları by heirs present, saklı pay
        ve tenkis, veraset ve intikal vergisi.
      - *Kira ve taşınmaz:* kira artışı (twelve-month TÜFE), beş yıl sonrası tespit, ecrimisil, tahliye süreleri, tapu
        harcı, değer artış kazancı, kamulaştırma bedeli faizi.
      - *Tazminat, trafik, sigorta:* değer kaybı, araç mahrumiyeti, kusura göre paylaştırma, sigorta limiti.
      - *Ticaret ve şirketler:* kuruluş ve sermaye artırımı giderleri, pay devrinde vergi ve harç, toplantı ve karar
        nisapları (A.Ş., Ltd.), çağrı ve itiraz süreleri, yedek akçe ve kâr payı, tasfiye ve birleşme takvimi, çek /
        senet zamanaşımı ve faizi, konkordato süreleri, marka ve patent süre ve harçları.
      - *Vergi ve idare:* gecikme faizi ve zammı, vergi cezasında indirim, dava açma süreleri.
      *Built on `faz5/hesap-usul-icra` (26.11.2026), all "Ofis onayı bekliyor" until the office confirms a worked example:*
      Usul ve genel — Faiz · kısmi ödemeli (TBK 100), Harçlar, Gider avansı, Vekâlet ücreti (dilimli, maktu, seri, kısmi
      kabul), Karşı vekâlet ücreti, Arabuluculuk ücreti (dilimli), Tanık ücreti, Damga vergisi, Kamu alacağında gecikme
      zammı (aylık, dönemli). İcra ve iflas — İcra dosya hesabı (kısmi tahsilat, harç evreleri), İcra vekâlet ücreti,
      Tahsil ve cezaevi harcı, Nafaka ve kira takibi, İhale teminatı ve bedeli, Sıra cetveli. Nine new Resmî tablolar
      (Harçlar tarifesi, Gider avansı tarifesi, vekâlet dilimleri ve maktu tutarları, arabuluculuk dilimleri, tanık ücreti,
      damga vergisi, dönemli gecikme zammı, icra harçları) ship empty; the yönetici enters them. Still to do: the older
      "AAÜT", "Gecikme zammı" and "Arabuluculuk ücreti" cards are now the simple forms of the new dilimli ones (remove them
      once the office agrees); Yazdır; Süre hesabı already shows its arithmetic (tested).
      - *Built on `faz5/hesap-is-ceza` (26.11.2026, not yet walked in a browser; every one marked "Ofis onayı bekliyor" until the
        office confirms a worked example):* İş hukuku — kıdem, ihbar, fazla mesai, hafta tatili, UBGT, yıllık izin, giydirilmiş
        ücret, brütten nete ve netten brüte bordro, işe iade, kötü niyet, ayrımcılık, sendikal tazminat, destekten yoksun kalma,
        sürekli iş göremezlik (progresif rant, yaşam tablosu girilir). Ceza — cezanın belirlenmesi (TCK 61 sırası), adli para
        cezası (gün × miktar, çevirme), erteleme ve HAGB, dava ve ceza zamanaşımı, koşullu salıverilme tarihleri, mahsup,
        tekerrür, ön ödeme. Code in `src/alan/hesap/{is,ceza}`; tables added to Resmî tablolar: "Gelir vergisi tarifesi", "SGK ve
        damga oranları". Open: SGK rücu; the old "İnfaz" card is now covered by "Koşullu salıverilme tarihleri".
      - *Built on `faz5/hesap-diger` (26.11.2026, statute articles read through the legal connector; not yet walked in a browser;
        every one marked "Ofis onayı bekliyor" until the office confirms a worked example):* Aile ve miras — nafaka artışı,
        katılma alacağı, değer artış payı, yasal miras payları, saklı pay ve tenkis, veraset ve intikal vergisi. Kira ve taşınmaz —
        kira artışı, beş yıl sonrası kira tespiti, ecrimisil, tahliye süreleri, tapu harcı, değer artışı kazancı, kamulaştırma
        bedeli faizi. Tazminat — araç değer kaybı, araç mahrumiyeti, kusura göre paylaştırma, sigorta limiti. Ticaret — toplantı ve
        karar nisapları, genel kurul çağrı süreleri, yedek akçe ve kâr payı, sermaye artırımı giderleri, çek ve senet zamanaşımı ve
        faiz, konkordato süreleri, marka ve patent süreleri. Vergi ve idare — vergi gecikme zammı ve faizi, vergi cezasında indirim,
        idari dava açma süreleri. Code in `src/alan/hesap/{aile,kira,tazminat,ticaret,vergi}`. Tables added to Resmî tablolar (the
        yönetici fills them): "TÜFE on iki aylık ortalama değişimi", "TÜFE yıllık değişim", "Yİ-ÜFE yıllık değişim", "Kamu bankaları
        bir yıllık mevduat faizi", "Veraset ve intikal vergisi tarifesi", "Tapu harcı oranları", "Değer artışı kazancı istisnası",
        "Trafik sigortası limitleri", "Sermaye artırımı giderleri", "Marka yenileme ücretleri". Rate tables are read by the day the
        form names (the row in force). Open: Yİ-ÜFE endeks values for değer artışı kazancı are typed per calculation (the table kit
        holds percentages by date, not index numbers); "Pay devrinde vergi ve harç", tasfiye ve birleşme takvimi, tasarım süreleri.
- [~] **5.9d Resmî tablolar fed by a connector, not by hand** (owner, same message). Today rates and tariffs are typed
      in. To assess and build: a daily fetch by the relay from official sources — TCMB (reeskont ve avans oranları),
      the statistics office's price indices (TÜFE, ÜFE), the yearly tariffs published in the Resmî Gazete (AAÜT, harçlar,
      tebligat ve bilirkişi ücretleri), asgari ücret and kıdem tavanı, gelir vergisi dilimleri — each stored with its
      in-force date and its source, shown to the yönetici as "yeni oran bulundu: onayla" before a calculator uses it.
      To check first: which of these have an official data service and its terms and cost (nothing paid is switched
      on); whether a legal-data connector (such as the one used while building) may be used by the program itself;
      what must stay a once-a-year confirmed entry.
      **Built 26.11.2026 (branch `faz5/resmi-oran`, not deployed):** source = TCMB EVDS (free, needs a personal key a
      person creates; the program never creates an account; no key = feature off). Fetched: ticari avans, TÜFE, Yİ-ÜFE
      (two new tables `tufe`, `yi-ufe`, index numbers with 2 decimals). The relay (`resmiOran.mjs`, routes
      `/aktarici/oran/*`, yönetici only, daily check inside the page heartbeat) only PROPOSES; the yönetici approves
      on Resmî tablolar › "Güncel oranlar" and the existing table command writes the row (history: source + approver).
      Everything else stays typed by the office; yearly tables show "2027 tarifesi henüz girilmedi" from 15 January
      (asgari ücret and kıdem tavanı also after 15 July). **To verify with the first real key:** the avans series code
      `TP.APIFON4` (the other two are the documented TÜFE/Yİ-ÜFE codes), the exact answer shape and the host
      (`evds2` vs a newer address). Not yet looked at in a real browser.
- [ ] **5.9b Müvekkil, Belgeler, Büro / Ayarlar, profile photos.**
- [~] **5.12 Logo** (owner chose A · Lacivert, 24.11.2026): K C D together in serif on the firm's navy with the two
      rules of the firm's wordmark. In: app icons (180, 192, 512), the mark inside the program and on its entry
      screen, the relay's sign-in pages. Sources in `tasarim/logo/`. Left: upload `google-onay-120.png` on Google's
      Branding page (owner's account).
- [ ] **5.10 UYAP level 2 and 3**: browser add-on after checking UYAP's terms; e-tebligat notices from mail (after 4a.7).
- [ ] **5.11 Deadline rules confirmed** by the office (27 rules, the e-tebligat fifth-day rule) before 5.5 writes a süre.

## Phase 5U — The UX review, implemented in full (owner, 25.11.2026: "implement all what you suggested … you are accountable")

Source: the review of the live app (revision `kcd-hukuk-00068`) at https://claude.ai/artifact/2z2UJuwLbwbB9RnhTUp9EH
(private to the owner). Every row below is one finding or one sample of that review. Built by Sonnet helpers on
`faz5/ux-*` branches; the main session briefs, reads every diff, runs `npm run tam` by exit code and walks the screen
in a browser before a merge, and checks the live site after each publish. A row is ticked only after that.

**The check before every publish** (owner, from the review): put the screen beside Dosyalar at 1366 × 768 and at
390 px and answer four questions. Does it show anything twice? Is any sentence about the program? Does any line show
the wrong time? Can every split be dragged? A "yes" to any of the first three, or a "no" to the last, holds the publish.

**Status 25.11.2026, evening (main is green: `npm run tam` passed on every merge; nothing is deployed).** Merged: data and
trust (U1 test records hidden, U2 time respected, U3 display casing — unit-tested, not yet seen on screen with real
test records), the shared parts (U7–U11, U13, U16, U17 — U7, U8, U13, U16, U17 and U11 ticked after a walk of the made-up
office at desktop and phone width: the two font families load with no outside request, body 14 px, one green primary
button, the quiet sync dot, the profile with name and office, the five-item phone bar; the axe check and the colour
lint run inside `tam`), ⌘K record search (U14), the person directory (U4, wired into Mali), Hukuk (U31), Belgeler and
the per-person model favourites (U29, U30), Yeni, the money and date fields and the Veri status sentence (U32, U33),
and Mali U26 (cards that repeat or are empty are not drawn, counts name their period, "Sil" only in the row's ⋯, the
Durum column only when needed, the KATEGORİ chart, the privacy sentence as one lock). Still open in U26: the
Eşleşmemiş pop-up's cell-reference words, one date style in "Son işlem", and the Gelir tab's repeated net card (comes
with U27). The sign-in of the product is Google at the relay (Y-49); the e-posta/şifre gate seen in the made-up
build is only its test harness and goes with 4a.5.

**Data and trust (first)**
- [x] U1 Test records live in a "DENEME" büro that is hidden everywhere by default (lists, counts, Bugün, Takvim, Mali, Belgeler); shown only with a filter. Hide, never delete. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U2 Time is respected: a hearing whose hour has passed reads "Sonuç bekleniyor" (with "Sonucu gir") on Bugün, Dosyalar, the dosya and müvekkil pages and Takvim, never "Bugün 10:35 duruşma" in red. — fixed 26.11 (the hour counts; test first) and seen on Bugün on the live site.
- [x] U3 Display casing: names, courts and parties shown with the Turkish naming rule (display only; the sheet keeps what was typed). — ticked 26.11 on the owner's word: seen on the test version (deneme 00097, real data) in Bugün, Dosyalar, Dosya page, Takvim. NOT seen: print sheet "E." (owner question 1), Eşleşmemiş window.
- [x] U4 One person directory: initials and spellings resolve to one person in every grouping and filter (Mali › Sorumluya göre, Filtreler "Diğer"). — ticked 26.11 on the owner's word: Takvim Sorumlu filter lists each person once (counts add up, real data). NOT seen: Bugün "Benim" with mixed spellings, Mali Sorumluya göre on the new build.
- [x] U5 Turkish sorting (`localeCompare("tr")`) in every list; the sort label names the real order. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U6 Imported tasks with dates in their titles: a yönetici clean-up with a preview and Geri al (title without the date, the date as the task's day, the note kept). Built, previewed on copies; run on the office's word. — merged and walked on the copies at 1366 and 375 (25.11).

**Shared parts (design system)**
- [x] U7 Fonts bundled in the build (IBM Plex Sans 400/500/600, Source Serif 4 600; woff2, `font-display: swap`); 14 px body, 13 px meta, 12 px floor; the type scale of the review.
- [x] U8 One primary button (Deniz filled); selected chips and tabs use the wash, never a fill; black only for text.
- [x] U9 One kind colour map in the app and Google Calendar: Duruşma Deniz, Süre Kiremit, Görev Kum, Toplantı Gök, Arabuluculuk Gül. — ticked 26.11 on the owner's word: one colour per kind seen in the Takvim filter. NOT seen: the colour of an arabuluculuk toplantı in real Google Takvim (unit-tested only) — look at the next real entry.
- [x] U10 Colour jobs: amounts in ink; only an owed balance in Kiremit and with words; durum chip only when not Derdest; stage chip shown. — ticked 26.11 on the owner's word: seen on deneme 00097 (real data): stage chips on Dosyalar rows, no Derdest chip on the Dosya page, owed balances red with "borçlu" and other Mali amounts in ink. Müvekkil page still shows its own chip (Pasif seen; owner question 3).
- [x] U11 Four breakpoints (600 · 900 · 1200 · 1600); no hex colour outside `tokens.css`, enforced by a check.
- [~] U12 Parts follow one rule: equal cards in one row, a card with no value is not drawn; chips only when they tell rows apart; meaningful leading marks (kind edge, person / company icon); row actions = one quick action + ⋯, destructive only in ⋯ with Geri al; menus anchored with state-valid actions; Pencere footers sticky; a control that cannot work is disabled with one line saying why. — built and merged 25.11; not yet walked on the copies.
- [x] U13 Accessibility: every interactive element named (Bugün cards, Ayarlar groups, phone bar); an automated axe check inside `npm run tam`.

**Shell, search, space**
- [x] U14 ⌘K finds records: dosya (parties, esas, mahkeme, kayıt no), müvekkil, this month's hearings, documents; grouped, keyboard; commands below. — ⌘K seen live 26.11: finds a dosya by a party word, keyboard hints; results now in display form (U3).
- [x] U15 Müvekkiller is a rail item of its own. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U16 The sync chip shows only when something waits or fails; the quiet state is a dot by the profile; the profile shows name and initials.
- [x] U17 Phone bar: Bugün · Dosyalar · + · Takvim · Daha (Mali, Belgeler, Hukuk, Asistan, Ayarlar); one round action button.
- [~] U18 Resizing: rail 56–280, record side panel 300–640 (collapsible), Asistan pane 35–70 % with double-click reset, Takvim hour height; every divider dragged and remembered per device. — built and merged 25.11; not yet walked on the copies.
- [~] U19 Tables: columns resizable and chosen per person; density Sıkı / Rahat; list screens use the full width (no 1320 cap, max 1680); Pencere size classes S 480 · M 640 · L 880 · XL 1120. — built and merged 25.11; not yet walked on the copies.

**Screens**
- [x] U20 Bugün (with 5.6): today split into "Sonuç bekleniyor" / "Sırada"; cards in the lawyer's nouns, no figure twice; Geciken compact (3 + "daha"), pink only for a süre due today or past; Hukuki gündem filtered by practice area and read from the same source as Hukuk › Gündem; the data-findings line for the yönetici only. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U21 Dosyalar: row = "Client – Other side" / court · esas · subject, kayıt no right; right column = the next thing with its kind and tone; filters apply at once and add Mahkeme, Dava türü, Sonraki tarih, Aşama; Pano removed; kind edge instead of the ⚖ tile; phone = search + one Filtre button + one chip line. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U22 Dosya page: compact sticky header with the parties as title, court · esas · subject, stage stepper from the real stage (raw value only in Bilgiler), next date, actions; tabs Özet · Belgeler · İş · Mali · Geçmiş · Bilgiler above the fold; side panel = Agent; İşlemler with state-valid actions; Mali tab empty state with Tahsilat / Masraf ekle; Geçmiş empty text in plain words. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U23 Agent panel: model and effort shown as one line from the person's own choice (see U30); quick actions in the composer; the document tree gets the height. — seen live 26.11: one model line from the person's choice, quick actions by the composer (with Emsal bul), the document tree takes the height.
- [x] U24 Müvekkil page: the redesign brief of `faz5/muvekkil-sayfa` finished, plus "Süren dosyalar" (not "Açık"), no second card row in Mali (the statement opens directly), contact facts with Ara / E-posta yaz as copyable text; Müvekkiller list = two lines with tür icon, süren dosya, sıradaki and bakiye. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U25 Takvim (after takvim-2): two-line items (hour + court; parties), the kind edge colour, "23–29 Kasım 2026 · 48. hafta", weekends at half width with a per-person "Hafta sonu gizle", "Bugün" always enabled. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U26 Mali: no duplicate cards (one tahsilat figure until KDV / stopaj / makbuz columns have values); "Son 12 ay" right or hidden; every count names its period; Sil only in ⋯ with Geri al; Durum column only for invalid rows; Tarih shows the month when the day is unknown; amounts right-aligned in tabular figures; no raw ids; NEVİ chart hidden until KATEGORİ has values; Sorumluya göre through U4; Müvekkile göre hides Yansıtılan while equal to Masraf and uses one date style; Eşleşmemiş pop-up in plain words with "Tabloda aç"; the privacy sentence once as a lock tooltip. — merged and walked on the copies at 1366 and 375 (25.11).
- [x] U27 (built on `faz5/ux-mali-dash`, walked in the fake office at 1366 and 390; the real-copy walk and the period/büro/avukat filters' avukat part wait) Gelir dashboard (sample of the review): period / büro / avukat filters, Eşleşmemiş with its period, four cards with change against last year and last month, monthly bars this year vs last (validated colours, hover, table view), top ten with share and "Diğer", tahsilat table with month text and "otomatik" chip and month totals, "Kontrol edilecek" (makbuz, unmatched, overdue taksit) shown only when its column has values; TÜR and AVUKAT blocks when those columns arrive (plan §4c).
- [x] U28 (same branch and walk) Masraf dashboard: tutulan avans, alınacak (with client count and 90+ days), this month's spend, belgesiz gider; ageing of what clients owe (0–30, 31–90, 90+) with the client table and Ekstre; by KATEGORİ when filled (plan §4c).
- [x] U29 Belgeler: preview pane inside the app (first page, meta, Drive'da aç, Asistan'a ver); title = document title with dosya · version · date as meta; chips only when they filter; Şablonlar empty state with the action or who can set it. — seen live 26.11: the preview is an in-app window (Escape closes it), title with dosya · sürüm · tarih, no lone chip, Şablonlar empty state with "Klasörü seç".
- [x] U30 Asistan: each person's models come from their own keys, so the lists differ per person (owner, 25.11.2026). In Ayarlar › Asistan ve anahtarlar each person marks favourites from the models their keys offer and may name them; the picker shows the favourites first (plain names, provider in small text) and "Tüm modeller…" opens a search grouped by provider with readable labels. Effort in three plain levels (Hızlı · Dengeli · Derin) mapped to what the chosen model supports. Task cards only (no duplicate "İş" select). — done 26.11: own keys listed per person, a model window grouped by key with search and stars, plain names; seen live.
- [x] U31 Hukuk: every calculator states its table's state ("AAÜT 2026 girilmedi · yönetici girer"); Süre hesabı rules grouped by law with search, an empty date field (GG.AA.YYYY), the result with its arithmetic and "Dosyaya kaydet"; Hesapla as an index by field of law (with 5.9 / 5.9c); İçtihat shows only ready sources; the yönetici part moves to Ayarlar. — seen live 26.11: every calculator names its missing table and links to Resmî tablolar; Süre hesabı has the rule search and an empty date field; Hesapla is an index by field of law.
- [x] U32 Ayarlar › Veri leads with one plain status sentence; tables, rows and findings behind "Teknik ayrıntılar" for the yönetici; outdated sentences removed. Sign-in page names the office. — done 26.11: the state of the tables first, findings as "düzeltme önerisi"; seen live.
- [x] U33 Yeni (with 5.4e): kinds grouped Takvim · Para · Kayıt; save buttons name the thing ("Duruşmayı kaydet"); one money field and one date field used by every form; sticky footer; Belge cards "Ofis şablonu / Boş sayfa"; the duruşma edit window links to "Tarihi değiştir"; "Takvime ekle" disabled with its reason when no writable calendar exists. — seen live 26.11: Yeni grouped Takvim · Para · Kayıt, Belge cards Ofis şablonu / Boş sayfa; a disabled save now says why.
- [~] U34 Words on screen: every sentence in the review's table replaced (Yazma kapalı, hücre yazmaz, C3 YAPILACAK, kayıt as a noun on cards, raw ids, cell references, Ofis iskeleti, Program henüz bir hücre yazmaz, "Codex" in the fake build's gate). — built and merged 25.11; not yet walked on the copies.

**Order** (owner, from the review): data and trust → shared parts (U7–U19) → screens on the new parts (Müvekkil,
Bugün and Yeni, Gelir and Masraf as their columns arrive, calculators with honest table states).

## Separate project — case-law search (not in this repository)

A search service over `mrfg/turkish-court-decisions` (`docs/KARARLAR.md` Y-09), reached by an MCP connector:
`search(query, filters) → [{ id, court, esas_no, karar_no, karar_tarihi, snippet }]` and `get(id) → text`. When it
exists, this repository adds `src/google/ictihat.ts` and the Hukuk İçtihat tab.
