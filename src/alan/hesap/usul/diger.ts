import { gecikmeAyGun, gecikmeAySonu, gunlukZamKatsayisi } from "../vergi/gecikmeDonemi";
import { type Kurus } from "../../../cekirdek/para";
import {
  bekle,
  dayanakSatiri,
  eksikSonuc,
  gunFarki,
  hata,
  oranlaKurus,
  tlMetni,
  trGun,
  yuzdeAl,
  yuzdeMetni,
  type CiktiSatiri,
  type HesapDonus,
  type TabloOkuma,
} from "../ortak";
import { DAMGA, DAMGA_ADLARI, GIDER, GIDER_ADLARI, GIDER_TEBLIGAT_KATSAYISI, KAMU_GECIKME, TANIK, TANIK_ADLARI } from "./tablolar";

export interface GiderGirdisi {
  /** Number of taraf (each is served five tebligat by the tariff). */
  taraf: number | null;
  /** Typed by the lawyer: bilirkişi, keşif, tanık and other costs the court asks. */
  bilirkisi: Kurus | null;
  kesif: Kurus | null;
  tanik: Kurus | null;
  diger: Kurus | null;
}

const GIDER_TARIFE = "HMK 120 · HMK Gider Avansı Tarifesi (RG 28.10.2025, 33061) m. 4";

/**
 * Gider avansı by the official formula: 5 tebligat for each taraf at the PTT fee, plus the fixed amount for the other work
 * and acts (both from the table), plus the costs the court's order names.
 */
export function giderAvansi(g: GiderGirdisi, okuma: TabloOkuma, yil: string): HesapDonus {
  const eksik = eksikSonuc(okuma, [{ tablo: GIDER, baslik: "Gider avansı tarifesi", adlar: [GIDER_ADLARI.ptt, GIDER_ADLARI.diger] }], yil);
  if (eksik) return eksik;
  if (g.taraf === null) return bekle();
  if (g.taraf < 1) return hata("Taraf sayısı en az 1 olmalı.");
  const ptt = okuma.deger(GIDER, GIDER_ADLARI.ptt) as Kurus;
  const diger = okuma.deger(GIDER, GIDER_ADLARI.diger) as Kurus;
  const satirlar: CiktiSatiri[] = [];
  const tebligat = GIDER_TEBLIGAT_KATSAYISI * g.taraf * ptt;
  if (!Number.isSafeInteger(tebligat)) return hata("Tutar okunamadı.");
  let toplam = tebligat + diger;
  satirlar.push({ metin: `Tebligat ve posta: ${GIDER_TEBLIGAT_KATSAYISI} × ${g.taraf} taraf × ${tlMetni(ptt)} = ${tlMetni(tebligat as Kurus)}`, kural: `${GIDER_TARIFE} · "${GIDER_ADLARI.ptt}"` });
  satirlar.push({ metin: `Diğer iş ve işlemler ${tlMetni(diger)}`, kural: `${GIDER_TARIFE} · "${GIDER_ADLARI.diger}"` });
  for (const [ad, v] of [["Bilirkişi ücreti", g.bilirkisi], ["Keşif gideri", g.kesif], ["Tanık gideri", g.tanik], ["Diğer giderler", g.diger]] as const) {
    if (v === null) continue;
    toplam += v;
    satirlar.push({ metin: `${ad} ${tlMetni(v)}`, kural: "Mahkemenin ara kararı" });
  }
  if (!Number.isSafeInteger(toplam)) return hata("Tutar okunamadı.");
  satirlar.push({ metin: `Toplam gider avansı ${tlMetni(toplam as Kurus)}`, kural: "Toplam" });
  return { ok: true, cikti: { buyuk: tlMetni(toplam as Kurus), alt: "Yatırılacak gider avansı", satirlar, dayanak: [dayanakSatiri(okuma, GIDER, "Gider avansı tarifesi")], uyarilar: ["Avans mahkemenin istediği tutardır; kalanı yargılama sonunda iade edilir. Tarife her yıl Ekim'de yenilenir; Resmî tablolar'daki tutarların güncel olduğunu kontrol edin."] } };
}

