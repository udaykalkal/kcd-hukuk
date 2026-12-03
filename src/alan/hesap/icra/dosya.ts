import { kurusOku, type Kurus } from "../../../cekirdek/para";
import { faizHesapla } from "../../hukuk/faiz";
import { kismiOdemeliFaiz } from "../usul/faizKismi";
import { artikYilUyarisi, oranSecimiMi, oranSec, type FaizTuru } from "../usul/oranSec";
import { ICRA_ADLARI, ICRA_HARC } from "../usul/tablolar";
import { icraVekaletUcreti } from "../usul/vekalet";
import {
  dayanakSatiri,
  eksikSonuc,
  hata,
  oranlaKurus,
  tlMetni,
  trGun,
  yuzdeMetni,
  type CiktiSatiri,
  type HesapDonus,
  type HesapOnerisi,
  type TabloOkuma,
} from "../ortak";

export type Evre = "once" | "sonra" | "satis";

export const EVRELER: readonly { id: Evre; ad: string }[] = [
  { id: "once", ad: "Haciz öncesi" },
  { id: "sonra", ad: "Haciz sonrası" },
  { id: "satis", ad: "Satıştan sonra" },
];

export interface Tahsilat {
  /** ISO day. */
  gun: string;
  tutar: Kurus;
  evre: Evre;
}

export interface DosyaGirdisi {
  ana: Kurus;
  faizTuru: FaizTuru;
  /** Contract rate, yüzde binde (only for `sozlesme`). */
  elleOran: number | null;
  /** The day the interest runs from (vade, temerrüt); blank: no interest before the takip. */
  faizBaslangic: string | null;
  takipGunu: string;
  hesapGunu: string;
  /** İcra masrafları and the vekâlet ücreti typed or taken from their own calculators. */
  masraf: Kurus | null;
  vekalet: Kurus | null;
  /**
   * D-4: with `vekalet` empty the result carries an OFFER ("Tarifeye göre hesapla"); when the lawyer accepted it (`vekaletTarifeden`)
   * the fee is worked out by `icraVekaletUcreti` as its own line. A typed `vekalet` always wins; nothing changes by itself.
   */
  vekaletTarifeden?: boolean;
  /** The borç was paid within the ödeme süresi (the tariff's three quarters), asked only when the fee is worked out here. */
  vekaletSuredeOdendi?: boolean;
  /** Add the table's başvurma harcı to the masraf, and show the peşin harç with its set-off. */
  acilisHarci: boolean;
  tahsilatlar: readonly Tahsilat[];
  /** The stage whose tahsil harcı applies to what is still owed at `hesapGunu`. */
  bugunEvre: Evre;
}

const evreAdi = (e: Evre): string => EVRELER.find((x) => x.id === e)?.ad ?? e;
const TAHSIL: Record<Evre, string> = { once: ICRA_ADLARI.tahsilOnce, sonra: ICRA_ADLARI.tahsilSonra, satis: ICRA_ADLARI.tahsilSatis };
const HK = "492 s. Harçlar Kanunu";

/** Rate of the tahsil harcı for a stage, yüzde binde. The 2 % cezaevi harcı is the alacaklı's, never the debtor's (2548 s. Kanun m. 1). */
function harcOrani(okuma: TabloOkuma, e: Evre): number {
  return okuma.deger(ICRA_HARC, TAHSIL[e]) ?? 0;
}

/**
 * The tahsil rate of ONE collection: the rate of the tariff in force on the day it was paid (the harç is born when the money is paid),
 * not the rate of the calculation day (release 2.22, R-3). A reader that knows no days falls back to the calculation day's rate.
 */
function tahsilatOrani(okuma: TabloOkuma, e: Evre, gun: string): number | undefined {
  return okuma.gundeDeger ? okuma.gundeDeger(ICRA_HARC, TAHSIL[e], gun) : okuma.deger(ICRA_HARC, TAHSIL[e]);
}

const CEZAEVI_NOTU = "Cezaevi harcı (2548 s. Kanun m. 1) alacaklıdan kesilir, borçluya yüklenmez; bu tutara eklenmedi.";

