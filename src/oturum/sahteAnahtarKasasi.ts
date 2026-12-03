import type { AnahtarOzeti, AnahtarSaglik, ModelGrubu } from "../google/aktarici";
import { red, tamam } from "../cekirdek/yanit";
import type { AnahtarKasasi } from "./oturum";

export interface AnahtarKasasiSecenegi {
  yonetici?: boolean;
  /** How many keys one owner may hold (default 3). */
  azami?: number;
  /** The models every fake key lists (default two). */
  modeller?: string[];
  /** Keys that are already there. */
  kendi?: { ad?: string; saglayici?: string; anahtar: string }[];
  /** `saglik`: what the relay last learned about the key; null (or absent) = never tried. */
  ofis?: { ad?: string; saglayici?: string; anahtar: string; saglik?: AnahtarSaglik | null }[];
}

export type SahteAnahtarKasasi = AnahtarKasasi & {
  /** What was asked of the store, in order, without any key value. */
  cagri: string[];
};

const SAGLAYICILAR = [
  { id: "anthropic", ad: "Anthropic (Claude)" },
  { id: "nvidia", ad: "Nvidia" },
  { id: "openai", ad: "OpenAI" },
  { id: "zai", ad: "Z.AI (GLM)" },
  { id: "commandcode", ad: "Command Code" },
  { id: "diger", ad: "Başka (adresini yazın)" },
];

/**
 * An in-memory key store that behaves like the relay's: several keys per person and for the office, a limit, a refusal
 * for the same key twice, owner-only office keys. It keeps key values only to tell a repeat; nothing is ever read back.
 */
