import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { emsalSor } from "./emsalIstek";

describe("16-U-11: the precedent calls ask for the structured form", () => {
  it("every request of the emsal work carries the job emsal and kip yapili", async () => {
    const t = sahteOturum({ model: { sample: async () => ({ text: "{}", model: "sahte" }) } });
    await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
    await t.oturum.baglan();
    await t.oturum.kisiSec("ayse@example.test", "gizli1");
    const istekler: { is?: string; kip?: string }[] = [];
    const oturum = { al: t.oturum.al, belgeMetni: t.oturum.belgeMetni, modelSor: async (g: Parameters<typeof t.oturum.modelSor>[0], akis?: Parameters<typeof t.oturum.modelSor>[1]) => (istekler.push(g as { is?: string; kip?: string }), t.oturum.modelSor(g, akis)) };
    await emsalSor(oturum, { soru: "Hukuki soruları çıkar." }, "2026-11-26");
    expect(istekler).toHaveLength(1);
    expect(istekler[0]?.is).toBe("emsal");
    expect(istekler[0]?.kip).toBe("yapili");
  });
});
