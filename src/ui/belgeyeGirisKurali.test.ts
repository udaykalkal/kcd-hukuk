import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function kaynaklar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return kaynaklar(yol);
    return /\.(ts|tsx)$/.test(ad) && !/\.test\.tsx?$/.test(ad) ? [yol] : [];
  });
}
const kim = (desen: RegExp): string[] => kaynaklar("src/ui").filter((y) => desen.test(readFileSync(y, "utf8"))).sort();

/**
 * 16-U-08, the rule for all rooms (the conversation page, the file's panel, the document window's Asistan tab): no text of a model
 * enters a draft except through "Taslağa uygula" (a selection or paragraph with its before / after) or "Belge olarak aç", and the
 * second one runs the program's check first. A new door fails here and has to be named and justified.
 */
describe("no model text enters a draft except by Uygula or Belge olarak aç", () => {
  it("only the Asistan's answer card opens a draft from an answer; the three pages only hand it a function that makes the draft", () => {
    expect(kim(/\bonBelgeAc\s*\(/)).toEqual(["src/ui/ekranlar/asistan/AsistanKonusma.tsx"]);
    const kart = readFileSync("src/ui/ekranlar/asistan/AsistanKonusma.tsx", "utf8");
    // the draft is made from the clean text (the lawyer's checks split off) of the check that ran with the question as a source
    expect(kart).toMatch(/belgeAcHazirla\(m\.metin, ?burada\)|belgeAcHazirla\(m\.metin,burada\)/);
    expect(kart).toMatch(/onBelgeAc\(burada\.baslik, ?hazir\.metin\)/);
  });
  it("a draft is made from text by taslakMetinden only in the known places (the programs' own reports, the empty new paper, the bridge of Belge olarak aç)", () => {
    expect(kim(/\btaslakMetinden\s*\(/)).toEqual([
      "src/ui/ekranlar/asistan/AsistanSayfa.tsx", // bridge of Belge olarak aç
      "src/ui/ekranlar/belge/BelgeYanIcerik.tsx", // bridge of Belge olarak aç (moved out of BelgePencere.tsx by the 2.18 split)
      "src/ui/ekranlar/belge/DosyaIncelemesi.tsx", // the program's own comparison report, no model
      "src/ui/ekranlar/belge/taslakDurum.ts", // its definition
      "src/ui/ekranlar/dosya/Dosya.tsx", // bridge of Belge olarak aç, and the empty new paper
      "src/ui/ekranlar/hukuk/HesapRaporu.tsx", // the calculation report, no model
    ]);
  });
  it("an answer is written into an open paper only by the Taslağa uygula button of the answer card", () => {
    expect(kim(/\btaslak\??\.uygula\s*\(/)).toEqual(["src/ui/ekranlar/asistan/AsistanKonusma.tsx"]);
  });
});
