import type { Kurus } from "../../cekirdek/para";
import type { HesapOkuma } from "../hukuk/hesapDonemi";
import { hesapYurut, type HesapGirdisi, type YurutSonuc } from "./hesapYurut";
import type { HesapOnerisi } from "./ortak";
import { paketMi, paketSonucu, type PaketParcasi } from "./paketler";
import { tarifeGunuSatiri } from "../hukuk/tarifeGunu";
import { hesapTanimi } from "./sorguKatalog";
import type { HesapOkumaci } from "./tabloOkumaci";

/**
 * Contract C-sonuc (release 2.20, task 20-K-06): the ONE shape of a calculation's answer, whichever of the three engines made
 * it. Nothing is recalculated: every text and figure is the engine's own printed one; the adapters only put them in order and
 * lift the amounts out of the lines that state one (`tutar`).
 */
export interface HesapAdimi {
  /** 1, 2, 3 … in the order printed. */
  no: number;
  /** The line exactly as the engine printed it. */
  ne: string;
  /** The calculation part of the line (before its last "=" and its figure), when the line has one. */
  formul?: string;
  /** The rule the step rests on (article, table row), as the engine named it; absent when the engine named none. */
  dayanak?: string;
  /** The figure the step arrives at: the one after its last " = " when the line ends in one, else the last figure of the line. Absent when the line states no money. */
  tutar?: Kurus;
  /** Every money figure of the line, in order (empty when none). */
  tutarlar: Kurus[];
}

export interface HesapKalemi {
  ad: string;
  /** As printed (`195.913,96 TL`, `3 yıl`). */
  deger: string;
  /** Set when the printed value is money. */
  tutar?: Kurus;
}

export interface HesapSonucu {
  ok: true;
  /** The one large figure, as printed. */
  buyuk: string;
  /** The same figure as money, when it is money. */
  buyukTutar?: Kurus;
  alt?: string;
  /** A second large figure (interest calculators: "Anapara ile toplam"). */
  ikinci?: { buyuk: string; alt?: string };
  kalemler: HesapKalemi[];
  adimlar: HesapAdimi[];
  dayanak: string[];
  uyarilar: string[];
  /** Every table the calculation read, with the period that answered. */
  okumalar: HesapOkuma[];
  /** An offer instead of a figure (D-4): pressing it sets the field and the calculation runs again. Nothing changes by itself. */
  oneriler?: HesapOnerisi[];
  /** A package's parts in order, each with its own full result or the reason it has none (20-K-08). */
  parcalar?: PaketParcasi[];
  /** The temporary figures this calculation used instead of an office table (20-K-09); each is also a line of `uyarilar`. */
  geciciDegerler: string[];
  /** "Tarife günü: 23.11.2026 (hesap günü)" for each tariff table read (D-3); a rule no lawyer has confirmed says so. */
  tarifeGunleri: string[];
}

/** The calculation cannot give a figure: it is waiting for typing (`bekle`), a table is not entered (`eksikTablo`), or it says why. */
export interface HesapReddi {
  ok: false;
  metin: string;
  bekle?: true;
  eksikTablo?: string | true;
  /** The form field the message is about (shown at that field). */
  alan?: string;
  /** A package whose headline part failed (R-6): the other parts are still shown as lines, with no headline, copy, print or save. */
  parcalar?: PaketParcasi[];
}

/** The note every result, paragraph, print and saved note carries for a temporary figure (20-K-09). */
export const geciciSatiri = (ad: string): string => `Resmî tablo yerine bu hesaba özel değer kullanıldı: ${ad}`;

const FIGUR = /-?\d{1,3}(?:\.\d{3})*,\d{2} TL/g;

function kurusa(f: string): Kurus {
  const eksi = f.startsWith("-");
  const [tam = "0", kurus = "0"] = f.replace("-", "").replace(" TL", "").replace(/\./g, "").split(",");
  const n = Number(tam) * 100 + Number(kurus);
  return (eksi ? -n : n) as Kurus;
}

/** Every money figure written in a line (`1.234,56 TL`), in order. */
export function tutarlariOku(metin: string): Kurus[] {
  return (metin.match(FIGUR) ?? []).map(kurusa);
}

function adim(no: number, ne: string, dayanak: string | undefined): HesapAdimi {
  const tutarlar = tutarlariOku(ne);
  const son = / = (-?\d{1,3}(?:\.\d{3})*,\d{2} TL)$/.exec(ne.trim());
  const tutar = son ? kurusa(son[1] ?? "") : tutarlar[tutarlar.length - 1];
  const bas = son ? ne.trim().slice(0, ne.trim().length - son[0].length) : "";
  const kesim = bas.lastIndexOf(": ");
  const formul = bas && /[×÷+−]|\s-\s/.test(bas) ? (kesim >= 0 ? bas.slice(kesim + 2) : bas).trim() : undefined;
  return { no, ne, ...(formul ? { formul } : {}), ...(dayanak ? { dayanak } : {}), ...(tutar !== undefined ? { tutar } : {}), tutarlar };
}

function buyukTutar(buyuk: string): Kurus | undefined {
  return /^-?\d{1,3}(?:\.\d{3})*,\d{2} TL$/.test(buyuk.trim()) ? kurusa(buyuk.trim()) : undefined;
}

