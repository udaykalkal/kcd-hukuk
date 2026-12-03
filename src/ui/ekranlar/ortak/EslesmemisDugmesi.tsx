import { kayitAdedi } from "./kayitAdedi";
import { useMemo } from "react";
import { eslesmemisListesi } from "../../../oturum/eslesmemisVeri";
import { eslesmemisSatiriYeniMi, eslesmemisSayilari, temizBaslangic } from "../../../oturum/temizBaslangic";
import { Pencere } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";
import { useEslesmemisCalisma } from "./eslesmemisCalisma";
import { Eslesmemis, tutarMetni, type Tur } from "./Eslesmemis";

const AD: Readonly<Record<Tur, { dugme: string; pencere: string }>> = {
  tahsilat: { dugme: "Eşleşmemiş", pencere: "Eşleşmemiş gelir" },
  masraf: { dugme: "Eşleşmemiş", pencere: "Eşleşmemiş masraf" },
  anlasma: { dugme: "Eşleşmemiş", pencere: "Eşleşmemiş anlaşma" },
  dosya: { dugme: "Müvekkilsiz dosya", pencere: "Müvekkilsiz dosya" },
};

/** How many NEW rows of one kind (dated on or after the office's clean start date) wait for a müvekkil; for a call site whose kind never changes. */
export const useEslesmemisTurSayisi = (tur: Tur): number => useSorgu((m) => eslesmemisSayilari(eslesmemisListesi(m), tur, temizBaslangic(m)).yeni, [tur]);

/**
 * The one button for rows that wait for a müvekkil: its label, a count in the warning tone, and a pop-up that holds the
 * Eşleşmemiş list of that one kind. With nothing waiting nothing is drawn. The page owns `acik`
 * (Mali keeps it in its address, so Back closes the pop-up).
 */
export function EslesmemisDugmesi({ tur, acik, onAcik, ara = "", otomatik = false, donem }: { tur: Tur; acik: boolean; onAcik: (a: boolean, otomatik?: boolean) => void; ara?: string; otomatik?: boolean; /** The period the page shows ("bu yıl" with its first and last month): the button counts this kind's rows of the period, from the same list the pop-up shows; with none in the period it says "tüm yıllar". */ donem?: { ad: string; bas?: string; bit?: string } }) {
  const o = useOturum();
  // the kind changes with the tab while this button stays mounted: the figures are read again for the kind of the moment
  const { magaza } = o;
  const l = useMemo(() => eslesmemisListesi(magaza), [magaza]);
  // only rows dated on or after the clean start date are nagged about; the older ones stay in the pop-up, behind a quiet button
  const baslangic = temizBaslangic(magaza);
  const { toplam, yeni: sayi } = eslesmemisSayilari(l, tur, baslangic);
  const eski = toplam - sayi;
  const oto = l?.otomatik[tur]?.satir ?? 0;
  const tutar = tutarMetni(l?.turler[tur]?.toplam ?? {});
  const bas = donem?.bas?.slice(0, 7) ?? "";
  const bit = donem?.bit?.slice(0, 7) ?? "9999-99";
  const donemde = donem ? (l?.turler[tur]?.gruplar ?? []).reduce((n, g) => n + g.satirlar.filter((r) => r.donem !== undefined && r.donem >= bas && r.donem <= bit && eslesmemisSatiriYeniMi(r, baslangic)).length, 0) : 0;
  const ad = AD[tur];
  const { calisan } = useEslesmemisCalisma();
  return (
    <>
      {sayi > 0 ? (
        <button type="button" className="btn es-dugme" title={`${kayitAdedi(toplam, tur)}${tutar !== "" ? ` · ${tutar}` : ""} (tüm yıllar) — müvekkile bağlanmayı bekliyor`} aria-haspopup="dialog" onClick={() => onAcik(true)}>
          {ad.dugme} <span className="chip warn es-sayi">{donem && donemde > 0 ? donemde : sayi}</span>
          {donem ? <span className="small muted">{donemde > 0 ? donem.ad : "tüm yıllar"}</span> : null}
        </button>
      ) : null}
      {calisan && !acik ? <span className="small muted" role="status">Bağlanıyor · {calisan.yapilan} / {calisan.toplam}</span> : null}
      {sayi === 0 && eski > 0 ? <button type="button" className="btn ghost sm" aria-haspopup="dialog" onClick={() => onAcik(true)}>Eski kayıtlar · {eski}</button> : null}
      {sayi === 0 && oto > 0 ? <button type="button" className="btn ghost sm" aria-haspopup="dialog" onClick={() => onAcik(true, true)}>{kayitAdedi(oto, tur)} otomatik bağlandı · gözden geçir</button> : null}
      {acik ? (
        <Pencere baslik={ad.pencere} onKapat={() => onAcik(false)} boyut="XL" sinif="es-pencere">
          <Eslesmemis key={`${ara}|${otomatik}`} tur={tur} yazabilir={o.profil !== null} ara={ara} otomatikAc={otomatik} eskiAc={sayi === 0} />
        </Pencere>
      ) : null}
    </>
  );
}
