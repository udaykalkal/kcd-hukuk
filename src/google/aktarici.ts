import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { takvimRest, type TakvimPlug } from "./takvim";
import type { ClaudeHost } from "./claude";
import { bayttanBase64, ogeOku, type DrivePlug } from "./drive";
import type { Getir } from "./oauth";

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

/**
 * The model through the relay: the page sends the cleaned question with the person's choice of model and effort; the
 * relay adds the person's own key (or the office's) and calls that key's provider. No key is ever in the page. It is a
 * `ClaudeHost`, so `sor` still demands a `Temiz` body first.
 */
/**
 * A streamed answer of the relay: one JSON object per line. `{"p": piece}` is text, `{"d":1}` says the model is
 * thinking (handed over as an empty piece), `{"c":1}` only says the line is
 * alive, `{"bitti":true,"model":…}` ends it well, `{"kod":…}` ends it with the reason. A stream that just stops is a
 * lost connection, never a finished answer.
 */
/** The model that answered and, for a role request, the role's name and whether a later candidate answered: the relay's own last words. */
function rolBilgisi(o: { model?: unknown; rolAdi?: unknown; yedek?: unknown; web?: unknown }): { model?: string; rolAdi?: string; yedek?: boolean; web?: unknown } {
  return {...(o.web !== undefined ? { web: o.web } : {}),  ...(typeof o.model === "string" ? { model: o.model } : {}), ...(typeof o.rolAdi === "string" && o.rolAdi ? { rolAdi: o.rolAdi } : {}), ...(typeof o.yedek === "boolean" ? { yedek: o.yedek } : {}) };
}

async function akisOku(govde: ReadableStream<Uint8Array>, parcaGeldi: (parca: string) => void): Promise<{ text: string; model?: string; rolAdi?: string; yedek?: boolean; web?: unknown }> {
  const okur = govde.getReader();
  const coz = new TextDecoder();
  let artan = "";
  let text = "";
  for (;;) {
    const { done, value } = await okur.read();
    if (value) artan += coz.decode(value, { stream: true });
    let i: number;
    while ((i = artan.indexOf("\n")) >= 0) {
      const satir = artan.slice(0, i).trim();
      artan = artan.slice(i + 1);
      if (!satir) continue;
      let o: { p?: unknown; kod?: unknown; bitti?: unknown; model?: unknown; rolAdi?: unknown; yedek?: unknown; web?: unknown; anahtarSahibi?: unknown };
      try {
        o = JSON.parse(satir) as typeof o;
      } catch {
        continue;
      }
      if (typeof o.p === "string") {
        text += o.p;
        parcaGeldi(o.p);
      } else if ("d" in o) parcaGeldi("");
      else if (typeof o.kod === "string") throw new Error(o.kod === "anahtar_red" && (o.anahtarSahibi === "ofis" || o.anahtarSahibi === "kendi") ? `anahtar_red:${o.anahtarSahibi}` : o.kod);
      else if (o.bitti === true) return { text, ...rolBilgisi(o) };
    }
    if (done) throw new Error("ulasilamadi");
  }
}

