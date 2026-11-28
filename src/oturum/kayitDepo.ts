import { emekliNumaralar } from "../veri/oku";
import type { KayitNo } from "../cekirdek/kayit";
import type { Sonuc } from "../cekirdek/yanit";
import { red, tamam } from "../cekirdek/yanit";
import { GOREV_ALAN } from "../sema/kayitlar";
import { TUR } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";
import type { DosyaKaydi, DosyaTuru, GorevKaydi, KayitDeposu, NotKaydi } from "../alan/kayit/tipler";
import type { Magaza } from "./baglan";

const ham = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();
const bos = (s: string): string | null => (s === "" ? null : s);
const gun = (k: OkunanKayit, alan: string): string | null => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "string" ? d : bos(ham(k, alan));
};

/** One key of the AYRINTI cell as text; empty when the cell is empty or not an object. */
export function ayrintiAnahtari(k: OkunanKayit, anahtar: string): string {
  const a = k.alanlar.ayrinti?.deger;
  const d = a !== null && typeof a === "object" && !Array.isArray(a) ? (a as Record<string, unknown>)[anahtar] : undefined;
  return typeof d === "string" ? d.trim() : "";
}

const TURLER: readonly [string, DosyaTuru][] = [
  [TUR.dava, "dava"],
  [TUR.icra, "icra"],
  [TUR.sorusturma, "sorusturma"],
  [TUR.arabuluculuk, "arabuluculuk"],
];

/**
 * The store the görev, toplantı and not planners read, built from the files this session holds: the dosyalar, the
 * müvekkiller, the görev and not rows, the numbers that must not be made again.
 */
export function kayitDeposuKur(m: Magaza, kim: string, cihazEki: string): Sonuc<KayitDeposu> {
  const b = m.baglanti;
  const uyg = m.dosyalar.uygulama;
  const dosya = m.dosyalar.dosya;
  const gorevT = uyg?.tablolar.find((t) => t.sekme.tur === TUR.gorev && t.okuma);
  const notT = uyg?.tablolar.find((t) => t.sekme.tur === TUR.not && t.okuma);
  const etkT = uyg?.tablolar.find((t) => t.sekme.tur === TUR.etkinlik && t.okuma);
  const arabT = dosya?.tablolar.find((t) => t.sekme.tur === TUR.arabuluculuk && t.okuma);
  if (!b || !uyg || !dosya || !gorevT?.okuma || !notT?.okuma || !arabT) return red("sekme_yok", { sekme: TUR.gorev });

  const dosyalar: DosyaKaydi[] = [];
  for (const [tur, ad] of TURLER) {
    for (const k of dosya.tablolar.find((t) => t.sekme.tur === tur)?.okuma?.kayitlar ?? []) {
      dosyalar.push({ kayitNo: k.kayitNo as KayitNo, tur: ad, muvekkilNo: (k.alanlar.muvekkilNo?.deger as string[] | undefined)?.[0] as KayitNo, durum: ham(k, "durum"), mahkeme: ham(k, "merci"), esas: ham(k, "esas"), baslik: ham(k, "konu"), toplantiTarihleri: ad === "arabuluculuk" ? bos(ham(k, "sonraki")) : null });
    }
  }
  const muvekkiller = (m.dosyalar.muvekkil?.tablolar.find((t) => t.sekme.tur === TUR.muvekkil)?.okuma?.kayitlar ?? []).map((k) => ({ kayitNo: k.kayitNo as KayitNo, ad: ham(k, "ad") }));
  const gorevler: GorevKaydi[] = gorevT.okuma.kayitlar.map((k) => ({
    kayitNo: k.kayitNo as KayitNo,
    is: ham(k, "gorev"),
    durum: ham(k, "durum"),
    son: gun(k, "son"),
    saat: bos(ham(k, "saat")),
    dosyaNo: bos(ham(k, "dosyaNo")),
    dosyaEtiket: bos(ham(k, "dosya")),
    muvekkilNo: bos(ham(k, "muvekkilNo")),
    sorumlu: ham(k, "sorumlu"),
    atayan: bos(ham(k, "atayan")),
    olusturma: gun(k, "olusturma"),
    tamamlanma: gun(k, "tamamlanma"),
    kaynak: bos(ham(k, "kaynak")),
    not: bos(ham(k, "not")),
    bitis: gun(k, "bitis"),
    tur: bos(ham(k, "tur")),
    belge: bos(ham(k, "belge")),
    takvimKimligi: bos(ayrintiAnahtari(k, "takvimKimligi")),
    ayrintiHam: bos(ham(k, "ayrinti")),
  }));
  const notlar: NotKaydi[] = notT.okuma.kayitlar.map((k) => ({ kayitNo: k.kayitNo as KayitNo, tarih: ham(k, "tarih"), kim: ham(k, "kim"), kayit: ham(k, "kayit") as KayitNo, kayitAdi: ham(k, "kayitAdi"), metin: ham(k, "not"), tur: ham(k, "tur") }));
  const etkinlik = (etkT?.okuma?.kayitlar ?? []).map((k) => ({ kayitNo: k.kayitNo as KayitNo, zaman: ham(k, "tarihSaat"), kim: ham(k, "kim"), cihaz: ham(k, "cihaz"), kayit: ham(k, "kayit"), olay: ham(k, "olay") }));
  const emekli: string[] = [];
  for (const d of Object.values(m.dosyalar)) for (const t of d.tablolar) if (t.sekme.tur === TUR.silinen && t.okuma) emekli.push(...emekliNumaralar(t.okuma));
  return tamam({
    kim,
    cihaz: cihazEki,
    ekip: b.ekip.map((e) => ({ kisa: e.kisa, ad: e.ad, aktif: e.aktif })),
    dosyalar,
    muvekkiller,
    gorevler,
    notlar,
    etkinlik,
    emekli,
    tavan: b.numaralar,
    uygulamaId: uyg.id,
    dosyaId: dosya.id,
    sekmeId: { gorev: gorevT.sekme.sheetId, not: notT.sekme.sheetId, etkinlik: etkT?.sekme.sheetId ?? 0, arabuluculuk: arabT.sekme.sheetId },
    noBaslik: GOREV_ALAN[0]?.basliklar[0] ?? "",
  });
}
