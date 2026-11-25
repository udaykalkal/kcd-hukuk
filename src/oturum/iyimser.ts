import type { Deger } from "../cekirdek/kayit";
import { baslikEsleGevsek } from "../sema/baslik";
import { turTanimiAl } from "../sema/tur";
import type { Plan } from "../veri/plan";
import { tabloKur, type DosyaIcerik, type Magaza, type TabloIcerik } from "./baglan";

/**
 * Commands whose result the screen shows at once, before the sheet confirms (docs/PLAN.md 5.13): a ticked görev, an added
 * görev or not, a tahsilat, a record tied to its müvekkil. If the write is refused the store goes back to what it was.
 */
export const IYIMSER_KOMUTLAR: ReadonlySet<string> = new Set(["gorevTamamla", "gorevGeriAl", "gorevEkle", "notEkle", "tahsilatKaydet", "kayitMuvekkileBagla"]);

const metin = (h: Deger | undefined): string => (h === null || h === undefined ? "" : String(h));

interface Sekme {
  rol: string;
  dosya: DosyaIcerik;
  tablo: TabloIcerik;
  grid: Deger[][];
}

/**
 * The store as it will be once `plan` is written: the cells of the plan's `yaz` and `ekle` steps put into the tabs'
 * cells and the tabs read again. Pure. All or nothing: a plan with any other step, or a step whose tab, row or column is
 * not found, gives null and the screen simply waits for the real answer.
 */
export function iyimserYama(m: Magaza, plan: Plan): Magaza | null {
  const sekmeler = new Map<string, Sekme>();
  const al = (dosyaId: string, sekmeId: number): Sekme | null => {
    const anahtar = `${dosyaId}#${sekmeId}`;
    const eski = sekmeler.get(anahtar);
    if (eski) return eski;
    const dosya = Object.values(m.dosyalar).find((d) => d.id === dosyaId);
    const tablo = dosya?.tablolar.find((t) => t.sekme.sheetId === sekmeId);
    if (!dosya || !tablo || tablo.ham === null || tablo.baslik === null || tablo.okuma === null || tablo.okuma.tabloSaltOkunur) return null;
    const yeni: Sekme = { rol: dosya.rol, dosya, tablo, grid: tablo.ham.map((s) => [...s]) };
    sekmeler.set(anahtar, yeni);
    return yeni;
  };
  const sutunlar = (s: Sekme): Map<string, number> | null => {
    const tanim = turTanimiAl(s.rol, s.tablo.sekme.tur);
    if (!tanim) return null;
    const baslik = (s.grid[s.tablo.sekme.baslikSatiri - 1] ?? []).map(metin);
    return new Map(baslikEsleGevsek(baslik, tanim.alanlar).eslesen.map((e) => [e.alan, e.sutun]));
  };

  for (const a of plan.adimlar) {
    if (a.tur === "yaz") {
      const s = al(a.ref.dosya, a.ref.sekmeId);
      if (!s) return null;
      const kayit = s.tablo.okuma?.kayitlar.find((k) => k.kayitNo === a.ref.kayitNo);
      const kol = sutunlar(s);
      const satir = kayit ? s.grid[kayit.satir - 1] : undefined;
      if (!kayit || !kol || !satir) return null;
      for (const h of a.hucreler) {
        const c = kol.get(h.alan);
        if (c === undefined) return null;
        while (satir.length <= c) satir.push(null);
        satir[c] = h.sonra;
      }
    } else if (a.tur === "ekle") {
      if (a.gunluk) continue;
      const s = al(a.sekme.dosya, a.sekme.sekmeId);
      if (!s) return null;
      const kol = sutunlar(s);
      if (!kol) return null;
      const kayitAlani = turTanimiAl(s.rol, s.tablo.sekme.tur)?.alanlar.find((x) => x.tur === "kayitNo")?.alan;
      const yeni: Deger[] = [];
      const koy = (alan: string, v: Deger): boolean => {
        const c = kol.get(alan);
        if (c === undefined) return false;
        while (yeni.length <= c) yeni.push(null);
        yeni[c] = v;
        return true;
      };
      for (const [alan, v] of Object.entries(a.degerler)) if (!koy(alan, v)) return null;
      if (kayitAlani && !(kayitAlani in a.degerler) && !koy(kayitAlani, a.kayitNo)) return null;
      while (s.grid.length < s.tablo.sekme.veriBaslangici - 1) s.grid.push([]);
      s.grid.push(yeni);
    } else return null;
  }
  if (sekmeler.size === 0) return null;
  const dosyalar = { ...m.dosyalar };
  for (const s of sekmeler.values()) {
    const f = dosyalar[s.rol];
    if (!f) return null;
    dosyalar[s.rol] = { ...f, tablolar: f.tablolar.map((t) => (t === s.tablo ? tabloKur(s.rol, t.sekme, s.tablo.baslik ?? t.sekme.ad, s.grid) : t)) };
  }
  return { ...m, dosyalar };
}
