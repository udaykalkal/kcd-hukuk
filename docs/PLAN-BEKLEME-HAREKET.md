# Plan: waiting and motion (after 2.31)

Asked by the owner on 05.12.2026 (“Yes, plan them”). Part A went out with 2.32; parts B to F are built as 2.33, not yet published
(see “As built” at the end). The ideas come from reading six of the
Kites Motion guides (kitesmotion.com/skills); none of their files, and no library, is added to the project.

## What a lawyer should notice

Quick things do not flicker. Longer waits say what is happening. A save button cannot be pressed twice. A finished
task is seen to be finished. Nothing moves for decoration, and amounts and dates never animate.

## Order

| Release | Part | Size |
|---|---|---|
| 2.32 (with the assistant work already agreed) | A. The assistant's waiting line | small |
| 2.33 “bekleme ve hareket” | B. One waiting rule · C. Save buttons · D. “Yapıldı” · E. Page change · F. Walk-through | medium |
| 2.34 and later | what was planned for 2.33+ (calculator links, legal items, design phases) moves one number | — |

## What is there today (counted in the code of 2.31)

- Two speeds and one curve: `--t-fast` 120 ms, `--t-mid` 220 ms, `--ease` (`gorunum/tokens.css`). Press feedback,
  keyboard focus marks, and “reduce motion” turns movement off.
- Shared waiting pieces are little used: `BekleSatiri` in 2 places, the grey placeholder `YerTutucu` in 1. About 36
  other places print their own “…ıyor…” line.
- Save buttons: about 20 buttons change their word while busy; at least 26 main buttons only turn grey.

## The parts

Each part starts with a failing test.

**A. Assistant waiting line** (`ekranlar/asistan/YanitKartlari.tsx`, `BekleyenYanit`). The step in words (“Belgeler
okunuyor…”, “Model düşünüyor…”, “Yazıyor…”) with a calm pulse; seconds and **Durdur** stay. No pulse under “reduce
motion”. Tests: each step's words; the style rule sits inside `prefers-reduced-motion: no-preference`.

**B. One waiting rule** (`ds/Bekle.tsx`, `ds/YerTutucu.tsx`, then the places that print their own line).
Nothing for the first 0.3 s; once shown, at least 0.4 s; after 2 s the step is named. **Vazgeç** only where something is
being read: a write that was already sent is never offered as cancellable. Tests with a pretend clock; a guard test that
lists the files still printing their own line, so the list can only shrink.

**C. Save buttons** (a new `ds/KaydetDugmesi.tsx`). While saving: “Kaydediliyor…”, same width, cannot be pressed.
Where the window stays open: “Kaydedildi ✓” for about 1.5 s. Where it closes, the existing message is enough (nothing
twice). On failure: no shaking; the reason stands by the button and what was typed stays. The program keeps waiting
for the database's answer before saying saved. Tests: busy, done, failed, and double press sends once.

**D. “Yapıldı”** (`ekranlar/ortak/KayitEylemleri.tsx` and the task circle). A tick draws in 220 ms and the row stays a
moment before it moves; **Geri al** as today. Tests: the finished state; a still tick under “reduce motion”.

**E. Page change** (`ui/app/Kabuk.tsx`). A fade of at most 0.18 s between pages with the browser's own view
transitions, only where the browser has them and motion is not reduced. Not in the paper editor or while dragging in
the calendar. It adds no history entry. **Dropped if** any screen journey becomes unsteady or **Back** misbehaves in
Safari (WebKit already limits address changes, see `ui/app/geri.ts`).

**F. Walk-through.** Every screen, desktop, phone and dark, with these questions: does each movement explain a change?
is it one of the two speeds? can it be interrupted? is there a still version? does a slow connection show the waiting
rule? Findings are listed, then fixed.

## Not planned

Rolling numbers, typewriter text, scroll effects, bouncing springs, animation libraries, shaking fields, and the
“Liquid Glass” add-on of lg.hmr.sh (needs an experimental Chromium; not for Safari or iPhone).

## To watch

- The quick check (`npm run kontrol`) has reached 118 s of its 120 s limit on this computer. Part B starts by looking
  at that, before adding tests.
- Done means: `npm run tam` exits 0, the screens were looked at, and nothing is published without the owner's word.

## As built (2.33, 05.12.2026)

The counts under “What is there today” are those of 2.31, before this work. Where the build differs from the plan above:

- **B.** 33 waiting lines use `Bekle` / `BekleSatiri`; 12 files still print their own line and are listed in
  `ds/bekleKurali.test.ts` (a moving count, a warning to be read at once, a line inside a sentence). **Vazgeç** is only
  on the Drive document list, the one place that already had something to give up.
- **C.** The reason for a failed save stays in the program's one notice (MIMARI §3, one renderer), not beside the button:
  nothing twice. What was typed stays. “Kaydedildi ✓” is on the one form that stays open after saving (a row of an
  official table). The small “Kaydet” buttons inside a row or card and the document forms were left as they were.
- **D.** The write is sent 0.35 s after the press, so the drawn tick is seen before the row moves.
- **E.** Not the browser's view transitions: those lay a picture of the old page over the new one, which would catch
  clicks and race the scroll that “Back” restores. A plain fade of the opacity (0.18 s) does the same explaining.
- **F.** Walked in the made-up build with Chromium: main pages at 1280 px and 390 px, the waiting states on a pretend
  slow line also in dark. Found and fixed: the old turning ring widened the save button; six movements had their own
  timing (now `--t-fast` / `--t-mid`, guarded by `gorunum/hareket.test.ts`).
- The quick check's time was looked at: a threaded test pool was not faster (119 s), so nothing was changed.

