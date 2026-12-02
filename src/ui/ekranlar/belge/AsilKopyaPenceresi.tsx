import { useState } from "react";
import { muvekkilSatirlari } from "../../../alan/dosya/sorgular";
import { kurusOku } from "../../../cekirdek/para";
import { tutarYazi } from "../../../cekirdek/sayiYazi";
import { bugun } from "../../../cekirdek/tarih";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { asilAlanlar, asilKopya, type Degisiklik } from "../../../servis/asilKopya";
import { DosyaAlani, Pencere } from "../../ds";
import { useSorgu } from "../../kancalar";
import { useOturumOpsiyonel } from "../../kancalar/OturumBaglami";

/** An old Word file (.doc), which the picker does not take. */
const eskiMi = (f: File | undefined): boolean => /\.doc$/i.test(f?.name ?? "");

type Satir = { eski: string; yeni: string };
const TURLER = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", udf: "application/octet-stream" } as const;
const TUTAR = ":tutar";
const etiket = (alan: string) => alan.replace(TUTAR, "").trim();
/** An amount field's words, or "" while what is typed is not an amount. */
const tutar = (v: string): string => {
  const k = kurusOku(v);
  return v.trim() && k.ok && k.deger > 0 ? tutarYazi(k.deger) : "";
};
/** What of a client's record fills which field name. */
const KAYITTAN: Record<string, string> = { "müvekkil": "ad", "müvekkil adı": "ad", "adres": "adres", "telefon": "telefon", "e-posta": "eposta", "t.c. kimlik no": "vergi" };

/** "Müvekkilden doldur": the chosen client's name, address, phone, e-mail and identity number go into the fields of those names. */
function MuvekkildenDoldur({ onSec }: { onSec: (kayit: Record<string, string>) => void }) {
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const liste = muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).filter((m) => (m.ad ?? "") !== "").sort((a, b) => (a.ad ?? "").localeCompare(b.ad ?? "", "tr"));
  if (liste.length === 0) return null;
  return (
    <>
      <label className="small" htmlFor="ak-muvekkil">Müvekkilden doldur</label>
      <select id="ak-muvekkil" className="select" defaultValue="" onChange={(e) => { const m = liste.find((x) => x.kayit === e.target.value); if (m) onSec(m); }}>
        <option value="">—</option>
        {liste.map((m) => <option key={m.kayit} value={m.kayit}>{m.ad}</option>)}
      </select>
    </>
  );
}

/**
 * "Asıl belgeden kopya" (publish 1.3, 1.4): the lawyer picks the office's own Word or UDF file from the computer and gets
 * a copy that looks exactly like it. A model that marks its changing places as {{name}} asks for each of them (all are
 * required; a name ending in ":tutar" is written in figures and words); any other file takes "old words → new words".
 * Nothing is sent anywhere and nothing is saved by the program.
 */
