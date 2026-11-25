import { type Kurus } from "../../../cekirdek/para";
import { bekle, hata, tlMetni, type CiktiSatiri, type HesapDonus } from "../ortak";

export interface Alacakli {
  ad: string;
  /** İİK 206 rank, 1 to 4. */
  sira: number;
  alacak: Kurus;
}

/**
 * A simple sıra cetveli: the sale price less the masraf is shared by rank; a rank is paid in full before the next one is
 * touched, and when a rank is not covered its members share what is left in proportion to their alacak (İİK 206).
 * The kuruş a proportional share leaves over goes to the largest fractions, so the shares add up to the amount.
 */
export function siraCetveli(dagitilacak: Kurus | null, masraf: Kurus | null, alacaklilar: readonly Alacakli[]): HesapDonus {
  if (dagitilacak === null || alacaklilar.length === 0) return bekle();
  const cesit = alacaklilar.filter((a) => a.sira < 1 || a.sira > 4 || !Number.isInteger(a.sira));
  if (cesit.length > 0) return hata("Sıra 1 ile 4 arasında bir sayı olmalı.");
  const satirlar: CiktiSatiri[] = [];
  const m = masraf ?? (0 as Kurus);
  if (m > dagitilacak) return hata("Masraf, dağıtılacak tutardan büyük olamaz.");
  let kalan = dagitilacak - m;
  satirlar.push({ metin: `Dağıtılacak ${tlMetni(dagitilacak)}; paraya çevirme ve paylaştırma masrafı ${tlMetni(m)} önce düşülür; paylaştırılacak ${tlMetni(kalan as Kurus)}`, kural: "İİK 206 · masraflar önce" });
  const odenen = new Map<Alacakli, number>();
  for (const sira of [1, 2, 3, 4]) {
    const grup = alacaklilar.filter((a) => a.sira === sira);
    if (grup.length === 0) continue;
    const toplam = grup.reduce((t, a) => t + a.alacak, 0);
    if (kalan >= toplam) {
      for (const a of grup) odenen.set(a, a.alacak);
      kalan -= toplam;
      satirlar.push({ metin: `${sira}. sıra: toplam alacak ${tlMetni(toplam as Kurus)} tamamen ödenir; kalan ${tlMetni(kalan as Kurus)}`, kural: "İİK 206 · sıra" });
      continue;
    }
    // proportional: floor shares, leftover kuruş to the largest fractions (ties: earlier in the list)
    const paylar = grup.map((a) => {
      const pay = BigInt(kalan) * BigInt(a.alacak);
      return { a, taban: Number(pay / BigInt(toplam)), artik: Number(pay % BigInt(toplam)) };
    });
    let sol = kalan - paylar.reduce((t, p) => t + p.taban, 0);
    for (const p of [...paylar].sort((x, y) => y.artik - x.artik)) {
      if (sol <= 0) break;
      p.taban += 1;
      sol -= 1;
    }
    for (const p of paylar) odenen.set(p.a, p.taban);
    satirlar.push({ metin: `${sira}. sıra: toplam alacak ${tlMetni(toplam as Kurus)}, eldeki ${tlMetni(kalan as Kurus)} yetmiyor; alacakları oranında paylaşılır`, kural: "İİK 206 · aynı sıradakiler alacakları oranında" });
    kalan = 0;
  }
  let toplamOdenen = 0;
  for (const a of alacaklilar) {
    const o = odenen.get(a) ?? 0;
    toplamOdenen += o;
    satirlar.push({ metin: `${a.ad || "Alacaklı"} (${a.sira}. sıra): alacak ${tlMetni(a.alacak)}, alacağı ${tlMetni(o as Kurus)}, açıkta ${tlMetni((a.alacak - o) as Kurus)}`, kural: "Cetvel" });
  }
  const uyarilar = kalan > 0 ? [`Bütün alacaklar karşılandı; ${tlMetni(kalan as Kurus)} artan borçluya verilir.`] : [];
  return { ok: true, cikti: { buyuk: tlMetni(toplamOdenen as Kurus), alt: "Alacaklılara paylaştırılan", ...(kalan > 0 ? { ikinci: tlMetni(kalan as Kurus), ikinciAlt: "Artan" } : {}), satirlar, dayanak: [], uyarilar } };
}
