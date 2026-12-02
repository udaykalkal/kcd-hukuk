import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { herHesap } from "../alan/hesap/herHesap";
import { ALTIN_KLASOR, altinOku, altinYolu, eskiYolSonucu, json, yeniYolSonucu } from "./sahteHesapAltin";

/**
 * 20-K-03, the safety net: for each of the 74 calculators one fixed input and today's FULL printed result, read with the
 * made-up tables the old way (what the screens did before every read went through `tabloDegeri`). The files are in
 * `src/alan/hesap/altin/<id>.json`. `HESAP_ALTIN_YAZ=1 npx vitest run src/servis/hesapAltin.test.ts` writes them from the OLD way;
 * a normal run compares. A golden file is changed only by a task that says a printed figure changes.
 */
describe("20-K-03: golden files of all 74 calculators (today's printed results)", () => {
  if (process.env.HESAP_ALTIN_YAZ === "1") {
    it("writes the golden files", () => {
      mkdirSync(ALTIN_KLASOR, { recursive: true });
      herHesap((h) => writeFileSync(altinYolu(h.id), `${JSON.stringify({ id: h.id, ...(eskiYolSonucu(h) as object) }, null, 2)}\n`));
    });
  }

  it("every one of the 74 has a golden file", () => {
    herHesap((h) => expect(existsSync(altinYolu(h.id)), `${h.id}.json`).toBe(true));
  });

  it("no golden is a refusal that waits for typing: every fixture reaches a figure", () => {
    herHesap((h) => {
      const g = altinOku(h.id) as { sonuc: { ok: boolean; metin?: string; bekle?: boolean } };
      expect(g.sonuc.ok, `${h.id}: ${g.sonuc.metin ?? ""}`).toBe(true);
    });
  });

  it("the old way, read again, equals every golden file (the files are today's behaviour)", () => {
    herHesap((h) => expect(json({ id: h.id, ...(eskiYolSonucu(h) as object) }), h.id).toEqual(altinOku(h.id)));
  });

  it("the new way (all table reads through tabloDegeri) equals every golden file, to the byte", () => {
    herHesap((h) => expect(json({ id: h.id, ...(yeniYolSonucu(h) as object) }), h.id).toEqual(altinOku(h.id)));
  });
});
