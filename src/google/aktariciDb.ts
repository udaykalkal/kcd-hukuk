import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { HataKodu } from "../cekirdek/hata";
import type { Getir } from "./oauth";

/** The relay's door to the office database (docs/VERITABANI.md): the page sends plain records, the relay checks who asks and writes. */
const DB_YOLU = "/aktarici/db";

/** At most this many records in one request. */
export const DB_PARTI = 400;

export type DbOrtam = "deneme";

export interface DbAktarSonucu {
  /** Records written by this request. */
  yazilan: number;
  /** What is left of the day's write allowance. */
  kalan: number;
}

export interface DbDurumu {
  /** Records held per collection. */
  sayilar: Record<string, number>;
  kota: { gun: string; yazilan: number; kalan: number; sinir: number };
}

/** The door the transfer writes through; `dbAktarici` is the real one, `dbKapisiSahte` the fake of the tests. */
export interface VeritabaniKapisi {
  aktar(g: { ortam: DbOrtam; koleksiyon: string; kayitlar: readonly Record<string, unknown>[] }): Promise<Sonuc<DbAktarSonucu>>;
  durum(ortam: DbOrtam): Promise<Sonuc<DbDurumu>>;
}

/** The relay's own words for what went wrong, and the message each becomes. */
const KODLAR: Readonly<Record<string, HataKodu>> = {
  giris_yok: "giris_yok",
  yonetici_degil: "db_yonetici_degil",
  ortam_yok: "db_ortam_yok",
  canli_kapali: "db_canli_kapali",
  koleksiyon_yok: "db_koleksiyon_yok",
  kayit_yok: "db_kayit_yok",
  parti_buyuk: "db_parti_buyuk",
  kayit_bozuk: "db_kayit_bozuk",
  kimlik_bozuk: "db_kimlik_bozuk",
  kimlik_cift: "db_kimlik_cift",
  gunluk_sinir: "db_gunluk_sinir",
  db_yok: "db_yok",
  db_yetki_yok: "db_yetki_yok",
  db_kota: "db_kota",
  db_hata: "db_hata",
  baglanti_yok: "baglanti_yok",
};

const sayi = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);

async function hataOku(y: { json(): Promise<unknown> }): Promise<Sonuc<never>> {
  const g = (await y.json().catch(() => null)) as { kod?: unknown; kalan?: unknown } | null;
  const kod = KODLAR[String(g?.kod ?? "")] ?? "db_hata";
  const kalan = sayi(g?.kalan);
  return kod === "db_gunluk_sinir" && kalan !== null ? red(kod, { kalan: String(kalan) }) : red(kod);
}

export function dbAktarici(getir: Getir, kok = ""): VeritabaniKapisi {
  return {
    async aktar(g) {
      if (g.kayitlar.length === 0) return red("db_kayit_yok");
      if (g.kayitlar.length > DB_PARTI) return red("db_parti_buyuk");
      try {
        const y = await getir(`${kok}${DB_YOLU}/aktar`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ ortam: g.ortam, koleksiyon: g.koleksiyon, kayitlar: g.kayitlar }) });
        if (y.status !== 200) return hataOku(y);
        const o = (await y.json().catch(() => null)) as { yazilan?: unknown; kalan?: unknown } | null;
        const yazilan = sayi(o?.yazilan);
        const kalan = sayi(o?.kalan);
        return yazilan === null || kalan === null ? red("db_hata") : tamam({ yazilan, kalan });
      } catch {
        return red("baglanti_yok");
      }
    },
    async durum(ortam) {
      try {
        const y = await getir(`${kok}${DB_YOLU}/durum?ortam=${encodeURIComponent(ortam)}`, { method: "get", headers: {} });
        if (y.status !== 200) return hataOku(y);
        const o = (await y.json().catch(() => null)) as { sayilar?: unknown; kota?: Record<string, unknown> } | null;
        const k = o?.kota;
        const gun = typeof k?.gun === "string" ? k.gun : null;
        const yazilan = sayi(k?.yazilan);
        const kalan = sayi(k?.kalan);
        const sinir = sayi(k?.sinir);
        if (!o || gun === null || yazilan === null || kalan === null || sinir === null || typeof o.sayilar !== "object" || o.sayilar === null) return red("db_hata");
        const sayilar: Record<string, number> = {};
        for (const [ad, n] of Object.entries(o.sayilar as Record<string, unknown>)) sayilar[ad] = sayi(n) ?? 0;
        return tamam({ sayilar, kota: { gun, yazilan, kalan, sinir } });
      } catch {
        return red("baglanti_yok");
      }
    },
  };
}
