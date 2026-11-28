import { GERI_GETIRILDI } from "../../sema/silinen";
import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import { arabulucuMu, kapandiMi } from "../../sema/durumlar";
import type { Adim } from "../../veri/plan";
import { reddet, type KomutSonuc } from "../ortak";
import { baglantilar, damgala, dosyaBul, muvekkilBul, refOf, sayilar, yazAdimi, type Baglam } from "./depo";
import { referansBul } from "./referans";

/** The typed word that confirms a removal (Q-18). */
export const SIL_KELIMESI = "SİL";

export interface SilGirdi {
  komutId: string;
  kayitNo: string;
  neden: string;
  onayKelimesi: string;
}

/** What still points at a record, as the refusal says it: the number of rows and the kinds of tab they are in. */
function bagimlilik(ctx: Baglam, kayitNo: string): { sayi: number; turler: string } | null {
  const r = referansBul(ctx.depo.referanslar, kayitNo);
  if (r.length === 0) return null;
  const satirlar = new Set(r.map((x) => `${x.dosya}|${x.sekmeId}|${x.kayitNo}`));
  return { sayi: satirlar.size, turler: [...new Set(r.map((x) => x.sekme.toLocaleLowerCase("en")))].sort().join(", ") };
}

function onayla(g: SilGirdi): KomutSonuc | null {
  if (!g.neden.trim()) return reddet("zorunlu_alan", ["neden"]);
  if (g.onayKelimesi !== SIL_KELIMESI) return reddet("onay_kelimesi");
  return null;
}

