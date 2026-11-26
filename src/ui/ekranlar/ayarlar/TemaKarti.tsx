import { Ikon } from "../../app/Ikon";
import { Kart } from "../../ds";
import type { Tercih } from "./tercih";

const TEMALAR = [
  ["acik", "Açık", "sun"],
  ["koyu", "Koyu", "moon"],
  ["sistem", "Sistem", "monitor"],
] as const;

/** "Tema" (Ayarlar › Ben): light, dark, or what the device says. */
export function TemaKarti({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  const tema = TEMALAR.find(([id]) => id === tercih.tema)?.[1] ?? "";
  return (
    <Kart baslik="Tema" aciklama="Sistem, cihazın açık veya koyu ayarını izler." durum={`Seçili: ${tema}`}>
      <div className="seg" role="group" aria-label="Tema">
        {TEMALAR.map(([id, ad, ikon]) => (
          <button key={id} type="button" aria-pressed={tercih.tema === id} onClick={() => onTercih({ ...tercih, tema: id })}>
            <Ikon ad={ikon} sm />
            {ad}
          </button>
        ))}
      </div>
    </Kart>
  );
}
