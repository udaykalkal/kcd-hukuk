import { useState } from "react";
import { sonucsuzMetni, type SonucsuzDurusma, type SonucsuzSonuc } from "../../../alan/takvim/sorgular";
import { Pencere, SayfaliListe } from "../../ds";

const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** One line under the header: how many hearings still wait for their result, and "Göster". */
export function SonucsuzBildirimi({ sonuc, onGoster }: { sonuc: SonucsuzSonuc; onGoster: () => void }) {
  const n = sonuc.yeni.length;
  if (n === 0 && sonuc.eski.length === 0) return null;
  return (
    <div className="tkv-bildirim" role="status" aria-label="Sonucu girilmemiş duruşmalar">
      <span className="tkv-uyari" aria-hidden="true">!</span>
      <span>{n > 0 ? `${n.toLocaleString("tr-TR")} duruşmanın sonucu girilmemiş` : `Bir yıldan eski ${sonuc.eski.length.toLocaleString("tr-TR")} duruşmanın sonucu girilmemiş`}</span>
      <span aria-hidden="true">·</span>
      <button type="button" className="btn link" onClick={onGoster}>Göster</button>
    </div>
  );
}

/** The list behind the notice: search, 20 a page, newest first, each line with the button that opens the result form. */
export function SonucsuzPenceresi({ sonuc, yazabilir, onSonuc, onKapat }: { sonuc: SonucsuzSonuc; yazabilir: boolean; onSonuc: (kayitNo: string) => void; onKapat: () => void }) {
  const [eskiDahil, setEskiDahil] = useState(sonuc.yeni.length === 0);
  const liste = eskiDahil ? [...sonuc.yeni, ...sonuc.eski] : sonuc.yeni;
  return (
    <Pencere baslik="Sonucu girilmemiş duruşmalar" boyut="genis" onKapat={onKapat}>
      {sonuc.eski.length > 0 ? (
        <p className="small">
          Bir yıldan eski: {sonuc.eski.length.toLocaleString("tr-TR")}{" "}
          <button type="button" className="btn link" aria-pressed={eskiDahil} onClick={() => setEskiDahil((a) => !a)}>{eskiDahil ? "Listeden çıkar" : "Listeye ekle"}</button>
        </p>
      ) : null}
      <SayfaliListe<SonucsuzDurusma>
        etiket="Sonucu girilmemiş duruşmalar"
        ogeler={liste}
        metin={sonucsuzMetni}
        sayfaBoyu={20}
        bos="Sonucu girilmemiş duruşma yok."
        satirlar={(sayfa) => (
          <ul className="rows tkv-sonucsuz">
            {sayfa.map((x) => (
              <li key={x.kayitNo} className="row">
                <span className="when num">{trGun(x.gun)}{x.saat ? ` ${x.saat}` : ""}</span>
                <span className="main">
                  <span className="t">{x.baslik}</span>
                  <span className="s">{[x.esas, [x.dosyaNo, x.muvekkil].filter((y) => y !== "").join(" · ")].filter((y) => y !== "").join(" · ")}</span>
                </span>
                <span className="small muted tkv-sorumlu">{x.sorumlu}</span>
                <button type="button" className="btn sm" disabled={!yazabilir} title={yazabilir ? undefined : "Önce tablolara bağlanın ve kim olduğunuzu seçin."} aria-label={`Sonucu gir: ${x.baslik} ${trGun(x.gun)}`} onClick={() => onSonuc(x.kayitNo)}>Sonucu gir</button>
              </li>
            ))}
          </ul>
        )}
      />
    </Pencere>
  );
}
