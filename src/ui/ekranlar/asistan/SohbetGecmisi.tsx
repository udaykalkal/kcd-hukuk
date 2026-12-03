import { useSyncExternalStore } from "react";
import { dosyaGecmisi, dosyaSohbetiniSec, sohbetDinle, type GecmisSatiri } from "../belge/sohbetDurum";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";

const kisalt = (s: string, n = 56): string => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const tarihSaat = (a: number): string => {
  const d = new Date(a);
  return `${d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" })} ${d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`;
};

/**
 * "Geçmiş" in the header of the file's Asistan panel: a clock icon button that lists this file's earlier conversations (a running
 * one first, then newest first), each with its date and first line; one tap reopens it. Opening a file always starts a fresh,
 * empty conversation; nothing earlier is deleted. Drawn only when there is something to list.
 */
export function SohbetGecmisi({ kayitNo }: { kayitNo: string }) {
  const imza = useSyncExternalStore(sohbetDinle, () => dosyaGecmisi(kayitNo).map((s) => `${s.anahtar}:${s.calisiyor ? 1 : 0}:${s.son}`).join("|"), () => "");
  if (imza === "") return null;
  const liste: GecmisSatiri[] = dosyaGecmisi(kayitNo);
  return (
    <AcilirMenu etiket="Geçmiş" ad="Geçmiş" baslik="Geçmiş" ikon="saat" sinif="btn ghost icon gecmis-dugme">
      {(kapat) => (
        <div className="gecmis-liste">
          {liste.map((s) => (
            <MenuOgesi key={s.anahtar} ikon="saat" onClick={() => { kapat(); dosyaSohbetiniSec(kayitNo, s.anahtar); }}>
              <span className="gecmis-ilk">{kisalt(s.ilkSoru)}</span>
              <span className="gecmis-tarih">{s.calisiyor ? "Sürüyor · " : ""}{tarihSaat(s.son)}</span>
            </MenuOgesi>
          ))}
        </div>
      )}
    </AcilirMenu>
  );
}