/** "Sil" on a dosya: only when nothing points at it; the row is copied to SİLİNENLER and its number is retired. */
export function dosyaSil(ctx: Baglam, g: SilGirdi): KomutSonuc {
  const b = dosyaBul(ctx.depo, g.kayitNo);
  if (!b) return reddet("kayit_yok");
  const red = onayla(g);
  if (red) return red;
  const bag = bagimlilik(ctx, b.kayit.kayitNo);
  if (bag) return reddet("bagimli_var", undefined, { sayi: String(bag.sayi), turler: bag.turler });
  const haric = new Set([kayitAnahtari(b.kayit.kayitNo)]);
  const adimlar: Adim[] = [{ tur: "sil", ref: refOf(b.tablo, b.kayit.kayitNo), mod: "silinenler", neden: g.neden.trim() }];
  for (const no of baglantilar(b.kayit, "muvekkilNo")) {
    const m = muvekkilBul(ctx.depo, no);
    if (!m) continue;
    const s = sayilar(ctx.depo, no, haric);
    const a = yazAdimi(ctx.depo.muvekkil, m, { derdest: String(s.derdest), toplam: String(s.toplam) });
    if (a) adimlar.push(a);
  }
  return { durum: "plan", plan: { komutId: g.komutId, ad: "Dosya silindi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [b.tablo, ctx.depo.muvekkil], ctx), kirli: [] }, uyarilar: [], etkinlik: `Dosya silindi · ${b.kayit.kayitNo} · ${g.neden.trim()}` };
}

/** "Sil" on a müvekkil: only when no dosya and no other row names it. */
export function muvekkilSil(ctx: Baglam, g: SilGirdi): KomutSonuc {
  const m = muvekkilBul(ctx.depo, g.kayitNo);
  if (!m) return reddet("kayit_yok");
  const red = onayla(g);
  if (red) return red;
  const bag = bagimlilik(ctx, m.kayitNo);
  if (bag) return reddet("bagimli_var", undefined, { sayi: String(bag.sayi), turler: bag.turler });
  const adimlar: Adim[] = [{ tur: "sil", ref: refOf(ctx.depo.muvekkil, m.kayitNo), mod: "silinenler", neden: g.neden.trim() }];
  return { durum: "plan", plan: { komutId: g.komutId, ad: "Müvekkil silindi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [ctx.depo.muvekkil], ctx), kirli: [] }, uyarilar: [], etkinlik: `Müvekkil silindi · ${m.kayitNo} · ${g.neden.trim()}` };
}

export interface GeriGetirGirdi {
  komutId: string;
  tur: "dosya" | "muvekkil";
  kayitNo: string;
}

/**
 * "Geri getir": a record whose row vanished from the sheet while this session was open is written back, with its cells
 * as they were last read. It needs its number to be free: a live row that already carries it is a different record.
 */
export function kayitGeriGetir(ctx: Baglam, g: GeriGetirGirdi): KomutSonuc {
  const d = ctx.depo;
  const a = kayitAnahtari(g.kayitNo);
  const p = d.pasif.find((x) => x.tur === g.tur && kayitAnahtari(x.kayitNo) === a);
  const canli = g.tur === "dosya" ? dosyaBul(d, g.kayitNo)?.kayit : muvekkilBul(d, g.kayitNo);
  if (!p) return reddet(canli ? "pasif_degil" : "kayit_yok");
  if (canli) return reddet("numara_dolu");
  const degerler: Record<string, string> = { ...p.degerler };
  const adimlar: Adim[] = [];
  if (g.tur === "muvekkil") {
    const s = sayilar(d, g.kayitNo);
    degerler.derdest = String(s.derdest);
    degerler.toplam = String(s.toplam);
  }
  adimlar.push({ tur: "ekle", sekme: { dosya: p.dosya, sekmeId: p.sekmeId }, kayitNo: p.kayitNo as KayitNo, degerler });
  const tablolar = g.tur === "dosya" ? [...Object.values(d.dosyalar), d.muvekkil] : [d.muvekkil];
  if (g.tur === "dosya") {
    for (const no of (p.degerler.muvekkilNo ?? "").split(/[\s;,]+/).filter(Boolean)) {
      const m = muvekkilBul(d, no);
      if (!m) continue;
      const s = sayilar(d, no);
      const acik = kapandiMi(p.degerler.durum ?? "") || arabulucuMu(p.degerler.sifat ?? "") ? 0 : 1;
      const yaz = yazAdimi(d.muvekkil, m, { derdest: String(s.derdest + acik), toplam: String(s.toplam + (arabulucuMu(p.degerler.sifat ?? "") ? 0 : 1)) });
      if (yaz) adimlar.push(yaz);
    }
  }
  return { durum: "plan", plan: { komutId: g.komutId, ad: "Kayıt geri getirildi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli: [] }, uyarilar: [], etkinlik: `Kayıt geri getirildi · ${p.kayitNo}` };
}


/**
 * "Geri getir" in Kaldırılanlar (publish 1.23): the removed record's row still stands in its tab, so a log line saying it
 * is back lifts the retirement of its number; the client's counts are worked out again.
 */
export function kayitGeriYukle(ctx: Baglam, g: GeriGetirGirdi): KomutSonuc {
  const d = ctx.depo;
  const a = kayitAnahtari(g.kayitNo);
  const x = (d.kaldirilan ?? []).find((y) => y.tur === g.tur && kayitAnahtari(y.kayit.kayitNo) === a);
  if (!x) return reddet((g.tur === "dosya" ? dosyaBul(d, g.kayitNo) : muvekkilBul(d, g.kayitNo)) ? "pasif_degil" : "kayit_yok");
  const adimlar: Adim[] = [{ tur: "sil", ref: refOf(x.tablo, x.kayit.kayitNo), mod: "silinenler", neden: GERI_GETIRILDI }];
  if (g.tur === "dosya") {
    const durum = String(x.kayit.alanlar.durum?.ham ?? "");
    const arabulucu = arabulucuMu(String(x.kayit.alanlar.sifat?.ham ?? ""));
    for (const no of baglantilar(x.kayit, "muvekkilNo")) {
      const m = muvekkilBul(d, no);
      if (!m) continue;
      const s = sayilar(d, no);
      const yaz = yazAdimi(d.muvekkil, m, { derdest: String(s.derdest + (kapandiMi(durum) || arabulucu ? 0 : 1)), toplam: String(s.toplam + (arabulucu ? 0 : 1)) });
      if (yaz) adimlar.push(yaz);
    }
  }
  return { durum: "plan", plan: { komutId: g.komutId, ad: "Kayıt geri getirildi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [d.muvekkil], ctx), kirli: [] }, uyarilar: [], etkinlik: `Kayıt geri getirildi · ${x.kayit.kayitNo}` };
}