/**
 * Tanık ücreti: the tariff gives a range for each day (130 - 200 TL) and the judge fixes the amount by the time lost
 * (HMK 265). The answer is the range for tanık × days; the real travel, lodging and food costs are added as typed.
 */
export function tanikUcreti(tanik: number | null, gun: number | null, gider: Kurus | null, okuma: TabloOkuma, yil: string): HesapDonus {
  const eksik = eksikSonuc(okuma, [{ tablo: TANIK, baslik: "Tanık ücreti", adlar: [TANIK_ADLARI.alt, TANIK_ADLARI.ust] }], yil);
  if (eksik) return eksik;
  if (tanik === null || gun === null) return bekle();
  if (tanik < 1 || gun < 1) return hata("Tanık sayısı ve gün sayısı en az 1 olmalı.");
  const alt = okuma.deger(TANIK, TANIK_ADLARI.alt) as Kurus;
  const ust = okuma.deger(TANIK, TANIK_ADLARI.ust) as Kurus;
  const satirlar: CiktiSatiri[] = [];
  const dusuk = tanik * gun * alt + (gider ?? 0);
  const yuksek = tanik * gun * ust + (gider ?? 0);
  if (!Number.isSafeInteger(yuksek)) return hata("Tutar okunamadı.");
  satirlar.push({ metin: `${tanik} tanık × ${gun} gün × ${tlMetni(alt)} = ${tlMetni((tanik * gun * alt) as Kurus)} (alt sınır)`, kural: `HMK 265 · "${TANIK_ADLARI.alt}"` });
  satirlar.push({ metin: `${tanik} tanık × ${gun} gün × ${tlMetni(ust)} = ${tlMetni((tanik * gun * ust) as Kurus)} (üst sınır)`, kural: `HMK 265 · "${TANIK_ADLARI.ust}"` });
  if (gider !== null) satirlar.push({ metin: `Yol, konaklama ve beslenme (belgeli gerçek gider) ${tlMetni(gider)}`, kural: "HMK 265 · tanığın gerçek giderleri ayrıca ödenir" });
  satirlar.push({ metin: `Toplam ${tlMetni(dusuk as Kurus)} ile ${tlMetni(yuksek as Kurus)} arasında`, kural: "Toplam" });
  return {
    ok: true,
    cikti: {
      buyuk: `${tlMetni(dusuk as Kurus)} - ${tlMetni(yuksek as Kurus)}`,
      alt: `${tanik} tanık · ${gun} gün · hâkim bu aralıkta belirler`,
      satirlar,
      dayanak: [dayanakSatiri(okuma, TANIK, "Tanık ücreti")],
      uyarilar: ["Günlük ücreti, tanığın kaybettiği zamana göre hâkim aralık içinde takdir eder (HMK 265; HMK Tanık Ücret Tarifesi). Yol, konaklama ve beslenme gideri tarifede kilometre tutarı olmadan, gerçek gider olarak ödenir."],
    },
  };
}

export type DamgaTuru = "sozlesme" | "karar" | "ihale";

const DAMGA_RAPOR: Record<DamgaTuru, { oran: string; azami: string; alt: string }> = {
  sozlesme: { oran: DAMGA_ADLARI.sozlesme, azami: DAMGA_ADLARI.sozlesmeAzami, alt: "Sözleşme damga vergisi" },
  karar: { oran: DAMGA_ADLARI.karar, azami: DAMGA_ADLARI.kararAzami, alt: "Karar damga vergisi" },
  ihale: { oran: DAMGA_ADLARI.ihale, azami: DAMGA_ADLARI.kararAzami, alt: "İhale kararı damga vergisi" },
};

