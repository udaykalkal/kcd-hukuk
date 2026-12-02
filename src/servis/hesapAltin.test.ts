import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { digerHesap } from "../alan/hesap/digerIndeks";
import { hesapModulu } from "../alan/hesap/dizin";
import { herHesap } from "../alan/hesap/herHesap";
import { isCezaHesabi } from "../alan/hesap/isCezaIndeks";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { sahteTabloDeposu } from "../alan/hesap/sahteTablolar";
import type { HesapTanimi } from "../alan/hesap/sorguKatalog";
import { eskiGenel, eskiGorunum, eskiModul, eskiSayfa } from "./sahteHesapEskiYol";

/**
 * 20-K-03, the safety net: for each of the 74 calculators one fixed input and today's FULL printed result, read with the
 * made-up tables the old way (what the screens did before every read went through `tabloDegeri`). The files are in
 * `src/alan/hesap/altin/<id>.json`. `HESAP_ALTIN_YAZ=1 npx vitest run src/servis/hesapAltin.test.ts` writes them; a normal run
 * compares. A golden file is changed only by a task that says a printed figure changes.
 */
export const BUGUN = "2026-11-23";
export const ALTIN_KLASOR = fileURLToPath(new URL("../alan/hesap/altin/", import.meta.url));
const yol = (id: string): string => `${ALTIN_KLASOR}${id}.json`;

/** Today's way: the screens' own table reading (copied in `sahteHesapEskiYol.ts`). */
export function eskiYolSonucu(h: HesapTanimi): unknown {
  const depo = sahteTabloDeposu();
  const g = eskiGorunum(depo);
  const girdi = sahteGirdi(h);
  if (h.ekran === "MOD") {
    const m = hesapModulu(h.id);
    if (!m) throw new Error("no module");
    return { girdi, sonuc: eskiModul(m, girdi, g, BUGUN) };
  }
  if (h.ekran === "GEN") {
    const t = isCezaHesabi(h.id) ?? digerHesap(h.id);
    if (!t) throw new Error("no calculator");
    const { ham, sonuc } = eskiGenel(t, girdi.alanlar, g, BUGUN);
    return { girdi: girdi.alanlar, ham, sonuc };
  }
  return { girdi: girdi.alanlar, sonuc: eskiSayfa(h.id as "asgari" | "bilirkisi", girdi.alanlar, g, BUGUN) };
}

export function altinOku(id: string): unknown {
  return JSON.parse(readFileSync(yol(id), "utf8")) as unknown;
}

const json = (x: unknown): unknown => JSON.parse(JSON.stringify(x)) as unknown;

describe("20-K-03: golden files of all 74 calculators (today's printed results)", () => {
  if (process.env.HESAP_ALTIN_YAZ === "1") {
    it("writes the golden files", () => {
      mkdirSync(ALTIN_KLASOR, { recursive: true });
      herHesap((h) => writeFileSync(yol(h.id), `${JSON.stringify({ id: h.id, ...(eskiYolSonucu(h) as object) }, null, 2)}\n`));
    });
  }

  it("every one of the 74 has a golden file", () => {
    herHesap((h) => expect(existsSync(yol(h.id)), `${h.id}.json`).toBe(true));
  });

  it("no golden is a refusal that waits for typing: every fixture reaches a figure", () => {
    herHesap((h) => {
      const g = altinOku(h.id) as { sonuc: { ok: boolean; metin?: string; bekle?: boolean } };
      expect(g.sonuc.ok, `${h.id}: ${g.sonuc.metin ?? ""}`).toBe(true);
    });
  });

  it("the old way, read again, equals every golden file (the files are today's behaviour)", () => {
    herHesap((h) => expect(json({ id: h.id, ...(eskiYolSonucu(h) as object) }), h.id).toEqual(altinOku(h.id)));
  });
});
