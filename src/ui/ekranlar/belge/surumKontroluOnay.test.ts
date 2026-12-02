import { describe, expect, it } from "vitest";
import { onayliKontrolKurallari } from "../../../alan/hukuk/sorguOnay";
import { EVET as YES, onayDeposu } from "../asistan/onayTest";
import { surumleriKontrolEt } from "./surumKontrolu";

const METIN = "6100 sayılı TBK m. 117 uyarınca temerrüt doğdu.";

describe("20-UA-03 a rewritten version is checked with the confirmed rows", () => {
  it("with no confirmation the result is today's; with a confirmed row the note no longer waits for a lawyer", () => {
    const bugun = surumleriKontrolEt([METIN], [METIN]);
    const bos = surumleriKontrolEt([METIN], [METIN], undefined, onayliKontrolKurallari(onayDeposu()));
    expect(bos).toEqual(bugun);
    const onayli = onayliKontrolKurallari(onayDeposu({ A1: YES }));
    const sonra = surumleriKontrolEt([METIN], [METIN], undefined, onayli);
    expect(sonra.kalan[0]?.sakin.join(" ")).not.toBe(bugun.kalan[0]?.sakin.join(" "));
  });
});
