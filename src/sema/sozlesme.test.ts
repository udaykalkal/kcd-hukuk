import { describe, expect, it } from "vitest";
import { baslikNorm } from "../cekirdek/metin";
import { BAGLANTI_SEKME } from "./baglanti";
import type { AlanBaslik } from "./baslik";
import * as gelir from "./gelir";
import { ANLASMA_ALAN, TAHSILAT_ALAN, TAKSIT_ALAN } from "./gelir";
import { BELGE_ALAN, EMSAL_ALAN, ETKINLIK_ALAN, GOREV_ALAN, HATA_ALAN, NOT_ALAN, OZET_ALAN, SURE_ALAN, TEBLIGAT_ALAN, YAZISMA_ALAN } from "./kayitlar";
import { ARABULUCULUK_ALAN, DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN, SORUSTURMA_ALAN } from "./listeler";
import { BAKIYE_ALAN, EKSTRE_ALAN, MASRAF_DEFTER_ALAN, MUTABAKAT_ALAN } from "./masraf";
import { ANAHTAR_ALAN, HESAP_ALAN } from "./hesap";
import { SILINEN_ALAN, SILINEN_GELIR_ALAN } from "./silinen";
import { anlasilan, sozlesmeSatirlari } from "./sozlesmeOku.mjs";

function sutun(liste: readonly { alan: string; baslik: string; takma: readonly string[]; tur: string; yazar: "ofis" | "program" | "ikisi"; gizlilik: "-" | "gelirPara" | "kimlik" | "ad" | "iletisim" | "serbest" }[]): AlanBaslik[] {
  return liste.map((s) => ({ alan: s.alan, basliklar: [s.baslik], takma: [...s.takma], tur: s.tur, yazar: s.yazar, gizlilik: s.gizlilik }));
}

const LISTE: Record<string, readonly AlanBaslik[]> = {
  DAVALAR: DAVA_ALAN,
  İCRA: ICRA_ALAN,
  SORUŞTURMA: SORUSTURMA_ALAN,
  ARABULUCULUK: ARABULUCULUK_ALAN,
  DURUŞMA: DURUSMA_ALAN,
  MÜVEKKİL: MUVEKKIL_ALAN,
  TAHSILAT: TAHSILAT_ALAN,
  ANLAŞMA: ANLASMA_ALAN,
  TAKSİTLER: TAKSIT_ALAN,
  "MASRAF DEFTERİ": MASRAF_DEFTER_ALAN,
  "MÜVEKKİL BAKİYELERİ": BAKIYE_ALAN,
  EKSTRE: EKSTRE_ALAN,
  MUTABAKAT: MUTABAKAT_ALAN,
  SİLİNENLER: SILINEN_ALAN,
  "SİLİNENLER GELİR": SILINEN_GELIR_ALAN,
  GÖREVLER: GOREV_ALAN,
  NOTLAR: NOT_ALAN,
  SÜRELER: SURE_ALAN,
  TEBLİGAT: TEBLIGAT_ALAN,
  ÖZET: OZET_ALAN,
  ETKİNLİK: ETKINLIK_ALAN,
  EMSALLER: EMSAL_ALAN,
  "BELGE KAYITLARI": BELGE_ALAN,
  YAZIŞMALAR: YAZISMA_ALAN,
  HATALAR: HATA_ALAN,
  YIL: ((gelir as { GELIR_IZGARA?: readonly AlanBaslik[] }).GELIR_IZGARA ?? []),
  SÜRÜM: sutun(BAGLANTI_SEKME.surum),
  BÜROLAR: sutun(BAGLANTI_SEKME.buro),
  KLASÖRLER: sutun(BAGLANTI_SEKME.klasor),
  TABLOLAR: sutun(BAGLANTI_SEKME.tablo),
  SEKMELER: sutun(BAGLANTI_SEKME.sekme),
  TAKVİMLER: sutun(BAGLANTI_SEKME.takvim),
  NUMARALAR: sutun(BAGLANTI_SEKME.numara),
  AYARLAR: sutun(BAGLANTI_SEKME.ayar),
  EKİP: sutun(BAGLANTI_SEKME.ekip),
  ETKİN: sutun(BAGLANTI_SEKME.etkin),
  "E-POSTA": sutun(BAGLANTI_SEKME.eposta),
};

