import { useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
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
}

/**
 * The one table of the program's lists: every column can be dragged wider or narrower on its header edge (or with the
 * arrow keys), a person chooses the columns shown ("Görünen sütunlar"), and both are kept for that person on that
 * device under the table's name. Row height follows the density the person chose in Ayarlar › Ben.
 */
export function Tablo<T>({ ad, etiket, sutunlar, satirlar, anahtar, sinif }: { ad: string; etiket: string; sutunlar: readonly TabloSutun<T>[]; satirlar: readonly T[]; anahtar: (s: T) => string; sinif?: string }) {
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

  const govde = useRef<HTMLTableSectionElement>(null);
  // more than 100 rows: only the rows on screen are drawn (5.13)
  const sanal = useSanal(satirlar.length, govde);
  const gorunen = sutunlar.filter((s) => !durum.gizli.includes(s.id));
  const duzenli = gorunen.some((s) => durum.genislik[s.id] !== undefined);
  return (
    <div className="tablo-kap">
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
                <th key={s.id} scope="col" className={s.sag ? "sag" : undefined} aria-labelledby={`${kimlik}${s.id}`}>
                  <span id={`${kimlik}${s.id}`}>{s.baslik}</span>
                  <span
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`${s.baslik} sütun genişliği`}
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
          <tbody ref={govde} onKeyDown={sanal.etkin ? sanal.tus : undefined}>
            {sanal.etkin ? <tr aria-hidden="true" data-bosluk="" className="tablo-bosluk" style={{ height: sanal.ust }}><td colSpan={gorunen.length} /></tr> : null}
            {(sanal.etkin ? satirlar.slice(sanal.bas, sanal.son) : satirlar).map((r) => (
              <tr key={anahtar(r)}>
                {gorunen.map((s) => (s.satirBasi ? <th key={s.id} scope="row" className={s.sag ? "sag" : undefined}>{s.hucre(r)}</th> : <td key={s.id} className={s.sag ? "sag" : undefined}>{s.hucre(r)}</td>))}
              </tr>
            ))}
            {sanal.etkin ? <tr aria-hidden="true" data-bosluk="" className="tablo-bosluk" style={{ height: sanal.alt }}><td colSpan={gorunen.length} /></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
