import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/** Words that describe the program, not the case. A lawyer must never read them on a screen. */
const YASAKLI = [/bu okumada/i, /yazma kapalı/i, /hücre yazmaz/i, /iskelet/i, /codex/i, /PIN sorulmaz/i];

/** Files that may still carry a banned phrase, each with the reason. Remove the entry when the text is changed. */
const IZIN: Record<string, string> = {};

/**
 * "satır" is a sheet word: a lawyer's records are tahsilat, masraf, dosya, kayıt. Where a screen is for the yönetici's own import /
 * file tools, or "row" is a row of a list on the screen, the file is listed with the reason.
 */
const SATIR_IZIN: Record<string, string> = {
  "src/ui/ekranlar/baglan/": "yönetici-only import and Yazım tools: they work on the office file's rows",
  "src/ui/ekranlar/ayarlar/VeriKaynagi.tsx": "Ayarlar › Veri ve bakım (yönetici): the rows per table of the database",
  "src/ui/ekranlar/hukuk/ResmiTablolar": "Resmî tablolar (yönetici): the rows of an official table are its own entries",
  "src/ui/ekranlar/ayarlar/SatirYuksekligiKarti.tsx": "list row height: a row of a list on the screen, not of a sheet",
  "src/ui/ekranlar/dosya/DosyaListesi.tsx": "the Satır / Kart view switch: a row of a list on the screen",
  "src/ui/ekranlar/ayarlar/BuroProfiliKarti.tsx": "the vekil line of the letterhead: a line of text",
};
const SATIR = /satır/i;

function dosyalar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol);
    return /\.(ts|tsx)$/.test(ad) && !/\.test\.tsx?$/.test(ad) ? [yol] : [];
  });
}

describe("words on screen", () => {
  it("no user-visible source text talks about the program itself", () => {
    const kok = process.cwd();
    const bulunan: string[] = [];
    for (const yol of [...dosyalar(join(kok, "src/ui")), join(kok, "src/cekirdek/hata.ts")]) {
      const goreli = relative(kok, yol);
      if (IZIN[goreli]) continue;
      readFileSync(yol, "utf8").split("\n").forEach((satir, i) => {
        if (YASAKLI.some((r) => r.test(satir))) bulunan.push(`${goreli}:${i + 1}`);
      });
    }
    expect(bulunan).toEqual([]);
  });

  it("no lawyer-facing text says \"satır\" for a record of the office", () => {
    const kok = process.cwd();
    const bulunan: string[] = [];
    for (const yol of [...dosyalar(join(kok, "src/ui")), join(kok, "src/cekirdek/hata.ts"), join(kok, "src/alan/bugun/sorgular.ts")]) {
      const goreli = relative(kok, yol);
      if (IZIN[goreli] || Object.keys(SATIR_IZIN).some((o) => goreli.startsWith(o))) continue;
      readFileSync(yol, "utf8").split("\n").forEach((satir, i) => {
        if (SATIR.test(satir) && !/^\s*(\/\/|\*|\/\*)/.test(satir)) bulunan.push(`${goreli}:${i + 1}`);
      });
    }
    expect(bulunan).toEqual([]);
  });
});

import { isoTarihleriYaz } from "./ds";

describe("dates on screen", () => {
  it("a stored day inside a sentence is written 03.12.2026, never 2026-12-03", () => {
    expect(isoTarihleriYaz("Son tarih 2026-12-03")).toBe("Son tarih 03.12.2026");
    expect(isoTarihleriYaz("Son gün 03.12.2026")).toBe("Son gün 03.12.2026");
  });
});
