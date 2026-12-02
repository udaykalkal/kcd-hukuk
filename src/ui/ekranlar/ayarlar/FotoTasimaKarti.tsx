import { useEffect, useState } from "react";
import { Kapsul, ListeKarti, ListeSatiri, Pencere, PencereAlt } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { fotoSay, fotoTasi, type FotoSayisi, type Getir } from "./fotoTasi";

/** The made-up office has no relay: a small stand-in answers (four photos wait, the move empties them) so the row can be looked at. */
function sahteRoleKur(): Getir {
  let kalan = 4;
  return async (_u, i) => {
    const tasi = (JSON.parse(String(i?.body ?? "{}")) as { tasi?: boolean }).tasi === true;
    const bulunan = kalan;
    if (tasi) kalan = 0;
    return new Response(JSON.stringify({ ok: true, bulunan, gecersiz: 0, tasinan: tasi ? bulunan : 0, atlanan: 0, hatalar: [] }));
  };
}
const SAYFA_GETIR: Getir = import.meta.env.MODE === "sahte" ? sahteRoleKur() : (u, i) => fetch(u, i);

/**
 * Ayarlar › Ofis (yönetici): the team photos that still sit inside the team table, and the one button that moves them to their
 * own records. Counting changes nothing. The move starts only when the administrator presses "Taşı" in the window that names the
 * count; nothing on this page starts it by itself. Drawn only while photos remain.
 */
export function FotoTasimaKarti({ getir = SAYFA_GETIR }: { getir?: Getir }) {
  const o = useOturum();
  const yonetici = useYonetici();
  const [say, setSay] = useState<FotoSayisi | null>(null);
  const [onay, setOnay] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [sonuc, setSonuc] = useState("");
  const baglanti = o.magaza?.baglantiDosyasi !== undefined;
  useEffect(() => {
    if (!yonetici || !baglanti) return undefined;
    let iptal = false;
    void fotoSay(getir).then((s) => {
      if (!iptal) setSay(s);
    });
    return () => {
      iptal = true;
    };
  }, [yonetici, baglanti, getir]);
  if (!yonetici || !baglanti || (!sonuc && (!say || say.bulunan === 0))) return null;

  async function tasi() {
    setCalisiyor(true);
    const r = await fotoTasi(getir);
    const yeni = await fotoSay(getir);
    setCalisiyor(false);
    setOnay(false);
    setSay(yeni);
    setSonuc(r ? `${r.tasinan} fotoğraf taşındı${r.atlanan ? `, ${r.atlanan} atlandı` : ""}${r.hatalar ? `, ${r.hatalar} taşınamadı` : ""}.` : "Taşıma yapılamadı. Biraz sonra yeniden deneyin.");
  }
  const n = say?.bulunan ?? 0;
  return (
    <>
      <ListeKarti baslik="Ekip fotoğrafları" etiket="Ekip fotoğrafları" yalnizYonetici sinif="ft-karti">
        {n > 0 ? (
          <ListeSatiri ton="tas" baslik={`${n} fotoğraf taşınmayı bekliyor`} alt="Ekip tablosunun içinde duruyor. Her biri kendi kaydına taşınır; taşırken okunup doğrulanır." sag={<Kapsul ton="tas">{n}</Kapsul>} eylemler={<button type="button" className="btn sm" disabled={calisiyor} onClick={() => setOnay(true)}>Fotoğrafları taşı</button>} />
        ) : null}
      </ListeKarti>
      {sonuc ? <p role="status" className="small muted ay-not">{sonuc}</p> : null}
      {onay ? (
        <Pencere baslik="Fotoğrafları taşı" boyut="S" onKapat={() => setOnay(false)} disKapatir={false} alt={<PencereAlt onVazgec={() => setOnay(false)} eylem={`${n} fotoğrafı taşı`} onEylem={() => void tasi()} calisiyor={calisiyor} />}>
          <p>{n} fotoğraf ekip tablosundan kendi kayıtlarına taşınacak. Kimsenin fotoğrafı silinmez; taşıma tekrar edilirse ikinci kez bir şey yapılmaz.</p>
          <p className="small muted">Bir yedek aldıktan sonra başlatmanız önerilir.</p>
        </Pencere>
      ) : null}
    </>
  );
}
