import { useState, type FormEvent } from "react";
import { dosyaSatirlari } from "../../../alan/dosya/sorgular";
import { ofisIzgara } from "../../../oturum/ortak";
import { useKomut, useSorgu } from "../../kancalar";
import { FormAlt, type YeniFormOz } from "../ortak/FormAlt";

/** The refusal that a typed "Yine de kaydet" lifts: a Saturday, a Sunday, an odd hour or year. */
const OLAGAN_DISI = "durusma_olagan_disi";

/**
 * The fields of "Yeni duruşma" (Takvim kaydı sheet): which day and hour and how; the court, the parties and the subject
 * come from the dosya. The place that draws it brings the dosya (a drop-down on Takvim, the chosen card in "Yeni").
 */
export function DurusmaFormu({ dosya, ust, onBitti, onKapat, ardisik, onArdisik }: { dosya: string } & YeniFormOz) {
  const komut = useKomut();
  const [tarih, setTarih] = useState("");
  const [saat, setSaat] = useState("");
  const [sekil, setSekil] = useState("Fiziki");
  const [onayla, setOnayla] = useState(false);
  const [sor, setSor] = useState(false);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const y = await komut.calistir("durusmaEkle", { dosya, tarih, ...(saat ? { saat } : {}), sekil, ...(onayla ? { kuskuOnay: true } : {}) });
    if (!y) return;
    if (y.yanit.durum === "reddedildi" && y.yanit.kod === OLAGAN_DISI) setSor(true);
    else if (y.yanit.durum !== "reddedildi") {
      // "bir tane daha": the day stays, the hour is asked again
      if (ardisik) {
        setSaat("");
        setSor(false);
        setOnayla(false);
      }
      onBitti({ etkinlik: y.etkinlik });
    }
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Yeni duruşma">
      {ust}
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="dk-tarih">Tarih</label>
          <input id="dk-tarih" className="input" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />
        </div>
        <div>
          <label className="small" htmlFor="dk-saat">Saat</label>
          <input id="dk-saat" className="input" type="time" value={saat} onChange={(e) => setSaat(e.target.value)} />
        </div>
      </div>
      <label className="small" htmlFor="dk-sekil">Duruşma şekli</label>
      <select id="dk-sekil" className="select" value={sekil} onChange={(e) => setSekil(e.target.value)}>
        <option>Fiziki</option>
        <option>e-Duruşma</option>
      </select>
      {sor ? <label className="small"><input type="checkbox" checked={onayla} onChange={(e) => setOnayla(e.target.checked)} /> Yine de kaydet</label> : null}
      <FormAlt dugme="Duruşmayı ekle" mesgul={komut.calisiyor} devre={(sor && !onayla) || !dosya} ipucu="Önce hangi dosya olduğunu seçin." onKapat={onKapat} ardisik={ardisik} onArdisik={onArdisik} />
    </form>
  );
}

/** "Yeni duruşma" on Takvim: the same fields, with a drop-down of the office's dosyalar above them. */
export function DurusmaEkleFormu({ onKapat }: { onKapat: () => void }) {
  const okuma = useSorgu(ofisIzgara);
  const dosyalar = okuma ? [...dosyaSatirlari(okuma, "dava"), ...dosyaSatirlari(okuma, "icra"), ...dosyaSatirlari(okuma, "sorusturma")] : [];
  const [dosya, setDosya] = useState("");
  const secili = dosya || (dosyalar[0]?.kayit ?? "");
  return (
    <DurusmaFormu
      dosya={secili}
      ust={
        <>
          <label className="small" htmlFor="dk-dosya">Dosya</label>
          <select id="dk-dosya" className="select" value={secili} onChange={(e) => setDosya(e.target.value)}>
            {dosyalar.map((d) => <option key={d.kayit} value={d.kayit}>{d.kayit} · {d.merci}</option>)}
          </select>
        </>
      }
      onBitti={onKapat}
      onKapat={onKapat}
    />
  );
}

const TURLER = ["Ertelendi", "Ara karar", "Karar", "Yapılamadı"] as const;

/** "Duruşma sonucu": what happened, in three steps (Ne oldu? · Ayrıntı · Sonraki adım), one command on save (K-150). */
export function SonucFormu({ kayitNo, onKapat }: { kayitNo: string; onKapat: () => void }) {
  const komut = useKomut();
  const [adim, setAdim] = useState(1);
  const [tur, setTur] = useState<(typeof TURLER)[number]>("Ertelendi");
  const [ozet, setOzet] = useState("");
  const [lehe, setLehe] = useState("");
  const [sonraki, setSonraki] = useState("");
  const [durumOnay, setDurumOnay] = useState(false);

  async function kaydet() {
    const y = await komut.calistir("durusmaSonucGir", { kayitNo, tur, ozet, ...(tur === "Karar" && lehe ? { leheAleyhe: lehe } : {}), ...(sonraki ? { sonrakiTarih: sonraki } : {}), ...(tur === "Karar" && durumOnay ? { durumOnay: true } : {}) });
    if (y && y.yanit.durum !== "reddedildi") onKapat();
  }

  return (
    <div role="group" aria-label="Duruşma sonucu" className="pencere-form">
      <p className="small">Adım {adim} / 3</p>
      {adim === 1 ? (
        <fieldset>
          <legend>Ne oldu?</legend>
          {TURLER.map((t) => (
            <label key={t} className="small"><input type="radio" name="sonuc-tur" checked={tur === t} onChange={() => setTur(t)} /> {t}</label>
          ))}
        </fieldset>
      ) : null}
      {adim === 2 ? (
        <div>
          <label className="small" htmlFor="sf-ozet">Kısa özet</label>
          <input id="sf-ozet" className="input" value={ozet} onChange={(e) => setOzet(e.target.value)} />
          {tur === "Karar" ? (
            <>
              <label className="small" htmlFor="sf-lehe">Lehe / aleyhe</label>
              <select id="sf-lehe" className="select" value={lehe} onChange={(e) => setLehe(e.target.value)}>
                <option value="">—</option>
                <option>Lehe</option>
                <option>Kısmen</option>
                <option>Aleyhe</option>
              </select>
            </>
          ) : null}
        </div>
      ) : null}
      {adim === 3 ? (
        <div>
          <label className="small" htmlFor="sf-sonraki">Sonraki duruşma günü</label>
          <input id="sf-sonraki" className="input" type="date" value={sonraki} onChange={(e) => setSonraki(e.target.value)} />
          {tur === "Karar" ? <label className="small"><input type="checkbox" checked={durumOnay} onChange={(e) => setDurumOnay(e.target.checked)} /> Dosya durumu "Karara çıktı" olsun</label> : null}
        </div>
      ) : null}
      <div className="btn-row">
        {adim > 1 ? <button type="button" className="btn ghost" onClick={() => setAdim(adim - 1)}>Geri</button> : null}
        {adim < 3 ? <button type="button" className="btn" onClick={() => setAdim(adim + 1)}>İleri</button> : <button type="button" className="btn primary" disabled={komut.calisiyor} onClick={() => void kaydet()}>Kaydet</button>}
        <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
      </div>
    </div>
  );
}
