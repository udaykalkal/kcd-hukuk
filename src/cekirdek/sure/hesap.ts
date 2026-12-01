import type { HataKodu } from "../hata";
import { tarihOku } from "../tarih";
import type { Birim, Kural } from "./kurallar";
import { kuralBul, SURE_KURALLARI } from "./kurallar";
import { arifeMi, kapali, kapaliIsGunu, TATIL_VERISI, type TatilVerisi } from "./tatiller";
import { ayEkle, gunEkle, gunYaz, yilOku } from "./takvim";

export type TebligTuru = "fiziki" | "uets" | "tefhim" | "muhtar";

export interface SureGirdisi {
  kuralId: string;
  baslangic: string;
  tebligat: TebligTuru;
  n?: number;
  birim?: Birim;
  yazan?: { n: number; birim: Birim };
  ivedi?: boolean;
  tutuklu?: boolean;
  bugun: string;
}

export interface Uyari {
  kod: HataKodu;
  p?: Record<string, string>;
}

export interface SureAdimi {
  kod: string;
  p: Record<string, string>;
}

export interface SureSonucu {
  teblig: string;
  ham: string;
  kanuni: string;
  guvenli: string;
  islemGunu?: string;
  tartismali?: { tarih: string };
  adimlar: SureAdimi[];
  uyarilar: Uyari[];
  gecmis: "" | "guvenli" | "kanuni";
}

export interface Reddet {
  kod: HataKodu;
  p?: Record<string, string>;
  alanlar?: string[];
}

const BIRIMLER = new Set<Birim>(["gun", "hafta", "ay", "yil", "isgunu"]);

function reddet(kod: HataKodu, p?: Record<string, string>): Reddet {
  return p ? { kod, p } : { kod };
}

function isoGun(s: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const o = tarihOku(s);
  return o.ok ? o.deger : null;
}

function olumlu(n: number | undefined): n is number {
  return typeof n === "number" && Number.isInteger(n) && n > 0;
}

function birimYazi(b: string): string {
  if (b === "gun") return "gün";
  if (b === "hafta") return "hafta";
  if (b === "ay") return "ay";
  if (b === "yil") return "yıl";
  return "iş günü";
}

export function adimMetni(adim: SureAdimi): string {
  const tarih = adim.p.tarih ? gunYaz(adim.p.tarih) : "";
  // `olay` is set when the day counted from is not a service: the line names that day instead
  if (adim.kod === "teblig") return `${adim.p.olay ?? "Tebliğ"} ${tarih}`;
  if (adim.kod === "uets") return `UETS: ulaşma gününden sonraki 5. günün sonu → ${tarih}`;
  if (adim.kod === "sure")
    return `${adim.p.n} ${birimYazi(adim.p.birim ?? "")}, ${adim.p.olay ? "bu günü" : "tebliği"} izleyen günden işler (HMK m. 92) → ${tarih}`;
  if (adim.kod === "tatil") return `Hafta sonu veya tatil → ${tarih}`;
  if (adim.kod === "adli_tatil") return `Adli tatil uzatması → ${tarih}`;
  if (adim.kod === "guvenli") return `Güvenli gün → ${tarih}`;
  if (adim.kod === "islem") return `İşlem için en erken gün → ${tarih}`;
  return adim.kod;
}

function hamHesap(teblig: string, n: number, birim: Birim, cumartesi: boolean, veri: TatilVerisi): string {
  if (birim === "gun") return gunEkle(teblig, n);
  if (birim === "hafta") return gunEkle(teblig, 7 * n);
  if (birim === "ay") return ayEkle(teblig, n);
  if (birim === "yil") return ayEkle(teblig, 12 * n);
  let gun = teblig;
  let say = 0;
  while (say < n) {
    gun = gunEkle(gun, 1);
    const kapandi = cumartesi ? kapaliIsGunu(gun, veri) : kapali(gun, veri);
    if (!kapandi) say += 1;
  }
  return gun;
}

function ileriAcik(gun: string, veri: TatilVerisi): string {
  let g = gun;
  while (kapali(g, veri)) g = gunEkle(g, 1);
  return g;
}

function geriAcik(gun: string, veri: TatilVerisi): string {
  let g = gun;
  while (kapali(g, veri)) g = gunEkle(g, -1);
  return g;
}

function adliPencere(iso: string): boolean {
  const ay = Number(iso.slice(5, 7));
  const gun = Number(iso.slice(8, 10));
  return (ay === 7 && gun >= 20) || ay === 8;
}

/** The way of service that counts for this rule: a period that starts with another event has none (no UETS days). */
export function etkinTeblig(kural: Kural | null, tur: TebligTuru): TebligTuru {
  return kural?.baslar === "baska" ? "fiziki" : tur;
}

/** How the screens name the day the lawyer types: the service day, the day an e-tebligat arrived, or the rule's own event. */
export function gunEtiketi(kural: Kural | null, tur: TebligTuru): string {
  const etkin = etkinTeblig(kural, tur);
  if (etkin === "uets") return "Ulaşma günü";
  return kural?.baslar === "baska" ? kural.olay : "Tebliğ günü";
}

/**
 * One pure deadline calculation. The lawyer still decides the day that is saved.
 * Counting starts the day after tebliğ (HMK m. 92). UETS tebliğ is the end of the
 * 5th day after the address was reached, and that day comes only from the receipt.
 */