export function modelAktarici(getir: Getir, kok = ""): ClaudeHost {
  return {
    async sample(istem, secenek, sinyal, is) {
      const y = await getir(`${kok}${AKTARICI_YOLU}/model`, {
        method: "post",
        headers: { "content-type": "application/json" },
        // a role names itself and nothing else: the relay finds the key and the model (a stray model or key is never sent with it)
        body: JSON.stringify({ istem, ...(is ? { is } : {}), ...(secenek.rol ? { rol: secenek.rol } : secenek.model ? { model: secenek.model } : {}), ...(secenek.effort ? { efor: secenek.effort } : {}), ...(secenek.effortHint ? { eforOnerisi: secenek.effortHint } : {}), ...(secenek.rol ? {} : secenek.anahtar ? { anahtar: secenek.anahtar } : {}), ...(secenek.akis ? { akis: true } : {}), ...(secenek.web ? { web: true } : {}) }),
        ...(sinyal ? { signal: sinyal } : {}),
      });
      if (y.status === 401 || y.status === 409) {
        // the relay may say whose key was refused (`anahtarSahibi`: "ofis" | "kendi"); an old relay does not
        const sahip = ((await y.json().catch(() => null)) as { anahtarSahibi?: unknown } | null)?.anahtarSahibi;
        throw new Error(sahip === "ofis" || sahip === "kendi" ? `anahtar_red:${sahip}` : "anahtar_red");
      }
      if (y.status === 429) {
        // an empty balance is not a rate limit: the relay says which (the provider's own error code)
        const k = ((await y.json().catch(() => null)) as { kod?: unknown } | null)?.kod;
        throw new Error(k === "bakiye_yok" ? "bakiye_yok" : "429 limit");
      }
      if (y.status === 422) throw new Error(String(((await y.json().catch(() => null)) as { kod?: unknown } | null)?.kod ?? "model_yok"));
      // the relay names why (zaman_asimi, bos_yanit, saglayici_hata): the lawyer is told that, not a bare "unreachable"
      if (y.status !== 200) throw new Error(String(((await y.json().catch(() => null)) as { kod?: unknown } | null)?.kod ?? "ulasilamadi"));
      if (secenek.akis && y.body) return akisOku(y.body, secenek.akis);
      const g = (await y.json()) as { text?: unknown; model?: unknown; rolAdi?: unknown; yedek?: unknown; web?: unknown };
      return { text: typeof g.text === "string" ? g.text : "", ...rolBilgisi(g) };
    },
  };
}

/** What a screen may know about a stored key: never the key itself. */
export interface AnahtarOzeti {
  /** The key's own id at the relay (empty from an old relay). */
  id: string;
  /** The name the person gave it, or empty. */
  ad: string;
  saglayici: string;
  model: string;
  son4: string;
  tarih: string;
  /** What the relay last learned about an office key; null = never tried; absent = an older relay that does not say. */
  saglik?: AnahtarSaglik | null;
  /** This key cannot be tried without a real question (no free model list): the screen offers "Kısa bir soruyla dene". */
  denemeYok?: boolean;
  /** Only in the answer to adding a key: what the relay found at an address the person typed ("bulundu" with how many models, or "liste_yok"). */
  bulgu?: { durum: "bulundu" | "liste_yok"; modelSayisi?: number };
}
export type AnahtarSaglikDurumu = "calisiyor" | "reddedildi" | "limit_dolu" | "ulasilamadi";
export interface AnahtarSaglik {
  durum: AnahtarSaglikDurumu;
  zaman: string;
}
export interface AnahtarDurumu {
  /** The first own key and the first office key, kept for old callers. */
  kendi: AnahtarOzeti | null;
  ofis: AnahtarOzeti | null;
  kendiListe: AnahtarOzeti[];
  ofisListe: AnahtarOzeti[];
  /** How many keys one owner (a person, or the office) may hold. */
  azami: number;
  yonetici: boolean;
  /** The providers a key may belong to, for the dropdown. */
  saglayicilar: { id: string; ad: string }[];
  /** The relay could not read its key store just now: the empty lists say nothing about the keys. */
  kasaOkunamadi?: boolean;
  /** The search-only keys (Tavily), kept apart from the model keys: whose, the last four characters and the day. */
  arama?: { kapsam: "kendi" | "ofis"; son4: string; tarih: string }[];
}
/** The models of one key this person may use. `anahtar` is the reference a request names: "kendi:<id>" or "ofis:<id>". */
export interface ModelGrubu {
  anahtar: string;
  kapsam: "kendi" | "ofis";
  ad: string;
  saglayici: string;
  son4: string;
  varsayilan: string;
  modeller: string[];
  /** The models the provider's own documentation prices "free" (only some providers say so); absent = no claim about price. */
  ucretsiz?: string[];
}
/** What the person may choose for their questions: the models of every key they may use, and the effort levels. */
export interface ModelSecenekleri {
  saglayici: string;
  varsayilan: string;
  modeller: string[];
  eforlar: string[];
  gruplar: ModelGrubu[];
}

