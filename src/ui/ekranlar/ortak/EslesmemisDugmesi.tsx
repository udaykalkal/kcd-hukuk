import { eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import { Pencere } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";
import { Eslesmemis, tutarMetni, type Tur } from "./Eslesmemis";

const AD: Readonly<Record<Tur, { dugme: string; pencere: string; temiz: string }>> = {
  tahsilat: { dugme: "Eşleşmemiş", pencere: "Eşleşmemiş gelir", temiz: "Bütün satırlar bir müvekkile bağlı." },
  masraf: { dugme: "Eşleşmemiş", pencere: "Eşleşmemiş masraf", temiz: "Bütün satırlar bir müvekkile bağlı." },
  anlasma: { dugme: "Eşleşmemiş", pencere: "Eşleşmemiş anlaşma", temiz: "Bütün satırlar bir müvekkile bağlı." },
  dosya: { dugme: "Müvekkilsiz dosya", pencere: "Müvekkilsiz dosya", temiz: "Bütün dosyalar bir müvekkile bağlı." },
};

/** How many rows of one kind wait for a müvekkil (the number on the button). */
export const useEslesmemisTurSayisi = (tur: Tur): number => useSorgu((m) => eslesmemisListesi(m)?.turler[tur]?.satir ?? 0);

/**
 * The one button for rows that wait for a müvekkil: its label, a count in the warning tone, and a pop-up that holds the
 * Eşleşmemiş list of that one kind. With nothing waiting the button gives way to a quiet line. The page owns `acik`
 * (Mali keeps it in its address, so Back closes the pop-up).
 */
export function EslesmemisDugmesi({ tur, acik, onAcik, ara = "" }: { tur: Tur; acik: boolean; onAcik: (a: boolean) => void; ara?: string }) {
  const o = useOturum();
  const sayi = useEslesmemisTurSayisi(tur);
  const tutar = useSorgu((m) => tutarMetni(eslesmemisListesi(m)?.turler[tur]?.toplam ?? {}));
  const ad = AD[tur];
  return (
    <>
      {sayi > 0 ? (
        <button type="button" className="btn es-dugme" title={`${sayi} satır${tutar !== "" ? ` · ${tutar}` : ""} — müvekkile bağlanmayı bekliyor`} aria-haspopup="dialog" onClick={() => onAcik(true)}>
          {ad.dugme} <span className="chip warn es-sayi">{sayi}</span>
        </button>
      ) : (
        <span className="small muted">{ad.temiz}</span>
      )}
      {acik ? (
        <Pencere baslik={ad.pencere} onKapat={() => onAcik(false)} boyut="genis" sinif="es-pencere">
          <Eslesmemis key={ara} tur={tur} yazabilir={o.profil !== null} ara={ara} />
        </Pencere>
      ) : null}
    </>
  );
}
