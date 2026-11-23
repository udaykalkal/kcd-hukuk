# KCD Hukuk 2.0 — Audit against 1.0 and the complete delivery plan

Dated 23.11.2026. Written so that a weaker coding agent (Grok or similar) can follow it without judgment calls.
It refines `docs/PLAN.md`; it does not replace `docs/MIMARI.md` (which wins) or `docs/KARARLAR.md`.
When this file and `docs/PLAN.md` disagree about ORDER, this file wins. When they disagree about ARCHITECTURE, MIMARI wins.
When the owner approves this file, copy its step list into `docs/PLAN.md` (the one task list) and delete this file.

Sources compared: the 1.0 decision register `~/Documents/KCD Hukuk 1.0/docs/URUN-KARARLARI.md` (K-001…K-317), its answers
`docs/codex/05-KARAR-ISTEYEN-SORULAR.md` (Q-numbers beat K-numbers), its ticket list `docs/codex/02-KALAN-ISLER.md`
(175 tickets), its screen register `docs/denetim/EKRAN-GOREVLERI.md` and audit `docs/denetim/TAMLIK.md` (969 rows), and the 2.0
contracts (`docs/sozlesme/`), specs (`docs/spec/`) and code (`src/`). Nothing was run except `tsc --noEmit` and
`node araclar/katman.mjs` (both clean on 22.11.2026). **The vitest result is unknown.** Step P0.2 finds it out.

---

## 0. Rules for the agent (read every time, no exceptions)

1. Do exactly one step at a time, in the order of §5. Do not start a step whose "Needs" are not ticked.
2. Every step ends with `npm run kontrol` (≤ 2 min) and, before merging, `npm run tam` (≤ 10 min). Both must pass.
   A red check is fixed before anything new. Never weaken, skip or delete a test to make it pass.
3. Write the tests first, from the "Örnekler" tables of the spec named in the step. See them fail. Then write the code.
4. Never touch the office's real Google Sheets, Drive, Calendar or Gmail from a coding session. Only fakes and copies.
   (`AGENTS.md`: real sheets only through copies until the cutover.) Never write to the AYH folder
   (`1O28PZQTGbDKwm_mi16WGuscpx9P7owEh`) or anything under it.
5. Module rules are enforced by `araclar/katman.mjs`: imports only point down `cekirdek → sema → google → gizlilik → veri → alan →
   oturum → servis → ui`; React only in `ui/`; connector tool names only in `google/`; column headings (all-capitals string
   literals) only in `sema/`; files ≤ 400 lines. Do not add `// katman: baslik-degil` escapes. The count is 92 and must go down.
6. Money is `Kurus` (integer). The clock is injected (`bugun(simdi)`), Europe/Istanbul. Errors are codes in
   `src/cekirdek/hata.ts` with one Turkish text each. Answers are `Yanit`. A kayıt no is the record identity.
7. A row is never deleted. A retirement copies the row to that file's SİLİNENLER. A number in SİLİNENLER is never issued again.
8. Nothing is "Kaydedildi" until a read-back of the touched cells matches. A draft is not Kaydedildi.
9. Soorgla is out (Y-09). Do not build it. Do not add a SOORGLA DURUMU column. Do not invent features not in a spec.
10. **STOP and ask the owner** (write the question in the commit message or the step note, do nothing else) when:
    a spec contradicts MIMARI; two specs contradict each other; a step needs a real account, key, publish or real data;
    a test cannot be made to pass without changing its meaning; the step list below says "OWNER".
11. Run only one test process at a time. Never run two browser suites together. Never leave a dev server running.
12. **Another session may be editing this repository.** `git status --short` showed 90 changed paths at the start of the
    review, 121 later, 133 at the end. Before any step: run `git status --short | wc -l` twice, two minutes apart.
    If the number changes, stop and ask the owner who else is working. Do not commit paths you did not change.
13. Commit message form: `<step id> <step title>` plus the attribution line the harness requires. Tick the step in
    `docs/PLAN.md` in the same commit. Merge with `git merge --ff-only`.

The loop for every step (copy it, do not improvise):

```bash
cd "/Users/uday/Documents/KCD Hukuk 2.0"
git status --short | wc -l                 # twice, 2 min apart; must not change (rule 12)
git checkout main && git checkout -b <branch of the step>
# read the files in "Read"; write failing tests; write code
npm test -- --run <changed test file>      # while working
npm run kontrol                            # ≤ 2 min
npm run tam                                # ≤ 10 min, before merge
git add <only the files you changed> docs/PLAN.md
git commit -m "<step id> <title>"
git checkout main && git merge --ff-only <branch> && git branch -d <branch>
```

---

## 1. Where the project really is (measured 22–23.11.2026)

| Layer | State | Evidence |
|---|---|---|
| Docs | Architecture, decisions, 8 sheet contracts, 12 specs exist. Specs are thorough except settings (22 lines), shell/UI (none). | `docs/` |
| `cekirdek/` | Money, dates, text folding, the deadline calculator and 27 rules as data, holidays, errors. Real code with tests. | `src/cekirdek/` |
| `sema/` | 8 files: lists, gelir, masraf, kayitlar, hesap, silinen, baslik, oku. **No bağlantı-file tabs** (BÜROLAR, KLASÖRLER, TABLOLAR, SEKMELER, TAKVİMLER, NUMARALAR, AYARLAR, EKİP, ETKİN, E-POSTA, SÜRÜM). | `src/sema/` |
| `google/` | Claude plug, boundary (`klasorYazilabilir` walks parents), copy bench, `sonra.ts` stubs. **No sheets, drive, calendar, gmail or depo plug. No Google access for the local page.** `ortam()` returns `"uygulama"` and nothing implements it. | `src/google/` |
| `gizlilik/` | `hazirla`, `denet`, `deneme` with tests. Real. | |
| `veri/` | `plan.ts` (33 lines, new). **No read path, no executor, no budget, no format steps.** | |
| `oturum/` | **Empty** (`index.ts`, 2 lines). No connect, store, profile, waiting list, devices, reconciler. | |
| `alan/` | Real planners: `sure` (5 commands), `kayit` (görev ×5, toplantı, not, ETKİNLİK line), `masraf/yaz.ts` (copy only), `belge/kagit.ts`, `hukuk` (7 calculators + faiz). Real queries: dosya, kayit, sure, masraf, hukuk, belge. **Missing planners: dosya, müvekkil, duruşma, gelir, masraf (real), belge commands, yazışma, özet, emsal, hata, ayar.** Two different `Adim`/`Plan` types exist (`alan/kayit/tipler.ts`, `alan/sure/plan.ts`). | |
| `servis/` | Helpers: gazete, hesapla, ofisKopya, gelenKutu, acik, sureGorunum… Mixed quality; some are bench stand-ins. No export (PDF/Word/UDF), no document reading. | |
| `ui/` | Shell, 9 screens, 3,279 lines. **Reads data with `fetch("/okuma.json")`, a dev-only Vite route** (`vite.config.ts`). The built single file cannot read any sheet. `ui/ds/` is empty (`export {}`); `ui/kancalar/` empty. | |
| Tests | 30 test files, 241 cases counted. Pass state unknown. No browser journeys. No Playwright installed. | |
| Packages | Only React, Tailwind, Vite, vitest, jsdom, testing-library. **No Radix, TanStack Table/Virtual, Playwright.** 1.0 used them (K-239). | `package.json` |
| Git | Last commit 20:41 on 22.11. **133 paths uncommitted**, including all of the above. Plan step 0 is unticked. | `git status` |
| Real sheets | On 22.11.2026 a Claude session updated the six office sheets by hand through the Google connectors: columns appended at the far right only, MASRAF converted to the ledger `2026-MASRAF DEFTERİ` (tabs MASRAF DEFTERİ, MÜVEKKİL BAKİYELERİ, MÜVEKKİL EKSTRESİ, MUTABAKAT, SİLİNENLER, archived client tabs), GÖREVLER cleaned (G-0006…G-0023; 7 mis-attached tasks archived to SİLİNENLER). The owner holds a desktop backup. `KCD HESAPLAR` (`1uSPQub1J7QcCciLhpaOYcNdb9YfFCe3mNzFlVJAe6pE`) exists, header rows only. The format steps in P2.3 must **recognise these effects and skip them**, never redo them. | |

The remaining work is therefore: the whole read path, the whole write path, Google access for the first host, every
command except the few above, every screen wired to real modules, the missing specs, and the cutover.

---

## 2. Capability audit: what 1.0 agreed, and where 2.0 stands

