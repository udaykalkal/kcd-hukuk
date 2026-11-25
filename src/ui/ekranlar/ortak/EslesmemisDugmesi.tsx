import { eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import { Pencere } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";
import { useEslesmemisCalisma } from "./eslesmemisCalisma";
import { Eslesmemis, tutarMetni, useOtomatikSayisi, type Tur } from "./Eslesmemis";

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
export function EslesmemisDugmesi({ tur, acik, onAcik, ara = "", otomatik = false, donem }: { tur: Tur; acik: boolean; onAcik: (a: boolean, otomatik?: boolean) => void; ara?: string; otomatik?: boolean; /** The rows of the period the page shows and its name ("bu yıl"); the pop-up lists them all, so with none in the period the button says "tüm yıllar". */ donem?: { adet: number; ad: string } }) {
  const o = useOturum();
  const sayi = useEslesmemisTurSayisi(tur);
  const oto = useOtomatikSayisi(tur);
  const tutar = useSorgu((m) => tutarMetni(eslesmemisListesi(m)?.turler[tur]?.toplam ?? {}));
  const ad = AD[tur];
  const { calisan } = useEslesmemisCalisma();
  return (
    <>
      {sayi > 0 ? (
        <button type="button" className="btn es-dugme" title={`${sayi} satır${tutar !== "" ? ` · ${tutar}` : ""} (tüm yıllar) — müvekkile bağlanmayı bekliyor`} aria-haspopup="dialog" onClick={() => onAcik(true)}>
          {ad.dugme} <span className="chip warn es-sayi">{donem && donem.adet > 0 ? donem.adet : sayi}</span>
          {donem ? <span className="small muted">{donem.adet > 0 ? donem.ad : "tüm yıllar"}</span> : null}
        </button>
      ) : (
        <span className="small muted es-temiz">{ad.temiz}</span>
      )}
      {calisan && !acik ? <span className="small muted" role="status">Bağlanıyor · {calisan.yapilan} / {calisan.toplam}</span> : null}
      {sayi === 0 && oto > 0 ? <button type="button" className="btn ghost sm" aria-haspopup="dialog" onClick={() => onAcik(true, true)}>{oto} satır otomatik bağlandı · gözden geçir</button> : null}
      {acik ? (
        <Pencere baslik={ad.pencere} onKapat={() => onAcik(false)} boyut="genis" sinif="es-pencere">
          <Eslesmemis key={`${ara}|${otomatik}`} tur={tur} yazabilir={o.profil !== null} ara={ara} otomatikAc={otomatik} />
        </Pencere>
      ) : null}
    </>
  );
}
