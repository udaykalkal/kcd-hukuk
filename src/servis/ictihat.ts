import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Getir } from "../google/oauth";

/** Where the İçtihat service runs and the key it asked for (kept on this device only). */
export interface IctihatAyar {
  adres: string;
  anahtar: string;
}

export interface KaynakDurumu {
  kaynak: string;
  ad: string;
  karar: number;
  indirme_mb: number;
  yil: string;
  hazir: boolean;
  is: { durum: string; dosya?: number; toplam?: number; hata?: string };
  indirilen_karar?: number;
  disk_mb?: number;
}

export interface KararOzeti {
  kimlik: string;
  kaynak: string;
  mahkeme: string;
  esas: string;
  karar: string;
  tarih: string;
  parca: string;
  uzunluk: number;
  /** How well the decision fits this search, 1–100; the list comes sorted by it. Absent from an older service. */
  puan?: number;
}

export interface AramaIstegi {
  q: string;
  kaynak?: readonly string[];
  mahkeme?: string;
  yilBas?: number;
  yilSon?: number;
  limit?: number;
  atla?: number;
  /** Aborts the request (the lawyer pressed Vazgeç): the answer is then an "unreachable" failure the screen ignores. */
  sinyal?: AbortSignal;
}

/** The plug of the separate İçtihat search service (docs/KARARLAR.md Y-09). Nothing here writes a sheet. */
export interface IctihatPlug {
  durum(): Promise<Sonuc<KaynakDurumu[]>>;
  ara(i: AramaIstegi): Promise<Sonuc<KararOzeti[]>>;
  karar(kimlik: string): Promise<Sonuc<{ kimlik: string; mahkeme: string; esas: string; karar: string; tarih: string; metin: string }>>;
  indir(kaynak: string): Promise<Sonuc<void>>;
  kaldir(kaynak: string): Promise<Sonuc<void>>;
}

export function adresTemizle(a: string): string {
  const t = a.trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(t) ? t : t ? `http://${t}` : "";
}

/** Through the office relay: no address and no key on the page; the relay knows the search machine and holds its key. */
export function ictihatAktarici(getir: Getir): IctihatPlug {
  return ictihatRest({ adres: "", anahtar: "" }, getir, "/aktarici/ictihat");
}

export function ictihatRest(ayar: IctihatAyar, getir: Getir, hazirTaban?: string): IctihatPlug {
  const taban = hazirTaban ?? adresTemizle(ayar.adres);
  async function cagir(yontem: string, yol: string, govde?: unknown, sinyal?: AbortSignal): Promise<Sonuc<unknown>> {
    if (!taban) return red("ictihat_ayarsiz");
    try {
      const y = await getir(`${taban}${yol}`, { method: yontem, headers: { ...(hazirTaban ? {} : { authorization: `Bearer ${ayar.anahtar}` }), ...(govde === undefined ? {} : { "content-type": "application/json" }) }, ...(govde === undefined ? {} : { body: JSON.stringify(govde) }), ...(sinyal ? { signal: sinyal } : {}) });
      let g: unknown = null;
      try {
        g = await y.json();
      } catch {
        /* an empty body */
      }
      if (y.status >= 200 && y.status < 300) return tamam(g);
      if (y.status === 401 || y.status === 403) return red("ictihat_yetkisiz");
      if (y.status === 503) return red((g as { kod?: string } | null)?.kod === "ictihat_uyuyor" ? "ictihat_uyuyor" : "ictihat_ayarsiz");
      if (y.status === 507) return red("ictihat_disk");
      return red("ictihat_ulasilamiyor");
    } catch {
      return red("ictihat_ulasilamiyor");
    }
  }
  const sorgu = (o: Record<string, string | number | undefined>): string => {
    const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
    return p.length ? `?${p.join("&")}` : "";
  };
  return {
    async durum() {
      const r = await cagir("GET", "/durum");
      return r.ok ? tamam(((r.deger as { kaynaklar?: KaynakDurumu[] }).kaynaklar ?? []) as KaynakDurumu[]) : r;
    },
    async ara(i) {
      const r = await cagir("GET", `/ara${sorgu({ q: i.q, kaynak: i.kaynak?.join(","), mahkeme: i.mahkeme, yil_bas: i.yilBas, yil_son: i.yilSon, limit: i.limit, atla: i.atla })}`, undefined, i.sinyal);
      return r.ok ? tamam(((r.deger as { sonuclar?: KararOzeti[] }).sonuclar ?? []) as KararOzeti[]) : r;
    },
    async karar(kimlik) {
      const r = await cagir("GET", `/karar${sorgu({ kimlik })}`);
      return r.ok ? tamam(r.deger as never) : r;
    },
    async indir(kaynak) {
      const r = await cagir("POST", "/indir", { kaynak }); // katman: baslik-degil
      return r.ok ? tamam(undefined) : r;
    },
    async kaldir(kaynak) {
      const r = await cagir("POST", "/kaldir", { kaynak }); // katman: baslik-degil
      return r.ok ? tamam(undefined) : r;
    },
  };
}

