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
 * The model through the relay: the page sends the cleaned question, the relay adds the person's own key (or the office's)
 * and calls the model. No key is ever in the page. It is a `ClaudeHost`, so `sor` still demands a `Temiz` body first.
 */
export function modelAktarici(getir: Getir, kok = ""): ClaudeHost {
  return {
    async sample(istem, secenek) {
      const y = await getir(`${kok}${AKTARICI_YOLU}/model`, {
        method: "post",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ istem, ...(secenek.model ? { model: secenek.model } : {}) }),
      });
      if (y.status === 401 || y.status === 409) throw new Error("anahtar_red");
      if (y.status === 429) throw new Error("429 limit");
      if (y.status !== 200) throw new Error("ulasilamadi");
      const g = (await y.json()) as { text?: unknown; model?: unknown };
      return { text: typeof g.text === "string" ? g.text : "", ...(typeof g.model === "string" ? { model: g.model } : {}) };
    },
  };
}

/** What a screen may know about a stored key: never the key itself. */
export interface AnahtarOzeti {
  son4: string;
  tarih: string;
}
export interface AnahtarDurumu {
  kendi: AnahtarOzeti | null;
  ofis: AnahtarOzeti | null;
  yonetici: boolean;
}

const ozetOku = (v: unknown): AnahtarOzeti | null => {
  const o = v as Partial<AnahtarOzeti> | null;
  return o && typeof o.son4 === "string" && typeof o.tarih === "string" ? { son4: o.son4, tarih: o.tarih } : null;
};

export async function anahtarDurumu(getir: Getir, kok = ""): Promise<Sonuc<AnahtarDurumu>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar`, { method: "get", headers: {} });
    if (y.status === 401) return red("giris_yok");
    if (y.status !== 200) return red("baglanti_yok");
    const g = (await y.json()) as { kendi?: unknown; ofis?: unknown; yonetici?: unknown };
    return tamam({ kendi: ozetOku(g.kendi), ofis: ozetOku(g.ofis), yonetici: g.yonetici === true });
  } catch {
    return red("baglanti_yok");
  }
}

/** Stores the person's own key, or the office's (owners only). The key leaves the page once and is never read back. */
export async function anahtarKoy(getir: Getir, anahtar: string, kapsam: "kendi" | "ofis" = "kendi", kok = ""): Promise<Sonuc<AnahtarOzeti | null>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar?kapsam=${kapsam}`, { method: "put", headers: { "content-type": "application/json" }, body: JSON.stringify({ anahtar }) });
    if (y.status === 400) return red("anahtar_red");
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
