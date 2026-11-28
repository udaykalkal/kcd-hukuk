import { baslikNorm } from "../../cekirdek/metin";
import type { HataKodu } from "../../cekirdek/hata";
import type { RowRef } from "../../cekirdek/kayit";
import { tarihOku } from "../../cekirdek/tarih";
import { takvimHucresiIstek, takvimHucresiKimlik, takvimHucresiSecim } from "../../cekirdek/takvimHucresi";
import {
  gunEkle,
  hesapMi,
  kapali,
  etkinTeblig,
  kuralBul,
  sureHesapla,
  SURE_KURALLARI,
  TATIL_VERISI,
  type Birim,
  type Kural,
  type Reddet,
  type SureGirdisi,
  type TebligTuru,
} from "../../cekirdek/sure";
import { KANAL_UETS, ROL_AVUKAT } from "../../sema/yazi";
import { H } from "./baslik";
import type { SureDeposu, SureSatiri } from "./depo";
import { enErkenMetin, kapaliDurum, projeksiyon, sureliAdim, type SureGorunum } from "./is";
import { noYap, type Adim, type Hucre, type SurePlan } from "./plan";
import { istanbulDamga } from "./saat";
import { ayrintiAnahtariYaz } from "../takvimOrtak";
import { girdiYaz } from "../yazim";
import { OFIS_ONAY_ANAHTARI, ofisOnayliMi, sureAilesi } from "../../cekirdek/sure/onayAilesi";

const KAYNAKLAR = new Set(["uygulama", "elle"]);

export interface SureBelirleGirdi {
  kayitNo?: string;
  dosya?: string;
  kaynak: string;
  sonGun: string;
  guvenli?: string;
  kuralId?: string;
  baslangic?: string;
  tebligat?: TebligTuru;
  n?: number;
  birim?: Birim;
  yazan?: { n: number; birim: Birim };
  ivedi?: boolean;
  tutuklu?: boolean;
  baslik?: string;
  dayanak?: string;
  neden?: string;
  sorumlu?: string;
  /** The calendar choice: `ekle`, `ekle|AB,GCB` (extra invited teammates) or `yok`; absent leaves the cell as it is. */
  takvim?: string;
}

export interface SureTakvimSecimi {
  kayitNo: string;
  durum: "ekle" | "yok";
  kisiler?: string[];
}

export interface SureTakvimKimligi {
  kayitNo: string;
  takvimKimligi: string;
}

export interface TebligatGirdi {
  dosya: string;
  tebligTarihi: string;
  konu: string;
  kanal?: string;
  belge?: { ad: string; driveId: string };
  evrakKontrol: boolean;
  sure?: SureBelirleGirdi;
}

export interface SureTamamlaGirdi {
  kayitNo: string;
  uyap?: boolean;
}

export interface SureIptalGirdi {
  kayitNo: string;
  neden: string;
}

function red(kod: HataKodu, p?: Record<string, string>, alanlar?: string[]): Reddet {
  const r: Reddet = { kod };
  if (p) r.p = p;
  if (alanlar) r.alanlar = alanlar;
  return r;
}

function kurallar(depo: SureDeposu): Kural[] {
  return SURE_KURALLARI.map((k) =>
    depo.ayarlar.some((a) => a.anahtar === `sureKuralOnayi.${k.id}` || (a.anahtar === OFIS_ONAY_ANAHTARI && ofisOnayliMi(a.deger, sureAilesi(k.id).id))) ? { ...k, avukatOnayi: "evet" as const } : { ...k },
  );
}

function iso(s: string): string | null {
  const o = tarihOku(s);
  return o.ok ? o.deger : null;
}

function bos(s: string | undefined): boolean {
  return (s ?? "").trim() === "";
}

function sureBul(depo: SureDeposu, no: string): SureSatiri | null {
  return depo.sureler.find((s) => s.kayitNo === no) ?? null;
}

function sayi(no: string, onek: "E" | "T"): number {
  const m = new RegExp(`^${onek}-(\\d+)`, "i").exec(no.trim());
  return m?.[1] ? Number(m[1]) : 0;
}

