import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A waiting line follows the one waiting rule (`Bekle.tsx`). These screens still print their own line, each for a reason
 * (a count that moves, a warning that must be read at once, an answer that shows its seconds, a line inside a sentence).
 * The list may only shrink: a new screen uses `Bekle`, and a screen that stops printing its own line leaves the list.
 */
const KENDI_SATIRI: Record<string, number> = {
  "app/EkranKilidi.tsx": 1,
  "ekranlar/asistan/YanitKartlari.tsx": 1,
  "ekranlar/ayarlar/GeriYuklePenceresi.tsx": 1,
  "ekranlar/ayarlar/ModelSecici.tsx": 1,
  "ekranlar/ayarlar/TakvimDegistirPenceresi.tsx": 1,
  "ekranlar/belge/EmsalleGuclendir.tsx": 2,
  "ekranlar/belge/KorunanBelge.tsx": 1,
  "ekranlar/belge/SecimAgent.tsx": 1,
  "ekranlar/dosya/DosyaBirlestir.tsx": 1,
  "ekranlar/dosya/KlasoruSimdiAc.tsx": 1,
  "ekranlar/hukuk/IctihatArama.tsx": 1,
  "ekranlar/hukuk/Uyap.tsx": 1,
};

const dosyalar = (kok: string): string[] => readdirSync(kok).flatMap((ad) => {
  const yol = join(kok, ad);
  return statSync(yol).isDirectory() ? dosyalar(yol) : yol.endsWith(".tsx") && !yol.endsWith(".test.tsx") ? [yol] : [];
});
const KENDI = /<(?:p|span)\b[^\n]*?[ıiuü]yor…[^\n]*?<\/(?:p|span)>/g;

describe("the one waiting rule", () => {
  it("only the listed screens print a waiting line of their own", () => {
    const bulunan: Record<string, number> = {};
    for (const yol of dosyalar("src/ui")) {
      if (yol.endsWith("ds/Bekle.tsx")) continue;
      const n = readFileSync(yol, "utf8").split("\n").filter((s) => s.match(KENDI)).length;
      if (n) bulunan[yol.replace("src/ui/", "")] = n;
    }
    expect(bulunan).toEqual(KENDI_SATIRI);
  });
});
