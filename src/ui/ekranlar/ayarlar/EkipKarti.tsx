import { useMemo, useState } from "react";
import { buroEkipGorunumu, type BuroProfili, type EkipSatiri } from "../../../oturum/ayarVeri";
import { KisiAvatar } from "../../app/KisiAvatar";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { FormAlani } from "../../ds";
import { Alan, Cerceve } from "./FormPenceresi";
import { alindi } from "../../../oturum/kayitSonucu";

const ROLLER = ["Avukat", "Ortak", "Stajyer", "Sekreter"];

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
      return alindi(y);
    }}>
      <Alan id="ee-kisa" ad="Kısa ad" deger={kisa} onDegis={setKisa} />
      <Alan id="ee-ad" ad="Ad soyad" deger={ad} onDegis={setAd} />
      <FormAlani etiket="Rol" htmlFor="ee-rol"><select id="ee-rol" className="select" value={rol} onChange={(e) => setRol(e.target.value)}>{ROLLER.map((r) => <option key={r} value={r}>{r}</option>)}</select></FormAlani>
      <FormAlani etiket="Büro" htmlFor="ee-buro"><select id="ee-buro" className="select" value={buro} onChange={(e) => setBuro(e.target.value)}>{burolar.map((b) => <option key={b.kod} value={b.kod}>{b.kod}</option>)}</select></FormAlani>
      <Alan id="ee-eposta" ad="E-posta" deger={eposta} onDegis={setEposta} />
    </Cerceve>
  );
}

/** One form with the person's own values; only what was changed is written (each field is its own command, the first refusal stops). */
function EkipDuzenleFormu({ satir, burolar, onKapat }: { satir: EkipSatiri; burolar: BuroProfili[]; onKapat: () => void }) {
  const komut = useKomut();
  const [ad, setAd] = useState(satir.ad);
  const [rol, setRol] = useState(satir.rol);
  const [buro, setBuro] = useState(satir.buro);
  const [eposta, setEposta] = useState(satir.eposta);
  // the sheet's own column is not carried to the page: blank means "leave it as it is"
  const [gelir, setGelir] = useState("");
  const roller = ROLLER.includes(satir.rol) || !satir.rol ? ROLLER : [...ROLLER, satir.rol];
  const kodlar = burolar.some((b) => b.kod === satir.buro) || !satir.buro ? burolar.map((b) => b.kod) : [...burolar.map((b) => b.kod), satir.buro];
  return (
    <Cerceve baslik={`${satir.kisa} · düzenle`} onKapat={onKapat} mesgul={komut.calisiyor} dugme="Kaydet" onGonder={async () => {
      const degisen: [string, string][] = [["ad", ad], ["rol", rol], ["buro", buro], ["eposta", eposta]].filter(([k, v]) => v !== (satir[k as "ad" | "rol" | "buro" | "eposta"] ?? "")) as [string, string][];
      if (gelir.trim()) degisen.push(["gelirKisaltmasi", gelir]);
      if (degisen.length === 0) return true;
      for (const [alan, deger] of degisen) {
        const y = await komut.calistir("ekipDuzenle", { kisaAd: satir.kisa, alan, deger });
        if (!alindi(y)) return false;
      }
      return true;
    }}>
      <Alan id="ed-ad" ad="Ad" deger={ad} onDegis={setAd} />
      <FormAlani etiket="Rol" htmlFor="ed-rol"><select id="ed-rol" className="select" value={rol} onChange={(e) => setRol(e.target.value)}>{roller.map((r) => <option key={r} value={r}>{r}</option>)}</select></FormAlani>
      <FormAlani etiket="Büro" htmlFor="ed-buro"><select id="ed-buro" className="select" value={buro} onChange={(e) => setBuro(e.target.value)}>{kodlar.map((k) => <option key={k} value={k}>{k}</option>)}</select></FormAlani>
      <Alan id="ed-eposta" ad="E-posta" deger={eposta} onDegis={setEposta} />
      <Alan id="ed-gelir" ad="Gelir kısaltması (boşsa değişmez)" deger={gelir} onDegis={setGelir} />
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
      return alindi(y);
    }}>
      <p className="small">Açık dosyalar ve açık görevler bu kişiye geçer; kapalı dosyalara ve tamamlanmış görevlere dokunulmaz.</p>
      <FormAlani etiket="Açık işler kime geçsin?" htmlFor="ep-halef"><select id="ep-halef" className="select" value={halef} onChange={(e) => setHalef(e.target.value)}>{adaylar.map((e) => <option key={e.kisa} value={e.kisa}>{e.ad || e.kisa} · {e.kisa}</option>)}</select></FormAlani>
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
      {acik?.tur === "duzenle" ? (() => { const satir = g.ekip.find((x) => x.kisa === acik.kisa); return satir ? <EkipDuzenleFormu satir={satir} burolar={g.burolar} onKapat={kapat} /> : null; })() : null}
      {acik?.tur === "pasif" ? <PasifFormu kisa={acik.kisa} ekip={g.ekip} onKapat={kapat} /> : null}
    </section>
  );
}
