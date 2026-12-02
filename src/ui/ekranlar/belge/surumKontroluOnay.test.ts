import { describe, expect, it } from "vitest";
import { baglam } from "../../../alan/dosya/sahteDepo";
import { onayliKontrolKurallari } from "../../../alan/hukuk/sorguOnay";
import { surumleriKontrolEt } from "./surumKontrolu";

const YES = { kim: "AY", zaman: "2026-12-03T10:00:00.000Z" };
const METIN = "6100 sayılı TBK m. 117 uyarınca temerrüt doğdu.";

describe("20-UA-03 a rewritten version is checked with the confirmed rows", () => {
  it("with no confirmation the result is today's; with a confirmed row the note no longer waits for a lawyer", () => {
    const bugun = surumleriKontrolEt([METIN], [METIN]);
    const bos = surumleriKontrolEt([METIN], [METIN], undefined, onayliKontrolKurallari(baglam({}).depo));
    expect(bos).toEqual(bugun);
    const onayli = onayliKontrolKurallari(baglam({ ayar: [{ anahtar: "hukukiSatirOnayi", deger: JSON.stringify({ A1: YES }) }] }).depo);
    const sonra = surumleriKontrolEt([METIN], [METIN], undefined, onayli);
    expect(sonra.kalan[0]?.sakin.join(" ")).not.toBe(bugun.kalan[0]?.sakin.join(" "));
  });
});