function siradaki(depo: SureDeposu, onek: "E" | "T"): string {
  let en = onek === "E" ? depo.tavanE : depo.tavanT;
  const aday = [...depo.numaralar, ...depo.sureler.map((s) => s.kayitNo), ...depo.tebligatlar.map((t) => t.kayitNo)];
  for (const no of aday) en = Math.max(en, sayi(no, onek));
  return `${onek}-${String(en + 1).padStart(4, "0")}-${depo.cihaz}`;
}

function planYap(ad: string, kim: string, simdi: Date, adimlar: Adim[], kirli: RowRef[], uyarilar: HataKodu[]): SurePlan {
  const damga = istanbulDamga(simdi);
  const nolar = adimlar.map((a) => (a.tur === "ekle" ? a.kayitNo : a.ref.kayitNo));
  return { komutId: `${ad}:${nolar.join("+")}:${damga.iso}`, ad, kim, at: damga.iso, adimlar, kirli, uyarilar };
}

function tebligTuru(kanal: string | undefined): TebligTuru {
  if (kanal === KANAL_UETS) return "uets";
  if (kanal === "Tefhim") return "tefhim";
  if (kanal === "Muhtar / kapıya yapıştırma") return "muhtar";
  return "fiziki";
}

function karsiMi(liste: readonly Kural[], kuralId: string): boolean {
  return kuralBul(kuralId, liste)?.karsi === true;
}

function aciga(isoGun: string, ileri: boolean): string {
  let g = isoGun;
  while (kapali(g, TATIL_VERISI)) g = gunEkle(g, ileri ? 1 : -1);
  return g;
}

/** Hand-set güvenli gün: back to a working day, or the next working day for the other side's period. */
function elleGuvenli(son: string, karsi: boolean): string {
  return karsi ? aciga(gunEkle(son, 1), true) : aciga(son, false);
}

function kisaAd(depo: SureDeposu, kisa: string): string | null {
  return depo.ekip.find((e) => baslikNorm(e.ad) === baslikNorm(kisa))?.ad ?? null;
}

function refSure(depo: SureDeposu, no: string): RowRef {
  return { dosya: depo.yer.kayitlarDosya, sekmeId: depo.yer.sureler, kayitNo: noYap(no) };
}

