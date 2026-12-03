import { emekliNumaralar } from "../veri/oku";
import { kayitAnahtari } from "../cekirdek/kayit";
import type { Kurus } from "../cekirdek/para";
import { anlasmaListesi, iptalAnlasmalar, gelirDefteri, type GelirVeri } from "../alan/gelir/sorgular";
import { masrafRolleri } from "./masrafRolleri";
import { masrafDefteri, muvekkilBakiyeleri, type MasrafVeri } from "../alan/masraf/defter";
import { grupla, satirlar as maliSatirlari } from "../alan/mali/sorgular";
import type { GrupSatiri, MaliGirdi, MaliSatir } from "../alan/mali/tip";
import { TUR } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";
import type { Magaza } from "./baglan";
import { otomatikMuvekkil } from "./eslesmemisVeri";
import { muvekkilCozucu } from "./gecerliVeri";
import { maliGirdisi } from "./maliPano";

const ham = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();
const para = (k: OkunanKayit, alan: string): Kurus => {
  const d = k.alanlar[alan]?.deger;
  return (typeof d === "number" ? d : 0) as Kurus;
};
const gun = (k: OkunanKayit, alan: string): string => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : "";
};
const bag = (k: OkunanKayit, alan: string): string => {
  const d = k.alanlar[alan]?.deger;
  return Array.isArray(d) ? String(d[0] ?? "") : ham(k, alan);
};
const tablo = (m: Magaza, rol: string, tur: string): OkunanKayit[] => m.dosyalar[rol]?.tablolar.filter((t) => t.sekme.tur === tur && t.okuma && t.hata === null).flatMap((t) => t.okuma?.kayitlar ?? []) ?? [];
/** R-15 / R-40: a tab of that kind is in the session and was read without error (an unread tab gives no rows, and that is not "none"). */
const okundu = (m: Magaza, tur: string): boolean => m.dosyalar.gelir?.tablolar.some((t) => t.sekme.tur === tur && t.okuma && t.hata === null) ?? false;
/** The instalments still standing: a removed one keeps its row and is retired in SİLİNENLER. */
const canliTaksit = (m: Magaza): OkunanKayit[] => {
  const emekli = new Set(m.dosyalar.gelir?.tablolar.flatMap((t) => (t.sekme.tur === TUR.silinen && t.okuma ? [...emekliNumaralar(t.okuma)] : [])) ?? []);
  return tablo(m, "gelir", TUR.taksit).filter((k) => !emekli.has(kayitAnahtari(k.kayitNo)));
};

/** What the gelir queries read, from the Gelir file as this session holds it. A tab that is not read gives no rows. */
export function gelirVeriKur(m: Magaza): GelirVeri {
  const coz = muvekkilCozucu(m);
  const no = (tur: "tahsilat" | "anlasma", k: OkunanKayit): string => coz(bag(k, "muvekkilNo") || (otomatikMuvekkil(m, tur, k.kayitNo)?.muvekkilNo ?? ""));
  return {
    anlasmalar: tablo(m, "gelir", TUR.anlasma).map((k) => ({ kayitNo: k.kayitNo, muvekkilNo: no("anlasma", k), muvekkil: ham(k, "muvekkil"), dosya: bag(k, "dosyaNo"), tur: ham(k, "tur"), tutar: para(k, "tutar"), durum: ham(k, "durum") })),
    taksitler: canliTaksit(m).map((k) => ({ anlasma: bag(k, "anlasma"), no: ham(k, "taksit").replace(/^t/i, ""), vade: gun(k, "vade"), tutar: para(k, "tutar"), durum: ham(k, "durum"), tahsilat: bag(k, "tahsilat") })),
    tahsilatlar: tablo(m, "gelir", TUR.tahsilat).map((k) => ({ kayitNo: k.kayitNo, tarih: gun(k, "tarih"), ay: ham(k, "ay"), muvekkilNo: no("tahsilat", k), muvekkil: ham(k, "muvekkil"), net: para(k, "net"), durum: ham(k, "durum"), aciklama: ham(k, "aciklama") })),
  };
}

/**
 * The masraf rows of every bound year (newest ledger first), with the client names of the müvekkil list. The file and tab
 * named are the newest ledger's. Null when no ledger was read.
 */
export function masrafVeriKur(m: Magaza): MasrafVeri | null {
  const okunan = masrafRolleri(m).flatMap((r) => {
    const d = m.dosyalar[r];
    const t = d?.tablolar.find((x) => x.sekme.tur === TUR.masraf && x.okuma && x.hata === null);
    return d && t?.okuma ? [{ d, t, okuma: t.okuma }] : [];
  });
  const ilk = okunan[0];
  if (!ilk) return null;
  const { d, t } = ilk;
  const adlar = new Map(tablo(m, "muvekkil", TUR.muvekkil).map((k) => [kayitAnahtari(k.kayitNo), ham(k, "ad")] as const));
  // a row without a number is read under the müvekkil the program decided for it (the same decision as the Eşleşmemiş list)
  // and a number of a merged müvekkil under the record it went into (the live ledger is not rewritten by the merge)
  const coz = muvekkilCozucu(m);
  const kayitlar = okunan.flatMap((x) => x.okuma.kayitlar).map((k) => {
    const o = bag(k, "muvekkilNo").trim() === "" ? otomatikMuvekkil(m, "masraf", k.kayitNo) : undefined;
    const no = coz(o ? o.muvekkilNo : bag(k, "muvekkilNo").trim());
    return no !== "" && no !== bag(k, "muvekkilNo").trim() ? { ...k, alanlar: { ...k.alanlar, muvekkilNo: { ham: no, deger: [no], ok: true } } } : k;
  });
  return { defter: { dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar, eksik: new Set(ilk.okuma.eksikAlanlar) }, adlar };
}

