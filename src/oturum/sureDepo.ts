import type { Sonuc } from "../cekirdek/yanit";
import { red, tamam } from "../cekirdek/yanit";
import type { Birim, TebligTuru } from "../cekirdek/sure";
import { kayitAnahtari } from "../cekirdek/kayit";
import { emekliNumaralar, type OkunanKayit } from "../veri/oku";
import { TUR } from "../sema/tur";
import type { DosyaSatiri, SureDeposu, SureSatiri, TebligatSatiri } from "../alan/sure/depo";
import type { Magaza, TabloIcerik } from "./baglan";

const metin = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();
/** A date cell as `YYYY-AA-GG` (the planners compare days as text), the text as typed when it is not a date. */
const gun = (k: OkunanKayit, alan: string): string => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "string" ? d : metin(k, alan);
};

const TURLER = [
  [TUR.dava, "dava"],
  [TUR.icra, "icra"],
  [TUR.sorusturma, "sorusturma"],
  [TUR.arabuluculuk, "arabuluculuk"],
] as const;

function tablo(m: Magaza, rol: string, tur: string): TabloIcerik | undefined {
  return m.dosyalar[rol]?.tablolar.find((t) => t.sekme.tur === tur && t.okuma);
}

/**
 * The one place that says which rows of the program's own file are still records: a number in the file's SİLİNENLER is
 * retired (a removed or undone record keeps its row, docs/MIMARI.md §4). Readers of süreler, tasks and precedents use it.
 */
export function uygulamaCanli(m: Magaza): (k: OkunanKayit) => boolean {
  const silinen = m.dosyalar.uygulama?.tablolar.find((t) => t.sekme.tur === TUR.silinen)?.okuma;
  const emekli = silinen ? emekliNumaralar(silinen) : new Set<string>();
  return (k) => !emekli.has(kayitAnahtari(k.kayitNo));
}

/**
 * The store the süre and tebligat planners read, built from the files this session holds: the dosyalar of the four
 * kinds, the süre and tebligat rows with their AYRINTI, the team, the settings, and every E and T number in use
 * (hearings, collections, retired rows) so a new number never repeats one.
 */
export function sureDeposuKur(m: Magaza, cihazEki: string): Sonuc<SureDeposu> {
  const b = m.baglanti;
  const uyg = m.dosyalar.uygulama;
  const dosya = m.dosyalar.dosya;
  const sureT = tablo(m, "uygulama", TUR.sure);
  const tebT = tablo(m, "uygulama", TUR.tebligat);
  if (!b || !uyg || !dosya || !sureT?.okuma || !tebT?.okuma) return red("sekme_yok", { sekme: TUR.sure });
  const davalar = tablo(m, "dosya", TUR.dava);
  const icra = tablo(m, "dosya", TUR.icra);
  if (!davalar || !icra) return red("sekme_yok", { sekme: TUR.dava });

  const dosyalar: DosyaSatiri[] = [];
  for (const [tur, ad] of TURLER) {
    for (const k of tablo(m, "dosya", tur)?.okuma?.kayitlar ?? []) {
      dosyalar.push({ kayitNo: k.kayitNo, tur: ad, muvekkil: metin(k, "muvekkil"), ad: metin(k, "konu") || k.kayitNo, sureliIs: metin(k, "sureli"), davaTuru: metin(k, "davaTuru"), konu: metin(k, "konu"), sifat: metin(k, "sifat"), sorumlu: metin(k, "sorumlu") });
    }
  }

  const satirOku = (k: OkunanKayit): SureSatiri => {
    const a = (k.alanlar.ayrinti?.deger ?? {}) as Record<string, unknown>;
    return {
      kayitNo: k.kayitNo,
      dosya: metin(k, "dosyaNo"),
      baslik: metin(k, "tur"),
      baslangic: gun(k, "baslangic"),
      sonGun: gun(k, "son"),
      guvenli: gun(k, "guvenli"),
      dayanak: metin(k, "dayanak"),
      durum: metin(k, "durum"),
      sorumlu: metin(k, "sorumlu"),
      onaylayan: metin(k, "onaylayan"),
      onayTarihi: gun(k, "onayTarihi"),
      kaynak: metin(k, "kaynak"),
      kural: metin(k, "kural"),
      karsi: metin(k, "karsi"),
      sureKaynagi: metin(k, "sureKaynagi"),
      kim: metin(k, "kim"),
      neZaman: metin(k, "neZaman"),
      neden: metin(k, "neden"),
      uyap: metin(k, "uyap"),
      tamamlayan: metin(k, "tamamlayan"),
      tamamlanma: gun(k, "tamamlanma"),
      tebligat: (typeof a.tebligat === "string" ? a.tebligat : "fiziki") as TebligTuru,
      ivedi: a.ivedi === true,
      tutuklu: a.tutuklu === true,
      n: typeof a.n === "number" ? a.n : null,
      birim: typeof a.birim === "string" ? (a.birim as Birim) : null,
      takvim: typeof a.takvimKimligi === "string" ? a.takvimKimligi.trim() : "",
      ayrintiHam: metin(k, "ayrinti"),
    };
  };
  const canli = uygulamaCanli(m);
  const sureler = sureT.okuma.kayitlar.filter(canli).map(satirOku);
  const geriAlinan = sureT.okuma.kayitlar.filter((k) => !canli(k)).map(satirOku);

  const tebligatlar: TebligatSatiri[] = tebT.okuma.kayitlar.map((k) => ({ kayitNo: k.kayitNo, dosya: metin(k, "dosyaNo"), tebligTarihi: gun(k, "teblig"), konu: metin(k, "konu"), kanal: metin(k, "kaynak"), belge: metin(k, "belge"), sureKayit: metin(k, "sureKayit"), durum: metin(k, "durum") }));

  // every E and T number in any readable tab or retired row: another series member must never be repeated
  const numaralar = new Set<string>();
  for (const d of Object.values(m.dosyalar)) {
    for (const t of d.tablolar) for (const k of t.okuma?.kayitlar ?? []) if (/^[ET]-\d/i.test(k.kayitNo)) numaralar.add(k.kayitNo);
  }
  const ayarlar = Object.entries(b.ayarlar).map(([anahtar, deger]) => ({ anahtar, deger: String(deger) }));
  return tamam({
    cihaz: cihazEki,
    yer: { kayitlarDosya: uyg.id, sureler: sureT.sekme.sheetId, tebligat: tebT.sekme.sheetId, listeDosya: dosya.id, davalar: davalar.sekme.sheetId, icra: icra.sekme.sheetId, baglantiDosya: "", ayarlar: 0 },
    dosyalar,
    sureler,
    geriAlinan,
    tebligatlar,
    ekip: b.ekip.filter((e) => e.aktif).map((e) => ({ ad: e.kisa, rol: e.rol })),
    ayarlar,
    numaralar: [...numaralar],
    tavanE: b.numaralar.E ?? 0,
    tavanT: b.numaralar.T ?? 0,
    buro: b.anaBuro,
    takvimId: b.takvimler[b.anaBuro]?.gorev ?? "",
  });
}
