import type { RowRef } from "../cekirdek/kayit";
import type { HataKodu } from "../cekirdek/hata";
import { baglantilar, dosyaBul, metin, type DosyaDeposu } from "../alan/dosya/depo";
import { istenenEtkinlik, type Istenen } from "../alan/durusma/etkinlik";
import { durusmaBul, durusmalar } from "../alan/durusma/ortak";
import type { TakvimGirdi, TakvimOlay, TakvimPlug } from "../google/takvim";
import { TUR } from "../sema/tur";
import type { Magaza } from "./baglan";
import { depoKur } from "./komutlar";

/** What the Calendar chip says (docs/spec/durusma.md §1). */
export type TakvimDurumu = { durum: "bos" } | { durum: "esit" } | { durum: "bekliyor"; kod: HataKodu; sayi: number };

export type TakipSonucu = "olusturuldu" | "guncellendi" | "silindi" | "esit" | "dokunulmadi";
const SONUCLAR: readonly string[] = ["olusturuldu", "guncellendi", "silindi", "esit", "dokunulmadi"];

export interface TakipBaglami {
  takvim(): Promise<TakvimPlug | null>;
  magaza(): Magaza | null;
  /** Writes the new event's id back to the hearing row, as an ordinary command. */
  kimlikYaz(kayitNo: string, takvimKimligi: string): Promise<void>;
  bugun(): string;
}

/** The hearing kayıt nos a plan marked dirty: refs into the hearing file's DURUŞMALAR or BİTEN tabs. */
export function kirliDurusmalar(m: Magaza, kirli: readonly RowRef[]): string[] {
  const d = m.dosyalar.durusma;
  if (!d) return [];
  const sekmeler = new Set(d.tablolar.filter((t) => t.sekme.tur === TUR.durusma || t.sekme.tur === TUR.biten).map((t) => t.sekme.sheetId));
  return [...new Set(kirli.filter((r) => r.dosya === d.id && sekmeler.has(r.sekmeId)).map((r) => r.kayitNo as string))];
}

const ayniMi = (o: TakvimOlay, i: Istenen): boolean =>
  o.baslik === i.baslik && o.yer === i.yer && o.baslangic === i.baslangic && o.bitis === i.bitis && o.tumGun === i.tumGun && o.aciklama === i.aciklama && [...o.katilimcilar].sort().join() === [...i.katilimcilar].sort().join();

const girdi = (i: Istenen): TakvimGirdi => ({ takvim: i.takvim, baslik: i.baslik, yer: i.yer, baslangic: i.baslangic, bitis: i.bitis, tumGun: i.tumGun, aciklama: i.aciklama, katilimcilar: i.katilimcilar });

/**
 * The reconciler (docs/MIMARI.md §7): for each dirty hearing it works out the wanted event, finds the one there is (by
 * the stored id, else by the marker line), and makes Calendar equal to it. The sheet wins (K-222). A failed Calendar
 * call never touches the sheet; the hearing stays dirty and is tried again (K-224).
 */
export function takipKur(b: TakipBaglami) {
  const kirli = new Set<string>();
  let son: TakvimDurumu = { durum: "bos" };

  function takvimAdi(d: DosyaDeposu, anahtar: Magaza["baglanti"], dosyaNo: string): { takvim: string | null; buroAdi: string } {
    const dosya = dosyaBul(d, dosyaNo);
    const buro = (dosya ? metin(dosya.kayit, "buro") : "").split(/[+;,]/)[0]?.trim() || anahtar?.anaBuro || "";
    const id = anahtar?.takvimler[buro]?.durusma ?? null;
    // a calendar the program must never write (another büro's, YAZMA YOK) is treated as none: the sheet is unaffected
    return { takvim: id && !anahtar?.saltOkunur.includes(id) ? id : null, buroAdi: anahtar?.burolar.find((x) => x.kod === buro)?.ad ?? buro };
  }

  async function bir(plug: TakvimPlug, m: Magaza, d: DosyaDeposu, kayitNo: string): Promise<TakipSonucu | HataKodu> {
    const h = durusmaBul(d, kayitNo);
    const ayar = h ? takvimAdi(d, m.baglanti, baglantilar(h.kayit, "dosya")[0] ?? "") : { takvim: null, buroAdi: "" };
    const istenen = istenenEtkinlik(d, kayitNo, ayar, b.bugun());
    if (istenen === "dokunma") return "dokunulmadi";
    if (istenen === "takvim_yok") return "takvim_yok";
    if (istenen === "yok") {
      // the record is gone: the event goes only if it carries our marker (K-223), in any duruşma calendar
      const isaret = `KCD-ID: ${kayitNo}/m-durusma`;
      let silindi = false;
      for (const t of new Set(Object.values(m.baglanti?.takvimler ?? {}).flatMap((x) => (x.durusma ? [x.durusma] : [])))) {
        const o = await plug.bul(t, isaret);
        if (!o.ok) return o.kod;
        if (o.deger) {
          const s = await plug.sil(t, o.deger.id);
          if (!s.ok) return s.kod;
          silindi = true;
        }
      }
      return silindi ? "silindi" : "dokunulmadi";
    }
    const id = h ? metin(h.kayit, "takvim") : "";
    let var_: TakvimOlay | null = null;
    if (id) {
      const o = await plug.al(istenen.takvim, id);
      if (!o.ok) return o.kod;
      var_ = o.deger;
    }
    if (!var_) {
      const o = await plug.bul(istenen.takvim, istenen.isaret);
      if (!o.ok) return o.kod;
      var_ = o.deger;
    }
    if (!var_) {
      const s = await plug.olustur(istenen.takvim, girdi(istenen));
      if (!s.ok) return s.kod;
      await b.kimlikYaz(kayitNo, s.deger);
      return "olusturuldu";
    }
    if (ayniMi(var_, istenen)) {
      if (id !== var_.id) await b.kimlikYaz(kayitNo, var_.id);
      return "esit";
    }
    const s = await plug.guncelle(istenen.takvim, var_.id, girdi(istenen));
    if (!s.ok) return s.kod;
    if (id !== var_.id) await b.kimlikYaz(kayitNo, var_.id);
    return "guncellendi";
  }

  async function isle(kayitNolar: readonly string[]): Promise<TakvimDurumu> {
    for (const n of kayitNolar) kirli.add(n);
    const m = b.magaza();
    const plug = await b.takvim();
    if (!m || !plug) return (son = kirli.size ? { durum: "bekliyor", kod: "baglanti_yok", sayi: kirli.size } : { durum: "bos" });
    const dep = depoKur(m);
    let sonHata: HataKodu | null = null;
    for (const n of [...kirli]) {
      const d = dep.ok ? dep.deger : null;
      if (!d) break;
      const s = await bir(plug, m, d, n);
      if (SONUCLAR.includes(s)) kirli.delete(n);
      else sonHata = s as HataKodu;
    }
    return (son = sonHata ? { durum: "bekliyor", kod: sonHata, sayi: kirli.size } : { durum: "esit" });
  }

  return {
    isle,
    /** "Google Takvim'e yaz" / "Onar" (D-23): every upcoming hearing and everything still dirty is made equal again. */
    async onar(): Promise<TakvimDurumu> {
      const m = b.magaza();
      const dep = m ? depoKur(m) : null;
      if (dep?.ok) for (const h of durusmalar(dep.deger)) if (h.tarih >= b.bugun()) kirli.add(h.kayit.kayitNo);
      return isle([]);
    },
    durum: () => son,
    kirliSayisi: () => kirli.size,
  };
}