Legend: **OK** = spec and (partly) code exist, follow the step. **SPEC** = spec exists, no code. **GAP** = no spec or a spec
contradicts 1.0; fix first (§3). **VOID** = removed by a 2.0 decision (§4 lists these for the owner).

### 2.1 Shell, session, sheets as database (K-021…K-096, K-125…K-140)

| 1.0 capability | 2.0 | Step |
|---|---|---|
| Empty shell, "Tablolara bağlan" button, per-table read with honest progress, chip, Yenile, Bağlantıyı kes (K-027…K-036) | SPEC (`oturum.md`) | P1.6–P1.8 |
| Read bağlantı dosyası → müvekkiller → dosya lists → duruşmalar → app records → gelir → masraf (K-033) | SPEC; no `sema` for bağlantı tabs | P1.3, P1.6 |
| Integrity checks at every connect, inbox items, bulk guard >15 rows (K-066, K-067) | SPEC | P1.6, P2.1 |
| Write by identity: file id → sheet id → kayıt no → heading text (K-062) | OK (MIMARI §4) | P2.1 |
| Check → write → read back; conflict "Benimkini yaz / Tablodakini koru"; undo (K-063, K-127, K-131) | SPEC | P2.1, P2.5 |
| Hand-edit tolerance: sort, insert column, merged cell, hidden row (K-065, D-61) | SPEC | P1.6, P2.1 |
| Numbering: M-/D- under lease from the sheet; device-tagged E/G/N/T/X/A (K-071) | SPEC | P2.1 |
| Waiting list, amber chip, plain reasons, end-of-session dialog, next-open dialog (K-039…K-043) | SPEC | P2.2 |
| Quota ≈60/min shared, saves before refresh (K-045) | SPEC (MIMARI §10) | P2.2 |
| Format steps, recognised by effect, `kcd-duzen` metadata, "Bu tablo güncellenmeli" (K-097…K-103) | SPEC (`genel.md`, 78 steps) | P2.3 |
| Sheet locale tr_TR guard, formula locale and safety (K-085, K-087, K-088) | SPEC | P2.1, P2.3 |
| Sharing-by-link alert, dropdowns, warning protection (K-089, K-090) | SPEC (format steps) | P2.3, P3.10 |
| Multi-place operations journalled and resumable (K-093) | SPEC (`dosyaBuroTasi`, `muvekkilBirlestir`) | P2.1, P2.4 |
| Account and lock screen: PIN is a lock, not login (K-021…K-024, Y-27) | SPEC; changed from 1.0 | P1.7 |
| "Bu kopyayı etkin yap", TEST copy bound to copies (K-050) | **GAP** — 2.0 replaced it by "a pointer to a bağlantı dosyası"; not specified | G-11, D-6 |
| Version fence "Yeni sürüm yayımlandı · Yenile" (K-237) | SPEC only in PLAN 4.1d; no remote yet | P5.3 |

### 2.2 Dosya, müvekkil (K-146…K-163, screens 2–3)

All of: Yeni dosya per kind with çatışma check; field edit; DURUM moved only by events; Kapat / Yeniden aç; tür değiştir;
büro değiştir; Müvekkile bildirilmedi; müvekkil ekle / pasif / aktif / birleştir / Farklı kişiler; Sil; Geri getir; duplicate
checks; queries (lists, page, durum line, sıradaki adım, çatışma, mahkeme önerileri, birleştirme önizleme) are **SPEC** in
`docs/spec/dosya.md` §3.1–§3.15. Dosya queries are **OK** in code (`alan/dosya/sorgular.ts`). Commands are all missing → P2.4.
**GAP:** "Müvekkil özeti" as an Agent request on the müvekkil page (K-012, K-209) is in no 2.0 spec → G-7.

### 2.3 Duruşma and Takvim (K-078, K-150, K-221…K-227, K-310, screen 4)

`docs/spec/durusma.md`: durusmaEkle, Tasi, AlanDuzenle, SonucGir, Iptal, bitenGecir, TakvimKimligiYaz, bitenePlanla,
istenenEtkinlik (reconciler), takvimKarsilastir — all **SPEC**. No Calendar plug, no reconciler. Calendar guests (D-21),
Onar / "Google Takvim'e yaz" (D-23), toplantı (D-22), drag on Takvim, büro filter, Benim/Herkes → P3.1.

### 2.4 Süre and tebligat (K-156, K-174…K-187, K-306, K-312, screen 3/8)

**OK in code**: `cekirdek/sure` (calculator, 27 rules as data, holidays), `alan/sure` (sureBelirle, sureTamamla, sureIptal,
tebligatKaydet, sureKuraliOnayla, queries, UETS). Remaining: prove each "Örnekler" row has a test; "Kuralı değiştir", "Tarihi
elle gir" with reason, "Yeniden hesapla" (D-18), start options (D-47), weekly + day-before re-check raising inbox only (K-177), the
UI block, merge onto the single `Plan` type → P3.2.

### 2.5 Kayıtlar (görev, not, yazışma, özet, emsal, etkinlik, hatalar)

**OK in code**: gorevEkle/Duzenle/Tamamla/Sil, toplantiEkle, notEkle, etkinlikSatiri, queries. **Missing**: yazismaKaydet,
ozetKaydet, emsalEkle, emsalCikar, hataKaydet, Denetim kaydı screen → P3.3.

### 2.6 Bugün (screen 1)

`docs/spec/bugun.md` (queries only). Inbox registry of every kind. UYAP/UETS evrak feed (D-05), bildirilmedi / Drive klasör / sıradaki işi
yok feeds (D-07), grid proposals (D-06). → P3.4.
**GAP (regression):** `docs/spec/asistan.md:215` says the morning summary and the 3-day deadline-reminder e-mails "are not built:
Bugün dropped them (K-229)". K-229 says the opposite: both are **kept**, the weekly e-mail alone is removed. Owner accepted Q-30
(Gmail DRAFT on the first connect of the day, never a send). K-010 lists both as owner-kept. → G-6, P3.8.

### 2.7 Mali: Gelir, Anlaşmalar, Masraf (K-084, K-104…K-118, K-164…K-173, screen 5)

`gelir.md`: tahsilatKaydet/Duzenle/Sil, anlasmaKaydet, taksitDegistir, izgaraOnerisiUygula, izgaraYerlestir — **SPEC**, no code.
`masraf.md`: masrafEkle/Duzenle/Sil/SilmeyiKaldir, avukataOdendi, masrafIncelendi, queries, conversion tool — **SPEC**; code only
`masrafKopyayaYaz` (copy). **GAP:** deleting an anlaşma (K-161: row stays with DURUM Silindi, only unpaid taksit go to SİLİNENLER, refused
with a paid taksit or linked tahsilat) and the Anlaşmalar buttons "Ödendi olarak işaretle", "Kalanı gir", "Hatırlat", AAÜT-below-minimum
check (K-171) have no command or section → G-3. "Makbuzdan masraf" (K-173, D-27) has no section → G-8.
**Decision conflict:** Y-24/Y-28 and PLAN 3.11 say the live 2026 ledger is read, never written. 1.0 let lawyers add expense lines. → D-2.

### 2.8 Belge, Drive, templates, export (K-188…K-202, K-314, K-315, screen 6)

`belge.md`: belgeKaydet, belgeGonderildi, belgeAlanDuzenle, belgeSil, belgeListesi, şablonlar, driveDosyaAdi — **SPEC**; paper/templates
**OK in code** (`alan/belge/kagit.ts`). Missing: Drive plug, folder creator, exports PDF / Word / UDF, document reading with states
(tam / kısaltıldı / okunamadı), the Belgeler tree and Drive listing by Drive's own times (D-64).
**GAP:** the document window's editor features (K-194, K-201: Kontrol, Kaynaklar, Sürümler, Alanlar tab, strike-through, indent,
clear formatting, word count, "Şablondan geri al") are not in `belge.md` → G-9. The letterhead with büro logo and vekil line
(K-199, K-314, D-52) is in no spec → G-4. Dictation / read-aloud (K-202) was "only if it works in the frame": decide in D-1.

### 2.9 Asistan, gizlilik (K-203…K-220, screen 7)

**OK in code**: `gizlilik/hazirla`, `denet` (coverage line, quote check, app-wording check, model choice), `deneme`; Claude plug.
Missing: Gmail plug (drafts only), `servis/asistan`, "Okunacak belgeler" picker, Sor / Rapor / Yaz, Kronoloji, Karşılaştır, usage-limit
message, proposals → commands wiring. **GAP:** Müvekkil özeti (G-7); "Üslup örneği olsun mu?" and Ofis talimatı versions (K-220) (G-1 settings);
OCR for scans (B-32) is "not rebuilt" (PLAN 1.11) → D-1.