const yazi = (x: unknown): string => (typeof x === "string" ? x : "");
const SAGLIK_DURUMLARI: readonly string[] = ["calisiyor", "reddedildi", "limit_dolu", "ulasilamadi"];
/** `saglik` as the relay sends it: a known state with its time, null for "never tried"; anything else is left out. */
const saglikOku = (v: unknown): { saglik?: AnahtarSaglik | null } => {
  if (v === null) return { saglik: null };
  const o = v as { durum?: unknown; zaman?: unknown } | undefined;
  return o && typeof o === "object" && typeof o.durum === "string" && SAGLIK_DURUMLARI.includes(o.durum) ? { saglik: { durum: o.durum as AnahtarSaglikDurumu, zaman: typeof o.zaman === "string" ? o.zaman : "" } } : {};
};
const ozetOku = (v: unknown): AnahtarOzeti | null => {
  const o = v as Partial<AnahtarOzeti> | null;
  return o && typeof o.son4 === "string" && typeof o.tarih === "string" ? { id: typeof o.id === "string" ? o.id : "", ad: typeof o.ad === "string" ? o.ad : "", saglayici: typeof o.saglayici === "string" ? o.saglayici : "", model: typeof o.model === "string" ? o.model : "", son4: o.son4, tarih: o.tarih, ...saglikOku(o.saglik), ...(o.denemeYok === true ? { denemeYok: true } : {}) } : null;
};
const ozetListe = (v: unknown): AnahtarOzeti[] => (Array.isArray(v) ? v.flatMap((x) => ozetOku(x) ?? []) : []);
const dizi = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const kodu = async (y: { json(): Promise<unknown> }): Promise<string> => String(((await y.json().catch(() => null)) as { kod?: unknown } | null)?.kod ?? "");
/** The relay could not read or write its key store: it changed nothing. */
const kasaYok = async (y: { status: number; json(): Promise<unknown> }): Promise<boolean> => y.status === 503 && (await kodu(y)) === "anahtar_kasasi";