/** Tahsil harcı of one collection at a stage: the harç is part of what is paid (see `icraDosyaHesabi`). */
export function tahsilHarci(tutar: Kurus | null, evre: Evre, okuma: TabloOkuma, yil: string): HesapDonus {
  const eksik = eksikSonuc(okuma, [{ tablo: ICRA_HARC, baslik: "İcra harçları", adlar: [TAHSIL[evre]] }], yil);
  if (eksik) return eksik;
  if (tutar === null) return { ok: false, metin: "", bekle: true };
  const tahsil = okuma.deger(ICRA_HARC, TAHSIL[evre]) ?? 0;
  const alacak = oranlaKurus(tutar, 100_000, 100_000 + tahsil);
  if (alacak === null) return hata("Tutar okunamadı.");
  const t = (tutar - alacak) as Kurus;
  const satirlar: CiktiSatiri[] = [
    { metin: `Tahsil harcı oranı ${yuzdeMetni(tahsil)}`, kural: `${HK} · "${TAHSIL[evre]}"` },
    { metin: `Ödenen ${tlMetni(tutar)} içinde alacağa ${tlMetni(alacak)} = ${tlMetni(tutar)} / (1 + ${yuzdeMetni(tahsil)})`, kural: "Harç ödenen tutarın içindedir" },
    { metin: `Tahsil harcı ${tlMetni(t)}`, kural: `${HK} · ${evreAdi(evre).toLocaleLowerCase("tr")}` },
  ];
  return { ok: true, cikti: { buyuk: tlMetni(t), alt: `${evreAdi(evre)} tahsil harcı`, ikinci: tlMetni(alacak), ikinciAlt: "Alacağa giden tutar", satirlar, dayanak: [dayanakSatiri(okuma, ICRA_HARC, "İcra harçları")], uyarilar: ["Harç, ödenen tutarın içinden ayrılacak biçimde hesaplandı; icra dairesinin dökümüyle karşılaştırın.", CEZAEVI_NOTU] } };
}

/**
 * The cover of an icra dosya on any day. Before the takip: the işlemiş faiz from the vade. After it: faiz on the principal
 * still owed, and every collection imputed by TBK 100 (masraf and vekâlet first, then faiz, then principal) after its
 * tahsil harcı. The harç is part of what the debtor pays: of a payment P, P × h / (1 + h) is harç and the
 * rest goes to the debt, so paying the whole "toplam borç" clears the file exactly. The peşin harç (binde 5 of the takip
 * amount) is paid by the alacaklı at the start and set off from the tahsil harcı: it changes what reaches the state, not
 * what the debtor pays. The cezaevi harcı is the alacaklı's (2548 s. Kanun m. 1) and is not in the debtor's total.
 */