export function AsilKopyaPenceresi({ onKapat }: { onKapat: () => void }) {
  const oturum = useOturumOpsiyonel();
  const [dosya, setDosya] = useState<File | null>(null);
  const [alanlar, setAlanlar] = useState<string[]>([]);
  const [degerler, setDegerler] = useState<Record<string, string>>({});
  const [satirlar, setSatirlar] = useState<Satir[]>([{ eski: "", yeni: "" }, { eski: "", yeni: "" }]);
  const [hata, setHata] = useState("");
  const [oldu, setOldu] = useState("");
  const [calisiyor, setCalisiyor] = useState(false);
  // the shared file field refuses an old Word file in its own short sentence; under it the way on stays here (19-F1-04)
  const [eskiWord, setEskiWord] = useState(false);
  const tur = /\.udf$/i.test(dosya?.name ?? "") ? "udf" : /\.docx$/i.test(dosya?.name ?? "") ? "docx" : null;
  const model = alanlar.length > 0;
  const yazilacak = (a: string): string => (a.endsWith(TUTAR) ? tutar(degerler[a] ?? "") : (degerler[a] ?? "").trim());
  const degisen: Degisiklik[] = model ? alanlar.map((a) => ({ eski: `{{${a}}}`, yeni: yazilacak(a) })) : satirlar.filter((s) => s.eski.trim() !== "" && s.eski !== s.yeni);
  const hazir = tur !== null && degisen.length > 0 && (!model || degisen.every((d) => d.yeni !== ""));

  const temizle = () => { setHata(""); setOldu(""); };
  const yaz = (n: number, alan: keyof Satir, v: string) => { temizle(); setSatirlar(satirlar.map((s, i) => (i === n ? { ...s, [alan]: v } : s))); };

  async function sec(f: File | null) {
    temizle();
    setEskiWord(false);
    setDosya(f);
    setAlanlar([]);
    const t = /\.udf$/i.test(f?.name ?? "") ? "udf" : /\.docx$/i.test(f?.name ?? "") ? "docx" : null;
    if (!f || !t) return;
    const bulunan = await asilAlanlar(new Uint8Array(await f.arrayBuffer()), t);
    const gun = bugun(new Date()).split("-").reverse().join(".");
    setDegerler(Object.fromEntries(bulunan.filter((a) => etiket(a).toLocaleLowerCase("tr") === "tarih").map((a) => [a, gun])));
    setAlanlar(bulunan);
  }

  function muvekkilden(m: Record<string, string>) {
    temizle();
    setDegerler((once) => {
      const yeni = { ...once };
      for (const a of alanlar) {
        const ad = etiket(a).toLocaleLowerCase("tr");
        const kaynak = KAYITTAN[ad];
        if (!kaynak) continue;
        const v = (m[kaynak] ?? "").trim();
        // the tax number field of a person holds their eleven-digit identity number; a company's ten digits are not one
        yeni[a] = kaynak === "vergi" && v.replace(/\D/g, "").length !== 11 ? "" : v;
      }
      return yeni;
    });
  }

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
      setOldu(`İndirildi: ${ad} (${s.sayilar.reduce((t, n) => t + n, 0)} yerde değişti). İmza, izlenen değişiklikler, yorumlar, yazar bilgisi ve önizleme resmi kopyaya alınmadı. Göndermeden önce açıp okuyun; sayfa sayısı yazılıysa denetleyin.`);
    } finally {
      setCalisiyor(false);
    }
  }

  return (
    <Pencere baslik="Asıl belgeden kopya" onKapat={onKapat} disKapatir={false}>
      <form aria-label="Asıl belgeden kopya" onSubmit={(e) => { e.preventDefault(); if (hazir) void indir(); }}>
        <label className="small" htmlFor="ak-dosya">Asıl belge (Word ya da UDF)</label>
        <div onChangeCapture={(e) => setEskiWord(eskiMi((e.target as HTMLInputElement).files?.[0]))} onDropCapture={(e) => setEskiWord(eskiMi(e.dataTransfer.files[0]))}>
          <DosyaAlani id="ak-dosya" etiket="Asıl belge" dosya={dosya} onDegis={(f) => void sec(f)} kabul=".docx,.udf" />
        </div>
        {eskiWord && !dosya ? <p className="small muted">Eski Word dosyasını Word’de açın, “Farklı kaydet” ile .docx olarak kaydedin, sonra yeniden seçin.</p> : null}
        {dosya && !tur ? <p role="alert" className="small">Yalnız .docx ve .udf dosyaları. Eski .doc dosyasını Word’de bir kez .docx olarak kaydedin.</p> : null}
        {model ? (
          <>
            <p className="small muted">Bu modelde {alanlar.length} alan var; hepsi doldurulur.</p>
            {oturum ? <MuvekkildenDoldur onSec={muvekkilden} /> : null}
            {alanlar.map((a, i) => (
              <div key={a}>
                <label className="small" htmlFor={`ak-alan-${i}`}>{etiket(a)}</label>
                <input id={`ak-alan-${i}`} className="input" {...(a.endsWith(TUTAR) ? { inputMode: "decimal" as const } : {})} value={degerler[a] ?? ""} onChange={(e) => { temizle(); setDegerler({ ...degerler, [a]: e.target.value }); }} />
                {a.endsWith(TUTAR) && (degerler[a] ?? "").trim() ? <p className="small muted">{tutar(degerler[a] ?? "") || "Tutarı rakamla yazın."}</p> : null}
              </div>
            ))}
          </>
        ) : (
          <>
            <p className="small muted">Değişecek her yazıyı belgedeki gibi girin (ad, T.C. no, adres, tutar, tarih). Biçim aynı kalır. Sık kullandığınız bir modelde değişen yerleri {"{{Müvekkil adı}}"} gibi işaretlerseniz program onları tek tek sorar.</p>
            {satirlar.map((s, i) => (
              <div className="pencere-2" key={i}>
                <input className="input" aria-label={`${i + 1}. eski yazı`} placeholder="Belgedeki yazı" value={s.eski} onChange={(e) => yaz(i, "eski", e.target.value)} />
                <input className="input" aria-label={`${i + 1}. yeni yazı`} placeholder="Yerine gelecek" value={s.yeni} onChange={(e) => yaz(i, "yeni", e.target.value)} />
              </div>
            ))}
            <button type="button" className="btn link" onClick={() => setSatirlar([...satirlar, { eski: "", yeni: "" }])}>Bir yazı daha ekle</button>
          </>
        )}
        {hata ? <p role="alert" className="small">{hata}</p> : null}
        {oldu ? <p role="status" className="small">{oldu}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={!hazir || calisiyor}>{model ? "Belgeyi indir" : "Kopyayı indir"}</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
        </div>
      </form>
    </Pencere>
  );
}
