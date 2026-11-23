import { baslikNorm } from "../../cekirdek/metin";
import type { HataKodu } from "../../cekirdek/hata";
import type { RowRef } from "../../cekirdek/kayit";
import { tarihOku } from "../../cekirdek/tarih";
import {
  gunEkle,
  hesapMi,
  kapali,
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
import { H } from "./baslik";
import type { SureDeposu, SureSatiri } from "./depo";
import { enErkenMetin, kapaliDurum, projeksiyon, sureliAdim, type SureGorunum } from "./is";
import { noYap, type Adim, type Hucre, type SurePlan } from "./plan";
import { istanbulDamga } from "./saat";

const KAYNAKLAR = new Set(["uygulama", "elle"]);
const KANAL_UETS = "UETS"; // katman: baslik-degil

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
    depo.ayarlar.some((a) => a.anahtar === `sureKuralOnayi.${k.id}`) ? { ...k, avukatOnayi: "evet" as const } : { ...k },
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
      tebligat: girdi.tebligat ?? "fiziki",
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
        [H.sorumlu]: (girdi.sorumlu ?? "").trim() || kim,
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
          tebligat: girdi.tebligat ?? "fiziki",
          ivedi: girdi.ivedi === true,
          tutuklu: girdi.tutuklu === true,
          n: girdi.n ?? null,
          birim: girdi.birim ?? null,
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
    adimlar.push({ tur: "yaz", ref: refSure(depo, mevcut.kayitNo), hucreler });
  }
  if (isAdimi) adimlar.push(isAdimi);
  const kirli: RowRef[] = [refSure(depo, yeniNo)];
  return planYap("sureBelirle", kim, simdi, adimlar, kirli, hesapUyarilari);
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
  if (!kisi || baslikNorm(kisi.rol) !== "AVUKAT") return red("avukat_degil"); // katman: baslik-degil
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
