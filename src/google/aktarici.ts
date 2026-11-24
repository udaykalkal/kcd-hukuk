import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { ClaudeHost } from "./claude";
import type { Getir } from "./oauth";
import type { SheetsPlug } from "./sheets";
import { sheetsRest } from "./sheets.rest";

/**
 * The relay (docs/KARARLAR.md Y-48): the page is served by a small program that holds the office Google access and
 * passes the page's Google requests on. The page holds no token, no client id and no key. Nothing is typed by a lawyer.
 */
export const AKTARICI_YOLU = "/aktarici";

export interface AktariciDurumu {
  /** The office account has approved Google access on the relay. */
  giris: boolean;
  /** The connection file the relay is set up for, so nobody pastes an id. */
  baglanti: string | null;
  /** The e-mail of the person signed in at the relay with Google, or null. */
  kisi: string | null;
}

/** Is this page served by a relay? Anything but a clear yes is "no": a plain static host answers with the page or a 404. */
export async function aktariciDurumu(getir: Getir, kok = ""): Promise<AktariciDurumu | null> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/durum`, { method: "get", headers: {} });
    if (y.status !== 200) return null;
    const g = (await y.json()) as { aktarici?: unknown; giris?: unknown; baglanti?: unknown; kisi?: unknown } | null;
    if (!g || g.aktarici !== true) return null;
    return { giris: g.giris === true, baglanti: typeof g.baglanti === "string" && g.baglanti ? g.baglanti : null, kisi: typeof g.kisi === "string" && g.kisi ? g.kisi : null };
  } catch {
    return null;
  }
}

/** The Sheets plug through the relay: the same REST calls, sent to the relay, which adds the office access itself. */
export function sheetsAktarici(getir: Getir, kok = ""): SheetsPlug {
  return sheetsRest(async () => tamam("aktarici"), getir, `${kok}${AKTARICI_YOLU}/sheets/v4/spreadsheets`);
}

/**
 * The model through the relay: the page sends the cleaned question with the person's choice of model and effort; the
 * relay adds the person's own key (or the office's) and calls that key's provider. No key is ever in the page. It is a
 * `ClaudeHost`, so `sor` still demands a `Temiz` body first.
 */
export function modelAktarici(getir: Getir, kok = ""): ClaudeHost {
  return {
    async sample(istem, secenek) {
      const y = await getir(`${kok}${AKTARICI_YOLU}/model`, {
        method: "post",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ istem, ...(secenek.model ? { model: secenek.model } : {}), ...(secenek.effort ? { efor: secenek.effort } : {}) }),
      });
      if (y.status === 401 || y.status === 409) throw new Error("anahtar_red");
      if (y.status === 429) throw new Error("429 limit");
      if (y.status === 422) throw new Error(String(((await y.json().catch(() => null)) as { kod?: unknown } | null)?.kod ?? "model_yok"));
      if (y.status !== 200) throw new Error("ulasilamadi");
      const g = (await y.json()) as { text?: unknown; model?: unknown };
      return { text: typeof g.text === "string" ? g.text : "", ...(typeof g.model === "string" ? { model: g.model } : {}) };
    },
  };
}

/** What a screen may know about a stored key: never the key itself. */
export interface AnahtarOzeti {
  saglayici: string;
  model: string;
  son4: string;
  tarih: string;
}
export interface AnahtarDurumu {
  kendi: AnahtarOzeti | null;
  ofis: AnahtarOzeti | null;
  yonetici: boolean;
  /** The providers a key may belong to, for the dropdown. */
  saglayicilar: { id: string; ad: string }[];
}
/** What the person may choose for their questions: the models of the key they would use, and the effort levels. */
export interface ModelSecenekleri {
  saglayici: string;
  varsayilan: string;
  modeller: string[];
  eforlar: string[];
}

const ozetOku = (v: unknown): AnahtarOzeti | null => {
  const o = v as Partial<AnahtarOzeti> | null;
  return o && typeof o.son4 === "string" && typeof o.tarih === "string" ? { saglayici: typeof o.saglayici === "string" ? o.saglayici : "", model: typeof o.model === "string" ? o.model : "", son4: o.son4, tarih: o.tarih } : null;
};
const dizi = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const kodu = async (y: { json(): Promise<unknown> }): Promise<string> => String(((await y.json().catch(() => null)) as { kod?: unknown } | null)?.kod ?? "");

export async function anahtarDurumu(getir: Getir, kok = ""): Promise<Sonuc<AnahtarDurumu>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar`, { method: "get", headers: {} });
    if (y.status === 401) return red("giris_yok");
    if (y.status !== 200) return red("baglanti_yok");
    const g = (await y.json()) as { kendi?: unknown; ofis?: unknown; yonetici?: unknown; saglayicilar?: unknown };
    const sag = Array.isArray(g.saglayicilar) ? g.saglayicilar.flatMap((x) => { const o = x as { id?: unknown; ad?: unknown } | null; return o && typeof o.id === "string" && typeof o.ad === "string" ? [{ id: o.id, ad: o.ad }] : []; }) : [];
    return tamam({ kendi: ozetOku(g.kendi), ofis: ozetOku(g.ofis), yonetici: g.yonetici === true, saglayicilar: sag });
  } catch {
    return red("baglanti_yok");
  }
}

