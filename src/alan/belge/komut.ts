import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import { TUR } from "../../sema/tur";
import type { Adim } from "../../veri/plan";
import { damgala, dosyaBul, metin, refOf, yazAdimi, yeniNo, type Baglam, type Tablo } from "../dosya/depo";
import { damga, reddet, tarihGecerli, tcVarMi, trTarih, type KomutSonuc } from "../ortak";

const yok = (ad: string): KomutSonuc => reddet("sekme_yok", undefined, { sekme: ad });

function plan(ctx: Baglam, komutId: string, ad: string, adimlar: Adim[], t: Tablo, etkinlik: string): KomutSonuc {
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [t], ctx), kirli: [] }, uyarilar: [], etkinlik };
}

const satirBul = (t: Tablo, no: string) => t.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(no));
const gonderildi = (d: string): boolean => /^g[oö]nderildi$/i.test(d.trim().replace("İ", "I"));

export interface BelgeKaydetGirdi {
  komutId: string;
  dosya?: string;
  ad: string;
  tur?: string;
  driveId: string;
}

/** "Drive'a kaydet": the Drive file's id and name are recorded; the draft text never reaches the sheet (K-188, K-195). */
export function belgeKaydet(ctx: Baglam, g: BelgeKaydetGirdi): KomutSonuc {
  const t = ctx.depo.kayitTablolari.belge;
  if (!g.driveId.trim()) return reddet("zorunlu_alan", ["driveId"]);
  if (!g.ad.trim()) return reddet("zorunlu_alan", ["ad"]);
  if (tcVarMi(g.ad)) return reddet("tc_kimlik_yasak", ["ad"]);
  if (g.tur !== undefined && tcVarMi(g.tur)) return reddet("tc_kimlik_yasak", ["tur"]);
  if (g.dosya !== undefined && !dosyaBul(ctx.depo, g.dosya)) return reddet("kayit_yok", ["dosya"]);
  if (!t) return yok(TUR.belge);
  const var_ = t.kayitlar.find((k) => metin(k, "belge").trim() === g.driveId.trim());
  if (var_) return reddet("belge_zaten_kayitli", undefined, { kayitNo: var_.kayitNo });
  const no = yeniNo(ctx, "BK", t);
  const degerler: Record<string, string> = { kayit: no, ad: g.ad.trim(), belge: g.driveId.trim(), durum: "Taslak", kim: ctx.kim, neZaman: damga(ctx.simdi, "").split(" · ")[0] ?? "" };
  if (g.dosya) degerler.dosyaNo = g.dosya;
  if (g.tur?.trim()) degerler.tur = g.tur.trim();
  return plan(ctx, g.komutId, "Belge Drive'a kaydedildi", [{ tur: "ekle", sekme: { dosya: t.dosya, sekmeId: t.sekmeId }, kayitNo: no as KayitNo, degerler }], t, `Belge Drive'a kaydedildi · ${no}${g.dosya ? ` · ${g.dosya}` : ""}`);
}

export interface BelgeGonderildiGirdi {
  komutId: string;
  kayitNo: string;
  tarih?: string;
  kanal: string;
}

/** Gmail only ever holds a draft, so a send is known only because the lawyer says so (K-228). */
export function belgeGonderildi(ctx: Baglam, g: BelgeGonderildiGirdi): KomutSonuc {
  const t = ctx.depo.kayitTablolari.belge;
  const satir = t ? satirBul(t, g.kayitNo) : undefined;
  if (!t || !satir) return reddet("kayit_yok");
  if (gonderildi(metin(satir, "durum"))) return reddet("belge_gonderildi_zaten");
  if (!g.kanal.trim()) return reddet("zorunlu_alan", ["kanal"]);
  const tarih = g.tarih ?? ctx.bugun;
  if (!tarihGecerli(tarih, ctx.bugun)) return reddet("gecersiz_tarih", ["tarih"]);
  const adim = yazAdimi(t, satir, { durum: "Gönderildi", gonderim: trTarih(tarih), kanal: g.kanal.trim() });
  if (!adim) return reddet("degisiklik_yok");
  return plan(ctx, g.komutId, "Belge gönderildi", [adim], t, `Belge gönderildi · ${satir.kayitNo} · ${g.kanal.trim()}`);
}

export interface BelgeAlanGirdi {
  komutId: string;
  kayitNo: string;
  alan: string;
  deger: string | null;
}

/** Name, kind, or the dosya a document belongs to; a sent document may be corrected, and the line says so. */
export function belgeAlanDuzenle(ctx: Baglam, g: BelgeAlanGirdi): KomutSonuc {
  const t = ctx.depo.kayitTablolari.belge;
  const satir = t ? satirBul(t, g.kayitNo) : undefined;
  if (!t || !satir) return reddet("kayit_yok");
  if (!["ad", "tur", "dosya"].includes(g.alan)) return reddet("gecersiz_secim", ["alan"]);
  const hedef = g.alan === "dosya" ? "dosyaNo" : g.alan;
  let deger = g.deger?.trim() ?? "";
  if (g.alan === "ad" && deger === "") return reddet("zorunlu_alan", ["ad"]);
  if (g.alan !== "dosya" && tcVarMi(deger)) return reddet("tc_kimlik_yasak", [g.alan]);
  if (g.alan === "dosya" && deger !== "") {
    const b = dosyaBul(ctx.depo, deger);
    if (!b) return reddet("kayit_yok", ["dosya"]);
    deger = b.kayit.kayitNo;
  }
  const adim = yazAdimi(t, satir, { [hedef]: deger });
  if (!adim) return reddet("degisiklik_yok");
  const duzeltme = gonderildi(metin(satir, "durum")) ? " · gönderilmiş belge düzeltildi" : "";
  return plan(ctx, g.komutId, "Belge düzeltildi", [adim], t, `Belge düzeltildi · ${satir.kayitNo} · ${g.alan}${duzeltme}`);
}

/** "Taslağı sil": the rows go to SİLİNENLER; the Drive file is never touched; a sent document is never deleted (K-195). */
export function belgeSil(ctx: Baglam, g: { komutId: string; kayitNolar: string[] }): KomutSonuc {
  const t = ctx.depo.kayitTablolari.belge;
  if (g.kayitNolar.length === 0) return reddet("zorunlu_alan", ["kayitNolar"]);
  const gorulen = new Set<string>();
  for (const no of g.kayitNolar) {
    const a = kayitAnahtari(no);
    if (gorulen.has(a)) return reddet("ayni_kayit");
    gorulen.add(a);
  }
  if (!t) return reddet("kayit_yok", undefined, { kayitNo: g.kayitNolar[0] ?? "" });
  const satirlar = [];
  for (const no of g.kayitNolar) {
    const s = satirBul(t, no);
    if (!s) return reddet("kayit_yok", undefined, { kayitNo: no });
    satirlar.push(s);
  }
  for (const s of satirlar) if (gonderildi(metin(s, "durum"))) return reddet("gonderilmis_belge_silinmez", undefined, { kayitNo: s.kayitNo });
  const adimlar: Adim[] = satirlar.map((s) => ({ tur: "sil", ref: refOf(t, s.kayitNo), mod: "silinenler", neden: "Taslak silindi", geriAlinir: true }));
  return plan(ctx, g.komutId, "Belge kaydı silindi", adimlar, t, satirlar.length === 1 ? `Belge kaydı silindi · ${satirlar[0]?.kayitNo}` : `${satirlar.length} belge kaydı silindi`);
}