### 2.10 Hukuk (K-013, K-014, K-184…K-186, K-313, screen 8)

**OK in code**: aaut, arabuluculuk, bilirkisi, gecikmeZammi, infaz, asgariUcret, faizHesapla, gundemIlgili, emsalListesi, gazete reader.
Missing: Resmî tablolar commands (`resmiTabloSatirEkle`, `…Duzelt`, `…GuncelIsaretle`), "compute nothing on sample tables" (D-44, K-313),
holidays 2025/2028 + "missing year is told" (D-46), Gündem "Yenile / Görev oluştur". İçtihat waits for a separate service (Y-09). Mevzuat is out of scope.

### 2.11 Ayarlar and Destek (K-230…K-238, K-284, K-285, screen 9 — 144 rows in 1.0)

`ayar.md` is 22 lines and says "No writer". 1.0 had four pages + Destek. **GAP** → G-1 (specs and commands) → P3.10.

### 2.12 UI, design system, devices (K-239…K-255, E group)

No spec in 2.0 covers: designed states (not connected / empty / filtered-empty / loading / error), phone (< 720 px, bottom bar, card lists,
44 px targets), keyboard (grid one tab stop, global keys `g b d t l m h a`, `n`, `/`, `?`, ⌘/Ctrl+K), palette, Yeni menu on every
screen, resizable dock and columns remembered per device, light/dark tokens, no `alert/confirm/prompt`, no `<form onSubmit>`.
**GAP** → G-2 → P4.1.

### 2.13 Engineering and publishing (K-256…K-317)

Mostly superseded by the 2.0 architecture (K-300…K-309) or by the 2.0 loop. Still required: tests on Chromium AND WebKit (K-243),
made-up data only and no real names (K-267, D-70), size limit 3,670,016 bytes and zero external requests (K-240), key prefix `kcd2:`
(K-317, D-67), no page globals (D-69), post-publish audit numbers only (K-284), one publish by the owner (K-274…K-283).

---

## 3. Gaps found (each is fixed by a step)

| # | Gap | Evidence | Fixed in |
|---|---|---|---|
| G-1 | Settings has no spec and no writers: `ayarYaz`, `ekipEkle`, `ekipDuzenle`, `ekipPasifYap` (with successor, K-048), büro profili, takvim per büro (K-226), Drive yerleri (K-235), Ofis talimatı + 5 previous versions + üslup örnekleri (K-220), auto-lock minutes (K-232), Masraf okuma raporu (K-115), unknown-key listing (K-074), Denetim kaydı page, Destek (Bu sürümde, tanılama, Yayın sonrası denetim K-284, Deneme kaydı K-285) | `docs/spec/ayar.md` is 22 lines; names the commands only in `sozlesme/baglanti-dosyasi.md:174,191` | P0.4, P3.10 |
| G-2 | No shell/UI spec (see §2.12) | no file | P0.4, P4.1 |
| G-3 | Anlaşma delete and the four Anlaşmalar buttons | `gelir.md` headings 3.1–3.7 only | P0.4, P3.5 |
| G-4 | Letterhead: büro logo + vekil line (K-199, K-314, D-52) | grep for logo / letterhead = 0 in docs | P0.4, P3.7 |
| G-5 | Carry-over of values that exist only in the old app's database (K-119…K-124: masraf avukataOdendi/makbuz, dosya etiket/özet/emsaller, hearing şekil/result kind, tahsilat makbuz/not/taksit link, anlaşma schedule, süre details; "evi yok" report) | PLAN names F-01/F-02 but no spec | P0.4, P5.2 |
| G-6 | Morning summary and 3-day reminder e-mails wrongly marked dropped | `asistan.md:215`, `bugun.md:20` vs K-229, Q-30 | P0.3, P3.8 |
| G-7 | Müvekkil özeti Agent job (K-012, K-209) | none | P0.4, P3.8 |
| G-8 | Makbuzdan masraf (K-173, D-27, B-26 exact money token) | `masraf.md` has no section | P0.4, P3.6 |
| G-9 | Document-window editor features (K-194, K-201) | `belge.md` has none | P0.4, P3.7 |
| G-10 | The first host cannot reach Google (no OAuth, no REST adapters); the only planned real adapter is `window.claude.use` | `PLAN.md` 1.4 vs 1.4b; `google/ortam.ts` | P1.4b |
| G-11 | "Active copy" / copy binding (K-050) | not specified | D-6, P1.7 |
| G-12 | Two `Plan` types in code, one in MIMARI §3 | `alan/kayit/tipler.ts`, `alan/sure/plan.ts`, `veri/plan.ts` | P2.1 |
| G-13 | The screens read a dev-only file | `vite.config.ts`, `Kabuk.tsx` | P1.8 |
| G-14 | 133 uncommitted paths; plan step 0 unticked; plan order not followed | `git status` | P0.1 |
| G-15 | `docs/MIMARI.md` mixes today's status (frozen header rows, "cache was refreshed", "rows were removed after archiving") into the architecture; facts repeat | MIMARI §1, §8 | P0.3 |
| G-16 | No design system code (`ui/ds` empty) and the libraries it needs are not installed | `src/ui/ds/index.ts`, `package.json` | P1.1 |
| G-17 | The old 80 scenarios and sheet register 23.1 live only in git history of the old repo | `KARARLAR.md` last section | P4.4 |
| G-18 | Old-ticket behaviours already DONE in 1.0 (84 tickets) have no proof they survive | §6 | P4.3 |
| G-19 | `/deneme` proxy exists only in the dev server; the built page cannot reach it | `vite.config.ts` | decided: trial line stays dev-only; document in P3.8 |
| G-20 | PIN: Y-21 and `oturum.md` §3.1–3.2 still define PIN hashes in EKİP; PLAN 1.7 now calls it a lock screen only | consistent now; keep wording | P0.3 |

---

## 4. Owner decisions — **APPROVED by the owner on 23.11.2026: all nine defaults below stand**

P0.5 copies them into `docs/KARARLAR.md` as Y-29…Y-37 (D-1 → Y-29 … D-9 → Y-37). Until then this table is the record.

| # | Question | Default used |
|---|---|---|
| D-1 | **OCR / scanned PDFs, images, dictation.** 1.0 had OCR (B-32) and dictation. 2.0 PLAN says "OCR is not rebuilt". | Not rebuilt. A scan is listed "okunamadı: taranmış" before any Claude run. Dictation not built. |
| D-2 | **Writing to the live 2026 masraf ledger.** Y-24/Y-28 forbid it; 1.0 users added expense lines daily. | Build every masraf command and prove it on a copy. Ship with the live write switched OFF behind one setting key. The owner switches it ON at cutover (P5.4). |
| D-3 | **Google access for the local page.** Needs a Google Cloud OAuth client (owner creates it). | Local page uses OAuth with scopes Sheets, Drive, Calendar, Gmail compose. The client id is entered in settings or `.env.local`; no secret in the repository. Claude host stays as a second adapter. |
| D-4 | **Is any value held only in the old app's database?** (K-119) | Run the dry count in P5.2. If the count is zero, skip the carry-over run. |
| D-5 | **Morning summary and 3-day reminder.** | Restore as Gmail drafts per Q-30 (G-6). |
| D-6 | **Test copy binding (K-050).** | The pointer to a bağlantı dosyası decides which file set is bound. A copy set has its own bağlantı dosyası. No "active copy" button. |
| D-7 | **Hosts beyond the local page** (Mac/Windows wrapper, iPhone home-screen page, Claude artifact, Codex artifact). | Local page first and only for this delivery. Wrappers are step P5.5, after the owner picks. iPhone needs HTTPS hosting; not built. Codex has no Google bridge. |
| D-8 | **E-mail + password login.** | Treated as choosing the person, not authentication (MIMARI §1). No extra work. |
| D-9 | **Who confirms the 27 deadline rules?** | A lawyer, inside the app (Hukuk › Süre kuralları). Rules ship "Onay bekliyor" (Y-13). |

---

## 5. The delivery plan

Each step: **Branch · Needs · Read · Build · Tests · Exit · Covers**. "EXISTS" means code is already there: verify it against
the spec, finish it, do not rewrite it. Step ids are `P<phase>.<n>`; the `PLAN` field gives the matching line in `docs/PLAN.md`.