function kalem(ad: string, deger: string): HesapKalemi {
  const tutar = buyukTutar(deger);
  return { ad, deger, ...(tutar !== undefined ? { tutar } : {}) };
}

/** The source of an expert-fee step ("Tarife ücreti … · <source>") is the rule that step rests on. */
const KAYNAKLI = /^Tarife ücreti .* · (.+)$/;

/** The one adapter over the three engines' answers. */
export function sonucaCevir(y: YurutSonuc, okumalar: HesapOkuma[], tarifeGunleri: string[] = [], gecici: string[] = []): HesapSonucu | HesapReddi {
  if (y.tur === "GEN") {
    const s = y.sonuc;
    if (!s.ok) return { ok: false, metin: s.metin, ...(s.eksikTablo ? { eksikTablo: s.eksikTablo } : {}), ...(s.alan ? { alan: s.alan } : {}) };
    const t = buyukTutar(s.sonuc.buyuk);
    return {
      ok: true,
      buyuk: s.sonuc.buyuk,
      ...(t !== undefined ? { buyukTutar: t } : {}),
      ...(s.sonuc.alt ? { alt: s.sonuc.alt } : {}),
      kalemler: (s.sonuc.kalemler ?? []).map((k) => kalem(k.ad, k.deger)),
      adimlar: s.satirlar.map((x, i) => adim(i + 1, x.ne, x.kural)),
      dayanak: [...s.dayanak],
      uyarilar: [...s.uyarilar, ...gecici.map(geciciSatiri)],
      geciciDegerler: gecici,
      okumalar,
      tarifeGunleri,
    };
  }
  if (y.tur === "MOD") {
    const s = y.sonuc;
    if (!s.ok) return { ok: false, metin: s.metin, ...(s.bekle ? { bekle: true as const } : {}), ...(s.eksikTablo ? { eksikTablo: true as const } : {}) };
    const c = s.cikti;
    const t = buyukTutar(c.buyuk);
    return {
      ok: true,
      buyuk: c.buyuk,
      ...(t !== undefined ? { buyukTutar: t } : {}),
      ...(c.alt ? { alt: c.alt } : {}),
      ...(c.ikinci ? { ikinci: { buyuk: c.ikinci, ...(c.ikinciAlt ? { alt: c.ikinciAlt } : {}) } } : {}),
      kalemler: [],
      adimlar: c.satirlar.map((x, i) => adim(i + 1, x.metin, x.kural)),
      dayanak: [...c.dayanak],
      uyarilar: [...c.uyarilar, ...gecici.map(geciciSatiri)],
      geciciDegerler: gecici,
      okumalar,
      ...(c.oneriler?.length ? { oneriler: [...c.oneriler] } : {}),
      tarifeGunleri,
    };
  }
  const s = y.sonuc;
  if (!s.ok) return { ok: false, metin: s.metin, ...(s.metin === "" ? { bekle: true as const } : {}) };
  const buyuk = s.buyuk ?? "";
  const t = buyukTutar(buyuk);
  return {
    ok: true,
    buyuk,
    ...(t !== undefined ? { buyukTutar: t } : {}),
    ...(s.alt ? { alt: s.alt } : {}),
    ...(s.ikinci ? { ikinci: { buyuk: s.ikinci, ...(s.ikinciAlt ? { alt: s.ikinciAlt } : {}) } } : {}),
    kalemler: [],
    adimlar: s.adimlar.map((x, i) => adim(i + 1, x, KAYNAKLI.exec(x)?.[1])),
    dayanak: [],
    uyarilar: gecici.map(geciciSatiri),
    geciciDegerler: gecici,
    okumalar,
    tarifeGunleri,
  };
}

/**
 * One calculation, one answer (contract C-sonuc): runs the calculator `id` on what was typed (`girdi`), reading every table
 * through `okuma` with the calculation day `gun`, and returns the answer in the one shape, or the reason there is none.
 * Make a fresh `okuma` for each calculation: `okumalar` lists everything that reader has read. An unknown id is refused.
 */
export function hesapSonucu(id: string, girdi: HesapGirdisi, okuma: HesapOkumaci, gun: string): HesapSonucu | HesapReddi {
  if (paketMi(id)) return paketSonucu(id, girdi, (parca, g) => hesapSonucu(parca, g, okuma, gun));
  const y = hesapYurut(id, girdi, okuma, gun);
  if (!y) return { ok: false, metin: `Bilinmeyen hesap: ${id}` };
  const gecersiz = okuma.geciciGecersiz();
  if (gecersiz.length > 0) return { ok: false, metin: `Bu hesaba özel değer okunamadı: ${gecersiz.join("; ")}. Rakamla yazın, örnek 250.000,00 ya da 24` };
  // a typed value in a field the office table feeds is a temporary figure too (the field's own label names it)
  const alanlar = hesapTanimi(id)?.alanlar ?? [];
  const ham = y.tur === "GEN" ? y.ham : girdi.alanlar;
  const alanGecici = alanlar.filter((a) => a.tablo && (girdi.alanlar[a.ad] ?? "").trim() !== "" && (!a.gorunur || a.gorunur({ ...girdi.alanlar, ...ham }))).map((a) => a.etiket);
  const gunler = [...new Set(okuma.tarifeGunleri().map((t) => tarifeGunuSatiri(t)))];
  return sonucaCevir(y, okuma.okumalar(), gunler, [...alanGecici, ...okuma.geciciKullanilan()]);
}