export function sureBelirle(
  depo: SureDeposu,
  girdi: SureBelirleGirdi,
  simdi: Date,
  kim: string,
  secenek: { tebligatNo?: string } = {},
): SurePlan | Reddet {
  girdi = girdiYaz(girdi, "sure", { sorumlu: "sorumlu" }, depo.ekip.map((e) => e.ad));
  if (!KAYNAKLAR.has(girdi.kaynak)) return red("sure_kaynagi_gecersiz");
  const kayitNo = (girdi.kayitNo ?? "").trim();
  const mevcut = kayitNo ? sureBul(depo, kayitNo) : null;
  if (kayitNo && !mevcut) return red("sure_yok");
  if (mevcut && kapaliDurum(mevcut.durum)) return red("sure_kapali");

  const dosyaNo = mevcut?.dosya ?? (girdi.dosya ?? "").trim();
  if (!mevcut) {
    if (!depo.dosyalar.some((d) => d.kayitNo === dosyaNo)) return red("dosya_yok");
    if (bos(girdi.baslik)) return red("sure_turu_bos");
  }

  const son = iso(girdi.sonGun);
  if (!son) return red("tarih_gecersiz");
  let verilenGuvenli: string | null = null;
  if (girdi.guvenli !== undefined) {
    verilenGuvenli = iso(girdi.guvenli);
    if (!verilenGuvenli) return red("tarih_gecersiz", undefined, ["guvenli"]);
  }
  if (girdi.kaynak === "elle" && bos(girdi.neden)) return red("elle_neden_bos");

  const liste = kurallar(depo);
  const kuralId = (girdi.kuralId ?? "").trim();
  // a period that starts with another event keeps no UETS mark, whatever the screen or the tebligat says
  const tebligat = etkinTeblig(kuralBul(kuralId, liste), girdi.tebligat ?? "fiziki");
  let hesapUyarilari: HataKodu[] = [];
  let dayanak = (girdi.dayanak ?? "").trim();
  let karsi = karsiMi(liste, kuralId || mevcut?.kural || "");

  if (girdi.kaynak === "uygulama") {
    if (!kuralBul(kuralId, liste)) return red("kural_yok");
    const basHam = girdi.baslangic ?? "";
    const bas = iso(basHam);
    if (!basHam || !bas) return red("baslangic_gecersiz");
    const istek: SureGirdisi = {
      kuralId,
      baslangic: bas,
      tebligat,
      bugun: istanbulDamga(simdi).gun,
      ivedi: girdi.ivedi === true,
      tutuklu: girdi.tutuklu === true,
    };
    if (girdi.n !== undefined) istek.n = girdi.n;
    if (girdi.birim !== undefined) istek.birim = girdi.birim;
    if (girdi.yazan) istek.yazan = girdi.yazan;
    const hesap = sureHesapla(istek, liste, TATIL_VERISI);
    if (!hesapMi(hesap)) return hesap;
    if (hesap.kanuni !== son) return red("sure_tarihi_uyusmuyor", { hesap: hesap.kanuni });
    hesapUyarilari = hesap.uyarilar.map((u) => u.kod);
    const kural = kuralBul(kuralId, liste);
    if (!dayanak && kural) dayanak = kural.dayanak;
    karsi = kural?.karsi === true;
    if (verilenGuvenli === null) verilenGuvenli = hesap.guvenli;
  }

  const guvenli = verilenGuvenli ?? elleGuvenli(son, karsi);
  if (!karsi && guvenli > son) return red("guvenli_son_gunden_sonra");

  const damga = istanbulDamga(simdi);
  const baslik = mevcut ? mevcut.baslik : (girdi.baslik ?? "").trim();
  const yeniNo = mevcut?.kayitNo ?? siradaki(depo, "E");
  const gorunum: SureGorunum = { kayitNo: yeniNo, dosya: dosyaNo, baslik, sonGun: son, durum: mevcut?.durum ?? "Onaylandı" };
  const metin = enErkenMetin(projeksiyon(depo, gorunum, null), dosyaNo);
  const isAdimi = sureliAdim(depo, dosyaNo, metin);
  const adimlar: Adim[] = [];

  if (!mevcut) {
    const kural = kuralBul(kuralId, liste);
    const secim = takvimHucresiIstek("", girdi.takvim ?? "", (k) => kisaAd(depo, k));
    adimlar.push({
      tur: "ekle",
      sekme: { dosya: depo.yer.kayitlarDosya, sekmeId: depo.yer.sureler, tur: "sureler" },
      kayitNo: noYap(yeniNo),
      degerler: {
        [H.kayit]: yeniNo,
        [H.dosya]: dosyaNo,
        [H.tur]: baslik,
        [H.baslangic]: girdi.baslangic ?? "",
        [H.son]: son,
        [H.guvenli]: guvenli,
        [H.dayanak]: dayanak,
        [H.durum]: "Onaylandı",
        [H.sorumlu]: (girdi.sorumlu ?? "").trim() || depo.dosyalar.find((d) => d.kayitNo === dosyaNo)?.sorumlu || kim,
        [H.onaylayan]: kim,
        [H.onayTarihi]: damga.gun,
        [H.kaynak]: secenek.tebligatNo ?? "",
        [H.kural]: kuralId,
        [H.karsi]: kural?.karsi ? "Evet" : "",
        [H.sureKaynagi]: girdi.kaynak,
        [H.kim]: kim,
        [H.neZaman]: damga.iso,
        [H.neden]: (girdi.neden ?? "").trim(),
        [H.ayrinti]: JSON.stringify({
          tebligat,
          ivedi: girdi.ivedi === true,
          tutuklu: girdi.tutuklu === true,
          n: girdi.n ?? null,
          birim: girdi.birim ?? null,
          ...(secim ? { takvimKimligi: secim } : {}),
        }),
      },
    });
  } else {
    const hucreler: Hucre[] = [
      { alan: H.son, once: mevcut.sonGun, sonra: son },
      { alan: H.guvenli, once: mevcut.guvenli, sonra: guvenli },
      { alan: H.sureKaynagi, once: mevcut.sureKaynagi, sonra: girdi.kaynak },
      { alan: H.kim, once: mevcut.kim, sonra: kim },
      { alan: H.neZaman, once: mevcut.neZaman, sonra: damga.iso },
      { alan: H.neden, once: mevcut.neden, sonra: (girdi.neden ?? "").trim() },
    ];
    if (kuralId) hucreler.push({ alan: H.kural, once: mevcut.kural, sonra: kuralId });
    // another lawyer takes the deadline over (plan D17)
    const yeniSorumlu = (girdi.sorumlu ?? "").trim();
    if (yeniSorumlu && yeniSorumlu !== mevcut.sorumlu) hucreler.push({ alan: H.sorumlu, once: mevcut.sorumlu || null, sonra: yeniSorumlu });
    if (girdi.takvim !== undefined) {
      const ham = mevcut.ayrintiHam ?? "";
      const yeni = ayrintiAnahtariYaz(ham, "takvimKimligi", takvimHucresiIstek(mevcut.takvim, girdi.takvim, (k) => kisaAd(depo, k)));
      if (yeni === null) return red("alan_salt_okunur");
      if (yeni !== ham.trim()) hucreler.push({ alan: H.ayrinti, once: ham.trim() || null, sonra: yeni });
    }
    adimlar.push({ tur: "yaz", ref: refSure(depo, mevcut.kayitNo), hucreler });
  }
  if (isAdimi) adimlar.push(isAdimi);
  const kirli: RowRef[] = [refSure(depo, yeniNo)];
  return planYap("sureBelirle", kim, simdi, adimlar, kirli, hesapUyarilari);
}