### PHASE 0 — Stabilise and complete the specs (no new product code)

**P0.1 Commit what exists.** *Branch* `faz0/girdiler` (already checked out). *PLAN* 0.
- Rule 12 first (status count stable twice).
- `npm run kontrol`. If red, fix the smallest thing that makes it green; list each fix in the commit message.
- Commit in this order, each commit only its own paths: (1) `docs/sozlesme`, `docs/spec`, `docs/*.md`; (2) `araclar`, `vite.config.ts`, `.gitignore`;
  (3) `src/cekirdek`, `src/sema`, `src/google`, `src/gizlilik`, `src/veri`; (4) `src/alan`; (5) `src/servis`; (6) `src/ui`.
- Check `.gitignore` keeps `.kcd/` (the client read cache) and `dist-sahte/` out of git. Run `git ls-files | grep -iE 'okuma|\.kcd'`; the result must be empty.
- Tick 0 in `docs/PLAN.md`; merge to `main` with `--ff-only`.
- *Exit:* `git status --short` is empty on `main`; `npm run kontrol` green.

**P0.2 Measure the baseline.** *Branch* `faz0/olcum`. Run `npm run tam`. Put in the commit message: test files, cases, failures, kontrol seconds,
tam seconds, built file size in bytes (limit 3,670,016). Fix anything over a limit (AGENTS.md: over limit = defect). *Exit:* `tam` green and
under 10 minutes.

**P0.3 Make the docs agree.** *Branch* `faz0/belgeler`. Small edits only:
- `docs/MIMARI.md`: move today's facts (frozen header rows, "read cache was refreshed", "some rows were removed after archiving", "adding this workbook did not
  modify them") out of §1/§8 into `docs/KARARLAR.md` as a dated Y-row; delete the repeated sentences ("stand-in", "does not write Masraf",
  "opening without Google shows nothing" each stay once).
- `docs/spec/asistan.md:215` and `docs/spec/bugun.md:20`: replace "dropped" by "morning summary and 3-day reminder are Gmail drafts created on the
  lawyer's first connect of the day, never a send (K-229, Q-30). The weekly e-mail is dropped." Add the two drafts to the Asistan §3 proposal table.
- `docs/PLAN.md`: mark steps whose code exists as `EXISTS — verify` (P2.1 Plan type, 3.2 sure, 3.3 görev/not, 3.9 calculators, 1.2 metin/tarih/para). Do not tick them.
- *Exit:* `npm run kontrol`; `grep -n "dropped" docs/spec/asistan.md` shows no mention of the morning e-mail.

**P0.4 Write the missing specs.** *Branch* `faz0/eksik-spec`. Same format as the existing specs (purpose, user jobs, commands with Girdi / Doğrulama / Plan /
kirli / Geri al / Örnekler table, queries, inbox items, açık sorular, codes). Read the 1.0 source named in each line; re-specify, never copy names.
1. `docs/spec/ayar.md` — rewrite fully (G-1). Read 1.0 `docs/denetim/EKRAN-GOREVLERI.md` Screen 9 (lines 1217–1412), `docs/tasarim/R1-EYLEMLER.md` §9–§10, K-230…K-238, K-048, K-074,
  K-075, K-115, K-199, K-220, K-226, K-232, K-284, K-285. Commands: `ayarYaz`, `ekipEkle`, `ekipDuzenle`, `ekipPasifYap` (+ successor reassigns every open dosya SORUMLU and görev in one listed
  step), `buroProfiliKaydet`, `driveYeriDegistir`, `ofisTalimatiKaydet` (keeps 5 versions), `uslupOrnegiEkle`. Queries: ayar view, Bağlantı ve durum report, Denetim kaydı, Destek numbers (K-284: per-file read time,
  answer size, fallback, rows, integrity items, requests per write kind, waiting count; numbers only). "Deneme kaydı oluştur / kaldır" (K-285) as two commands on a DENEME dosya.
2. `docs/spec/kabuk.md` — new (G-2). Read K-239…K-255, K-004…K-009, 1.0 `ui/BENIOKU.md`, `docs/denetim/EKRAN-ORTAK-BRIEF.md`, `docs/denetim/EKRAN-GOREVLERI.md` Part 0 and the Shell section (1413–1531),
  `docs/tasarim/IC-YUZEY-KARARLARI.md`. Sections: states of every list/grid/form; phone; keyboard map; palette and Yeni menu; routes (`rota`); dock and resizable panes; tokens, light/dark;
  forbidden browser features; connection panel and chip; lock layer. Each rule gets one testable sentence.
3. `docs/spec/gelir.md` — add §3.8 `anlasmaSil` (K-161) and §3.9 the four Anlaşmalar buttons (K-171) as UI jobs over existing commands (`tahsilatKaydet` pre-filled, `anlasmaKaydet` DURUM) with Örnekler.
4. `docs/spec/masraf.md` — add `makbuzdanMasraf` (K-173, D-27, B-26): the receipt is read by Claude as a proposal; the amount is accepted only if an exact money token occurs in the receipt text; the Drive link goes in MAKBUZ.
5. `docs/spec/belge.md` — add §Letterhead (K-199, K-314, D-52: büro logo optional, vekil line, no error without logo) and §Editor (K-194, K-201: one window, docked = full page, tabs Kontrol / Kaynaklar / Sürümler / Alanlar,
  strike-through, indent, clear formatting, word count, "Şablondan geri al" as a Sürümler entry).
6. `docs/spec/asistan.md` — add "Müvekkil özeti" as a Rapor kind on the müvekkil page (K-012, K-209) and the üslup-örneği offer (K-220).
7. `docs/spec/devir.md` — new (G-5). The carry-over in 1.0 is `docs/tasarim/R1-TASIMA.md` (132 lines). Re-specify: previewed, idempotent, nothing guessed, conflicts listed, read back, "evi yok" report (K-119, K-120, K-121, K-122).
- *Exit:* `npm run kontrol`; every new command has an Örnekler table; `grep -c "Açık sorular" docs/spec/*.md` shows each spec ends with one.

**P0.5 Owner decisions.** Write D-1…D-9 answers (or "default") into `docs/KARARLAR.md` as Y-29…Y-37. *Exit:* `kontrol`.

### PHASE 1 — Foundation and a read-only app that reads real sheets (through copies)

**P1.1 Design system.** *Branch* `faz1/ds`. *PLAN* 1.1. *Needs* P0.1. *Read* 1.0 `ui/src/ds/` (101 files), `package.json` pins (K-239).
- Install exactly the pinned versions the DS imports (Radix dialog 1.3.1, dropdown-menu 2.2.1, popover 1.3.1, tooltip 1.4.1; TanStack Table 9.3.1 and Virtual if used). Nothing else.
- Copy `ui/src/ds/` to `src/ui/ds/` with tests and gallery. Replace the old `lib/kurus` and `lib/format` by `src/cekirdek/para.ts` (add missing functions with tests). Remove the gallery's mock-data import. Split `Izgara.tsx` (970 lines) into files < 400 lines.
- Component tests with `// @vitest-environment jsdom`.
- Move the existing screens' ad-hoc CSS (`src/ui/gorunum/*.css`, `stil.css`) onto DS tokens one screen at a time **in later steps**; here only make the DS compile, test and show in the gallery.
- *Exit:* `tam`; `src/ui/ds/index.ts` exports real components.

**P1.2 Text, date, money readers.** *Branch* `faz1/metin`. *PLAN* 1.2. *EXISTS* (`cekirdek/metin.ts`, `tarih.ts`, `para.ts`). Verify against `docs/sozlesme/genel.md`: heading normalisation (trim, collapse spaces, Turkish capitals),
cell date from `dd.mm.yyyy` text and Sheets serials, SON GÜNCELLEME stamp, `kurusOku` refuses more than two decimals and handles "250.000,00", amounts typed as text or with a dot (D-26). Add the missing tests only.

**P1.3 Schema for every tab.** *Branch* `faz1/sema`. *PLAN* 1.3. *Needs* P1.2. *Read* every `docs/sozlesme/*.md`. *EXISTS* 8 files.
- Add `src/sema/baglanti.ts`: SÜRÜM, BÜROLAR, KLASÖRLER, TABLOLAR, SEKMELER, TAKVİMLER, NUMARALAR, AYARLAR, EKİP, ETKİN, E-POSTA (read `docs/sozlesme/baglanti-dosyasi.md`).
- Add one file per remaining tab kind named in the contracts (durusma-listesi BİTEN `{yil}`, gelir year grid via `ayIzgarasi`, TAKSİTLER, uygulama-kayitlari tabs). Every field has a type (`para`, `tarih`, `saat`, `secim`, `metin`, `ayrinti`), a writer (`program` / `ofis` / `ikisi`), privacy mark, aliases.
- Move every heading literal that still sits outside `src/sema/` into `sema/` and delete its `// katman: baslik-degil` escape. `grep -rc "katman: baslik-degil" src` must end at 0 outside tests.
- Test per file: every heading and alias is unique after normalisation; every contract column appears; every `sema` field appears in a contract.
- *Exit:* `tam`; escape count 0.

