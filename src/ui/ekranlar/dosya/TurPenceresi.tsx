import { useState } from "react";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { alindi } from "../../../oturum/kayitSonucu";
import { turOnizle } from "../../../oturum/turOnizle";
import { Pencere, PencereAlt } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { TUR_AD } from "./dosyaTur";

const TURLER = Object.keys(TUR_AD) as DosyaTur[];

/** "Türünü değiştir" (publish 1.39): the new kind is chosen and what will move into the note is shown before saving. */
export function TurPenceresi({ no, tur, onKapat }: { no: string; tur: DosyaTur; onKapat: () => void }) {
  const komut = useKomut();
  // nothing is chosen for the lawyer: the window starts on "Seçin" and its button stays dead until a kind is picked (19-UA-07)
  const [yeni, setYeni] = useState<DosyaTur | "">("");
  const o = useOturum();
  const { nota, notYok } = o.magaza && yeni ? turOnizle(o.magaza, no, yeni) : { nota: [], notYok: false };

  async function degistir() {
    if (!yeni) return;
    // the new list has no note field: the carried words are noted on the file first, then the file moves
    const ayri = notYok && nota.length > 0;
    if (ayri && !alindi(await komut.calistir("notEkle", { dosya: no, metin: `Tür değişikliğinden aktarılan: ${nota.map((x) => `${x.ad}: ${x.deger}`).join("; ")}` }))) return;
    if (alindi(await komut.calistir("dosyaTuruDegistir", { dosya: no, tur: yeni, ...(ayri ? { aktarildi: true } : {}) }))) onKapat();
  }
  return (
    <Pencere baslik="Dosyanın türünü değiştir" onKapat={onKapat} boyut="S" disKapatir={false} alt={<PencereAlt onVazgec={onKapat} eylem="Türü değiştir" form="tp-form" devreDisi={!yeni} calisiyor={komut.calisiyor} />}>
      <form
        id="tp-form"
        aria-label="Dosyanın türünü değiştir"
        onSubmit={(e) => {
          e.preventDefault();
          void degistir();
        }}
      >
        <p className="small">Şimdiki tür: <strong>{TUR_AD[tur]}</strong>. Dosya numarası ({no}), duruşmaları, süreleri, görevleri ve notları aynı kalır.</p>
        <label className="small" htmlFor="tp-tur">Yeni tür</label>
        <select id="tp-tur" className="select" value={yeni} onChange={(e) => setYeni(e.target.value as DosyaTur | "")}>
          <option value="">Seçin</option>
          {TURLER.filter((t) => t !== tur).map((t) => <option key={t} value={t}>{TUR_AD[t]}</option>)}
        </select>
        {nota.length > 0 ? (
          <>
            <p className="small">Yeni türde yeri olmayan şu bilgiler dosyanın notuna yazılır (kaybolmaz):</p>
            <ul className="small">{nota.map((x) => <li key={x.ad}>{x.ad}: {x.deger}</li>)}</ul>
          </>
        ) : null}
        <p className="small muted">Geri dönmek için türü yeniden değiştirin; nota yazılan bilgiler alanlarına kendiliğinden dönmez.</p>
      </form>
    </Pencere>
  );
}
