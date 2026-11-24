import { useMemo, useState, type FormEvent } from "react";
import { belgeGorunumu, type BelgeSatiri } from "../../../oturum/belgeVeri";
import { Ikon } from "../../app/Ikon";
import { Pencere } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { taslaklarOku } from "./taslakDurum";

type Acik = { tur: "gonderildi"; no: string } | { tur: "duzenle"; no: string } | { tur: "sil"; no: string } | null;

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

function Cerceve({ baslik, dugme, mesgul, onGonder, onKapat, children }: { baslik: string; dugme: string; mesgul: boolean; onGonder: () => Promise<boolean>; onKapat: () => void; children: React.ReactNode }) {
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

function GonderildiFormu({ satir, bugun, onKapat }: { satir: BelgeSatiri; bugun: string; onKapat: () => void }) {
  const komut = useKomut();
  const [kanal, setKanal] = useState("");
  const [tarih, setTarih] = useState(bugun);
  return (
    <Cerceve baslik="Gönderildi olarak işaretle" dugme="İşaretle" mesgul={komut.calisiyor} onKapat={onKapat} onGonder={async () => {
      const y = await komut.calistir("belgeGonderildi", { kayitNo: satir.kayitNo ?? "", tarih, kanal });
      return !!y && y.yanit.durum !== "reddedildi";
    }}>
      <p className="small">{satir.ad}. Gmail yalnız taslak yapar; gönderildiğini siz işaretlersiniz.</p>
      <div className="pencere-2">
        <div>
          <label className="small" htmlFor="bg-kanal">Kanal</label>
          <input id="bg-kanal" className="input" placeholder="UYAP, e-posta, posta…" value={kanal} onChange={(e) => setKanal(e.target.value)} />
        </div>
        <div>
          <label className="small" htmlFor="bg-tarih">Tarih</label>
          <input id="bg-tarih" className="input" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />
        </div>
      </div>
    </Cerceve>
  );
}

function DuzenleFormu({ satir, onKapat }: { satir: BelgeSatiri; onKapat: () => void }) {
  const komut = useKomut();
  const [alan, setAlan] = useState("ad");
  const [deger, setDeger] = useState(satir.ad);
  const sec = (a: string) => {
    setAlan(a);
    setDeger(a === "ad" ? satir.ad : a === "tur" ? satir.tur : (satir.dosya ?? ""));
  };
  return (
    <Cerceve baslik="Belge bilgisini düzelt" dugme="Kaydet" mesgul={komut.calisiyor} onKapat={onKapat} onGonder={async () => {
      const y = await komut.calistir("belgeAlanDuzenle", { kayitNo: satir.kayitNo ?? "", alan, deger: alan === "dosya" && deger.trim() === "" ? null : deger });
      return !!y && y.yanit.durum !== "reddedildi";
    }}>
      <label className="small" htmlFor="bd-alan">Alan</label>
      <select id="bd-alan" className="select" value={alan} onChange={(e) => sec(e.target.value)}>
        <option value="ad">Ad</option>
        <option value="tur">Tür</option>
        <option value="dosya">Dosya (boş = dosyasız)</option>
      </select>
      <label className="small" htmlFor="bd-deger">Yeni değer</label>
      <input id="bd-deger" className="input" value={deger} onChange={(e) => setDeger(e.target.value)} />
    </Cerceve>
  );
}

/** The Belgeler list: the saved documents of the office (BELGE KAYITLARI) with the drafts of this session; no document text is stored in a sheet. */
export function BelgeListesi({ bugun }: { bugun: string }) {
  const o = useOturum();
  const komut = useKomut();
  const [arama, setArama] = useState("");
  const [durum, setDurum] = useState("");
  const [acik, setAcik] = useState<Acik>(null);
  const bellek = taslaklarOku().map((t) => ({ id: t.id, ad: t.ad, dosyaNo: t.dosyaNo }));
  const g = useMemo(() => (o.magaza && o.profil ? belgeGorunumu(o.magaza, bellek, o.profil.kisa, { arama, durum }) : null), [o.magaza, o.profil, arama, durum, bellek.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const secili = g?.satirlar.find((s) => acik && s.kayitNo === acik.no);
  const kapat = () => setAcik(null);
  if (!g) {
    return (
      <div className="empty">
        <div className="art neutral"><Ikon ad="file" /></div>
        <h3>Kayıtlı belge yok</h3>
        <p role="status">Önce tablolara bağlanın. Taslak bu ekranda kalır.</p>
      </div>
    );
  }
  return (
    <>
      <div className="toolbar">
        <input className="input" aria-label="Belge ara" placeholder="Ara" value={arama} onChange={(e) => setArama(e.target.value)} />
        <select className="select" aria-label="Durum" value={durum} onChange={(e) => setDurum(e.target.value)}>
          <option value="">Tümü</option>
          <option value="Kaydedilmedi">Kaydedilmedi</option>
          <option value="Taslak">Taslak</option>
          <option value="Gönderildi">Gönderildi</option>
        </select>
      </div>
      <div className="grid-box">
        <table className="grid">
          <thead><tr>{["Ad", "Tür", "Dosya", "Durum", "Kim", ""].map((b, i) => <th key={i}><div className="th">{b}</div></th>)}</tr></thead>
          <tbody>
            {g.satirlar.length > 0 ? g.satirlar.map((s) => (
              <tr key={s.kayitNo ?? s.taslakId}>
                <td>{s.ad}</td>
                <td>{s.tur}</td>
                <td>{s.dosyaEtiketi}</td>
                <td>{s.durum}{s.gonderim ? ` · ${trGun(s.gonderim)}${s.kanal ? ` · ${s.kanal}` : ""}` : ""}</td>
                <td>{s.kim}</td>
                <td>
                  {s.kayitNo ? (
                    <>
                      {s.durum === "Taslak" ? <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "gonderildi", no: s.kayitNo ?? "" })}>Gönderildi</button> : null}
                      <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "duzenle", no: s.kayitNo ?? "" })}>Düzelt</button>
                      <button type="button" className="btn ghost sm" disabled={!s.taslakVar} title={s.taslakVar ? "" : "Gönderilmiş belge silinmez"} onClick={() => setAcik({ tur: "sil", no: s.kayitNo ?? "" })}>Taslağı sil</button>
                    </>
                  ) : <span className="small muted">Drive'a kaydedilince satır olur</span>}
                </td>
              </tr>
            )) : <tr><td colSpan={6}><div className="empty"><h3>Belge yok</h3></div></td></tr>}
          </tbody>
        </table>
      </div>
      {acik?.tur === "gonderildi" && secili ? <GonderildiFormu satir={secili} bugun={bugun} onKapat={kapat} /> : null}
      {acik?.tur === "duzenle" && secili ? <DuzenleFormu satir={secili} onKapat={kapat} /> : null}
      {acik?.tur === "sil" && secili ? (
        <Cerceve baslik="Taslağı sil" dugme="Sil" mesgul={komut.calisiyor} onKapat={kapat} onGonder={async () => {
          const y = await komut.calistir("belgeSil", { kayitNolar: [acik.no] });
          return !!y && y.yanit.durum !== "reddedildi";
        }}>
          <p className="small">{secili.ad}: kayıt silinir; Drive'daki dosyaya dokunulmaz.</p>
        </Cerceve>
      ) : null}
    </>
  );
}
