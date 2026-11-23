import { bol, type Kurus } from "../../cekirdek/para";

/** Rows of the gelir file as the queries read them (money in kuruş, dates `YYYY-AA-GG`). The session builds it. */
export interface GelirVeri {
  anlasmalar: { kayitNo: string; muvekkilNo: string; muvekkil: string; dosya: string; tur: string; tutar: Kurus; durum: string }[];
  taksitler: { anlasma: string; no: string; vade: string; tutar: Kurus; durum: string; tahsilat: string }[];
  tahsilatlar: { kayitNo: string; tarih: string; ay: string; muvekkilNo: string; muvekkil: string; net: Kurus; durum: string; aciklama: string }[];
}

const silindi = (durum: string): boolean => /^silindi$/i.test(durum.trim());
const odendi = (t: GelirVeri["taksitler"][number]): boolean => /^(ödendi|odendi)$/i.test(t.durum.trim()) || t.tahsilat.trim() !== "";
const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

export type TaksitDurumu = "Ödendi" | "Gecikti" | "Bekliyor";

export interface AnlasmaSatiri {
  kayitNo: string;
  muvekkilNo: string;
  tur: string;
  tutar: Kurus;
  taksitler: { no: string; vade: string; tutar: Kurus; durum: TaksitDurumu; tahsilat: string }[];
  /** Integer percent of the agreement that is paid, rounded down. */
  odenenOran: number;
}

/** Agreements with their instalments: late means unpaid and past its day; a removed agreement is hidden. */
export function anlasmaListesi(v: GelirVeri, p: { muvekkil?: string }, bugun: string): AnlasmaSatiri[] {
  return v.anlasmalar
    .filter((a) => !silindi(a.durum) && (!p.muvekkil || a.muvekkilNo === p.muvekkil))
    .map((a) => {
      const taksitler = v.taksitler
        .filter((t) => t.anlasma === a.kayitNo)
        .sort((x, y) => Number(x.no) - Number(y.no))
        .map((t) => ({ no: t.no, vade: t.vade, tutar: t.tutar, tahsilat: t.tahsilat, durum: (odendi(t) ? "Ödendi" : t.vade !== "" && t.vade < bugun ? "Gecikti" : "Bekliyor") as TaksitDurumu }));
      const odenen = taksitler.filter((t) => t.durum === "Ödendi").reduce((s, t) => s + t.tutar, 0);
      return { kayitNo: a.kayitNo, muvekkilNo: a.muvekkilNo, tur: a.tur, tutar: a.tutar, taksitler, odenenOran: a.tutar > 0 ? Math.floor((odenen * 100) / a.tutar) : 0 };
    });
}

/** The earliest unpaid instalment of a client: the hint on the card and the pre-fill of "Kalanı gir". */
export function siradakiTaksit(v: GelirVeri, muvekkil: string, bugun: string): { anlasma: string; no: string; vade: string; tutar: Kurus } | null {
  const adaylar = anlasmaListesi(v, { muvekkil }, bugun).flatMap((a) => a.taksitler.filter((t) => t.durum !== "Ödendi").map((t) => ({ anlasma: a.kayitNo, no: t.no, vade: t.vade, tutar: t.tutar })));
  adaylar.sort((x, y) => x.vade.localeCompare(y.vade));
  return adaylar[0] ?? null;
}

/** The ledger: removed rows are shown but never counted. */
export function gelirDefteri(v: GelirVeri, p: { ara?: string; ay?: string; baglanmamis?: boolean }): { satirlar: (GelirVeri["tahsilatlar"][number] & { silindi: boolean })[]; sayi: number; toplam: Kurus } {
  const ara = (p.ara ?? "").trim().toLocaleLowerCase("tr");
  const satirlar = v.tahsilatlar
    .filter((t) => (!p.ay || t.tarih.startsWith(p.ay)) && (!p.baglanmamis || t.muvekkilNo === "") && (!ara || `${t.muvekkil} ${t.aciklama} ${t.kayitNo}`.toLocaleLowerCase("tr").includes(ara)))
    .sort((a, b) => b.tarih.localeCompare(a.tarih))
    .map((t) => ({ ...t, silindi: silindi(t.durum) }));
  const sayilan = satirlar.filter((t) => !t.silindi);
  return { satirlar, sayi: sayilan.length, toplam: sayilan.reduce((s, t) => s + t.net, 0) as Kurus };
}

/** The last 12 months from the month of `bugun`, valid rows only, by the date's month; the average is an integer share (no float). */
export function son12Ay(v: GelirVeri, bugun: string): { aylar: { ay: string; toplam: Kurus }[]; toplam: Kurus; aylikOrtalama: Kurus } {
  const [yil = 0, ay = 1] = bugun.split("-").map(Number);
  const aylar = Array.from({ length: 12 }, (_, i) => {
    const t = new Date(Date.UTC(yil, ay - 1 - (11 - i), 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
  }).map((a) => ({ ay: a, toplam: v.tahsilatlar.filter((t) => !silindi(t.durum) && t.tarih.startsWith(a)).reduce((s, t) => s + t.net, 0) as Kurus }));
  const toplam = aylar.reduce((s, a) => s + a.toplam, 0) as Kurus;
  return { aylar, toplam, aylikOrtalama: (bol(toplam, 12)[0] ?? 0) as Kurus };
}

/** ÖDEME PLANI: how many instalments and the first day, or the one day, or nothing. */
export function odemePlaniOzeti(taksitler: readonly { vade: string }[]): string {
  const vadeler = taksitler.map((t) => t.vade).filter(Boolean).sort();
  if (vadeler.length === 0) return "";
  return vadeler.length > 1 ? `${vadeler.length} taksit · ${trGun(vadeler[0] ?? "")}` : trGun(vadeler[0] ?? "");
}

/** The checks on a whole plan (K-118, K-166): at least one, real dates, positive integer amounts, unique numbers, the exact sum. */
export function taksitPlaniKontrol(liste: readonly { vade: string; tutar: number; no?: string }[], tutar: Kurus): string | null {
  if (liste.length === 0) return "taksit_listesi_bos";
  const gorulen = new Set<string>();
  for (const [i, t] of liste.entries()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.vade) || Number.isNaN(new Date(`${t.vade}T12:00:00Z`).getTime()) || new Date(`${t.vade}T12:00:00Z`).toISOString().slice(0, 10) !== t.vade) return "vade_gecersiz";
    if (!Number.isInteger(t.tutar)) return "tutar_kurus_degil";
    if (t.tutar <= 0) return "tutar_gecersiz";
    const no = (t.no ?? String(i + 1)).replace(/^t/i, "");
    if (gorulen.has(no)) return "taksit_no_tekrar";
    gorulen.add(no);
  }
  return liste.reduce((s, t) => s + t.tutar, 0) === tutar ? null : "taksit_toplami_tutmuyor";
}
