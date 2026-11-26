import { type Kurus } from "../../../cekirdek/para";
import { DAMGA, DAMGA_ADLARI } from "../usul/tablolar";
import { bekle, dayanakSatiri, eksikSonuc, hata, oranlaKurus, tlMetni, yuzdeAl, yuzdeMetni, type CiktiSatiri, type HesapDonus, type TabloOkuma } from "../ortak";

export interface IhaleGirdisi {
  muhammen: Kurus | null;
  /** Total of the alacaklar secured by the mal that rank before the satış isteyen's (İİK 115). */
  rucanli: Kurus | null;
  /** Paraya çevirme ve paylaştırma masrafları. */
  masraf: Kurus | null;
  teklif: Kurus | null;
  /** KDV rate, yüzde binde; blank: none asked. */
  kdv: number | null;
}

const IIK = "İİK";

/**
 * Ihale: the deposit to take part (İİK 114: one tenth of the muhammen kıymet), the lowest price at which the sale can be
 * made (İİK 115: the greater of half the muhammen kıymet and the secured alacaklar, plus the costs, and the offer must
 * pass it), and what the buyer pays afterwards: the price less the deposit, the damga vergisi from the table and the
 * KDV asked for.
 */
export function ihaleHesabi(g: IhaleGirdisi, okuma: TabloOkuma, yil: string): HesapDonus {
  if (g.muhammen === null) return bekle();
  const satirlar: CiktiSatiri[] = [];
  const uyarilar: string[] = [];
  const teminat = oranlaKurus(g.muhammen, 1, 10);
  const yarisi = oranlaKurus(g.muhammen, 1, 2);
  if (teminat === null || yarisi === null) return hata("Tutar okunamadı.");
  satirlar.push({ metin: `Teminat = ${tlMetni(g.muhammen)} / 10 = ${tlMetni(teminat)}`, kural: `${IIK} 114 · muhammen kıymetin yüzde onu` });
  const rucan = g.rucanli ?? (0 as Kurus);
  const masraf = g.masraf ?? (0 as Kurus);
  const esik = Math.max(yarisi, rucan);
  const asgari = (esik + masraf) as Kurus;
  satirlar.push({ metin: `Muhammen kıymetin yarısı ${tlMetni(yarisi)}; rüçhanlı alacaklar ${tlMetni(rucan)}; büyüğü ${tlMetni(esik as Kurus)}`, kural: `${IIK} 115` });
  satirlar.push({ metin: `Asgari ihale bedeli = ${tlMetni(esik as Kurus)} + masraf ${tlMetni(masraf)} = ${tlMetni(asgari)} (teklif bunu geçmelidir)`, kural: `${IIK} 115 · paraya çevirme ve paylaştırma masrafı eklenir` });
  const dayanak: string[] = [];
  if (g.teklif === null) {
    return { ok: true, cikti: { buyuk: tlMetni(teminat), alt: "Artırmaya katılmak için teminat", ikinci: tlMetni(asgari), ikinciAlt: "Teklifin geçmesi gereken asgari ihale bedeli", satirlar, dayanak, uyarilar } };
  }
  const gecer = g.teklif > asgari;
  satirlar.push({ metin: `Teklif ${tlMetni(g.teklif)} ${gecer ? ">" : "<="} ${tlMetni(asgari)}: ${gecer ? "şart sağlanıyor, ihale yapılır" : "şart sağlanmıyor, ihale yapılamaz"}`, kural: `${IIK} 115` });
  if (!gecer) {
    uyarilar.push("Teklif asgari ihale bedelini geçmediği için ihale yapılamaz; ikinci artırma yapılır.");
    return { ok: true, cikti: { buyuk: tlMetni(asgari), alt: "Asgari ihale bedeli; teklif yetersiz", satirlar, dayanak, uyarilar } };
  }
  const kalan = (g.teklif - teminat) as Kurus;
  satirlar.push({ metin: `Yedi gün içinde yatırılacak ihale bedeli = ${tlMetni(g.teklif)} - ${tlMetni(teminat)} (yatan teminat) = ${tlMetni(kalan)}`, kural: `${IIK} 114 · ihale bedeli tutanağın ilanından itibaren yedi gün içinde` });
  let toplam = kalan as number;
  const damgaAdlari = [DAMGA_ADLARI.karar, DAMGA_ADLARI.kararAzami];
  const eksik = eksikSonuc(okuma, [{ tablo: DAMGA, baslik: "Damga vergisi", adlar: damgaAdlari }], yil);
  if (eksik) {
    uyarilar.push("Damga vergisi hesaba katılmadı: Damga vergisi tablosu girilmemiş.");
  } else {
    const oran = okuma.deger(DAMGA, DAMGA_ADLARI.karar) as number;
    const azami = okuma.deger(DAMGA, DAMGA_ADLARI.kararAzami) as Kurus;
    const ham = yuzdeAl(g.teklif, oran);
    if (ham === null) return hata("Tutar okunamadı.");
    const damga = (ham > azami ? azami : ham) as Kurus;
    satirlar.push({ metin: `Damga vergisi ${tlMetni(g.teklif)} × ${yuzdeMetni(oran)} = ${tlMetni(ham)}${ham > azami ? `; azami ${tlMetni(azami)} alınır` : ""}`, kural: `Damga Vergisi Kanunu · "${DAMGA_ADLARI.karar}"` });
    toplam += damga;
    dayanak.push(dayanakSatiri(okuma, DAMGA, "Damga vergisi"));
  }
  if (g.kdv !== null) {
    const k = yuzdeAl(g.teklif, g.kdv);
    if (k === null) return hata("Tutar okunamadı.");
    satirlar.push({ metin: `KDV ${tlMetni(g.teklif)} × ${yuzdeMetni(g.kdv)} = ${tlMetni(k)}`, kural: "KDV · yazılan oran" });
    toplam += k;
  }
  uyarilar.push("İhale alıcısı bedeli süresinde yatırmazsa teminat iade edilmez ve idari para cezası verilebilir (İİK 133, 134); cezanın oranını güncel kanun metninden teyit edin.");
  uyarilar.push("Asgari ihale bedeli, muhammen kıymetin yarısına paraya çevirme ve paylaştırma masrafı eklenerek hesaplandı; bazı uygulamalar yarısı ile (rüçhanlı alacak + masraf) tutarını ayrı ayrı karşılaştırır, ihale öncesi icra müdürlüğüne teyit ettirin. Tapu harcı, tellaliye ve diğer alıcı giderleri bu hesapta yok.");
  return {
    ok: true,
    cikti: { buyuk: tlMetni(g.teklif), alt: "İhale bedeli", ikinci: tlMetni(toplam as Kurus), ikinciAlt: "Teminat düşüldükten sonra, vergilerle birlikte yatırılacak", satirlar, dayanak, uyarilar },
  };
}