/** Damga vergisi: amount × the paper's own rate, never above the table's ceiling (damga vergisi kanunu 1 sayılı tablo). */
export function damgaVergisi(tur: DamgaTuru, tutar: Kurus | null, okuma: TabloOkuma, yil: string): HesapDonus {
  const { oran: oranAd, azami: azamiAd, alt } = DAMGA_RAPOR[tur];
  const eksik = eksikSonuc(okuma, [{ tablo: DAMGA, baslik: "Damga vergisi", adlar: [oranAd, azamiAd] }], yil);
  if (eksik) return eksik;
  if (tutar === null) return bekle();
  const oran = okuma.deger(DAMGA, oranAd) as number;
  const azami = okuma.deger(DAMGA, azamiAd) as Kurus;
  const ham = yuzdeAl(tutar, oran);
  if (ham === null) return hata("Tutar okunamadı.");
  const satirlar: CiktiSatiri[] = [{ metin: `${tlMetni(tutar)} × ${yuzdeMetni(oran)} = ${tlMetni(ham)}`, kural: `488 s. Damga Vergisi Kanunu (1) sayılı tablo · "${oranAd}"` }];
  const sonuc = ham > azami ? azami : ham;
  if (ham > azami) satirlar.push({ metin: `Hesaplanan ${tlMetni(ham)} azami tutarı (${tlMetni(azami)}) aştığı için ${tlMetni(azami)} alınır`, kural: `"${azamiAd}"` });
  else satirlar.push({ metin: `Azami tutar ${tlMetni(azami)}; aşılmıyor`, kural: `"${azamiAd}"` });
  return { ok: true, cikti: { buyuk: tlMetni(sonuc), alt, satirlar, dayanak: [dayanakSatiri(okuma, DAMGA, "Damga vergisi")], uyarilar: [] } };
}

// ---------------- kamu alacağı: gecikme zammı (6183 m. 51) ----------------

/** `iso` plus `n` days (n may be negative). */
function gunEkle(iso: string, n: number): string {
  return new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + n)).toISOString().slice(0, 10);
}
const GZ_TABLO = "Gecikme zammı (aylık, dönemli)";

/**
 * Gecikme zammı on an amme alacağı: from the day after the vade to the payment day, the monthly rate in force for each
 * full month, and a fraction of a month by days (1/30 of the monthly rate per day) — 6183 m. 51. The timeline is cut where
 * the table's rate changes; each stretch is rounded once. Months are counted from the vade and keep the rate of their first
 * day; only the leftover days follow the rate by day (new rate from its effective day, that day included).
 */
