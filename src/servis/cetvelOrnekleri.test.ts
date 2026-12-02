import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { herHesap } from "../alan/hesap/herHesap";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { sahteTabloDeposu } from "../alan/hesap/sahteTablolar";
import { hesapSonucu } from "../alan/hesap/sonuc";
import { tabloOkumaci } from "../alan/hesap/tabloOkumaci";
import { BUGUN, json } from "./sahteHesapAltin";

/**
 * R-DS-2: the ledger component's fixtures (`src/ui/ds/cetvelOrnekleri.json`, a snapshot a ui test may read but cannot make)
 * equal the core's own answer for the goldens' inputs, all 74: they cannot drift from `hesapSonucu`. After a core change that
 * moves a printed figure, regenerate: `HESAP_CETVEL_YAZ=1 npx vitest run src/servis/cetvelOrnekleri.test.ts` rewrites the 74 results
 * (the extra `_…` scenarios stay as they are).
 */
const DOSYA = fileURLToPath(new URL("../ui/ds/cetvelOrnekleri.json", import.meta.url));

describe("R-DS-2: the ledger's fixtures equal hesapSonucu", () => {
  const gercek = (id: string, h = herHesap((x) => x).find((y) => y.h.id === id)!.h) => json(hesapSonucu(h.id, sahteGirdi(h), tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN));

  if (process.env.HESAP_CETVEL_YAZ === "1") {
    it("rewrites the 74 results of the snapshot", async () => {
      const { writeFileSync } = await import("node:fs");
      const d = JSON.parse(readFileSync(DOSYA, "utf8")) as Record<string, { sonuc: unknown }>;
      herHesap((h) => { if (d[h.id]) d[h.id] = { ...d[h.id], sonuc: gercek(h.id, h) } as never; });
      writeFileSync(DOSYA, JSON.stringify(d));
    });
  }

  it("each of the 74 entries of the snapshot is the result the core gives for the golden's input", () => {
    const d = JSON.parse(readFileSync(DOSYA, "utf8")) as Record<string, { sonuc: unknown }>;
    herHesap((h) => {
      expect(d[h.id], `${h.id} is in the snapshot`).toBeDefined();
      expect(d[h.id]?.sonuc, h.id).toEqual(gercek(h.id, h));
    });
  });
});
