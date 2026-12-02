import { useState } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { Dugme, SayfaBasligi, Sekmeler } from "../../ds";
import { AsilKopyaPenceresi } from "./AsilKopyaPenceresi";
import { BelgeListesi } from "./BelgeListesi";
import { SablonSayfasi } from "./SablonListesi";

/** Belgeler (`belgeler.png`): the page head with its one action, the two sections as underlined tabs, then the table or the templates. */
export function BelgelerSayfasi({ simdi }: { simdi: Date }) {
  const [sekme, setSekme] = useState<"Belgeler" | "Şablonlar">("Belgeler");
  const [kopya, setKopya] = useState(false);
  return (
    <div className="page dl2">
      <SayfaBasligi baslik="Belgeler" eylemler={<Dugme onClick={() => setKopya(true)}>Asıl belgeden kopya</Dugme>} />
      <Sekmeler etiket="Belgeler sekmeleri" sekmeler={[{ id: "Belgeler", ad: "Belgeler" }, { id: "Şablonlar", ad: "Şablonlar" }]} secili={sekme} onSec={(id) => setSekme(id as "Belgeler" | "Şablonlar")} />
      {kopya ? <AsilKopyaPenceresi onKapat={() => setKopya(false)} /> : null}
      {sekme === "Belgeler" ? <BelgeListesi bugun={bugun(simdi)} /> : <SablonSayfasi />}
    </div>
  );
}
