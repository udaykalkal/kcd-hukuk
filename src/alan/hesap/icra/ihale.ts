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
  /** Which artırma: the minimum offer differs (İİK 114 as changed 16.07.2026). */
  artirma: "ilk" | "ikinci";
  /** First artırma of an ortaklığın giderilmesi sale among heirs: the whole muhammen kıymet must be passed. */
  ortaklik: boolean;
}

const IIK = "İİK";

/**
 * Ihale (İİK 114 as changed by 7589/1, 16.07.2026): the deposit to take part (one tenth of the muhammen kıymet), the lowest
 * price at which the sale can be made, and what the buyer pays afterwards. First artırma: the offer must pass half the
 * muhammen kıymet (the whole of it in the sale among all heirs). Second artırma: the greater of half the muhammen kıymet
 * and the secured alacaklar, plus the costs of paraya çevirme and paylaştırma. The buyer pays the price less the deposit, the
 * ihale kararı damga vergisi from the table and the KDV asked for; not paying in time costs 5 % of the offer as an
 * idari para cezası.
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
  let asgari: Kurus;
  if (g.artirma === "ilk") {
    asgari = g.ortaklik ? g.muhammen : yarisi;
    satirlar.push({
      metin: g.ortaklik ? `Birinci artırma, bütün mirasçıların paydaş olduğu ortaklığın giderilmesi satışı: muhammen kıymetin tamamı ${tlMetni(asgari)}` : `Birinci artırma: muhammen kıymetin yarısı ${tlMetni(asgari)}`,
      kural: `${IIK} 114 (7589 s. Kanun m. 1 ile değişik)`,
    });
    satirlar.push({ metin: `Asgari ihale bedeli ${tlMetni(asgari)}; teklif bunu geçmelidir`, kural: `${IIK} 114` });
  } else {
    const esik = Math.max(yarisi, rucan);
    asgari = (esik + masraf) as Kurus;
    satirlar.push({ metin: `İkinci artırma: muhammen kıymetin yarısı ${tlMetni(yarisi)}; rüçhanlı alacaklar ${tlMetni(rucan)}; büyüğü ${tlMetni(esik as Kurus)}`, kural: `${IIK} 114 (7589 s. Kanun m. 1 ile değişik)` });
    satirlar.push({ metin: `Asgari ihale bedeli = ${tlMetni(esik as Kurus)} + paraya çevirme ve paylaştırma masrafı ${tlMetni(masraf)} = ${tlMetni(asgari)} (teklif bunu geçmelidir)`, kural: `${IIK} 114 · masraf eklenir` });
  }
  const dayanak: string[] = [];
  if (g.teklif === null) {
    return { ok: true, cikti: { buyuk: tlMetni(teminat), alt: "Artırmaya katılmak için teminat", ikinci: tlMetni(asgari), ikinciAlt: "Teklifin geçmesi gereken asgari ihale bedeli", satirlar, dayanak, uyarilar } };
  }
  const gecer = g.teklif > asgari;
  satirlar.push({ metin: `Teklif ${tlMetni(g.teklif)} ${gecer ? ">" : "<="} ${tlMetni(asgari)}: ${gecer ? "şart sağlanıyor, ihale yapılır" : "şart sağlanmıyor, ihale yapılamaz"}`, kural: `${IIK} 115` });
  if (!gecer) {
    uyarilar.push(g.artirma === "ilk" ? "Teklif asgari ihale bedelini geçmediği için ihale yapılamaz; ikinci artırma yapılır." : "Teklif asgari ihale bedelini geçmediği için ihale yapılamaz.");
    return { ok: true, cikti: { buyuk: tlMetni(asgari), alt: "Asgari ihale bedeli; teklif yetersiz", satirlar, dayanak, uyarilar } };
  }
  const kalan = (g.teklif - teminat) as Kurus;
  satirlar.push({ metin: `Yedi gün içinde yatırılacak ihale bedeli = ${tlMetni(g.teklif)} - ${tlMetni(teminat)} (yatan teminat) = ${tlMetni(kalan)}`, kural: `${IIK} 114 · ihale bedeli tutanağın ilanından itibaren yedi gün içinde` });
  let toplam = kalan as number;
  const damgaAdlari = [DAMGA_ADLARI.ihale, DAMGA_ADLARI.kararAzami];
  const eksik = eksikSonuc(okuma, [{ tablo: DAMGA, baslik: "Damga vergisi", adlar: damgaAdlari }], yil);
  if (eksik) {
    uyarilar.push("Damga vergisi hesaba katılmadı: Damga vergisi tablosu girilmemiş.");
  } else {
    const oran = okuma.deger(DAMGA, DAMGA_ADLARI.ihale) as number;
    const azami = okuma.deger(DAMGA, DAMGA_ADLARI.kararAzami) as Kurus;
    const ham = yuzdeAl(g.teklif, oran);
    if (ham === null) return hata("Tutar okunamadı.");
    const damga = (ham > azami ? azami : ham) as Kurus;
    satirlar.push({ metin: `Damga vergisi ${tlMetni(g.teklif)} × ${yuzdeMetni(oran)} = ${tlMetni(ham)}${ham > azami ? `; azami ${tlMetni(azami)} alınır` : ""}`, kural: `488 s. Damga Vergisi Kanunu (1) sayılı tablo II.2 · "${DAMGA_ADLARI.ihale}"` });
    toplam += damga;
    dayanak.push(dayanakSatiri(okuma, DAMGA, "Damga vergisi"));
  }
  if (g.kdv !== null) {
    const k = yuzdeAl(g.teklif, g.kdv);
    if (k === null) return hata("Tutar okunamadı.");
    satirlar.push({ metin: `KDV ${tlMetni(g.teklif)} × ${yuzdeMetni(g.kdv)} = ${tlMetni(k)}`, kural: "KDV · yazılan oran" });
    toplam += k;
  }
  const ceza = oranlaKurus(g.teklif, 5, 100);
  if (ceza === null) return hata("Tutar okunamadı.");
  satirlar.push({ metin: `Bedel süresinde yatırılmazsa idari para cezası: teklif ${tlMetni(g.teklif)} × %5 = ${tlMetni(ceza)}`, kural: `${IIK} 114` });
  uyarilar.push("İhale alıcısı bedeli yedi gün içinde yatırmazsa teminat iade edilmez ve teklifinin yüzde beşi idari para cezası olarak alınır (İİK 114).");
  uyarilar.push(g.artirma === "ilk" ? "Birinci artırmada asgari bedel muhammen kıymetin yarısıdır; rüçhanlı alacaklar ve masraf ikinci artırmada devreye girer (İİK 114, 16.07.2026 değişikliği). Tapu harcı, tellaliye ve diğer alıcı giderleri bu hesapta yok." : "İkinci artırmada asgari bedel, muhammen kıymetin yarısı ile rüçhanlı alacakların büyüğüne paraya çevirme ve paylaştırma masrafı eklenerek bulunur (İİK 114). Tapu harcı, tellaliye ve diğer alıcı giderleri bu hesapta yok.");
  return {
    ok: true,
    cikti: { buyuk: tlMetni(g.teklif), alt: "İhale bedeli", ikinci: tlMetni(toplam as Kurus), ikinciAlt: "Teminat düşüldükten sonra, vergilerle birlikte yatırılacak", satirlar, dayanak, uyarilar },
  };
}
