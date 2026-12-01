import type { Deger } from "../../cekirdek/kayit";
import type { AlanBaslik } from "../../sema/baslik";
import { TUR } from "../../sema/tur";
import { MASRAF_DEFTER_ALAN } from "../../sema/masraf";
import { ANLASMA_ALAN, TAHSILAT_ALAN, TAKSIT_ALAN } from "../../sema/gelir";
import { AYAR_ALAN, EKIP_ALAN } from "../../sema/baglanti";
import { BELGE_ALAN, EMSAL_ALAN, GOREV_ALAN, HATA_ALAN, OZET_ALAN, YAZISMA_ALAN } from "../../sema/kayitlar";
import { ARABULUCULUK_ALAN, DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN, SORUSTURMA_ALAN } from "../../sema/listeler";
import { kayitNoDuzelt } from "../../cekirdek/kayit";
import { kurusOku } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import type { Okunan } from "../../veri/deger";
import type { OkunanKayit } from "../../veri/oku";
import type { Plan } from "../../veri/plan";
import type { Baglam, DosyaDeposu, PasifKayit, Referans, Tablo } from "./depo";
import { referansCikar } from "./referans";

/** Test store for the dosya and müvekkil planners: tabs built the way the read path builds them, from field-name rows. */
export type Satir = Record<string, string>;

/** A cell as the read path would hold it, for the types these planners look at (the read path itself is tested in `veri/`). */
function okunanYap(tur: string, ham: string): Okunan {
  if (ham === "") return { ham, deger: null, ok: true };
  if (tur === "tarih") {
    const t = tarihOku(ham);
    return t.ok ? { ham, deger: t.deger, ok: true } : { ham, deger: ham, ok: false };
  }
  if (tur === "para") {
    const k = kurusOku(ham);
    return k.ok ? { ham, deger: k.deger, ok: true } : { ham, deger: ham, ok: false };
  }
  if (tur.startsWith("bag:")) return { ham, deger: ham.split(/[\s;,]+/).filter(Boolean).map(kayitNoDuzelt), ok: true };
  if (tur === "coklu") return { ham, deger: ham.split("+").map((x) => x.trim()).filter(Boolean), ok: true };
  return { ham, deger: ham, ok: true };
}

export function tabloYap(dosya: string, sekmeId: number, alanlar: readonly AlanBaslik[], satirlar: Satir[], eksik: string[] = []): Tablo {
  const kayitlar: OkunanKayit[] = satirlar.map((s, i) => {
    const alanSatiri: Record<string, Okunan> = {};
    for (const a of alanlar) if (!a.basliklar.some((b) => b.includes("<")) && !eksik.includes(a.alan)) alanSatiri[a.alan] = okunanYap(a.tur ?? "", s[a.alan] ?? "");
    return { kayitNo: s.kayit ?? "", satir: i + 2, alanlar: alanSatiri, saltOkunur: false, nedenler: [] };
  });
  return { dosya, sekmeId, kayitlar, eksik: new Set(eksik) };
}

export const SEKME = { dava: 1, icra: 2, sorusturma: 3, arabuluculuk: 4, muvekkil: 5, durusma: 6, biten: 7, yazisma: 8, ozet: 9, emsal: 10, hata: 11, tahsilat: 12, anlasma: 13, taksit: 14, masraf: 15, belge: 16, ayar: 17, ekip: 18, gorev: 19 } as const;

export interface SahteSecenek {
  dava?: Satir[];
  icra?: Satir[];
  sorusturma?: Satir[];
  arabuluculuk?: Satir[];
  muvekkil?: Satir[];
  durusma?: Satir[];
  eksik?: Partial<Record<"dava" | "icra" | "sorusturma" | "arabuluculuk" | "muvekkil", string[]>>;
  emekliDosya?: string[];
  tavan?: { D: number; M: number; E?: number };
  /** Today, `YYYY-AA-GG` (default 2026-11-23). */
  bugun?: string;
  /** Rows of `BİTEN 2026`; `bitenYok` leaves the tab out. */
  biten?: Satir[];
  bitenYok?: boolean;
  ekipEposta?: Record<string, string>;
  yazisma?: Satir[];
  ozet?: Satir[];
  emsal?: Satir[];
  hata?: Satir[];
  belge?: Satir[];
  /** Rows of the connection file's AYARLAR (`anahtar`, `deger`); `ayarYok` leaves the connection tabs out. */
  ayar?: Satir[];
  /** Rows of the connection file's EKİP (field names: kisa, ad, rol, buro, eposta, aktif, gelir). */
  ekip?: Satir[];
  /** Rows of GÖREVLER (field names: kayit, durum, sorumlu, dosyaNo). */
  gorev?: Satir[];
  /** Drive folder ids of another büro. */
  yabanciKlasorler?: string[];
  ayarYok?: boolean;
  /** Leaves the BELGE KAYITLARI tab out. */
  belgeYok?: boolean;
  /** Leaves the yazışma tab out, as an office that has not got it yet. */
  yazismaYok?: boolean;
  tahsilat?: Satir[];
  anlasma?: Satir[];
  taksit?: Satir[];
  /** Leaves the TAKSİTLER tab out. */
  taksitYok?: boolean;
  /** Links held by tabs this store does not build (notes, tahsilat…), and the rest of the extras. */
  digerReferanslar?: Referans[];
  eskiMasraf?: string[];
  /** Rows of the masraf ledger; `masrafYok` leaves the ledger out, `masrafKapali` is the live file (no writer opens). */
  masraf?: Satir[];
  masrafYok?: boolean;
  masrafKapali?: boolean;
  /** The year of the ledger file; a masraf dated after it is refused. */
  masrafYil?: number;
  /** Clients with a row in MÜVEKKİL BAKİYELERİ (default: not read). */
  bakiyeSatiri?: string[];
  pasif?: PasifKayit[];
}

