import { useState } from "react";
import { type Taslak } from "../../../alan/belge/sorgular";
import { sablonAlanlariniIsaretle } from "../../../servis/korunanSablon";
export function SablonAlanlari({ t, oku }: { t: Taslak; oku: () => Promise<Uint8Array> }) {
  const [alanlar, setAlanlar] = useState([{ eski: "", ad: "" }]);
  const [onerilen, setOnerilen] = useState<{ sonuc: Uint8Array; adet: number[] } | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [mesgul, setMesgul] = useState(false);
  function degistir(l: typeof alanlar) {
    setAlanlar(l);
    setOnerilen(null);
    setMesaj("");
  }
  async function dogrula() {
    if (!t.asil) return;
    setMesgul(true);
    setMesaj("");
    try {
      setOnerilen(await sablonAlanlariniIsaretle(await oku(), t.asil, alanlar));
    } catch (e) {
      setMesaj(e instanceof Error ? e.message : "Şablon hazırlanamadı.");
    } finally {
      setMesgul(false);
    }
  }
  function indir() {
    if (!onerilen || !t.asil) return;
    const url = URL.createObjectURL(new Blob([new Uint8Array(onerilen.sonuc)]));
    const a = document.createElement("a");
    a.href = url;
    a.download = t.ad + "-alanli." + t.asil.tur;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <details>
      <summary>Bu kopyadan alanlı şablon hazırla</summary>
      <p>
        Asıl metinden değişecek ifadeleri aynen girin. Aynı ifade bütün geçtiği yerlerde tek alana bağlanır.
        İndirdiğiniz ana nüshayı ofis şablon klasörüne koyarak yeniden kullanabilirsiniz.
      </p>
      {alanlar.map((a, i) => (
        <fieldset key={i} disabled={mesgul}>
          <legend>Alan {i + 1}</legend>
          {(["eski", "ad"] as const).map((k) => (
            <label key={k}>
              {k === "eski" ? "Asıl metindeki ifade" : "Alan adı"}
              <input
                className="input"
                value={a[k]}
                onChange={(e) => degistir(alanlar.map((x, n) => (i === n ? { ...x, [k]: e.target.value } : x)))}
              />
            </label>
          ))}
          {alanlar.length > 1 && (
            <button className="btn sm" onClick={() => degistir(alanlar.filter((_, n) => n !== i))}>
              Alanı çıkar
            </button>
          )}
        </fieldset>
      ))}
      <button
        className="btn"
        disabled={mesgul || alanlar.length >= 100}
        onClick={() => degistir([...alanlar, { ad: "", eski: "" }])}
      >
        Alan ekle
      </button>
      <button
        className="btn"
        disabled={mesgul || alanlar.some((a) => !a.ad.trim() || !a.eski.trim())}
        onClick={() => void dogrula()}
      >
        Eşleşmeleri kontrol et
      </button>
      {onerilen && (
        <>
          <ul>
            {alanlar.map((a, i) => (
              <li key={i}>
                {a.eski} → {"{{" + a.ad + "}}"} · {onerilen.adet[i]} eşleşme
              </li>
            ))}
          </ul>
          <button className="btn primary" onClick={indir}>
            Alanlı şablonu indir
          </button>
        </>
      )}
      <p role="status">{mesaj}</p>
    </details>
  );
}