/**
 * Stores the person's own key, or the office's (owners only). The key leaves the page once and is never read back.
 * `saglayici` empty = let the relay tell the provider from the key; `taban` only for "diger".
 */
export async function anahtarKoy(getir: Getir, anahtar: string, kapsam: "kendi" | "ofis" = "kendi", secenek: { saglayici?: string; taban?: string } = {}, kok = ""): Promise<Sonuc<AnahtarOzeti | null>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar?kapsam=${kapsam}`, {
      method: "put",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ anahtar, ...(secenek.saglayici ? { saglayici: secenek.saglayici } : {}), ...(secenek.taban ? { taban: secenek.taban } : {}) }),
    });
    if (y.status === 400) {
      const k = await kodu(y);
      return red(k === "saglayici_sec" ? "saglayici_sec" : k === "adres_gecersiz" ? "adres_gecersiz" : "anahtar_red");
    }
    if (y.status === 401) return red("giris_yok");
    if (y.status !== 200) return red("baglanti_yok");
    return tamam(ozetOku(((await y.json()) as { ozet?: unknown }).ozet));
  } catch {
    return red("baglanti_yok");
  }
}

export async function anahtarSil(getir: Getir, kapsam: "kendi" | "ofis" = "kendi", kok = ""): Promise<Sonuc<void>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar?kapsam=${kapsam}`, { method: "delete", headers: {} });
    return y.status === 200 ? tamam(undefined) : red(y.status === 401 ? "giris_yok" : "baglanti_yok");
  } catch {
    return red("baglanti_yok");
  }
}

/** The models of the key this person's questions would use (asked from the provider), and the effort levels. */
export async function modelSecenekleri(getir: Getir, kok = ""): Promise<Sonuc<ModelSecenekleri>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar/modeller`, { method: "get", headers: {} });
    if (y.status === 409) return red("anahtar_yok");
    if (y.status === 401) return red((await kodu(y)) === "anahtar_red" ? "anahtar_red" : "giris_yok");
    if (y.status !== 200) return red("baglanti_yok");
    const g = (await y.json()) as { saglayici?: unknown; varsayilan?: unknown; modeller?: unknown; eforlar?: unknown };
    return tamam({ saglayici: typeof g.saglayici === "string" ? g.saglayici : "", varsayilan: typeof g.varsayilan === "string" ? g.varsayilan : "", modeller: dizi(g.modeller), eforlar: dizi(g.eforlar) });
  } catch {
    return red("baglanti_yok");
  }
}

/** One tiny question with the chosen model: says whether the key and the model work, and which model answered. */
export async function anahtarDene(getir: Getir, secim: { model?: string; efor?: string } = {}, kok = ""): Promise<Sonuc<{ model: string }>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar/dene`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...(secim.model ? { model: secim.model } : {}), ...(secim.efor ? { efor: secim.efor } : {}) }) });
    if (y.status === 200) return tamam({ model: String(((await y.json()) as { model?: unknown }).model ?? "") });
    if (y.status === 409) return red("anahtar_yok");
    if (y.status === 429) return red("claude_limit");
    const k = await kodu(y);
    return red(k === "anahtar_red" ? "anahtar_red" : k === "model_sec" ? "model_sec" : k === "model_yok" ? "model_yok" : k === "model_reddetti" ? "model_reddetti" : "claude_ulasilamadi");
  } catch {
    return red("baglanti_yok");
  }
}
