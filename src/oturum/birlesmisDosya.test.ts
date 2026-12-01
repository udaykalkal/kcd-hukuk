import { describe, expect, it } from "vitest";
import { turTanimiAl } from "../sema/tur";
import { tabloKur, type Magaza } from "./baglan";
import { bugunVeriKur } from "./bugunVeri";
import { maliGirdisi } from "./maliPano";
import { ofisFotografi } from "./ortak";
import { kur } from "./sahteKur";

/** Adds one row to a tab of the store, in the raw grid AND in the parsed records (the tab is read again from the grid). */
function ekle(m: Magaza, rol: string, tur: string, satir: Record<string, string>): void {
  const d = m.dosyalar[rol];
  const i = d?.tablolar.findIndex((t) => t.sekme.tur === tur && t.ham) ?? -1;
  const t = d?.tablolar[i];
  const tanim = turTanimiAl(rol, tur);
  if (!d || !t?.ham || !tanim) throw new Error(`fixture ${rol} ${tur}`);
  const baslik = t.ham[t.sekme.baslikSatiri - 1] ?? [];
  const yeni = baslik.map((h) => {
    const a = tanim.alanlar.find((x) => x.basliklar.includes(String(h)));
    return a ? (satir[a.alan] ?? "") : "";
  });
  d.tablolar[i] = tabloKur(rol, t.sekme, t.baslik ?? "", [...t.ham, yeni]);
}

describe("a dosya merged into another (DURUM Birleştirildi) is on no screen's data", () => {
  it("is left out of Bugün, while the staying one stays", async () => {
    const { o } = await kur();
    const m = structuredClone(o.al().magaza as Magaza);
    ekle(m, "dosya", "DAVALAR", { kayit: "D-9001", muvekkilNo: "M-9001", muvekkil: "Zdn", konu: "Kalan", buro: "KCD", durum: "Derdest" });
    ekle(m, "dosya", "DAVALAR", { kayit: "D-9002", muvekkilNo: "M-9001", muvekkil: "Zdn", konu: "Giden", buro: "KCD", durum: "Birleştirildi", not: "→ D-9001 ile birleştirildi (23.11.2026, AY)" });
    ekle(m, "muvekkil", "MUVEKKILLER", { kayit: "M-9001", ad: "Zdn", durum: "Aktif" });
    const bugun = bugunVeriKur(m, { kim: "AD", bekleyen: [], pasifler: [] });
    expect(bugun.dosyalar.map((d) => d.kayitNo)).toContain("D-9001");
    expect(bugun.dosyalar.map((d) => d.kayitNo)).not.toContain("D-9002");
    // Mali keeps it as a lookup (an old row may still name it) but no total counts it as a dosya of its own
    expect(maliGirdisi(m).tahsilatlar).toEqual([]);
    // the raw grid still holds the row; the lists leave it out (alan/dosya/sorgular.test.ts)
    expect(JSON.stringify(ofisFotografi(m))).toContain("D-9002");
  });
});
