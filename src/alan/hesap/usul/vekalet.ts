import { type Kurus } from "../../../cekirdek/para";
import { AAUT } from "../../../sema/yazi";
import {
  dayanakSatiri,
  dilimSatirlari,
  dilimleriOku,
  dilimliUcret,
  eksikSonuc,
  hata,
  oranlaKurus,
  SON_DILIM,
  tlMetni,
  type CiktiSatiri,
  type HesapDonus,
  type TabloOkuma,
} from "../ortak";
import { AAUT_DILIM, AAUT_MAKTU, ARB_ADLARI, ARB_DILIM, ARB_TURLERI, MAKTU_YERLER, arbIkiTaraf, arbTopla } from "./tablolar";

export type Yer = (typeof MAKTU_YERLER)[number];

const TARIFE = `${AAUT} m. 13`;

/** AAÜT m. 22: the share of the full fee a file in a series earns, by its place in the series. */
export function seriOrani(sira: number): number {
  if (sira <= 10) return 100;
  if (sira <= 50) return 50;
  if (sira <= 100) return 40;
  return 25;
}

interface Taraf {
  ad: string;
  ucret: Kurus;
  satirlar: CiktiSatiri[];
}

/** The fee on one amount: the tiers of the table, never below the maktu of the court, never above the amount itself. */
function taraf(ad: string, miktar: Kurus, maktu: Kurus, yer: string, dilimler: ReturnType<typeof dilimleriOku>): Taraf | null {
  if (!dilimler) return null;
  const d = dilimliUcret(miktar, dilimler);
  if (!d) return null;
  const satirlar: CiktiSatiri[] = [{ metin: `${ad}: ${tlMetni(miktar)} üzerinden`, kural: `${TARIFE} · nispi ücret` }, ...dilimSatirlari(d.satirlar, TARIFE)];
  let ucret: number = d.toplam;
  satirlar.push({ metin: `Nispi toplam ${tlMetni(d.toplam)}`, kural: "Dilimlerin toplamı" });
  if (ucret < maktu) {
    ucret = maktu;
    satirlar.push({ metin: `${yer} maktu ücreti ${tlMetni(maktu)} nispi toplamdan büyük; ${tlMetni(maktu)} alınır`, kural: `${TARIFE} · maktu alt sınır` });
  } else {
    satirlar.push({ metin: `Nispi toplam ${yer} maktu ücretinden (${tlMetni(maktu)}) küçük değil`, kural: `${TARIFE} · maktu alt sınır` });
  }
  if (ucret > miktar) {
    ucret = miktar;
    satirlar.push({ metin: `Ücret ${tlMetni(miktar)} tutarını aşamaz; ${tlMetni(miktar)} alınır`, kural: `${TARIFE} · kabul ya da ret edilen miktarı geçemez` });
  }
  return { ad, ucret: ucret as Kurus, satirlar };
}

export interface VekaletGirdi {
  yer: Yer;
  /** True: para alacağı (nispi). False: para ile ölçülemeyen iş (maktu). */
  nispi: boolean;
  /** Amount accepted for the plaintiff, and amount rejected (the defendant's side). */
  kabul: Kurus | null;
  ret: Kurus | null;
  /** Series (AAÜT m. 22): total files and this file's place. */
  seriToplam: number | null;
  seriSira: number | null;
  /** Karşı vekâlet: both sides are asked for and set against each other. */
  karsi: boolean;
}

const gerekenVekalet = (nispi: boolean) => [
  { tablo: AAUT_MAKTU, baslik: `${AAUT} maktu tutarları`, adlar: MAKTU_YERLER },
  ...(nispi ? [{ tablo: AAUT_DILIM, baslik: `${AAUT} nispi dilimleri`, adlar: ["Son dilim oranı"] }] : []),
];

