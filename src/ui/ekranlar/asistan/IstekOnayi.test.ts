import { describe, expect, it } from "vitest";
import { baglam } from "../../../alan/dosya/sahteDepo";
import { BELGE_NOTLARI, belgeNotlariSec } from "../../../alan/hukuk/belgeNotlari";
import { KONTROL_KURALLARI } from "../../../alan/hukuk/kontrolKurallari";
import type { TurKarari } from "../../../alan/asistan/sorgular";
import { istekKur } from "./istekKur";
import { belgeKontrolu } from "../../../alan/belge/sorgular";
import { onayliKurallar } from "./ofisOnaylari";

type Izinli = Extract<TurKarari, { izinli: true }>;
const YES = { kim: "AY", zaman: "2026-12-03T10:00:00.000Z" };
const depoOnayli = (h: Record<string, unknown>) => baglam({ ayar: [{ anahtar: "hukukiSatirOnayi", deger: JSON.stringify(h) }] }).depo;
const karar = (motorIs: string) => ({ izinli: true, motorIs, kip: "belge", hedef: "belgeKarti", efor: "high", soru: "x", klasordenOner: false, zincir: false } as unknown as Izinli);
const temel = (motorIs: string, ek: object = {}) => ({ karar: karar(motorIs), soru: "kefalet sözleşmesi hazırla", yazTuru: "", adlariGizle: false, mesajlar: [], baglam: undefined, belgeler: [], dosyaNo: undefined, sablon: null, kaynaklar: [], bugun: "2026-12-03", ...ek });

describe("20-UA-03 the confirmed legal rows reach the request", () => {
  it("with no stored confirmation the request is today's: no store adds nothing, an empty store adds rows equal to the plain ones", () => {
    const yok = istekKur(temel("yaz"));
    expect(yok.kurallar).toBeUndefined();
    expect(yok.belgeNotlari).toBeUndefined();
    const bos = istekKur(temel("yaz", { depo: baglam({}).depo }));
    expect(bos.kurallar).toEqual(KONTROL_KURALLARI);
    expect(bos.belgeNotlari).toEqual(belgeNotlariSec("kefalet sözleşmesi hazırla", ""));
  });

  it("a confirmed note loses '(doğrulanacak)' in the drafting request, and the checker's rows carry the yes", () => {
    const i = istekKur(temel("yaz", { depo: depoOnayli({ A1: YES, B1: YES }) }));
    expect(i.belgeNotlari?.find((s) => s.startsWith("Kefalet"))).not.toContain("(doğrulanacak)");
    expect(i.kurallar?.[0]?.avukatOnayi).toBe("evet, AY, 03.12.2026");
    expect(BELGE_NOTLARI.some((n) => n.avukatOnayi === null)).toBe(true);
  });

  it("a job that is no drafting job carries the checker's rows but no drafting notes", () => {
    const i = istekKur(temel("cevap", { depo: depoOnayli({ A1: YES }) }));
    expect(i.kurallar).toBeDefined();
    expect(i.belgeNotlari).toBeUndefined();
  });

  it("the paper opened from an answer is checked with the confirmed rows too", () => {
    expect(onayliKurallar(null)).toBeUndefined();
    const kurallar = onayliKurallar(depoOnayli({ A1: YES }));
    const metin = "6100 sayılı TBK m. 117 uyarınca temerrüt doğdu.";
    const r = belgeKontrolu(metin, { kaynaklar: [{ ad: "soru", metin }], ...(kurallar ? { kurallar } : {}) });
    expect(r.bulgular.filter((b) => b.metin.includes("6100")).every((b) => b.seviye === "hata")).toBe(true);
  });
});
