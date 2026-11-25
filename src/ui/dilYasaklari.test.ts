import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/** Words that describe the program, not the case. A lawyer must never read them on a screen. */
const YASAKLI = [/bu okumada/i, /yazma kapalı/i, /hücre yazmaz/i, /iskelet/i, /codex/i];

/** Files that may still carry a banned phrase, each with the reason. Remove the entry when the text is changed. */
const IZIN: Record<string, string> = {
  "src/ui/app/Giris.tsx": "obsolete e-posta/şifre gate of the fake build only (owner: do not touch); never shown in the live office",
  "src/ui/ekranlar/dosya/Dosya.tsx": "Geçmiş tab text: after-merge wiring of the Dosya page helper",
  "src/ui/ekranlar/dosya/SureBlok.tsx": "süre block disabled-reason: after-merge wiring of the Dosya page helper",
  "src/ui/ekranlar/mali/MaliSayfa.tsx": "Masraf empty state: after-merge wiring of the Mali helper",
};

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
});
