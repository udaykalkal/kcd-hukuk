import type { HataKodu } from "../cekirdek/hata";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { ClaudeHost } from "./claude";
import type { SheetsPlug } from "./sheets";

/**
 * The host is chosen per plug, never per page (docs/KARARLAR.md Y-41). A page open inside Claude can use the
 * connectors for Sheets and the Claude model; the local page uses the Google sign-in for Sheets and an API key for
 * the model; a mix is allowed (connectors for Sheets, an API key for the model). Each plug is picked once per
 * connect. A write never switches source half-way. A plug nobody can fill stays empty and says why; it is never
 * replaced by a second spreadsheet or a copy.
 */
export type Kaynak = "claude" | "rest" | "anahtar";

export interface Aday<T> {
  kaynak: Kaynak;
  plug: T;
  /** Proves the source can really serve now. Fails closed with the reason. */
  hazir: () => Promise<Sonuc<void>>;
}

export interface Secim<T> {
  plug: T | null;
  kaynak: Kaynak | null;
  /** Every source tried, in order, with why it was passed over (null = it was ready). */
  denemeler: { kaynak: Kaynak; kod: HataKodu | null }[];
}

/** `oto` takes the first ready candidate. A named source is the person's choice and is not silently replaced. */
export type Tercih = "oto" | Kaynak;

export async function sec<T>(adaylar: readonly Aday<T>[], tercih: Tercih = "oto"): Promise<Secim<T>> {
  const denemeler: Secim<T>["denemeler"] = [];
  const sira = tercih === "oto" ? adaylar : adaylar.filter((a) => a.kaynak === tercih);
  if (tercih !== "oto" && sira.length === 0) denemeler.push({ kaynak: tercih, kod: "baglanti_yok" });
  for (const a of sira) {
    let s: Sonuc<void>;
    try {
      s = await a.hazir();
    } catch {
      s = red("baglanti_yok");
    }
    if (s.ok) {
      denemeler.push({ kaynak: a.kaynak, kod: null });
      return { plug: a.plug, kaynak: a.kaynak, denemeler };
    }
    denemeler.push({ kaynak: a.kaynak, kod: s.kod });
  }
  return { plug: null, kaynak: null, denemeler };
}

/**
 * A Sheets source is ready when it can describe the connection file and read a range of it (an export-only
 * connector fails here). Writing is proved by the executor's read-back, never by a probe write.
 */
export function sheetsHazir(plug: SheetsPlug, dosya: string): () => Promise<Sonuc<void>> {
  return async () => {
    const b = await plug.bilgi(dosya);
    if (!b.ok) return b;
    const ilk = b.deger.sekmeler[0];
    if (!ilk) return red("sekme_yok", { sekme: "" });
    const o = await plug.oku(dosya, `'${ilk.ad.replace(/'/g, "''")}'!A1`);
    return o.ok ? tamam(undefined) : o;
  };
}

export function modelHazir(var_: boolean, kod: HataKodu): () => Promise<Sonuc<void>> {
  return async () => (var_ ? tamam(undefined) : red(kod));
}

export interface PlugGirdi {
  /** The connection file to prove Sheets against. */
  dosya: string;
  sheets: { claude: SheetsPlug | null; rest: SheetsPlug | null };
  /** `rest` needs a sign-in; the caller passes the reason it is not usable, or null when it is. */
  restKod: HataKodu | null;
  claudeModel: ClaudeHost | null;
  anahtarModel: ClaudeHost | null;
  tercih?: { sheets?: Tercih; model?: Tercih };
}

export interface Plugs {
  sheets: Secim<SheetsPlug>;
  model: Secim<ClaudeHost>;
}

/** Picks Sheets and model once. Drive, Calendar and Gmail join with the same shape in their steps. */
export async function plugKur(g: PlugGirdi): Promise<Plugs> {
  const sheetsAdaylari: Aday<SheetsPlug>[] = [];
  if (g.sheets.claude) sheetsAdaylari.push({ kaynak: "claude", plug: g.sheets.claude, hazir: sheetsHazir(g.sheets.claude, g.dosya) });
  if (g.sheets.rest) {
    const rest = g.sheets.rest;
    const ilk = sheetsHazir(rest, g.dosya);
    sheetsAdaylari.push({ kaynak: "rest", plug: rest, hazir: async () => (g.restKod ? red(g.restKod) : ilk()) });
  }
  const modelAdaylari: Aday<ClaudeHost>[] = [];
  if (g.claudeModel) modelAdaylari.push({ kaynak: "claude", plug: g.claudeModel, hazir: modelHazir(true, "claude_ulasilamadi") });
  if (g.anahtarModel) modelAdaylari.push({ kaynak: "anahtar", plug: g.anahtarModel, hazir: modelHazir(true, "anahtar_yok") });
  return {
    sheets: await sec(sheetsAdaylari, g.tercih?.sheets ?? "oto"),
    model: await sec(modelAdaylari, g.tercih?.model ?? "oto"),
  };
}
