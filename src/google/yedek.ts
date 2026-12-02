import { OFIS_ORTAMI } from "./ortamAdi";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { bakimYaz } from "../cekirdek/bakim";
import type { Getir, GetirYanit } from "./oauth";
import { hataCevir } from "./sheetsDb";
import { hataKoduMu, yedekAdimiMetni } from "../cekirdek/hata";

/**
 * The page's side of backup, restore and maintenance (hizmet/aktarici/yedek.mjs). Every call is the yönetici's alone;
 * the relay does the work, the page asks and shows what it answered.
 */
const DB_TABLO = "/aktarici/db/tablo";
const ORTAM = OFIS_ORTAMI;

export interface YedekKaydi {
  gun: string;
  zaman: string;
  kim: string;
  /** `dogrulanamadi`: written, but what was read back did not match. Never counted as a backup. */
  durum: "tamam" | "basarisiz" | "dogrulanamadi";
  ad?: string;
  bayt?: number;
  dosyaId?: string;
  hata?: string;
  /** Where a failed attempt stopped (anlik, foto, klasor, liste, oturum, bayt, tek-parca, geri-okuma, karsilastirma), the HTTP status when Google answered, and for a refused session address the NAMES of its query keys and the length of its id (never the values). */
  adim?: string;
  http?: number;
  oturumAnahtarlari?: string[];
  kimlikUzunlugu?: number;
  /** Which route wrote the file: the resumable one or a single piece. When the resumable one failed first, `oturumHatasi` says where and why. */
  yol?: "oturumlu" | "tek-parca";
  oturumHatasi?: { adim?: string; kod?: string; http?: number; oturumAnahtarlari?: string[]; kimlikUzunlugu?: number };
  oncekiAdim?: string;
  oncekiHata?: string;
  /** The second copy (a bucket in Belgium); absent when the feature is off. The Drive backup's own result is never changed by it. */
  ikinciKopya?: IkinciKopyaKaydi;
}
export interface IkinciKopyaKaydi {
  durum: "tamam" | "alinamadi";
  ad?: string;
  zaman: string;
  /** Why it did not work: yetki, kova_hata, zaten_var, baglanti, karsilastirma, kova_adi, kova_yasak. */
  neden?: string;
  ileti?: string;
}
export interface GeriYukleme {
  zaman: string;
  kim: string;
  /** The backup that was brought back. */
  ad: string;
  /** The backup of what was there before it. Absent when the database was empty. */
  once?: string | null;
  durum: "tamam" | "yarim";
  /** Maintenance was switched on by hand before the restore and stays on. */
  bakimAcikKaldi?: boolean;
  /** Workbooks in the backup this program does not open; they were skipped. */
  atlanan?: number;
}
export interface BakimDurumu {
  acik: boolean;
  neden: "" | "elle" | "geri_yukleme";
  kim: string;
  zaman: string;
}
export interface YedekDurumu {
  calisiyor?: { basladi: string; kim: string } | null;
  son?: YedekKaydi;
  sonBasarili?: YedekKaydi;
  sonGeriYukleme?: GeriYukleme;
  sonIndirme?: { zaman: string; kim: string; ad: string };
  bugunAlindi: boolean;
  /** A month has passed since anybody downloaded a backup to a computer. */
  indirmeGerekli: boolean;
  /** When the database was last written. */
  sonYazma: string;
  tablolar: { kitap: string; ad: string; satir: number }[];
  bakim: BakimDurumu;
}
export interface YedekDosyasi {
  id: string;
  ad: string;
  bayt: number;
  durum: YedekKaydi["durum"] | null;
  zaman: string | null;
  /** Older than what is kept. The program deletes nothing; the person may remove it in Drive. */
  fazla: boolean;
}
export interface YedekAlSonucu {
  /** Today's backup was already there (automatic start only). */
  zaten?: boolean;
  /** Somebody else's backup is running. */
  calisiyor?: boolean;
  son?: YedekKaydi;
}
export interface YedekKapisi {
  durum(): Promise<Sonuc<YedekDurumu>>;
  al(otomatik?: boolean): Promise<Sonuc<YedekAlSonucu>>;
  liste(): Promise<Sonuc<YedekDosyasi[]>>;
  indir(dosyaId: string): Promise<Sonuc<Blob>>;
  /** `onay` is the exact name of the file, so the person has seen which backup comes back. */
  geriYukle(dosyaId: string, onay: string, secenek?: { onceYedeksiz?: boolean }): Promise<Sonuc<GeriYukleme>>;
  bakim(acik: boolean): Promise<Sonuc<BakimDurumu>>;
}

type Govde = Record<string, unknown>;