/** The masraf balance (kuruş) of every client that has rows in the ledger, by upper-case kayıt no; null when the ledger was not read. */
export function muvekkilBakiyeHaritasi(m: Magaza | null): ReadonlyMap<string, number> | null {
  const veri = m ? masrafVeriKur(m) : null;
  return veri ? new Map(muvekkilBakiyeleri(veri).satirlar.map((s) => [s.muvekkil.trim().toUpperCase(), s.bakiye as number])) : null;
}

/** The active müvekkiller, for the pickers. */
export function muvekkilSecenekleri(m: Magaza): { kayit: string; ad: string }[] {
  return tablo(m, "muvekkil", TUR.muvekkil).filter((k) => !/pasif|^birle/i.test(ham(k, "durum"))).map((k) => ({ kayit: k.kayitNo, ad: ham(k, "ad") }));
}

/** Everything the Mali page shows, from the session's store: the gelir ledger, the agreements, the masraf ledger and the balances. */
export function maliGorunumu(m: Magaza, p: { bugun: string }) {
  const gelir = gelirVeriKur(m);
  const masraf = masrafVeriKur(m);
  return {
    anlasmaOkundu: okundu(m, TUR.anlasma),
    taksitOkundu: okundu(m, TUR.taksit),
    anlasmalar: anlasmaListesi(gelir, {}, p.bugun).map((a) => ({ ...a, muvekkil: gelir.anlasmalar.find((x) => x.kayitNo === a.kayitNo)?.muvekkil ?? "", dosya: gelir.anlasmalar.find((x) => x.kayitNo === a.kayitNo)?.dosya ?? "" })),
    masrafVar: masraf !== null,
    masrafListe: masraf ? masrafDefteri(masraf) : null,
    muvekkiller: muvekkilSecenekleri(m),
  };
}

export interface MuvekkilMalisi {
  /** False when the agreements (or instalments) tab could not be read: the lists below are then empty, not "none". */
  anlasmaOkundu: boolean;
  taksitOkundu: boolean;
  /** The net of every valid tahsilat of the client. */
  tahsilEdilen: Kurus;
  /** The unpaid instalments of the client's agreements, late ones included. */
  bekleyen: Kurus;
  anlasmalar: (ReturnType<typeof anlasmaListesi>[number] & { dosya: string })[];
  /** Cancelled agreements: "Geri getir" brings one back. */
  iptal?: ReturnType<typeof iptalAnlasmalar>;
  tahsilatlar: ReturnType<typeof gelirDefteri>["satirlar"];
  /** The client's rows of the masraf ledger and its balance; null when the ledger is not in the read. */
  masraf: { satirlar: ReturnType<typeof masrafDefteri>["satirlar"]; bakiye: Kurus; avans: Kurus; gider: Kurus } | null;
  /** The client's statement from the Mali queries (all time): the figures per currency and the rows behind each. */
  ekstre: { ozet: GrupSatiri | null; tahsilat: MaliSatir[]; gider: MaliSatir[]; avans: MaliSatir[] };
  /** The rows the Mali queries read, so the page can cut the same figures by period (one source of numbers). */
  girdi: MaliGirdi;
}

/**
 * What the Müvekkil page's Mali tab shows for one client, from the same queries the Mali screen uses. Null when the session
 * holds no gelir file at all: the tab is then not offered, nothing is invented.
 */
export function muvekkilMalisi(m: Magaza, muvekkilNo: string, bugun: string): MuvekkilMalisi | null {
  if (!m.dosyalar.gelir?.tablolar.some((t) => t.okuma && t.hata === null)) return null;
  const anahtar = kayitAnahtari(muvekkilNo);
  const gelir = gelirVeriKur(m);
  const anlasmalar = anlasmaListesi(gelir, { muvekkil: muvekkilNo }, bugun).map((a) => ({ ...a, dosya: gelir.anlasmalar.find((x) => x.kayitNo === a.kayitNo)?.dosya ?? "" }));
  const tahsilatlar = gelirDefteri({ ...gelir, tahsilatlar: gelir.tahsilatlar.filter((t) => kayitAnahtari(t.muvekkilNo) === anahtar) }, {});
  const bekleyen = anlasmalar.flatMap((a) => a.taksitler).filter((t) => t.durum !== "Ödendi").reduce((s, t) => s + t.tutar, 0);
  const veri = masrafVeriKur(m);
  const defter = veri ? masrafDefteri(veri, { muvekkil: muvekkilNo }) : null;
  const pano = maliGirdisi(m);
  const sec = { simdi: bugun };
  const ekstre = {
    ozet: grupla(pano, sec, "muvekkil").satirlar.find((x) => x.anahtar === anahtar) ?? null,
    tahsilat: maliSatirlari(pano, sec, { hedef: "tahsilat", muvekkil: muvekkilNo }),
    gider: maliSatirlari(pano, sec, { hedef: "gider", muvekkil: muvekkilNo }),
    avans: maliSatirlari(pano, sec, { hedef: "tahsilEdilen", muvekkil: muvekkilNo }),
  };
  return {
    anlasmaOkundu: okundu(m, TUR.anlasma),
    taksitOkundu: okundu(m, TUR.taksit),
    ekstre,
    girdi: pano,
    tahsilEdilen: tahsilatlar.toplam,
    bekleyen: bekleyen as Kurus,
    anlasmalar,
    iptal: iptalAnlasmalar(gelir, muvekkilNo),
    tahsilatlar: tahsilatlar.satirlar,
    masraf: defter ? { satirlar: defter.satirlar, avans: defter.gelir, gider: defter.gider, bakiye: (defter.gelir - defter.gider) as Kurus } : null,
  };
}
