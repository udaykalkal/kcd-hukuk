import { Ikon } from "../../app/Ikon";
import { dosyaYeniKonusma } from "../belge/sohbetDurum";

/** "Yeni konuşma" (a pencil icon) in the header of a file's Asistan panel: the file's conversation is kept under "Geçmiş" and an empty one starts at once. */
export function YeniKonusmaDugmesi({ kayitNo }: { kayitNo: string }) {
  return (
    <button type="button" className="btn ghost icon yeni-konusma-dugme" aria-label="Yeni konuşma" title="Yeni konuşma" onClick={() => dosyaYeniKonusma(kayitNo)}>
      <Ikon ad="yeniKonusma" />
    </button>
  );
}