/** Vekâlet ücreti by the AAÜT: maktu or nispi on the accepted / rejected amount, series, and the counter fee. */
export function vekaletUcreti(g: VekaletGirdi, okuma: TabloOkuma, yil: string): HesapDonus {
  const eksik = eksikSonuc(okuma, [{ tablo: AAUT_MAKTU, baslik: `${AAUT} maktu tutarları`, adlar: [g.yer] }, ...gerekenVekalet(g.nispi).slice(1)], yil);
  if (eksik) return eksik;
  const maktu = okuma.deger(AAUT_MAKTU, g.yer) as Kurus;
  const dayanak = [dayanakSatiri(okuma, AAUT_MAKTU, `${AAUT} maktu tutarları`)];
  const uyarilar: string[] = [`Tarife asgaridir; hâkim işin önemine göre ücreti artırabilir (${AAUT} m. 3).`];
  if (g.nispi) uyarilar.push(`Maddi tazminat davasında: kısmen redde karşı taraf vekili lehine ücret davacı vekili lehine olan ücreti geçemez (${AAUT} m. 13/3); davanın tamamen reddinde maktu ücret verilir (m. 13/4). Bu hesap bu iki sınırı uygulamaz; tazminat davasıysa elle kontrol edin.`);
  const tarafSatirlari: Taraf[] = [];

  if (g.nispi) {
    dayanak.push(dayanakSatiri(okuma, AAUT_DILIM, `${AAUT} nispi dilimleri`));
    const dilimler = dilimleriOku(okuma, AAUT_DILIM);
    const bir = (ad: string, m: Kurus): HesapDonus | null => {
      const t = taraf(ad, m, maktu, g.yer, dilimler);
      if (!t) return hata("Dilimler tutarı karşılamıyor; tabloda son dilim kalan tutarı alır, tabloyu kontrol edin.");
      tarafSatirlari.push(t);
      return null;
    };
    if (g.kabul !== null) {
      const r = bir("Davacı lehine (kabul edilen)", g.kabul);
      if (r) return r;
    }
    if (g.ret !== null) {
      const r = bir("Davalı lehine (reddedilen)", g.ret);
      if (r) return r;
    }
    if (g.karsi && tarafSatirlari.length < 2) return { ok: false, metin: "Karşı vekâlet için kabul edilen ve reddedilen tutarı birlikte yazın.", bekle: tarafSatirlari.length === 0 };
    if (tarafSatirlari.length === 0) return { ok: false, metin: "", bekle: true };
  } else {
    const ad = g.kabul !== null && g.ret === null ? "Davacı lehine" : g.ret !== null && g.kabul === null ? "Davalı lehine" : "Lehine hükmedilen taraf";
    tarafSatirlari.push({ ad, ucret: maktu, satirlar: [{ metin: `Para ile ölçülemeyen iş: ${g.yer} maktu ücreti ${tlMetni(maktu)}`, kural: `${TARIFE} · maktu` }] });
  }

  let satirlar = tarafSatirlari.flatMap((t) => t.satirlar);
  let ucretler = tarafSatirlari.map((t) => t.ucret);
  if (g.seriToplam !== null && g.seriSira !== null) {
    if (g.seriSira < 1 || g.seriSira > g.seriToplam) return hata("Dosyanın sırası, toplam dosya sayısını aşamaz.");
    const yuz = seriOrani(g.seriSira);
    const yeni: Kurus[] = [];
    const tamIlk = ucretler[0];
    const seri = tamIlk === undefined ? null : seriToplami(tamIlk, g.seriToplam);
    for (const u of ucretler) {
      const s = oranlaKurus(u, yuz, 100);
      if (s === null) return hata("Tutar okunamadı.");
      yeni.push(s);
    }
    satirlar = [...satirlar, { metin: `Seri dava: ${g.seriSira}. dosya için tam ücretin %${yuz}'i (${g.seriToplam} dosyanın ${g.seriSira}. sırası)`, kural: `${AAUT} m. 22` }];
    ucretler = yeni;
    if (seri) satirlar = [...satirlar, ...seri.satirlar, { metin: `${g.seriToplam} dosyanın tamamı için toplam ${tlMetni(seri.toplam)}`, kural: `${AAUT} m. 22 · ilk taraf ücreti üzerinden` }];
    uyarilar.push(`Duruşmalı işlerde seri dava indirimi için tüm duruşmaların aynı gün aynı mahkemede yapılması gerekir (${AAUT} m. 22).`);
  }

  const [ilk, ikinci] = ucretler;
  if (ilk === undefined) return hata("Hesaplanamadı.");
  if (ikinci !== undefined) {
    const fark = ilk - ikinci;
    const kimin = fark > 0 ? "davacı lehine" : fark < 0 ? "davalı lehine" : "iki taraf eşit";
    satirlar.push({ metin: `Davacı lehine ${tlMetni(ilk)}, davalı lehine ${tlMetni(ikinci)}; aradaki fark ${tlMetni(Math.abs(fark) as Kurus)} (${kimin})`, kural: `${TARIFE} · her taraf kendi haklılık oranında` });
    return {
      ok: true,
      cikti: { buyuk: tlMetni(ilk), alt: "Davacı lehine hükmedilecek ücret", ikinci: tlMetni(ikinci), ikinciAlt: "Davalı lehine hükmedilecek ücret", satirlar, dayanak, uyarilar },
    };
  }
  const ad = tarafSatirlari[0]?.ad ?? "";
  return { ok: true, cikti: { buyuk: tlMetni(ilk), alt: ad, satirlar, dayanak, uyarilar } };
}

