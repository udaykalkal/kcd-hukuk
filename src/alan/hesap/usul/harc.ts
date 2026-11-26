import { type Kurus } from "../../../cekirdek/para";
import {
  bekle,
  dayanakSatiri,
  eksikSonuc,
  hata,
  oranlaKurus,
  tlMetni,
  yuzdeAl,
  yuzdeMetni,
  type CiktiSatiri,
  type HesapDonus,
} from "../ortak";
import { HARC, HARC_ADLARI, HARC_MAHKEMELERI, type HarcMahkeme } from "./tablolar";
import type { TabloOkuma } from "../ortak";

export type HarcTuru = "basvurma" | "pesin" | "karar" | "istinaf" | "temyiz";

export const HARC_TURLERI: readonly { id: HarcTuru; ad: string }[] = [
  { id: "basvurma", ad: "Başvurma harcı" },
  { id: "pesin", ad: "Peşin harç" },
  { id: "karar", ad: "Karar ve ilam harcı" },
  { id: "istinaf", ad: "İstinaf harcı" },
  { id: "temyiz", ad: "Temyiz harcı" },
];

const HK = "492 s. Harçlar Kanunu";

export interface HarcSecenegi {
  /** Başvurma harcı: the court kind; blank waits. */
  mahkeme?: HarcMahkeme | undefined;
  /** Ölüm ve cismani zarar tazminat davası: the peşin harç is one twentieth (HK 28/1-a). */
  bedensel?: boolean | undefined;
}

/**
 * Court fees from the office's Harçlar tarifesi. The nispi fee is the dava değeri × the table's rate, never below the
 * maktu karar ve ilam harcı. Peşin harç is one quarter of it, one twentieth in an ölüm or cismani zarar tazminat case (HK 28/1-a). On istinaf or temyiz the başvurma harcı is
 * paid and the karar harcı still unpaid is completed. `yatan` is the peşin harç already paid (blank: the quarter).
 * Nothing here holds a figure of the tariff; it all comes from the table.
 */