function hata(durum: number, g: Govde | null): Sonuc<never> {
  const kod = String(g?.kod ?? "");
  const p: Record<string, string> = { ...(g?.yarim === true ? { yarim: "1" } : {}), ...(typeof g?.neden === "string" ? { neden: g.neden } : {}), ...(typeof g?.once === "string" ? { once: g.once } : {}), ...(typeof g?.dosya === "string" ? { dosya: g.dosya } : {}) };
  if (typeof g?.adim === "string") p["adim"] = yedekAdimiMetni(g.adim);
  const ek = Object.keys(p).length ? p : undefined;
  switch (kod) {
    case "yedek_yazilamadi":
    case "yedek_klasoru_yok":
    case "yedek_klasoru_copte":
    case "yedek_yok":
    case "yedek_bos":
    case "yedek_ortam":
    case "yedek_cok_buyuk":
    case "yedek_bozuk":
    case "zip_bozuk":
    case "yedek_dogrulanamadi":
    case "yedek_once_alinamadi":
    case "geri_yukleme_dogrulanamadi":
    case "geri_yukleme_yarim":
    case "yedek_izinli_yok":
    case "yedek_dosya_bozuk":
      return red(kod === "zip_bozuk" ? "yedek_bozuk" : kod, ek);
    case "drive_yasak":
    case "oturum_adresi":
      return red(kod, { ...(ek ?? {}), adim: yedekAdimiMetni(g?.adim) });
    case "onay_gerekli":
      // the program uses that code elsewhere for another sentence
      return red("geri_yukleme_onayi", ek);
    default: {
      const genel = hataCevir(durum, g);
      // a code the page does not know is never turned into "no connection": the code itself is shown (2.19.2)
      if (!genel.ok && genel.kod === "baglanti_yok" && kod !== "" && kod !== "baglanti_yok") return hataKoduMu(kod) ? red(kod, ek) : red("yedek_kod_bilinmiyor", { ...(ek ?? {}), kod, adim: yedekAdimiMetni(g?.adim) });
      return genel.ok || !ek ? genel : red(genel.kod, ek);
    }
  }
}

export function yedekAktarici(getir: Getir, kok = ""): YedekKapisi {
  async function gonder(yol: string, govde: Govde): Promise<GetirYanit | null> {
    try {
      return await getir(`${kok}${DB_TABLO}/${yol}`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ ortam: ORTAM, ...govde }) });
    } catch {
      return null;
    }
  }
  const govdeOku = async (y: GetirYanit): Promise<Govde | null> => {
    try {
      return (await y.json()) as Govde | null;
    } catch {
      return null;
    }
  };
  async function cagir(yol: string, govde: Govde = {}): Promise<Sonuc<Govde>> {
    const y = await gonder(yol, govde);
    if (!y) return red("baglanti_yok");
    const g = await govdeOku(y);
    return y.status >= 200 && y.status < 300 && g ? tamam(g) : hata(y.status, g);
  }
  return {
    async durum() {
      const s = await cagir("yedek-durum");
      if (!s.ok) return s;
      const d = s.deger as unknown as YedekDurumu;
      if (!d.bakim || !Array.isArray(d.tablolar)) return red("baglanti_yok");
      bakimYaz(d.bakim.acik === true);
      return tamam(d);
    },
    async al(otomatik = false) {
      const s = await cagir("yedek", otomatik ? { otomatik: true } : {});
      return s.ok ? tamam(s.deger as YedekAlSonucu) : s;
    },
    async liste() {
      const s = await cagir("yedek-liste");
      if (!s.ok) return s;
      return Array.isArray(s.deger.yedekler) ? tamam(s.deger.yedekler as YedekDosyasi[]) : red("baglanti_yok");
    },
    async indir(dosyaId) {
      const y = await gonder("yedek-indir", { dosyaId });
      if (!y) return red("baglanti_yok");
      if (y.status !== 200 || !y.arrayBuffer) return hata(y.status, await govdeOku(y));
      try {
        return tamam(new Blob([await y.arrayBuffer()], { type: "application/zip" }));
      } catch {
        return red("baglanti_yok");
      }
    },
    async geriYukle(dosyaId, onay, secenek) {
      const s = await cagir("geri-yukle", { dosyaId, onay, ...(secenek?.onceYedeksiz === true ? { onceYedeksiz: true } : {}) });
      if (!s.ok) {
        // a restore left half-way keeps the writes closed
        if (s.p?.yarim === "1") bakimYaz(true);
        return s;
      }
      const g = s.deger as unknown as GeriYukleme;
      bakimYaz(g.bakimAcikKaldi === true);
      return tamam(g);
    },
    async bakim(acik) {
      const s = await cagir("bakim", { acik });
      if (!s.ok) return s;
      const b = s.deger.bakim as BakimDurumu | undefined;
      if (!b) return red("baglanti_yok");
      bakimYaz(b.acik === true);
      return tamam(b);
    },
  };
}