export async function anahtarDurumu(getir: Getir, kok = ""): Promise<Sonuc<AnahtarDurumu>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar`, { method: "get", headers: {} });
    if (y.status === 401) return red("giris_yok");
    if (y.status !== 200) return red("baglanti_yok");
    const g = (await y.json()) as { arama?: unknown; kasaOkunamadi?: unknown; kendi?: unknown; ofis?: unknown; kendiListe?: unknown; ofisListe?: unknown; azami?: unknown; yonetici?: unknown; saglayicilar?: unknown };
    const sag = Array.isArray(g.saglayicilar) ? g.saglayicilar.flatMap((x) => { const o = x as { id?: unknown; ad?: unknown } | null; return o && typeof o.id === "string" && typeof o.ad === "string" ? [{ id: o.id, ad: o.ad }] : []; }) : [];
    const kendi = ozetOku(g.kendi);
    const ofis = ozetOku(g.ofis);
    // an old relay sends only the first key of each owner: that is then the whole list
    const kendiListe = Array.isArray(g.kendiListe) ? ozetListe(g.kendiListe) : kendi ? [kendi] : [];
    const ofisListe = Array.isArray(g.ofisListe) ? ozetListe(g.ofisListe) : ofis ? [ofis] : [];
    const arama = (Array.isArray(g.arama) ? g.arama : []).flatMap((x) => { const o = x as { kapsam?: unknown; son4?: unknown; tarih?: unknown } | null; return o && (o.kapsam === "kendi" || o.kapsam === "ofis") && typeof o.son4 === "string" ? [{ kapsam: o.kapsam as "kendi" | "ofis", son4: o.son4, tarih: typeof o.tarih === "string" ? o.tarih : "" }] : []; });
    return tamam({ ...(arama.length ? { arama } : {}), kendi, ofis, kendiListe, ofisListe, azami: typeof g.azami === "number" && g.azami > 0 ? g.azami : 1, yonetici: g.yonetici === true, saglayicilar: sag, ...(g.kasaOkunamadi === true ? { kasaOkunamadi: true } : {}) });
  } catch {
    return red("baglanti_yok");
  }
}

/**
 * Adds a key of the person's own, or of the office (owners only), beside the others. The key leaves the page once and is
 * never read back. `saglayici` empty = let the relay tell the provider from the key; `taban` only for "diger"; `ad` is the
 * name the person gives it.
 */
export async function anahtarKoy(getir: Getir, anahtar: string, kapsam: "kendi" | "ofis" = "kendi", secenek: { saglayici?: string; taban?: string; ad?: string; model?: string } = {}, kok = ""): Promise<Sonuc<AnahtarOzeti | null>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar?kapsam=${kapsam}`, {
      method: "put",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ anahtar, ekle: true, ...(secenek.ad?.trim() ? { ad: secenek.ad.trim() } : {}), ...(secenek.saglayici ? { saglayici: secenek.saglayici } : {}), ...(secenek.taban ? { taban: secenek.taban } : {}), ...(secenek.model?.trim() ? { model: secenek.model.trim() } : {}) }),
    });
    if (y.status === 400) {
      const g = (await y.json().catch(() => null)) as { kod?: unknown; ayrinti?: unknown } | null;
      const k = String(g?.kod ?? "");
      if (k === "adres_api_degil" || k === "adres_ulasilamadi" || k === "model_gerek") return red(k);
      // the provider's own words (never the key) say why a key was refused
      if (k === "anahtar_red" && typeof g?.ayrinti === "string" && g.ayrinti) return red("anahtar_red", { ayrinti: g.ayrinti });
      if (k === "tavily_anahtari") return red(k);
      return red(k === "saglayici_sec" ? "saglayici_sec" : k === "adres_gecersiz" ? "adres_gecersiz" : "anahtar_red");
    }
    if (y.status === 401) return red("giris_yok");
    if (y.status === 403) return red("yonetici_degil");
    if (y.status === 409) {
      const k = await kodu(y);
      return red(k === "anahtar_var" ? "anahtar_var" : k === "anahtar_cok" ? "anahtar_cok" : "baglanti_yok");
    }
    if (await kasaYok(y)) return red("anahtar_kasasi");
    if (y.status !== 200) return red("baglanti_yok");
    const g = (await y.json()) as { ozet?: unknown; bulgu?: { durum?: unknown; modelSayisi?: unknown } };
    const ozet = ozetOku(g.ozet);
    const b = g.bulgu;
    return tamam(ozet && b && (b.durum === "bulundu" || b.durum === "liste_yok") ? { ...ozet, bulgu: { durum: b.durum, ...(typeof b.modelSayisi === "number" ? { modelSayisi: b.modelSayisi } : {}) } } : ozet);
  } catch {
    return red("baglanti_yok");
  }
}

/** "Anahtarı yenile": the secret of the key with this id is swapped for a new one; id, name, provider and the roles stay. The new key is never read back. */
export async function anahtarYenile(getir: Getir, id: string, anahtar: string, kapsam: "kendi" | "ofis" = "ofis", kok = ""): Promise<Sonuc<AnahtarOzeti | null>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar?kapsam=${kapsam}`, { method: "put", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, anahtar, yenile: true }) });
    if (y.status === 400) return red((await kodu(y)) === "saglayici_uyumsuz" ? "saglayici_uyumsuz" : "anahtar_red");
    if (y.status === 401) return red("giris_yok");
    if (y.status === 403) return red("yonetici_degil");
    if (y.status === 409) return red((await kodu(y)) === "anahtar_var" ? "anahtar_var" : "anahtar_yok");
    if (await kasaYok(y)) return red("anahtar_kasasi");
    if (y.status !== 200) return red("baglanti_yok");
    return tamam(ozetOku(((await y.json()) as { ozet?: unknown }).ozet));
  } catch {
    return red("baglanti_yok");
  }
}

/** Removes one key by its id; without an id every key of that owner goes (the old behaviour). */
export async function anahtarSil(getir: Getir, kapsam: "kendi" | "ofis" = "kendi", id?: string, kok = ""): Promise<Sonuc<void>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar?${id ? `id=${encodeURIComponent(id)}&` : ""}kapsam=${kapsam}`, { method: "delete", headers: {} });
    if (y.status === 200) return tamam(undefined);
    if (y.status === 404) return red("anahtar_yok");
    if (y.status === 403) return red("yonetici_degil");
    if (await kasaYok(y)) return red("anahtar_kasasi");
    return red(y.status === 401 ? "giris_yok" : "baglanti_yok");
  } catch {
    return red("baglanti_yok");
  }
}