export function icraDosyaHesabi(g: DosyaGirdisi, okuma: TabloOkuma, yil: string): HesapDonus {
  const adlar = [
    ...new Set([...g.tahsilatlar.map((t) => t.evre), g.bugunEvre].flatMap((e) => [TAHSIL[e]])),
    ...(g.acilisHarci ? [ICRA_ADLARI.basvurma, ICRA_ADLARI.pesin] : []),
  ];
  const eksik = eksikSonuc(okuma, [{ tablo: ICRA_HARC, baslik: "İcra harçları", adlar }], yil);
  if (eksik) return eksik;
  // every collection is charged the rate of its own day: a day the table says nothing for refuses (never a silent 0 %)
  const eksikGun = g.tahsilatlar.find((t) => tahsilatOrani(okuma, t.evre, t.gun) === undefined);
  if (eksikGun) return { ok: false, metin: `İcra harçları ${eksikGun.gun.slice(0, 4)} girilmedi · yönetici girer (${trGun(eksikGun.gun)} tarihli tahsilat için)`, eksikTablo: true };
  if (g.hesapGunu < g.takipGunu) return hata("Hesap günü, takip gününden önce olamaz.");
  if (g.faizBaslangic !== null && g.faizBaslangic > g.takipGunu) return hata("Faiz başlangıcı takip gününden sonra olamaz.");

  const sec = oranSec(g.faizTuru, g.elleOran, g.faizBaslangic ?? g.takipGunu, okuma, yil, g.hesapGunu);
  if (!oranSecimiMi(sec)) return sec;
  const satirlar: CiktiSatiri[] = [{ metin: `Asıl alacak ${tlMetni(g.ana)}`, kural: "Takip talebi" }];
  const dayanak = [sec.dayanak, dayanakSatiri(okuma, ICRA_HARC, "İcra harçları")];
  const uyarilar: string[] = [];

  let onceki = 0 as Kurus;
  if (g.faizBaslangic !== null && g.faizBaslangic < g.takipGunu) {
    const s = faizHesapla(g.ana, g.faizBaslangic, g.takipGunu, sec.oranlar, sec.ad);
    if (!s.ok) return s.kod === "oran_oncesi" ? hata(`Oran tablosunda ${trGun(s.p?.tarih ?? g.faizBaslangic)} öncesi için satır yok.`) : hata("Faiz hesaplanamadı.");
    onceki = s.deger.faiz;
    satirlar.push({ metin: `Takip öncesi işlemiş faiz: ${trGun(g.faizBaslangic)} - ${trGun(g.takipGunu)}, ${s.deger.gun} gün = ${tlMetni(onceki)}`, kural: `${sec.kural} · 365 gün üzerinden basit faiz` });
  }

  // the fee: a typed figure always wins; accepted, the tariff's own function works it out; otherwise only an offer is carried
  let vekalet = g.vekalet;
  const oneriler: HesapOnerisi[] = [];
  let tarifedenSatiri: CiktiSatiri | null = null;
  if (vekalet === null && g.vekaletTarifeden === true) {
    const takipMiktari = (g.ana + onceki) as Kurus;
    const v = icraVekaletUcreti(takipMiktari, g.vekaletSuredeOdendi === true, okuma, yil);
    if (!v.ok) return v;
    const k = kurusOku(v.cikti.buyuk.replace(/\s*TL$/, ""));
    if (!k.ok) return hata("Vekâlet ücreti okunamadı.");
    vekalet = k.deger;
    tarifedenSatiri = { metin: `İcra vekâlet ücreti (tarifeye göre hesaplandı): takip miktarı ${tlMetni(takipMiktari)} üzerinden ${tlMetni(k.deger)}${g.vekaletSuredeOdendi === true ? " (ödeme süresinde ödendiği için dörtte üçü)" : ""}`, kural: "Avukatlık asgari ücret tarifesi (AAÜT m. 13)" };
    dayanak.push(...v.cikti.dayanak);
  } else if (vekalet === null) {
    oneriler.push({ alan: "vekaletTarife", deger: "1", etiket: "Tarifeye göre hesapla", aciklama: "İcra vekâlet ücreti yazılmadı. İsterseniz avukatlık asgari ücret tarifesine göre hesaplanıp ayrı bir satır olarak eklenir; siz yazmadıkça hiçbir tutar kendiliğinden eklenmez." });
  }
  let masraf = (g.masraf ?? 0) + (vekalet ?? 0);
  if (g.masraf !== null) satirlar.push({ metin: `İcra masrafları ${tlMetni(g.masraf)}`, kural: "Masraf dökümü" });
  if (tarifedenSatiri) satirlar.push(tarifedenSatiri);
  else if (vekalet !== null) satirlar.push({ metin: `İcra vekâlet ücreti ${tlMetni(vekalet)}`, kural: "Avukatlık asgari ücret tarifesi" });
  let pesin: Kurus | null = null;
  if (g.acilisHarci) {
    const b = okuma.deger(ICRA_HARC, ICRA_ADLARI.basvurma) ?? 0;
    masraf += b;
    satirlar.push({ metin: `Başvurma harcı ${tlMetni(b as Kurus)}`, kural: `${HK} · "${ICRA_ADLARI.basvurma}"` });
    const oran = okuma.deger(ICRA_HARC, ICRA_ADLARI.pesin) ?? 0;
    const takipMiktari = (g.ana + onceki) as Kurus;
    pesin = oranlaKurus(takipMiktari, oran, 100_000);
    if (pesin === null) return hata("Tutar okunamadı.");
    satirlar.push({ metin: `Peşin harç = ${tlMetni(takipMiktari)} × ${yuzdeMetni(oran)} = ${tlMetni(pesin)} (takip miktarı: asıl alacak ve takip öncesi faiz)`, kural: `${HK} · "${ICRA_ADLARI.pesin}"` });
  }

  // The harç of each collection, then the net amount goes through TBK 100.
  const net: { gun: string; tutar: Kurus }[] = [];
  let harcToplam = 0;
  let tahsilToplam = 0;
  for (const t of [...g.tahsilatlar].sort((a, b) => (a.gun < b.gun ? -1 : a.gun > b.gun ? 1 : 0))) {
    if (t.gun <= g.takipGunu || t.gun > g.hesapGunu) return hata("Tahsilat günü, takip günü ile hesap günü arasında olmalı.");
    const h = tahsilatOrani(okuma, t.evre, t.gun) ?? 0;
    const alacakKismi = oranlaKurus(t.tutar, 100_000, 100_000 + h);
    if (alacakKismi === null) return hata("Tutar okunamadı.");
    const harc = (t.tutar - alacakKismi) as Kurus;
    harcToplam += harc;
    tahsilToplam += t.tutar;
    net.push({ gun: t.gun, tutar: alacakKismi });
    satirlar.push({ metin: `${trGun(t.gun)} tahsilat ${tlMetni(t.tutar)} (${evreAdi(t.evre).toLocaleLowerCase("tr")}): harç ${tlMetni(harc)} (${yuzdeMetni(h)}), alacağa ${tlMetni(alacakKismi)}`, kural: `${HK} · tahsil harcı, ${evreAdi(t.evre).toLocaleLowerCase("tr")}` });
  }

  let kalanAna = g.ana;
  let kalanFaiz = onceki;
  let kalanMasraf = masraf as Kurus;
  let fazla = 0 as Kurus;
  if (g.hesapGunu > g.takipGunu) {
    const k = kismiOdemeliFaiz({
      ana: g.ana,
      masraf: masraf as Kurus,
      onFaiz: onceki,
      baslangic: g.takipGunu,
      bitis: g.hesapGunu,
      oranlar: sec.oranlar,
      tablo: sec.ad,
      odemeler: net,
    });
    if (!k.ok) return k.kod === "oran_oncesi" ? hata("Oran tablosunda takip gününü kapsayan satır yok.") : hata("Tutar okunamadı.");
    satirlar.push(...k.deger.satirlar.slice(1));
    kalanAna = k.deger.kalanAna;
    kalanFaiz = k.deger.kalanFaiz;
    kalanMasraf = k.deger.kalanMasraf;
    fazla = k.deger.fazlaOdeme;
  }
  if (fazla > 0) uyarilar.push(`Tahsilat borçtan ${tlMetni(fazla)} fazla; fazlası borçluya iade edilir.`);
  const kalan = (kalanAna + kalanFaiz + kalanMasraf) as Kurus;
  const h = harcOrani(okuma, g.bugunEvre);
  const kalanHarc = oranlaKurus(kalan, h, 100_000);
  if (kalanHarc === null) return hata("Tutar okunamadı.");
  const toplam = (kalan + kalanHarc) as Kurus;
  satirlar.push({ metin: `Kalan borç ${tlMetni(kalan)}: anapara ${tlMetni(kalanAna)}, faiz ${tlMetni(kalanFaiz)}, masraf ve vekâlet ${tlMetni(kalanMasraf)}`, kural: `${trGun(g.hesapGunu)} itibarıyla` });
  satirlar.push({ metin: `${evreAdi(g.bugunEvre)} ödenirse tahsil harcı ${tlMetni(kalan)} × ${yuzdeMetni(h)} = ${tlMetni(kalanHarc)}`, kural: `${HK} · "${TAHSIL[g.bugunEvre]}"` });
  if (pesin !== null) {
    const tumHarc = harcToplam + kalanHarc;
    const net = (tumHarc > pesin ? tumHarc - pesin : 0) as Kurus;
    satirlar.push({ metin: `Tahsil harcından peşin harç düşülür: ${tlMetni(tumHarc as Kurus)} - ${tlMetni(pesin)} = ${tlMetni(net)} devlete ödenecek (borçlunun ödeyeceği toplam değişmez; peşin harç alacaklıya döner)`, kural: `${HK} · peşin harcın mahsubu` });
  }
  satirlar.push({ metin: `${trGun(g.hesapGunu)} günü borcu kapatmak için ${tlMetni(kalan)} + ${tlMetni(kalanHarc)} = ${tlMetni(toplam)}`, kural: "Toplam borç" });
  if (g.hesapGunu > g.takipGunu) uyarilar.push("Takipten sonra işleyen faiz yalnız kalan anapara üzerinden hesaplandı; işlemiş faize faiz işletilmez (TBK 121).");
  uyarilar.push("Harç, ödenen tutarın içinden ayrılacak biçimde hesaplandı; icra dairesinin dökümüyle karşılaştırın.");
  uyarilar.push(CEZAEVI_NOTU);
  const artik = artikYilUyarisi(g.faizBaslangic ?? g.takipGunu, g.hesapGunu);
  if (artik) uyarilar.push(artik);
  if (g.faizTuru === "sozlesme") uyarilar.push("Sözleşme faizinin azami sınırı ayrıca kontrol edilmelidir.");
  return {
    ok: true,
    cikti: {
      buyuk: tlMetni(toplam),
      alt: `${trGun(g.hesapGunu)} günü ödenecek toplam borç`,
      ...(tahsilToplam > 0 ? { ikinci: tlMetni(tahsilToplam as Kurus), ikinciAlt: `Yapılan tahsilat; ayrılan harç ${tlMetni(harcToplam as Kurus)}` } : {}),
      satirlar,
      dayanak,
      uyarilar,
      ...(oneriler.length > 0 ? { oneriler } : {}),
    },
  };
}
