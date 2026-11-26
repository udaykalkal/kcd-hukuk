import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { buroEkipGorunumu, type BuroProfili, type EkipSatiri } from "../../../oturum/ayarVeri";
import { Pencere } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { KisiAvatar } from "../../app/KisiAvatar";

const ROLLER = ["Avukat", "Ortak", "Stajyer", "Sekreter"];
const ALANLAR = [["ad", "Ad"], ["rol", "Rol"], ["buro", "Büro"], ["eposta", "E-posta"], ["gelirKisaltmasi", "Gelir kısaltması"]] as const;

type Acik = { tur: "ekle" } | { tur: "duzenle"; kisa: string } | { tur: "pasif"; kisa: string } | { tur: "profil"; kod: string } | null;

function Cerceve({ baslik, onKapat, onGonder, mesgul, dugme, children }: { baslik: string; onKapat: () => void; onGonder: () => Promise<boolean>; mesgul: boolean; dugme: string; children: ReactNode }) {
  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (await onGonder()) onKapat();
  }
  return (
    <Pencere baslik={baslik} onKapat={onKapat} disKapatir={false}>
      <form aria-label={baslik} onSubmit={(e) => void gonder(e)}>
        {children}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={mesgul}>{dugme}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

function Alan({ id, ad, deger, onDegis }: { id: string; ad: string; deger: string; onDegis: (v: string) => void }) {
  return (
    <>
      <label className="small" htmlFor={id}>{ad}</label>
      <input id={id} className="input" value={deger} onChange={(e) => onDegis(e.target.value)} />
    </>
  );
}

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

function ProfilFormu({ profil, onKapat }: { profil: BuroProfili; onKapat: () => void }) {
  const komut = useKomut();
  const [tamAd, setTamAd] = useState(profil.tamAd);
  const [vekil, setVekil] = useState(profil.vekil);
  const [antet, setAntet] = useState(profil.antet);
  const [logo, setLogo] = useState(profil.logo);
  return (
    <Cerceve baslik={`${profil.kod} · büro profili`} onKapat={onKapat} mesgul={komut.calisiyor} dugme="Kaydet" onGonder={async () => {
      const y = await komut.calistir("buroProfiliKaydet", { kod: profil.kod, tamAd, vekil, antet, logo });
      return !!y && y.yanit.durum !== "reddedildi";
    }}>
      <Alan id="bp-ad" ad="Büro adı" deger={tamAd} onDegis={setTamAd} />
      <Alan id="bp-vekil" ad="Vekil satırı" deger={vekil} onDegis={setVekil} />
      <Alan id="bp-antet" ad="Antet" deger={antet} onDegis={setAntet} />
      <Alan id="bp-logo" ad="Logo (Drive dosya kimliği, boş olabilir)" deger={logo} onDegis={setLogo} />
    </Cerceve>
  );
}

/** "Büro ve ekip": the team (add, edit, make passive with a successor) and each büro's profile, written to the connection file. */
export function BuroEkip() {
  const o = useOturum();
  const g = useMemo(() => (o.magaza ? buroEkipGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<Acik>(null);
  const komut = useKomut();
  const yonetici = useYonetici();
  const kapat = () => setAcik(null);
  const bagli = g !== null && o.magaza?.baglantiDosyasi !== undefined;
  if (!g || !bagli) return <div className="set-note">Önce ofis dosyasına bağlanın. Ekip ve büro profili bağlantı dosyasından okunur.</div>;
  return (
    <>
      <section className="set-group">
        <div className="set-gh">
          <h3 className="card-t">Büro profili</h3>
        </div>
        <div className="card set-card">
          {g.burolar.map((b) => (
            <div className="set-row" key={b.kod}>
              <div className="set-l"><div className="set-lt"><div className="set-label">{b.kod}{b.ana ? " · ana büro" : ""}</div><div className="set-desc">{[b.tamAd, b.vekil].filter(Boolean).join(" · ") || "Henüz yazılmadı"}</div></div></div>
              <div className="set-c"><button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "profil", kod: b.kod })}>Düzenle</button></div>
            </div>
          ))}
        </div>
      </section>
      <section className="set-group">
        <div className="set-gh">
          <h3 className="card-t">Ekip</h3>
          <span className="grow" />
          <button type="button" className="btn sm" onClick={() => setAcik({ tur: "ekle" })}>Kişi ekle</button>
        </div>
        <div className="set-note">Herkes her şeyi görür ve yapar. Kişiye özel yetki yoktur.</div>
        <div className="card set-card">
          {g.ekip.map((e) => (
            <div className="set-row" key={e.kisa} style={e.aktif ? undefined : { opacity: 0.6 }}>
              <div className="set-l"><KisiAvatar kisi={e.kisa} boyut="md" /><div className="set-lt"><div className="set-label">{e.ad || e.kisa} · {e.kisa}</div><div className="set-desc">{[e.rol, e.buro, e.aktif ? "" : "Pasif"].filter(Boolean).join(" · ")}</div></div></div>
              <div className="set-c">
                {yonetici && e.foto ? <button type="button" className="btn ghost sm" disabled={komut.calisiyor} onClick={() => void komut.calistir("ekipFoto", { kisaAd: e.kisa, foto: "", yonetici: true })}>Fotoğrafı varsayılana döndür</button> : null}
                {e.aktif ? (
                  <>
                    <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "duzenle", kisa: e.kisa })}>Düzenle</button>
                    <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "pasif", kisa: e.kisa })}>Pasif yap</button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
      {acik?.tur === "ekle" ? <EkipEkleFormu burolar={g.burolar} onKapat={kapat} /> : null}
      {acik?.tur === "duzenle" ? <EkipDuzenleFormu kisa={acik.kisa} onKapat={kapat} /> : null}
      {acik?.tur === "pasif" ? <PasifFormu kisa={acik.kisa} ekip={g.ekip} onKapat={kapat} /> : null}
      {acik?.tur === "profil" ? <ProfilFormu profil={g.burolar.find((b) => b.kod === acik.kod) ?? (g.burolar[0] as BuroProfili)} onKapat={kapat} /> : null}
    </>
  );
}
