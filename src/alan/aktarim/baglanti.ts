import { BAGLANTI_SEKME_AD } from "../../sema/baglanti";
import { alanYaz } from "../yazim";
import { kimlikCoz } from "./kimlik";
import type { AktarimGirdisi, Kayit } from "./tip";
import type { Toplayici } from "./toplayici";

/** Collections that come from the bağlantı dosyası: burolar, kisiler, ayarlar (§3). The counters are built last, from every id in use. */
export function baglantiKoleksiyonlari(g: AktarimGirdisi, topla: Toplayici): Record<string, Kayit[]> {
  const cikti: Record<string, Kayit[]> = {};
  const ekip = g.ekip.filter((e) => e.aktif);

  cikti.burolar = g.baglanti.burolar.map((b, i) => ({ id: b.kod, ad: b.ad, renk: b.renk, ana: b.ana, kaynak: { dosya: "baglanti", sekme: BAGLANTI_SEKME_AD.buro, satir: i + 2 } }));

  cikti.kisiler = g.ekip.map((e, i): Kayit => {
    const k: Kayit = { id: e.kisa };
    const ad = e.ad?.trim();
    if (ad) {
      const r = alanYaz("muvekkil", "yetkili", ad, { ekip });
      k.ad = r && !r.soru ? r.deger : ad;
      if (r?.soru) topla.soru("kisiler", e.kisa, "ad", ad, r.soru);
      else if (r?.degisti) topla.degisiklik("kisiler", e.kisa, "ad", ad, r.deger, "kisi");
    }
    if (e.gelir?.trim()) k.gelirKisaltmasi = e.gelir.trim();
    if (e.rol?.trim()) k.rol = e.rol.trim();
    if (e.buro?.trim()) k.buro = e.buro.trim();
    const posta = e.eposta?.trim();
    if (posta) {
      const r = alanYaz("muvekkil", "eposta", posta, { ekip });
      k.eposta = r && !r.soru ? r.deger : posta;
      if (r?.soru) topla.soru("kisiler", e.kisa, "eposta", posta, r.soru);
      else if (r?.degisti) topla.degisiklik("kisiler", e.kisa, "eposta", posta, r.deger, "eposta");
    }
    k.aktif = e.aktif;
    k.kaynak = { dosya: "baglanti", sekme: BAGLANTI_SEKME_AD.ekip, satir: i + 2 };
    return k;
  });

  const ayarlar: Kayit[] = [];
  const ekle = (anahtar: string, deger: unknown, sekme: string): void => {
    if (anahtar === "" || anahtar.includes("/")) {
      topla.atlananlar.push({ koleksiyon: "ayarlar", kaynak: { dosya: "baglanti", sekme, satir: 0 }, neden: `Ayar anahtarı veritabanı kimliği olamaz: "${anahtar}".` });
      return;
    }
    ayarlar.push({ id: anahtar, deger, kaynak: { dosya: "baglanti", sekme, satir: 0 } });
  };
  for (const [a, d] of Object.entries(g.baglanti.ayarlar)) ekle(a, d, BAGLANTI_SEKME_AD.ayar);
  if (g.baglanti.klasorler?.length) ekle("klasorler", g.baglanti.klasorler.map((k) => ({ ...k })), BAGLANTI_SEKME_AD.klasor);
  if (g.baglanti.takvimler && Object.keys(g.baglanti.takvimler).length) ekle("takvimler", g.baglanti.takvimler, BAGLANTI_SEKME_AD.takvim);
  if (g.baglanti.eposta && Object.keys(g.baglanti.eposta).length) ekle("eposta", g.baglanti.eposta, BAGLANTI_SEKME_AD.eposta);
  cikti.ayarlar = ayarlar;
  return cikti;
}

/**
 * One counter per series: the highest number in use (every imported id and every number the removal logs retired), or the
 * hand-kept floor of NUMARALAR when that is higher (docs/VERITABANI.md §3, §4). `son` is the last number issued.
 */
export function sayaclarKur(idler: readonly string[], numaralar: Readonly<Record<string, number>>): Kayit[] {
  const enBuyuk = new Map<string, number>();
  for (const id of idler) {
    const k = kimlikCoz(id);
    if (!k || k.seri === "OZ") continue;
    enBuyuk.set(k.seri, Math.max(enBuyuk.get(k.seri) ?? 0, k.sayi));
  }
  for (const [seri, taban] of Object.entries(numaralar)) {
    const s = seri.trim().toUpperCase();
    if (s !== "" && Number.isFinite(taban)) enBuyuk.set(s, Math.max(enBuyuk.get(s) ?? 0, Math.trunc(taban)));
  }
  return [...enBuyuk.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, son]) => ({ id, son }));
}