/** "Yeniden aç" on a deadline marked done by mistake (plan D11). A cancelled one is not reopened here. */
export function sureGeriAc(depo: SureDeposu, girdi: { komutId: string; kayitNo: string }, simdi: Date, kim: string): SurePlan | Reddet {
  const mevcut = sureBul(depo, girdi.kayitNo.trim());
  if (!mevcut) return red("sure_yok");
  if (!/^(yapıldı|tamamland)/i.test(mevcut.durum.trim().toLocaleLowerCase("tr"))) return red("degisiklik_yok");
  const hucreler: Hucre[] = [
    { alan: H.durum, once: mevcut.durum, sonra: "Onaylandı" },
    { alan: H.tamamlayan, once: mevcut.tamamlayan, sonra: "" },
    { alan: H.tamamlanma, once: mevcut.tamamlanma, sonra: "" },
  ];
  const gorunum: SureGorunum = { kayitNo: mevcut.kayitNo, dosya: mevcut.dosya, baslik: mevcut.baslik, sonGun: mevcut.sonGun, durum: "Onaylandı" };
  const adimlar: Adim[] = [{ tur: "yaz", ref: refSure(depo, mevcut.kayitNo), hucreler }];
  const isAdimi = sureliAdim(depo, mevcut.dosya, enErkenMetin(projeksiyon(depo, gorunum, null), mevcut.dosya));
  if (isAdimi) adimlar.push(isAdimi);
  return planYap("sureGeriAc", kim, simdi, adimlar, [refSure(depo, mevcut.kayitNo)], []);
}

export function sureTamamla(depo: SureDeposu, girdi: SureTamamlaGirdi, simdi: Date, kim: string): SurePlan | Reddet {
  const mevcut = sureBul(depo, girdi.kayitNo.trim());
  if (!mevcut) return red("sure_yok");
  if (kapaliDurum(mevcut.durum)) return red("sure_kapali");
  const damga = istanbulDamga(simdi);
  const hucreler: Hucre[] = [
    { alan: H.durum, once: mevcut.durum, sonra: "Yapıldı" },
    { alan: H.tamamlayan, once: mevcut.tamamlayan, sonra: kim },
    { alan: H.tamamlanma, once: mevcut.tamamlanma, sonra: damga.gun },
  ];
  if (girdi.uyap) hucreler.push({ alan: H.uyap, once: mevcut.uyap, sonra: `${kim} · ${damga.yaz}` });
  const gorunum: SureGorunum = { kayitNo: mevcut.kayitNo, dosya: mevcut.dosya, baslik: mevcut.baslik, sonGun: mevcut.sonGun, durum: "Yapıldı" };
  const metin = enErkenMetin(projeksiyon(depo, gorunum, null), mevcut.dosya);
  const adimlar: Adim[] = [{ tur: "yaz", ref: refSure(depo, mevcut.kayitNo), hucreler }];
  const isAdimi = sureliAdim(depo, mevcut.dosya, metin);
  if (isAdimi) adimlar.push(isAdimi);
  return planYap("sureTamamla", kim, simdi, adimlar, [], []);
}