const grupOku = (v: unknown): ModelGrubu[] =>
  Array.isArray(v)
    ? v.flatMap((x) => {
        const o = (x ?? {}) as Record<string, unknown>;
        if (typeof o.anahtar !== "string" || !o.anahtar) return [];
        return [{ anahtar: o.anahtar, kapsam: (o.kapsam === "ofis" ? "ofis" : "kendi") as "kendi" | "ofis", ad: yazi(o.ad), saglayici: yazi(o.saglayici), son4: yazi(o.son4), varsayilan: yazi(o.varsayilan), modeller: dizi(o.modeller), ...(Array.isArray(o.ucretsiz) ? { ucretsiz: dizi(o.ucretsiz) } : {}) }];
      })
    : [];

/** The models of every key this person may use (asked from the providers), and the effort levels. */
export async function modelSecenekleri(getir: Getir, kok = ""): Promise<Sonuc<ModelSecenekleri>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar/modeller`, { method: "get", headers: {} });
    if (y.status === 409) return red("anahtar_yok");
    if (y.status === 401) return red((await kodu(y)) === "anahtar_red" ? "anahtar_red" : "giris_yok");
    if (y.status !== 200) return red("baglanti_yok");
    const g = (await y.json()) as { saglayici?: unknown; varsayilan?: unknown; modeller?: unknown; eforlar?: unknown; gruplar?: unknown };
    return tamam({ saglayici: yazi(g.saglayici), varsayilan: yazi(g.varsayilan), modeller: dizi(g.modeller), eforlar: dizi(g.eforlar), gruplar: grupOku(g.gruplar) });
  } catch {
    return red("baglanti_yok");
  }
}

/** One tiny question with the chosen key and model: says whether they work, and which model answered. */
export async function anahtarDene(getir: Getir, secim: { anahtar?: string; model?: string; efor?: string; /** Only the provider's free list call; no question to any model. */ ucretsiz?: boolean; /** "Kısa bir soruyla dene": one real request of at most 5 tokens, which the provider may charge. */ kisa?: boolean } = {}, kok = ""): Promise<Sonuc<{ model: string; denenemedi?: boolean }>> {
  try {
    const y = await getir(`${kok}${AKTARICI_YOLU}/anahtar/dene`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...(secim.anahtar ? { anahtar: secim.anahtar } : {}), ...(secim.ucretsiz ? { ucretsiz: true } : {}), ...(secim.kisa ? { kisa: true } : {}), ...(secim.model && !secim.ucretsiz ? { model: secim.model } : {}), ...(secim.efor && !secim.ucretsiz ? { efor: secim.efor } : {}) }) });
    if (y.status === 200) {
      const g = (await y.json()) as { model?: unknown; denenemedi?: unknown; kredi?: unknown };
      // `kredi`: the provider answered "no credit for this plan" to the free try; the key may well be right
      if (g.kredi === true) return red("kredi_yok");
      return tamam({ model: String(g.model ?? ""), ...(g.denenemedi === true ? { denenemedi: true } : {}) });
    }
    if (y.status === 409) return red("anahtar_yok");
    // the provider's own words (never the key) travel with a refusal, so the screen can say why
    const g = (await y.json().catch(() => null)) as { kod?: unknown; ayrinti?: unknown } | null;
    const k = String(g?.kod ?? "");
    const p = typeof g?.ayrinti === "string" && g.ayrinti ? { ayrinti: g.ayrinti } : undefined;
    if (y.status === 429) return red(k === "bakiye_yok" ? "bakiye_yok" : "claude_limit", p);
    if (k === "anahtar_red") return red("anahtar_red", p);
    if (k === "kredi_yok") return red("kredi_yok", p);
    return red(k === "anahtar_red" ? "anahtar_red" : k === "model_sec" ? "model_sec" : k === "gizlenmemis_numara" ? "gizlenmemis_numara" : k === "model_yok" ? "model_yok" : k === "model_reddetti" ? "model_reddetti" : "claude_ulasilamadi");
  } catch {
    return red("baglanti_yok");
  }
}

// ---------- documents in the office's Drive folders ----------

/** A folder the office bound in the connection file: where browsing may start. */
export interface BelgeKoku {
  id: string;
  ad: string;
  rol: string;
  buro: string;
  yazma: boolean;
}
export interface BelgeOgesi {
  id: string;
  ad: string;
  tur: "klasor" | "dosya";
  mime: string;
  boyut: number;
  degisti: string;
  /** In a search result: the folder the file lies in. */
  klasor?: string;
  klasorAd?: string;
}
export interface BelgeKlasoru {
  id: string;
  ad: string;
  /** The folder above, or null at a bound folder: browsing never goes higher. */
  ust: string | null;
  kok: BelgeKoku;
}
export interface BelgeMetni {
  id: string;
  ad: string;
  metin: string;
  kisaltildi: boolean;
}
/** A folder the relay opened (or found by its name) and the subfolders asked for with it. */
export interface BelgeKlasorSonucu {
  id: string;
  ad: string;
  /** False when a folder of that name was already there: nothing was made twice. */
  yeni: boolean;
  adres: string;
  alt: { id: string; ad: string; yeni: boolean }[];
}
export interface BelgeKlasorIstegi {
  /** The folder it goes under: an id or a Drive folder link. */
  ust: string;
  ad: string;
  /** Subfolders made inside it (up to 8). */
  alt?: readonly string[];
}
/** What the session needs to browse, search and read documents. Reading only; saving goes through the Drive plug. */
/** One paragraph of a paper as the server's PDF writer takes it: the runs with their marks and the look (indents in cm, spacing in points). */
export interface PdfSatiri {
  parcalar: { metin: string; k?: boolean; i?: boolean; a?: boolean }[];
  hiza: "left" | "center" | "right" | "both";
  kalin?: boolean;
  sol: number;
  asili: number;
  once: number;
  sonra: number;
  /** The list prefix ("•" or "1."). */
  no?: string;
  /** A heading: not left alone at the foot of a page. */
  birlikte?: boolean;
}

export interface BelgeKaynagi {
  kokler(): Promise<Sonuc<BelgeKoku[]>>;
  liste(klasor: string): Promise<Sonuc<{ klasor: BelgeKlasoru; ogeler: BelgeOgesi[] }>>;
  ara(sorgu: string): Promise<Sonuc<BelgeOgesi[]>>;
  metin(id: string): Promise<Sonuc<BelgeMetni>>;
  /** The words of a PDF on this computer that the page cannot read: Drive converts it and keeps the copy in the office's reading cache. */
  yuklemeMetni?(ad: string, bayt: Uint8Array): Promise<Sonuc<string>>;
  /** Opens a folder (with subfolders) under a folder the office may write; absent in sources that only read. */
  klasorAc?(g: BelgeKlasorIstegi): Promise<Sonuc<BelgeKlasorSonucu>>;
  /** The PDF of a paper, made by the office's own server; nothing is stored there. */
  pdf?(satirlar: readonly PdfSatiri[]): Promise<Sonuc<Uint8Array>>;
}

const kokOku = (x: unknown): BelgeKoku => {
  const o = (x ?? {}) as Record<string, unknown>;
  return { id: yazi(o.id), ad: yazi(o.ad), rol: yazi(o.rol), buro: yazi(o.buro), yazma: o.yazma === true };
};
const ogeOkuB = (x: unknown): BelgeOgesi | null => {
  const o = (x ?? {}) as Record<string, unknown>;
  if (!yazi(o.id)) return null;
  return { id: yazi(o.id), ad: yazi(o.ad), tur: o.tur === "klasor" ? "klasor" : "dosya", mime: yazi(o.mime), boyut: typeof o.boyut === "number" ? o.boyut : 0, degisti: yazi(o.degisti), ...(yazi(o.klasor) ? { klasor: yazi(o.klasor), klasorAd: yazi(o.klasorAd) } : {}) };
};

/** A folder cell holds a Drive link or a bare id: either way the id. */
export function klasorKimligi(deger: string): string {
  const t = deger.trim();
  return /\/folders\/([A-Za-z0-9_-]{10,})/.exec(t)?.[1] ?? (/^[A-Za-z0-9_-]{10,}$/.test(t) ? t : "");
}

export function belgeAktarici(getir: Getir, kok = ""): BelgeKaynagi {
  const al = async (yol: string): Promise<Sonuc<unknown>> => {
    try {
      const y = await getir(`${kok}${AKTARICI_YOLU}/belge/${yol}`, { method: "get", headers: {} });
      if (y.status === 200) return tamam(await y.json());
      if (y.status === 401) return red("giris_yok");
      if (y.status === 403) return red("klasor_izin_yok");
      if (y.status === 422) return red((await kodu(y)) === "buyuk" ? "belge_buyuk" : "belge_metinsiz");
      return red("baglanti_yok");
    } catch {
      return red("baglanti_yok");
    }
  };
  return {
    async kokler() {
      const s = await al("kokler");
      return s.ok ? tamam((((s.deger as { kokler?: unknown[] }).kokler ?? []) as unknown[]).map(kokOku).filter((k) => k.id)) : s;
    },
    async liste(klasor) {
      const id = klasorKimligi(klasor);
      if (!id) return red("klasor_yok");
      const s = await al(`liste?klasor=${encodeURIComponent(id)}`);
      if (!s.ok) return s;
      const g = s.deger as { klasor?: Record<string, unknown>; ogeler?: unknown[] };
      const k = g.klasor ?? {};
      return tamam({ klasor: { id: yazi(k.id), ad: yazi(k.ad), ust: yazi(k.ust) || null, kok: kokOku(k.kok) }, ogeler: (g.ogeler ?? []).flatMap((x) => ogeOkuB(x) ?? []) });
    },
    async ara(sorgu) {
      const s = await al(`ara?q=${encodeURIComponent(sorgu.trim())}`);
      return s.ok ? tamam((((s.deger as { ogeler?: unknown[] }).ogeler ?? []) as unknown[]).flatMap((x) => ogeOkuB(x) ?? [])) : s;
    },
    async metin(id) {
      const s = await al(`metin?id=${encodeURIComponent(id)}`);
      if (!s.ok) return s;
      const g = s.deger as Record<string, unknown>;
      return tamam({ id: yazi(g.id) || id, ad: yazi(g.ad), metin: yazi(g.metin), kisaltildi: g.kisaltildi === true });
    },
    async yuklemeMetni(ad, bayt) {
      try {
        const y = await getir(`${kok}${AKTARICI_YOLU}/belge/oku`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ ad, icerik: bayttanBase64(bayt) }) });
        if (y.status === 200) return tamam(yazi(((await y.json()) as Record<string, unknown>).metin));
        if (y.status === 401) return red("giris_yok");
        if (y.status === 422) return red((await kodu(y)) === "buyuk" ? "belge_buyuk" : "belge_metinsiz");
        return red("baglanti_yok");
      } catch {
        return red("baglanti_yok");
      }
    },
    async pdf(satirlar) {
      try {
        const y = await getir(`${kok}${AKTARICI_YOLU}/belge/pdf`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ satirlar }) });
        if (y.status === 200) return y.arrayBuffer ? tamam(new Uint8Array(await y.arrayBuffer())) : red("baglanti_yok");
        if (y.status === 401) return red("giris_yok");
        if (y.status === 422) return red("pdf_harf", { harfler: yazi(((await y.json().catch(() => null)) as { harfler?: unknown } | null)?.harfler) });
        if (y.status === 400 || y.status === 500) return red("pdf_yapilamadi");
        return red("baglanti_yok");
      } catch {
        return red("baglanti_yok");
      }
    },
    async klasorAc(g) {
      const ust = klasorKimligi(g.ust);
      if (!ust) return red("klasor_yok");
      const ad = g.ad.trim();
      if (!ad) return red("klasor_adi_bos");
      try {
        const alt = (g.alt ?? []).map((a) => a.trim()).filter(Boolean);
        const y = await getir(`${kok}${AKTARICI_YOLU}/belge/klasor`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ ust, ad, ...(alt.length ? { alt } : {}) }) });
        if (y.status === 200) {
          const o = (await y.json()) as Record<string, unknown>;
          const id = yazi(o.id);
          if (!id) return red("baglanti_yok");
          const oku = (x: unknown) => {
            const r = (x ?? {}) as Record<string, unknown>;
            return { id: yazi(r.id), ad: yazi(r.ad), yeni: r.yeni === true };
          };
          return tamam({ id, ad: yazi(o.ad) || ad, yeni: o.yeni === true, adres: yazi(o.adres) || `https://drive.google.com/drive/folders/${id}`, alt: (Array.isArray(o.alt) ? o.alt : []).map(oku).filter((a) => a.id) });
        }
        if (y.status === 401) return red("giris_yok");
        const k = await kodu(y);
        if (y.status === 400) return red(k === "belge_bos" ? "klasor_adi_bos" : "klasor_yok");
        if (y.status === 403) return red(k === "salt_okunur" ? "klasor_salt_okunur" : "klasor_izin_yok");
        if (y.status === 404) return red("klasor_bulunamadi");
        return red("baglanti_yok");
      } catch {
        return red("baglanti_yok");
      }
    },
  };
}