/**
 * The fixed store of: M-0007 "Kurgu Ltd" (3 dosyalar, 2 open), M-0009 "Örnek Yapı A.Ş.",
 * D-0118 dava, D-0119 dava, D-0120 icra (Kapandı), hearing E-0501-k2 of D-0118 on 2026-12-03.
 */
export const SABIT: Required<Pick<SahteSecenek, "dava" | "icra" | "muvekkil" | "durusma">> = {
  muvekkil: [
    { kayit: "M-0007", ad: "Kurgu Ltd", tur: "Tüzel kişi", durum: "Aktif", buro: "KCD", derdest: "2", toplam: "3", sorumlu: "AY" },
    { kayit: "M-0009", ad: "Örnek Yapı A.Ş.", tur: "Tüzel kişi", durum: "Aktif", buro: "KCD", derdest: "0", toplam: "0", sorumlu: "AY" },
  ],
  dava: [
    { kayit: "D-0118", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "02.03.2026", merci: "İst. 3. Asliye Hukuk", esas: "2026/41", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007", karsi: "Deneme Ltd", sonraki: "03.12.2026 10:30" },
    { kayit: "D-0119", buro: "KCD", durum: "Derdest", sorumlu: "AY", acilis: "05.04.2026", merci: "İst. 9. Asliye Hukuk", esas: "2026/88", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007", karsi: "Başka A.Ş." },
  ],
  icra: [{ kayit: "D-0120", buro: "KCD", durum: "Kapandı", sorumlu: "AY", acilis: "10.01.2026", kapanis: "01.10.2026", kapanisNedeni: "Tahsil", merci: "İst. 2. İcra", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007" }],
  durusma: [{ kayit: "E-0501-k2", dosya: "D-0118", tarih: "03.12.2026", saat: "10:30", katilan: "AY", davaci: "Kurgu Ltd", davali: "Deneme Ltd", mahkeme: "İst. 3. Asliye Hukuk", esas: "2026/41" }],
};

export function sahteDepo(s: SahteSecenek = {}): DosyaDeposu {
  const e = s.eksik ?? {};
  const dava = tabloYap("fDosya", SEKME.dava, DAVA_ALAN, s.dava ?? SABIT.dava, e.dava);
  const icra = tabloYap("fDosya", SEKME.icra, ICRA_ALAN, s.icra ?? SABIT.icra, e.icra);
  const sorusturma = tabloYap("fDosya", SEKME.sorusturma, SORUSTURMA_ALAN, s.sorusturma ?? [], e.sorusturma);
  const arabuluculuk = tabloYap("fDosya", SEKME.arabuluculuk, ARABULUCULUK_ALAN, s.arabuluculuk ?? [], e.arabuluculuk);
  const muvekkil = tabloYap("fMuv", SEKME.muvekkil, MUVEKKIL_ALAN, s.muvekkil ?? SABIT.muvekkil, e.muvekkil);
  const durusma = tabloYap("fDur", SEKME.durusma, DURUSMA_ALAN, s.durusma ?? SABIT.durusma);
  const biten = tabloYap("fDur", SEKME.biten, DURUSMA_ALAN, s.biten ?? []);
  const ref = (sekme: string, t: Tablo, alanlar: readonly AlanBaslik[]) => referansCikar(sekme, t.dosya, t.sekmeId, alanlar, t.kayitlar);
  return {
    dosyalar: { dava, icra, sorusturma, arabuluculuk },
    muvekkil,
    durusma,
    emekli: { dosya: new Set(s.emekliDosya ?? []), muvekkil: new Set(), durusma: new Set() },
    tavan: { D: s.tavan?.D ?? 0, M: s.tavan?.M ?? 0, E: s.tavan?.E ?? 0 },
    biten: s.bitenYok ? [] : [{ yil: 2026, tablo: biten }],
    ekipEposta: s.ekipEposta ?? { AY: "ay@kcd.test" },
    cihazEki: "k1",
    burolar: ["KCD", "AYH"],
    anaBuro: "KCD",
    ekip: ["AY", "SK"],
    referanslar: [
      ...ref(TUR.dava, dava, DAVA_ALAN),
      ...ref(TUR.icra, icra, ICRA_ALAN),
      ...ref(TUR.sorusturma, sorusturma, SORUSTURMA_ALAN),
      ...ref(TUR.arabuluculuk, arabuluculuk, ARABULUCULUK_ALAN),
      ...ref(TUR.muvekkil, muvekkil, MUVEKKIL_ALAN),
      ...ref(TUR.durusma, durusma, DURUSMA_ALAN),
      ...ref(TUR.durusma, biten, DURUSMA_ALAN),
      ...(s.digerReferanslar ?? []),
    ],
    eskiMasraf: new Set(s.eskiMasraf ?? []),
    pasif: s.pasif ?? [],
    kayitTablolari: {
      ...(s.yazismaYok ? {} : { yazisma: tabloYap("fUyg", SEKME.yazisma, YAZISMA_ALAN, s.yazisma ?? []) }),
      ozet: tabloYap("fUyg", SEKME.ozet, OZET_ALAN, s.ozet ?? []),
      emsal: tabloYap("fUyg", SEKME.emsal, EMSAL_ALAN, s.emsal ?? []),
      hata: tabloYap("fUyg", SEKME.hata, HATA_ALAN, s.hata ?? []),
      gorev: tabloYap("fUyg", SEKME.gorev, GOREV_ALAN, s.gorev ?? []),
      ...(s.belgeYok ? {} : { belge: tabloYap("fUyg", SEKME.belge, BELGE_ALAN, s.belge ?? []) }),
    },
    gelirTablolari: {
      tahsilat: tabloYap("fGelir", SEKME.tahsilat, TAHSILAT_ALAN, s.tahsilat ?? []),
      anlasma: tabloYap("fGelir", SEKME.anlasma, ANLASMA_ALAN, s.anlasma ?? []),
      ...(s.taksitYok ? {} : { taksit: { ...tabloYap("fGelir", SEKME.taksit, TAKSIT_ALAN, s.taksit ?? []), eksik: new Set(["guncelleme"]) } }),
    },
    ...(s.masrafYok ? {} : { masraf: { defter: tabloYap("fMasraf", SEKME.masraf, MASRAF_DEFTER_ALAN, s.masraf ?? []), yazilabilir: !s.masrafKapali, ...(s.masrafYil !== undefined ? { yil: s.masrafYil } : {}), eskiSekmede: new Set(s.eskiMasraf ?? []), ...(s.bakiyeSatiri ? { bakiyeSatiri: new Set(s.bakiyeSatiri) } : {}), odeyenler: ["Büro", "Müvekkil", "AYH", "Ahmet Kaya (şahsen)", "Selin Ak (şahsen)"] } }),
    ...(s.ayarYok ? {} : { baglantiTablolari: { ayar: { ...tabloYap("fBag", SEKME.ayar, AYAR_ALAN, (s.ayar ?? []).map((r) => ({ ...r, kayit: r.anahtar ?? "" }))), eksik: new Set(["guncelleme"]) }, ekip: { ...tabloYap("fBag", SEKME.ekip, EKIP_ALAN, (s.ekip ?? []).map((r) => ({ ...r, kayit: r.kisa ?? "" }))), eksik: new Set(["guncelleme"]) } } }),
    yabanciKlasorler: new Set(s.yabanciKlasorler ?? []),
    seriTavan: {},
    digerTablolar: [],
  };
}

/** 23 Kasım 2026, 10:00 Istanbul; the person AY. */
export function baglam(s: SahteSecenek = {}): Baglam {
  const bugun = s.bugun ?? "2026-11-23";
  return { simdi: new Date(`${bugun}T07:00:00Z`), kim: "AY", bugun, depo: sahteDepo(s) };
}

/** The cells a plan writes in one row, by field: `[before, after]`. The update stamp is left out. */
export function hucreler(plan: Plan, sekmeId: number, no: string): Record<string, [Deger, Deger]> {
  const cikti: Record<string, [Deger, Deger]> = {};
  for (const a of plan.adimlar) {
    if (a.tur !== "yaz" || a.ref.sekmeId !== sekmeId || a.ref.kayitNo !== no) continue;
    for (const h of a.hucreler) if (h.alan !== "guncelleme") cikti[h.alan] = [h.once, h.sonra];
  }
  return cikti;
}

/** The new row of an `ekle` step, without the update stamp. */
export function eklenen(plan: Plan, sekmeId: number): { kayitNo: string; degerler: Record<string, Deger> } | null {
  for (const a of plan.adimlar) {
    if (a.tur !== "ekle" || a.sekme.sekmeId !== sekmeId) continue;
    const { guncelleme: _g, ...kalan } = a.degerler;
    return { kayitNo: a.kayitNo, degerler: kalan };
  }
  return null;
}
