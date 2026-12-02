import { useState } from "react";
import type { HesapSonucu } from "../../alan/hesap/sonuc";
import { CETVEL_ORNEKLERI, cetvelSonucu } from "./cetvelOrnekleri";
import { HesapCetveli } from "./HesapCetveli";

/** The fake build's page for looking at HesapCetveli (`?cetvel`, optionally `&hesap=harc,kidem`); never in the published build. */
const ILK = ["harc", "kidem", "faiz-kismi"];

export default function CetvelVitrini() {
  const [kopya, setKopya] = useState("");
  const secilen = (new URLSearchParams(location.search).get("hesap") ?? ILK.join(",")).split(",").filter((k) => CETVEL_ORNEKLERI[k]);
  const eylemler = [
    { anahtar: "kopyala", ad: "Paragraf olarak kopyala", onClick: () => setKopya("Kopyalandı") },
    { anahtar: "yazdir", ad: "Yazdır" },
    { anahtar: "rapor", ad: "Hesap raporu oluştur", onClick: () => setKopya("Rapor") },
    { anahtar: "kaydet", ad: "Dosyaya kaydet", ana: true, onClick: () => setKopya("Kaydedildi") },
  ];
  return (
    <div className="page" style={{ maxWidth: 760, margin: "0 auto", padding: "24px var(--page-x) 120px" }}>
      <h1>Hesap cetveli · örnek</h1>
      {kopya ? <p className="small muted" role="status">{kopya}</p> : null}
      {secilen.map((id, i) => {
        const o = CETVEL_ORNEKLERI[id]!;
        const karsi = id === "harc" ? { ad: "Yeni değer", sonuc: CETVEL_ORNEKLERI["_harcB"]!.sonuc as HesapSonucu } : undefined;
        return (
          <section key={id} aria-label={o.ad} style={{ marginBottom: 48 }}>
            <h2>{o.ad}</h2>
            <div style={{ minHeight: i === 0 && new URLSearchParams(location.search).has("bosluk") ? 700 : 0 }} aria-hidden="true" className="small muted">{i === 0 && new URLSearchParams(location.search).has("bosluk") ? "Form alanları burada olurdu." : ""}</div>
            <HesapCetveli
              sonuc={cetvelSonucu(id)}
              ad="Bugünkü değer"
              yapiskan={i === 0}
              {...(karsi ? { karsi } : {})}
              eylemler={eylemler}
              yazdir={{ baslik: `${o.ad} hesabı`, girdiler: [{ ad: "Hesap günü", deger: "23.11.2026" }], simdi: new Date() }}
            />
          </section>
        );
      })}
      <section aria-label="Sonuçsuz">
        <h2>Hesaplanamadı</h2>
        <HesapCetveli sonuc={CETVEL_ORNEKLERI["_eksikTablo"]!.sonuc} />
      </section>
    </div>
  );
}
