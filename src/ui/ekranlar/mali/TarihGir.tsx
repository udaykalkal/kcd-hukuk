import { useState } from "react";
import { useKomut } from "../../kancalar";

/** The missing date of one money record, typed where the record is listed (publish 2.8). */
export function TarihGir({ tur, kayitNo, ad }: { tur: "Tahsilat" | "Masraf" | "Avans" | "Taksit"; kayitNo: string; ad: string }) {
  const komut = useKomut();
  const [tarih, setTarih] = useState("");
  if (tur === "Taksit") return null;
  return (
    <div className="mr-sira">
      <input type="date" className="input mali-tarih" aria-label={`Tarih: ${ad}`} value={tarih} onChange={(e) => setTarih(e.target.value)} />
      <button
        type="button"
        className="btn sm"
        aria-label={`Tarihi kaydet: ${ad}`}
        disabled={komut.calisiyor || tarih === ""}
        onClick={() => void komut.calistir(tur === "Tahsilat" ? "tahsilatDuzenle" : "masrafDuzenle", { kayitNo, alanlar: { tarih } })}
      >
        Kaydet
      </button>
    </div>
  );
}