**P1.4 Sheets plug and fake.** *Branch* `faz1/google-sheets`. *PLAN* 1.4. *Needs* P1.3. `src/google/sheets.ts`: interface (read ranges, batch write, file metadata, add tab), `src/google/sheets.sahte.ts` in-memory fake with locale tr_TR, hidden/merged-cell
and sort simulation, quota errors. Real adapter for the Claude host (`window.claude.use("mcp").callTool`; connector tool names only in this folder). One contract test file runs on the fake always and on a real adapter only when a runtime exists.
Every result is `Sonuc`; quota → `kota`, network → `baglanti_yok`. *Exit:* `tam`.

**P1.4b Google access for the local page.** *Branch* `faz1/google-yerel`. *PLAN* 1.4b. *Needs* P1.4, decision D-3. REST adapters for Sheets and Drive now, Calendar and Gmail compose in P1.4c: Google OAuth in the browser (Google Identity Services token flow), token kept in
memory and `kcd2:` storage with expiry, scopes listed in one constant, client id from settings or `.env.local` (never committed; `.gitignore` it). `ortam()` returns `"yerel"` / `"claude"`; no screen reads it.
Tests run on a fake `fetch`; **no live API call**. Add to `araclar/boyut.mjs`: fail on any external URL other than `googleapis.com` / `accounts.google.com`. *Exit:* `tam`. *Owner action:* create the OAuth client, then run P1.10 by hand.

**P1.4c Drive, Calendar, Gmail plugs.** *Branch* `faz1/google-diger`. Interfaces + fakes + real adapters for both hosts: Drive (list by id, create folder, create file, replace by revision, copy, read text; every parent walk through `klasorYazilabilir`; a folder outside KCD is refused before the call),
Calendar (list events with paging and marker search ±30 days, create, update, delete only with the app marker, guests, no re-sent invitations on update), Gmail (create DRAFT only; **no send tool name may exist**; `boyut.mjs` fails on one). *Exit:* `tam`.

**P1.5 App database plug.** *Branch* `faz1/google-depo`. *PLAN* 1.5. `src/google/depo.ts`: browser storage (all keys prefixed `kcd2:`, every call in try/catch) and the Claude app db when present; every key namespaced by device id; whitelist of allowed key names (K-032, D-68). *Exit:* `tam`.

**P1.6 Read path.** *Branch* `faz1/veri-oku`. *PLAN* 1.6. *Needs* P1.3, P1.4. `src/veri/oku.ts`: `(sema, hucreler) → { kayitlar, sorunlar }`. Rules: columns by normalised heading + alias; unknown column kept; duplicate heading → tab read-only; missing kayıt-no heading → read-only;
wrong locale → read-only; duplicate kayıt no → those rows read-only + inbox item; row with content and no number → inbox "Numara ver"; kayıt no unique per FILE not per tab; a number in SİLİNENLER (or only in an archive tab) is retired even if the source row is gone;
>15 rows or a whole column changed → bulk guard item; sharing-by-link alert; hidden rows read; sort/insert/rename/merge have no effect. Tests on hand-made grids, one test per rule above, including `ofisKopya`-style big sizes (5,000 rows must read < 1 s in the fake).
*Exit:* `tam`.

**P1.7 Session: connect, store, profile.** *Branch* `faz1/oturum-baglan`. *PLAN* 1.7. *Needs* P1.5, P1.6. `src/oturum/` (no React): connection-file pointer in `kcd2:` storage; `acilisDurumu`; read order of K-033 (bağlantı → müvekkiller → dosya lists → duruşmalar → app records → gelir → masraf, one request per file, ≤ 2 in flight, waiting changes first);
the in-memory store; progress per table with honest timing; refresh rules (Yenile, wake after > 2 min, midnight/year end); health check at connect (reads the bound files, not only the connector); the person chosen by e-mail and password from `KCD HESAPLAR` (selection, not authentication);
lock screen state `kilitZamaniMi` (PIN hash per `oturum.md` §3.1–3.2, office-wide auto-lock minutes); `bagliDegil` state shows nothing; "Bağlantıyı kes". Tests on the fake plugs. *Exit:* `tam`.

**P1.8 Read-only screens on real modules.** *Branch* `faz1/ekranlar-oku`. *PLAN* 1.8. *Needs* P1.1, P1.7. `src/ui/kancalar/` (`useOturum`, `useSorgu`); delete `fetch("/okuma.json")` from `src/ui/app/Kabuk.tsx`;
the dev cache `.kcd/okuma.json` may remain only as a dev fake plug behind `import.meta.env.DEV`. Every screen (Bugün, Dosyalar, Dosya, Müvekkiller, Takvim, Mali, Belgeler, Hukuk, Ayarlar) reads through hooks and `alan/*/sorgular.ts`; the layer check forbids `ui → alan` except `sorgular`.
Not-connected state: blank grids with sheet headings, counters "—", chip "Bağlı değil". *Exit:* `tam`; the built page opened from `dist/index.html` with fake plugs shows data.

**P1.9 Browser journeys.** *Branch* `faz1/yolculuk`. *PLAN* 1.9. Playwright 1.64.1; `vite build --mode sahte --outDir dist-sahte` wires fakes; `araclar/yolculuk.mjs` runs WebKit and Chromium; `boyut.mjs` proves `dist/` never contains the fakes.
First journey: fresh device → Bağlan → Dosyalar. *Exit:* `tam` < 10 min.

**P1.10 Dry-connect report.** *Branch* `faz1/kuru-baglan`. *PLAN* 1.10. Problem kinds and counts only, no cell values (K-289, K-290). *Exit:* `tam`; then **OWNER** opens a copy of the real sheets read-only in Safari/Chrome and reads the report.

**P1.11 Device text.** *Branch* `faz1/cihaz-temiz`. *PLAN* 1.11 (B-31). Chats and drafts on this computer cleared on Çıkış, on profile change, after 30 days; waiting list stays until the end-of-session dialog. *Exit:* `tam`.

### PHASE 2 — The write path

**P2.1 One Plan type and the executor.** *Branch* `faz2/yurutucu`. *PLAN* 2.1 (+G-12). *Needs* P1.6.
1. Make `src/veri/plan.ts` the only `Adim` / `Plan` / `Hucre` / `Yanit` home exactly as MIMARI §3. Delete `alan/kayit/tipler.ts`'s and `alan/sure/plan.ts`'s own copies; migrate `kayit`, `sure`, `masraf/yaz.ts` planners to import types from `veri` (`import type` only: the layer rule allows `alan → veri` as type).
2. `src/veri/yurutucu.ts` per MIMARI §4: one snapshot read → resolve kayıt no → check headings and every `once` → re-read touched cells immediately before writing → write those cells only → read back with the same normaliser → `yazildi` only on match. States `yazildi | bekliyor | kismen | cakisma | reddedildi`.
   Retry decides by cell state (`sonra` → already applied; `once` → apply; else conflict). Per-record queue; same field twice → last wins; several fields of one row → one write.
   Never `append`: a new row goes to an explicit row after the last numbered row and carries its number from the first write. Numbering: D-/M- taken from the sheet inside the checked write; device-tagged E/G/N/T/X/A before the write (K-071). A duplicate number makes those rows read-only.
   Multi-place operations are journalled (write new place first, clear old last; a stop between is resolved by number, K-093). Bulk > 20 rows chunked with progress. Formula writes only in tr_TR syntax and refuse functions that reach outside the file (K-087, K-088). A merged cell is refused (D-61). The gate refuses tab deletion (K-137).
3. Undo = stored inverse plan run as a normal command; conflicts if cells changed; one undo per action including Calendar/Drive and the ETKİNLİK line (K-127).
4. Tests on the fake sheets plug, **once**, for all commands: success; conflict on one cell writes nothing in that file; hand edit between re-read and write is detected by read-back and reported; retry already applied; partial across two files → `kismen`; read-back mismatch retried; undo; duplicate new-row number; journal resume.
*Exit:* `tam`. **Do not run any real write until the 0b probe (PLAN) has passed on a copy (owner).**

