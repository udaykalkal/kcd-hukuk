import { BolumKabi } from "./BolumKabi";
import { useState } from "react";
import { ekDosyasiYap } from "../../../servis/ekDosyasi";
export function EkDosyasi({ dosya, duz = false }: { dosya: string; duz?: boolean }) {
  const [ekler, setEkler] = useState<{ dosya: File; sayfa: string }[]>([]);
  const [mesaj, setMesaj] = useState("");
  const [busy, setBusy] = useState(false);
  function tasi(i: number, j: number) {
    const y = [...ekler];
    const e = y.splice(i, 1)[0];
    if (e) y.splice(j, 0, e);
    setEkler(y);
  }
  async function indir() {
    setBusy(true);
    setMesaj("");
    try {
      const bytes = await ekDosyasiYap(dosya, ekler);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = (dosya || "Dosyasız") + "-ekler.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMesaj("Ek paketi ve SHA-256 dosya listesi indirildi.");
    } catch (e) {
      setMesaj(e instanceof Error ? e.message : "Ek paketi hazırlanamadı.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <BolumKabi baslik="Ekleri sırala ve paketle" duz={duz}>
      <p className="hint">
        Sıra ve sayfa bilgisi ek listesine yazılır. Pakette her asıl dosya seçildiği biçimde yer alır.
      </p>
      <label>
        Ek dosyaları
        <input
          type="file"
          multiple
          disabled={busy}
          onChange={(e) => {
            setEkler([...ekler, ...Array.from(e.target.files ?? []).map((dosya) => ({ dosya, sayfa: "" }))]);
            e.target.value = "";
          }}
        />
      </label>
      <ol>
        {ekler.map((e, i) => (
          <li key={i}>
            {e.dosya.name}
            <label>
              Sayfa aralığı / açıklama
              <input
                value={e.sayfa}
                disabled={busy}
                onChange={(v) => setEkler(ekler.map((x, n) => (n === i ? { ...x, sayfa: v.target.value } : x)))}
              />
            </label>
            <button className="btn sm" disabled={busy || !i} onClick={() => tasi(i, i - 1)}>
              Yukarı
            </button>
            <button className="btn sm" disabled={busy || i === ekler.length - 1} onClick={() => tasi(i, i + 1)}>
              Aşağı
            </button>
            <button className="btn sm" disabled={busy} onClick={() => setEkler(ekler.filter((_, n) => n !== i))}>
              Listeden çıkar
            </button>
          </li>
        ))}
      </ol>
      <button className="btn" disabled={busy || !ekler.length} onClick={() => void indir()}>
        Ek paketini indir
      </button>
      <p role="status">{mesaj}</p>
    </BolumKabi>
  );
}
