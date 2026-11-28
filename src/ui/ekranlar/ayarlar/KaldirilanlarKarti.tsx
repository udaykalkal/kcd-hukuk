import { useMemo } from "react";
import { kaldirilanlar } from "../../../oturum/kaldirilan";
import { ListeKarti, ListeSatiri } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";

/** "Kaldırılan kayıtlar" (publish 1.23): files and clients taken out by mistake, each with who, when and why. */
export function KaldirilanlarKarti() {
  const o = useOturum();
  const komut = useKomut();
  const liste = useMemo(() => (o.magaza ? kaldirilanlar(o.magaza) : []), [o.magaza]);
  if (liste.length === 0) return null;
  return (
    <ListeKarti baslik="Kaldırılan kayıtlar" etiket="Kaldırılan kayıtlar">
      {liste.map((x) => (
        <ListeSatiri
          key={x.no}
          ton="tas"
          baslik={`${x.no} · ${x.ad || (x.tur === "dosya" ? "Dosya" : "Müvekkil")}`}
          alt={[x.tarih, x.kim, x.neden].filter(Boolean).join(" · ")}
          eylemler={<button type="button" className="btn sm" disabled={komut.calisiyor} aria-label={`Geri getir: ${x.no}`} onClick={() => void komut.calistir("kayitGeriYukle", { tur: x.tur, kayitNo: x.no })}>Geri getir</button>}
        />
      ))}
    </ListeKarti>
  );
}