/** Seri dava: the fee of every file of the series added up, by AAÜT m. 22. */
export function seriToplami(tamUcret: Kurus, toplam: number): { toplam: Kurus; satirlar: CiktiSatiri[] } | null {
  let sum = 0;
  const satirlar: CiktiSatiri[] = [];
  const bantlar: [number, number][] = [[1, 10], [11, 50], [51, 100], [101, Infinity]];
  for (const [bas, bit] of bantlar) {
    if (toplam < bas) break;
    const adet = Math.min(toplam, bit) - bas + 1;
    const yuz = seriOrani(bas);
    const biri = oranlaKurus(tamUcret, yuz, 100);
    if (biri === null) return null;
    sum += biri * adet;
    satirlar.push({ metin: `${bas}. - ${Math.min(toplam, bit)}. dosya: ${adet} × ${tlMetni(biri)} (tam ücretin %${yuz}'i) = ${tlMetni((biri * adet) as Kurus)}`, kural: `${AAUT} m. 22` });
  }
  return { toplam: sum as Kurus, satirlar };
}

const ARB = "Arabuluculuk Asgari Ücret Tarifesi (RG 26.12.2025, 33119)";

/**
 * Arabuluculuk ücreti. Agreement: the tiers on the settlement amount, never below the floor (9.000 TL; 13.000 TL for ticari
 * uyuşmazlık and ortaklığın giderilmesi). No agreement: the Birinci Kısım matrix by dispute kind and number of taraf, for the
 * first hour (two taraf: a fee for each; three to five: one fixed total). Taraflar pay equally.
 */
export function arabuluculukDilimli(anlasma: boolean, uyusmazlik: string, tutar: Kurus | null, taraf: number, okuma: TabloOkuma, yil: string): HesapDonus {
  if (!Number.isInteger(taraf) || taraf < 1) return hata("Taraf sayısı en az 1 olmalı.");
  const tur = ARB_TURLERI.find((t) => t.id === uyusmazlik);
  if (!tur) return { ok: false, metin: "", bekle: true };
  const ticariMi = tur.id === "ticari" || tur.id === "ortaklik";
  if (!anlasma) {
    if (taraf < 2) return hata("Anlaşma olmadığında tarife en az iki taraf için ücret verir.");
    if (taraf > 5) return hata("Tarifenin Birinci Kısım tablosu en çok beş taraf için ücret verir; daha fazla tarafta tarifeyi okuyup elle hesaplayın.");
  }
  const satirAdi = taraf === 2 ? arbIkiTaraf(tur.id) : arbTopla(taraf);
  const eksik = eksikSonuc(okuma, [{ tablo: ARB_DILIM, baslik: "Arabuluculuk ücreti dilimleri", adlar: anlasma ? [SON_DILIM] : [satirAdi] }], yil);
  if (eksik) return eksik;
  const dayanak = [dayanakSatiri(okuma, ARB_DILIM, "Arabuluculuk ücreti dilimleri")];
  const satirlar: CiktiSatiri[] = [];
  const uyarilar: string[] = ["Birden fazla arabulucu, seri uyuşmazlık ve kira bedeli esası bu hesapta yok; bunlar tarifede ayrı hükümlere bağlıdır."];
  let ucret: Kurus;
  let pay: number;
  if (anlasma) {
    if (tutar === null) return { ok: false, metin: "", bekle: true };
    const dilimler = dilimleriOku(okuma, ARB_DILIM);
    const d = dilimler ? dilimliUcret(tutar, dilimler) : null;
    if (!d) return hata("Dilimler okunamadı; tabloyu kontrol edin.");
    satirlar.push({ metin: `${tur.ad}; anlaşma tutarı ${tlMetni(tutar)}`, kural: `${ARB} · nispi ücret` }, ...dilimSatirlari(d.satirlar, ARB));
    ucret = d.toplam;
    // m. 7/7: after a settlement the fee cannot be below 9.000 TL; m. 7/6: 13.000 TL for ticari uyuşmazlık and ortaklığın giderilmesi.
    const asgariAd = ticariMi ? ARB_ADLARI.asgariTicari : ARB_ADLARI.asgariAnlasma;
    const asgari = okuma.deger(ARB_DILIM, asgariAd);
    if (asgari === undefined) {
      uyarilar.push(`"${asgariAd}" tabloda girilmedi; anlaşma bedeli küçükse ücret tarifedeki asgari tutarın altına inemez (${ARB} m. 7) · yönetici girer.`);
    } else if (ucret < asgari) {
      satirlar.push({ metin: `Nispi toplam ${tlMetni(ucret)} asgari ücretten (${tlMetni(asgari as Kurus)}) küçük; ${tlMetni(asgari as Kurus)} alınır`, kural: `${ARB} · "${asgariAd}"` });
      ucret = asgari as Kurus;
    }
    pay = Math.floor(ucret / taraf);
  } else {
    const fiyat = okuma.deger(ARB_DILIM, satirAdi) as Kurus;
    if (taraf === 2) {
      ucret = (fiyat * 2) as Kurus;
      pay = fiyat;
      satirlar.push({ metin: `${tur.ad}, 2 taraf: taraf başına ${tlMetni(fiyat)} × 2 = ${tlMetni(ucret)}`, kural: `${ARB} Birinci Kısım · "${satirAdi}"` });
    } else {
      ucret = fiyat;
      pay = Math.floor(ucret / taraf);
      satirlar.push({ metin: `${taraf} taraf: tarifedeki toplam ${tlMetni(ucret)}`, kural: `${ARB} Birinci Kısım · "${satirAdi}"` });
    }
    uyarilar.push("Anlaşma olmadığında ücret, ilk saat için tarifenin Birinci Kısım tablosundan alınır; ek saat varsa tarifenin ilgili hükmüne göre ayrıca eklenir (bu hesap yalnız ilk saati verir).");
  }
  const artik = ucret - pay * taraf;
  satirlar.push({ metin: `${taraf} taraf: kişi başı ${tlMetni(pay as Kurus)}${artik > 0 ? `; ${artik} kuruş artık ilk taraflara birer kuruş yazılır` : ""}`, kural: "Taraflar eşit pay öder" });
  return { ok: true, cikti: { buyuk: tlMetni(ucret), alt: anlasma ? "Anlaşma halinde ücret" : "Anlaşma olmadığında ücret", ikinci: tlMetni(pay as Kurus), ikinciAlt: "Taraf başına", satirlar, dayanak, uyarilar } };
}

