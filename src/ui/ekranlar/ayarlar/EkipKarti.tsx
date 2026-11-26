import { useMemo, useState } from "react";
import { buroEkipGorunumu, type BuroProfili, type EkipSatiri } from "../../../oturum/ayarVeri";
import { KisiAvatar } from "../../app/KisiAvatar";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { Alan, Cerceve } from "./FormPenceresi";

const ROLLER = ["Avukat", "Ortak", "Stajyer", "Sekreter"];
const ALANLAR = [["ad", "Ad"], ["rol", "Rol"], ["buro", "Büro"], ["eposta", "E-posta"], ["gelirKisaltmasi", "Gelir kısaltması"]] as const;

type Acik = { tur: "ekle" } | { tur: "duzenle"; kisa: string } | { tur: "pasif"; kisa: string } | null;

function EkipEkleFormu({ burolar, onKapat }: { burolar: BuroProfili[]; onKapat: () => void }) {
  const komut = useKomut();
  const [kisa, setKisa] = useState("");
  const [ad, setAd] = useState("");
  const [rol, setRol] = useState("Avukat");
  const [buro, setBuro] = useState(burolar.find((b) => b.ana)?.kod ?? burolar[0]?.kod ?? "");
  const [eposta, setEposta] = useState("");
  return (
    <Cerceve baslik="Kişi ekle" onKapat={onKapat} mesgul={komut.calisiyor} dugme="Ekle" onGonder={async () => {
      const y = await komut.calistir("ekipEkle", { kisaAd: kisa, ad, rol, buro, ...(eposta.trim() ? { eposta: eposta.trim() } : {}) });
      return !!y && y.yanit.durum !== "reddedildi";
    }}>
      <Alan id="ee-kisa" ad="Kısa ad" deger={kisa} onDegis={setKisa} />
      <Alan id="ee-ad" ad="Ad soyad" deger={ad} onDegis={setAd} />
      <label className="small" htmlFor="ee-rol">Rol</label>
      <select id="ee-rol" className="select" value={rol} onChange={(e) => setRol(e.target.value)}>{ROLLER.map((r) => <option key={r} value={r}>{r}</option>)}</select>
      <label className="small" htmlFor="ee-buro">Büro</label>
      <select id="ee-buro" className="select" value={buro} onChange={(e) => setBuro(e.target.value)}>{burolar.map((b) => <option key={b.kod} value={b.kod}>{b.kod}</option>)}</select>
      <Alan id="ee-eposta" ad="E-posta" deger={eposta} onDegis={setEposta} />
    </Cerceve>
  );
}

function EkipDuzenleFormu({ kisa, onKapat }: { kisa: string; onKapat: () => void }) {
  const komut = useKomut();
  const [alan, setAlan] = useState<string>("ad");
  const [deger, setDeger] = useState("");
  return (
    <Cerceve baslik={`${kisa} · düzenle`} onKapat={onKapat} mesgul={komut.calisiyor} dugme="Kaydet" onGonder={async () => {
      const y = await komut.calistir("ekipDuzenle", { kisaAd: kisa, alan, deger });
      return !!y && y.yanit.durum !== "reddedildi";
    }}>
      <label className="small" htmlFor="ed-alan">Alan</label>
      <select id="ed-alan" className="select" value={alan} onChange={(e) => setAlan(e.target.value)}>{ALANLAR.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}</select>
      <Alan id="ed-deger" ad="Yeni değer" deger={deger} onDegis={setDeger} />
    </Cerceve>
  );
}

function PasifFormu({ kisa, ekip, onKapat }: { kisa: string; ekip: EkipSatiri[]; onKapat: () => void }) {
  const komut = useKomut();
  const adaylar = ekip.filter((e) => e.aktif && e.kisa !== kisa);
  const [halef, setHalef] = useState(adaylar[0]?.kisa ?? "");
  return (
    <Cerceve baslik={`${kisa} · pasif yap`} onKapat={onKapat} mesgul={komut.calisiyor} dugme="Pasif yap" onGonder={async () => {
      const y = await komut.calistir("ekipPasifYap", { kisaAd: kisa, halef });
      return !!y && y.yanit.durum !== "reddedildi";
    }}>
      <p className="small">Açık dosyalar ve açık görevler bu kişiye geçer; kapalı dosyalara ve tamamlanmış görevlere dokunulmaz.</p>
      <label className="small" htmlFor="ep-halef">Açık işler kime geçsin?</label>
      <select id="ep-halef" className="select" value={halef} onChange={(e) => setHalef(e.target.value)}>{adaylar.map((e) => <option key={e.kisa} value={e.kisa}>{e.ad || e.kisa} · {e.kisa}</option>)}</select>
    </Cerceve>
  );
}

/**
 * "Ekip" (Ayarlar › Ofis): who works here and who may sign in. Everyone sees the list; the yönetici adds, edits and makes
 * a person passive with a successor (the relay refuses anyone else).
 */
export function EkipKarti() {
  const o = useOturum();
  const g = useMemo(() => (o.magaza ? buroEkipGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<Acik>(null);
  const komut = useKomut();
  const yonetici = useYonetici();
  const kapat = () => setAcik(null);
  if (!g) return null;
  return (
    <section className="set-group" aria-label="Ekip">
      <div className="set-gh">
        <h3 className="card-t">Ekip</h3>
        <span className="grow" />
        {yonetici ? <button type="button" className="btn sm" onClick={() => setAcik({ tur: "ekle" })}>Kişi ekle</button> : null}
      </div>
      <div className="set-note">Programa, bu listede e-posta adresi olan etkin kişiler girer.{yonetici ? "" : <> <span>Ekibi yönetici düzenler.</span></>}</div>
      <div className="card set-card">
        {g.ekip.map((e) => (
          <div className="set-row" key={e.kisa} style={e.aktif ? undefined : { opacity: 0.6 }}>
            <div className="set-l"><KisiAvatar kisi={e.kisa} boyut="md" /><div className="set-lt"><div className="set-label">{e.ad || e.kisa} · {e.kisa}</div><div className="set-desc">{[e.rol, e.buro, e.aktif ? "" : "Pasif"].filter(Boolean).join(" · ")}</div></div></div>
            <div className="set-c">
              {yonetici && e.foto ? <button type="button" className="btn ghost sm" disabled={komut.calisiyor} onClick={() => void komut.calistir("ekipFoto", { kisaAd: e.kisa, foto: "", yonetici: true })}>Fotoğrafı varsayılana döndür</button> : null}
              {yonetici && e.aktif ? (
                <>
                  <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "duzenle", kisa: e.kisa })}>Düzenle</button>
                  <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "pasif", kisa: e.kisa })}>Pasif yap</button>
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      {acik?.tur === "ekle" ? <EkipEkleFormu burolar={g.burolar} onKapat={kapat} /> : null}
      {acik?.tur === "duzenle" ? <EkipDuzenleFormu kisa={acik.kisa} onKapat={kapat} /> : null}
      {acik?.tur === "pasif" ? <PasifFormu kisa={acik.kisa} ekip={g.ekip} onKapat={kapat} /> : null}
    </section>
  );
}
