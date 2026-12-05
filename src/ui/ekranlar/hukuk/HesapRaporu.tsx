import { bugun } from "../../../cekirdek/tarih";
import { useOturum } from "../../kancalar";
import { taslakMetinden } from "../belge/taslakDurum";
import { DosyayaKaydet } from "./DosyayaKaydet";

/** The window of the report: asks which dosya and opens the draft there (the calculator's own button opens it). */
export function HesapRaporuPenceresi({ baslik, metin, simdi, onKapat }: { baslik: string; metin: string; simdi: Date; onKapat: () => void }) {
  const o = useOturum();
  return (
    <DosyayaKaydet
      baslik="Hesap raporunun dosyası"
      dugme="Taslak raporu aç"
      bugun={bugun(simdi)}
      onKapat={onKapat}
      kaydet={async (dosya) => {
        if (!o.profil) return false;
        const t = taslakMetinden(baslik + " · Hesap raporu", metin, simdi.toISOString(), o.profil.kisa, dosya);
        location.hash = "#belgeler?b=" + encodeURIComponent(t.id);
        return true;
      }}
    />
  );
}