export function sureHesapla(
  girdi: SureGirdisi,
  kurallar: readonly Kural[] = SURE_KURALLARI,
  veri: TatilVerisi = TATIL_VERISI,
): SureSonucu | Reddet {
  const kural = kuralBul(girdi.kuralId, kurallar);
  if (!kural) return reddet("kural_yok");
  const baslangic = isoGun(girdi.baslangic);
  if (!baslangic) return reddet("baslangic_gecersiz");

  let n = kural.n;
  let birim = kural.birim;
  if (n === null || birim === null) {
    if (!olumlu(girdi.n) || !girdi.birim || !BIRIMLER.has(girdi.birim)) return reddet("sure_girilmeli");
    n = girdi.n;
    birim = girdi.birim;
  }

  const uyarilar: Uyari[] = [];
  const adimlar: SureAdimi[] = [];
  const ekle = (kod: HataKodu, p?: Record<string, string>) => {
    const u: Uyari = p ? { kod, p } : { kod };
    uyarilar.push(u);
  };

  const tebligat = etkinTeblig(kural, girdi.tebligat);
  let teblig = baslangic;
  if (tebligat === "uets") {
    teblig = gunEkle(baslangic, 5);
    ekle("uets_ulasma_gunu");
    adimlar.push({ kod: "uets", p: { tarih: teblig } });
  } else if (tebligat === "tefhim") {
    ekle("tefhim_gerekceli");
  }
  const olay: { olay?: string } = kural.baslar === "baska" ? { olay: kural.olay } : {};
  adimlar.push({ kod: "teblig", p: { tarih: teblig, ...olay } });

  const cumartesi = kural.cumartesiIsGunu === true;
  let ham = hamHesap(teblig, n, birim, cumartesi, veri);
  adimlar.push({ kod: "sure", p: { n: String(n), birim, tarih: ham, ...olay } });

  const yazan = girdi.yazan;
  if (kural.n !== null && yazan && olumlu(yazan.n) && BIRIMLER.has(yazan.birim)) {
    const h2 = hamHesap(teblig, yazan.n, yazan.birim, cumartesi, veri);
    const karsi = kural.karsi === true;
    if (karsi ? h2 > ham : h2 < ham) {
      ham = h2;
      ekle("belgedeki_sure_esas");
    } else if (h2 !== ham) ekle("belgedeki_sure_farkli");
  }

  let kanuni = ileriAcik(ham, veri);
  if (kanuni !== ham) adimlar.push({ kod: "tatil", p: { tarih: kanuni } });

  let tartismali: { tarih: string } | undefined;
  if (kural.tatil && adliPencere(kanuni)) {
    const tutukluMuaf = girdi.tutuklu === true && kural.tatil === "cmk";
    if (girdi.ivedi === true || tutukluMuaf) ekle("adli_tatil_uygulanmadi");
    else {
      const yil = yilOku(kanuni);
      if (kanuni !== ham && kanuni === `${yil}-07-20`) {
        tartismali = { tarih: `${yil}-07-20` };
        ekle("tartismali_20_temmuz", { yil: String(yil) });
      }
      const ek = kural.tatil === "cmk" ? 3 : 7;
      kanuni = ileriAcik(gunEkle(`${yil}-08-31`, ek), veri);
      ekle("adli_tatil_uzatti", { tarih: gunYaz(kanuni) });
      adimlar.push({ kod: "adli_tatil", p: { tarih: kanuni } });
    }
  }

  let guvenli = kural.guvenliN !== undefined ? geriAcik(gunEkle(teblig, kural.guvenliN), veri) : geriAcik(ham, veri);
  if (guvenli !== kanuni) adimlar.push({ kod: "guvenli", p: { tarih: guvenli } });

  let islemGunu: string | undefined;
  if (kural.karsi === true) {
    islemGunu = ileriAcik(gunEkle(kanuni, 1), veri);
    guvenli = islemGunu;
    ekle("karsi_taraf_suresi", { tarih: gunYaz(islemGunu) });
    adimlar.push({ kod: "islem", p: { tarih: islemGunu } });
  }

  if (arifeMi(kanuni, veri)) ekle("arife_son_gun", { tarih: gunYaz(kanuni) });
  if (guvenli !== kanuni && arifeMi(guvenli, veri)) ekle("arife_guvenli", { tarih: gunYaz(guvenli) });

  const eksik = new Set<number>();
  for (const gun of [teblig, kanuni]) {
    const yil = yilOku(gun);
    if (yil && !veri.tamYillar.includes(yil)) eksik.add(yil);
  }
  if (eksik.size) ekle("tatil_yili_eksik", { yil: [...eksik].sort((a, b) => a - b).join(", "), son: String(Math.max(...veri.tamYillar)) });
  if (kural.id.startsWith("iyuk_")) ekle("iyuk_tek_mahkeme");
  if (kural.uyari) ekle("kural_uyarisi", { metin: kural.uyari });
  if (kural.id === "hmk_cevap") ekle("ek_sure_istenebilir");
  if (kural.avukatOnayi === "hayir") ekle("onay_bekliyor");

  const bugun = isoGun(girdi.bugun);
  let gecmis: SureSonucu["gecmis"] = "";
  if (!kural.karsi && bugun && guvenli < bugun) {
    if (kanuni < bugun) {
      gecmis = "kanuni";
      ekle("kanuni_son_gun_gecmis", { tarih: gunYaz(kanuni) });
    } else {
      gecmis = "guvenli";
      ekle("guvenli_gun_gecmis", { tarih: gunYaz(kanuni) });
    }
  }

  const sonuc: SureSonucu = { teblig, ham, kanuni, guvenli, adimlar, uyarilar, gecmis };
  if (islemGunu) sonuc.islemGunu = islemGunu;
  if (tartismali) sonuc.tartismali = tartismali;
  return sonuc;
}

export function hesapMi(s: SureSonucu | Reddet): s is SureSonucu {
  return "kanuni" in s;
}
