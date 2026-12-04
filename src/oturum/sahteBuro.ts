/**
 * "Büro ekle" for the tests and the fake build: answers like the relay's and writes the made-up settings. A pasted
 * address with "yok" in it is not found; one with "okunur" is bound read-only.
 */
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { baslikNorm } from "../cekirdek/metin";
import type { BuroBaglanan, BuroKapisi } from "../google/buro";
import type { SahteSheets } from "../google/sheets.sahte";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";

const D = SAHTE_BAGLANTI_DOSYASI;

export function buroSahte(f: SahteSheets): BuroKapisi {
  const satirlar = (sekme: string) => f.hucreler(D, sekme).map((r) => r.map((x) => String(x ?? "")));
  const sutun = (sekme: string, ad: string): number => {
    const bas = satirlar(sekme)[0] ?? [];
    const i = bas.findIndex((x) => baslikNorm(x) === baslikNorm(ad));
    if (i >= 0) return i;
    f.elleYaz(D, sekme, 1, bas.length + 1, ad);
    return bas.length;
  };
  const yaz = (sekme: string, satir: number, ad: string, deger: string) => f.elleYaz(D, sekme, satir + 1, sutun(sekme, ad) + 1, deger);
  const satirBul = (sekme: string, kosul: Record<string, string>): number => {
    const bul = satirlar(sekme).findIndex((r, n) => n > 0 && Object.entries(kosul).every(([ad, v]) => baslikNorm(r[sutun(sekme, ad)] ?? "") === baslikNorm(v)));
    if (bul > 0) return bul;
    const yeni = satirlar(sekme).length;
    for (const [ad, v] of Object.entries(kosul)) yaz(sekme, yeni, ad, v);
    return yeni;
  };
  const takvim = (id: string): Sonuc<BuroBaglanan> => {
    if (!/^\S+@\S+\.\S+$/.test(id.trim())) return red("buro_takvim_adresi");
    return id.includes("yok") ? red("buro_takvim_bulunamadi") : tamam({ ad: "Deneme takvimi", yazilir: !id.includes("okunur") });
  };
  const kimlik = (adres: string): string => adres.trim().replace(/^https:\/\/drive\.google\.com\/drive\/folders\//, "").replace(/\?.*$/, "");
  const klasor = (adres: string): Sonuc<BuroBaglanan> => {
    if (!/^[A-Za-z0-9_-]{12,}$/.test(kimlik(adres))) return red("buro_klasor_adresi");
    return adres.includes("yok") ? red("buro_klasor_yok") : tamam({ ad: "Deneme klasörü", yazilir: !adres.includes("okunur") });
  };
  const buroVar = (kod: string) => satirlar("BÜROLAR").findIndex((r, n) => n > 0 && baslikNorm(r[0] ?? "") === baslikNorm(kod)); // katman: baslik-degil

  return {
    takvimDene: async (id) => takvim(id),
    klasorDene: async (adres) => klasor(adres),
    async kaydet(g) {
      const kod = g.yeni ? g.kod.trim().toLocaleUpperCase("tr-TR") : g.kod;
      const var_ = buroVar(kod);
      if (g.yeni && !/^[A-ZÇĞİÖŞÜ0-9]{2,8}$/.test(kod)) return red("buro_kod_gecersiz");
      if (g.yeni && var_ > 0) return red("buro_kod_var");
      if (!g.yeni && var_ < 1) return red("buro_yok");
      if (g.yeni && !g.ad.trim()) return red("buro_ad_gerekli");
      const notlar: string[] = [];
      const takvimler: [string, string, BuroBaglanan][] = [];
      for (const [tur, rol] of [["durusma", "duruşma"], ["gorev", "görev"]] as const) {
        const id = g[tur]?.trim();
        if (!id) continue;
        const y = takvim(id);
        if (!y.ok) return red(y.kod, { neden: tur });
        takvimler.push([rol, id, y.deger]);
        if (!y.deger.yazilir) notlar.push(`${tur}_salt_okunur`);
      }
      const klasorler: [string, string, BuroBaglanan][] = [];
      for (const [tur, rol] of [["muvekkil", "müvekkil kökü"], ["sablon", "uygulama şablonları"]] as const) {
        const adres = g[tur]?.trim();
        if (!adres) continue;
        const y = klasor(adres);
        if (!y.ok) return red(y.kod, { neden: tur });
        klasorler.push([rol, kimlik(adres), y.deger]);
        if (!y.deger.yazilir) notlar.push(`${tur}_salt_okunur`);
      }
      const n = satirBul("BÜROLAR", { KOD: kod }); // katman: baslik-degil
      if (g.yeni) yaz("BÜROLAR", n, "ANA BÜRO", "Hayır"); // katman: baslik-degil
      if (g.ad.trim()) yaz("BÜROLAR", n, "AD", g.ad.trim()); // katman: baslik-degil
      if (g.renk) yaz("BÜROLAR", n, "RENK", g.renk); // katman: baslik-degil
      yaz("BÜROLAR", n, "KLASÖR YAZMA", g.klasorYazma ? "VAR" : "YOK"); // katman: baslik-degil
      for (const [rol, id, b] of takvimler) {
        const s = satirBul("TAKVİMLER", { "BÜRO": kod, ROL: rol }); // katman: baslik-degil
        yaz("TAKVİMLER", s, "TAKVİM ID", id); // katman: baslik-degil
        yaz("TAKVİMLER", s, "YAZMA", b.yazilir ? "VAR" : "YOK"); // katman: baslik-degil
      }
      for (const [rol, id, b] of klasorler) {
        const s = satirBul("KLASÖRLER", { "BÜRO": kod, ROL: rol }); // katman: baslik-degil
        yaz("KLASÖRLER", s, "KLASÖR ID", id); // katman: baslik-degil
        yaz("KLASÖRLER", s, "AD BAĞLANDIĞI ANDA", b.ad); // katman: baslik-degil
        yaz("KLASÖRLER", s, "YAZMA", b.yazilir ? "VAR" : "YOK"); // katman: baslik-degil
      }
      for (const [i, r] of satirlar("EKİP").entries()) { // katman: baslik-degil
        if (i === 0 || !g.kisiler?.includes(r[sutun("EKİP", "KISA AD")] ?? "")) continue; // katman: baslik-degil
        const eski = (r[sutun("EKİP", "BÜRO")] ?? "").split(/[+;,]/).map((x) => x.trim()).filter(Boolean); // katman: baslik-degil
        if (!eski.includes(kod)) yaz("EKİP", i, "BÜRO", [...eski, kod].join("+")); // katman: baslik-degil
      }
      return tamam({ kod, notlar });
    },
    async anahtar(g) {
      const n = buroVar(g.kod);
      if (n < 1) return red("buro_yok");
      if (g.kapali !== undefined) yaz("BÜROLAR", n, "KAPALI", g.kapali ? "Evet" : "Hayır"); // katman: baslik-degil
      if (g.klasorYazma !== undefined) yaz("BÜROLAR", n, "KLASÖR YAZMA", g.klasorYazma ? "VAR" : "YOK"); // katman: baslik-degil
      return tamam(null);
    },
  };
}
