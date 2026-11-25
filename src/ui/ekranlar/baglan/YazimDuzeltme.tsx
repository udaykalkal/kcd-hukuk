import { useState } from "react";
import { Kart } from "../../ds";
import { useOturum } from "../../kancalar";
import { useYazim, YazimPenceresi } from "./YazimPenceresi";

const sayi = (n: number): string => n.toLocaleString("tr-TR");

/**
 * Yazım düzeltme (docs/VERITABANI.md §8.2b), the card: what the last check found, and the button that opens the window.
 * The writing rules run over the tables only in the window and only when asked; nothing runs by itself.
 */
export function YazimDuzeltmePaneli() {
  const o = useOturum();
  const d = useYazim();
  const [acik, setAcik] = useState(false);
  if (!o.magaza) return null;
  const t = d.tarama;

  return (
    <Kart
      baslik="Yazım düzeltme"
      aciklama="Adlar, mahkemeler, esas numaraları ve metinler tek biçimde yazılır; önce liste çıkar, yalnız işaretlediğiniz düzeltmeler yazılır."
      durum={t ? `Son denetim: ${sayi(t.duzeltmeler.length)} düzeltme · ${sayi(t.birakilanlar.length)} olduğu gibi bırakılan` : "Henüz denetlenmedi"}
      dugmeler={<button type="button" className="btn" onClick={() => setAcik(true)}>Aç</button>}
    >
      {acik ? <YazimPenceresi d={d} onKapat={() => setAcik(false)} /> : null}
    </Kart>
  );
}
