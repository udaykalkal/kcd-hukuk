/**
 * The page's side of the drafts of a case (hizmet/aktarici/taslakYolu.mjs, 2.29). A person saves only their own; every
 * save names the version it started from. Nothing is ever removed: an unwanted draft is marked `arsiv`.
 */
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Getir, GetirYanit } from "./oauth";
import { hataCevir } from "./sheetsDb";

export interface UzakTaslakOzeti {
  id: string;
  sahip: string;
  dosyaNo: string;
  ad: string;
  guncel: string;
  surum: number;
  arsiv: boolean;
}

export interface UzakTaslak extends UzakTaslakOzeti {
  kayit: string;
}

export interface TaslakGonderi {
  taban: number;
  dosyaNo: string;
  ad: string;
  arsiv: boolean;
  kayit: string;
  /** Whose draft this is, so a sign-in that changed meanwhile never takes it over. */
  beklenen: string;
}

export interface TaslakKapisi {
  liste(): Promise<Sonuc<UzakTaslakOzeti[]>>;
  oku(id: string): Promise<Sonuc<UzakTaslak>>;
  /** `cakisma`: somebody saved after `taban`; nothing was written. */
  yaz(id: string, g: TaslakGonderi): Promise<Sonuc<{ surum: number; guncel: string }>>;
}

type Govde = Record<string, unknown>;

const ozetMi = (x: unknown): x is Govde => typeof x === "object" && x !== null;
const ozet = (x: Govde): UzakTaslakOzeti => ({ id: String(x["id"] ?? ""), sahip: String(x["sahip"] ?? ""), dosyaNo: String(x["dosyaNo"] ?? ""), ad: String(x["ad"] ?? ""), guncel: String(x["guncel"] ?? ""), surum: Number(x["surum"]) || 0, arsiv: x["arsiv"] === true });

export function taslakAktarici(getir: Getir, kok = ""): TaslakKapisi {
  async function cagir(yol: string, govde?: object): Promise<Sonuc<Govde>> {
    let y: GetirYanit;
    try {
      y = await getir(`${kok}/aktarici/${yol}`, govde ? { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) } : { method: "get", headers: {} });
    } catch {
      return red("baglanti_yok");
    }
    let g: Govde | null = null;
    try {
      g = (await y.json()) as Govde | null;
    } catch {
      g = null;
    }
    if (y.status === 200 && g) return tamam(g);
    const kod = String(g?.["kod"] ?? "");
    if (kod === "cakisma" || kod === "taslak_yok" || kod === "taslak_baskasinin" || kod === "taslak_buyuk") return red(kod);
    const genel = hataCevir(y.status, g);
    return genel.ok ? red("baglanti_yok") : genel;
  }
  return {
    async liste() {
      const s = await cagir("taslaklar");
      if (!s.ok) return s;
      const l = s.deger["taslaklar"];
      return Array.isArray(l) ? tamam(l.filter(ozetMi).map(ozet)) : red("baglanti_yok");
    },
    async oku(id) {
      const s = await cagir(`taslak/${encodeURIComponent(id)}`);
      return s.ok ? tamam({ ...ozet(s.deger), kayit: String(s.deger["kayit"] ?? "") }) : s;
    },
    async yaz(id, g) {
      const s = await cagir(`taslak/${encodeURIComponent(id)}`, g);
      return s.ok ? tamam({ surum: Number(s.deger["surum"]) || 0, guncel: String(s.deger["guncel"] ?? "") }) : s;
    },
  };
}