**P2.2 Waiting list and quota.** *Branch* `faz2/bekleyen`. *PLAN* 2.2. `src/oturum/bekleyen.ts` (plans in `depo` per device, replayed only after Bağlan, intent ids prevent double writes, reasons in plain Turkish, back-off), `src/veri/butce.ts` (60/min shared; 48 ÷ active devices; saves → user refresh → background reads),
lease for one-at-a-time jobs renewed during long writes and never trusting device clocks (D-60), the end-of-session dialog and next-open dialog (K-040, K-041), "yazılmayı bekliyor" marks (D-63), survives a failed app-db write (D-65). *Exit:* `tam`.

**P2.3 Format steps.** *Branch* `faz2/duzen`. *PLAN* 2.3. *Needs* P2.1. `src/veri/duzen.ts`: the 78 numbered steps of `docs/sozlesme/genel.md`, each **recognised by its effect** (heading exists, tab exists, validation present) and recorded per file in `kcd-duzen` metadata.
A step never deletes a column, tab or value; new columns only at the far right or inserted beside their anchor as the step says; a failure stops only that file; a file written by a newer version opens read-only. **The real files already have most effects from 22.11.2026** — a test fixture must model that and expect "already applied" for each.
Format run = plan (no write) → one confirmation by a named person → apply per file with a hash read-back proving no existing heading moved and no existing cell changed → one ETKİNLİK line per step. Never a side effect of opening the app. *Exit:* `tam`.

**P2.4 Dosya and müvekkil commands.** *Branch* `faz2/alan-dosya`. *PLAN* 2.4. *Needs* P2.1. Pure planners in `src/alan/dosya/` and `src/alan/muvekkil/`, one test per Örnekler row of `docs/spec/dosya.md`:
`dosyaAc`, `dosyaAlanDuzenle`, `dosyaDurumIlerlet`, `dosyaKapat`, `dosyaYenidenAc`, `dosyaTurDegistir`, `dosyaBuroTasi`, `bildirimGerekmiyor`, `muvekkilEkle`, `muvekkilAlanDuzenle`, `muvekkilPasifYap`/`AktifYap`, `muvekkilBirlestir`, `farkliKisiler`, `dosyaSil`/`muvekkilSil`, `kayitGeriGetir`.
Queries missing from `sorgular.ts`: durumSatiri, siradakiAdim, catismaKontrolu, mukerrerDosya, benzerMuvekkil, mahkemeOnerileri, birlestirmeOnizle, olayOnerileri, muvekkilSayilari, bildirilmemisGelismeler.
`oturum` exposes the command list as data and runs a command by name; screens never import a planner. Duplicate checks read the sheet, not only the session (D-62). Covers D-10, D-13, D-15, D-17, K-146…K-161.
*Exit:* `tam`.

**P2.5 Writing from the screens.** *Branch* `faz2/ekranlar-yaz`. *PLAN* 2.5. `useKomut`, `useBekleyen`; **one renderer for `Yanit`**: Kaydediliyor → Kaydedildi (read-back), Kaydedilmedi with the reason, conflict dialog ("Tabloda az önce değiştirilmiş: <değer> · Benimkini yaz · Tablodaki kalsın"), partial "Devam et / Vazgeç", undo toast, typed-word confirmations for dangerous actions only, no `alert/confirm/prompt`.
Journeys: a form reaches its cell; undo; conflict; second device; waiting list across a reload. *Exit:* `tam`.

**P2.6 Who changed a cell.** *Branch* `faz2/kim-degistirdi`. *PLAN* 2.6 (D-12). A field changed by another device is marked with who and when from the ETKİNLİK line. *Exit:* `tam`.

**P2.7 Yeni menu and palette.** *Branch* `faz2/yeni-palet`. *PLAN* 2.7 (D-54, D-55). "Yeni" opens its sheet from every screen; palette (⌘/Ctrl+K) and `/takvim`, `/eposta`, `/süre` open the right form. `YeniMenu.tsx` EXISTS — wire it to commands. *Exit:* `tam`.

### PHASE 3 — One slice at a time

For each slice: read the spec and the contract of its tabs → complete `sema` write side → planners with one test per Örnekler row → queries → screen on DS and hooks → the old UI folder is **markup only** → `tam` → tick → merge.
Old-ticket parity (§6) is part of "done": open each listed ticket in `~/Documents/KCD Hukuk 1.0/docs/codex/02-KALAN-ISLER.md` (search `### <id> —`), read its acceptance checks and add a test that proves the behaviour.

**P3.1 `durusma` + Calendar.** *Branch* `faz3/durusma`. *PLAN* 3.1. *Spec* `durusma.md`. *Old UI* `features/takvim`, `ortak/takvim`.
Commands: durusmaEkle (duplicate and weekend/hour checks with "Yine de kaydet", arabuluculuk takes no hearing row), durusmaTasi, durusmaAlanDuzenle (never date/time/result), durusmaSonucGir (three steps; writes SONUÇ TÜRÜ, LEHE/ALEYHE, SONUÇ sentence; proposes DURUM "Karara çıktı"; next date → new row linked by ÖNCEKİ DURUŞMA; chosen steps → SÜRELER/GÖREVLER), durusmaIptal (to SİLİNENLER with reason), bitenGecir (BİTEN {yıl}; a **proposal**, never a side effect of connecting, D-66), durusmaTakvimKimligiYaz.
Pure: bitenePlanla, istenenEtkinlik, takvimKarsilastir. `src/oturum/takip.ts`: the reconciler (dirty set → wanted event → find by stored id or `KCD-ID` marker → create/update/remove; new id written back as an ordinary plan). A Calendar change comes back as a **proposal**, not applied (Y-19, B-09).
Takvim screen: week/day, büro filter, Benim/Herkes, Davetliler → Calendar guests (D-21), drag to re-time (desktop), "Google Takvim'e yaz" / "Onar" (D-23), toplantı (D-22), unmatched event → inbox "Hangi dosya?". *Covers* K-078, K-150, K-221…K-227, K-310; B-02, B-08, B-09, B-39, D-20…D-24, D-66, E-14, A-15.

**P3.2 `sure` and tebligat.** *Branch* `faz3/sure`. *PLAN* 3.2. *EXISTS* planners, calculator, queries. *Spec* `sure.md`. *Old UI* `ortak/hesap`, `ortak/sheets/SureSheet.tsx`.
Do: (1) verify one test per "Örnekler" row incl. the 20 July case (Y-14) and UETS 5th-day rule; (2) tebligat cannot be saved without "Evraktan kontrol ettim" (Y-15); (3) "Kuralı değiştir" lists all 27 rules; "Tarihi elle gir" needs a reason and wins over the calculation; three values shown side by side with "Güvenli son gün" first;
(4) "Yeniden hesapla" keeps a hand-set date unless confirmed (D-18); (5) start options physical signature / m.21 / m.35 posting / tefhim (D-47); (6) weekly + day-before re-check only raises inbox items (K-177); (7) rules ship `avukatOnayi: hayir` and "Onay bekliyor" (K-312); (8) UETS stores the deemed day and labels cite the right article (E-08);
(9) migrate planners to the single `Plan` type (P2.1) and wire `servis/komut/*`. *Covers* B-10…B-22, B-40, D-18, D-47, E-08, K-156, K-174…K-187.

**P3.3 `kayitlar`.** *Branch* `faz3/kayitlar`. *PLAN* 3.3. *EXISTS* görev/toplantı/not. Add: yazismaKaydet (YÖN default Giden, KİM), ozetKaydet (> 2,000 chars refused), emsalEkle, emsalCikar, hataKaydet (no client data), Denetim kaydı query + screen (resolved conflicts and "vazgeçildi" lines, K-080), Dosya page timeline "Not ekle" / "Yazışma ekle", görev of tür dilekçe → "Dilekçeyi yaz".
*Covers* K-079…K-082, K-162, K-163, D-58, D-59.

**P3.4 `bugun`.** *Branch* `faz3/bugun`. *PLAN* 3.4. Queries only (`selamlama`, `kutucuklar`, `gelenKutusu`, `ajanda`, `bugunSureleri`, `bugunGorevleri`); the ONE inbox with classes "işim" and "veri"; feeds for UYAP/UETS evrak (D-05), bildirilmedi / Drive klasör / sıradaki işi yok (D-07), grid proposals (D-06); "deadline approaching" 3 days before (Y-17). Do not rebuild dropped items (Sorunlar, Gözcü, Kontrol lists, Dikkat).
*Covers* D-05…D-09, E-11, K-157.

