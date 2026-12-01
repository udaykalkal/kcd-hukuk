import { katla } from "./katla";

/**
 * Model-agnostic structured response parser:
 *  1. Strips leaked <think>...</think> blocks and markdown code fences.
 *  2. Parses @@KEY: value records and @@SECENEK N multi-line blocks.
 *  3. Falls back to first balanced JSON object with unescaped-newline repair.
 */

/** A tag or key name folded to plain lower-case letters, digits and underscores (`GEREKÇE` and `GEREKCE` are one key). */
const anahtarKatla = (s: string): string => katla(s.trim()).replace(/[^a-z0-9_]/g, "");

export function onTemizle(ham: string): string {
  return ham
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^[\s\x60]*\x60{3}(?:json|txt|markdown)?\s*/i, "")
    .replace(/\s*\x60{3}[\s\x60]*$/i, "")
    .trim();
}

/** Extracts numbered or named multi-line blocks: `@@SECENEK 1` or legacy `### 1`. */
export function etiketliBloklariOku(ham: string, etiket = "secenek"): string[] {
  const temiz = onTemizle(ham);
  const hedef = anahtarKatla(etiket);
  const satirlar = temiz.split(/\r?\n/);
  const bloklar: string[] = [];
  let suAnki: string[] | null = null;
  for (const satir of satirlar) {
    const m = /^\s*@@\s*([\p{L}\d_]+)(?:\s+\d+)?\s*:?\s*$/u.exec(satir);
    if (m && anahtarKatla(m[1] ?? "") === hedef) {
      if (suAnki && suAnki.join("\n").trim()) bloklar.push(suAnki.join("\n").trim());
      suAnki = [];
      continue;
    }
    if (suAnki !== null) suAnki.push(satir);
  }
  if (suAnki && suAnki.join("\n").trim()) bloklar.push(suAnki.join("\n").trim());
  if (bloklar.length > 0) return bloklar;
  if (/^#{3}\s*\d+\s*$/m.test(temiz)) {
    return temiz
      .split(/^#{3}\s*\d+\s*$/m)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

/** Parses one or more `@@KAYIT` (or domain header like `@@OLGU`, `@@TARIH`, `@@GOZLEM`, `@@ALAN`) records of `@@KEY: value` lines. */
export function etiketliKayitlariOku(
  ham: string,
  kayitBasliklari: readonly string[] = ["kayit", "olgu", "tarih", "gozlem", "soru", "puan"],
): Record<string, string>[] {
  const temiz = onTemizle(ham);
  if (!temiz.includes("@@")) return [];
  const ayiricilar = new Set(kayitBasliklari.map(anahtarKatla));
  const kayitlar: Record<string, string>[] = [];
  let aktif: Record<string, string> = {};
  let sonAnahtar = "";

  const kapat = () => {
    if (Object.keys(aktif).length > 0) {
      kayitlar.push(aktif);
      aktif = {};
      sonAnahtar = "";
    }
  };

  for (const satir of temiz.split(/\r?\n/)) {
    const baslik = /^\s*@@\s*([\p{L}\d_]+)\s*$/u.exec(satir);
    if (baslik) {
      const ad = anahtarKatla(baslik[1] ?? "");
      if (ayiricilar.has(ad)) kapat();
      continue;
    }
    const alan = /^\s*@@\s*([\p{L}\d_]+)\s*:\s*(.*)$/u.exec(satir);
    if (alan) {
      const k = anahtarKatla(alan[1] ?? "");
      const v = (alan[2] ?? "").trim();
      if (k && aktif[k] !== undefined && Object.keys(aktif).length >= 2 && k === Object.keys(aktif)[0]) {
        kapat();
      }
      aktif[k] = v;
      sonAnahtar = k;
      continue;
    }
    if (sonAnahtar && satir.trim()) {
      aktif[sonAnahtar] = `${aktif[sonAnahtar]}\n${satir.trimEnd()}`.trim();
    }
  }
  kapat();
  return kayitlar;
}

function satirSonuOnar(jsonMetni: string): string {
  let ic = false;
  let kacis = false;
  let cikti = "";
  for (const ch of jsonMetni) {
    if (kacis) {
      cikti += ch;
      kacis = false;
      continue;
    }
    if (ch === "\\") {
      cikti += ch;
      kacis = true;
      continue;
    }
    if (ch === '"') {
      ic = !ic;
      cikti += ch;
      continue;
    }
    if (ic && ch === "\n") cikti += "\\n";
    else if (ic && ch === "\r") continue;
    else cikti += ch;
  }
  return cikti;
}

/** Extracts the FIRST balanced `{ ... }` object, repairing unescaped newlines inside strings if needed. */
export function esnekJsonNesnesi(ham: string): Record<string, unknown> | null {
  const temiz = onTemizle(ham);
  const bas = temiz.indexOf("{");
  if (bas < 0) return null;
  let derinlik = 0;
  let tirnak = false;
  let kacis = false;
  let son = -1;
  for (let i = bas; i < temiz.length; i++) {
    const ch = temiz[i];
    if (kacis) {
      kacis = false;
      continue;
    }
    if (ch === "\\") {
      kacis = true;
      continue;
    }
    if (ch === '"') {
      tirnak = !tirnak;
      continue;
    }
    if (!tirnak) {
      if (ch === "{") derinlik++;
      else if (ch === "}") {
        derinlik--;
        if (derinlik === 0) {
          son = i;
          break;
        }
      }
    }
  }
  const aday = temiz.slice(bas, (son > bas ? son : temiz.lastIndexOf("}")) + 1);
  for (const m of [aday, satirSonuOnar(aday)]) {
    try {
      const o: unknown = JSON.parse(m);
      if (o && typeof o === "object" && !Array.isArray(o)) return o as Record<string, unknown>;
    } catch {
      /* try repaired form next */
    }
  }
  return null;
}
