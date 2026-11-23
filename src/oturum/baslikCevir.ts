import { baslikNorm } from "../cekirdek/metin";
import type { Red } from "../cekirdek/yanit";
import { turTanimiAl } from "../sema/tur";
import type { Adim, Plan } from "../veri/plan";
import type { Magaza } from "./baglan";

/**
 * The süre and kayıt planners name the columns they write by their headings; the executor finds a column by the
 * schema's field name. This turns the one into the other at the door of the session, from the schema of the tab each
 * step lands in, so a heading the tab does not have stops the plan before anything is written (`sutun_yok`).
 */
export function alanlaraCevir(plan: Plan, m: Magaza): Plan | Red {
  const bul = (dosya: string, sekmeId: number): ReadonlyMap<string, string> | null => {
    for (const [rol, d] of Object.entries(m.dosyalar)) {
      if (d.id !== dosya) continue;
      const t = d.tablolar.find((x) => x.sekme.sheetId === sekmeId);
      const tanim = t ? turTanimiAl(rol, t.sekme.tur) : null;
      if (!tanim) return null;
      const harita = new Map<string, string>();
      for (const a of tanim.alanlar) {
        harita.set(a.alan, a.alan);
        for (const b of [...a.basliklar, ...(a.takma ?? [])]) harita.set(baslikNorm(b), a.alan);
      }
      return harita;
    }
    return null;
  };
  const adimlar: Adim[] = [];
  for (const a of plan.adimlar) {
    if (a.tur === "yaz") {
      const h = bul(a.ref.dosya, a.ref.sekmeId);
      if (!h) return { kod: "bagli_degil" };
      const hucreler = [];
      for (const c of a.hucreler) {
        const alan = h.get(c.alan) ?? h.get(baslikNorm(c.alan));
        if (!alan) return { kod: "sutun_yok", p: { sutun: c.alan } };
        hucreler.push({ ...c, alan });
      }
      adimlar.push({ ...a, hucreler });
    } else if (a.tur === "ekle") {
      const h = bul(a.sekme.dosya, a.sekme.sekmeId);
      if (!h) return { kod: "bagli_degil" };
      const degerler: Record<string, (typeof a.degerler)[string]> = {};
      for (const [k, v] of Object.entries(a.degerler)) {
        const alan = h.get(k) ?? h.get(baslikNorm(k));
        if (!alan) return { kod: "sutun_yok", p: { sutun: k } };
        degerler[alan] = v;
      }
      adimlar.push({ ...a, degerler });
    } else adimlar.push(a);
  }
  return { ...plan, adimlar };
}
