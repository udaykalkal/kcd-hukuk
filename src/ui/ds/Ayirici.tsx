import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { durumOku, durumYaz, etkinBoy, ilkDurum, klavyeSonucu, surukleSonucu, type BolmeAyari, type BolmeDurumu } from "../../cekirdek/boyut";

const ANAHTAR = "kcd2:boyut:";

function oku(ad: string, a: BolmeAyari): BolmeDurumu {
  try {
    return durumOku(localStorage.getItem(ANAHTAR + ad), a);
  } catch {
    return ilkDurum(a);
  }
}

export interface Bolme {
  ayar: BolmeAyari;
  durum: BolmeDurumu;
  /** the size the panel takes now (the strip size while collapsed) */
  etkin: number;
  kapali: boolean;
  koy: (d: BolmeDurumu) => void;
  /** open if collapsed, collapse if open */
  degistir: () => void;
  sifirla: () => void;
}

/** The size of one split, remembered on this device under `kcd2:boyut:<ad>` (a view preference, never office data). */
export function useBolme(ad: string, ayar: BolmeAyari): Bolme {
  const [durum, setDurum] = useState<BolmeDurumu>(() => oku(ad, ayar));
  const yedek = useRef(durum);
  const koy = useCallback(
    (d: BolmeDurumu) => {
      yedek.current = d;
      setDurum(d);
      try {
        localStorage.setItem(ANAHTAR + ad, durumYaz(d));
      } catch { /* a full or closed store only loses the remembered size */ }
    },
    [ad],
  );
  return {
    ayar,
    durum,
    etkin: etkinBoy(durum, ayar),
    kapali: durum.kapali,
    koy,
    degistir: () => koy({ deger: yedek.current.deger, kapali: !yedek.current.kapali }),
    sifirla: () => koy(ilkDurum(ayar)),
  };
}

/**
 * The one draggable divider. Mouse, touch and keyboard (arrows 16 px, Home/End to the ends, Enter collapses); a double
 * click goes back to the default. `yon` is the side the resized panel sits on: "sol" = left of the divider.
 * `birimPx` says how many px one unit is (default 1; for a percent split pass container width / 100).
 */
export function Ayirici({ bolme, etiket, yon = "sol", birimPx }: { bolme: Bolme; etiket: string; yon?: "sol" | "sag"; birimPx?: () => number }) {
  const [surukleniyor, setSurukleniyor] = useState(false);
  const { ayar, durum } = bolme;
  const birim = () => Math.max(birimPx?.() ?? 1, 0.0001);
  const alt = ayar.seritBoy ?? ayar.min;

  function bas(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== undefined && e.button > 0) return;
    const kutu = e.currentTarget;
    kutu.setPointerCapture?.(e.pointerId);
    const x0 = e.clientX;
    const d0 = durum;
    const b = birim();
    setSurukleniyor(true);
    document.body.classList.add("resizing");
    const git = (o: globalThis.PointerEvent) => bolme.koy(surukleSonucu(d0, o.clientX - x0, yon, b, ayar));
    const birak = () => {
      setSurukleniyor(false);
      document.body.classList.remove("resizing");
      kutu.removeEventListener("pointermove", git);
      kutu.removeEventListener("pointerup", birak);
      kutu.removeEventListener("pointercancel", birak);
    };
    kutu.addEventListener("pointermove", git);
    kutu.addEventListener("pointerup", birak);
    kutu.addEventListener("pointercancel", birak);
  }

  function tus(e: KeyboardEvent<HTMLDivElement>) {
    const s = klavyeSonucu(durum, e.key, yon, birim(), ayar);
    if (!s) return;
    e.preventDefault();
    bolme.koy(s);
  }

  const simdi = Math.round(bolme.kapali ? alt : durum.deger);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={etiket}
      aria-valuenow={simdi}
      aria-valuemin={Math.round(alt)}
      aria-valuemax={Math.round(ayar.max)}
      aria-valuetext={bolme.kapali ? "Daraltıldı" : undefined}
      tabIndex={0}
      className={surukleniyor ? "splitter drag" : "splitter"}
      title="Sürükleyin · çift tıklayınca varsayılan boyut"
      onPointerDown={bas}
      onKeyDown={tus}
      onDoubleClick={bolme.sifirla}
    />
  );
}
