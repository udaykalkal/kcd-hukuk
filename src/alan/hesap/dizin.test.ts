import { describe, expect, it } from "vitest";
import { DENEME, okumaYap } from "./deneme";
import { HESAP_MODULLERI, hesapModulu } from "./dizin";
import type { Girdi } from "./modul";

const g = (alanlar: Record<string, string>, listeler: Record<string, string[][]> = {}): Girdi => ({ alanlar, listeler });
const BUGUN = "2026-11-23";

describe("the calculators of Usul ve genel and İcra ve iflas as forms", () => {
  it("lists fifteen calculators in the two groups, each with fields, once", () => {
    expect(HESAP_MODULLERI).toHaveLength(15);
    expect(new Set(HESAP_MODULLERI.map((m) => m.id)).size).toBe(15);
    expect(new Set(HESAP_MODULLERI.map((m) => m.grup))).toEqual(new Set(["Usul ve genel", "İcra ve iflas"]));
    for (const m of HESAP_MODULLERI) expect(m.alanlar.length).toBeGreaterThan(0);
  });

  it("an empty form never breaks: it waits, or names the table that is not entered", () => {
    for (const okuma of [DENEME, okumaYap()]) {
      for (const m of HESAP_MODULLERI) {
        const bos: Record<string, string> = {};
        for (const a of m.alanlar) if (a.varsayilan !== undefined) bos[a.ad] = a.varsayilan;
        const r = m.hesapla(g(bos), okuma, BUGUN);
        expect(r.ok, m.id).toBe(false);
      }
    }
  });

  it("an unreadable cell is named plainly", () => {
    const m = hesapModulu("harc");
    expect(m?.hesapla(g({ tur: "karar", deger: "abc" }), DENEME, BUGUN)).toEqual({ ok: false, metin: "Dava değerini yazın, örnek 250.000,00" });
  });

  it("harç: the form's strings give the same figure as the function (6.831,00 TL on 100.000 TL)", () => {
    const r = hesapModulu("harc")?.hesapla(g({ tur: "karar", deger: "100.000" }), DENEME, BUGUN);
    expect(r?.ok && r.cikti.buyuk).toBe("6.831,00 TL");
  });

  it("icra dosya: the form reads its list of collections and the stage", () => {
    const m = hesapModulu("icra-dosya");
    const alanlar = { ana: "100.000", tur: "yasal", faizBas: "2026-01-01", takip: "2026-04-01", hesap: "2026-07-01", masraf: "1.000", vekalet: "15.000", evre: "satis" };
    const a = m?.hesapla(g(alanlar), DENEME, BUGUN);
    const b = m?.hesapla(g(alanlar, { tahsilat: [["2026-05-01", "30.000", "sonra"]] }), DENEME, BUGUN);
    expect(a?.ok && b?.ok && a.cikti.buyuk !== b.cikti.buyuk).toBe(true);
    expect(b?.ok && b.cikti.ikinci).toBe("30.000,00 TL");
    expect(m?.hesapla(g(alanlar, { tahsilat: [["2026-05-01", "", "sonra"]] }), DENEME, BUGUN)).toEqual({ ok: false, metin: "Her tahsilatın tarihini ve tutarını yazın." });
    expect(m?.hesapla(g(alanlar, { tahsilat: [["2026-05-01", "abc", "sonra"]] }), DENEME, BUGUN)).toEqual({ ok: false, metin: "Tahsilat tutarını yazın, örnek 250.000,00" });
  });

  it("hesap günü left blank is today", () => {
    const m = hesapModulu("icra-dosya");
    const r = m?.hesapla(g({ ana: "1.000", tur: "yasal", faizBas: "2026-01-01", takip: "2026-02-01", evre: "once" }), DENEME, BUGUN);
    expect(r?.ok && r.cikti.satirlar.map((s) => s.metin).join(" ")).toContain("23.11.2026");
  });

  it("vekâlet: a place in the series without the total is asked for", () => {
    const m = hesapModulu("vekalet");
    expect(m?.hesapla(g({ is: "nispi", yer: "Asliye hukuk mahkemesi", kabul: "100.000", seriSira: "2" }), DENEME, BUGUN)).toMatchObject({ ok: false });
  });
});
