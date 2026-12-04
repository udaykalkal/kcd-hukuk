import { kayitAnahtari } from "../cekirdek/kayit";
import { emekliNumaralar } from "../veri/oku";
import { paraBirimiTipla } from "../alan/aktarim/hucre";
import { rehberKur } from "../alan/kisi";
import { kapaliMi } from "../alan/dosya/depo";
import type { DosyaGirdi, MaliGirdi, MasrafGirdi, MuvekkilGirdi, TahsilatGirdi } from "../alan/mali/tip";
import { birlestirildiMi } from "../sema/durumlar";
import { TUR } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";
import type { Magaza } from "./baglan";
import { masrafRolleri } from "./masrafRolleri";
import { otomatikMuvekkil } from "./eslesmemisVeri";
import { muvekkilCozucu } from "./gecerliVeri";

const ham = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();
const kurus = (k: OkunanKayit, alan: string): number | null => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "number" ? d : null;
};
const gun = (k: OkunanKayit, alan: string): string => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : "";
};
const bag = (k: OkunanKayit, alan: string): string => {
  const d = k.alanlar[alan]?.deger;
  return Array.isArray(d) ? String(d[0] ?? "") : ham(k, alan);
};
const liste = (k: OkunanKayit, alan: string): string[] => {
  const d = k.alanlar[alan]?.deger;
  const l = Array.isArray(d) ? d.map(String) : ham(k, alan).split(/[;,\n]/);
  return l.map((x) => x.trim()).filter(Boolean);
};
const tablo = (m: Magaza, rol: string, tur: string): OkunanKayit[] => m.dosyalar[rol]?.tablolar.filter((t) => t.sekme.tur === tur && t.okuma && t.hata === null).flatMap((t) => t.okuma?.kayitlar ?? []) ?? [];
/** The instalments still standing: a removed one keeps its row and is retired in SİLİNENLER. */
const canliTaksit = (m: Magaza): OkunanKayit[] => {
  const emekli = new Set(m.dosyalar.gelir?.tablolar.flatMap((t) => (t.sekme.tur === TUR.silinen && t.okuma ? [...emekliNumaralar(t.okuma)] : [])) ?? []);
  return tablo(m, "gelir", TUR.taksit).filter((k) => !emekli.has(kayitAnahtari(k.kayitNo)));
};
const DOSYA_TURLERI = [TUR.dava, TUR.icra, TUR.sorusturma, TUR.arabuluculuk];

/** The currency code of a PARA BİRİMİ cell; a text the program cannot place stays as typed (upper case) and so stays apart from the lira. */
function birim(k: OkunanKayit): string {
  const b = paraBirimiTipla(ham(k, "paraBirimi"));
  return b.durum === "deger" ? b.deger : ham(k, "paraBirimi").toLocaleUpperCase("en");
}

/** Whether the session holds a readable Gelir file at all. A person the Gelir file is not shared with reads no table and sees no amount. */
export function gelirOkundu(m: Magaza): boolean {
  return m.dosyalar.gelir?.tablolar.some((t) => t.okuma && t.hata === null) ?? false;
}

/**
 * Every row the Mali queries read, from the session's tables: the tahsilat, anlaşma and taksit rows of the Gelir file, the masraf
 * ledgers of every year held, the müvekkil list (büro, sorumlu) and the dosyalar (open or closed). Nothing is kept.
 */
