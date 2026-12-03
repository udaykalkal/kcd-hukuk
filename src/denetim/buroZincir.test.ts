import { describe, expect, it } from "vitest";
import { tamam } from "../cekirdek/yanit";
import type { ModelIstegi } from "../oturum/oturum";
import { ikiAdimliBelgeYaz, planVeOlgulariDogrula } from "../servis/dilekceZinciri";

const belge = (id: string, ad: string, metin: string) => ({ id, ad, metin, isaretli: true as const });
const PLAN = "@@PLAN\n@@BELGE_TURU: Alacak dilekçesi\n@@MUHATAP: Mahkeme\n@@TARAF_ROLU: Davacı\n@@BOLUMLER: A\n@@KORUYUCU_KAYITLAR: x\n@@SEKIL_SARTLARI: yok";
const OLGU = (tarih: string, olgu: string, kaynak: string) => `@@OLGU\n@@TARIH: ${tarih}\n@@OLGU: ${olgu}\n@@KAYNAK: ${kaynak}\n@@KARSI_IDDIA: hayır`;

describe("buro denetimi: iki adımlı belge", () => {
  it("R-7a: a fact's own TARIH and KAYNAK fields that no supplied document holds are not passed on as verified", () => {
    const fatura = belge("b1", "Fatura-17.pdf", "Fatura 17: bedel 10.000,00 TL, vade 15.01.2024.");
    const { olgular } = planVeOlgulariDogrula(`${PLAN}\n${OLGU("28.02.2024", "Fatura bedeli 10.000,00 TL ödenmedi", "Missing.pdf")}`, { belgeler: [fatura], soru: "Alacak dilekçesi yaz", bugun: "2026-12-03" });
    expect(olgular).toHaveLength(1);
    // today the 28.02.2024 date and the nonexistent Missing.pdf travel unchanged under "Doğrulanmış olgular"
    expect(olgular[0]?.tarih).not.toBe("28.02.2024");
    expect(olgular[0]?.kaynak).not.toBe("Missing.pdf");
  });

  it("R-7b: the document a fact cites is passed to step 2 even when it is not one of the two heaviest by file name", async () => {
    const sozlesme = belge("b1", "Sözleşme.pdf", "Genel şartlar.");
    const ihtar = belge("b2", "İhtar.pdf", "İhtarname metni.");
    const fatura = belge("b3", "Fatura-17.pdf", "Fatura 17: bedel 10.000,00 TL, vade 15.01.2024.");
    const istekler: ModelIstegi[] = [];
    const oturum = {
      modelSor: async (i: ModelIstegi) => {
        istekler.push(i);
        return tamam({ metin: istekler.length === 1 ? `${PLAN}\n${OLGU("15.01.2024", "Fatura 17 vadesi geldi", "Fatura-17.pdf")}` : "taslak", model: "sahte", iz: "iz" });
      },
    };
    await ikiAdimliBelgeYaz(oturum as never, { soru: "Alacak dilekçesi yaz", belgeler: [sozlesme, ihtar, fatura] } as never, "2026-12-03");
    expect(istekler).toHaveLength(2);
    expect(istekler[1]?.belgeler.map((b) => b.ad)).toContain("Fatura-17.pdf");
  });
});
