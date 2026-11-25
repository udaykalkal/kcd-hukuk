import { kayitAnahtari } from "../cekirdek/kayit";
import { baslikNorm } from "../cekirdek/metin";
import type { Tablo } from "../alan/dosya/depo";
import { yazimAlanlari, type TaramaSatiri, type YazimBaglami, type YazimTuru } from "../alan/yazim";
import { TUR } from "../sema/tur";
import { emekliNumaralar, type OkunanKayit } from "../veri/oku";
import type { DosyaIcerik, Magaza } from "./baglan";

/** One row of the store as the writing rules see it, with where it lives. */
export interface YazimKaydi {
  satir: TaramaSatiri;
  tablo: Tablo;
  kayit: OkunanKayit;
}

/** Which tabs of which file hold each kind, and the dosya kind where a rule depends on it. */
const KAYNAKLAR: readonly { tur: YazimTuru; rol: string; sekme: string; dosyaTuru?: string }[] = [
  { tur: "muvekkil", rol: "muvekkil", sekme: TUR.muvekkil },
  { tur: "dosya", rol: "dosya", sekme: TUR.dava, dosyaTuru: "dava" },
  { tur: "dosya", rol: "dosya", sekme: TUR.icra, dosyaTuru: "icra" },
  { tur: "dosya", rol: "dosya", sekme: TUR.sorusturma, dosyaTuru: "sorusturma" },
  { tur: "dosya", rol: "dosya", sekme: TUR.arabuluculuk, dosyaTuru: "arabuluculuk" },
  { tur: "durusma", rol: "durusma", sekme: TUR.durusma },
  { tur: "gorev", rol: "uygulama", sekme: TUR.gorev },
  { tur: "not", rol: "uygulama", sekme: TUR.not },
  { tur: "sure", rol: "uygulama", sekme: TUR.sure },
];

function emekli(d: DosyaIcerik): Set<string> {
  const t = d.tablolar.find((x) => x.sekme.tur === TUR.silinen);
  return t?.okuma ? emekliNumaralar(t.okuma) : new Set();
}

/** The team's short names. */
export function yazimBaglami(m: Magaza): YazimBaglami {
  return { ekip: (m.baglanti?.ekip ?? []).filter((e) => e.aktif).map((e) => ({ kisa: e.kisa, ad: e.ad })) };
}

/** Every live, writable row of the kinds the rules run over, with its cells as text. A toplantı is a görev row whose TÜR says so. */
export function yazimKayitlari(m: Magaza): YazimKaydi[] {
  const cikti: YazimKaydi[] = [];
  for (const k of KAYNAKLAR) {
    const d = m.dosyalar[k.rol];
    if (!d || d.hata) continue;
    const t = d.tablolar.find((x) => x.sekme.tur === k.sekme && x.okuma && x.hata === null);
    if (!t?.okuma) continue;
    const gitti = emekli(d);
    const tablo: Tablo = { dosya: d.id, sekmeId: t.sekme.sheetId, kayitlar: t.okuma.kayitlar, eksik: new Set(t.okuma.eksikAlanlar) };
    for (const kayit of t.okuma.kayitlar) {
      if (kayit.saltOkunur || !kayit.kayitNo || gitti.has(kayitAnahtari(kayit.kayitNo))) continue;
      const alanlar: Record<string, string> = {};
      for (const a of yazimAlanlari(k.tur === "gorev" ? "toplanti" : k.tur)) alanlar[a] = (kayit.alanlar[a]?.ham ?? "").trim();
      const toplanti = k.tur === "gorev" && baslikNorm(kayit.alanlar.tur?.ham ?? "") === baslikNorm("Toplantı");
      const tur: YazimTuru = toplanti ? "toplanti" : k.tur;
      cikti.push({ satir: { tur, kayitNo: kayit.kayitNo, alanlar, ...(k.dosyaTuru ? { dosyaTuru: k.dosyaTuru } : {}) }, tablo, kayit });
    }
  }
  return cikti;
}