export function maliGirdisi(m: Magaza): MaliGirdi {
  /** A row without a number is read under the müvekkil the program decided for it (docs/VERITABANI.md §8.2d): the same decision as the Eşleşmemiş list. */
  /** A number of a merged müvekkil is read under the record it went into (also the rows the merge could not rewrite). */
  const coz = muvekkilCozucu(m);
  // one lawyer is written many ways ("AD", "Ayşe Demir", "ayse demir"): every grouping and filter reads the directory's one name
  const rehber = rehberKur((m.baglanti?.ekip ?? []).map((e) => ({ kisa: e.kisa, ad: e.ad, eposta: e.eposta, gelir: e.gelir, aktif: e.aktif })));
  const sorumlu = (k: OkunanKayit): string => rehber.ad(ham(k, "sorumlu"));
  const isaretli = <T extends string>(ad: T, d: string): { [K in T]?: string } => (d === "" ? {} : ({ [ad]: d } as { [K in T]?: string }));
  const oto = (tur: "tahsilat" | "masraf" | "anlasma", k: OkunanKayit) => (bag(k, "muvekkilNo").trim() === "" ? otomatikMuvekkil(m, tur, k.kayitNo) : undefined);
  const tahsilatlar: TahsilatGirdi[] = tablo(m, "gelir", TUR.tahsilat).map((k) => ({
    kayitNo: k.kayitNo,
    tarih: gun(k, "tarih"),
    ay: ham(k, "ay"),
    muvekkilNo: coz(bag(k, "muvekkilNo") || (oto("tahsilat", k)?.muvekkilNo ?? "")),
    ...(oto("tahsilat", k)?.eslesme ? { eslesme: oto("tahsilat", k)?.eslesme } : {}),
    muvekkil: ham(k, "muvekkil"),
    dosyaNo: bag(k, "dosyaNo"),
    net: kurus(k, "net"),
    brut: kurus(k, "brut"),
    kdv: kurus(k, "kdv"),
    stopaj: kurus(k, "stopaj"),
    paraBirimi: birim(k),
    doviz: kurus(k, "doviz"),
    dovizBrut: kurus(k, "dovizBrut"),
    esmm: ham(k, "esmm"),
    durum: ham(k, "durum"),
    sorumlu: sorumlu(k),
    aciklama: ham(k, "aciklama"),
    ...isaretli("tur", ham(k, "tur")),
    ...isaretli("makbuz", ham(k, "makbuz")),
  }));
  const anlasmalar = tablo(m, "gelir", TUR.anlasma).map((k) => ({ kayitNo: k.kayitNo, muvekkilNo: coz(bag(k, "muvekkilNo") || (oto("anlasma", k)?.muvekkilNo ?? "")), ...(oto("anlasma", k)?.eslesme ? { eslesme: oto("anlasma", k)?.eslesme } : {}), muvekkil: ham(k, "muvekkil"), dosyaNo: bag(k, "dosyaNo"), tur: ham(k, "tur"), tutar: kurus(k, "tutar"), paraBirimi: birim(k), durum: ham(k, "durum"), sorumlu: sorumlu(k) }));
  const taksitler = canliTaksit(m).map((k) => ({ anlasma: bag(k, "anlasma"), no: ham(k, "taksit").replace(/^t/i, ""), vade: gun(k, "vade"), tutar: kurus(k, "tutar"), durum: ham(k, "durum"), tahsilat: bag(k, "tahsilat") }));
  const masraflar: MasrafGirdi[] = masrafRolleri(m)
    .flatMap((rol) => tablo(m, rol, TUR.masraf))
    .map((k) => ({ kayitNo: k.kayitNo, tarih: gun(k, "tarih"), muvekkilNo: coz(bag(k, "muvekkilNo") || (oto("masraf", k)?.muvekkilNo ?? "")), ...(oto("masraf", k)?.eslesme ? { eslesme: oto("masraf", k)?.eslesme } : {}), muvekkil: ham(k, "muvekkil"), dosyaNo: bag(k, "dosyaNo"), nevi: ham(k, "nevi"), aciklama: ham(k, "aciklama"), gelir: kurus(k, "gelir"), gider: kurus(k, "gider"), durum: ham(k, "durum"), tahsil: ham(k, "tahsil"), sorumlu: sorumlu(k), ...isaretli("kategori", ham(k, "kategori")), ...isaretli("belgeDurumu", ham(k, "belgeDurumu")), ...isaretli("makbuz", ham(k, "makbuz")) }));
  const muvekkiller: MuvekkilGirdi[] = tablo(m, "muvekkil", TUR.muvekkil).filter((k) => !birlestirildiMi(ham(k, "durum"))).map((k) => ({ no: k.kayitNo, ad: ham(k, "ad"), buro: liste(k, "buro"), sorumlu: sorumlu(k) }));
  const dosyalar: DosyaGirdi[] = DOSYA_TURLERI.flatMap((t) => tablo(m, "dosya", t)).map((k) => ({ no: k.kayitNo, muvekkilNo: coz(bag(k, "muvekkilNo")), kapali: kapaliMi(k) }));
  return { tahsilatlar, anlasmalar, taksitler, masraflar, muvekkiller, dosyalar };
}
