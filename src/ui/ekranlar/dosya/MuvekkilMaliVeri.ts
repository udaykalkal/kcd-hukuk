import { esmmKesildiMi, grupla, satirlar as maliSatirlari } from "../../../alan/mali/sorgular";
import type { GrupSatiri, MaliGirdi, MaliSatir, MaliSecenek } from "../../../alan/mali/tip";
import { kayitAnahtari } from "../../../cekirdek/kayit";
import { donemAraligi, type DonemId } from "../mali/maliDurum";

/** The periods the client's Mali tab switches between (the Mali screen's own ids). */
export type MuvDonem = Extract<DonemId, "buYil" | "gecenYil" | "tumu">;
export const MUV_DONEMLER: readonly { id: MuvDonem; ad: string }[] = [
  { id: "buYil", ad: "Bu yıl" },
  { id: "gecenYil", ad: "Geçen yıl" },
  { id: "tumu", ad: "Tümü" },
];

/** The period in the address (`d=gecenYil`); anything else is "Bu yıl". */
export const donemOku = (hash: string): MuvDonem => {
  const d = new URLSearchParams(hash.split("?")[1] ?? "").get("d");
  return MUV_DONEMLER.find((x) => x.id === d)?.id ?? "buYil";
};

/** One tahsilat of the client with what the table shows beside the amount. */
export interface MuvTahsilat {
  id: string;
  kayitNo: string;
  tarih: string;
  ay: string;
  aciklama: string;
  dosyaNo: string;
  /** The receipt (e-SMM) was issued. */
  esmm: boolean;
  kod: string;
  tutar: number;
  /** The reason, when the program tied this row to the client by itself. */
  otomatik: string;
}

/** One masraf or avans line of the client. */
export interface MuvMasraf {
  id: string;
  kayitNo: string;
  tarih: string;
  ay: string;
  nevi: string;
  aciklama: string;
  dosyaNo: string;
  /** Who paid: the office for a masraf, the client for an avans. */
  odeyen: "Ofis" | "Müvekkil";
  /** Kuruş; an avans is positive, a masraf negative. */
  tutar: number;
  avans: boolean;
  /** "Alınacak" while the office still wants it back from the client, "Yansıtılmaz" when it never will. */
  tahsil: "Alınacak" | "Yansıtılmaz" | "";
  otomatik: string;
}

export interface MuvEkstre {
  secenek: MaliSecenek;
  /** The figures of the Mali screen's müvekkil table, for this client and period. */
  grup: GrupSatiri | null;
  tahsilatlar: MuvTahsilat[];
  masraflar: MuvMasraf[];
}

const YANSITILMAZ = /^(hayir|hayır|yok|buro|büro|ofis|yansitilmaz|yansıtılmaz)/;
const kucuk = (s: string): string => s.trim().toLocaleLowerCase("tr");

/**
 * The client's statement for a period, cut by the Mali screen's own queries (`grupla`, `satirlar`): the cards are the Mali
 * screen's figures for this client, and the rows are the rows behind them, joined with their sheet row for the e-SMM cell,
 * the nevi and the program's own tie.
 */
