import { describe, expect, it } from "vitest";
// @ts-expect-error: the relay's own check, plain JavaScript without types
import { acikNumara } from "./numaraDenetimi.mjs";
import { hazirla, ISLER } from "../../src/gizlilik/hazirla";

/** The relay's second check must never refuse what the page prepared (publish 1.1). All numbers made up. */
describe("page and relay agree", () => {
  it.each([...ISLER])("%s: a prepared question passes the relay's check", (is) => {
    const metin = "Tel 5000000001, 212 000 00 01, TC 10000000146, 100 000 001 46, 10000000146, Vergi No: 2140520827, esas 2024/123456, 1.250.000,00 TL";
    const s = hazirla({ is, soru: metin, belgeler: [{ id: "1aB2120000001xYz", ad: "Ek 0500 000 00 01", metin, isaretli: true }], acikBelge: { ad: "Açık", metin }, sablon: { ad: "Şablon", metin }, talimat: metin, dosya: { kayitNo: "D-0001", konu: metin }, gizlenecekTutarlar: [], simdi: "28.11.2026 10:00", kim: "AY" });
    if (!s.ok) throw new Error(s.kod);
    expect(acikNumara(String(s.deger.govde.istem))).toBeNull();
  });
});

import { MaskeTablosu } from "../../src/gizlilik/maske";
import ornekler from "../../araclar/ornekler/numaralar.json";
describe("page mask and relay agree on the shared samples", () => {
  it.each(ornekler.ornekler.map((o) => [o.ad, o] as const))("%s: masked text is never refused", (_ad, o) => {
    expect(acikNumara(new MaskeTablosu().maskele(o.metin))).toBeNull();
  });
});
