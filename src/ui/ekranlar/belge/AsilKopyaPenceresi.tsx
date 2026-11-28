import { useState } from "react";
import { asilKopya } from "../../../servis/asilKopya";
import { Pencere } from "../../ds";

type Satir = { eski: string; yeni: string };
const TURLER = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", udf: "application/octet-stream" } as const;

/**
 * "Asıl belgeden kopya" (publish 1.3): the lawyer picks the office's own Word or UDF file from the computer, writes what
 * changes, and downloads a copy that looks exactly like it. Nothing is sent anywhere and nothing is saved by the program.
 */
export function AsilKopyaPenceresi({ onKapat }: { onKapat: () => void }) {
  const [dosya, setDosya] = useState<File | null>(null);
  const [satirlar, setSatirlar] = useState<Satir[]>([{ eski: "", yeni: "" }, { eski: "", yeni: "" }]);
  const [hata, setHata] = useState("");
  const [oldu, setOldu] = useState("");
  const [calisiyor, setCalisiyor] = useState(false);
  const tur = /\.udf$/i.test(dosya?.name ?? "") ? "udf" : /\.docx$/i.test(dosya?.name ?? "") ? "docx" : null;
  const degisen = satirlar.filter((s) => s.eski.trim() !== "" && s.eski !== s.yeni);

  const temizle = () => { setHata(""); setOldu(""); };
  const yaz = (n: number, alan: keyof Satir, v: string) => { temizle(); setSatirlar(satirlar.map((s, i) => (i === n ? { ...s, [alan]: v } : s))); };

  async function indir() {
    if (!dosya || !tur) return;
    temizle();
    setCalisiyor(true);
    try {
      const s = await asilKopya(new Uint8Array(await dosya.arrayBuffer()), tur, degisen);
      if (!s.ok) return setHata(s.neden === "kalinti" ? `Eski yazı belgede kalıyor, kopya verilmedi: ${(s.kalan ?? []).join(", ")}` : "Bu dosya okunamadı.");
      const yok = degisen.filter((_, i) => !s.sayilar[i]).map((d) => d.eski);
      if (yok.length) return setHata(`Belgede bulunamadı: ${yok.join(", ")}. Belgedeki yazılışın aynısını girin.`);
      const ad = `${dosya.name.replace(/\.(docx|udf)$/i, "")} - kopya.${tur}`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([s.veri as BlobPart], { type: TURLER[tur] }));
      a.download = ad;
      a.click();
      URL.revokeObjectURL(a.href);
      setOldu(`İndirildi: ${ad} (${s.sayilar.reduce((t, n) => t + n, 0)} yerde değişti). İmza, izlenen değişiklikler, yorumlar, yazar bilgisi ve önizleme resmi kopyaya alınmadı. Göndermeden önce açıp okuyun.`);
    } finally {
      setCalisiyor(false);
    }
  }

  return (
    <Pencere baslik="Asıl belgeden kopya" onKapat={onKapat} disKapatir={false}>
      <form aria-label="Asıl belgeden kopya" onSubmit={(e) => { e.preventDefault(); void indir(); }}>
        <label className="small" htmlFor="ak-dosya">Asıl belge (Word ya da UDF)</label>
        <input id="ak-dosya" className="input" type="file" accept=".docx,.udf" onChange={(e) => { temizle(); setDosya(e.target.files?.[0] ?? null); }} />
        {dosya && !tur ? <p role="alert" className="small">Yalnız .docx ve .udf dosyaları. Eski .doc dosyasını Word’de bir kez .docx olarak kaydedin.</p> : null}
        <p className="small muted">Değişecek her yazıyı belgedeki gibi girin (ad, T.C. no, adres, tutar, tarih). Biçim aynı kalır.</p>
        {satirlar.map((s, i) => (
          <div className="pencere-2" key={i}>
            <input className="input" aria-label={`${i + 1}. eski yazı`} placeholder="Belgedeki yazı" value={s.eski} onChange={(e) => yaz(i, "eski", e.target.value)} />
            <input className="input" aria-label={`${i + 1}. yeni yazı`} placeholder="Yerine gelecek" value={s.yeni} onChange={(e) => yaz(i, "yeni", e.target.value)} />
          </div>
        ))}
        <button type="button" className="btn link" onClick={() => setSatirlar([...satirlar, { eski: "", yeni: "" }])}>Bir yazı daha ekle</button>
        {hata ? <p role="alert" className="small">{hata}</p> : null}
        {oldu ? <p role="status" className="small">{oldu}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={!tur || degisen.length === 0 || calisiyor}>Kopyayı indir</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
        </div>
      </form>
    </Pencere>
  );
}
