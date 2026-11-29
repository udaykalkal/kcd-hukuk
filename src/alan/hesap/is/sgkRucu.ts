import { cikti, oku, red, tlMetni, yarimUzak, yuzdeMetni, type HesapTanim } from "../isCezaKit";
import { ORAN, PARA, SECIM } from "../ortakDiger";

import type { Ham } from "../isCezaKit";
import type { Kurus } from "../../../cekirdek/para";
const tl = (n: number) => tlMetni(n as Kurus);

export const sgkRucu: HesapTanim = {
  id: "sgkrucu",
  ad: "SGK rücu",
  grup: "İş hukuku",
  ne: "İş kazası ve meslek hastalığında gelir, ödeme ve kusur üzerinden kalan rücu anaparası.",
  alanlar: [
    SECIM("yol", "Sorumluluk esası", [
      ["sec", "Esası seçin"],
      ["isveren", "5510 m.21/1 · Tek sorumlu işveren"],
      ["ucuncu", "5510 m.21/4 · Tek sorumlu üçüncü kişi"],
      ["ilam", "Birlikte sorumluluk / özel rejim · belirlenmiş anapara"],
    ]),
    PARA("psd", "Gelirin ilk peşin sermaye değeri", { istege: true }),
    PARA("zarar", "Gelire karşılık gerçek zarar · kusur öncesi", { istege: true }),
    PARA("odeme", "Rücuya tabi diğer ödemeler · kusur öncesi", {
      istege: true,
      not: "PSD içinde yer almayan ve dosyada rücuya tabi olduğu belirlenen ödemeler.",
    }),
    ORAN("kusur", "Sorumlunun kesinleştirilen kusuru (%)", { istege: true }),
    PARA("hukum", "Bu borçlu için belirlenmiş rücu anaparası", {
      istege: true,
      not: "İlam veya onaylı hesap cetvelindeki pay. Ortak borcu birden çok kez eklemeyin.",
    }),
    PARA("tahsil", "Anaparaya mahsup edilmiş tahsilat", { istege: true }),
  ].map((a) => ({
    ...a,
    gorunur: (g: Ham) => {
      if (a.ad === "hukum") return g.yol === "ilam";
      if (a.ad === "zarar") return g.yol === "isveren";
      if (["psd", "odeme", "kusur"].includes(a.ad)) return g.yol === "isveren" || g.yol === "ucuncu";
      return true;
    },
  })),
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d,
      yol = d.sec("yol");
    if (yol === "sec") return red("Önce sorumluluk esasını belirleyin.");
    const satirlar = [];
    let borc: number;
    if (yol === "ilam") {
      if (!d.var("hukum")) return red("İlam veya cetvelde belirlenen anaparayı girin.");
      borc = d.para("hukum");
      satirlar.push({ ne: "Dosyada belirlenen anapara " + tl(borc) });
    } else {
      if (!d.var("psd") || !d.var("kusur"))
        return red("İlk peşin sermaye değeri ve kusur oranını girin. Gelir bağlanmadıysa PSD alanına 0 yazın.");
      const psd = d.para("psd"),
        kusur = d.sayi("kusur"),
        odeme = d.paraO("odeme") ?? 0;
      if (kusur > 100000) return red("Kusur %100’ü aşamaz.");
      if (yol === "isveren" && psd > 0 && !d.var("zarar"))
        return red("İşveren için kusur indirimi öncesi gerçek zararı girin.");
      const payda = yol === "ucuncu" ? 2n : 1n;
      const esas = yol === "ucuncu" ? psd : Math.min(psd, d.paraO("zarar") ?? 0);
      const gelir = yarimUzak(BigInt(esas) * BigInt(kusur), payda * 100000n);
      const diger = yarimUzak(BigInt(odeme) * BigInt(kusur), 100000n);
      if (gelir === null || diger === null || !Number.isSafeInteger(gelir + diger))
        return red("Tutar hesap sınırını aşıyor.");
      borc = gelir + diger;
      satirlar.push(
        {
          ne:
            (yol === "ucuncu" ? "İlk PSD’nin yarısı" : "PSD ve gerçek zarardan düşük olanı") +
            " × " +
            yuzdeMetni(kusur) +
            " = " +
            tl(gelir),
        },
        { ne: "Diğer ödemeler " + tl(odeme) + " × " + yuzdeMetni(kusur) + " = " + tl(diger) },
      );
    }
    const tahsil = d.paraO("tahsil") ?? 0;
    if (tahsil > borc) return red("Anaparaya mahsup edilen tahsilat hesaplanan borcu aşıyor.");
    const kalan = borc - tahsil;
    satirlar.push({ ne: tl(borc) + " − " + tl(tahsil) + " = " + tl(kalan) });
    return cikti({
      sonuc: { baslik: this.ad, buyuk: tl(kalan), alt: "Kalan rücu anaparası" },
      satirlar,
      dayanak: ["5510 sayılı Kanun m.21/1, m.21/4", "Dosyadaki kusur raporu, SGK ödeme cetveli ve varsa ilam"],
      uyarilar: [
        "Faiz ve giderler ayrı hesaplanır. Birlikte sorumluluk ve m.23 gibi özel rejimlerde dosyada belirlenmiş anaparayı kullanın.",
      ],
      deger: { borc, tahsil, kalan },
    });
  },
};
