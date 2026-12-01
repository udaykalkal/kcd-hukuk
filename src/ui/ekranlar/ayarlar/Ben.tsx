import { Kart } from "../../ds";
import { BuCihazKarti } from "./BuCihazKarti";
import { KilitKarti } from "./KilitKarti";
import { GorunumKarti } from "./GorunumKarti";
import { ProfilKarti } from "./ProfilKarti";
import { SatirYuksekligiKarti } from "./SatirYuksekligiKarti";
import { TemaKarti } from "./TemaKarti";
import type { Tercih } from "./tercih";

/** The page "Ben": three cards: who is at the keyboard, the look of the page, and this device with its screen lock. */
export function Ben({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  return (
    <>
      <ProfilKarti tercih={tercih} onTercih={onTercih} />
      <Kart baslik="Görünüm, tema ve yoğunluk" aciklama="Bu cihazda programın nasıl göründüğü: tema, renk ailesi ve listelerin sıklığı.">
        <TemaKarti altta tercih={tercih} onTercih={onTercih} />
        <GorunumKarti altta tercih={tercih} onTercih={onTercih} />
        <SatirYuksekligiKarti altta />
      </Kart>
      <Kart baslik="Bu cihaz ve ekran kilidi" aciklama="Bu bilgisayara özgü ayarlar: ne kadar kullanılmayınca oturumun kapanacağı, taslakların saklanması ve ortak bilgisayar.">
        <KilitKarti altta />
        <BuCihazKarti altta />
      </Kart>
    </>
  );
}
