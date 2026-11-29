import { KisiAvatar } from "../../app/KisiAvatar";
import { useState } from "react";
import { durusmaBasligi, sonucsuzMetni, taraflarMetni, type SonucsuzDurusma, type SonucsuzSonuc } from "../../../alan/takvim/sorgular";
import { Pencere, SayfaliListe } from "../../ds";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";
import { ListeKarti, ListeSatiri } from "../../ds";

/** "24 Kas 10:00 · Ank. 5. İş · D-0001": the day, hour, short court and dosya number; the year only for another year than this one. */
const baslikMetni = (x: SonucsuzDurusma, buYil: string): string => durusmaBasligi({ gun: x.gun, saat: x.saat, mahkeme: x.mahkeme, dosyaNo: x.dosyaNo }, buYil);

/** One line under the header: how many hearings still wait for their result, and "Göster". */
export function SonucsuzBildirimi({ sonuc, onGoster }: { sonuc: SonucsuzSonuc; onGoster: () => void }) {
  const n = sonuc.yeni.length;
  if (n === 0 && sonuc.eski.length === 0) return null;
  const sayi = n || sonuc.eski.length;
  const ad = (n ? "" : "Bir yıldan eski ") + sayi.toLocaleString("tr-TR") + " duruşmanın sonucu bekleniyor";
  return (
    <span role="status" aria-label="Sonuç bekleyen duruşmalar" className="tkv-bekleme">
      <span className="sr-only">{ad}</span>
      <button type="button" className="btn sm tkv-bekleyen" title={ad} aria-label={ad + " · Göster"} onClick={onGoster}>
        <span aria-hidden="true" className="tkv-uyari">!</span>{n ? "Sonuç bekleyen" : "Bir yıldan eski"} · {sayi}
      </button>
    </span>
  );
}

/** The list behind the notice: search, 20 a page, newest first, each line with the button that opens the result form. */
export function SonucsuzPenceresi({ sonuc, yazabilir, buYil, onSonuc, onKapat }: { sonuc: SonucsuzSonuc; yazabilir: boolean; buYil: string; onSonuc: (kayitNo: string) => void; onKapat: () => void }) {
  const [eskiDahil, setEskiDahil] = useState(sonuc.yeni.length === 0);
  const liste = eskiDahil ? [...sonuc.yeni, ...sonuc.eski] : sonuc.yeni;
  return (
    <Pencere baslik="Sonuç bekleyen duruşmalar" boyut="L" onKapat={onKapat}>
      {sonuc.eski.length > 0 ? (
        <p className="small">
          Bir yıldan eski: {sonuc.eski.length.toLocaleString("tr-TR")}{" "}
          <button type="button" className="btn link" aria-pressed={eskiDahil} onClick={() => setEskiDahil((a) => !a)}>{eskiDahil ? "Listeden çıkar" : "Listeye ekle"}</button>
        </p>
      ) : null}
      <SayfaliListe<SonucsuzDurusma>
        etiket="Sonuç bekleyen duruşmalar"
        ogeler={liste}
        metin={sonucsuzMetni}
        sayfaBoyu={20}
        bos="Sonuç bekleyen duruşma yok."
        satirlar={(sayfa) => (
          <ListeKarti etiket="Sonuç bekleyen duruşmalar">
            {sayfa.map((x) => (
              <ListeSatiri
                key={x.kayitNo}
                ton="durusma"
                baslik={baslikMetni(x, buYil)}
                alt={[taraflarMetni(x), x.esas].filter((y) => y !== "").join(" · ")}
                sag={x.sorumlu ? <KisiAvatar kisi={x.sorumlu} boyut="sm" /> : null}
                eylemler={<button type="button" className="btn sm" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_YOK_NEDENI} aria-label={`Sonucu gir: ${baslikMetni(x, buYil)}`} onClick={() => onSonuc(x.kayitNo)}>Sonucu gir</button>}
              />
            ))}
          </ListeKarti>
        )}
      />
    </Pencere>
  );
}
