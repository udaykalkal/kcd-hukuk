import { useState } from "react";
import { dosyaBul, muvekkilBul } from "../../../alan/dosya/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { ofisIzgara } from "../../../oturum/ortak";
import { dosyaKlasoruAc, klasorBasligi, muvekkilKlasoruAc } from "../../../servis/kayitKlasoru";
import { useOturum, useSorgu } from "../../kancalar";

const ilkBuro = (v: string | undefined): string => (v ?? "").split(/[;,]/)[0]?.trim() ?? "";

/**
 * "Klasörü şimdi aç": for a dosya (or a müvekkil) that has no Drive folder yet. It opens the folder the same way the
 * "new" forms do, writes the link into the record, and the page then shows the folder. Only offered when the session
 * reaches the office's documents and a person is chosen.
 */
export function KlasoruSimdiAc({ dosya, muvekkil }: { dosya?: string; muvekkil?: string }) {
  const o = useOturum();
  const okuma = useSorgu(ofisIzgara);
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState("");
  if (!o.belgeli || o.magaza === null || o.profil === null) return null;

  async function ac() {
    setCalisiyor(true);
    setHata("");
    try {
      if (dosya) {
        const b = dosyaBul(okuma, dosya);
        if (!b) return;
        const mNo = (b.satir.muvekkilNo ?? "").split(/[\s;,]+/)[0] ?? "";
        const kisi = muvekkilBul(okuma, mNo);
        const s = await dosyaKlasoruAc(o.islem, { dosyaNo: dosya, baslik: klasorBasligi({ konu: b.satir.konu, mahkeme: b.satir.merci, esas: b.satir.esas }), muvekkilNo: mNo, muvekkilAd: kisi?.ad ?? b.satir.muvekkil ?? "", buro: ilkBuro(kisi?.buro ?? b.satir.buro), muvekkilKlasoru: kisi?.drive ?? "" });
        if (!s.ok) setHata(hataMetni(s.kod, s.p));
        else if (!s.deger.bagli) setHata("Klasör açıldı ama bağlantısı kayda yazılamadı; yeniden deneyin.");
        else if (s.deger.bekliyor) setHata("Klasör açıldı; bağlantı kayda birazdan yazılacak.");
      } else if (muvekkil) {
        const kisi = muvekkilBul(okuma, muvekkil);
        if (!kisi) return;
        const s = await muvekkilKlasoruAc(o.islem, { muvekkilNo: muvekkil, ad: kisi.ad ?? "", buro: ilkBuro(kisi.buro) });
        if (!s.ok) setHata(hataMetni(s.kod, s.p));
        else if (!s.deger.bagli) setHata("Klasör açıldı ama bağlantısı kayda yazılamadı; yeniden deneyin.");
        else if (s.deger.bekliyor) setHata("Klasör açıldı; bağlantı kayda birazdan yazılacak.");
      }
    } finally {
      setCalisiyor(false);
    }
  }

  return (
    <span className="klasor-simdi">
      <button type="button" className="btn sm" disabled={calisiyor} onClick={() => void ac()}>Klasörü şimdi aç</button>
      {calisiyor ? <span role="status" className="small muted"> Drive klasörü açılıyor…</span> : null}
      {hata ? <span role="alert" className="small"> {hata}</span> : null}
    </span>
  );
}