**P3.5 `gelir`.** *Branch* `faz3/gelir`. *PLAN* 3.5. Commands per `gelir.md` §3.1–3.7 **plus** the new §3.8/3.9 from P0.4: tahsilatKaydet (never half a pair, D-25; KDV, stopaj, döviz, e-SMM own cells, B-23; payment method kept, D-71), tahsilatDuzenle, tahsilatSil (DURUM Silindi), anlasmaKaydet (KDV/STOPAJ + missing fields kept, D-02; instalments sum to the kuruş), taksitDegistir (never rewrites a paid taksit), izgaraOnerisiUygula, izgaraYerlestir,
anlasmaSil, "Ödendi olarak işaretle", "Kalanı gir", "Hatırlat" (Gmail draft). Year tab created at the first entry of the year or in the last week of December (K-083). GELİR KISALTMASI feeds the Ödeyen list (D-30). Gelir amounts never go to Claude (K-167).
Mali screen: grid with the full column chooser (K-170), Anlaşmalar, year switch (D-29). *Covers* B-23, D-01, D-02, D-25, D-26, D-29, D-30, D-31, D-33, D-71, K-117, K-118, K-164…K-171.

**P3.6 `masraf`.** *Branch* `faz3/masraf`. *PLAN* 3.6. *EXISTS* `masrafKopyayaYaz`, queries. Commands per `masraf.md`: masrafEkle, masrafDuzenle, masrafSil (DURUM Silindi), masrafSilmeyiKaldir, avukataOdendi, masrafIncelendi, **makbuzdanMasraf** (P0.4).
Y-28: cells are the text the lawyer reads (250.000,00; GG.AA.YYYY); more than two decimals refused; unknown column kept; a row never deleted; archived client tabs are history, not parsed. Queries: bakiye, `muvekkilEkstresi` (PDF export is a read), "Dosyası yok" filter, dosya dropdown and bulk "Dosya ata" (K-172), "Defter toplamlarıyla eşit" against MUTABAKAT (B-25), the two balance figures labelled (D-16), Masraf okuma raporu.
**Live write switch (D-2):** every write path checks `ayar("masrafCanliYaz") === true`; default false; proven on a copy through the fake and `gercek` before the owner turns it on. Conversion tool (`donusumAnalizi`, `masrafSekmesiTasi`, …) stays a separate tool, used only to **verify** the already converted 2026 file (counts and MUTABAKAT must agree); it never runs on the live file.
*Covers* B-24, B-25, B-41, D-16, D-27, D-28, D-32, F-01, F-02, K-104…K-116, K-172, K-173.

**P3.7 `belge`.** *Branch* `faz3/belge`. *PLAN* 3.7. *EXISTS* `kagit.ts`, BelgePencere UI. Commands belgeKaydet ("Drive'a kaydet": ONE save function, honest result, "Yalnız uygulamada" + "Yeniden dene" on failure; a same-title file that is not a Google Doc and was not made by this save is refused, never touched, K-315),
belgeGonderildi (UYAP / E-posta / Elden + date; **the program never files on UYAP**), belgeAlanDuzenle, belgeSil (drafts only, never a Drive file).
Drive: bound by id, never by name; ONE folder creator inside "Drive'a kaydet" and the Belgeler tree; new dosya folder name never ends "(undefined)" (D-35a); undo trashes a folder/file only when EMPTY (K-227); listing uses Drive's own times and pages (D-64); read states tam / kısaltıldı / okunamadı with reason (D-35, K-193); a Drive file the program created is replaced only when its revision equals the one read.
Templates: "Şablon ekle / yap / Kaldır" (hide only), "Yeni belge" offers office templates + şablonsuz; drafts without a dosya (K-197). Exports in `src/servis/disaAktar.ts`: PDF, Word, UDF, Google Doküman (a Google Doc or a plain refusal, B-07); a blocked download never says "kaydedildi" (B-06). Letterhead with logo and vekil line (P0.4/G-4).
Editor features and the one document window (P0.4/G-9). *Covers* B-04, B-06, B-07, D-34…D-37, D-36a, D-64, E-09, E-16, K-188…K-202, K-314, K-315.

**P3.8 `gizlilik` + Asistan.** *Branch* `faz3/asistan`. *PLAN* 3.8. *EXISTS* gizlilik, Claude plug. Add `servis/asistan.ts` (builds request, calls plug, returns a **proposal**; no command of its own), the "Okunacak belgeler" picker (folder tree, nothing ticked by default, Tümünü seç / Temizle, filter, running total, other folders, "Geçen seferki seçim" confirmed before the first send of a day, D-39),
coverage line written by code, quote check `alintiDogrula`, unreadable pick stops the job, document fences cannot be forged, drafts split into all blocks (D-38), modes Sor / Rapor / Yaz, Kronoloji, Karşılaştır, Müvekkil özeti (G-7), "Emsal öner" (waits for İçtihat: refused `ictihat_yok`), Rapor saved as the dosya's ÖZET (D-42), Asistan's document pane is the document window (D-41),
model / güç / düşünme reach the call (D-51), usage-limit message with reset time (K-210), Gmail DRAFT for "Müvekkile yaz" with no app wording, **morning summary and 3-day reminder drafts** (G-6), `/eposta`. Privacy: every call through `hazirla`; Gelir amounts, T.C. numbers (never stored, never asked, B-30) and unticked documents never leave; trial line `deneme` is dev-only (document it in the screen).
OCR per D-1. *Covers* B-26…B-34, D-38…D-43, D-51, E-10, E-17, K-167, K-203…K-220, K-228, K-229.

**P3.9 `hukuk`.** *Branch* `faz3/hukuk`. *PLAN* 3.9. *EXISTS* calculators, faiz, gündem, emsal queries, ResmiTablolar UI. Add Resmî tablolar commands (Satır ekle / Düzelt / Güncel işaretle; "Geçmiş"; Resmî Gazete proposal Onayla / Reddet), calculators refuse to compute on sample tables with "Önce resmî değerleri girin" (D-44), AAÜT minimum compared locally (D-45),
holidays 2025–2028 present and "a missing year is told" (D-46), Gündem "Yenile" and "Görev oluştur" with no client names, Faiz with TTK 1530 and a hand-entered rate. İçtihat tab empty until the service exists; Mevzuat out. *Covers* D-44…D-49, E-18, K-013, K-014, K-184…K-186, K-313.

**P3.10 `ayar`.** *Branch* `faz3/ayar`. *PLAN* 3.10. *Needs* P0.4 item 1. Implement everything in the rewritten `docs/spec/ayar.md`: four pages Ben · Büro ve ekip · Asistan · Bağlantı ve durum plus Destek; office-wide settings in AYARLAR (`ayarYaz`, key → JSON), device preferences in `kcd2:` storage (`tercih.ts` EXISTS); team commands with successor; büro profile with optional logo; takvim per büro; Drive yerleri (name, folder, "Drive'da aç", "Değiştir" by id) and "binding another Gelir/Masraf file goes through the bağlantı dosyası" (D-31);
the five settings rows nobody read are built or dropped by a recorded decision (D-50); Bağlantı ve durum shows bound tables, read-fallback state, Masraf okuma raporu, unknown keys ("tanınmayan ayar"), pings; Destek: "Bu sürümde", tanılama, Yayın sonrası denetim (numbers only), Deneme kaydı oluştur / kaldır (one DENEME dosya with one hearing, one süre, one masraf line; removal goes through the normal commands). *Covers* D-50, D-52, D-53, E-20, K-230…K-238, K-284, K-285.

**P3.11 Slice gaps (PLAN 3.11).** *Branch* `faz3/bosluklar`. Do exactly the bullets of PLAN 3.11 that the steps above did not already close; each bullet's "Reason" explains why. Do not rebuild Soorgla, Mevzuat, OCR (unless D-1 changed), İçtihat, or a row delete.
D-03/D-04a **mapping guard**: a test proves every column of every office table is a field or carries "not used, reason", and every field the app writes has a column (both ways). *Exit:* `tam`.

### PHASE 4 — Completeness, devices, polish