export function harc(tur: HarcTuru, deger: Kurus | null, yatan: Kurus | null, okuma: TabloOkuma, yil: string, secenek: HarcSecenegi = {}): HesapDonus {
  const mah = HARC_MAHKEMELERI.find((m) => m.id === secenek.mahkeme);
  if (tur === "basvurma" && !mah) return bekle();
  const bolen = secenek.bedensel === true ? 20 : 4;
  const adlar =
    tur === "basvurma" && mah
      ? [mah.satir]
      : tur === "pesin" || tur === "karar"
        ? [HARC_ADLARI.oran, HARC_ADLARI.maktu]
        : [HARC_ADLARI.oran, HARC_ADLARI.maktu, tur === "istinaf" ? HARC_ADLARI.istinaf : HARC_ADLARI.temyiz];
  const eksik = eksikSonuc(okuma, [{ tablo: HARC, baslik: "Harçlar tarifesi", adlar }], yil);
  if (eksik) return eksik;
  const dayanak = [dayanakSatiri(okuma, HARC, "Harçlar tarifesi")];
  const uyarilar: string[] = [];
  const satirlar: CiktiSatiri[] = [];
  const t = (ad: string): number => okuma.deger(HARC, ad) ?? 0;

  if (tur === "basvurma" && mah) {
    const b = t(mah.satir) as Kurus;
    satirlar.push({ metin: `${mah.ad}: başvurma harcı ${tlMetni(b)}`, kural: `${HK} · tarife · "${mah.satir}"` });
    return { ok: true, cikti: { buyuk: tlMetni(b), alt: `Başvurma harcı · ${mah.ad}`, satirlar, dayanak, uyarilar } };
  }

  const oran = t(HARC_ADLARI.oran);
  const maktu = t(HARC_ADLARI.maktu) as Kurus;
  let nispi: Kurus | null = null;
  if (deger === null) {
    if (tur === "pesin" || tur === "karar") return bekle();
  } else {
    const hamNispi = yuzdeAl(deger, oran);
    if (hamNispi === null) return hata("Tutar okunamadı.");
    nispi = (hamNispi < maktu ? maktu : hamNispi) as Kurus;
    satirlar.push({ metin: `Dava değeri ${tlMetni(deger)} × ${yuzdeMetni(oran)} = ${tlMetni(hamNispi)}`, kural: `${HK} · "${HARC_ADLARI.oran}"` });
    satirlar.push({
      metin: hamNispi < maktu ? `Nispi harç maktu tutarın altında; maktu ${tlMetni(maktu)} alınır` : `Maktu karar ve ilam harcı ${tlMetni(maktu)}; nispi harç ondan az olamaz, ${tlMetni(nispi)} alınır`,
      kural: `${HK} · "${HARC_ADLARI.maktu}"`,
    });
    if (hamNispi < maktu) uyarilar.push(`Nispi harç maktu tutarın altında kaldığı için peşin harç maktu tutarın ${bolen === 20 ? "yirmide biri" : "dörtte biri"} olarak hesaplandı; ofis teyidi gerekir.`);
  }

  if (tur === "pesin" && nispi !== null) {
    const p = oranlaKurus(nispi, 1, bolen);
    if (p === null) return hata("Tutar okunamadı.");
    satirlar.push({ metin: `Peşin harç = ${tlMetni(nispi)} / ${bolen} = ${tlMetni(p)}`, kural: `${HK} 28/1-a · karar ve ilam harcının ${bolen === 20 ? "yirmide biri" : "dörtte biri"}` });
    if (bolen === 20) uyarilar.push("Ölüm ve cismani zarar tazminat davalarında peşin harç, karar ve ilam harcının yirmide biridir (HK 28/1-a); diğer davalarda dörtte biridir.");
    return { ok: true, cikti: { buyuk: tlMetni(p), alt: "Dava açılırken yatırılacak peşin harç", satirlar, dayanak, uyarilar } };
  }

  if (nispi === null) {
    // istinaf / temyiz of a maktu decision: only the başvurma harcı
    const b = t(tur === "istinaf" ? HARC_ADLARI.istinaf : HARC_ADLARI.temyiz) as Kurus;
    satirlar.push({ metin: `${tur === "istinaf" ? "İstinaf" : "Temyiz"} başvurma harcı ${tlMetni(b)}`, kural: `${HK} · tarife` });
    uyarilar.push("Hüküm değeri yazılmadığı için yalnız başvurma harcı hesaplandı.");
    return { ok: true, cikti: { buyuk: tlMetni(b), alt: tur === "istinaf" ? "İstinaf başvurma harcı" : "Temyiz başvurma harcı", satirlar, dayanak, uyarilar } };
  }

  const pesin = oranlaKurus(nispi, 1, bolen);
  if (pesin === null) return hata("Tutar okunamadı.");
  const odenen = (yatan ?? pesin) as Kurus;
  satirlar.push({
    metin: yatan === null ? `Peşin harç ${tlMetni(pesin)} (nispi harcın ${bolen === 20 ? "yirmide biri" : "dörtte biri"}) yatırılmış sayıldı` : `Önceden yatan peşin harç ${tlMetni(odenen)}`,
    kural: `${HK} 28/1-a`,
  });
  const tamamlama = (nispi > odenen ? nispi - odenen : 0) as Kurus;
  const iade = (odenen > nispi ? odenen - nispi : 0) as Kurus;
  satirlar.push({ metin: `Tamamlanacak karar ve ilam harcı = ${tlMetni(nispi)} - ${tlMetni(odenen)} = ${tlMetni(tamamlama)}`, kural: `${HK} · karar ve ilam harcı` });
  if (iade > 0) uyarilar.push(`Yatan harç hesaplanandan ${tlMetni(iade)} fazla; fazlası iade istenebilir.`);

  if (tur === "karar") {
    return { ok: true, cikti: { buyuk: tlMetni(nispi), alt: "Karar ve ilam harcının tamamı", ikinci: tlMetni(tamamlama), ikinciAlt: "Yatan peşin harç düşüldükten sonra ödenecek", satirlar, dayanak, uyarilar } };
  }
  const b = t(tur === "istinaf" ? HARC_ADLARI.istinaf : HARC_ADLARI.temyiz) as Kurus;
  const toplam = (b + tamamlama) as Kurus;
  satirlar.push({ metin: `${tur === "istinaf" ? "İstinaf" : "Temyiz"} başvurma harcı ${tlMetni(b)}`, kural: `${HK} · "${tur === "istinaf" ? HARC_ADLARI.istinaf : HARC_ADLARI.temyiz}"` });
  satirlar.push({ metin: `Kanun yolu için ödenecek = ${tlMetni(b)} + ${tlMetni(tamamlama)} = ${tlMetni(toplam)}`, kural: "Toplam" });
  return { ok: true, cikti: { buyuk: tlMetni(toplam), alt: tur === "istinaf" ? "İstinaf yoluna başvururken ödenecek" : "Temyiz yoluna başvururken ödenecek", satirlar, dayanak, uyarilar } };
}
