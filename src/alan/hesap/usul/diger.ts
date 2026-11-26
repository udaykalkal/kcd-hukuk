import { type Kurus } from "../../../cekirdek/para";
import {
  ayEkle,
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
import { DAMGA, DAMGA_ADLARI, GIDER, GIDER_ADLARI, KAMU_GECIKME, TANIK, TANIK_ADLARI } from "./tablolar";

export interface GiderGirdisi {
  /** Number of tebligat (every taraf, and every further notice). */
  tebligat: number | null;
  /** Typed by the lawyer: bilirkişi, keşif, tanık and other costs the court asks. */
  bilirkisi: Kurus | null;
  kesif: Kurus | null;
  tanik: Kurus | null;
  diger: Kurus | null;
  /** Add the table's fixed dosya gideri. */
  dosyaGideri: boolean;
}

/** Gider avansı: tebligat and posta from the table, plus the costs the court's order names. */
export function giderAvansi(g: GiderGirdisi, okuma: TabloOkuma, yil: string): HesapDonus {
  const eksik = eksikSonuc(okuma, [{ tablo: GIDER, baslik: "Gider avansı tarifesi", adlar: g.dosyaGideri ? [GIDER_ADLARI.tebligat, GIDER_ADLARI.dosya] : [GIDER_ADLARI.tebligat] }], yil);
  if (eksik) return eksik;
  if (g.tebligat === null && g.bilirkisi === null && g.kesif === null && g.tanik === null && g.diger === null) return bekle();
  const tek = okuma.deger(GIDER, GIDER_ADLARI.tebligat) as Kurus;
  const satirlar: CiktiSatiri[] = [];
  let toplam = 0;
  if (g.tebligat !== null) {
    const t = g.tebligat * tek;
    if (!Number.isSafeInteger(t)) return hata("Tutar okunamadı.");
    toplam += t;
    satirlar.push({ metin: `${g.tebligat} tebligat × ${tlMetni(tek)} = ${tlMetni(t as Kurus)}`, kural: `HMK 120 · "${GIDER_ADLARI.tebligat}"` });
  }
  if (g.dosyaGideri) {
    const d = okuma.deger(GIDER, GIDER_ADLARI.dosya) as Kurus;
    toplam += d;
    satirlar.push({ metin: `Dosya gideri ${tlMetni(d)}`, kural: `HMK 120 · "${GIDER_ADLARI.dosya}"` });
  }
  for (const [ad, v] of [["Bilirkişi ücreti", g.bilirkisi], ["Keşif gideri", g.kesif], ["Tanık gideri", g.tanik], ["Diğer giderler", g.diger]] as const) {
    if (v === null) continue;
    toplam += v;
    satirlar.push({ metin: `${ad} ${tlMetni(v)}`, kural: "Mahkemenin ara kararı" });
  }
  if (!Number.isSafeInteger(toplam)) return hata("Tutar okunamadı.");
  satirlar.push({ metin: `Toplam gider avansı ${tlMetni(toplam as Kurus)}`, kural: "Toplam" });
  return { ok: true, cikti: { buyuk: tlMetni(toplam as Kurus), alt: "Yatırılacak gider avansı", satirlar, dayanak: [dayanakSatiri(okuma, GIDER, "Gider avansı tarifesi")], uyarilar: ["Avans mahkemenin istediği tutardır; kalanı yargılama sonunda iade edilir."] } };
}

/** Tanık ücreti: days × günlük ücret, plus yol gideri per kilometre for the round trip. */
export function tanikUcreti(tanik: number | null, gun: number | null, km: number | null, okuma: TabloOkuma, yil: string): HesapDonus {
  const eksik = eksikSonuc(okuma, [{ tablo: TANIK, baslik: "Tanık ücreti", adlar: km !== null && km > 0 ? [TANIK_ADLARI.gunluk, TANIK_ADLARI.yol] : [TANIK_ADLARI.gunluk] }], yil);
  if (eksik) return eksik;
  if (tanik === null || gun === null) return bekle();
  if (tanik < 1 || gun < 1) return hata("Tanık sayısı ve gün sayısı en az 1 olmalı.");
  const gunluk = okuma.deger(TANIK, TANIK_ADLARI.gunluk) as Kurus;
  const satirlar: CiktiSatiri[] = [];
  const kisi = gun * gunluk;
  satirlar.push({ metin: `${gun} gün × ${tlMetni(gunluk)} = ${tlMetni(kisi as Kurus)} (bir tanık)`, kural: `HMK 259 · "${TANIK_ADLARI.gunluk}"` });
  let yol = 0;
  if (km !== null && km > 0) {
    const kmUcret = okuma.deger(TANIK, TANIK_ADLARI.yol) as Kurus;
    yol = km * kmUcret;
    satirlar.push({ metin: `${km} km × ${tlMetni(kmUcret)} = ${tlMetni(yol as Kurus)} (bir tanık, gidiş-dönüş yol)`, kural: `HMK 259 · "${TANIK_ADLARI.yol}"` });
  }
  const bir = kisi + yol;
  const toplam = bir * tanik;
  if (!Number.isSafeInteger(toplam)) return hata("Tutar okunamadı.");
  satirlar.push({ metin: `${tanik} tanık × ${tlMetni(bir as Kurus)} = ${tlMetni(toplam as Kurus)}`, kural: "Toplam" });
  return { ok: true, cikti: { buyuk: tlMetni(toplam as Kurus), alt: `${tanik} tanık`, satirlar, dayanak: [dayanakSatiri(okuma, TANIK, "Tanık ücreti")], uyarilar: [] } };
}

export type DamgaTuru = "sozlesme" | "karar";

/** Damga vergisi: amount × rate, never above the table's ceiling (damga vergisi kanunu 1 sayılı tablo). */
export function damgaVergisi(tur: DamgaTuru, tutar: Kurus | null, okuma: TabloOkuma, yil: string): HesapDonus {
  const oranAd = tur === "sozlesme" ? DAMGA_ADLARI.sozlesme : DAMGA_ADLARI.karar;
  const azamiAd = tur === "sozlesme" ? DAMGA_ADLARI.sozlesmeAzami : DAMGA_ADLARI.kararAzami;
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
  return { ok: true, cikti: { buyuk: tlMetni(sonuc), alt: tur === "sozlesme" ? "Sözleşme damga vergisi" : "Karar damga vergisi", satirlar, dayanak: [dayanakSatiri(okuma, DAMGA, "Damga vergisi")], uyarilar: [] } };
}

// ---------------- kamu alacağı: gecikme zammı (6183 m. 51) ----------------

/** `iso` plus `n` days (n may be negative). */
function gunEkle(iso: string, n: number): string {
  return new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + n)).toISOString().slice(0, 10);
}
/** Whole months from `bas` and the days left over (a month is counted from the same day of the month). */
function ayGun(bas: string, bit: string): { ay: number; gun: number } {
  let ay = (Number(bit.slice(0, 4)) - Number(bas.slice(0, 4))) * 12 + Number(bit.slice(5, 7)) - Number(bas.slice(5, 7));
  while (ay > 0 && ayEkle(bas, ay) > bit) ay--;
  return { ay, gun: gunFarki(ayEkle(bas, ay), bit) };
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
  const { ay: tamAy, gun: artanGun } = ayGun(vade, odeme);
  for (let m = 0; m < tamAy; m++) {
    const bas = ayEkle(vade, m);
    const bit = ayEkle(vade, m + 1);
    const o = oranGunu(gunEkle(bas, 1));
    if (!o) return hata("Oran bulunamadı.");
    const son = kosular[kosular.length - 1];
    if (son && son.gun === 0 && son.a === o.a) {
      son.ay += 1;
      son.bit = bit;
    } else kosular.push({ a: o.a, b: o.b, ay: 1, gun: 0, bas, bit });
  }
  if (artanGun > 0) {
    const bas = ayEkle(vade, tamAy);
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
    // zam = ana × oran × (ay + gun/30)
    const z = oranlaKurus(ana, k.b * (k.ay * 30 + k.gun), 100_000 * 30);
    if (z === null) return hata("Tutar okunamadı.");
    toplam += z;
    satirlar.push({
      metin: `${trGun(k.bas)} - ${trGun(k.bit)}: ${k.ay > 0 ? `${k.ay} ay` : `${k.gun} gün`} × aylık ${yuzdeMetni(k.b)} = ${tlMetni(z)}`,
      kural: `6183 s. Kanun m. 51 · ${GZ_TABLO} (${trGun(k.a)} günü yürürlük)`,
    });
  }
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
        "Günlük oran (aylık oran / 30) tam olarak kullanıldı; vergi dairesi uygulamasında altı ondalığa yuvarlanıyorsa küçük kuruş farkları olabilir; tahsilat makbuzuyla karşılaştırın.",
      ],
    },
  };
}
