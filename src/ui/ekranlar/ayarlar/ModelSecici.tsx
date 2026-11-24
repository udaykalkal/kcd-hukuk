import { useEffect, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { ModelGrubu, ModelSecenekleriOturum } from "../../../oturum/oturum";
import { useOturum } from "../../kancalar";

const EFOR_ADI: Record<string, string> = { low: "Düşük", medium: "Orta", high: "Yüksek", xhigh: "Çok yüksek", max: "En yüksek" };

/** One option carries both the key and the model: the key reference never holds a "|", the model may. */
const degerYaz = (anahtar: string, model: string) => `${anahtar}|${model}`;
const degerOku = (d: string): { anahtar: string; model: string } => {
  const i = d.indexOf("|");
  return { anahtar: d.slice(0, i), model: d.slice(i + 1) };
};

/**
 * The two dropdowns a person may change whenever they like: which key and model answer, and with how much effort. The
 * models are the ones each key's provider lists, one group per key. The choice is kept on this device and used from the
 * next question on.
 */
export function ModelSecici({ dar = false, tazele = 0 }: { dar?: boolean; tazele?: number }) {
  const oturum = useOturum();
  const [sec, setSec] = useState<ModelSecenekleriOturum | null>(null);
  const [ileti, setIleti] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const secim = oturum.modelSecimi;

  useEffect(() => {
    let iptal = false;
    void oturum.islem.modelSecenekleri().then((s) => {
      if (iptal) return;
      setSec(s.ok ? s.deger : null);
      setIleti(s.ok ? (s.deger.bildirim ?? "") : s.kod === "anahtar_yok" ? "Henüz anahtar yok." : hataMetni(s.kod, s.p));
    });
    return () => {
      iptal = true;
    };
    // read when the panel opens and again after a key was added or removed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tazele]);

  async function dene() {
    if (mesgul) return;
    setMesgul(true);
    setIleti("Deneniyor…");
    const s = await oturum.islem.anahtarDene();
    setMesgul(false);
    setIleti(s.ok ? `Çalışıyor${s.deger.model ? ` · ${s.deger.model}` : ""}` : `Çalışmadı. ${hataMetni(s.kod, s.p)}`);
  }

  if (!sec) return dar ? null : <p role="status" className="small faint" style={{ padding: "8px 12px" }}>{ileti || "Modeller okunuyor…"}</p>;
  // an old relay lists no groups: its one list is shown as one group without a key reference
  const gruplar: ModelGrubu[] = sec.gruplar.length ? sec.gruplar : sec.modeller.length ? [{ anahtar: "", kapsam: "kendi", ad: "", saglayici: sec.saglayici, son4: "", varsayilan: sec.varsayilan, modeller: sec.modeller }] : [];
  const etkinGrup = gruplar.find((g) => g.anahtar === (secim.anahtar ?? "")) ?? gruplar[0];
  const etkinModel = secim.model || etkinGrup?.varsayilan || "";
  const model = gruplar.length ? (
    <select className="select" aria-label="Model" value={etkinGrup ? degerYaz(etkinGrup.anahtar, etkinModel) : ""} onChange={(e) => { const o = degerOku(e.target.value); void oturum.islem.modelSecimiYaz({ model: o.model, ...(o.anahtar ? { anahtar: o.anahtar } : {}) }); }}>
      {etkinModel ? null : <option value="">Model seçin</option>}
      {gruplar.map((g) => {
        // a stored model the provider no longer lists stays visible in its own key's group
        const liste = g === etkinGrup && etkinModel && !g.modeller.includes(etkinModel) ? [etkinModel, ...g.modeller] : g.modeller;
        return (
          <optgroup key={g.anahtar} label={`${g.ad || g.saglayici} · ${g.saglayici}`}>
            {liste.length ? liste.map((m) => <option key={m} value={degerYaz(g.anahtar, m)}>{m}</option>) : <option value={degerYaz(g.anahtar, "")} disabled>Model listesi alınamadı</option>}
          </optgroup>
        );
      })}
    </select>
  ) : (
    <input className="input" aria-label="Model" placeholder="Model adını yazın" value={secim.model} onChange={(e) => void oturum.islem.modelSecimiYaz({ model: e.target.value })} />
  );
  const efor = (
    <select className="input" aria-label="Efor" value={secim.efor} onChange={(e) => void oturum.islem.modelSecimiYaz({ efor: e.target.value })}>
      <option value="">Efor: en yüksek (varsayılan)</option>
      {sec.eforlar.map((x) => <option key={x} value={x}>{`Efor: ${EFOR_ADI[x] ?? x}`}</option>)}
    </select>
  );
  if (dar) return <span className="model-sec" style={{ display: "inline-flex", gap: 6 }}>{model}{efor}</span>;
  return (
    <>
      <div className="set-row stack">
        <div className="set-l">
          <div className="set-lt">
            <div className="set-label">Model ve efor</div>
            <div className="set-desc">Modeller her anahtarın sağlayıcısından okunur. Seçim bu cihazda durur; istediğiniz an değiştirin. Efor her modelde yoktur; olmayan modelde yok sayılır.</div>
          </div>
        </div>
        <div className="set-c">
          {model}
          {efor}
          <button type="button" className="btn" disabled={mesgul} onClick={() => void dene()}>Seçimi dene</button>
        </div>
      </div>
      {ileti ? <p role="status" className="small" style={{ padding: "8px 12px" }}>{ileti}</p> : null}
    </>
  );
}
