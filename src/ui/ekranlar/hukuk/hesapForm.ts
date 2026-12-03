import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { gunMetni } from "../../../cekirdek/tarih";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import type { HesapTanimi } from "../../../alan/hesap/sorguKatalog";
import { tarifeGunu } from "../../../servis/hesapSonuc";

type Alan = HesapTanimi["alanlar"][number];

/** What a form field shows before anything is typed: its own default; a yes/no starts at "hayır" unless its default says yes. */
export function baslangicDegeri(a: Alan): string {
  if (a.tur === "evet") return a.varsayilan === "evet" || a.varsayilan === "1" ? "evet" : "hayir";
  return a.varsayilan ?? "";
}

/**
 * What the engine gets. The module forms' switches are "1" or nothing (the form shows "evet"/"hayir"); everything the lawyer
 * left empty is left out, so the table or the field's own default answers (a typed empty text would win over a table).
 */
export function motorDegerleri(h: HesapTanimi, ui: Readonly<Record<string, string>>, modulOnay: ReadonlySet<string>, satirListeleri: ReadonlySet<string> = new Set()): Record<string, string> {
  const c: Record<string, string> = {};
  for (const a of h.alanlar) {
    if (a.tur === "liste" && satirListeleri.has(a.ad)) continue; // rows of a module list travel as rows; a general calculator's list is its own lines of text
    const v = (ui[a.ad] ?? baslangicDegeri(a)).trim();
    if (a.tur === "evet") {
      if (modulOnay.has(a.ad)) {
        if (v === "evet") c[a.ad] = "1";
      } else c[a.ad] = v === "evet" ? "evet" : "hayir";
    } else if (v !== "") c[a.ad] = v;
  }
  return c;
}

/** A stored table number as the lawyer would write it: money `335,20`, a rate `%36,5`, an index `3150,10`. */
export function tabloSayisi(tablo: string, alan: string | undefined, n: number): string {
  const t = RESMI_TABLOLAR.find((x) => x.ad === tablo);
  const oran = (yb: number) => {
    const kalan = String(yb % 1000).padStart(3, "0").replace(/0+$/, "");
    return `%${Math.floor(yb / 1000)}${kalan ? `,${kalan}` : ""}`;
  };
  if (t?.tur === "oran") return t.birim === "endeks" ? liraMetni(n as Kurus) : oran(n);
  const yuzde = t?.degerler?.some((d) => d.tur === "yuzde" && (alan === undefined || d.ad === alan || d.ad.endsWith(` · ${alan}`) || alan.endsWith(d.ad)));
  return yuzde ? oran(n) : `${liraMetni(n as Kurus)} TL`;
}

/** The period a reading came from, in words: "01.01.2026 – 31.12.2026", "01.01.2026 ve sonrası", or "dönemsiz değer". */
export function donemMetni(o: { bas: string; bit?: string }): string {
  if (o.bas.startsWith("0001")) return o.bit ? `${gunMetni(o.bit)} tarihine kadar` : "dönemsiz değer";
  return o.bit ? `${gunMetni(o.bas)} – ${gunMetni(o.bit)}` : `${gunMetni(o.bas)} ve sonrası`;
}

/** The title of a table for a lawyer. */
export const tabloBasligi = (ad: string): string => RESMI_TABLOLAR.find((t) => t.ad === ad)?.baslik ?? "Resmî tablo";

/** What the office table says for a table-fed field on the day that decides it (the day the form names, the year of the form, or the calculation day). */
export type TabloGoruntusu = { deger: number; bas: string; bit?: string; kaynak: string; sonrasi: boolean };

export function tabloGoruntuleri(h: HesapTanimi, ui: Readonly<Record<string, string>>, okuma: { oku(tablo: string, gun: string, alan?: string): { deger: number; donem: { bas: string; bit?: string }; kaynak: string; sonrasi?: boolean } | null }, gun: string): Record<string, TabloGoruntusu | null> {
  const iso = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : "");
  const yil = (ui.bordroYili ?? ui.yil ?? "").trim() || (ui.satisGun ?? ui.satis ?? "").slice(0, 4);
  const c: Record<string, TabloGoruntusu | null> = {};
  // the caption asks the SAME function the engine asks for the tariff day (R-32), so the caption is the figure used
  const yazilan: Record<string, string> = { ...Object.fromEntries(h.alanlar.map((x) => [x.ad, (ui[x.ad] ?? baslangicDegeri(x)).trim()])), ...(ui.bordroYili ? { bordroYili: ui.bordroYili.trim() } : {}) };
  for (const a of h.alanlar) {
    if (!a.tablo) continue;
    const kural = tarifeGunu(h.id, yazilan, a.tablo.ad, gun, a.tablo.deger);
    const g = (kural.neden !== "hesap günü" ? kural.gun : "") || (a.tablo.donem ? iso(ui[a.tablo.donem]) : "") || (/^\d{4}$/.test(yil) ? `${yil}-01-01` : gun);
    const t = okuma.oku(a.tablo.ad, g, a.tablo.deger);
    c[a.ad] = t ? { deger: t.deger, bas: t.donem.bas, ...(t.donem.bit ? { bit: t.donem.bit } : {}), kaynak: t.kaynak, sonrasi: t.sonrasi === true } : null;
  }
  return c;
}

/** "Kıdem tazminatı tavanı · 01.07.2026 – 31.12.2026 dönemi · Kaynak: …" */
export function tabloSatiriMetni(tablo: string, o: TabloGoruntusu): string {
  return `${tabloBasligi(tablo)} · ${donemMetni(o)}${o.bas.startsWith("0001") ? "" : " dönemi"}${o.kaynak ? ` · Kaynak: ${o.kaynak}` : ""}`;
}