/**
 * The Drive plug through the relay: it can add a NEW file to a folder the office may write, list a folder, and read a Word
 * or UYAP file as it is (a protected template). It cannot replace, copy or remove anything; those answer `salt_okunur`.
 */
export function driveAktarici(getir: Getir, kok = ""): DrivePlug {
  const kaynak = belgeAktarici(getir, kok);
  return {
    async yukle(g) {
      const klasor = klasorKimligi(g.ust);
      if (!klasor) return red("klasor_yok");
      try {
        const y = await getir(`${kok}${AKTARICI_YOLU}/belge/kaydet`, { method: "post", headers: { "content-type": "application/json" }, body: JSON.stringify({ klasor, ad: g.ad, mime: g.mime, icerik: bayttanBase64(g.bayt) }) });
        if (y.status === 200) {
          const o = ogeOku(await y.json());
          return o ? tamam(o) : red("baglanti_yok");
        }
        if (y.status === 401) return red("giris_yok");
        if (y.status === 404) return red("klasor_bulunamadi");
        if (y.status === 403) return red((await kodu(y)) === "salt_okunur" ? "klasor_disi" : "klasor_izin_yok");
        if (y.status === 422) return red("belge_buyuk");
        return red("baglanti_yok");
      } catch {
        return red("baglanti_yok");
      }
    },
    async listele(ust) {
      const s = await kaynak.liste(ust);
      return s.ok ? tamam(s.deger.ogeler.map((o) => ({ id: o.id, ad: o.ad, mime: o.mime, url: `https://drive.google.com/${o.tur === "klasor" ? "drive/folders" : "file/d"}/${o.id}` }))) : s;
    },
    async oku(id) {
      try {
        const y = await getir(`${kok}${AKTARICI_YOLU}/belge/bayt?id=${encodeURIComponent(id)}`, { method: "get", headers: {} });
        if (y.status === 200) return y.arrayBuffer ? tamam(new Uint8Array(await y.arrayBuffer())) : red("baglanti_yok");
        if (y.status === 401) return red("giris_yok");
        if (y.status === 403) return red("klasor_izin_yok");
        if (y.status === 422) return red((await kodu(y)) === "buyuk" ? "belge_buyuk" : "belge_metinsiz");
        return red("baglanti_yok");
      } catch {
        return red("baglanti_yok");
      }
    },
    kopyala: async () => red("salt_okunur", { sekme: "Drive" }),
    copeAt: async () => red("salt_okunur", { sekme: "Drive" }),
  };
}

/**
 * Calendar through the office relay: the same calls as Google's own, sent to the relay, which adds the office's
 * permission, lets through only the calendars the office bound, refuses a write to a read-only one, and turns a removal
 * into a cancellation (nothing is deleted). The page holds no token.
 */
export function takvimAktarici(getir: Getir, kok = ""): TakvimPlug {
  return takvimRest(async () => tamam("aktarici"), getir, `${kok}${AKTARICI_YOLU}/takvim/v3/calendars`);
}
