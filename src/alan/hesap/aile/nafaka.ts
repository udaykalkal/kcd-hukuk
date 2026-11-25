import type { Kurus } from "../../../cekirdek/para";
import { cikti, oku, red, tabloYok, tlMetni, trTarih, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { ORAN, PARA, SECIM, TABLO_ORAN, TARIH } from "../ortakDiger";

export interface NafakaGirdi {
  mevcut: Kurus;
  /** Yüzde binde: the index change that applies. */
  oran: number;
  /** Which index the rate came from, for the working line. */
  kaynak: string;
  /** Borçlunun gelir artışı (yüzde binde); the increase is not taken above it. */
  gelirOrani?: number | undefined;
}

/** Nafaka raised by an index rate; a lower income rise of the payer caps it. */
export function nafakaArtisi(g: NafakaGirdi): Hesap {
  if (g.mevcut <= 0) return red("Mevcut nafaka tutarı sıfırdan büyük olmalıdır.");
  const satirlar: Satir[] = [{ ne: `Mevcut nafaka ${tlMetni(g.mevcut)}; ${g.kaynak} ${yuzdeMetni(g.oran)}`, kural: "TMK m.176/4, m.182/2" }];
  let oran = g.oran;
  const uyarilar = ["Artış oranı ve dönemi çoğu kararda hüküm fıkrasında yazılıdır; kararla bu hesap çelişirse karar esas alınır."];
  if (g.gelirOrani !== undefined && g.gelirOrani < g.oran) {
    oran = g.gelirOrani;
    satirlar.push({ ne: `Borçlunun gelir artışı ${yuzdeMetni(g.gelirOrani)}, endeks oranından düşük: artış bu oranla sınırlandı`, kural: "TMK m.176/4 (tarafların mali durumu)" });
    uyarilar.push("Gelir artışı ile sınırlama yargı uygulamasıdır; kararda bu sınırlama yoksa uygulanıp uygulanmayacağını ayrıca değerlendirin.");
  }
  const artis = yuzdeAl(g.mevcut, oran) ?? (0 as Kurus);
  const yeni = (g.mevcut + artis) as Kurus;
  satirlar.push({ ne: `Artış ${tlMetni(g.mevcut)} × ${yuzdeMetni(oran)} = ${tlMetni(artis)}` });
  satirlar.push({ ne: `Yeni nafaka ${tlMetni(g.mevcut)} + ${tlMetni(artis)} = ${tlMetni(yeni)}` });
  return cikti({
    sonuc: {
      baslik: "Artırılmış nafaka",
      buyuk: tlMetni(yeni),
      alt: `Aylık artış ${tlMetni(artis)} (${yuzdeMetni(oran)})`,
      kalemler: [
        { ad: "Mevcut nafaka", deger: tlMetni(g.mevcut) },
        { ad: "Artış", deger: tlMetni(artis) },
        { ad: "Yeni nafaka", deger: tlMetni(yeni) },
      ],
    },
    satirlar,
    dayanak: ["4721 sayılı TMK m.176/4 (yoksulluk nafakası) ve m.182/2 (iştirak nafakası): nafakanın değiştirilmesi", `${g.kaynak} tablosu`],
    uyarilar,
    deger: { mevcut: g.mevcut, artis, yeni, oran },
  });
}

export const nafakaTanim: HesapTanim = {
  id: "nafaka",
  grup: "Aile ve miras",
  ad: "Nafaka artışı",
  ne: "Yıllık TÜFE ya da ÜFE oranıyla ya da elle girilen oranla artırılmış nafaka.",
  alanlar: [
    PARA("mevcut", "Mevcut aylık nafaka"),
    TARIH("artis", "Artışın uygulanacağı tarih", { not: "Endeks oranı bu tarihte yürürlükte olan satırdan alınır" }),
    SECIM("endeks", "Artış oranının dayanağı", [
      ["tufe", "TÜFE yıllık değişim"],
      ["ufe", "Yİ-ÜFE yıllık değişim"],
      ["elle", "Kararda yazılı ya da elle girilen oran"],
    ]),
    TABLO_ORAN("tufe", "TÜFE yıllık değişim (%)", "tufe-yillik", "TÜFE yıllık değişim", "Oran", { istege: true, tablo: { ad: "tufe-yillik", baslik: "TÜFE yıllık değişim", deger: "Oran", donem: "artis" } }),
    TABLO_ORAN("ufe", "Yİ-ÜFE yıllık değişim (%)", "ufe-yillik", "Yİ-ÜFE yıllık değişim", "Oran", { istege: true, tablo: { ad: "ufe-yillik", baslik: "Yİ-ÜFE yıllık değişim", deger: "Oran", donem: "artis" } }),
    ORAN("elle", "Elle girilen oran (%)", { istege: true }),
    ORAN("gelir", "Borçlunun gelir artış oranı (%)", { istege: true, not: "Girilirse artış bu orandan fazla olamaz" }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    const secim = d.sec("endeks");
    let oran: number | undefined;
    let kaynak = "Elle girilen oran";
    if (secim === "tufe") {
      oran = d.sayiO("tufe");
      kaynak = "TÜFE yıllık değişim";
    } else if (secim === "ufe") {
      oran = d.sayiO("ufe");
      kaynak = "Yİ-ÜFE yıllık değişim";
    } else oran = d.sayiO("elle");
    if (oran === undefined) return secim === "elle" ? red("Elle girilen oran girilmedi.") : tabloYok(kaynak, trTarih(d.tarih("artis")));
    return nafakaArtisi({ mevcut: d.para("mevcut"), oran, kaynak, gelirOrani: d.sayiO("gelir") });
  },
};