export interface SahteIctihat extends IctihatPlug {
  /** The fake's own state: which sources are downloaded. */
  hazirlar(): string[];
  ilerlet(): void;
}

/** A service in memory: two sources, a download that takes two steps, and a few decisions to find. */
export function ictihatSahte(): SahteIctihat {
  const hazir = new Set<string>();
  const iniyor = new Map<string, number>();
  const kaynaklar = [
    { kaynak: "aym_norm", ad: "Anayasa Mahkemesi · norm denetimi", karar: 5563, indirme_mb: 27, yil: "1962–2026" },
    { kaynak: "yargitay", ad: "Yargıtay", karar: 9820145, indirme_mb: 3300, yil: "1997–2026" },
  ];
  const kararlar = [
    { kimlik: "yargitay:1", kaynak: "yargitay", mahkeme: "3. Hukuk Dairesi", esas: "2025/10", karar: "2026/5", tarih: "2026-01-12", metin: "Kira bedelinin tespiti davasında kiracının itirazı yerindedir." },
    { kimlik: "aym_norm:1", kaynak: "aym_norm", mahkeme: "", esas: "1977/89", karar: "1977/121", tarih: "1977-10-11", metin: "Anayasa Mahkemesi kararı kira artışı." },
  ];
  return {
    hazirlar: () => [...hazir],
    ilerlet() {
      for (const [k, n] of iniyor) {
        if (n >= 1) {
          iniyor.delete(k);
          hazir.add(k);
        } else iniyor.set(k, n + 1);
      }
    },
    async durum() {
      return tamam(kaynaklar.map((k) => ({ ...k, hazir: hazir.has(k.kaynak), is: { durum: hazir.has(k.kaynak) ? "hazir" : iniyor.has(k.kaynak) ? "iniyor" : "yok", ...(iniyor.has(k.kaynak) ? { dosya: 1, toplam: 2 } : {}) }, ...(hazir.has(k.kaynak) ? { indirilen_karar: 1, disk_mb: 1 } : {}) })));
    },
    async ara(i) {
      const w = i.q.toLocaleLowerCase("tr").split(/\s+/).filter(Boolean);
      return tamam(kararlar.filter((k) => hazir.has(k.kaynak) && (!i.kaynak || i.kaynak.includes(k.kaynak)) && w.every((x) => k.metin.toLocaleLowerCase("tr").includes(x.slice(0, 4)))).map((k, sira) => ({ kimlik: k.kimlik, kaynak: k.kaynak, mahkeme: k.mahkeme, esas: k.esas, karar: k.karar, tarih: k.tarih, parca: k.metin, uzunluk: k.metin.length, puan: Math.max(1, 100 - 7 * sira) })));
    },
    async karar(kimlik) {
      const k = kararlar.find((x) => x.kimlik === kimlik);
      return k ? tamam(k) : red("kayit_yok");
    },
    async indir(kaynak) {
      if (!kaynaklar.some((k) => k.kaynak === kaynak)) return red("kayit_yok");
      iniyor.set(kaynak, 0);
      return tamam(undefined);
    },
    async kaldir(kaynak) {
      hazir.delete(kaynak);
      return tamam(undefined);
    },
  };
}
