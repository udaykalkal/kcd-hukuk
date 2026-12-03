import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { KLAVYE_ADIMI_PX, sutunDegistir, sutunGenisligi, tabloOku, tabloYaz, type TabloDurumu } from "../../cekirdek/boyut";
import { useOturumOpsiyonel } from "../kancalar/OturumBaglami";
import { useSanal } from "./sanal";

const ANAHTAR = "kcd2:boyut:tablo:";

export interface TabloSutun<T> {
  id: string;
  baslik: string;
  hucre: (satir: T) => ReactNode;
  /** numbers and amounts: right aligned */
  sag?: boolean;
  /** the first column of a row is its name (a row header) */
  satirBasi?: boolean;
  /** a column that moves under the name when the table is narrow (`DAR_GENISLIK`) instead of being cut off or scrolled away */
  alta?: boolean;
}

/** Below this width of the table itself (not of the window) the `alta` columns move under the name. */
export const DAR_GENISLIK = 560;

/** A cell with nothing in it is drawn blank: no dash, no "yok". */
function hucreBosMu(d: ReactNode): boolean {
  if (d === null || d === undefined || d === false || d === "") return true;
  return typeof d === "string" && /^\s*[-–—]+\s*$/.test(d);
}

/**
 * The one table of the program's lists: every column can be dragged wider or narrower on its header edge (or with the
 * arrow keys), a person chooses the columns shown ("Görünen sütunlar"), and both are kept for that person on that
 * device under the table's name. Row height follows the density the person chose in Ayarlar › Ben.
 */
/** A group heading row ("Dikkat bekleyen · 1"). `sabit` pins the group on top and tints its heading (the lawyer's attention list). */
export interface TabloGrubu {
  id: string;
  baslik: string;
  sayi?: number;
  sabit?: boolean;
}