export function sureIptal(depo: SureDeposu, girdi: SureIptalGirdi, simdi: Date, kim: string): SurePlan | Reddet {
  const mevcut = sureBul(depo, girdi.kayitNo.trim());
  if (!mevcut) return red("sure_yok");
  if (kapaliDurum(mevcut.durum)) return red("sure_kapali");
  if (bos(girdi.neden)) return red("iptal_nedeni_bos");
  const damga = istanbulDamga(simdi);
  const hucreler = [
    { alan: H.durum, once: mevcut.durum, sonra: "İptal" },
    { alan: H.neden, once: mevcut.neden, sonra: `İptal: ${girdi.neden.trim()}` },
    { alan: H.kim, once: mevcut.kim, sonra: kim },
    { alan: H.neZaman, once: mevcut.neZaman, sonra: damga.iso },
  ];
  const gorunum: SureGorunum = { kayitNo: mevcut.kayitNo, dosya: mevcut.dosya, baslik: mevcut.baslik, sonGun: mevcut.sonGun, durum: "İptal" };
  const metin = enErkenMetin(projeksiyon(depo, gorunum, null), mevcut.dosya);
  const adimlar: Adim[] = [{ tur: "yaz", ref: refSure(depo, mevcut.kayitNo), hucreler }];
  const isAdimi = sureliAdim(depo, mevcut.dosya, metin);
  if (isAdimi) adimlar.push(isAdimi);
  return planYap("sureIptal", kim, simdi, adimlar, [refSure(depo, mevcut.kayitNo)], []);
}

function belgeBag(driveId: string | undefined): string {
  if (!driveId) return "";
  return `https://drive.google.com/file/d/${driveId}/view`;
}

export function tebligatKaydet(depo: SureDeposu, girdi: TebligatGirdi, simdi: Date, kim: string): SurePlan | Reddet {
  const dosyaNo = girdi.dosya.trim();
  if (!depo.dosyalar.some((d) => d.kayitNo === dosyaNo)) return red("dosya_yok");
  if (!iso(girdi.tebligTarihi)) return red("tarih_gecersiz");
  if (bos(girdi.konu)) return red("konu_bos");
  if (girdi.evrakKontrol !== true) return red("evrak_kontrol_yok");

  const tNo = siradaki(depo, "T");
  const damga = istanbulDamga(simdi);
  let surePlan: SurePlan | null = null;
  if (girdi.sure) {
    const ic: SureBelirleGirdi = {
      ...girdi.sure,
      dosya: dosyaNo,
      baslangic: girdi.sure.baslangic ?? girdi.tebligTarihi,
      tebligat: tebligTuru(girdi.kanal),
    };
    const sonuc = sureBelirle(depo, ic, simdi, kim, { tebligatNo: tNo });
    if (!("adimlar" in sonuc)) return red(sonuc.kod, sonuc.p, ["sure"]);
    surePlan = sonuc;
  }
  const sureNo = surePlan?.adimlar.find((a) => a.tur === "ekle" && a.sekme.tur === "sureler");
  const eNo = sureNo && sureNo.tur === "ekle" ? sureNo.kayitNo : "";
  const ekle: Adim = {
    tur: "ekle",
    sekme: { dosya: depo.yer.kayitlarDosya, sekmeId: depo.yer.tebligat, tur: "tebligat" },
    kayitNo: noYap(tNo),
    degerler: {
      [H.kayit]: tNo,
      [H.dosya]: dosyaNo,
      [H.teblig]: girdi.tebligTarihi,
      [H.konu]: girdi.konu.trim(),
      [H.kaynak]: girdi.kanal ?? "",
      [H.belge]: belgeBag(girdi.belge?.driveId),
      [H.sureKayit]: eNo,
      [H.durum]: surePlan ? "Onaylandı" : "Bekliyor",
      [H.evrak]: `${kim} · ${damga.yaz} ${damga.saat}`,
    },
  };
  const adimlar = [ekle, ...(surePlan?.adimlar ?? [])];
  return planYap("tebligatKaydet", kim, simdi, adimlar, surePlan?.kirli ?? [], surePlan?.uyarilar ?? []);
}

