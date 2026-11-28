import type { Deger } from "../cekirdek/kayit";
import { baslikEsleGevsek } from "../sema/baslik";
import { turTanimiAl } from "../sema/tur";
import type { Plan } from "../veri/plan";
import { tabloKur, type DosyaIcerik, type Magaza, type TabloIcerik } from "./baglan";

/**
 * Commands whose result the screen shows at once, before the sheet confirms: a ticked görev, an added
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

/** Opens a tab of the store once, with its own copy of the cells; null when it cannot be changed here. */
const acici = (m: Magaza, sekmeler: Map<string, Sekme>) => (dosyaId: string, sekmeId: number): Sekme | null => {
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

/**
 * The store as it will be once `plan` is written: the cells of the plan's `yaz` and `ekle` steps put into the tabs'
 * cells and the tabs read again. Pure. All or nothing: a plan with any other step, or a step whose tab, row or column is
 * not found, gives null and the screen simply waits for the real answer.
 */
export function iyimserYama(m: Magaza, plan: Plan): Magaza | null {
  const sekmeler = new Map<string, Sekme>();
  const al = acici(m, sekmeler);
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
      // painted before (the same plan runs again from the waiting list): the row is filled again, never added twice
      const var_ = s.tablo.okuma?.kayitlar.find((k) => k.kayitNo === a.kayitNo);
      if (var_) s.grid[var_.satir - 1] = yeni;
      else s.grid.push(yeni);
    } else return null;
  }
  return sekmeler.size === 0 ? null : kur(m, sekmeler);
}

/** The store with the changed tabs read again; null when a file went missing. */
function kur(m: Magaza, sekmeler: ReadonlyMap<string, Sekme>): Magaza | null {
  const dosyalar = { ...m.dosyalar };
  for (const s of sekmeler.values()) {
    const f = dosyalar[s.rol];
    if (!f) return null;
    dosyalar[s.rol] = { ...f, tablolar: f.tablolar.map((t) => (t === s.tablo ? tabloKur(s.rol, t.sekme, s.tablo.baslik ?? t.sekme.ad, s.grid) : t)) };
  }
  return { ...m, dosyalar };
}

/**
 * Takes a plan's paint off again, when the change was given up or refused: cells that still show the painted value go
 * back to what they held, and a painted new row goes. Pure, so it works without a connection.
 */
export function iyimserGeriAl(m: Magaza, plan: Plan): Magaza {
  if (!IYIMSER_KOMUTLAR.has(plan.ad)) return m;
  const sekmeler = new Map<string, Sekme>();
  const al = acici(m, sekmeler);
  for (const a of [...plan.adimlar].reverse()) {
    if (a.tur !== "yaz" && !(a.tur === "ekle" && !a.gunluk)) continue;
    const s = a.tur === "yaz" ? al(a.ref.dosya, a.ref.sekmeId) : al(a.sekme.dosya, a.sekme.sekmeId);
    const no = a.tur === "yaz" ? a.ref.kayitNo : a.kayitNo;
    const kayit = s?.tablo.okuma?.kayitlar.find((k) => k.kayitNo === no);
    const kol = s ? sutunlar(s) : null;
    if (!s || !kayit || !kol) continue;
    if (a.tur === "ekle") {
      if (kayit.satir === s.grid.length) s.grid.pop();
      else s.grid[kayit.satir - 1] = [];
      continue;
    }
    const satir = s.grid[kayit.satir - 1];
    for (const h of a.hucreler) {
      const c = kol.get(h.alan);
      if (satir && c !== undefined && metin(satir[c]) === metin(h.sonra)) satir[c] = h.once;
    }
  }
  return sekmeler.size === 0 ? m : (kur(m, sekmeler) ?? m);
}

/** The records as read, with every change that still waits shown on top, so a fresh read never hides what is pending. */
export function boyaBekleyenler(m: Magaza, planlar: readonly Plan[]): Magaza {
  return planlar.reduce((x, p) => (IYIMSER_KOMUTLAR.has(p.ad) ? (iyimserYama(x, p) ?? x) : x), m);
}
