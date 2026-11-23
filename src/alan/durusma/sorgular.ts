import { kayitAnahtari } from "../../cekirdek/kayit";
import { baglantilar, dosyaBul, metin, type DosyaDeposu } from "../dosya/depo";
import { katla } from "../ortak";
import { durusmalar, gunAdi, sonucluMu, type Durusma } from "./ortak";

export type GirdiTuru = "durusma" | "sure" | "gorev" | "toplanti";

export interface Girdi {
  tur: GirdiTuru;
  kayitNo: string;
  dosya: string;
  saat: string | null;
  tumGun: boolean;
  baslik: string;
  alt: string;
  yer: string;
  sorumlu: string;
  durum: "normal" | "sonucBekliyor" | "gecmis" | "tamam";
}

export interface Gun {
  tarih: string;
  girdiler: Girdi[];
}

export interface TakvimParam {
  gorunum: "hafta" | "ay" | "liste";
  tarih: string;
  turler?: readonly GirdiTuru[];
  kim?: string;
  buro?: string;
}

const gunEkle = (iso: string, n: number): string => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const pazartesi = (iso: string): string => gunEkle(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

/** Istanbul is UTC+3 all year: the local day and time of a clock reading, `YYYY-AA-GGTSS:DD`. */
export const yerelAn = (simdi: Date): string => new Date(simdi.getTime() + 3 * 3_600_000).toISOString().slice(0, 16);

/** The days a view shows: Monday–Sunday, the 6×7 month grid, or 28 days from this week's Monday. */
export function gunAraligi(gorunum: TakvimParam["gorunum"], tarih: string): string[] {
  if (gorunum === "hafta") return Array.from({ length: 7 }, (_, i) => gunEkle(pazartesi(tarih), i));
  if (gorunum === "ay") return Array.from({ length: 42 }, (_, i) => gunEkle(pazartesi(`${tarih.slice(0, 7)}-01`), i));
  return Array.from({ length: 28 }, (_, i) => gunEkle(pazartesi(tarih), i));
}

/** A hearing is waiting for its result when its start has passed and no result was entered. */
export function sonucBekliyor(h: Durusma, simdi: Date): boolean {
  if (sonucluMu(h.kayit) || h.tarih === "") return false;
  const baslangic = h.saat ? `${h.tarih}T${h.saat}` : `${h.tarih}T23:59`;
  return baslangic < yerelAn(simdi);
}

function durusmaGirdisi(d: DosyaDeposu, h: Durusma, simdi: Date, bugun: string): Girdi {
  const dosyaNo = baglantilar(h.kayit, "dosya")[0] ?? "";
  const dosya = dosyaBul(d, dosyaNo);
  const konu = metin(h.kayit, "konu") || dosyaNo;
  const muvekkil = dosya ? metin(dosya.kayit, "muvekkil") : "";
  return {
    tur: "durusma",
    kayitNo: h.kayit.kayitNo,
    dosya: dosyaNo,
    saat: h.saat || null,
    tumGun: h.saat === "",
    baslik: `Duruşma · ${konu}`,
    alt: `Duruşma · ${muvekkil}`,
    yer: metin(h.kayit, "mahkeme"),
    sorumlu: dosya ? metin(dosya.kayit, "sorumlu") : "",
    durum: sonucBekliyor(h, simdi) ? "sonucBekliyor" : h.tarih < bugun ? "gecmis" : "normal",
  };
}

/** The calendar of a range: hearings from both DURUŞMALAR and BİTEN. Süreler, görevler and toplantılar join with their slices. */
export function takvimAraligi(d: DosyaDeposu, p: TakvimParam, simdi: Date, bugun: string): Gun[] {
  const gunler = gunAraligi(p.gorunum, p.tarih);
  const turler = p.turler ?? ["durusma", "sure", "gorev", "toplanti"];
  const cikti: Gun[] = gunler.map((tarih) => ({ tarih, girdiler: [] }));
  if (turler.includes("durusma")) {
    for (const h of durusmalar(d)) {
      const gun = cikti.find((g) => g.tarih === h.tarih);
      if (!gun) continue;
      const dosyaNo = baglantilar(h.kayit, "dosya")[0] ?? "";
      const dosya = dosyaBul(d, dosyaNo);
      if (p.buro && (!dosya || katla(metin(dosya.kayit, "buro")) !== katla(p.buro))) continue;
      if (p.kim && !katla(`${metin(h.kayit, "katilan")} ${dosya ? metin(dosya.kayit, "sorumlu") : ""}`).includes(katla(p.kim))) continue;
      gun.girdiler.push(durusmaGirdisi(d, h, simdi, bugun));
    }
  }
  for (const g of cikti) g.girdiler.sort((a, b) => (a.saat ?? "").localeCompare(b.saat ?? "") || a.kayitNo.localeCompare(b.kayitNo));
  return p.gorunum === "liste" ? cikti.filter((g) => g.girdiler.length > 0) : cikti;
}

export interface ListeSatiri {
  kayitNo: string;
  tarih: string;
  gun: string;
  saat: string;
  mahkeme: string;
  dosyaNo: string;
  taraflar: string;
  sonuc?: string;
  sonucTuru?: string;
  sekme: "durusmalar" | "biten";
}

/** Upcoming hearings (today on, earliest first) or past ones (latest first; the year is the date's, not the tab's). */
export function durusmaListesi(d: DosyaDeposu, p: { gorunum: "yaklasan" | "biten"; yil?: number; dosya?: string; buro?: string }, bugun: string): ListeSatiri[] {
  const satirlar = durusmalar(d).filter((h) => {
    if (h.tarih === "") return false;
    if (p.gorunum === "yaklasan" ? h.tarih < bugun : h.tarih >= bugun) return false;
    if (p.yil !== undefined && Number(h.tarih.slice(0, 4)) !== p.yil) return false;
    const dosyaNo = baglantilar(h.kayit, "dosya")[0] ?? "";
    if (p.dosya && kayitAnahtari(dosyaNo) !== kayitAnahtari(p.dosya)) return false;
    if (p.buro && katla(metin(dosyaBul(d, dosyaNo)?.kayit ?? h.kayit, "buro")) !== katla(p.buro)) return false;
    return true;
  });
  satirlar.sort((a, b) => (p.gorunum === "yaklasan" ? 1 : -1) * `${a.tarih} ${a.saat}`.localeCompare(`${b.tarih} ${b.saat}`));
  return satirlar.map((h) => ({
    kayitNo: h.kayit.kayitNo,
    tarih: h.tarih,
    gun: gunAdi(h.tarih),
    saat: h.saat,
    mahkeme: metin(h.kayit, "mahkeme"),
    dosyaNo: metin(h.kayit, "esas"),
    taraflar: [metin(h.kayit, "davaci"), metin(h.kayit, "davali")].filter(Boolean).join(" / "),
    ...(metin(h.kayit, "sonuc") ? { sonuc: metin(h.kayit, "sonuc") } : {}),
    ...(metin(h.kayit, "sonucTur") ? { sonucTuru: metin(h.kayit, "sonucTur") } : {}),
    sekme: h.biten ? ("biten" as const) : ("durusmalar" as const),
  }));
}

/** Hearings whose time has passed with no result: they feed Bugün and the inbox item `durusma_sonuc_bekliyor`. */
export function sonucuBekleyenler(d: DosyaDeposu, simdi: Date): string[] {
  return durusmalar(d).filter((h) => sonucBekliyor(h, simdi)).map((h) => h.kayit.kayitNo);
}

/** The chain of ÖNCEKİ DURUŞMA links, oldest first; a missing link ends it and a loop is cut at the first repeat. */
export function durusmaZinciri(d: DosyaDeposu, kayitNo: string): { zincir: string[]; dongu: boolean } {
  const zincir: string[] = [];
  const gorulen = new Set<string>();
  let simdiki = durusmalar(d).find((h) => kayitAnahtari(h.kayit.kayitNo) === kayitAnahtari(kayitNo));
  let dongu = false;
  while (simdiki) {
    const a = kayitAnahtari(simdiki.kayit.kayitNo);
    if (gorulen.has(a)) {
      dongu = true;
      break;
    }
    gorulen.add(a);
    zincir.unshift(simdiki.kayit.kayitNo);
    const once = baglantilar(simdiki.kayit, "onceki")[0];
    simdiki = once ? durusmalar(d).find((h) => kayitAnahtari(h.kayit.kayitNo) === kayitAnahtari(once)) : undefined;
  }
  return { zincir, dongu };
}
