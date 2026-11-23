import type { FaizDonemGirdisi, ResmiGirdi } from "../../../servis/hesapla";
import { hucreYaz, satirlarYaz } from "./oranlar";

type ResmiHucre = Exclude<keyof ResmiGirdi, "yasalSatirlar" | "ticariSatirlar" | "ttkSatirlar">;

const SATIRLAR: { alan: ResmiHucre; etiket: string; hint: string }[] = [
  { alan: "aautMaktu", etiket: "AAÜT maktu asgari", hint: "20.000,00" }, // katman: baslik-degil
  { alan: "aautOran", etiket: "AAÜT nispi oran (%)", hint: "6" }, // katman: baslik-degil
  { alan: "arbAsgari", etiket: "Arabuluculuk asgari", hint: "0,00" },
  { alan: "arbOran", etiket: "Arabuluculuk nispi (%)", hint: "6" },
  { alan: "blkTaban", etiket: "Bilirkişi taban", hint: "0,00" },
  { alan: "blkSaat", etiket: "Bilirkişi saat ücreti", hint: "0,00" },
  { alan: "gz6183", etiket: "6183 aylık oran (%)", hint: "3,5" },
  { alan: "gzVuk", etiket: "VUK aylık oran (%)", hint: "3,5" },
  { alan: "gz5510", etiket: "5510 aylık oran (%)", hint: "3" },
  { alan: "infazOran", etiket: "Koşullu salıverilme (%)", hint: "50" },
  { alan: "asgariBrut", etiket: "Brüt asgari ücret", hint: "0,00" },
  { alan: "kidemTavan", etiket: "Kıdem tavanı", hint: "0,00" },
];

const FAIZ: { tur: "yasal" | "ticari" | "ttk"; etiket: string }[] = [
  { tur: "yasal", etiket: "Yasal faiz" },
  { tur: "ticari", etiket: "Ticari avans faizi" },
  { tur: "ttk", etiket: "TTK m. 1530 · ticari temerrüt" },
];

function faizListe(tur: "yasal" | "ticari" | "ttk", tablo: ResmiGirdi): FaizDonemGirdisi[] {
  const kayitli = tur === "ticari" ? tablo.ticariSatirlar : tur === "ttk" ? tablo.ttkSatirlar : tablo.yasalSatirlar;
  if (kayitli && kayitli.length > 0) return kayitli.map((s) => ({ gun: s.gun, oran: s.oran }));
  const gun = tur === "ticari" ? tablo.ticariGun : tur === "ttk" ? tablo.ttkGun : tablo.yasalGun;
  const oran = tur === "ticari" ? tablo.ticariOran : tur === "ttk" ? tablo.ttkOran : tablo.yasalOran;
  return [{ gun: gun ?? "", oran: oran ?? "" }];
}

export function ResmiTablolar({ tablo, onTablo }: { tablo: ResmiGirdi; onTablo: (tablo: ResmiGirdi) => void }) {
  return (
    <section className="card sh">
      <div className="card-h"><h3 className="card-t">Resmî tablolar</h3></div>
      <div className="card-b">
        <p>Kaydedilmedi. Bu bilgisayarda durur, tabloya yazılmaz. Örnek tarife yoktur.</p>
        <div className="sh-form">
          {SATIRLAR.map((satir) => (
            <div className="field" key={satir.alan}>
              <label htmlFor={`rt-${satir.alan}`}>{satir.etiket}</label>
              <input
                id={`rt-${satir.alan}`}
                className="input"
                inputMode="decimal"
                placeholder={satir.hint}
                value={tablo[satir.alan] ?? ""}
                onChange={(e) => onTablo(hucreYaz(tablo, satir.alan, e.target.value))}
              />
            </div>
          ))}
          {FAIZ.map((grup) => {
            const satirlar = faizListe(grup.tur, tablo);
            const yaz = (sonraki: FaizDonemGirdisi[]) => onTablo(satirlarYaz(tablo, grup.tur, sonraki));
            return (
              <div className="field" key={grup.tur}>
                {satirlar.map((satir, i) => (
                  <div key={`${grup.tur}-${i}`}>
                    <label htmlFor={`rt-${grup.tur}-gun-${i}`}>{grup.etiket} yürürlük{satirlar.length > 1 ? ` ${i + 1}` : ""}</label>
                    <input id={`rt-${grup.tur}-gun-${i}`} className="input" placeholder="22.11.2026" value={satir.gun} onChange={(e) => yaz(satirlar.map((s, n) => (n === i ? { ...s, gun: e.target.value } : s)))} />
                    <label htmlFor={`rt-${grup.tur}-oran-${i}`}>Yıllık oran (%)</label>
                    <input id={`rt-${grup.tur}-oran-${i}`} className="input" inputMode="decimal" value={satir.oran} onChange={(e) => yaz(satirlar.map((s, n) => (n === i ? { ...s, oran: e.target.value } : s)))} />
                  </div>
                ))}
                <button type="button" className="btn ghost sm" onClick={() => yaz([...satirlar, { gun: "", oran: "" }])}>Yürürlük satırı ekle</button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
