import { describe, expect, it } from "vitest";
import type { BelgeKaynagi } from "../google/aktarici";
import { isaretciSec } from "../oturum/isaretci";
import { sahteOturum } from "../oturum/sahteOturum";
import { asistanIste, BELGE_AZAMI } from "./asistanIste";

const BUGUN = "2026-11-23";
const METIN: Record<string, string> = {
  b1: "Bilirkişi raporuna göre davacının alacağı hesaplanmıştır.",
  b2: "Tanık beyanı: davacı fazla mesai yapmıştır.",
  s1: "SAYIN MAHKEMEYE\nDAVACI: [ad]\nAÇIKLAMALAR\n1. [açıklama]\nSONUÇ VE İSTEM",
};

function kaynak(okunamayan: string[] = []): BelgeKaynagi & { okunan: string[] } {
  const okunan: string[] = [];
  return {
    okunan,
    kokler: async () => ({ ok: true, deger: [] }),
    liste: async () => ({ ok: false, kod: "klasor_yok" }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => {
      okunan.push(id);
      return okunamayan.includes(id) ? { ok: false, kod: "belge_metinsiz" } : { ok: true, deger: { id, ad: id, metin: METIN[id] ?? "", kisaltildi: id === "b2" } };
    },
  };
}

async function kur(k: BelgeKaynagi) {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (istem: string) => (istemler.push(istem), { text: "Taslak metin", model: "sahte" }) }, belgeler: k });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
  await t.oturum.ac();
  return { oturum: t.oturum, istemler };
}