export function kamuGecikmeZammi(ana: Kurus | null, vade: string | null, odeme: string | null, okuma: TabloOkuma, yil: string): HesapDonus {
  const oranlar = okuma.oranlar(KAMU_GECIKME);
  if (oranlar.length === 0) return { ok: false, metin: `${GZ_TABLO} ${yil} girilmedi · yönetici girer`, eksikTablo: true };
  if (ana === null || vade === null || odeme === null) return bekle();
  if (ana <= 0) return hata("Asıl alacak sıfırdan büyük olmalıdır.");
  if (vade < "2004-01-02") return hata("02.01.2004 öncesinde başlayan gecikmeler için dönem mevzuatı ayrıca değerlendirilmelidir.");
  if (odeme <= vade) return hata("Ödeme günü, vade gününden sonra olmalı.");
  const ilk = oranlar[0];
  if (!ilk || gunEkle(vade, 1) < ilk.a) return hata(`Oran, vadenin bulunduğu günde yürürlükte değil; tablonun ilk günü ${trGun(ilk?.a ?? vade)}.`);
  const satirlar: CiktiSatiri[] = [];
  let toplam = 0;
  const oranGunu = (gun: string): { a: string; b: number } | undefined => {
    const gecerli = oranlar.filter((o) => o.a <= gun);
    return gecerli[gecerli.length - 1];
  };
  // Whole months are counted from the vade; a month takes the rate in force on its first day, whatever happens inside it
  // (a rate change inside a month leaves that month at the old rate). Only the days left over at the end follow the
  // rate day by day, the new rate from its effective day on (that day included).
  interface Kosu { a: string; b: number; ay: number; gun: number; bas: string; bit: string }
  const kosular: Kosu[] = [];
  const { ay: tamAy, gun: artanGun } = gecikmeAyGun(vade, odeme);
  for (let m = 0; m < tamAy; m++) {
    const bas = gecikmeAySonu(vade, m);
    const bit = gecikmeAySonu(vade, m + 1);
    const o = oranGunu(gunEkle(bas, 1));
    if (!o) return hata("Oran bulunamadı.");
    const son = kosular[kosular.length - 1];
    if (son && son.gun === 0 && son.a === o.a) {
      son.ay += 1;
      son.bit = bit;
    } else kosular.push({ a: o.a, b: o.b, ay: 1, gun: 0, bas, bit });
  }
  if (artanGun === 30) {
    const bas = gecikmeAySonu(vade, tamAy);
    const o = oranGunu(gunEkle(bas, 1));
    if (!o) return hata("Oran bulunamadı.");
    kosular.push({ a: o.a, b: o.b, ay: 1, gun: 0, bas, bit: odeme });
  } else if (artanGun > 0) {
    const bas = gecikmeAySonu(vade, tamAy);
    const ilkGun = gunEkle(bas, 1);
    const kesim = oranlar.filter((o) => o.a > ilkGun && o.a <= odeme).map((o) => o.a);
    let bit0 = ilkGun;
    for (const sinir of [...kesim, gunEkle(odeme, 1)]) {
      const o = oranGunu(bit0);
      if (!o) return hata("Oran bulunamadı.");
      const gun = gunFarki(bit0, sinir);
      kosular.push({ a: o.a, b: o.b, ay: 0, gun, bas: gunEkle(bit0, -1), bit: gunEkle(sinir, -1) });
      bit0 = sinir;
    }
  }
  for (const k of kosular) {
    if (!Number.isSafeInteger(k.b) || k.b < 0) return hata("Aylık oran geçersiz.");
    const katsayi = Number(gunlukZamKatsayisi(k.b));
    const z = k.ay ? oranlaKurus(ana, k.b * k.ay, 100_000) : oranlaKurus(ana, katsayi * k.gun, 1_000_000);
    if (z === null) return hata("Tutar okunamadı.");
    toplam += z;
    satirlar.push({
      metin: `${trGun(k.bas)} - ${trGun(k.bit)}: ${k.ay > 0 ? `${k.ay} ay × aylık ${yuzdeMetni(k.b)}` : `${k.gun} gün × günlük katsayı ${(katsayi / 1_000_000).toFixed(6).replace(".", ",")} (aylık ${yuzdeMetni(k.b)})`} = ${tlMetni(z)}`,
      kural: `6183 s. Kanun m. 51 · ${GZ_TABLO} (${trGun(k.a)} günü yürürlük)`,
    });
  }
  if (toplam < 100) {
    toplam = 100;
    satirlar.push({ metin: "Asgari gecikme zammı 1,00 TL uygulandı.", kural: "6183 m.51/2" });
  }
  if (!Number.isSafeInteger(ana + toplam)) return hata("Toplam tutar hesap sınırını aşıyor.");
  satirlar.push({ metin: `Gecikme zammı ${tlMetni(toplam as Kurus)}; ödenecek toplam ${tlMetni((ana + toplam) as Kurus)}`, kural: "Toplam" });
  return {
    ok: true,
    cikti: {
      buyuk: tlMetni(toplam as Kurus),
      alt: `${gunFarki(vade, odeme)} gün`,
      ikinci: tlMetni((ana + toplam) as Kurus),
      ikinciAlt: "Asıl alacak ile toplam",
      satirlar,
      dayanak: [dayanakSatiri(okuma, KAMU_GECIKME, GZ_TABLO)],
      uyarilar: [
        "Her ay için ayrı oran uygulanır; ay kesri günlük hesaplanır (6183 m. 51). Ay, vade gününden itibaren sayıldı. Oran ay içinde değişirse o ay eski oranla hesaplanır; yeni oran, ay kesrindeki günlere yürürlük gününden başlayarak uygulanır.",
        "Günlük katsayı altı ondalığa yukarı tamamlanır. Otuz günlük ay kesrinde aylık oran esas alınır (Tahsilat Genel Tebliği Seri A Sıra No. 1).",
      ],
    },
  };
}