export function muvekkilEkstresi(girdi: MaliGirdi, no: string, donem: MuvDonem, bugun: string): MuvEkstre {
  const secenek: MaliSecenek = { ...donemAraligi({ donem, bas: "", bit: "" }, bugun), simdi: bugun };
  const anahtar = kayitAnahtari(no);
  const grup = grupla(girdi, secenek, "muvekkil").satirlar.find((x) => x.anahtar === anahtar) ?? null;
  const th = new Map(girdi.tahsilatlar.map((t) => [t.kayitNo, t] as const));
  const ms = new Map(girdi.masraflar.map((m) => [m.kayitNo, m] as const));
  const tahsilatlar = maliSatirlari(girdi, secenek, { hedef: "tahsilat", muvekkil: no }).map((s: MaliSatir): MuvTahsilat => {
    const g = th.get(s.kayitNo);
    return { id: s.id, kayitNo: s.kayitNo, tarih: s.tarih, ay: s.ay, aciklama: s.aciklama, dosyaNo: s.dosyaNo, esmm: esmmKesildiMi(g?.esmm ?? ""), kod: s.kod, tutar: s.tutar, otomatik: g?.eslesme?.neden ?? "" };
  });
  const masraf = (s: MaliSatir, avans: boolean): MuvMasraf => {
    const g = ms.get(s.kayitNo);
    return {
      id: s.id,
      kayitNo: s.kayitNo,
      tarih: s.tarih,
      ay: s.ay,
      nevi: g?.nevi ?? "",
      aciklama: g?.aciklama ?? "",
      dosyaNo: s.dosyaNo,
      odeyen: avans ? "Müvekkil" : "Ofis",
      tutar: avans ? s.tutar : -s.tutar,
      avans,
      tahsil: avans ? "" : YANSITILMAZ.test(kucuk(g?.tahsil ?? "")) ? "Yansıtılmaz" : "Alınacak",
      otomatik: g?.eslesme?.neden ?? "",
    };
  };
  const masraflar = [
    ...maliSatirlari(girdi, secenek, { hedef: "gider", muvekkil: no }).map((s) => masraf(s, false)),
    ...maliSatirlari(girdi, secenek, { hedef: "tahsilEdilen", muvekkil: no }).map((s) => masraf(s, true)),
  ];
  return { secenek, grup, tahsilatlar, masraflar };
}

/**
 * The balance after each line of the masraf ledger, oldest first (a month-only row sorts before the days of its month):
 * avans adds, masraf subtracts. Keyed by the row's id, so any display order can read it.
 */
export function bakiyeSeyri(satirlar: readonly MuvMasraf[]): Map<string, number> {
  const sirali = [...satirlar].sort((a, b) => (a.tarih || a.ay).localeCompare(b.tarih || b.ay) || a.id.localeCompare(b.id));
  let toplam = 0;
  return new Map(sirali.map((m) => [m.id, (toplam += m.tutar)] as const));
}

/** "Alınacak masraf":what the office still wants from the client (reflected expenses minus what the client paid in). */
export const alinacakMasraf = (g: GrupSatiri | null): number => (g ? g.yansitilan - g.tahsilEdilenMasraf : 0);

/** The twelve months ending with `bugun`'s month as `YYYY-AA`, oldest first. */
export function son12AyListesi(bugun: string): string[] {
  const y = Number(bugun.slice(0, 4));
  const a = Number(bugun.slice(5, 7));
  return Array.from({ length: 12 }, (_, i) => {
    const t = new Date(Date.UTC(y, a - 1 - (11 - i), 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

/** The client's lira tahsilat per month for the last twelve months (every counted row of the Mali queries). */
export function aylikTahsilat(girdi: MaliGirdi, no: string, bugun: string): { ay: string; tutar: number }[] {
  const satirlar = maliSatirlari(girdi, { simdi: bugun }, { hedef: "tahsilat", muvekkil: no }).filter((s) => s.kod === "TRY");
  return son12AyListesi(bugun).map((ay) => ({ ay, tutar: satirlar.filter((s) => s.ay === ay).reduce((t, s) => t + s.tutar, 0) }));
}

/** What the page header and the Genel tab need from the money, cut once: this year, all time, and the last twelve months. */
export interface MaliOzetleri {
  buYil: MuvEkstre;
  tumu: MuvEkstre;
  aylik: { ay: string; tutar: number }[];
}

export function maliOzetleri(girdi: MaliGirdi, no: string, bugun: string): MaliOzetleri {
  return { buYil: muvekkilEkstresi(girdi, no, "buYil", bugun), tumu: muvekkilEkstresi(girdi, no, "tumu", bugun), aylik: aylikTahsilat(girdi, no, bugun) };
}
