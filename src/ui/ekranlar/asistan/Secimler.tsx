import { BelgeSecici, type SeciliBelge } from "../belge/BelgeSecici";
import { IctihatPenceresi } from "../hukuk/IctihatArama";
import type { IctihatPlug } from "../../../servis/ictihat";

/** The two windows the + menu opens: the document picker and the case-law search ("Sohbete ekle" adds a decision as a source). */
export function Secimler({ belgeSecici, belgeler, onBelgeler, onBelgeKapat, ictihat, onIctihatKapat, onKarar }: {
  belgeSecici: boolean;
  belgeler: readonly SeciliBelge[];
  onBelgeler: (y: SeciliBelge[]) => void;
  onBelgeKapat: () => void;
  ictihat: IctihatPlug | null;
  onIctihatKapat: () => void;
  onKarar: (k: { ad: string; metin: string }) => void;
}) {
  return (
    <>
      {belgeSecici ? <BelgeSecici baslik="Okunacak belgeler" secili={belgeler} onDegis={onBelgeler} onKapat={onBelgeKapat} /> : null}
      {ictihat ? <IctihatPenceresi plug={ictihat} onKapat={onIctihatKapat} eylemler={(k) => <button type="button" className="btn sm primary" onClick={() => { onKarar({ ad: k.ad, metin: k.metin }); onIctihatKapat(); }}>Sohbete ekle</button>} /> : null}
    </>
  );
}