**P4.1 Shell and UI rules.** *Branch* `faz4/kabuk`. *Needs* `docs/spec/kabuk.md`, P1.1. Implement §2.12 completely: states, phone layout (375 and tablet 768; nothing cut; kayıt numbers on one line; "Son 12 ay" shows this month, E-03a), keyboard (Esc closes and returns focus; every control reachable; grid is ONE tab stop), global keys, resizable dock/columns remembered per device,
light/dark tokens, `prefers-reduced-motion`, content hidden behind the lock (E-04a), no browser dialogs, no `<form onSubmit>`. Tests: component tests plus journeys at 375/768/1920 px on WebKit and Chromium. *Covers* E-03, E-03a, E-04, E-19, K-241…K-255.

**P4.2 Devices and size.** *Branch* `faz4/cihazlar`. E-01 (four devices on a bench: conflicts, refresh, outage, closing) and E-02 (a 5,000-row office connects, lists stay smooth) on the fake plugs; real second device only at P5.1. D-60 lease, D-67 prefix, D-69 no page globals (`grep -rn "window\.\|globalThis\." src` must show reads only).

**P4.3 Parity proof of the 84 done tickets.** *Branch* `faz4/parite`. For every ticket in §6 marked DONE in 1.0, confirm a 2.0 test exists; add the missing ones. Soorgla-only tickets are VOID (list them in the commit message with the reason).

**P4.4 Scenario parity.** *Branch* `faz4/senaryo`. In the old repo run `git show 05e86c1^:docs/arsiv/YENIDEN-TASARIM-PLANI.md` (80 scenarios §6 and sheet register §23.1). Make a table scenario → test file (planner test, executor test or journey). Anything uncovered is written as a test and fixed. New journeys only where MIMARI §11 lists one.

**P4.5 Completeness audit.** *Branch* `faz4/tamlik`. For Screens 1–9, Shell, Table A (52 actions) and Table B (fields) of `~/Documents/KCD Hukuk 1.0/docs/denetim/EKRAN-GOREVLERI.md` and `TAMLIK.md`: for each row write BUILT (cite file and test), DROPPED (cite K/Q/Y decision) or MISSING.
Output `docs/TAMLIK.md` in 2.0 (an acceptance record, not a task ledger). **Zero MISSING allowed.** A MISSING row becomes a fix in this step. Check that every old action name (the 72 names in `R1-EYLEMLER.md` / `R1-EYLEM-HARITASI.md`) maps to a 2.0 command or a recorded rename
(known renames: `bitenTasi` → `bitenGecir`, `kayitSil` → `dosyaSil`/`muvekkilSil`, `geriGetir` → `kayitGeriGetir`, `sureDuzenle`/`sureSil` → `sureBelirle`/`sureIptal`, `anlasmaPasifYap` → `anlasmaSil`).

**P4.6 Real-connector contract run.** `npm run gercek` (weekly, by hand, 15 min): contract tests and a smoke run on **copies** of the office sheets. Create the script (`araclar/gercek.mjs`) if missing. **OWNER runs it.**

### PHASE 5 — Cutover (owner present)

**P5.1 Second computer, phone, bench (PLAN 4.1b).** Do not fake. A-11 (the WebKit 30-second stall) found or recorded gone; C-4/C-5/C-6 old suites retired only after a new check covers them; E-01/E-02 on real devices; E-03 on a real phone; the Mali four behaviours (D-32) on a copy.

**P5.2 Carry-over (G-5, D-4).** *Needs* `docs/spec/devir.md`. Dry count of values that exist only in the old app's database. If zero, record "no carry-over needed". Otherwise run on copies twice (second run writes nothing); real run only with the owner's yes. "Evi yok" fields are reported with counts, never dropped silently.

**P5.3 Publishable file (PLAN 4.1c, 4.1d).** G-01…G-08: `dist/index.html` and its checksum, capability declaration, "Bu sürümde" note, Turkish user guide (`docs/KULLANIM.md`), rehearsal checklist, rehearsal applied, independent re-check, history scrub only on the owner's yes (Q-82). D-70: a check fails if a tracked file contains a real client name or e-mail.
Version fence (D-56) when a newer publish exists. **The owner publishes. No coding session publishes.**

**P5.4 Rehearse, then live (PLAN 4.2, 4.3).** Rehearse on copies: format run (P2.3; most effects already present), a day of normal use on two devices. Then live: format run on the real files, publish, owner turns on `masrafCanliYaz` (D-2) after one supervised entry on the real ledger that is checked by read-back.

**P5.5 Other hosts (D-7).** Only after the owner picks: Mac/Windows wrapper around the same page, update from GitHub Releases (replaces program only, never login, profile, keys, decision archive), Claude-artifact packaging. Each is its own branch.

**P5.6 Retire 1.0 (PLAN 4.4).** When every other step is ticked: `rm -rf ~/Documents/KCD\ Hukuk\ 1.0`. Its history stays on GitHub.

### Separate project (not in this repository)

Case-law search service over `mrfg/turkish-court-decisions` (Y-09) as an MCP connector; then `src/google/ictihat.ts` and the Hukuk İçtihat tab. Until then İçtihat shows nothing.

---

## 6. Old tickets → steps (what 1.0 finished must still work; DONE in 1.0 = 84, open = 92)

Group B (data loss, money, legal dates, privacy) was almost all DONE in 1.0; 2.0 must reproduce the behaviour. Soorgla-only items are VOID.

| Old tickets | Step | Note |
|---|---|---|
| A-02…A-08, B-03, B-31, D-12, D-56…D-63, D-65, D-67…D-69, E-04a, E-05 | P1.7, P2.2, P4.2 | session, lease, waiting list, identity, lock |
| B-01, B-40, D-61, D-62 | P2.1 | no row "found" in another record; no number reuse |
| B-05, B-38, B-39, D-04, D-10, D-11, D-13…D-15, D-17, D-19 | P2.4 | dosya / müvekkil |
| B-02, B-08, B-09, B-39, D-20…D-24, D-66, E-14, A-15 | P3.1 | duruşma, Takvim |
| B-10…B-14, B-16…B-19, B-21, B-22, D-18, D-47, E-08 | P3.2 | süre rules and tebligat |
| B-20 | P3.8, P3.2 | a quote must contain the value it proves |
| B-23, B-24, B-41, D-01, D-02, D-25, D-26, D-29…D-31, D-33, D-71 | P3.5, P3.6 | money fields |
| B-25, D-16, D-27, D-28, D-32, F-01, F-02 | P3.6 | masraf |
| B-04, B-06, B-07, D-34…D-37, D-36a, D-64, E-09, E-16 | P3.7 | documents and Drive |
| B-26, B-28…B-30, B-32…B-34, D-38…D-43, D-51, E-10, E-17 | P3.8 | privacy and Asistan (B-32 per D-1) |
| D-44…D-46, D-49, E-18 | P3.9 | Hukuk |
| D-50, D-52, D-53, E-20 | P3.10 | settings |
| D-03, D-04a, D-05…D-09, D-54, D-55, D-57, E-11…E-13, E-15, E-19 | P2.7, P3.4, P3.11, P4.1 | mapping guard, Bugün, palette, polish |
| E-01…E-04, E-03a, D-70 | P4.1, P4.2, P5.1 | devices, phone, keyboard |
| G-01…G-08, A-11 | P5.1, P5.3 | publish |
| A-14, B-15, B-27 (Soorgla part), B-35, B-36, B-37, D-48 | VOID (Y-09) | the client-name rule of B-27 stays through `hazirla` |
| C-1…C-6 | done by the 2.0 architecture | proved by `katman.mjs`, P4.5 |
| A-01, A-09, A-10, A-10a, A-12, A-13, S-00 | VOID | belonged to the old repository |

---

## 7. Definition of done for the whole delivery

1. `main` is green: `npm run tam` ≤ 10 minutes; size ≤ 3,670,016 bytes; no external URL; no mock name in `dist/`; no Gmail send tool.
2. `docs/TAMLIK.md` (P4.5) has zero MISSING rows and every DROPPED row cites a decision.
3. Every command of every spec has a planner test per Örnekler row; conflict, retry, undo and partial failure are tested once on the executor.
4. A lawyer can, on the built single page: connect to the sheets, see every screen's data, add and edit every record kind, record a hearing result, set a deadline by hand, record a tahsilat, add a masraf (once D-2 is on), write and save a document to Drive, ask Claude with ticked documents,
   get a Gmail draft, change settings, and undo — each with Kaydedildi only after a matching read-back.
5. The owner has published, run the rehearsal, switched on the live masraf write, and deleted the old folder.

Not verified by the author of this plan: the vitest pass state, the Phase 0b probe results (Sheets revision behaviour, app-db conditional write, quota), the real size of the built page today, and the contents of the 1.0 80-scenario file.
