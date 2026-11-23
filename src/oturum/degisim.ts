import { kayitAnahtari } from "../cekirdek/kayit";
import type { Plan } from "../veri/plan";
import type { Magaza } from "./baglan";

/** A cell that changed between two reads and was not changed by this session's own command. */
export interface Degisim {
  /** `<dosya id>|<sekme id>|<kayıt no>|<alan>`: one mark per cell. */
  anahtar: string;
  kayitNo: string;
  alan: string;
  once: string;
  sonra: string;
  /** Who and when come from the row's SON GÜNCELLEME stamp (`GG.AA.YYYY SS:DD · KISA AD`); null when the stamp is empty or not ours. */
  kim: string | null;
  saat: string | null;
}

const DAMGA = /^(\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}) · (.+)$/;

const anahtar = (dosya: string, sekme: number, no: string, alan: string): string => `${dosya}|${sekme}|${kayitAnahtari(no)}|${alan}`;

/** The cells a plan wrote: its own changes are never reported back to the person who made them. */
function planHucreleri(plan: Plan): Set<string> {
  const s = new Set<string>();
  for (const a of plan.adimlar) {
    if (a.tur === "yaz") for (const h of a.hucreler) s.add(anahtar(a.ref.dosya, a.ref.sekmeId, a.ref.kayitNo, h.alan));
  }
  return s;
}

/** The rows a plan wrote: their stamp is the plan's own now, so it no longer says who made an earlier change. */
function planSatirlari(plan: Plan): Set<string> {
  const s = new Set<string>();
  for (const a of plan.adimlar) if (a.tur === "yaz") s.add(`${a.ref.dosya}|${a.ref.sekmeId}|${kayitAnahtari(a.ref.kayitNo)}`);
  return s;
}

/**
 * Compares the store before and after a re-read of the files a command touched. A cell of a row that was there
 * before and holds something else now, which the command did not write, was changed by someone else: the mark names
 * who and when from the row's stamp (docs/MIMARI.md §10 re-reads the changed rows and does not name the person on
 * the cell, so the stamp is the only place the name is). New rows are not changes; the stamp itself is not a field.
 */
export function degisimBul(onceki: Magaza, sonraki: Magaza, plan: Plan): Degisim[] {
  const benim = planHucreleri(plan);
  const benimSatir = planSatirlari(plan);
  const cikti: Degisim[] = [];
  for (const [rol, yeni] of Object.entries(sonraki.dosyalar)) {
    const eski = onceki.dosyalar[rol];
    if (!eski) continue;
    for (const t of yeni.tablolar) {
      const e = eski.tablolar.find((x) => x.sekme.sheetId === t.sekme.sheetId);
      if (!e?.okuma || !t.okuma) continue;
      const once = new Map(e.okuma.kayitlar.map((k) => [kayitAnahtari(k.kayitNo), k] as const));
      for (const k of t.okuma.kayitlar) {
        const o = once.get(kayitAnahtari(k.kayitNo));
        if (!o) continue;
        const damga = benimSatir.has(`${yeni.id}|${t.sekme.sheetId}|${kayitAnahtari(k.kayitNo)}`) ? null : DAMGA.exec(k.alanlar.guncelleme?.ham ?? "");
        for (const [alan, v] of Object.entries(k.alanlar)) {
          const eskiHam = o.alanlar[alan]?.ham;
          if (alan === "guncelleme" || eskiHam === undefined || eskiHam === v.ham) continue;
          const a = anahtar(yeni.id, t.sekme.sheetId, k.kayitNo, alan);
          if (benim.has(a)) continue;
          cikti.push({ anahtar: a, kayitNo: k.kayitNo, alan, once: eskiHam, sonra: v.ham, kim: damga?.[2] ?? null, saat: damga?.[1] ?? null });
        }
      }
    }
  }
  return cikti;
}

/** The marks so far with the new ones on top: a cell changed again keeps one mark, the latest. */
export function degisimleriBirlestir(mevcut: readonly Degisim[], onceki: Magaza, sonraki: Magaza, plan: Plan): Degisim[] {
  const yeni = degisimBul(onceki, sonraki, plan);
  const anahtarlar = new Set(yeni.map((d) => d.anahtar));
  return [...mevcut.filter((d) => !anahtarlar.has(d.anahtar)), ...yeni];
}
