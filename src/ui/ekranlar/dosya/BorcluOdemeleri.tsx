import { useMemo, useState } from "react";
import { borcluOdemeleri } from "../../../alan/dosya/sorguBorcluOdemesi";
import { kurusMetni } from "../mali/maliDurum";
import { alindi } from "../../../oturum/kayitSonucu";
import { ofisFotografi } from "../../../oturum/ortak";
import { BolumBos, ListeKarti, ListeSatiri, tarihMetni } from "../../ds";
import { useKomut, useOturum, useSorgu } from "../../kancalar";
import { evreAdi } from "../../../alan/dosya/sorguBorcluOdemesi";
import { BorcluOdemesiFormu } from "./BorcluOdemesiFormu";

/**
 * The debtor's payments of an icra file (20-UB-07): on the file's Mali tab, apart from the office's own money, which they never
 * join. Added from here or from the file's + menu; one can be taken off the file (its row is kept in the removed list).
 */
export function BorcluOdemeleri({ dosya, simdi, yaz = true, acik, onAc, onKapat }: { dosya: string; simdi?: Date; yaz?: boolean; acik: boolean; onAc: () => void; onKapat: () => void }) {
  const o = useOturum();
  const komut = useKomut();
  const foto = useSorgu(ofisFotografi);
  const liste = useMemo(() => (foto ? borcluOdemeleri(foto, dosya) : []), [foto, dosya]);
  const [sorulan, setSorulan] = useState<string | null>(null);
  const yazabilir = yaz && o.magaza !== null && o.profil !== null;
  return (
    <section className="dy-borclu" aria-label="Borçlu ödemeleri">
      <div className="dy-borclu-ust">
        <h3 className="lk-t">Borçlu ödemeleri</h3>
        <button type="button" className="btn" disabled={!yazabilir} onClick={onAc}>Borçlu ödemesi ekle</button>
      </div>
      {liste.length === 0 ? <BolumBos>Bu dosyada borçlu ödemesi kaydı yok.</BolumBos> : (
        <ListeKarti etiket="Borçlu ödemeleri listesi">
          {liste.map((p) => (
            <ListeSatiri
              key={p.kayitNo}
              ton="tas"
              sinif="ls-serit-yok"
              baslik={`${kurusMetni(p.tutar)} TL`}
              alt={[tarihMetni(p.gun), evreAdi(p.evre), p.yer === "haricen" ? "Haricen ödendi" : "İcra dairesine ödendi", p.not].filter(Boolean).join(" · ")}
              eylemler={sorulan === p.kayitNo ? (
                <>
                  <span className="small">Kaldırılsın mı?</span>
                  <button type="button" className="btn sm ghost danger" disabled={komut.calisiyor} onClick={() => void komut.calistir("borcluOdemesiKaldir", { not: p.kayitNo }).then((y) => { if (alindi(y)) setSorulan(null); })}>Ödemeyi kaldır</button>
                  <button type="button" className="btn sm ghost" onClick={() => setSorulan(null)}>Vazgeç</button>
                </>
              ) : yazabilir ? <button type="button" className="btn sm ghost" aria-label={`${tarihMetni(p.gun)} ödemesini kaldır`} onClick={() => setSorulan(p.kayitNo)}>Kaldır</button> : undefined}
            />
          ))}
        </ListeKarti>
      )}
      {acik ? <BorcluOdemesiFormu dosya={dosya} {...(simdi ? { simdi } : {})} onKapat={onKapat} /> : null}
    </section>
  );
}