export function sureKuraliOnayla(depo: SureDeposu, girdi: { kuralId: string }, simdi: Date, kim: string): SurePlan | Reddet {
  if (!kuralBul(girdi.kuralId)) return red("kural_yok");
  const kisi = depo.ekip.find((e) => e.ad === kim.trim());
  if (!kisi || baslikNorm(kisi.rol) !== ROL_AVUKAT) return red("avukat_degil");
  const anahtar = `sureKuralOnayi.${girdi.kuralId}`;
  if (depo.ayarlar.some((a) => a.anahtar === anahtar)) return red("degisiklik_yok");
  const damga = istanbulDamga(simdi);
  const deger = JSON.stringify({ kim, tarih: damga.gun });
  const adim: Adim = {
    tur: "ekle",
    sekme: { dosya: depo.yer.baglantiDosya, sekmeId: depo.yer.ayarlar, tur: "ayarlar" },
    kayitNo: noYap(anahtar),
    degerler: { [H.anahtar]: anahtar, [H.deger]: deger },
  };
  return planYap("sureKuraliOnayla", kim, simdi, [adim], [], []);
}

function takvimHucreYaz(depo: SureDeposu, no: string, yeni: string, ad: string, simdi: Date, kim: string, kirli: boolean): SurePlan | Reddet {
  const mevcut = sureBul(depo, no.trim());
  if (!mevcut) return red("sure_yok");
  const ham = mevcut.ayrintiHam ?? "";
  const sonra = ayrintiAnahtariYaz(ham, "takvimKimligi", yeni);
  if (sonra === null) return red("alan_salt_okunur");
  if (sonra === ham.trim()) return red("degisiklik_yok");
  const r = refSure(depo, mevcut.kayitNo);
  return planYap(ad, kim, simdi, [{ tur: "yaz", ref: r, hucreler: [{ alan: H.ayrinti, once: ham.trim() || null, sonra }] }], kirli ? [r] : [], []);
}

/** The "Takvime ekle / Takvimden çıkar" choice of a süre: only the cell changes, the record is marked dirty. */
export function sureTakvimSecimiYaz(depo: SureDeposu, g: SureTakvimSecimi, simdi: Date, kim: string): SurePlan | Reddet {
  const mevcut = sureBul(depo, g.kayitNo.trim());
  if (!mevcut) return red("sure_yok");
  const kisiler = (g.kisiler ?? []).flatMap((k) => {
    const kisa = kisaAd(depo, k);
    return kisa ? [kisa] : [];
  });
  return takvimHucreYaz(depo, g.kayitNo, takvimHucresiSecim(mevcut.takvim, g.durum, kisiler), "sureTakvimSecimiYaz", simdi, kim, true);
}

/** Written by the reconciler after it made an event; it never marks the row dirty again (no loop). */
export function sureTakvimKimligiYaz(depo: SureDeposu, g: SureTakvimKimligi, simdi: Date, kim: string): SurePlan | Reddet {
  const mevcut = sureBul(depo, g.kayitNo.trim());
  if (!mevcut) return red("sure_yok");
  if (bos(g.takvimKimligi)) return red("takvim_kimligi_bos");
  return takvimHucreYaz(depo, g.kayitNo, takvimHucresiKimlik(mevcut.takvim, g.takvimKimligi.trim()), "sureTakvimKimligiYaz", simdi, kim, false);
}
