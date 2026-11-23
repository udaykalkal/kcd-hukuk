# Kabuk — shell, states, keyboard and the lock

Product spec, task 4.1. Code home: `ui/app/` and `ui/ds/`. No planner. Every sentence below is one check.

Architecture: `docs/MIMARI.md` §1, §8, §11 (wins). Decisions: Y-09, Y-27, D-1, D-6, D-7. Routes: `ui/app/rota.ts`.

## 1. Purpose

The shell is the same page on every host (D-7: the local page is the host this delivery builds). It draws the rail, the chip, the command palette, the Yeni menu, the lock layer, and the connection panel. Screens supply their own lists. The shell never writes a cell.

## 2. States

Each sentence is true for every list, grid and form.

1. Not connected: the grid shows the sheet headings and no data row; every counter is "—"; the chip says "Bağlı değil"; Yeni and every save control are disabled with "Önce tablolara bağlanın".
2. Opening without Google shows nothing of the records. There is no stored copy of a row on screen.
3. While a table is still arriving, that table's grid stays blank and its own line says "okunuyor". A failed table stays blank with "Yeniden dene".
4. Empty and filtered-empty are different. Empty offers the one next action. Filtered-empty says "Bu filtreyle kayıt yok".
5. Loading uses a skeleton. A Drive or Claude read says "okunuyor" in words.
6. An error is an inline box with the plain reason and one "Yeniden dene". The page never calls `alert`, `confirm` or `prompt`.
7. A save the screen shows is Kaydediliyor, then Kaydedildi only after a matching read-back, or Kaydedilmedi with the reason. Bekliyor, çakışma and kısmen use those words.
8. A conflict says "Tabloda az önce değiştirilmiş: <değer>" and offers "Benimkini yaz" and "Tablodaki kalsın". Nothing is written until the lawyer chooses.
9. A field another device changed shows "<kısa ad> <saat>'te değiştirdi".
10. An unwritten edit shows "Bekliyor". The chip can turn amber with the count and a plain reason.
11. A partial write across files says "kısmen yazıldı" and offers "Devam et" and "Vazgeç" as one group.
12. A passive row shows a "pasif" chip and "Geri getir". The shell does not delete it.
13. Undo is a toast "Geri al" that runs the inverse plan. A typed-word confirm is only for a dangerous action.

## 3. Phone

1. Under 720 px the rail becomes a bottom bar and the lists become cards.
2. At 375 px and at 768 px nothing is clipped, and a kayıt no stays on one line.
3. A control's touch target is at least 44 px.
4. The page does not scroll sideways from 375 px to 1920 px.

## 4. Keyboard

1. Every control can be reached by Tab.
2. A grid is one tab stop. Arrows move inside it. Enter edits. Esc cancels the edit.
3. Esc closes the topmost layer and returns focus to the control that opened it.
4. Global keys, and only when the lawyer is not typing, not locked, and no layer is open: `g` then `b` `d` `t` `l` `m` `h` `a` go to Bugün, Dosyalar, Takvim, Belgeler, Mali, Hukuk, Asistan; `n` opens Yeni; `/` focuses search; `?` opens shortcuts; ⌘K or Ctrl+K opens the palette.
5. The palette and Yeni are available on every screen. `/takvim`, `/eposta` and `/süre` open those forms.

## 5. Routes

Hash routes are `bugun`, `dosyalar`, `takvim`, `belgeler`, `mali`, `hukuk`, `asistan`, `ayarlar`. A dosya or müvekkil is app state on `dosyalar`, not a second host. The document window is a state of Belgeler or the dock, not a route.

## 6. Dock and panes

1. The Dosya dock and a resizable column remember their sizes on this computer (`kcd2:`), per device.
2. A refresh does not restore a chat or an unsaved petition (MIMARI §8). It may restore the waiting list.

## 7. Tokens

1. Light, dark, and the system theme are the only themes.
2. `prefers-reduced-motion` turns motion off.
3. Text contrast meets 4.5:1. Focus is visible.

## 8. Forbidden

1. No `<form onSubmit>`. A button's click, or Enter in the field, submits.
2. No `window.open`, no download that the page starts by itself, no external request from the published page (MIMARI §11).
3. Clipboard writes happen inside the click that asked for them.

## 9. Connection and lock

1. The chip shows "Bağlı değil", "okunuyor", or the bound state. "Tablolara bağlan", "Yenile" and "Bağlantıyı kes" are the three actions.
2. "Bağlantıyı kes" with a waiting list opens the end-of-session dialog. The next open offers the waiting list again.
3. The lock layer hides the records. PIN unlocks the layer. PIN is not the login (Y-27).
4. There is no Soorgla control (Y-09). There is no "Bu kopyayı etkin yap" control (D-6). Dictation is not a control (D-1).

## 10. Açık sorular

- **KB-1** The exact pixel of the bottom bar at 719 vs 720 is settled by the design-system gallery in P1.1. The sentences in §3 stay the check.

## 11. Codes used

The shell displays codes from `src/cekirdek/hata.ts`. It adds none.
