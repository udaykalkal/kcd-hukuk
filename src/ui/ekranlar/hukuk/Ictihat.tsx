import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useOturumOpsiyonel } from "../../kancalar";
import { ictihatAktarici, ictihatRest, type IctihatAyar, type IctihatPlug } from "../../../servis/ictihat";
import { IctihatArama, useKaynaklar } from "./IctihatArama";
import { bekleyenIctihat, ictihatIstegiAl } from "./ictihatIstegi";
import { useToast } from "../../ds";
import { KararEkle } from "./KararEkle";
import { KaynakOzetleri } from "./KaynakOzetleri";
import { MakineDugmesi } from "./MakineDugmesi";

const ANAHTAR = "kcd2:ictihat";

function ayarOku(): IctihatAyar | null {
  try {
    const j = JSON.parse(localStorage.getItem(ANAHTAR) ?? "null") as Partial<IctihatAyar> | null;
    return j && typeof j.adres === "string" && typeof j.anahtar === "string" ? { adres: j.adres, anahtar: j.anahtar } : null;
  } catch {
    return null;
  }
}
function ayarYaz(a: IctihatAyar | null): void {
  try {
    if (a) localStorage.setItem(ANAHTAR, JSON.stringify(a));
    else localStorage.removeItem(ANAHTAR);
  } catch {
    /* the setting then lasts until the page is closed */
  }
}

function Baglan({ onBaglan }: { onBaglan: (a: IctihatAyar) => void }) {
  const [adres, setAdres] = useState("http://127.0.0.1:8765");
  const [anahtar, setAnahtar] = useState("");
  return (
    <form className="sh-form" aria-label="İçtihat hizmeti" onSubmit={(e: FormEvent) => { e.preventDefault(); onBaglan({ adres, anahtar }); }}>
      <p className="small">İçtihat araması ayrı bir hizmettir ve kendi cihazınızda ya da ofis ağında çalışır (hizmet klasöründeki README). Adresi ve hizmetin yazdığı erişim anahtarını girin; ikisi bu cihazda kalır.</p>
      <label className="small" htmlFor="ic-adres">Hizmet adresi</label>
      <input id="ic-adres" className="input" value={adres} onChange={(e) => setAdres(e.target.value)} />
      <label className="small" htmlFor="ic-anahtar">Erişim anahtarı</label>
      <input id="ic-anahtar" className="input" type="password" autoComplete="off" value={anahtar} onChange={(e) => setAnahtar(e.target.value)} />
      <div className="btn-row"><button type="submit" className="btn primary" disabled={!adres.trim() || !anahtar.trim()}>Bağlan</button></div>
    </form>
  );
}

/** İçtihat: search over the decisions the office downloaded to its own İçtihat service (Y-09). Nothing here writes a sheet. */
export function Ictihat({ plug: verilen }: { plug?: IctihatPlug }) {
  const [ayar, setAyar] = useState<IctihatAyar | null>(ayarOku);
  const oturum = useOturumOpsiyonel();
  // served by the office relay: the search is already connected for every signed-in member, nothing to type
  const ofis = !verilen && oturum?.kimlikli === true;
  const plug = useMemo(() => verilen ?? (ofis ? ictihatAktarici((u, i) => fetch(u, i)) : ayar ? ictihatRest(ayar, (u, i) => fetch(u, i)) : null), [verilen, ayar, ofis]);
  const { kaynaklar, hata, yenile, sifirla } = useKaynaklar(plug);
  const [ekleAcik, setEkleAcik] = useState(false);
  const [kaynakAcik, setKaynakAcik] = useState(false);
  // a topic sent from the Asistan: read while the page is first drawn, then forgotten
  const [ilkSoz] = useState(() => bekleyenIctihat() ?? "");
  useEffect(() => { ictihatIstegiAl(); }, []);
  const bildir = useToast();
  if (!plug) {
    return <section className="card sh"><div className="card-b"><Baglan onBaglan={(a) => { ayarYaz(a); setAyar(a); }} /></div></section>;
  }

  return (
    <section className="card sh">
      <div className="card-h">
        <span className="ic-ust-d">
          {ofis ? <MakineDugmesi /> : null}
          {kaynaklar ? <button type="button" className="btn ghost sm" onClick={() => setKaynakAcik(true)}>Kaynaklar</button> : null}
          {!verilen && !ofis ? <button type="button" className="btn ghost sm" onClick={() => { ayarYaz(null); setAyar(null); sifirla(); }}>Bağlantıyı değiştir</button> : null}
          {kaynaklar ? <button type="button" className="btn tint sm" onClick={() => setEkleAcik(true)}>Karar ekle</button> : null}
        </span>
      </div>
      <div className="card-b ic-ekran">
        <IctihatArama plug={plug} kaynaklar={kaynaklar} hata={hata} makineDugmesiVar={ofis} ilkSoz={ilkSoz} />
        {kaynakAcik ? <KaynakOzetleri plug={plug} yonetici={false} onKapat={() => setKaynakAcik(false)} /> : null}
        {ekleAcik ? <KararEkle plug={plug} onKapat={() => setEkleAcik(false)} onEklendi={(k) => { bildir({ metin: `Karar eklendi: ${k}. Aramada hemen çıkar.`, tur: "tamam" }); void yenile(); }} /> : null}
      </div>
    </section>
  );
}
