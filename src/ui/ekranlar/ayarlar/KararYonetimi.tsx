import { useMemo, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { ictihatAktarici, OFIS_KAYNAGI, type IctihatPlug } from "../../../servis/ictihat";
import { Pencere, PencereAlt } from "../../ds";
import { useOturumOpsiyonel } from "../../kancalar";
import { IctihatArama, useKaynaklar, type KararBilgisi } from "../hukuk/IctihatArama";
import { KararDuzelt } from "../hukuk/KararDuzelt";
import { YonetimSatiri } from "./YonetimSatiri";

/**
 * Ayarlar › Asistan ve İçtihat › "İçtihat kararları": the yönetici finds a decision (by esas / karar no or künye) and corrects it
 * ("Düzelt") or takes it out of the search ("Aramadan çıkar"). Nothing is deleted: the old record stays. The İçtihat page
 * itself keeps only the reading actions.
 */
export function KararYonetimi({ plug: verilen }: { plug?: IctihatPlug }) {
  const oturum = useOturumOpsiyonel();
  const ofis = !verilen && oturum?.kimlikli === true;
  const plug = useMemo(() => verilen ?? (ofis ? ictihatAktarici((u, i) => fetch(u, i)) : null), [verilen, ofis]);
  const { kaynaklar, hata, yenile } = useKaynaklar(plug);
  const [acik, setAcik] = useState(false);
  const [bilgi, setBilgi] = useState("");
  const [duzeltilen, setDuzeltilen] = useState<KararBilgisi | null>(null);
  if (!plug) return null;
  const eylemler = (k: KararBilgisi) =>
    k.kaynak === OFIS_KAYNAGI ? (
      <>
        <button type="button" className="btn ghost sm" onClick={() => setDuzeltilen(k)}>Düzelt</button>
        <button type="button" className="btn ghost sm" onClick={() => void plug.arsivle(k.kimlik).then((r) => setBilgi(r.ok ? "Karar aramadan çıkarıldı. Kayıt silinmedi." : hataMetni(r.kod, r.p ?? {})))}>Aramadan çıkar</button>
      </>
    ) : null;
  return (
    <YonetimSatiri
      baslik="İçtihat kararları"
      ipucu="Ofisin eklediği bir kararı esas, karar no ya da künyesiyle bulur, düzeltir ya da aramadan çıkarırsınız. Hiçbir kayıt silinmez."
      durum="Karar bul, düzelt ya da aramadan çıkar"
      acik={acik}
      onAc={() => setAcik(true)}
    >
      <Pencere baslik="İçtihat kararları" boyut="XL" onKapat={() => { setAcik(false); setDuzeltilen(null); }} alt={<PencereAlt onVazgec={() => { setAcik(false); setDuzeltilen(null); }} vazgec="Kapat" />}>
        {bilgi ? <p className="small" role="status">{bilgi}</p> : null}
        <IctihatArama plug={plug} kaynaklar={kaynaklar} hata={hata} eylemler={eylemler} />
        {duzeltilen ? <KararDuzelt plug={plug} kimlik={duzeltilen.kimlik} kunye={duzeltilen.kunye} metin={duzeltilen.metin} onKapat={() => setDuzeltilen(null)} onDuzeltildi={(ad) => { duzeltilen.kapat(); setBilgi(`Karar düzeltildi: ${ad}. Eski kayıt aramadan çıkarıldı, silinmedi.`); void yenile(); }} /> : null}
      </Pencere>
    </YonetimSatiri>
  );
}
