import { temizMetin, temizMi, type Temiz } from "../cekirdek/temiz";
import { hataKoduMu } from "../cekirdek/hata";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";

/** One source under an answer that used web search: the page's title, its address and the domain the lawyer reads. */
export interface WebKaynagi {
  baslik: string;
  adres: string;
  alan: string;
}
/** What a search did: `arandi` = the model searched; `yok` = this key's provider has no search the program can use (nothing was sent); the sources it read. */
export interface WebSonucu {
  arandi: boolean;
  yok?: boolean;
  kaynaklar: WebKaynagi[];
}

/** The relay's `web` field, read with care: only http(s) links with a title and a domain are kept, whatever else arrives is dropped. */
export function webOku(v: unknown): WebSonucu | undefined {
  const o = v as { arandi?: unknown; yok?: unknown; kaynaklar?: unknown } | null;
  if (!o || typeof o !== "object") return undefined;
  const kaynaklar = (Array.isArray(o.kaynaklar) ? o.kaynaklar : []).flatMap((k): WebKaynagi[] => {
    const x = k as { baslik?: unknown; adres?: unknown; alan?: unknown } | null;
    return x && typeof x.baslik === "string" && typeof x.adres === "string" && /^https?:\/\//i.test(x.adres) && typeof x.alan === "string" && x.alan ? [{ baslik: x.baslik, adres: x.adres, alan: x.alan }] : [];
  });
  return { arandi: o.arandi === true, ...(o.yok === true ? { yok: true } : {}), kaynaklar };
}

export interface ModelSecenek {
  model?: string;
  modelTier: string;
  effort?: string;
  /** The key to use: "kendi:<id>" or "ofis:<id>". Absent = the person's first key, else the office's. */
  anahtar?: string;
  /** An office role (`rol:<id>` of the picker, as its id): the relay then picks the key and the model; `model` and `anahtar` are never sent with it. */
  rol?: string;
  /** Called with each piece of the answer as it is written, where the host can stream. An empty piece = thinking. */
  akis?: (parca: string) => void;
  /** A plain question of a free conversation: the relay may add the provider's own web search where the key's provider has one (2.22.1). */
  web?: boolean;
}

export interface ModelYanit {
  metin: string;
  model: string;
  kullanim?: { girdi: number; cikti: number };
  /** Only for a role request: the office's name of the role that answered ("Hızlı"), never a model id. */
  rolAdi?: string;
  /** Only for a role request: true when the answer came from a later candidate than the role's first ("yedek model"). */
  yedek?: boolean;
  /** Only when search was asked for: what the relay says of it. */
  web?: WebSonucu;
}

/** What both the page host and the fake implement. The screen never calls this. */
export interface ClaudeHost {
  /** `is` is the engine's job name (`cevap`, `yaz`, `eksik` …, contract C-3.7): the relay picks the reasoning effort by it when the person chose none. */
  sample(istem: string, secenek: ModelSecenek, sinyal?: AbortSignal, is?: string): Promise<{ text: string; model?: string; rolAdi?: string; yedek?: boolean; web?: unknown }>;
}

export async function sor(govde: Temiz | string, secenek: ModelSecenek, host: ClaudeHost, sinyal?: AbortSignal, is?: string): Promise<Sonuc<ModelYanit>> {
  if (!temizMi(govde)) return red("temiz_degil");
  if (sinyal?.aborted) return red("claude_durduruldu");
  try {
    const yanit = await host.sample(temizMetin(govde), secenek, sinyal, is);
    if (sinyal?.aborted) return red("claude_durduruldu");
    if (!yanit.text?.trim()) return red("model_bos_yanit");
    return tamam({ metin: yanit.text, model: yanit.model ?? secenek.model ?? "claude", ...(typeof yanit.rolAdi === "string" && yanit.rolAdi ? { rolAdi: yanit.rolAdi } : {}), ...(yanit.yedek === true ? { yedek: true } : {}), ...(yanit.web !== undefined && webOku(yanit.web) ? { web: webOku(yanit.web)! } : {}) });
  } catch (e) {
    if (sinyal?.aborted) return red("claude_durduruldu");
    const ad = e instanceof Error ? e.message : "";
    // the relay and the provider speak in the dictionary's own codes (for example gizlenmemis_numara): the true reason is shown, not "model unreachable"
    const duz = ad.trim();
    // a refused key: whose it was, from the relay's field ("anahtar_red:ofis") or from the key the page named
    if (/^anahtar_red/.test(duz)) {
      const kaynak = /^anahtar_red:(ofis|kendi)$/.exec(duz)?.[1] ?? /^(ofis|kendi):/.exec(secenek.anahtar ?? "")?.[1];
      return kaynak ? red("anahtar_red", { kaynak }) : red("anahtar_red");
    }
    if (hataKoduMu(duz)) return red(duz);
    if (/anahtar_red/.test(ad)) return red("anahtar_red");
    if (/model_sec/.test(ad)) return red("model_sec");
    if (/model_politikasi/.test(ad)) return red("model_politikasi");
    if (/model_yarim/.test(ad)) return red("model_yarim");
    if (/istem_buyuk/.test(ad)) return red("istem_buyuk");
    if (/model_yok/.test(ad)) return red("model_yok");
    if (/model_reddetti/.test(ad)) return red("model_reddetti");
    if (/durduruldu/.test(ad)) return red("claude_durduruldu");
    if (/zaman_asimi/.test(ad)) return red("model_zaman_asimi");
    if (/bos_yanit/.test(ad)) return red("model_bos_yanit");
    if (/saglayici_hata/.test(ad)) return red("model_saglayici_hata");
    if (/limit|429|quota/i.test(ad)) return red("claude_limit");
    return red("claude_ulasilamadi");
  }
}

/** The Claude artifact host. Absent here, so a call fails closed. */
export function sayfaClaude(): ClaudeHost {
  return {
    async sample(istem, secenek, sinyal) {
      const k = (globalThis as { claude?: { use?: (ad: string) => { sample?: ClaudeHost["sample"] } } }).claude;
      const sample = k?.use?.("sample")?.sample;
      if (typeof sample !== "function") throw new Error("claude_yok");
      return sample(istem, secenek, sinyal);
    },
  };
}

export function sahteClaude(metin = "Tamam"): ClaudeHost & { istemler: string[] } {
  const istemler: string[] = [];
  return {
    istemler,
    async sample(istem) {
      istemler.push(istem);
      return { text: metin, model: "sahte" };
    },
  };
}