export function anahtarKasasiSahte(secenek: AnahtarKasasiSecenegi = {}): SahteAnahtarKasasi {
  const yonetici = secenek.yonetici ?? false;
  const azami = secenek.azami ?? 3;
  const modeller = secenek.modeller ?? ["model-a", "model-b"];
  let n = 0;
  type Kayit = AnahtarOzeti & { anahtar: string };
  const yeni = (g: { ad?: string; saglayici?: string; anahtar: string; saglik?: AnahtarSaglik | null; listesiz?: boolean }): Kayit => ({ id: `k${++n}`, ad: g.ad ?? "", saglayici: g.saglayici ?? "nvidia", model: "", son4: g.anahtar.slice(-4), tarih: "2026-11-24", saglik: g.saglik ?? null, anahtar: g.anahtar, ...(g.saglayici === "zai" || g.listesiz ? { denemeYok: true } : {}) });
  const depo: Record<"kendi" | "ofis", Kayit[]> = { kendi: (secenek.kendi ?? []).map(yeni), ofis: (secenek.ofis ?? []).map(yeni) };
  const cagri: string[] = [];
  const arama: { kapsam: "kendi" | "ofis"; son4: string; tarih: string }[] = [];
  const ozet = ({ anahtar: _anahtar, ...o }: Kayit): AnahtarOzeti => o;
  const liste = (k: "kendi" | "ofis") => depo[k].map(ozet);
  return {
    cagri,
    durum: async () => tamam({ arama: [...arama], kendi: liste("kendi")[0] ?? null, ofis: liste("ofis")[0] ?? null, kendiListe: liste("kendi"), ofisListe: liste("ofis"), azami, yonetici, saglayicilar: SAGLAYICILAR }),
    koy: async (anahtar, kapsam, se) => {
      cagri.push(`koy:${kapsam}:${se?.saglayici ?? "tanı"}:${se?.ad ?? "-"}`);
      if (kapsam === "ofis" && !yonetici) return red("yonetici_degil");
      if (anahtar.length < 20) return red("anahtar_red");
      // like the relay: a search-only key is kept apart from the model keys, one per owner
      if (se?.saglayici === "tavily" || anahtar.startsWith("tvly-")) {
        if (!anahtar.startsWith("tvly-")) return red("tavily_anahtari");
        const k = { kapsam, son4: anahtar.slice(-4), tarih: "2026-12-03" };
        arama.splice(0, arama.length, ...arama.filter((x) => x.kapsam !== kapsam), k);
        return tamam({ id: "tavily", ad: "", saglayici: "tavily", model: "", son4: k.son4, tarih: k.tarih });
      }
      if (depo[kapsam].some((x) => x.anahtar === anahtar)) return red("anahtar_var");
      if (depo[kapsam].length >= azami) return red("anahtar_cok");
      // like the relay: an address of "Başka" is looked at with free calls; this one has no model list (its address says so) and asks for a model name
      const listesiz = se?.saglayici === "diger" && /listesiz/.test(se.taban ?? "");
      if (listesiz && !se?.model?.trim()) return red("model_gerek");
      const k = yeni({ anahtar, ...(se?.ad ? { ad: se.ad } : {}), ...(se?.saglayici ? { saglayici: se.saglayici } : {}), listesiz });
      depo[kapsam].push(k);
      return tamam({ ...ozet(k), ...(se?.saglayici === "diger" ? { bulgu: listesiz ? { durum: "liste_yok" as const } : { durum: "bulundu" as const, modelSayisi: modeller.length } } : {}) });
    },
    sil: async (kapsam, id) => {
      cagri.push(`sil:${kapsam}:${id ?? "-"}`);
      if (kapsam === "ofis" && !yonetici) return red("yonetici_degil");
      if (id === "tavily" || id === undefined) arama.splice(0, arama.length, ...arama.filter((x) => x.kapsam !== kapsam));
      if (id === "tavily") return tamam(undefined);
      if (id === undefined) depo[kapsam] = [];
      else {
        if (!depo[kapsam].some((x) => x.id === id)) return red("anahtar_yok");
        depo[kapsam] = depo[kapsam].filter((x) => x.id !== id);
      }
      return tamam(undefined);
    },
    yenile: async (id, anahtar, kapsam) => {
      cagri.push(`yenile:${kapsam}:${id}`);
      if (kapsam === "ofis" && !yonetici) return red("yonetici_degil");
      if (anahtar.length < 20) return red("anahtar_red");
      const k = depo[kapsam].find((x) => x.id === id);
      if (!k) return red("anahtar_yok");
      if (depo[kapsam].some((x) => x.anahtar === anahtar)) return red("anahtar_var");
      // like the relay: id, name and provider stay; the secret is swapped and the key is tried once (it works here)
      k.anahtar = anahtar;
      k.son4 = anahtar.slice(-4);
      k.tarih = "2026-12-02";
      if (kapsam === "ofis") k.saglik = { durum: "calisiyor", zaman: "2026-12-02T09:00:00Z" };
      return tamam(ozet(k));
    },
    modeller: async () => {
      const gruplar: ModelGrubu[] = (["kendi", "ofis"] as const).flatMap((kapsam) => depo[kapsam].map((k) => ({ anahtar: `${kapsam}:${k.id}`, kapsam, ad: k.ad || k.saglayici, saglayici: k.saglayici, son4: k.son4, varsayilan: modeller[0] ?? "", modeller })));
      if (!gruplar.length) return red("anahtar_yok");
      const ilk = gruplar[0] as ModelGrubu;
      return tamam({ saglayici: ilk.saglayici, varsayilan: ilk.varsayilan, modeller: ilk.modeller, eforlar: ["low", "medium", "high"], gruplar });
    },
    dene: async (se) => {
      cagri.push(`dene:${se.anahtar || "-"}:${se.model || "-"}:${se.efor || "-"}${se.kisa ? ":kisa" : ""}`);
      const [kapsam, id] = (se.anahtar ?? "").split(":");
      if (se.anahtar && !(kapsam === "kendi" || kapsam === "ofis" ? depo[kapsam].some((x) => x.id === id) : false)) return red("anahtar_yok");
      // like the relay: a provider with no free list call (Z.AI) cannot be tried without a question, and the try never sends one
      if (se.ucretsiz) return tamam({ model: "", ...((kapsam === "kendi" || kapsam === "ofis" ? depo[kapsam] : []).find((x) => x.id === id)?.saglayici === "zai" ? { denenemedi: true } : {}) });
      return tamam({ model: se.model || modeller[0] || "" });
    },
  };
}
