import type { Deger } from "../cekirdek/kayit";
import { kayitNoDuzelt } from "../cekirdek/kayit";
import { baslikNorm, hucreBos } from "../cekirdek/metin";
import { kurusOku } from "../cekirdek/para";
import { saatOku, tarihOku } from "../cekirdek/tarih";

/** What a cell became. `ok: false` keeps the text as typed; the field is unavailable and one inbox item says so. */
export interface Okunan {
  ham: string;
  deger: string | number | boolean | string[] | Record<string, unknown> | null;
  ok: boolean;
}

const bos = (ham: string): Okunan => ({ ham, deger: null, ok: true });

function metinYap(g: Deger | undefined): string {
  if (g === null || g === undefined) return "";
  return String(g).normalize("NFC").replace(/\r\n/g, "\n");
}

/**
 * Reads one cell by the schema's type (docs/sozlesme/genel.md §6.2). A value that cannot be read for its type is
 * kept as text and flagged; nothing is guessed. A number cell is an effective value; text that looks like a number
 * is parsed the same way, because a plug that returns formatted text cannot tell the two apart.
 */
export function degerOku(tur: string | undefined, girdi: Deger | undefined): Okunan {
  const ham = metinYap(girdi);
  const kes = ham.trim();
  if (typeof girdi !== "number" && typeof girdi !== "boolean" && hucreBos(kes)) return bos("");
  const metin = (): Okunan => ({ ham: kes, deger: kes, ok: true });
  const yanlis = (): Okunan => ({ ham: kes, deger: kes, ok: false });
  const sayiGirdi = typeof girdi === "number" ? girdi : kes;

  switch (tur) {
    case "para": {
      const s = kurusOku(sayiGirdi);
      return s.ok ? { ham: kes, deger: s.deger, ok: true } : yanlis();
    }
    case "tarih": {
      const s = tarihOku(sayiGirdi);
      return s.ok ? { ham: kes, deger: s.deger, ok: true } : yanlis();
    }
    case "saat": {
      const s = saatOku(sayiGirdi);
      return s.ok ? { ham: kes, deger: s.deger, ok: true } : yanlis();
    }
    case "tarihSaat":
      return tarihSaatOku(girdi, kes);
    case "sayi":
    case "oran": {
      if (typeof girdi === "number") return Number.isFinite(girdi) ? { ham: kes, deger: girdi, ok: true } : yanlis();
      const t = kes.replace(/%$/, "").trim().replace(",", ".");
      return /^-?\d+(\.\d+)?$/.test(t) ? { ham: kes, deger: Number(t), ok: true } : yanlis();
    }
    case "evetHayir": {
      if (typeof girdi === "boolean") return { ham: kes, deger: girdi, ok: true };
      const n = baslikNorm(kes).toLowerCase();
      if (n === "evet" || n === "e") return { ham: kes, deger: true, ok: true };
      if (n === "hayir" || n === "h") return { ham: kes, deger: false, ok: true };
      return yanlis();
    }
    case "coklu":
      return { ham: kes, deger: kes.split("+").map((p) => p.trim()).filter(Boolean), ok: true };
    case "kayitNo":
      return { ham: kes, deger: kayitNoDuzelt(kes), ok: true };
    case "json": {
      try {
        const j = JSON.parse(kes) as unknown;
        if (j !== null && typeof j === "object" && !Array.isArray(j)) return { ham: kes, deger: j as Record<string, unknown>, ok: true };
        return metin();
      } catch {
        return metin();
      }
    }
    default:
      if (tur?.startsWith("bag:")) return bagOku(kes);
      return metin();
  }
}

function tarihSaatOku(girdi: Deger | undefined, kes: string): Okunan {
  const yanlis = (): Okunan => ({ ham: kes, deger: kes, ok: false });
  if (typeof girdi === "number") {
    const gun = Math.floor(girdi);
    const t = tarihOku(gun);
    const s = saatOku(girdi - gun);
    return t.ok && s.ok ? { ham: kes, deger: `${t.deger}T${s.deger}`, ok: true } : yanlis();
  }
  const m = /^(\d{1,2}[./]\d{1,2}[./]\d{4})[\sT,.]+(\d{1,2}:\d{2})$/.exec(kes);
  if (!m) return yanlis();
  const t = tarihOku(m[1] ?? "");
  const s = saatOku(m[2] ?? "");
  return t.ok && s.ok ? { ham: kes, deger: `${t.deger}T${s.deger}`, ok: true } : yanlis();
}

const BAG_BICIM = /^[A-Za-z]{1,2}-\d{4,}(?:-[A-Za-z0-9]{3})?$/;

/**
 * A link to other records: one or more kayıt nos joined with `; ` (main client first). Tokens are split on spaces,
 * `;`, `,` or new lines and put in canonical spelling; a token that does not look like a kayıt no makes the whole
 * cell unreadable (docs/sozlesme/dosya-listesi.md, MÜVEKKİL NO). Whether a number exists is checked by the store.
 */
function bagOku(kes: string): Okunan {
  const parcalar = kes.split(/[\s;,]+/).filter(Boolean);
  if (parcalar.length === 0 || !parcalar.every((p) => BAG_BICIM.test(p))) return { ham: kes, deger: kes, ok: false };
  return { ham: kes, deger: parcalar.map(kayitNoDuzelt), ok: true };
}
