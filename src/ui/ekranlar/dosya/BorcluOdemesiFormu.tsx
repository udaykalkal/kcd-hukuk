import { useState, type FormEvent } from "react";
import { BORCLU_YERLERI, evreAdi, type BorcluYer } from "../../../alan/dosya/sorguBorcluOdemesi";
import { bugun } from "../../../cekirdek/tarih";
import { alindi, kayitSonucu } from "../../../oturum/kayitSonucu";
import { ParaAlani, Pencere, PencereAlt, TarihAlani } from "../../ds";
import { useKomut } from "../../kancalar";

const EVRELER = ["once", "sonra", "satis"] as const;
const YER_ADI: Record<BorcluYer, string> = { icra: "İcra dairesine", haricen: "Haricen (doğrudan alacaklıya)" };

/**
 * "Borçlu ödemesi" (D-1, 20-UB-07): what the debtor paid on an icra file: the day, the amount, the stage of the tahsil harcı, where it
 * was paid and a note. It is the file's record; it is never the office's own income and never reaches Mali.
 */
export function BorcluOdemesiFormu({ dosya, simdi, onKapat }: { dosya: string; simdi?: Date; onKapat: () => void }) {
  const komut = useKomut();
  const [gun, setGun] = useState<string>(bugun(simdi ?? new Date()));
  const [tutar, setTutar] = useState("");
  const [evre, setEvre] = useState<(typeof EVRELER)[number]>("once");
  const [yer, setYer] = useState<BorcluYer>("icra");
  const [not, setNot] = useState("");
  const [hata, setHata] = useState("");
  async function gonder(e: FormEvent) {
    e.preventDefault();
    setHata("");
    const y = await komut.calistir("borcluOdemesiEkle", { dosya, gun, tutar, evre, yer, ...(not.trim() ? { not: not.trim() } : {}) });
    if (alindi(y)) onKapat();
    else setHata(kayitSonucu(y)?.cumle ?? "Kaydedilemedi.");
  }
  return (
    <Pencere baslik="Borçlu ödemesi" boyut="S" onKapat={onKapat} disKapatir={false} alt={<PencereAlt onVazgec={onKapat} eylem="Kaydet" form="borclu-odemesi" calisiyor={komut.calisiyor} devreDisi={tutar.trim() === ""} />}>
      <form id="borclu-odemesi" aria-label="Borçlu ödemesi" className="dy-form" onSubmit={(e) => void gonder(e)}>
        <label className="field" htmlFor="bo-gun">Ödeme günü</label>
        <TarihAlani id="bo-gun" deger={gun} onDegis={setGun} {...(simdi ? { simdi } : {})} />
        <label className="field" htmlFor="bo-tutar">Tutar (TL)</label>
        <ParaAlani id="bo-tutar" deger={tutar} onDegis={setTutar} />
        <label className="field">Evre
          <select className="select" value={evre} onChange={(e) => setEvre(e.target.value as (typeof EVRELER)[number])}>{EVRELER.map((x) => <option key={x} value={x}>{evreAdi(x)}</option>)}</select>
        </label>
        <label className="field">Nereye ödendi
          <select className="select" value={yer} onChange={(e) => setYer(e.target.value as BorcluYer)}>{BORCLU_YERLERI.map((x) => <option key={x} value={x}>{YER_ADI[x]}</option>)}</select>
        </label>
        <label className="field">Not (isteğe bağlı)<input className="input" maxLength={200} value={not} onChange={(e) => setNot(e.target.value)} /></label>
        {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
      </form>
    </Pencere>
  );
}
