import { enterMi } from "../../ds/klavye";
import { useEffect, useMemo, useState, type DragEvent } from "react";
import { ASISTAN_MODELLERI_AYARI, roller as rolleriOku, type Rol, type RolAdayi } from "../../../oturum/asistanModeller";
import { baslikNorm } from "../../../cekirdek/metin";
import { hataMetni } from "../../../cekirdek/hata";
import { alindi } from "../../../oturum/kayitSonucu";
import type { ModelGrubu } from "../../../oturum/oturum";
import { BekleSatiri, BosAlan, FormAlani, FormIzgara, Pencere, PencereAlt } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { modelAdi } from "./ModelPenceresi";
import { anahtarBulucu, rolSaglayicisi } from "./RollerKarti";
import { adayEkle, ayarMetni, rolKimligiUret } from "./rolDuzenle";

const SAYFA = 100;
interface Secili {
  model: string;
  ucretli: boolean;
}

/**
 * What follows a new office key, in the same window: its models (searched), the ones the office may use ticked and marked
 * Ücretsiz or Ücretli, then each put into a role by dragging (or by the list beside it). Nothing is chosen for the office: a
 * model nobody ticked is never offered to a lawyer, and a ticked one starts "Ücretli".
 */
export function ModelEkleme({ anahtar, onKapat }: { /** The new key's reference, "ofis:<id>". */ anahtar: string; onKapat: () => void }) {
  const o = useOturum();
  const komut = useKomut();
  const [grup, setGrup] = useState<ModelGrubu | null | undefined>(undefined);
  const [tum, setTum] = useState<readonly ModelGrubu[]>([]);
  const [ara, setAra] = useState("");
  const [secili, setSecili] = useState<Secili[]>([]);
  const [adim, setAdim] = useState<"modeller" | "roller">("modeller");
  const [taslak, setTaslak] = useState<Rol[]>(() => rolleriOku(o.magaza));
  const [yeniAd, setYeniAd] = useState("");
  const [surukle, setSurukle] = useState<string | null>(null);
  const [ileti, setIleti] = useState("");

  useEffect(() => {
    let iptal = false;
    void o.islem.modelSecenekleri().then((s) => {
      if (iptal) return;
      const g = s.ok ? s.deger.gruplar : [];
      setTum(g);
      setGrup(g.find((x) => x.anahtar === anahtar) ?? null);
      if (!s.ok) setIleti(hataMetni(s.kod, s.p));
    });
    return () => {
      iptal = true;
    };
    // read once when the window opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saglayici = rolSaglayicisi(grup?.saglayici ?? "diger");
  const q = baslikNorm(ara);
  const uyan = useMemo(() => (grup ? grup.modeller.filter((m) => !q || baslikNorm(`${m} ${modelAdi(undefined, m)}`).includes(q)) : []), [grup, q]);
  const isaretli = (m: string) => secili.find((x) => x.model === m);
  const tikle = (m: string) => setSecili((s) => (s.some((x) => x.model === m) ? s.filter((x) => x.model !== m) : [...s, { model: m, ucretli: true }]));
  const ucretDegis = (m: string) => setSecili((s) => s.map((x) => (x.model === m ? { ...x, ucretli: !x.ucretli } : x)));

  const koy = (rolId: string, model: string) => {
    const s = secili.find((x) => x.model === model);
    if (!s) return;
    setTaslak((t) => t.map((r) => (r.id === rolId ? { ...r, adaylar: adayEkle(r.adaylar, { saglayici, model, ucretli: s.ucretli, ...(grup?.anahtar ? { anahtar: grup.anahtar } : {}) }) } : r)));
  };
  const birak = (e: DragEvent, rolId: string) => {
    e.preventDefault();
    if (surukle) koy(rolId, surukle);
    setSurukle(null);
  };
  const rolAc = () => {
    const ad = yeniAd.trim();
    if (!ad) return;
    setTaslak((t) => [...t, { id: rolKimligiUret(ad, t), ad, varsayilanEfor: "ise_gore", adaylar: [] }]);
    setYeniAd("");
  };
  const kimde = (model: string) => taslak.filter((r) => r.adaylar.some((a) => a.saglayici === saglayici && a.model === model)).map((r) => r.ad);

  async function bitir() {
    const yazilacak = taslak.filter((r) => r.adaylar.length > 0);
    const degisti = JSON.stringify(yazilacak) !== JSON.stringify(rolleriOku(o.magaza));
    if (degisti) {
      const eklenen = (a: RolAdayi) => anahtarBulucu(tum)(a);
      if (!alindi(await komut.calistir("ayarYaz", { anahtar: ASISTAN_MODELLERI_AYARI, deger: ayarMetni(yazilacak, eklenen) }))) return;
    }
    onKapat();
  }

  const govde = (() => {
    if (grup === undefined) return <BekleSatiri sinif="small muted" metin="Modeller okunuyor…" />;
    if (grup === null) return <BosAlan metin={ileti || "Bu anahtarın modelleri okunamadı. Anahtar eklendi; modelleri sonra Roller’den seçebilirsiniz."} boyut="satir" />;
    if (adim === "modeller") {
      return (
        <>
          <p className="small muted">Ofis bu modelleri kullanabilsin diye işaretleyin. Her biri “Ücretli” başlar; ücretsiz olanı siz işaretlersiniz.{grup.ucretsiz?.length ? " Sağlayıcının kendi fiyat sayfasında ücretsiz yazan modellerin yanında bunu belirttik." : ""}</p>
          <FormIzgara>
            <FormAlani etiket="Model" htmlFor="me-ara"><input id="me-ara" className="input" type="search" aria-label="Model ara" placeholder="Model ara" value={ara} onChange={(e) => setAra(e.target.value)} /></FormAlani>
          </FormIzgara>
          <ul className="me-liste" aria-label="Modeller">
            {uyan.slice(0, SAYFA).map((m) => {
              const s = isaretli(m);
              return (
                <li key={m} className="me-satir">
                  <label className="me-ad"><input type="checkbox" checked={!!s} onChange={() => tikle(m)} /> {modelAdi(undefined, m)}{grup.ucretsiz?.includes(m) ? <span className="small muted"> · sağlayıcıya göre ücretsiz</span> : null}</label>
                  {s ? <button type="button" className="btn ghost sm" aria-pressed={!s.ucretli} aria-label={`${modelAdi(undefined, m)}: ${s.ucretli ? "Ücretli, ücretsiz olarak işaretle" : "Ücretsiz, ücretli olarak işaretle"}`} onClick={() => ucretDegis(m)}>{s.ucretli ? "Ücretli" : "Ücretsiz"}</button> : null}
                </li>
              );
            })}
            {uyan.length === 0 ? <li className="small muted">Eşleşen model yok</li> : null}
          </ul>
          {uyan.length > SAYFA ? <p className="small muted">{uyan.length - SAYFA} model daha var; yazarak daraltın.</p> : null}
        </>
      );
    }
    return (
      <>
        <p className="small muted">Bir modeli sürükleyip bir role bırakın; ya da modelin yanındaki listeden rolü seçin.</p>
        <ul className="me-parcalar" aria-label="İşaretlenen modeller">
          {secili.map((s) => (
            <li key={s.model} className="me-parca" draggable onDragStart={() => setSurukle(s.model)} onDragEnd={() => setSurukle(null)}>
              <span className="me-ad">{modelAdi(undefined, s.model)} <span className="small muted">{s.ucretli ? "Ücretli" : "Ücretsiz"}</span></span>
              <select className="select sm" aria-label={`${modelAdi(undefined, s.model)} için rol`} value="" onChange={(e) => { if (e.target.value) koy(e.target.value, s.model); }}>
                <option value="">Role koy…</option>
                {taslak.map((r) => <option key={r.id} value={r.id}>{r.ad}</option>)}
              </select>
              {kimde(s.model).length ? <span className="small muted">{kimde(s.model).join(", ")}</span> : null}
            </li>
          ))}
        </ul>
        <div className="me-roller" role="group" aria-label="Roller">
          {taslak.map((r) => (
            <div key={r.id} className={`me-rol${surukle ? " hedef" : ""}`} role="group" aria-label={`${r.ad} rolü`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => birak(e, r.id)}>
              <strong>{r.ad}</strong>
              <span className="small muted">{r.adaylar.length ? r.adaylar.map((a) => modelAdi(undefined, a.model)).join(" → ") : "Model bırakın"}</span>
            </div>
          ))}
        </div>
        <FormIzgara>
          <FormAlani etiket="Yeni rol" htmlFor="me-yeni-rol">
            <div className="me-yeni">
              <input id="me-yeni-rol" className="input" aria-label="Yeni rolün adı" placeholder="Yeni rol adı" value={yeniAd} onChange={(e) => setYeniAd(e.target.value)} onKeyDown={(e) => { if (enterMi(e)) { e.preventDefault(); rolAc(); } }} />
              <button type="button" className="btn" disabled={!yeniAd.trim()} onClick={rolAc}>Rol aç</button>
            </div>
          </FormAlani>
        </FormIzgara>
      </>
    );
  })();

  const alt = grup && adim === "modeller"
    ? <PencereAlt onVazgec={onKapat} vazgec="Şimdilik geç" eylem={secili.length ? `${secili.length} model · Devam` : "Devam"} onEylem={() => setAdim("roller")} devreDisi={secili.length === 0} />
    : grup && adim === "roller"
      ? <PencereAlt onVazgec={() => setAdim("modeller")} vazgec="Geri" eylem="Bitti" onEylem={() => void bitir()} calisiyor={komut.calisiyor} />
      : <PencereAlt onVazgec={onKapat} vazgec="Kapat" />;
  return (
    <Pencere baslik="Anahtarın modelleri" {...(grup ? { altBaslik: grup.ad || grup.saglayici } : {})} onKapat={onKapat} boyut="M" disKapatir={false} alt={alt}>
      <div className="me-govde">{govde}</div>
    </Pencere>
  );
}
