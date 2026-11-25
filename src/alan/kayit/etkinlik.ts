import type { Deger } from "../../cekirdek/kayit";
import { baslikNorm } from "../../cekirdek/metin";
import { B, T } from "./basliklar";
import { siradakiNo } from "./kural";
import { ekle, sekme } from "./plan";
import type { Plan } from "./tipler";
import type { KayitDeposu } from "./tipler";

const AD: Record<string, string> = {
  dosyaAlanDuzenle: "Dosya alanı değişti",
  pinBelirle: "PIN değişti",
  geriAl: "Geri alındı",
  gorevEkle: "Görev eklendi",
  gorevDuzenle: "Görev düzeltildi",
  gorevTamamla: "Görev tamamlandı",
  gorevSil: "Görev silindi",
  toplantiEkle: "Toplantı eklendi",
  notEkle: "Not eklendi",
};

/**
 * One activity line for a plan: who, when, which kayıt, and what changed.
 * Amounts and document text are named, not quoted. A refused command never reaches here.
 * A plan that is already only an activity line, or a HATALAR plan, is returned unchanged.
 */
export function etkinlikSatiri(plan: Plan, store: KayitDeposu): Plan {
  if (plan.ad === "hataKaydet" || plan.adimlar.length === 0) return plan;
  if (plan.adimlar.every((a) => a.tur === "ekle" && a.sekme.ad === T.hata)) return plan;
  if (plan.adimlar.some((a) => a.tur === "ekle" && a.sekme.ad === T.etkinlik)) return plan;
  const no = siradakiNo(store, "H");
  const adim = ekle(sekme(store.uygulamaId, store.sekmeId.etkinlik, T.etkinlik), no, {
    [store.noBaslik]: no,
    [B.tarihSaat]: plan.at,
    [B.kim]: plan.kim,
    [B.cihaz]: store.cihaz,
    [B.kayit]: anaKayit(plan),
    [B.olay]: olayMetni(plan, store),
  });
  return { ...plan, adimlar: [...plan.adimlar, adim.tur === "ekle" ? { ...adim, gunluk: true } : adim] };
}

function olayMetni(plan: Plan, store: KayitDeposu): string {
  const ad = AD[plan.ad] ?? plan.ad;
  const kayit = anaKayit(plan);
  if (plan.ad === "pinBelirle") return `${ad} · ${kayit}`;
  if (plan.ad === "geriAl") {
    const eski = plan.geriKomut ? (AD[plan.geriKomut] ?? plan.geriKomut) : "";
    return eski ? `${ad} — ${eski} · ${kayit}` : `${ad} · ${kayit}`;
  }
  const detay = kes(detayMetni(plan, store));
  return detay ? `${ad} — ${detay} · ${kayit}` : `${ad} · ${kayit}`;
}

function detayMetni(plan: Plan, store: KayitDeposu): string {
  const parca: string[] = [];
  for (const adim of plan.adimlar) {
    if (adim.tur !== "yaz") continue;
    for (const h of adim.hucreler) {
      if (atla(store, h.alan)) continue;
      const ad = h.alan.toLocaleLowerCase("tr");
      if (gizle(store, h.alan)) parca.push(ad);
      else parca.push(`${ad}: “${yazi(h.once)}” → “${yazi(h.sonra)}”`);
    }
  }
  if (plan.onay === "mukerrer") parca.push("mükerrer olduğu onaylandı");
  return parca.join(", ");
}

function kes(detay: string): string {
  return detay.length > 60 ? `${detay.slice(0, 60)}…` : detay;
}

function atla(store: KayitDeposu, alan: string): boolean {
  const n = baslikNorm(alan);
  return n === baslikNorm(store.noBaslik) || n === baslikNorm("son güncelleme");
}

function gizle(store: KayitDeposu, alan: string): boolean {
  const n = baslikNorm(alan);
  const liste = [...(store.paraAlanlar ?? []), ...(store.belgeAlanlar ?? [])];
  return liste.some((a) => baslikNorm(a) === n);
}

function yazi(d: Deger): string {
  return d == null ? "" : String(d);
}

function anaKayit(plan: Plan): string {
  if (plan.kayit) return plan.kayit;
  for (const a of plan.adimlar) {
    if (a.tur === "yaz" || a.tur === "sil") return a.ref.kayitNo;
    if (a.tur === "ekle") return a.kayitNo;
  }
  return "";
}
