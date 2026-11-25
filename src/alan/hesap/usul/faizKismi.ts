import { type Kurus } from "../../../cekirdek/para";
import { faizHesapla, type FaizSatiri } from "../../hukuk/faiz";
import { hesapRed, type HesapRed } from "../../hukuk/hesap";
import { tlMetni, trGun, yuzdeMetni, type CiktiSatiri } from "../ortak";

export interface Odeme {
  /** ISO day. */
  gun: string;
  tutar: Kurus;
}

export interface KismiGirdi {
  ana: Kurus;
  /** Costs due at the start (icra masrafı, harç …); paid before interest by TBK 100. */
  masraf: Kurus;
  /** Interest already accrued before `baslangic` and still unpaid (icra: the işlemiş faiz at the takip day). It bears no interest. */
  onFaiz?: Kurus;
  baslangic: string;
  bitis: string;
  oranlar: readonly FaizSatiri[];
  tablo: string;
  odemeler: readonly Odeme[];
}

export interface KismiDeger {
  kalanAna: Kurus;
  /** Interest accrued up to `bitis` and not yet paid. */
  kalanFaiz: Kurus;
  kalanMasraf: Kurus;
  toplam: Kurus;
  /** Interest accrued over the whole period, paid or not. */
  islemisFaiz: Kurus;
  fazlaOdeme: Kurus;
  satirlar: CiktiSatiri[];
}

const TBK100 = "TBK 100";

/**
 * Simple interest on the principal that is still owed, with every part payment imputed by TBK 100: first costs,
 * then accrued interest, then principal. Unpaid interest does not bear interest (TBK 121). Each rate period of each
 * stretch between two events is rounded once (see `faizHesapla`).
 */
export function kismiOdemeliFaiz(g: KismiGirdi): { ok: true; deger: KismiDeger } | HesapRed {
  if (g.bitis <= g.baslangic) return hesapRed("tarih_sirasi");
  const odemeler = [...g.odemeler].sort((a, b) => (a.gun < b.gun ? -1 : a.gun > b.gun ? 1 : 0));
  for (const o of odemeler) {
    if (o.gun <= g.baslangic || o.gun > g.bitis) return hesapRed("tarih_sirasi");
    if (!Number.isSafeInteger(o.tutar) || o.tutar <= 0) return hesapRed("tutar_gecersiz");
  }
  let ana: number = g.ana;
  let masraf: number = g.masraf;
  let faiz: number = g.onFaiz ?? 0;
  let islemis = 0;
  let fazla = 0;
  let son = g.baslangic;
  const satirlar: CiktiSatiri[] = [];

  const birikim = (hedef: string): HesapRed | null => {
    if (hedef <= son || ana <= 0) {
      son = hedef;
      return null;
    }
    const s = faizHesapla(ana as Kurus, son, hedef, g.oranlar, g.tablo);
    if (!s.ok) return s;
    faiz += s.deger.faiz;
    islemis += s.deger.faiz;
    satirlar.push({
      metin: `${trGun(son)} - ${trGun(hedef)}: ${s.deger.gun} gün, kalan anapara ${tlMetni(ana as Kurus)} üzerinden ${tlMetni(s.deger.faiz)} faiz`,
      kural: `${g.tablo} · ${s.deger.donemler.map((d) => `${d.gun} gün ${yuzdeMetni(d.oran)}`).join(" + ")}`,
    });
    son = hedef;
    return null;
  };

  satirlar.push({ metin: `Anapara ${tlMetni(g.ana)}${g.masraf > 0 ? `, masraf ${tlMetni(g.masraf)}` : ""}${faiz > 0 ? `, önceden işlemiş faiz ${tlMetni(faiz as Kurus)}` : ""}; faiz ${trGun(g.baslangic)} günü başlar`, kural: "Girilen bilgiler" });
  for (const o of odemeler) {
    const r = birikim(o.gun);
    if (r) return r;
    let kalan: number = o.tutar;
    const m = Math.min(kalan, masraf);
    kalan -= m;
    masraf -= m;
    const f = Math.min(kalan, faiz);
    kalan -= f;
    faiz -= f;
    const a = Math.min(kalan, ana);
    kalan -= a;
    ana -= a;
    fazla += kalan;
    satirlar.push({
      metin: `${trGun(o.gun)} ödeme ${tlMetni(o.tutar)}: masrafa ${tlMetni(m as Kurus)}, faize ${tlMetni(f as Kurus)}, anaparaya ${tlMetni(a as Kurus)}${kalan > 0 ? `, fazla ${tlMetni(kalan as Kurus)}` : ""}. Kalan: anapara ${tlMetni(ana as Kurus)}, faiz ${tlMetni(faiz as Kurus)}`,
      kural: `${TBK100} · önce masraf, sonra faiz, sonra anapara`,
    });
  }
  const r = birikim(g.bitis);
  if (r) return r;
  const toplam = ana + faiz + masraf;
  if (!Number.isSafeInteger(toplam)) return hesapRed("tutar_gecersiz");
  satirlar.push({
    metin: `${trGun(g.bitis)} itibarıyla borç: anapara ${tlMetni(ana as Kurus)} + faiz ${tlMetni(faiz as Kurus)}${masraf > 0 ? ` + masraf ${tlMetni(masraf as Kurus)}` : ""} = ${tlMetni(toplam as Kurus)}`,
    kural: "Toplam",
  });
  return { ok: true, deger: { kalanAna: ana as Kurus, kalanFaiz: faiz as Kurus, kalanMasraf: masraf as Kurus, toplam: toplam as Kurus, islemisFaiz: islemis as Kurus, fazlaOdeme: fazla as Kurus, satirlar } };
}
