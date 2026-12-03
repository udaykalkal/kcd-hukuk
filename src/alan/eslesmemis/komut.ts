import { kayitAnahtari } from "../../cekirdek/kayit";
import type { OkunanKayit } from "../../veri/oku";
import type { Adim, Hucre } from "../../veri/plan";
import { baglantilar, damgala, dosyaBul, DOSYA_TURLERI, metin, muvekkilBul, refOf, type Baglam, type Tablo } from "../dosya/depo";
import { reddet, type KomutSonuc } from "../ortak";

export interface BaglaGirdi {
  komutId: string;
  tur: "tahsilat" | "masraf" | "anlasma" | "dosya";
  kayitNolar: string[];
  /** The müvekkil's number; empty unbinds ("Bağı kaldır"), which needs `neden`. */
  muvekkil: string;
  /** One of that müvekkil's dosyalar, or none ("dosya seçmeden"). Not for a dosya row. */
  dosya?: string;
  neden?: string;
  /** A row already tied to ANOTHER müvekkil is refused unless a change of the tie was asked for. */
  degistir?: boolean;
}

/** Who last wrote the row: the short name after the dot in its SON GÜNCELLEME stamp ("22.11.2026 14:05 · AY"), or plain words. */
function kimYazdi(satir: OkunanKayit): string {
  const k = metin(satir, "guncelleme").split("·").slice(1).join("·").trim();
  return k !== "" ? k : "başka biri";
}

/** The tables a kind of row lives in. A dosya row may sit in any of the four dosya tabs. */
function tablolar(ctx: Baglam, tur: BaglaGirdi["tur"]): readonly Tablo[] | KomutSonuc {
  const d = ctx.depo;
  if (tur === "tahsilat") return d.gelirTablolari.tahsilat ? [d.gelirTablolari.tahsilat] : reddet("sekme_yok", undefined, { sekme: "Tahsilatlar" });
  if (tur === "anlasma") return d.gelirTablolari.anlasma ? [d.gelirTablolari.anlasma] : reddet("sekme_yok", undefined, { sekme: "Anlaşmalar" });
  if (tur === "masraf") {
    if (!d.masraf) return reddet("sekme_yok", undefined, { sekme: "Masraf defteri" });
    if (!d.masraf.yazilabilir) return reddet("canli_defter");
    return [d.masraf.defter];
  }
  return DOSYA_TURLERI.map((t) => d.dosyalar[t]);
}

const silindi = (k: OkunanKayit): boolean => /^silindi$/i.test(metin(k, "durum").trim());

/**
 * "Müvekkile bağla": ties rows that are not tied to a müvekkil (or changes a tie, or removes one). It writes MÜVEKKİL NO, the müvekkil's
 * name into MÜVEKKİL only when that cell is empty (the typed label is evidence and stays), and DOSYA NO when a dosya is given. A dosya
 * that is not one of that müvekkil's is refused. One activity line, undoable like any cell write.
 */
export function kayitMuvekkileBagla(ctx: Baglam, g: BaglaGirdi): KomutSonuc {
  if (g.kayitNolar.length === 0) return reddet("kayit_yok");
  const t = tablolar(ctx, g.tur);
  if (!Array.isArray(t)) return t as KomutSonuc;
  const tablolarListe = t as readonly Tablo[];
  const kaldir = g.muvekkil.trim() === "";
  if (kaldir && (g.neden ?? "").trim() === "") return reddet("neden_gerekli");
  const m = kaldir ? null : muvekkilBul(ctx.depo, g.muvekkil);
  if (!kaldir && !m) return reddet("muvekkil_yok");
  if (g.dosya && g.tur === "dosya") return reddet("alan_salt_okunur", ["dosya"], { alan: "dosya" });
  if (g.dosya && m) {
    const b = dosyaBul(ctx.depo, g.dosya);
    if (!b) return reddet("dosya_yok");
    if (!baglantilar(b.kayit, "muvekkilNo").some((n) => kayitAnahtari(n) === kayitAnahtari(m.kayitNo))) return reddet("dosya_baska_muvekkilin");
  }
  const adimlar: Adim[] = [];
  const kullanilan: Tablo[] = [];
  let zatenBagli: OkunanKayit | null = null;
  // what the rows hold now (the session reads them again before this runs): a tie another person made is not made again or overwritten
  if (m) {
    for (const no of g.kayitNolar) {
      const sat = tablolarListe.flatMap((tb) => tb.kayitlar).find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(no));
      const mevcut = sat && !silindi(sat) ? baglantilar(sat, "muvekkilNo") : [];
      if (!sat || mevcut.length === 0) continue;
      if (mevcut.some((n) => kayitAnahtari(n) === kayitAnahtari(m.kayitNo))) zatenBagli ??= sat;
      else if (!g.degistir) return reddet("baska_muvekkile_bagli", undefined, { kim: kimYazdi(sat), kayitNo: mevcut[0] ?? "" });
    }
  }
  for (const no of g.kayitNolar) {
    let bulunan: { tablo: Tablo; satir: OkunanKayit } | null = null;
    for (const tb of tablolarListe) {
      const s = tb.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(no));
      if (s) bulunan = { tablo: tb, satir: s };
    }
    if (!bulunan) return reddet("kayit_yok");
    const { tablo, satir } = bulunan;
    if (silindi(satir)) return reddet("kayit_silinmis");
    const h: Record<string, string> = {};
    if (m) {
      h.muvekkilNo = m.kayitNo;
      if (metin(satir, "muvekkil").trim() === "") h.muvekkil = metin(m, "ad");
      if (g.dosya) h.dosyaNo = g.dosya;
    } else {
      h.muvekkilNo = "";
      if (g.tur !== "dosya") h.dosyaNo = "";
    }
    const yaz: Hucre[] = Object.entries(h).flatMap(([alan, sonra]) => (tablo.eksik.has(alan) || metin(satir, alan) === sonra ? [] : [{ alan, once: metin(satir, alan), sonra }]));
    if (yaz.length === 0) continue;
    adimlar.push({ tur: "yaz", ref: refOf(tablo, satir.kayitNo), hucreler: yaz });
    if (!kullanilan.includes(tablo)) kullanilan.push(tablo);
  }
  if (adimlar.length === 0) return zatenBagli ? reddet("az_once_baglanmis", undefined, { kim: kimYazdi(zatenBagli) }) : reddet("degisiklik_yok");
  const ilk = g.kayitNolar[0] ?? "";
  const etkinlik = kaldir ? `Müvekkil bağı kaldırıldı · ${ilk}${g.kayitNolar.length > 1 ? ` (+${g.kayitNolar.length - 1})` : ""} — ${(g.neden ?? "").trim()}` : `${g.dosya ? "Dosyaya bağlandı" : "Müvekkile bağlandı"} · ${g.kayitNolar.length > 1 ? `${g.kayitNolar.length} ${g.tur === "anlasma" ? "anlaşma" : g.tur}` : ilk} → ${m?.kayitNo ?? ""}${g.dosya ? ` · ${g.dosya}` : ""}`;
  return { durum: "plan", plan: { komutId: g.komutId, ad: kaldir ? "Müvekkil bağı kaldırıldı" : g.dosya ? "Dosyaya bağlandı" : "Müvekkile bağlandı", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, kullanilan, ctx), kirli: [] }, uyarilar: [], etkinlik };
}
