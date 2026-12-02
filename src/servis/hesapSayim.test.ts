import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sayacKaydet, sayimlar } from "../alan/hesap/hesapSayimlari";
import { herHesap } from "../alan/hesap/herHesap";
import { altinOku, geciciSorunlari, json, kayitSorunlari, sonucSorunlari, tarifeTablolari, yeniYilSorunu, yeniYolSonucu } from "./sahteHesapAltin";

/** The ids whose new-way result is not byte-identical to the golden file. */
function altindanAyrilan(): string[] {
  const eksik: string[] = [];
  for (const { h } of herHesap((h) => h)) {
    try {
      if (JSON.stringify(json({ id: h.id, ...(yeniYolSonucu(h) as object) })) !== JSON.stringify(altinOku(h.id))) eksik.push(h.id);
    } catch {
      eksik.push(h.id);
    }
  }
  return eksik;
}
sayacKaydet("tek-okuma", altindanAyrilan);
sayacKaydet("gecici-deger", () => herHesap((h) => h).filter(({ h }) => { try { return geciciSorunlari(h).length > 0; } catch { return true; } }).map(({ h }) => h.id));
sayacKaydet("kayit-donemi", () => herHesap((h) => h).filter(({ h }) => { try { return kayitSorunlari(h).length > 0; } catch { return true; } }).map(({ h }) => h.id));
sayacKaydet("tablo", () => tarifeTablolari.filter((t) => yeniYilSorunu(t) !== null));
sayacKaydet("sonuc", () => herHesap((h) => h).filter(({ h }) => { try { return sonucSorunlari(h).length > 0; } catch { return true; } }).map(({ h }) => h.id));

describe("the count of release 2.20 (read by araclar/hesapSayim.mjs)", () => {
  it("counts every feature, the catalogue fully", () => {
    const s = sayimlar();
    expect(s.map((x) => x.ozellik)).toEqual(["katalog", "baglam", "tek-okuma", "sonuc", "kayit-donemi", "cetvel", "dosya-yolculugu", "gecici-deger", "paket", "tablo"]);
    expect(s[0]).toMatchObject({ ozellik: "katalog", n: 74, toplam: 74, eksik: [], yapildi: true });
    expect(s.find((x) => x.ozellik === "kayit-donemi")).toMatchObject({ n: 74, toplam: 74, eksik: [], yapildi: true });
    expect(s.find((x) => x.ozellik === "gecici-deger")).toMatchObject({ n: 74, toplam: 74, eksik: [], yapildi: true });
    expect(s.find((x) => x.ozellik === "tablo")).toMatchObject({ n: 22, toplam: 22, eksik: [], yapildi: true });
    expect(s.find((x) => x.ozellik === "sonuc")).toMatchObject({ n: 74, toplam: 74, eksik: [], yapildi: true });
    expect(s.find((x) => x.ozellik === "tek-okuma")).toMatchObject({ n: 74, toplam: 74, eksik: [], yapildi: true });
    const cikti = process.env.HESAP_SAYIM_CIKTI;
    if (cikti) writeFileSync(cikti, JSON.stringify(s));
  });
});