export function Tablo<T>({ ad, etiket, sutunlar, satirlar, anahtar, sinif, satirAc, satirEylemi, gruplar, grup }: { /** Group heading rows, in this order (the pinned ones first); rows are placed by `grup`. A row whose group is unknown or empty goes last, without a heading. */ gruplar?: readonly TabloGrubu[]; grup?: (s: T) => string | undefined; ad: string; etiket: string; sutunlar: readonly TabloSutun<T>[]; satirlar: readonly T[]; anahtar: (s: T) => string; sinif?: string; /** The whole row is the target: pressing it (or Enter / Space on it) opens the row. A button or link inside the row keeps its own press. */ satirAc?: (s: T) => void; /** What the press does, for a screen reader ("Dosyayı aç"); said before the row's cells. */ satirEylemi?: string }) {
  const oturum = useOturumOpsiyonel();
  const depo = `${ANAHTAR}${oturum?.profil?.kisa ?? "-"}:${ad}`;
  const kimlikler = sutunlar.map((s) => s.id);
  const [durum, setDurum] = useState<TabloDurumu>(() => {
    try {
      return tabloOku(localStorage.getItem(depo), kimlikler);
    } catch {
      return tabloOku(null, kimlikler);
    }
  });
  const kimlik = useId();
  const [secici, setSecici] = useState(false);
  const yedek = useRef(durum);
  function koy(d: TabloDurumu) {
    yedek.current = d;
    setDurum(d);
    try {
      localStorage.setItem(depo, tabloYaz(d));
    } catch { /* a full or closed store only loses the remembered widths */ }
  }
  function genislikKoy(id: string, px: number | null) {
    const g = { ...yedek.current.genislik };
    if (px === null) delete g[id];
    else g[id] = px;
    koy({ ...yedek.current, genislik: g });
  }
  function bas(e: PointerEvent<HTMLSpanElement>, id: string) {
    e.stopPropagation();
    const tut = e.currentTarget;
    tut.setPointerCapture?.(e.pointerId);
    const x0 = e.clientX;
    const w0 = yedek.current.genislik[id] ?? tut.parentElement?.offsetWidth ?? 0;
    document.body.classList.add("resizing");
    const git = (o: globalThis.PointerEvent) => genislikKoy(id, sutunGenisligi(w0, o.clientX - x0));
    const birak = () => {
      document.body.classList.remove("resizing");
      tut.removeEventListener("pointermove", git);
      tut.removeEventListener("pointerup", birak);
      tut.removeEventListener("pointercancel", birak);
    };
    tut.addEventListener("pointermove", git);
    tut.addEventListener("pointerup", birak);
    tut.addEventListener("pointercancel", birak);
  }
  function tus(e: KeyboardEvent<HTMLSpanElement>, id: string) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const w0 = yedek.current.genislik[id] ?? e.currentTarget.parentElement?.offsetWidth ?? 0;
    genislikKoy(id, sutunGenisligi(w0, e.key === "ArrowRight" ? KLAVYE_ADIMI_PX : -KLAVYE_ADIMI_PX));
  }

  const kap = useRef<HTMLDivElement>(null);
  const [dar, setDar] = useState(false);
  useEffect(() => {
    const k = kap.current;
    if (!k || typeof ResizeObserver === "undefined") return undefined;
    const olc = () => setDar(k.clientWidth > 0 && k.clientWidth < DAR_GENISLIK);
    olc();
    const r = new ResizeObserver(olc);
    r.observe(k);
    return () => r.disconnect();
  }, []);
  function satirTikla(e: MouseEvent<HTMLTableRowElement>, r: T) {
    if (!satirAc || (e.target as HTMLElement).closest("a, button, input, select, textarea, label, [role='button']")) return;
    satirAc(r);
  }
  function satirTus(e: KeyboardEvent<HTMLTableRowElement>, r: T) {
    if (!satirAc || e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    satirAc(r);
  }
  const govde = useRef<HTMLTableSectionElement>(null);
  // more than 100 rows: only the rows on screen are drawn (5.13)
  const sanal = useSanal(gruplar ? 0 : satirlar.length, govde);
  type Parca = { t: "g"; g: TabloGrubu; n: number } | { t: "s"; r: T };
  const parcalar: Parca[] | null = (() => {
    if (!gruplar) return null;
    const sira = [...gruplar.filter((g) => g.sabit), ...gruplar.filter((g) => !g.sabit)];
    const hepsi: Parca[] = [];
    const yerlesen = new Set<T>();
    for (const g of sira) {
      const uyeler = satirlar.filter((r) => grup?.(r) === g.id);
      if (uyeler.length === 0) continue;
      hepsi.push({ t: "g", g, n: uyeler.length });
      for (const r of uyeler) { hepsi.push({ t: "s", r }); yerlesen.add(r); }
    }
    for (const r of satirlar) if (!yerlesen.has(r)) hepsi.push({ t: "s", r });
    return hepsi;
  })();
  const gorunen = sutunlar.filter((s) => !durum.gizli.includes(s.id));
  const duzenli = gorunen.some((s) => durum.genislik[s.id] !== undefined);
  const adSutunu = gorunen.find((s) => s.satirBasi) ?? gorunen[0];
  const altaSutunlar = gorunen.filter((s) => s.alta && s !== adSutunu);
  const hucreSinifi = (s: TabloSutun<T>) => [s.sag ? "sag" : "", altaSutunlar.includes(s) ? "tablo-alta" : ""].filter(Boolean).join(" ") || undefined;
  const satirCiz = (r: T) => (
    <tr key={anahtar(r)} {...(satirAc ? { className: "tablo-satir-hedef", tabIndex: 0, onClick: (e: MouseEvent<HTMLTableRowElement>) => satirTikla(e, r), onKeyDown: (e: KeyboardEvent<HTMLTableRowElement>) => satirTus(e, r), ...(satirEylemi ? { "aria-description": satirEylemi } : {}) } : {})}>
                {gorunen.map((s) => {
                  const d = s.hucre(r);
                  const altta = s === adSutunu && altaSutunlar.length > 0 ? (
                    <div className="tablo-altta">
                      {altaSutunlar.map((a) => (hucreBosMu(a.hucre(r)) ? null : <span key={a.id}><span className="tablo-altta-ad">{a.baslik}</span> {a.hucre(r)}</span>))}
                    </div>
                  ) : null;
                  const icerik = hucreBosMu(d) ? null : d;
                  return s.satirBasi ? <th key={s.id} scope="row" className={hucreSinifi(s)}>{icerik}{altta}</th> : <td key={s.id} className={hucreSinifi(s)}>{icerik}{altta}</td>;
                })}
              </tr>
  );
  return (
    <div ref={kap} className={`tablo-kap${dar && altaSutunlar.length > 0 ? " tablo-dar" : ""}`}>
      {sutunlar.length > 2 ? (
        <div className="tablo-ust">
          <button type="button" className="btn ghost sm" aria-expanded={secici} onClick={() => setSecici(!secici)}>Görünen sütunlar</button>
          {secici ? (
            <div className="tablo-secici" role="group" aria-label="Görünen sütunlar">
              {sutunlar.map((s) => (
                <label key={s.id}>
                  <input type="checkbox" checked={!durum.gizli.includes(s.id)} onChange={() => koy(sutunDegistir(yedek.current, s.id, kimlikler))} />
                  {s.baslik}
                </label>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="tablo-kaydir">
        <table className={`ayar-tablo${duzenli ? " tablo-duzenli" : ""}${sinif ? ` ${sinif}` : ""}`} aria-label={etiket} aria-rowcount={sanal.etkin ? satirlar.length + 1 : undefined}>
          {duzenli ? (
            <colgroup>
              {gorunen.map((s) => <col key={s.id} style={durum.genislik[s.id] !== undefined ? { width: durum.genislik[s.id] } : undefined} />)}
            </colgroup>
          ) : null}
          <thead>
            <tr>
              {gorunen.map((s) => (
                <th key={s.id} scope="col" className={hucreSinifi(s)} aria-labelledby={`${kimlik}${s.id}`}>
                  <span id={`${kimlik}${s.id}`}>{s.baslik}</span>
                  <span
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`${s.baslik} sütun genişliği`}
                    aria-valuenow={durum.genislik[s.id] ?? 0}
                    aria-valuemin={0}
                    tabIndex={0}
                    className="col-resize"
                    onPointerDown={(e) => bas(e, s.id)}
                    onKeyDown={(e) => tus(e, s.id)}
                    onDoubleClick={() => genislikKoy(s.id, null)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          {parcalar ? (
            // grouped: one body per group (named by its heading), so a group is a place of its own for a screen reader
            (() => {
              const bolumler: { g: TabloGrubu | null; satirlar: Parca[] }[] = [];
              for (const p of parcalar) {
                if (p.t === "g") bolumler.push({ g: p.g, satirlar: [p] });
                else if (bolumler.length === 0 || (bolumler.length > 0 && bolumler[bolumler.length - 1]?.g === null)) (bolumler.length === 0 ? bolumler.push({ g: null, satirlar: [p] }) : bolumler[bolumler.length - 1]?.satirlar.push(p));
                else bolumler[bolumler.length - 1]?.satirlar.push(p);
              }
              return bolumler.map((b, i) => (
                <tbody key={b.g?.id ?? `bos-${i}`} {...(b.g ? { "aria-label": b.g.baslik } : {})}>
                  {b.satirlar.map((p) => (p.t === "g" ? (
                    <tr key={`grup-${p.g.id}`} className={`tablo-grup${p.g.sabit ? " tablo-grup-sabit" : ""}`}>
                      <th scope="colgroup" colSpan={gorunen.length}>{p.g.baslik}<span className="tablo-grup-sayi"> · {(p.g.sayi ?? p.n).toLocaleString("tr-TR")}</span></th>
                    </tr>
                  ) : satirCiz(p.r)))}
                </tbody>
              ));
            })()
          ) : (
          <tbody ref={govde} onKeyDown={sanal.etkin ? sanal.tus : undefined}>
            {sanal.etkin ? <tr aria-hidden="true" data-bosluk="" className="tablo-bosluk" style={{ height: sanal.ust }}><td colSpan={gorunen.length} /></tr> : null}
            {(sanal.etkin ? satirlar.slice(sanal.bas, sanal.son) : satirlar).map((r) => satirCiz(r))}
            {sanal.etkin ? <tr aria-hidden="true" data-bosluk="" className="tablo-bosluk" style={{ height: sanal.alt }}><td colSpan={gorunen.length} /></tr> : null}
          </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