/** İcra takibinde vekâlet ücreti: the nispi tiers on the takip miktarı, never below the icra dairesi maktu; three quarters when the debt is paid in the ödeme süresi. */
export function icraVekaletUcreti(takip: Kurus | null, sureIcindeOdendi: boolean, okuma: TabloOkuma, yil: string): HesapDonus {
  const eksik = eksikSonuc(okuma, [{ tablo: AAUT_MAKTU, baslik: `${AAUT} maktu tutarları`, adlar: ["İcra dairesi"] }, { tablo: AAUT_DILIM, baslik: `${AAUT} nispi dilimleri`, adlar: ["Son dilim oranı"] }], yil);
  if (eksik) return eksik;
  if (takip === null) return { ok: false, metin: "", bekle: true };
  const maktu = okuma.deger(AAUT_MAKTU, "İcra dairesi") as Kurus;
  const t = taraf("Alacaklı lehine", takip, maktu, "İcra dairesi", dilimleriOku(okuma, AAUT_DILIM));
  if (!t) return hata("Dilimler okunamadı; tabloyu kontrol edin.");
  const satirlar = [...t.satirlar];
  let ucret = t.ucret;
  if (sureIcindeOdendi) {
    const u = oranlaKurus(ucret, 3, 4);
    if (u === null) return hata("Tutar okunamadı.");
    satirlar.push({ metin: `Borç ödeme süresinde ödendiği için ücretin dörtte üçü: ${tlMetni(ucret)} × 3 / 4 = ${tlMetni(u)}`, kural: `${AAUT} m. 11` });
    ucret = u;
  }
  return {
    ok: true,
    cikti: {
      buyuk: tlMetni(ucret),
      alt: "İcra vekâlet ücreti",
      satirlar,
      dayanak: [dayanakSatiri(okuma, AAUT_MAKTU, `${AAUT} maktu tutarları`), dayanakSatiri(okuma, AAUT_DILIM, `${AAUT} nispi dilimleri`)],
      uyarilar: [`Tarife asgaridir; hâkim işin önemine göre ücreti artırabilir (${AAUT} m. 3).`],
    },
  };
}
