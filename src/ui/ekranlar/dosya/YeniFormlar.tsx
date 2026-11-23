import { useState, type FormEvent } from "react";
import { muvekkilSatirlari, pasifMi } from "../../../alan/dosya/sorgular";
import { ofisIzgara } from "../../../oturum/ortak";
import { useKomut, useSorgu } from "../../kancalar";

const TURLER = [
  ["dava", "Dava", "Mahkeme"],
  ["icra", "İcra takibi", "İcra dairesi"],
  ["sorusturma", "Soruşturma", "Savcılık"],
  ["arabuluculuk", "Arabuluculuk", "Arabuluculuk bürosu"],
] as const;

type Onay = { kod: string; metin: string } | null;

/** The two refusals that a typed confirmation lifts (Q-17): the same dosya again, a conflict of interest. */
const ONAYLANIR = ["mukerrer_onay_gerekli", "catisma_onay_gerekli"];

/** What a form needs to send again with its confirmation: the refusal that asked for it, in the form's own words. */
function onayIste(yanit: { durum: string; kod?: string }): Onay {
  return yanit.durum === "reddedildi" && yanit.kod && ONAYLANIR.includes(yanit.kod)
    ? { kod: yanit.kod, metin: yanit.kod === "mukerrer_onay_gerekli" ? "Bunun aynısı zaten var. Yine de aç" : "Çatışma uyarısı var. Yine de aç" }
    : null;
}

const secili = (v: string): string | undefined => (v.trim() ? v.trim() : undefined);

/** "Yeni dosya": the four kinds, the client, the court; the rest of the columns are filled later on the dosya page. */
export function YeniDosyaFormu({ onKapat }: { onKapat: () => void }) {
  const komut = useKomut();
  const okuma = useSorgu(ofisIzgara);
  const muvekkiller = muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).filter((m) => !pasifMi(m.durum ?? ""));
  const [tur, setTur] = useState<(typeof TURLER)[number][0]>("dava");
  const [m, setM] = useState("");
  const [mahkeme, setMahkeme] = useState("");
  const [esas, setEsas] = useState("");
  const [karsi, setKarsi] = useState("");
  const [onay, setOnay] = useState<Onay>(null);
  const [onayli, setOnayli] = useState(false);
  const merci = TURLER.find((t) => t[0] === tur)?.[2] ?? "Mahkeme";

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const girdi = { tur, m: m || (muvekkiller[0]?.kayit ?? ""), mahkeme, ...(secili(esas) ? { esas: esas.trim() } : {}), ...(secili(karsi) ? { karsi: karsi.trim() } : {}), ...(onayli && onay?.kod === "mukerrer_onay_gerekli" ? { kuskuOnay: true } : {}), ...(onayli && onay?.kod === "catisma_onay_gerekli" ? { catismaOnay: true } : {}) };
    const y = await komut.calistir("dosyaAc", girdi);
    if (!y) return;
    setOnay(onayIste(y.yanit));
    setOnayli(false);
    if (y.yanit.durum !== "reddedildi") onKapat();
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Yeni dosya">
      <label className="small" htmlFor="yd-tur">Tür</label>
      <select id="yd-tur" value={tur} onChange={(e) => setTur(e.target.value as typeof tur)}>
        {TURLER.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
      </select>
      <label className="small" htmlFor="yd-m">Müvekkil</label>
      <select id="yd-m" value={m || (muvekkiller[0]?.kayit ?? "")} onChange={(e) => setM(e.target.value)}>
        {muvekkiller.map((x) => <option key={x.kayit} value={x.kayit}>{x.ad} · {x.kayit}</option>)}
      </select>
      <label className="small" htmlFor="yd-merci">{merci}</label>
      <input id="yd-merci" className="input" value={mahkeme} onChange={(e) => setMahkeme(e.target.value)} />
      <label className="small" htmlFor="yd-esas">Esas no</label>
      <input id="yd-esas" className="input" value={esas} onChange={(e) => setEsas(e.target.value)} />
      <label className="small" htmlFor="yd-karsi">Karşı taraf</label>
      <input id="yd-karsi" className="input" value={karsi} onChange={(e) => setKarsi(e.target.value)} />
      {onay ? (
        <label className="small"><input type="checkbox" checked={onayli} onChange={(e) => setOnayli(e.target.checked)} /> {onay.metin}</label>
      ) : null}
      <div className="btn-row">
        <button type="submit" className="btn primary" disabled={komut.calisiyor || (onay !== null && !onayli)}>Dosyayı aç</button>
        <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
      </div>
    </form>
  );
}

/** "Yeni müvekkil": name, kind, and the contact lines the lawyer has at hand. */
export function YeniMuvekkilFormu({ onKapat }: { onKapat: () => void }) {
  const komut = useKomut();
  const [ad, setAd] = useState("");
  const [tur, setTur] = useState("Gerçek kişi");
  const [tel, setTel] = useState("");
  const [eposta, setEposta] = useState("");
  const [vkn, setVkn] = useState("");
  const [onay, setOnay] = useState<Onay>(null);
  const [onayli, setOnayli] = useState(false);

  async function gonder(e: FormEvent) {
    e.preventDefault();
    const girdi = { ad, tur, ...(secili(tel) ? { tel: tel.trim() } : {}), ...(secili(eposta) ? { eposta: eposta.trim() } : {}), ...(tur === "Tüzel kişi" && secili(vkn) ? { vkn: vkn.trim() } : {}), ...(onayli ? { kuskuOnay: true } : {}) };
    const y = await komut.calistir("muvekkilEkle", girdi);
    if (!y) return;
    setOnay(onayIste(y.yanit));
    setOnayli(false);
    if (y.yanit.durum !== "reddedildi") onKapat();
  }

  return (
    <form onSubmit={(e) => void gonder(e)} aria-label="Yeni müvekkil">
      <label className="small" htmlFor="ym-ad">Ad / unvan</label>
      <input id="ym-ad" className="input" value={ad} onChange={(e) => setAd(e.target.value)} />
      <label className="small" htmlFor="ym-tur">Tür</label>
      <select id="ym-tur" value={tur} onChange={(e) => setTur(e.target.value)}>
        <option>Gerçek kişi</option>
        <option>Tüzel kişi</option>
      </select>
      <label className="small" htmlFor="ym-tel">Telefon</label>
      <input id="ym-tel" className="input" value={tel} onChange={(e) => setTel(e.target.value)} />
      <label className="small" htmlFor="ym-eposta">E-posta</label>
      <input id="ym-eposta" className="input" value={eposta} onChange={(e) => setEposta(e.target.value)} />
      {tur === "Tüzel kişi" ? (
        <>
          <label className="small" htmlFor="ym-vkn">Vergi no</label>
          <input id="ym-vkn" className="input" value={vkn} onChange={(e) => setVkn(e.target.value)} />
        </>
      ) : null}
      {onay ? (
        <label className="small"><input type="checkbox" checked={onayli} onChange={(e) => setOnayli(e.target.checked)} /> {onay.metin.replace("Bunun aynısı zaten var", "Aynı adlı müvekkil var")}</label>
      ) : null}
      <div className="btn-row">
        <button type="submit" className="btn primary" disabled={komut.calisiyor || (onay !== null && !onayli)}>Müvekkili ekle</button>
        <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
      </div>
    </form>
  );
}
