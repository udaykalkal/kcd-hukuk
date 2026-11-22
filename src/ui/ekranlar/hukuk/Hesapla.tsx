import { useState } from "react";
import { hesaplaGoster, type FaizDonemGirdisi, type HesapAraci, type ResmiGirdi } from "../../../servis/hesapla";
import { useResmi } from "./oranlar";

const ARACLAR: { id: HesapAraci; ad: string }[] = [
  { id: "aaut", ad: "AAÜT" }, // katman: baslik-degil
  { id: "arabuluculuk", ad: "Arabuluculuk ücreti" },
  { id: "bilirkisi", ad: "Bilirkişi ücreti" },
  { id: "gecikme", ad: "Gecikme zammı" },
  { id: "infaz", ad: "İnfaz" },
  { id: "asgari", ad: "Asgari ücret" },
  { id: "faiz", ad: "Faiz" },
];

const BOS: Record<HesapAraci, Record<string, string>> = {
  aaut: { deger: "" },
  arabuluculuk: { tutar: "", taraf: "2" },
  bilirkisi: { saat: "" },
  gecikme: { kanun: "6183", ana: "", ay: "" },
  infaz: { ay: "" },
  asgari: { brut: "" },
  faiz: { ana: "", baslangic: "", bitis: "", tur: "yasal", oran: "" },
};

export function HesaplaKart() {
  const tablo = useResmi();
  const [arac, setArac] = useState<HesapAraci>("aaut");
  const [girdi, setGirdi] = useState(BOS);
  const [donem, setDonem] = useState<FaizDonemGirdisi[]>([{ gun: "", oran: "" }]);
  const alan = girdi[arac];
  const sonuc = hesaplaGoster(arac, alan, tablo, arac === "faiz" ? donemGorunen(alan, donem, tablo) : undefined);

  function yaz(ad: string, deger: string) {
    setGirdi((once) => ({ ...once, [arac]: { ...once[arac], [ad]: deger } }));
  }

  function deger(ad: string, yedek?: string): string {
    return Object.prototype.hasOwnProperty.call(alan, ad) ? (alan[ad] ?? "") : (yedek ?? "");
  }

  return (
    <section className="card sh">
      <div className="card-h"><h3 className="card-t">Ne hesaplanacak?</h3></div>
      <div className="card-b">
        <div className="tabs" role="group" aria-label="Hesap türü">
          {ARACLAR.map((a) => (
            <button key={a.id} type="button" className="tab" aria-pressed={arac === a.id} onClick={() => setArac(a.id)}>{a.ad}</button>
          ))}
        </div>
        <div className="sh-form">
          <Alanlar arac={arac} deger={deger} yaz={yaz} tablo={tablo} donem={donem} setDonem={setDonem} />
        </div>
        {sonuc.metin ? <p className="err" role="status">{sonuc.metin}</p> : null}
        {sonuc.ok && sonuc.buyuk ? (
          <div className="big-dates" aria-live="polite">
            <p className="bd-v">{sonuc.buyuk}</p>
            {sonuc.alt ? <p className="small muted">{sonuc.alt}</p> : null}
            <ol>
              {sonuc.adimlar.map((satir) => (
                <li key={satir}>{satir}</li>
              ))}
            </ol>
          </div>
        ) : null}
        <p className="small faint">Hesap bu ekranda yapılır. Resmî tabloda kayıtlı bir değer boş alana gelir; burada yazdığınız sayı bu hesaba aittir. Kaydedilmedi.</p>
      </div>
    </section>
  );
}

function donemGorunen(alan: Record<string, string>, donem: FaizDonemGirdisi[], tablo: ResmiGirdi): FaizDonemGirdisi[] {
  const dolu = donem.some((d) => d.gun.trim() !== "" || d.oran.trim() !== "");
  if (dolu || alan.tur === "elle" || donem.length > 1) return donem;
  const tur = alan.tur === "ticari" || alan.tur === "ttk" ? alan.tur : "yasal";
  const gun = tur === "ticari" ? tablo.ticariGun : tur === "ttk" ? tablo.ttkGun : tablo.yasalGun;
  const oran = tur === "ticari" ? tablo.ticariOran : tur === "ttk" ? tablo.ttkOran : tablo.yasalOran;
  if ((gun && gun.trim()) || (oran && oran.trim())) return [{ gun: gun ?? "", oran: oran ?? "" }];
  return donem;
}

function Alan({ ad, etiket, deger, yaz, not }: { ad: string; etiket: string; deger: string; yaz: (ad: string, deger: string) => void; not?: string }) {
  return (
    <div className="field">
      <label htmlFor={`hk-${ad}`}>{etiket}</label>
      <input id={`hk-${ad}`} className="input" inputMode="decimal" value={deger} onChange={(e) => yaz(ad, e.target.value)} />
      {not ? <span className="small faint">{not}</span> : null}
    </div>
  );
}

