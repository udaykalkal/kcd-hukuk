import { useState, type ReactNode } from "react";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { useSorgu } from "../../kancalar";
import { Pencere } from "../../ds";
import { useKomut } from "../../kancalar";
import { KayitSecici, type Secim } from "../ortak/KayitSecici";

/**
 * "Dosyaya kaydet": the window that asks which dosya, then hands its kayıt no to `kaydet`. The caller says what is
 * written; the window closes only after the program accepted it.
 */
export function DosyayaKaydet({ baslik, bugun, onKapat, kaydet, ek, dugme = "Kaydet" }: {
  baslik: string;
  bugun: string;
  onKapat: () => void;
  kaydet: (dosya: string) => Promise<boolean>;
  /** Extra lines under the chooser (the calendar line of a süre), given the chosen dosya. */
  ek?: (dosya: string) => ReactNode;
  dugme?: string;
}) {
  const komut = useKomut();
  const okuma=izgaraGorunumu(useSorgu(ofisFotografi));
  const [secim, setSecim] = useState<Secim | null>(() => {
    const no = new URLSearchParams(location.hash.split("?")[1]).get("dosya");
    return no && dosyaBul(okuma,no) ? {tur:"dosya",no} : null;
  });
  return (
    <Pencere baslik={baslik} onKapat={onKapat} disKapatir={false} boyut="M">
      <form
        aria-label={baslik}
        onSubmit={(e) => {
          e.preventDefault();
          if (!secim) return;
          void kaydet(secim.no).then((tamam) => {
            if (tamam) onKapat();
          });
        }}
      >
        <KayitSecici dosya muvekkil={false} deger={secim} onSec={setSecim} bugun={bugun} etiket="Hangi dosya?" />
        {secim && ek ? ek(secim.no) : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={!secim || komut.calisiyor}>{dugme}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

/** "Dosyayı değiştir" on a calculator: the same searchable file picker, in a small window; choosing a file changes nothing else on the page. */
export function DosyaDegistir({ bugun, onKapat, onSec }: { bugun: string; onKapat: () => void; onSec: (dosyaNo: string) => void }) {
  const [secim, setSecim] = useState<Secim | null>(null);
  return (
    <Pencere baslik="Dosyayı değiştir" onKapat={onKapat} boyut="S">
      <form
        aria-label="Dosyayı değiştir"
        onSubmit={(e) => {
          e.preventDefault();
          if (secim) onSec(secim.no);
        }}
      >
        <KayitSecici dosya muvekkil={false} deger={secim} onSec={setSecim} bugun={bugun} etiket="Hangi dosya?" />
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={!secim}>Dosyayı değiştir</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