describe("one Asistan request, from the lawyer's picks to the answer", () => {
  it("a dilekçe with a template: the dosya's fields, the ticked documents and the template all reach the model through the gate", async () => {
    const k = kaynak();
    const { oturum, istemler } = await kur(k);
    const s = await asistanIste(oturum, { is: "yaz", soru: "Cevap dilekçesi yaz.", dosya: "D-0001", belgeler: [{ id: "b1", ad: "Bilirkişi raporu.pdf" }, { id: "b2", ad: "Tanık beyanı.udf" }], sablon: { id: "s1", ad: "Cevap dilekçesi şablonu" } }, BUGUN);
    expect(s).toMatchObject({ durum: "yanit", metin: "Taslak metin", model: "sahte", okunan: [{ id: "b1", kisaltildi: false }, { id: "b2", kisaltildi: true }] });
    expect(k.okunan.sort()).toEqual(["b1", "b2", "s1"]);
    const istem = istemler[0] ?? "";
    expect(istem).toContain("Belge taslağı yaz");
    expect(istem).toContain("Şablonun düzenine sadık kal");
    expect(istem).toContain("Bilirkişi raporuna göre");
    expect(istem).toContain("Tanık beyanı: davacı fazla mesai");
    expect(istem).toContain("SONUÇ VE İSTEM");
    expect(istem).toContain("D-0001");
    // 16-K1-04: the drafting mode words it "yalnız verilen belgelerden, açık belgeden ve dosya bilgilerinden" (replaces "yalnız sana verilen belgelerden")
    expect(istem).toContain("yalnız verilen belgelerden, açık belgeden ve dosya bilgilerinden al");
    if (s.durum === "yanit") expect(s.kapsam).toContain("Okunan: 2 belge");
  });

  it("a ticked document or the template that cannot be read stops the job: nothing is sent", async () => {
    const { oturum, istemler } = await kur(kaynak(["b2"]));
    const s = await asistanIste(oturum, { is: "yaz", soru: "Yaz.", belgeler: [{ id: "b1", ad: "A" }, { id: "b2", ad: "Taranmış.pdf" }] }, BUGUN);
    expect(s).toEqual({ durum: "okunamadi", okunamayan: [{ id: "b2", ad: "Taranmış.pdf", kod: "belge_metinsiz" }] });
    expect(istemler).toHaveLength(0);
    const t = await kur(kaynak(["s1"]));
    expect((await asistanIste(t.oturum, { is: "yaz", soru: "Yaz.", belgeler: [], sablon: { id: "s1", ad: "Şablon" } }, BUGUN)).durum).toBe("okunamadi");
    expect(t.istemler).toHaveLength(0);
  });

  it("a plain question needs no document; an empty one or too many documents is refused before anything is read", async () => {
    const k = kaynak();
    const { oturum, istemler } = await kur(k);
    expect((await asistanIste(oturum, { is: "cevap", soru: "Zamanaşımı kaç yıl?", belgeler: [] }, BUGUN)).durum).toBe("yanit");
    expect(istemler[0]).toContain("Sana belge verilmedi");
    expect(await asistanIste(oturum, { is: "cevap", soru: "  ", belgeler: [] }, BUGUN)).toEqual({ durum: "red", kod: "soru_bos" });
    const cok = Array.from({ length: BELGE_AZAMI + 1 }, (_, i) => ({ id: `x${i}`, ad: `x${i}` }));
    expect(await asistanIste(oturum, { is: "cevap", soru: "Soru", belgeler: cok }, BUGUN)).toEqual({ durum: "red", kod: "belge_cok", p: { azami: String(BELGE_AZAMI) } });
    expect(k.okunan).toEqual([]);
  });

  it("refuses incomplete comparison sources before sending anything",async()=>{const {oturum,istemler}=await kur(kaynak());const r=await asistanIste(oturum,{is:"rapor",rapor:"Karşılaştır",soru:"İki sürümü incele",belgeler:[{id:"b1",ad:"Eski"},{id:"b2",ad:"Yeni"}]},BUGUN); expect(r).toMatchObject({durum:"red",kod:"kapsam_eksik"});expect(istemler).toHaveLength(0);});
  it("no model on the host is said plainly", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test", belgeler: kaynak() });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    await t.oturum.ac();
    expect(await asistanIste(t.oturum, { is: "cevap", soru: "Soru", belgeler: [] }, BUGUN)).toEqual({ durum: "red", kod: "anahtar_yok" });
  });

  it("extra sources (a decision) go to the model after the documents, are cut to the document limit, and are counted in the scope line", async () => {
    const { oturum, istemler } = await kur(kaynak());
    const uzun = `Karar başı. ${"x".repeat(200_050)}`;
    const s = await asistanIste(oturum, { is: "cevap", soru: "Emsal göster.", belgeler: [{ id: "b1", ad: "Rapor.pdf" }, { id: "b2", ad: "Tanık.udf" }], ekKaynaklar: [{ ad: "Yargıtay 3. HD · 2025/10 E., 2026/5 K.", metin: "Kira bedelinin tespiti davasında kiracının itirazı yerindedir." }, { ad: "Uzun karar", metin: uzun }] }, BUGUN);
    expect(s.durum).toBe("yanit");
    const istem = istemler[0] ?? "";
    expect(istem).toContain("Yargıtay 3. HD · 2025/10 E., 2026/5 K.");
    expect(istem).toContain("kiracının itirazı yerindedir");
    expect(istem.indexOf("Bilirkişi raporuna göre")).toBeLessThan(istem.indexOf("kiracının itirazı yerindedir"));
    expect(istem).not.toContain("x".repeat(200_001));
    if (s.durum === "yanit") {
      expect(s.kapsam).toContain("Okunan: 2 belge, 2 karar");
      // a document the reading already cut is named too (publish 1.1: the line is truthful)
      expect(s.kapsam).toContain("Kısaltıldı: Tanık.udf, Uzun karar");
    }
  });

  it("extra sources count toward the document limit and a decision alone is enough to send", async () => {
    const { oturum, istemler } = await kur(kaynak());
    const cok = Array.from({ length: BELGE_AZAMI }, (_, i) => ({ id: `x${i}`, ad: `x${i}` }));
    expect(await asistanIste(oturum, { is: "cevap", soru: "Soru", belgeler: cok, ekKaynaklar: [{ ad: "K", metin: "m" }] }, BUGUN)).toEqual({ durum: "red", kod: "belge_cok", p: { azami: String(BELGE_AZAMI) } });
    const s = await asistanIste(oturum, { is: "cevap", soru: "Soru", belgeler: [], ekKaynaklar: [{ ad: "K", metin: "Karar metni burada." }] }, BUGUN);
    expect(s.durum).toBe("yanit");
    expect(istemler[0]).toContain("Karar metni burada.");
    if (s.durum === "yanit") expect(s.kapsam).toContain("Okunan: 0 belge, 1 karar (siz seçtiniz)");
  });
});