function Alanlar({
  arac,
  deger,
  yaz,
  tablo,
  donem,
  setDonem,
}: {
  arac: HesapAraci;
  deger: (ad: string, yedek?: string) => string;
  yaz: (ad: string, deger: string) => void;
  tablo: ResmiGirdi;
  donem: FaizDonemGirdisi[];
  setDonem: (d: FaizDonemGirdisi[]) => void;
}) {
  if (arac === "aaut") {
    return (
      <>
        <Alan ad="deger" etiket="Dava değeri" deger={deger("deger")} yaz={yaz} not="Örnek 485.000,00" />
        <Alan ad="maktu" etiket="Maktu asgari ücret" deger={deger("maktu", tablo.aautMaktu)} yaz={yaz} not="Tarifenin asgari tutarı" />
        <Alan ad="oran" etiket="Nispi oran (%)" deger={deger("oran", tablo.aautOran)} yaz={yaz} not="Örnek 6 veya 6,5" />
      </>
    );
  }
  if (arac === "arabuluculuk") {
    return (
      <>
        <Alan ad="tutar" etiket="Uzlaşılan tutar" deger={deger("tutar")} yaz={yaz} not="Örnek 250.000,00" />
        <Alan ad="taraf" etiket="Taraf sayısı" deger={deger("taraf")} yaz={yaz} />
        <Alan ad="asgari" etiket="Asgari ücret" deger={deger("asgari", tablo.arbAsgari)} yaz={yaz} not="Tarifenin asgari tutarı" />
        <Alan ad="oran" etiket="Nispi oran (%)" deger={deger("oran", tablo.arbOran)} yaz={yaz} not="Örnek 6 veya 6,5" />
      </>
    );
  }
  if (arac === "bilirkisi") {
    return (
      <>
        <Alan ad="saat" etiket="Çalışma saati" deger={deger("saat")} yaz={yaz} not="Örnek 6 veya 1,5" />
        <Alan ad="taban" etiket="Taban ücret" deger={deger("taban", tablo.blkTaban)} yaz={yaz} />
        <Alan ad="saatUcreti" etiket="Saat ücreti" deger={deger("saatUcreti", tablo.blkSaat)} yaz={yaz} />
      </>
    );
  }
  if (arac === "gecikme") {
    return (
      <>
        <div className="field">
          <label htmlFor="hk-kanun">Kanun</label>
          <select id="hk-kanun" className="select" value={deger("kanun") || "6183"} onChange={(e) => yaz("kanun", e.target.value)}>
            <option value="6183">6183 s. Kanun</option>
            <option value="VUK">VUK</option>
            <option value="5510">5510 s. Kanun</option>
          </select>
        </div>
        <Alan ad="ana" etiket="Asıl alacak" deger={deger("ana")} yaz={yaz} not="Örnek 100.000,00" />
        <Alan ad="ay" etiket="Gecikilen ay" deger={deger("ay")} yaz={yaz} />
        <Alan ad="oran" etiket="Aylık oran (%)" deger={deger("oran", deger("kanun") === "VUK" ? tablo.gzVuk : deger("kanun") === "5510" ? tablo.gz5510 : tablo.gz6183)} yaz={yaz} not="Seçilen kanunun aylık oranı" />
      </>
    );
  }
  if (arac === "infaz") {
    return (
      <>
        <Alan ad="ay" etiket="Hapis cezası (ay)" deger={deger("ay")} yaz={yaz} not="Suç türüne göre oran değişir" />
        <Alan ad="oran" etiket="Koşullu salıverilme oranı (%)" deger={deger("oran", tablo.infazOran)} yaz={yaz} not="Örnek 50" />
      </>
    );
  }
  if (arac === "asgari") {
    return (
      <>
        <Alan ad="brut" etiket="Aylık brüt ücret" deger={deger("brut")} yaz={yaz} />
        <Alan ad="asgari" etiket="Brüt asgari ücret" deger={deger("asgari", tablo.asgariBrut)} yaz={yaz} />
        <Alan ad="tavan" etiket="Kıdem tazminatı tavanı" deger={deger("tavan", tablo.kidemTavan)} yaz={yaz} not="Boş bırakılırsa tavan gösterilmez" />
      </>
    );
  }
  const tur = deger("tur") || "yasal";
  return (
    <>
      <Alan ad="ana" etiket="Anapara" deger={deger("ana")} yaz={yaz} not="Örnek 485.000,00" />
      <Alan ad="baslangic" etiket="Başlangıç" deger={deger("baslangic")} yaz={yaz} not="Örnek 14.03.2025" />
      <Alan ad="bitis" etiket="Bitiş" deger={deger("bitis")} yaz={yaz} not="Örnek 22.11.2026" />
      <div className="field">
        <label htmlFor="hk-tur">Faiz türü</label>
        <select id="hk-tur" className="select" value={tur} onChange={(e) => yaz("tur", e.target.value)}>
          <option value="yasal">Yasal faiz</option>
          <option value="ticari">Ticari avans faizi</option>
          <option value="ttk">TTK m. 1530</option>
          <option value="elle">Elle oran</option>
        </select>
      </div>
      {tur === "elle" ? <Alan ad="oran" etiket="Yıllık oran (%)" deger={deger("oran")} yaz={yaz} not="Örnek 24" /> : (
        <>
          {donem.map((satir, i) => (
            <div className="field" key={`donem-${i}`}>
              <label htmlFor={`hk-donem-gun-${i}`}>Dönem {i + 1} yürürlük</label>
              <input id={`hk-donem-gun-${i}`} className="input" value={satir.gun} onChange={(e) => setDonem(donem.map((d, n) => (n === i ? { ...d, gun: e.target.value } : d)))} />
              <label htmlFor={`hk-donem-oran-${i}`}>Dönem {i + 1} yıllık oran (%)</label>
              <input id={`hk-donem-oran-${i}`} className="input" inputMode="decimal" value={satir.oran} onChange={(e) => setDonem(donem.map((d, n) => (n === i ? { ...d, oran: e.target.value } : d)))} />
            </div>
          ))}
          <button type="button" className="btn ghost sm" onClick={() => setDonem([...donem, { gun: "", oran: "" }])}>Dönem ekle</button>
        </>
      )}
    </>
  );
}
