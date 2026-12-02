import { useMemo, useState } from "react";
import { alindi, kayitSonucu } from "../../../oturum/kayitSonucu";
import { ofisOnayOku, onayKalemleri, rakamVarMi } from "../../../servis/ofisOnay";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import { ofisOnayOnizleme } from "./ofisOnayListe";
import { Pencere, PencereAlt } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { topluSonucSatiri } from "./topluSonuc";

const KALEMLER = onayKalemleri();

/**
 * Ofis onayları in bulk (20-UB-10, rule 5c): the full list first, everything that can be approved ticked, the ones that cannot
 * listed with the reason, ONE confirmation. Each approval is still recorded singly and can be taken back singly.
 */
export function OfisOnayToplu({ baslik, idler, onKapat, onBitti }: { baslik: string; idler: readonly string[]; onKapat: () => void; onBitti: (satir: string) => void }) {
  const o = useOturum();
  const komut = useKomut();
  const liste = useMemo(() => {
    const gorunum = o.magaza ? resmiTabloGorunumu(o.magaza) : null;
    return ofisOnayOnizleme(idler, ofisOnayOku(o.magaza).harita, (t) => rakamVarMi(gorunum, t), (t) => gorunum?.find((x) => x.tanim.ad === t)?.tanim.baslik ?? t);
  }, [o.magaza, idler]);
  const onaylanabilir = liste.filter((x) => x.durum === "onaylanabilir");
  const bekleyen = liste.filter((x) => x.durum === "bekliyor");
  const zaten = liste.filter((x) => x.durum === "zaten").length;
  const [secili, setSecili] = useState<ReadonlySet<string>>(() => new Set(onaylanabilir.map((x) => x.id)));
  const [hata, setHata] = useState("");
  const degis = (id: string) => setSecili((s) => { const y = new Set(s); if (y.has(id)) y.delete(id); else y.add(id); return y; });
  const ne = (id: string) => KALEMLER.find((k) => k.id === id)?.ne ?? "";
  async function onayla() {
    setHata("");
    const y = await komut.calistir("ofisOnayTopluYaz", { idler: onaylanabilir.filter((x) => secili.has(x.id)).map((x) => x.id) });
    if (!alindi(y)) {
      setHata(kayitSonucu(y)?.cumle ?? "Onaylanamadı.");
      return;
    }
    // the ones that could not be approved were never sent: they are part of the result all the same
    const satir = topluSonucSatiri(y?.etkinlik ?? null);
    onBitti(bekleyen.length > 0 && !/bekliyor/.test(satir) ? `${satir} · ${bekleyen.length} bekliyor: ${(bekleyen[0]?.ad ?? "")} (${bekleyen[0]?.neden ?? ""})`.replace(/\.\)$/, ")") : satir);
  }
  return (
    <Pencere baslik={baslik} sinif="ok-pencere" altBaslik={`${liste.length} hesap`} boyut="M" onKapat={onKapat} disKapatir={false} alt={<PencereAlt onVazgec={onKapat} eylem={secili.size === 0 ? "Seçili hesap yok" : `${secili.size} hesabı onayla`} devreDisi={secili.size === 0} calisiyor={komut.calisiyor} onEylem={() => void onayla()} />}>
      <div className="ot-toplu">
        {onaylanabilir.length > 0 ? (
          <section aria-label="Onaylanacaklar">
            <h3 className="ty-b">Onaylanacaklar · {onaylanabilir.length}</h3>
            <ul className="ok-liste">
              {onaylanabilir.map((x) => (
                <li key={x.id}>
                  <label className="ok-tik">
                    <input type="checkbox" checked={secili.has(x.id)} onChange={() => degis(x.id)} />
                    <span className="ok-metin"><span className="ok-donem">{x.ad}</span><span className="small muted">{ne(x.id)}</span></span>
                  </label>
                  {x.neden ? <p className="small ot-neden">{x.neden}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : <p className="ok-bos">Şu an onaylanabilecek hesap yok.</p>}
        {bekleyen.length > 0 ? (
          <section aria-label="Onaylanamayanlar">
            <h3 className="ty-b">Onaylanamayanlar · {bekleyen.length}</h3>
            <ul className="ok-liste">
              {bekleyen.map((x) => <li key={x.id}><span className="ok-donem">{x.ad}</span><p className="small muted">{x.neden}</p></li>)}
            </ul>
          </section>
        ) : null}
        {zaten > 0 ? <p className="small muted">{zaten} hesap zaten onaylı.</p> : null}
        {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
      </div>
    </Pencere>
  );
}
