import { useState, type FormEvent } from "react";
import { SABLONLAR, type KagitDosya, type Sablon } from "../../../alan/belge/sorgular";
import { FormAlt, type YeniFormOz } from "../ortak/FormAlt";
import { taslakAc } from "./taslakDurum";

/** The kind and the short instruction of a new draft; `yaz` opens the draft for the dosya, or says what is missing. */
function useBelgeTaslagi(dosya: KagitDosya, zaman: string, kim: string, onAc: (id: string) => void) {
  const [sablon, setSablon] = useState<Sablon>("Şablonsuz");
  const [talimat, setTalimat] = useState("");
  const [hata, setHata] = useState("");
  function yaz() {
    if (talimat.trim().length < 3) {
      setHata("Kısa bir talimat yazın.");
      return;
    }
    const taslak = taslakAc(dosya, sablon, talimat, zaman, kim);
    onAc(taslak.id);
  }
  return { sablon, setSablon, talimat, setTalimat, hata, yaz };
}

type Taslagi = ReturnType<typeof useBelgeTaslagi>;

/** The kind of paper and the short instruction: the same two questions on the dosya page and in the Yeni window. */
function BelgeAlanlari({ t }: { t: Taslagi }) {
  return (
    <>
      <div>
        <div className="section-t">Tür</div>
        <div className="choices two">
          {SABLONLAR.map((ad) => (
            <button key={ad} type="button" className="choice tpl" aria-pressed={t.sablon === ad} onClick={() => t.setSablon(ad)}>
              <span className="grow"><span className="t">{ad}</span><span className="s">{ad === "Şablonsuz" ? "Boş iskelet" : "Ofis iskeleti"}</span></span>
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="yeni-talimat">Kısa talimat</label>
        <textarea id="yeni-talimat" className="textarea" rows={3} value={t.talimat} onChange={(e) => t.setTalimat(e.target.value)} />
        <p className="hint">Hiçbir belge işaretli değil. Taslak dosya bilgilerinden kurulur.</p>
        {t.hata ? <p className="err">{t.hata}</p> : null}
      </div>
    </>
  );
}

export function YeniBelge({
  dosya,
  zaman,
  kim,
  onKapat,
  onAc,
}: {
  dosya: KagitDosya;
  zaman: string;
  kim: string;
  onKapat: () => void;
  onAc: (id: string) => void;
}) {
  const t = useBelgeTaslagi(dosya, zaman, kim, onAc);
  return (
    <div className="sheet open" role="dialog" aria-label="Yeni belge">
      <div className="sheet-h">
        <h2>Yeni belge<span className="sub">Bu dosya. İşaretlenen belge yok.</span></h2>
        <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
      </div>
      <div className="sheet-b">
        <div className="field">
          <span className="label">Dosya</span>
          <p>{dosya.kayitNo}{dosya.konu ? ` · ${dosya.konu}` : ""}</p>
        </div>
        <BelgeAlanlari t={t} />
      </div>
      <div className="sheet-f">
        <span className="grow" />
        <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
        <button type="button" className="btn primary" onClick={t.yaz}>Taslağı aç</button>
      </div>
    </div>
  );
}

/** "Yeni belge" in the Yeni window: the same two questions; the draft opens on the dosya page. */
export function YeniBelgeFormu({ dosya, zaman, kim, onAc, onBitti, onKapat }: { dosya: KagitDosya | null; zaman: string; kim: string; onAc: (id: string, dosyaNo: string) => void } & Pick<YeniFormOz, "onBitti" | "onKapat">) {
  const bos: KagitDosya = { tur: "dava", kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };
  const t = useBelgeTaslagi(dosya ?? bos, zaman, kim, (id) => {
    onAc(id, dosya?.kayitNo ?? "");
    onBitti({ etkinlik: null });
  });
  function gonder(e: FormEvent) {
    e.preventDefault();
    t.yaz();
  }
  return (
    <form onSubmit={gonder} aria-label="Yeni belge">
      <BelgeAlanlari t={t} />
      <FormAlt dugme="Taslağı aç" mesgul={false} devre={!dosya} ipucu="Önce hangi dosya olduğunu seçin." onKapat={onKapat} />
    </form>
  );
}
