import { useEffect, useId, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { AnahtarDurumu, AnahtarOzeti } from "../../../oturum/oturum";
import { Pencere } from "../../ds";
import { useOturum } from "../../kancalar";
import { ModelSecici } from "./ModelSecici";

type Kapsam = "kendi" | "ofis";
type Sonuc = { durum: "deneniyor" | "iyi" | "kotu"; metin: string };
const BOS_FORM = { anahtar: "", ad: "", saglayici: "", taban: "" };

/**
 * The model keys: the person's own and the office's (owners manage those), kept at the host. A key is typed once, in a
 * window, and never shown again: a row knows only the provider, the name given, the last four characters and the day it
 * was added. Several keys may stand side by side; each is tried and removed on its own row.
 */
export function Anahtarlar() {
  const oturum = useOturum();
  const [durum, setDurum] = useState<AnahtarDurumu | null>(null);
  const [ileti, setIleti] = useState("");
  const [tazele, setTazele] = useState(0);
  const [ekle, setEkle] = useState<Kapsam | null>(null);
  const [form, setForm] = useState(BOS_FORM);
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [onay, setOnay] = useState("");
  const [sonuc, setSonuc] = useState<Record<string, Sonuc>>({});
  const kimlik = useId();

  async function yukle() {
    const s = await oturum.islem.anahtarDurumu();
    if (s.ok) setDurum(s.deger);
    else setIleti(hataMetni(s.kod, s.p));
  }
  useEffect(() => {
    void yukle();
    // read once when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parametre = (p?: Record<string, string>) => ({ azami: String(durum?.azami ?? ""), ...p });
  const ref = (kapsam: Kapsam, o: AnahtarOzeti) => `${kapsam}:${o.id}`;

  function ac(kapsam: Kapsam) {
    setForm(BOS_FORM);
    setHata("");
    setEkle(kapsam);
  }

  async function kaydet() {
    if (!ekle || !form.anahtar.trim() || mesgul) return;
    setMesgul(true);
    setHata("");
    const s = await oturum.islem.anahtarKoy(form.anahtar, ekle, { ...(form.ad.trim() ? { ad: form.ad.trim() } : {}), ...(form.saglayici ? { saglayici: form.saglayici } : {}), ...(form.saglayici === "diger" && form.taban.trim() ? { taban: form.taban.trim() } : {}) });
    setMesgul(false);
    // a refusal keeps what was typed, the key included, so it can be corrected
    if (!s.ok) {
      setHata(hataMetni(s.kod, parametre(s.p)));
      return;
    }
    // saved: the key leaves this page's memory with the window
    setForm(BOS_FORM);
    setEkle(null);
    setIleti("Anahtar eklendi. Bir daha gösterilmez. Şimdi “Dene”ye basın.");
    await yukle();
    setTazele((n) => n + 1);
  }

  async function kaldir(kapsam: Kapsam, o: AnahtarOzeti) {
    if (mesgul) return;
    setMesgul(true);
    setOnay("");
    const s = await oturum.islem.anahtarSil(kapsam, o.id || undefined);
    setMesgul(false);
    setIleti(s.ok ? "Kaldırıldı." : `Kaldırılmadı. ${hataMetni(s.kod, parametre(s.p))}`);
    await yukle();
    setTazele((n) => n + 1);
  }

  async function dene(kapsam: Kapsam, o: AnahtarOzeti) {
    const r = ref(kapsam, o);
    if (sonuc[r]?.durum === "deneniyor") return;
    setSonuc((x) => ({ ...x, [r]: { durum: "deneniyor", metin: "Deneniyor…" } }));
    // this key and its own default model, not the choice stored for questions
    const s = await oturum.islem.anahtarDene({ anahtar: r, model: o.model, efor: "" });
    setSonuc((x) => ({ ...x, [r]: s.ok ? { durum: "iyi", metin: `Çalışıyor${s.deger.model ? ` · ${s.deger.model}` : ""}` } : { durum: "kotu", metin: hataMetni(s.kod, parametre(s.p)) } }));
  }

  const adi = (id: string) => durum?.saglayicilar.find((x) => x.id === id)?.ad ?? id;
  const satir = (kapsam: Kapsam, o: AnahtarOzeti, yonet: boolean) => {
    const r = ref(kapsam, o);
    const s = sonuc[r];
    return (
      <li key={r} className="row tall">
        <span className={`an-nokta ${s?.durum === "iyi" ? "iyi" : s?.durum === "kotu" ? "kotu" : ""}`} aria-hidden="true" />
        <div className="main">
          <span className="t">{o.ad || adi(o.saglayici)}</span>
          <span className="s">{`${adi(o.saglayici)} · …${o.son4} · ${o.tarih}`}</span>
        </div>
        {s ? <span role="status" className="small an-sonuc">{s.metin}</span> : null}
        {yonet ? (
          <div className="end">
            {onay === r ? (
              <>
                <span className="small">Kaldırılsın mı?</span>
                <button type="button" className="btn sm" disabled={mesgul} onClick={() => void kaldir(kapsam, o)}>Evet</button>
                <button type="button" className="btn sm ghost" onClick={() => setOnay("")}>Vazgeç</button>
              </>
            ) : (
              <>
                <button type="button" className="btn sm" disabled={s?.durum === "deneniyor"} aria-label={`${o.ad || adi(o.saglayici)} anahtarını dene`} onClick={() => void dene(kapsam, o)}>Dene</button>
                <button type="button" className="btn sm ghost" aria-label={`${o.ad || adi(o.saglayici)} anahtarını kaldır`} onClick={() => setOnay(r)}>Kaldır</button>
              </>
            )}
          </div>
        ) : null}
      </li>
    );
  };

  const kendi = durum?.kendiListe ?? [];
  const ofis = durum?.ofisListe ?? [];
  const yonetici = durum?.yonetici === true;
  return (
    <>
      <section className="set-group">
        <div className="set-gh">
          <h3 className="card-t">Model anahtarları</h3>
        </div>
        <div className="card set-card">
          <p className="small faint" style={{ padding: "8px 12px" }}>Anahtarlar ofisin Google Cloud kasasında şifreli durur; tarayıcıya ve tablolara yazılmaz, eklendikten sonra kimse göremez.</p>
          <div className="set-row stack">
            <div className="set-l">
              <div className="set-lt">
                <div className="set-label">Anahtarlarım</div>
              </div>
              <button type="button" className="btn sm primary" onClick={() => ac("kendi")}>Anahtar ekle</button>
            </div>
            {kendi.length ? <ul className="rows">{kendi.map((o) => satir("kendi", o, true))}</ul> : <p className="small faint">Henüz anahtarınız yok. Ofis anahtarı varsa o kullanılır.</p>}
          </div>
          <div className="set-row stack">
            <div className="set-l">
              <div className="set-lt">
                <div className="set-label">Ofis anahtarları</div>
              </div>
              {yonetici ? <button type="button" className="btn sm" onClick={() => ac("ofis")}>Ofis anahtarı ekle</button> : null}
            </div>
            {ofis.length ? <ul className="rows">{ofis.map((o) => satir("ofis", o, yonetici))}</ul> : <p className="small faint">{kendi.length ? "Ofis anahtarı yok." : "Model anahtarı yok. Asistan soru göndermez."}</p>}
            {yonetici ? null : <p className="small faint">Ofis anahtarlarını yönetici yönetir.</p>}
          </div>
          <ModelSecici tazele={tazele} />
          {ileti ? <p role="status" className="small" style={{ padding: "8px 12px" }}>{ileti}</p> : null}
        </div>
      </section>
      {ekle ? (
        <Pencere baslik={ekle === "ofis" ? "Ofis anahtarı ekle" : "Anahtar ekle"} onKapat={() => { setEkle(null); setForm(BOS_FORM); }} disKapatir={false} boyut="dar">
          <form className="an-form" onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
            <div className="field">
              <label htmlFor={`${kimlik}-a`}>Anahtar</label>
              <input id={`${kimlik}-a`} className="input" type="password" autoComplete="off" value={form.anahtar} onChange={(e) => setForm({ ...form, anahtar: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`${kimlik}-d`}>Ad</label>
              <input id={`${kimlik}-d`} className="input" placeholder="ör. NVIDIA (ofis)" value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`${kimlik}-s`}>Sağlayıcı</label>
              <select id={`${kimlik}-s`} className="select" value={form.saglayici} onChange={(e) => setForm({ ...form, saglayici: e.target.value })}>
                <option value="">Otomatik tanı</option>
                {(durum?.saglayicilar ?? []).filter((x) => x.id !== "diger" || yonetici).map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
              </select>
            </div>
            {form.saglayici === "diger" ? (
              <div className="field">
                <label htmlFor={`${kimlik}-t`}>Sağlayıcı adresi</label>
                <input id={`${kimlik}-t`} className="input" placeholder="https://…/v1" value={form.taban} onChange={(e) => setForm({ ...form, taban: e.target.value })} />
              </div>
            ) : null}
            {hata ? <p role="alert" className="small an-hata">{hata}</p> : null}
            <div className="an-dugmeler">
              <button type="button" className="btn ghost" onClick={() => { setEkle(null); setForm(BOS_FORM); }}>Vazgeç</button>
              <button type="submit" className="btn primary" disabled={mesgul || !form.anahtar.trim()}>Kaydet</button>
            </div>
          </form>
        </Pencere>
      ) : null}
    </>
  );
}
