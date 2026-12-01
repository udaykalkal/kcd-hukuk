import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { paraBicimle } from "../../ds";
import type { BilgiAlani } from "./DosyaBilgiler";
import { KARSI, MERCI } from "./dosyaTur";

/**
 * The fields of the Bilgiler tab: only what the header does not already say (kayıt no, the parties' short form, court,
 * esas, durum, büro and sorumlu are up there).
 */
export function bilgiBolumleri(tur: DosyaTur, satir: Record<string, string>, asamaAdi: string): { baslik: string; alanlar: BilgiAlani[] }[] {
  const h = (alan: string): string => satir[alan] ?? "";
  const para = (alan: string): string => (h(alan).trim() ? `${paraBicimle(h(alan))} TL` : "");
  return [
    {
      baslik: "Kayıt",
      alanlar: [
        { etiket: "Açılış", deger: h("acilis"), alan: "acilis", sinif: "num" },
        { etiket: "Kapanış", deger: h("kapanis"), sinif: "num" },
        // icra and arabuluculuk keep two fields: the kind of takip or dispute (konu) and the subject text (konuMetni)
        ...(tur === "icra" || tur === "arabuluculuk"
          ? [{ etiket: tur === "icra" ? "Takip türü" : "Uyuşmazlık türü", deger: h("konu") }, { etiket: "Konu", deger: h("konuMetni") }]
          : [{ etiket: "Konu", deger: h("konu") }]),
        // the stage by its name (the stepper's own); the imported code ("C2 YAPILACAK") is never shown
        { etiket: "Hangi aşamada", deger: asamaAdi },
        { etiket: "Süreli iş", deger: h("sureli") },
        { etiket: "Bağlı dosya", deger: h("bagli") },
        { etiket: "Önceki dosya", deger: h("onceki") },
      ],
    },
    {
      baslik: "Taraflar",
      alanlar: [
        { etiket: "Müvekkil", deger: gorunenTaraf(h("muvekkil")), alan: "muvekkil" },
        { etiket: tur === "arabuluculuk" ? "Sıfat" : "Müvekkilin sıfatı", deger: h("sifat"), alan: "sifat" },
        { etiket: KARSI[tur], deger: gorunenTaraf(h("karsi")), alan: "karsi", uzun: true },
        { etiket: "Karşı vekil", deger: h("karsiVekil") },
      ],
    },
    {
      baslik: MERCI[tur],
      alanlar: [
        { etiket: MERCI[tur], deger: h("merci"), alan: "merci" },
        { etiket: "Dosya değeri", deger: para("davaDegeri") },
        { etiket: "Alacak", deger: para("alacak") },
        { etiket: "Teminat", deger: [h("teminatTur"), h("teminat")].filter(Boolean).join(" · ") },
        { etiket: "Not", deger: h("not"), alan: "not", uzun: true },
      ],
    },
  ];
}