function ayni(alan: AlanBaslik, baslik: string): boolean {
  const n = baslikNorm(baslik);
  const aday = [...alan.basliklar, ...(alan.takma ?? [])].map((b) => baslikNorm(b));
  if (aday.includes(n)) return true;
  if ((baslik === "<büro> NO" || baslik === "{büro} NO") && (aday.includes("KCD NO") || aday.includes("KAYIT NO"))) return true;
  if (baslik === "DOSYA <büro> NO" && aday.includes("DOSYA KCD NO")) return true;
  return false;
}

describe("contract columns", () => {
  const { sonuc, catisma } = anlasilan(sozlesmeSatirlari());

  it("has no disagreeing contract rows left", () => {
    expect(catisma).toEqual([]);
  });

  it("settles the four former disagreements", () => {
    const bul = (liste: readonly AlanBaslik[], alan: string) => liste.find((a) => a.alan === alan);
    expect(bul(SILINEN_ALAN, "silen")?.gizlilik).toBe("ad");
    expect(bul(SILINEN_ALAN, "kayit")?.tur).toBe("kayitNo");
    expect(bul(SILINEN_ALAN, "ozet")?.gizlilik).toBe("serbest");
    expect(bul(SILINEN_GELIR_ALAN, "ozet")?.gizlilik).toBe("gelirPara");
    for (const liste of [DAVA_ALAN, ICRA_ALAN, SORUSTURMA_ALAN, ARABULUCULUK_ALAN, DURUSMA_ALAN, MUVEKKIL_ALAN]) {
      expect(bul(liste, "guncelleme")?.gizlilik).toBe("ad");
    }
  });

  it("marks the account and key sheets from Y-27", () => {
    for (const alan of [...HESAP_ALAN, ...ANAHTAR_ALAN]) {
      expect(alan.tur, alan.alan).toBeDefined();
      expect(alan.yazar, alan.alan).toBeDefined();
    }
    expect(HESAP_ALAN.find((a) => a.alan === "sifre")?.gizlilik).toBe("kimlik");
    expect(ANAHTAR_ALAN.find((a) => a.alan === "anahtar")?.gizlilik).toBe("kimlik");
  });

  it("leaves no field without type, writer and privacy", () => {
    const bos: string[] = [];
    for (const [sekme, liste] of Object.entries(LISTE)) {
      for (const a of liste) {
        if (a.tur === undefined || a.yazar === undefined || a.gizlilik === undefined) bos.push(`${sekme} ${a.alan}`);
      }
    }
    expect(bos).toEqual([]);
  });

  it("shows every agreed contract column with the marks the row states", () => {
    const eksik: string[] = [];
    for (const satir of sonuc) {
      const liste = LISTE[satir.sekme];
      if (!liste) {
        eksik.push(`sekme yok: ${satir.sekme} ${satir.baslik}`);
        continue;
      }
      const alan = liste.find((a) => ayni(a, satir.baslik) || (satir.takma ?? []).some((t: string) => ayni(a, t)));
      if (!alan) {
        eksik.push(`yok: ${satir.sekme} ${satir.baslik}`);
        continue;
      }
      if (satir.tur !== undefined && alan.tur !== satir.tur) eksik.push(`tur ${satir.sekme} ${satir.baslik}: ${alan.tur} ≠ ${satir.tur}`);
      if (satir.yazar !== undefined && alan.yazar !== satir.yazar) eksik.push(`yazar ${satir.sekme} ${satir.baslik}: ${alan.yazar} ≠ ${satir.yazar}`);
      if (satir.gizlilik !== undefined && alan.gizlilik !== satir.gizlilik) eksik.push(`gizlilik ${satir.sekme} ${satir.baslik}: ${alan.gizlilik} ≠ ${satir.gizlilik}`);
      if (satir.takma) {
        const varOlan = new Set([...(alan.takma ?? []), ...alan.basliklar].map((b) => baslikNorm(b)));
        for (const t of satir.takma) if (!varOlan.has(baslikNorm(t))) eksik.push(`takma ${satir.sekme} ${satir.baslik}: ${t}`);
      }
    }
    expect(eksik).toEqual([]);
  });
});
