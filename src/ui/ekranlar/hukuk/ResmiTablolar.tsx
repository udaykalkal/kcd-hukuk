import type { ResmiGirdi } from "../../../servis/hesapla";
import { resmiYaz, useResmi } from "./oranlar";

const SATIRLAR: { alan: keyof ResmiGirdi; etiket: string; hint: string }[] = [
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
  { alan: "yasalGun", etiket: "Yasal faiz yürürlük", hint: "01.01.2026" },
  { alan: "yasalOran", etiket: "Yasal faiz yıllık (%)", hint: "24" },
  { alan: "ticariGun", etiket: "Ticari avans yürürlük", hint: "01.01.2026" },
  { alan: "ticariOran", etiket: "Ticari avans yıllık (%)", hint: "40" },
  { alan: "ttkGun", etiket: "TTK m. 1530 yürürlük", hint: "01.01.2026" },
  { alan: "ttkOran", etiket: "TTK m. 1530 yıllık (%)", hint: "42" },
];

export function ResmiTablolar() {
  const tablo = useResmi();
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
                onChange={(e) => resmiYaz(satir.alan, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
